// Özel Kasamız 🔐 — sabit 4 haneli kasa PIN'i ile açılan, şifreli ortak notlar.
// Güvenlik modeli:
//  * Kasa PIN'i kodda YOKTUR; Firestore'daki secrets/pins belgesinin "vault" alanındadır (istemci okuyamaz).
//  * Girilen PIN vaultTry/{cihaz} kaydına yazılır; güvenlik kuralları onu secrets ile karşılaştırır.
//    Eşleşmezse kasa yapılandırması ve notlar OKUNAMAZ (telefon girişli olsa bile).
//  * Deneme sınırı: cihaz başına 10 dakikada en fazla 10 deneme (kurallar zorlar).
//  * Doğru PIN'den sonra sunucu erişimi 15 dakika geçerlidir; ekranda kasa 3 dk hareketsizlikte kilitlenir.
//  * Notlar ayrıca PIN'den türetilen anahtarla (PBKDF2 600.000 tur + AES-GCM) şifrelenir; Firebase
//    Console'da düz metin görünmez. 4 haneli PIN'den türetilen anahtar, güçlü bir parolaya göre zayıftır
//    (yalnızca 10.000 olasılık): asıl koruma, sunucu kuralının yanlış PIN'le şifreli veriyi hiç vermemesidir.
//  * 2.0: klasör, favori, sabitleme, silinenleri geri alma ve taslak bilgileri de ŞİFRELİ içeriğin içindedir;
//    sunucuda yalnızca iv/ct ve kim-ne zaman bilgisi bulunur. Taslak yalnızca bellekte tutulur.
//  * Kasa kilitlenince açık metin notlar, açık düzenleme penceresi ve taslak bellekten/ekrandan silinir.
//  * Yedek: yalnızca ŞİFRELİ hâliyle dışa aktarılır; içe aktarırken çözülemeyen not yazılmaz.
import { getState, serverNow } from '../state.js';
import { userName } from '../constants.js';
import { h, clear, vibrate, sleep, fill, add } from '../utils/helpers.js';
import { icons } from '../utils/icons.js';
import { toast, confirmDialog, emptyState, openModal, field, counted, errorMessage, setLoading, skeletonList } from '../utils/ui.js';
import { relativeTime } from '../utils/dates.js';
import { LIMITS, validateText, isPin } from '../utils/validation.js';
import { col, docRef, listen, query, orderBy, limit } from '../services/firestore.js';
import { doc, getDoc, getDocs, setDoc, deleteDoc, serverTimestamp, writeBatch } from '../vendor/firebase.js';
import { db, auth } from '../firebase-config.js';
import { createVaultConfig, unlockVault, keyMatches, deriveVaultKey, encryptJSON, decryptJSON } from '../services/crypto.js';

const AUTO_LOCK_MS = 3 * 60 * 1000;
// Sunucu kuralı kasa PIN kanıtını 15 dk geçerli sayar; kasa en geç 14 dk sonra yeniden PIN ister.
const MAX_OPEN_MS = 14 * 60 * 1000;
export const VAULT_FOLDERS = [['general', '🗂️ Genel'], ['memories', '💭 Anılar'], ['plans', '📌 Planlar'], ['surprise', '🎁 Sürprizler'], ['letters', '💌 Mektuplar'], ['other', '✨ Diğer']];
export const folderLabel = (id) => (VAULT_FOLDERS.find((f) => f[0] === id) || VAULT_FOLDERS[0])[1];

/** Saf: çözülmüş notları filtreler ve sıralar (sabitlenenler hep üstte). */
export function arrangeNotes(notes, { term = '', folder = 'all', view = 'active', sort = 'updated' } = {}) {
  const t = term.trim().toLocaleLowerCase('tr-TR');
  const ms = (x) => (typeof x === 'number' ? x : x?.toMillis?.() || 0);
  return notes.filter((n) => n.plain)
    .filter((n) => (view === 'trash' ? !!n.plain.deleted : !n.plain.deleted))
    .filter((n) => view !== 'fav' || n.plain.favorite)
    .filter((n) => folder === 'all' || (n.plain.folder || 'general') === folder)
    .filter((n) => !t || `${n.plain.title || ''} ${n.plain.body || ''}`.toLocaleLowerCase('tr-TR').includes(t))
    .sort((a, b) => (!!b.plain.pinned - !!a.plain.pinned)
      || (sort === 'title' ? (a.plain.title || '').localeCompare(b.plain.title || '', 'tr')
        : sort === 'created' ? ms(b.createdAt) - ms(a.createdAt) : ms(b.updatedAt) - ms(a.updatedAt)));
}
export const VAULT_MAX_TRIES = 10;
export const VAULT_WINDOW_MS = 10 * 60 * 1000;
const configRef = () => docRef('vault', 'config');

// Hız için: kasanın tuzu (gizli değildir) cihazda tutulur; böylece PIN'den anahtar türetme,
// sunucu doğrulamasıyla AYNI ANDA başlayabilir. Anahtarın kendisi ya da PIN hiçbir yere kaydedilmez.
const SALT_KEY = 'bk.vaultSalt';
const readSalt = () => { try { const v = JSON.parse(localStorage.getItem(SALT_KEY) || 'null'); return v?.salt && v?.iterations ? v : null; } catch { return null; } };
const saveSalt = (c) => { try { localStorage.setItem(SALT_KEY, JSON.stringify({ salt: c.salt, iterations: c.iterations })); } catch {} };
const tryRef = () => doc(db, 'vaultTry', auth.currentUser?.uid || '-');

/** Kasa PIN'ini sunucuda doğrular. Döner: { ok, config } | { ok:false, remaining } | { locked, waitMin } */
async function verifyVaultPin(pin, prefetched) {
  const dev = auth.currentUser?.uid;
  if (!dev) throw new Error('Oturum bulunamadı.');
  const ref = doc(db, 'vaultTry', dev);
  const prevSnap = await (prefetched || getDoc(ref)).catch(() => null); // kilit ekranı açılınca önceden okunur
  const prev = prevSnap?.exists() ? prevSnap.data() : null;
  const prevAt = prev?.at?.toMillis?.() || 0;
  const windowOver = serverNow() - prevAt > VAULT_WINDOW_MS + 15000; // küçük saat farkı payı
  let n = !prev ? 1 : windowOver ? 1 : (prev.n || 0) + 1;
  if (n > VAULT_MAX_TRIES) return { locked: true, waitMin: Math.max(1, Math.ceil((prevAt + VAULT_WINDOW_MS - serverNow()) / 60000)) };
  const write = (k) => setDoc(ref, { pin: Number(pin), pinText: pin, n: k, at: serverTimestamp() });
  try { await write(n); }
  catch {
    // Sayaç sıfırlama zamanı henüz gelmemiş olabilir: normal artışla dene
    n = (prev?.n || 0) + 1;
    if (n > VAULT_MAX_TRIES) return { locked: true, waitMin: 10 };
    await write(n);
  }
  try {
    const c = await getDoc(configRef());
    return { ok: true, config: c.exists() ? c.data() : null };
  } catch { return { ok: false, remaining: VAULT_MAX_TRIES - n }; }
}

export default async function vault(page, { scope }) {
  const { uid } = getState();
  let key = null;           // bellekteki anahtar (yalnızca kasa açıkken)
  let notesUnsub = null;
  let idleTimer = null;
  let notes = [];           // çözülmüş notlar (yalnızca kasa açıkken bellekte)
  let openModalRef = null;  // açık düzenleme penceresi (kilitlenince kapatılır)
  let draftNote = null;     // kaydedilmemiş taslak (yalnızca bellekte; kilitlenince silinir)
  const filt = { term: '', folder: 'all', view: 'active', sort: 'updated' };
  const body = h('div', { class: 'vault' });
  add(page,
    h('div', { class: 'page-head' }, h('div', {}, h('h2', { class: 'page-title' }, 'Özel Kasamız 🔐'), h('p', { class: 'page-sub' }, 'Sadece ikimizin okuyabileceği notlar.'))),
    body);

  const wipe = () => { key = null; notes = []; draftNote = null; filt.term = ''; try { openModalRef?.close(); } catch {} openModalRef = null; };
  const lock = (reason) => {
    wipe();
    notesUnsub?.(); notesUnsub = null;
    clearTimeout(idleTimer); clearTimeout(maxTimer);
    if (!scope.disposed) { renderLocked(); if (reason) toast(reason); }
  };
  let maxTimer = null;
  scope.add(() => { wipe(); notesUnsub?.(); clearTimeout(idleTimer); clearTimeout(maxTimer); });
  /** Yazma hatası: PIN kanıtının süresi dolduysa (izin yok) kasa kilitlenir ve PIN yeniden istenir. */
  const failWrite = (e) => {
    if (e?.code === 'permission-denied' && key) { lock('Güvenlik için kasa yeniden kilitlendi. PIN\'i tekrar gir 🔒'); return; }
    toast(errorMessage(e), { type: 'error' });
  };

  // Hareketsizlikte otomatik kilit
  const resetIdle = () => { if (!key) return; clearTimeout(idleTimer); idleTimer = setTimeout(() => lock('Kasa hareketsizlik nedeniyle kilitlendi 🔒'), AUTO_LOCK_MS); };
  ['pointerdown', 'keydown', 'scroll'].forEach((ev) => scope.on(document, ev, resetIdle, { passive: true }));
  scope.on(document, 'visibilitychange', () => { if (document.visibilityState === 'hidden' && key) lock(); });

  // ---------------- Kilitli: kasa PIN'i ----------------
  function renderLocked() {
    const lockIcon = h('div', { class: 'vault-lock', 'aria-hidden': 'true', svg: icons.lock });
    const msg = h('p', { class: 'auth-hint', 'aria-live': 'polite' }, 'Kasa PIN\'ini gir');
    let prevTry = getDoc(tryRef()).catch(() => null); // PIN yazılırken deneme sayacını önceden oku
    const pad = pinEntry(async (pin) => {
      msg.textContent = 'Kontrol ediliyor…';
      // Anahtar türetme (yavaş kısım) sunucu kontrolüyle paralel başlar
      const cached = readSalt();
      const early = cached ? deriveVaultKey(pin, cached.salt, cached.iterations).catch(() => null) : null;
      try {
        const r = await verifyVaultPin(pin, prevTry);
        prevTry = getDoc(tryRef()).catch(() => null);
        if (r.locked) { msg.textContent = `Çok fazla deneme. ${r.waitMin} dakika sonra tekrar dene.`; vibrate([30, 40, 30]); return false; }
        if (!r.ok) { msg.textContent = r.remaining > 0 ? `PIN hatalı. ${r.remaining} deneme hakkın kaldı.` : 'PIN hatalı. Deneme hakkın bitti, 10 dakika sonra tekrar dene.'; vibrate([30, 40, 30]); return false; }
        msg.textContent = 'Kasa açılıyor…';
        let k;
        if (!r.config) {
          // İlk açılış: kasa bu PIN ile oluşturulur
          const res = await createVaultConfig(pin);
          await setDoc(configRef(), { ...res.config, createdBy: uid, createdAt: serverTimestamp(), updatedBy: uid, updatedAt: serverTimestamp() });
          k = res.key;
          saveSalt(res.config);
        } else {
          const same = cached && cached.salt === r.config.salt && cached.iterations === r.config.iterations;
          const pre = same ? await early : null;
          k = (pre && await keyMatches(pre, r.config)) || await unlockVault(pin, r.config);
          if (!k) { renderMismatch(pin); return true; }
          saveSalt(r.config);
        }
        lockIcon.innerHTML = icons.unlock; lockIcon.classList.add('is-opening');
        await sleep(200);
        openWith(k);
        return true;
      } catch (e) { msg.textContent = errorMessage(e); return false; }
    });
    fill(body, h('div', { class: 'card vault-locked' }, lockIcon, h('h3', {}, 'Kasa kilitli'), msg, pad,
      h('p', { class: 'muted small' }, 'Kasa 3 dakika işlem yapılmazsa ve uygulamadan çıkınca kilitlenir.')));
  }

  /**
   * Kasa daha önce farklı bir PIN ile kurulmuşsa (PIN Firebase'de değiştirildiyse):
   * 1) Önerilen: eski PIN girilir, notlar eski anahtarla çözülüp YENİ PIN ile yeniden şifrelenir (silinmez).
   * 2) Son çare: eski PIN bilinmiyorsa kasa sıfırlanır (eski notlar açılamaz olduğu için silinir).
   */
  function renderMismatch(pin) {
    const msg = h('p', { class: 'auth-hint', 'aria-live': 'polite' }, 'Eski kasa PIN\'ini gir');
    const oldPad = pinEntry(async (oldPin) => {
      msg.textContent = 'Eski notlar çözülüyor…';
      try {
        const cfgSnap = await getDoc(configRef());
        const oldKey = await unlockVault(oldPin, cfgSnap.data());
        if (!oldKey) { msg.textContent = 'Eski PIN eşleşmedi.'; return false; }
        const snap = await getDocs(query(col('vaultNotes'), limit(450)));
        const res = await createVaultConfig(pin);
        const batch = writeBatch(db);
        let moved = 0;
        for (const d of snap.docs) {
          let plain = null;
          try { plain = await decryptJSON(oldKey, d.data(), d.id); } catch { continue; } // çözülemeyen not olduğu gibi kalır
          const enc = await encryptJSON(res.key, plain, d.id);
          batch.set(d.ref, { v: 1, ...enc, updatedBy: uid, updatedAt: serverTimestamp() }, { merge: true });
          moved++;
        }
        batch.set(configRef(), { ...res.config, updatedBy: uid, updatedAt: serverTimestamp() }, { merge: true });
        await batch.commit();
        saveSalt(res.config);
        toast(`${moved} not yeni PIN ile yeniden şifrelendi 🔐`);
        openWith(res.key);
        return true;
      } catch (e) { msg.textContent = errorMessage(e); return false; }
    });
    fill(body, h('div', { class: 'card vault-locked' },
      h('div', { class: 'vault-illu', 'aria-hidden': 'true' }, '🔁'),
      h('h3', {}, 'Kasa PIN\'i değişmiş'),
      h('p', { class: 'muted' }, 'Notlar eski PIN ile şifrelenmiş. Eski PIN\'i girersen notlar silinmeden yeni PIN ile yeniden şifrelenir.'),
      msg, oldPad,
      h('details', { class: 'filters' }, h('summary', {}, 'Eski PIN\'i bilmiyorum'),
        h('p', { class: 'muted small' }, 'Eski PIN olmadan eski notlar hiçbir şekilde açılamaz. Kasayı yeni PIN ile sıfırlayabilirsiniz; açılamayan eski notlar silinir.'),
        h('button', { class: 'btn btn--danger btn--block', type: 'button', onclick: async (e) => {
          if (!(await confirmDialog({ title: 'Kasa sıfırlansın mı?', message: 'Açılamayan eski notlar kalıcı olarak silinecek.', confirmText: 'Sıfırla', danger: true }))) return;
          setLoading(e.currentTarget, true, 'Sıfırlanıyor…');
          try {
            const snap = await getDocs(query(col('vaultNotes'), limit(450)));
            const batch = writeBatch(db);
            snap.docs.forEach((d) => batch.delete(d.ref));
            const res = await createVaultConfig(pin);
            batch.set(configRef(), { ...res.config, updatedBy: uid, updatedAt: serverTimestamp() }, { merge: true });
            await batch.commit();
            saveSalt(res.config);
            toast('Kasa yeni PIN ile kuruldu 🔐');
            openWith(res.key);
          } catch (e2) { toast(errorMessage(e2), { type: 'error' }); renderLocked(); }
        } }, 'Kasayı sıfırla')),
      h('button', { class: 'btn btn--ghost btn--block', type: 'button', onclick: () => renderLocked() }, 'Vazgeç')));
  }

  function openWith(k) {
    key = k;
    resetIdle();
    clearTimeout(maxTimer);
    maxTimer = setTimeout(() => lock('Güvenlik için kasa 14 dakikada bir yeniden kilitlenir 🔒'), MAX_OPEN_MS);
    renderOpen();
  }

  function renderOpen() {
    const list = h('div', { class: 'card-list' }, skeletonList(2));
    const search = h('input', { class: 'input', type: 'search', placeholder: 'Kasada ara…', 'aria-label': 'Kasada ara', value: filt.term, oninput: (e) => { filt.term = e.target.value; draw(); } });
    const folderSel = h('select', { class: 'input input--sm', 'aria-label': 'Klasör', onchange: (e) => { filt.folder = e.target.value; draw(); } },
      h('option', { value: 'all' }, 'Tüm klasörler'), VAULT_FOLDERS.map(([v, l]) => h('option', { value: v, selected: filt.folder === v }, l)));
    const sortSel = h('select', { class: 'input input--sm', 'aria-label': 'Sıralama', onchange: (e) => { filt.sort = e.target.value; draw(); } },
      [['updated', 'Son düzenlenen'], ['created', 'Son eklenen'], ['title', 'Başlığa göre']].map(([v, l]) => h('option', { value: v, selected: filt.sort === v }, l)));
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    const drawTabs = () => fill(tabs, ...[['active', '🗂️ Notlar'], ['fav', '⭐ Favoriler'], ['trash', '🗑️ Silinenler']].map(([v, l]) =>
      h('button', { class: `tabs__btn${filt.view === v ? ' is-active' : ''}`, type: 'button', role: 'tab', 'aria-selected': String(filt.view === v), onclick: () => { filt.view = v; drawTabs(); draw(); } }, l)));
    drawTabs();
    fill(body,
      h('div', { class: 'vault-open-bar card' },
        h('span', { class: 'vault-open-bar__icon', svg: icons.unlock, 'aria-hidden': 'true' }),
        h('div', {}, h('strong', {}, 'Kasa açık'), h('small', { class: 'muted' }, '3 dakika işlem yapılmazsa kendiliğinden kilitlenir.')),
        h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => lock('Kasa kilitlendi 🔒') }, h('span', { svg: icons.lock }), 'Kilitle')),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn--primary', type: 'button', onclick: () => editor() }, h('span', { svg: icons.plus }), 'Gizli not'),
        h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: exportEncrypted }, '⬇️ Şifreli yedek'),
        h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: importEncrypted }, '⬆️ Yedekten ekle')),
      tabs, search, h('div', { class: 'row' }, folderSel, sortSel), list);

    function draw() {
      if (!key) return;
      const shown = arrangeNotes(notes, filt);
      clear(list);
      const broken = notes.filter((n) => !n.plain).length;
      if (broken && filt.view === 'active') add(list, h('p', { class: 'notice notice--warn' }, `${broken} not bu anahtarla çözülemedi (farklı PIN ile şifrelenmiş olabilir).`));
      if (!shown.length) { add(list, emptyState({ emoji: filt.view === 'trash' ? '🗑️' : '🤫', title: filt.view === 'trash' ? 'Silinen not yok' : filt.term ? 'Sonuç yok' : 'Kasa boş', text: filt.view === 'trash' ? '' : 'Sadece ikinizin bileceği bir şey yazın.' })); return; }
      for (const n of shown) {
        const pl = n.plain;
        add(list, h('article', { class: `card vault-note${pl.pinned ? ' is-pinned' : ''}` },
          h('div', { class: 'row row--between' }, h('h4', { class: 'card__title' }, `${pl.pinned ? '📌 ' : ''}${pl.favorite ? '⭐ ' : ''}${pl.title || 'Başlıksız'}`), h('span', { class: 'pill' }, folderLabel(pl.folder))),
          h('p', { class: 'card__text' }, pl.body),
          h('div', { class: 'card__footer' },
            h('small', { class: 'card__meta' }, `Son düzenleme: ${userName(n.updatedBy)} · ${relativeTime(n.updatedAt)}`),
            filt.view === 'trash'
              ? [h('button', { class: 'btn btn--soft btn--sm', type: 'button', onclick: () => patchNote(n, { deleted: false, deletedAt: 0 }, 'Not geri alındı') }, '↩️ Geri al'),
                h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Kalıcı sil', svg: icons.trash, onclick: () => removeNote(n) })]
              : [h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': pl.pinned ? 'Sabitlemeyi kaldır' : 'Sabitle', onclick: () => patchNote(n, { pinned: !pl.pinned }) }, '📌'),
                h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': pl.favorite ? 'Favoriden çıkar' : 'Favorile', onclick: () => patchNote(n, { favorite: !pl.favorite }) }, pl.favorite ? '⭐' : '☆'),
                h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Düzenle', svg: icons.edit, onclick: () => editor(n) }),
                h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Silinenlere taşı', svg: icons.trash, onclick: () => patchNote(n, { deleted: true, deletedAt: Date.now() }, 'Not silinenlere taşındı') })])));
      }
    }
    notesUnsub?.();
    let snapSeq = 0; // şifre çözme eşzamansız: yalnızca EN SON anlık görüntü ekrana yansır (eski sonuç yenisini ezmesin)
    notesUnsub = listen(query(col('vaultNotes'), orderBy('updatedAt', 'desc'), limit(300)), async (items) => {
      const k = key;
      const seq = ++snapSeq;
      if (!k) return;
      const dec = await Promise.all(items.map(async (n) => {
        try { return { ...n, plain: await decryptJSON(k, n, n.id) }; } catch { return { ...n, plain: null }; }
      }));
      if (key !== k || seq !== snapSeq) return;
      notes = dec;
      draw();
    }, (e) => failWrite(e));
  }

  /** Şifreli içeriğin bir kısmını değiştirip yeniden şifreler. */
  async function patchNote(n, patch, msg) {
    if (!key || !n.plain) return;
    try {
      const enc = await encryptJSON(key, { ...n.plain, ...patch }, n.id);
      await setDoc(docRef('vaultNotes', n.id), { v: 1, ...enc, updatedBy: uid, updatedAt: serverTimestamp() }, { merge: true });
      if (msg) toast(msg);
    } catch (e) { failWrite(e); }
  }

  async function removeNote(n) {
    if (!(await confirmDialog({ title: 'Kalıcı olarak silinsin mi?', message: 'Bu gizli not geri alınamaz şekilde silinecek.', confirmText: 'Sil', danger: true }))) return;
    try { await deleteDoc(docRef('vaultNotes', n.id)); toast('Not kalıcı olarak silindi'); } catch (e) { failWrite(e); }
  }

  // ---------------- Şifreli yedek ----------------
  async function exportEncrypted() {
    try {
      const [cfg, snap] = await Promise.all([getDoc(configRef()), getDocs(query(col('vaultNotes'), limit(1000)))]);
      const out = { app: 'bizim-kutu', kind: 'vault-encrypted', version: 1, exportedAt: new Date().toISOString(),
        note: 'Bu dosya yalnızca ŞİFRELİ kasa notlarını içerir; kasa PIN\'i olmadan okunamaz. PIN bu dosyada yoktur.',
        config: { salt: cfg.data().salt, iterations: cfg.data().iterations, check: cfg.data().check },
        notes: snap.docs.map((d) => ({ id: d.id, v: d.data().v, iv: d.data().iv, ct: d.data().ct })) };
      const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
      const a = h('a', { href: URL.createObjectURL(blob), download: `bizimkutu-kasa-sifreli-${new Date().toISOString().slice(0, 10)}.json` });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast(`${out.notes.length} şifreli not dışa aktarıldı 🔐`);
    } catch (e) { failWrite(e); }
  }

  function importEncrypted() {
    const input = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file || !key) return;
      let data;
      try { data = JSON.parse(await file.text()); } catch { return toast('Dosya okunamadı.', { type: 'error' }); }
      if (data?.kind !== 'vault-encrypted' || !Array.isArray(data.notes)) return toast('Bu bir şifreli kasa yedeği değil.', { type: 'error' });
      const existing = new Set(notes.map((n) => n.id));
      let added = 0, skipped = 0, failed = 0;
      // Önce mevcut anahtarla dene; yedek farklı tuzla alınmışsa aynı PIN'le o tuzdan anahtar türet.
      let backupKey = key;
      if (data.config?.salt && data.config.salt !== readSalt()?.salt) {
        const pin = await askPin('Bu yedek farklı bir kasa kurulumundan alınmış. Yedeğin alındığı andaki kasa PIN\'ini gir.');
        if (!pin) return;
        backupKey = await unlockVault(pin, data.config).catch(() => null);
        if (!backupKey) return toast('PIN bu yedeği açmadı.', { type: 'error' });
      }
      for (const n of data.notes.slice(0, 1000)) {
        if (!n?.id || !/^[A-Za-z0-9_-]{1,64}$/.test(n.id)) { failed++; continue; }
        if (existing.has(n.id)) { skipped++; continue; }
        try {
          const plain = await decryptJSON(backupKey, n, n.id);
          const enc = await encryptJSON(key, plain, n.id);
          await setDoc(docRef('vaultNotes', n.id), { v: 1, ...enc, createdBy: uid, createdAt: serverTimestamp(), updatedBy: uid, updatedAt: serverTimestamp() });
          added++;
        } catch { failed++; }
      }
      toast(`Eklenen: ${added} · Zaten olan: ${skipped} · Açılamayan: ${failed}`, { duration: 6000 });
    });
    document.body.appendChild(input); input.click(); setTimeout(() => input.remove(), 60000);
  }

  /** Kasa PIN'ini ekranda göstermeden sorar (yalnızca bellekte, hiçbir yere yazılmaz). */
  function askPin(text) {
    return new Promise((resolve) => {
      let done = false;
      const pad = pinEntry(async (pin) => { done = true; resolve(pin); m.close(); return true; });
      const m = openModal({ title: 'Kasa PIN\'i', content: h('div', { class: 'stack center' }, h('p', { class: 'muted' }, text), pad), onClose: () => { if (!done) resolve(null); } });
    });
  }

  function editor(n = null) {
    if (!key) return;
    const base = n?.plain || (draftNote && !draftNote.id ? draftNote : null) || {};
    const start = n && draftNote?.id === n.id ? { ...n.plain, ...draftNote } : base;
    const title = h('input', { class: 'input', value: start.title || '', placeholder: 'Başlık', maxlength: '80' });
    const text = h('textarea', { class: 'input', rows: '8', placeholder: 'Gizli notunuz…', value: start.body || '' });
    const folder = h('select', { class: 'input' }, VAULT_FOLDERS.map(([v, l]) => h('option', { value: v, selected: (start.folder || 'general') === v }, l)));
    const fav = h('input', { type: 'checkbox', checked: !!start.favorite });
    const err = h('p', { class: 'form-error', role: 'alert' });
    const draftInfo = h('small', { class: 'muted', 'aria-live': 'polite' }, draftNote && (draftNote.id || null) === (n?.id || null) ? '📝 Kaydedilmemiş taslak geri yüklendi' : '');
    // Taslak: yalnızca bellekte (sunucuya ya da cihaza açık metin yazılmaz), kasa kilitlenince silinir.
    const keepDraft = () => { draftNote = { id: n?.id || null, title: title.value, body: text.value, folder: folder.value, favorite: fav.checked }; draftInfo.textContent = '📝 Taslak (yalnızca bu oturumda) tutuluyor'; };
    [title, text, folder, fav].forEach((el) => el.addEventListener('input', keepDraft));
    const save = h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, h('span', { svg: icons.lock }), 'Şifrele ve kaydet');
    const form = h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault();
      const t = validateText(title.value, { label: 'Başlık', min: 0, max: 80, multiline: false });
      const b = validateText(text.value, { label: 'Not', max: LIMITS.vaultPlain });
      if (!t.ok || !b.ok) { err.textContent = (t.ok ? b : t).error; return; }
      if (!key) { err.textContent = 'Kasa kilitlendi.'; return; }
      setLoading(save, true, 'Şifreleniyor…');
      try {
        const ref = n ? docRef('vaultNotes', n.id) : doc(col('vaultNotes'));
        const plain = { ...(n?.plain || {}), title: t.value, body: b.value, folder: folder.value, favorite: fav.checked, created: n?.plain?.created || Date.now() };
        const payload = await encryptJSON(key, plain, ref.id);
        if (payload.ct.length > LIMITS.vaultCipher) throw new Error('Not çok uzun.');
        const data = { v: 1, ...payload, updatedBy: uid, updatedAt: serverTimestamp() };
        if (!n) Object.assign(data, { createdBy: uid, createdAt: serverTimestamp() });
        await setDoc(ref, data, { merge: !!n });
        draftNote = null;
        toast('Not şifrelenip kaydedildi 🔐');
        m.close();
      } catch (e2) { if (e2?.code === 'permission-denied') { failWrite(e2); return; } err.textContent = errorMessage(e2); setLoading(save, false); }
    } }, field('Başlık', title), field('Klasör', folder), field('Not', counted(text, LIMITS.vaultPlain)),
      h('label', { class: 'check-row' }, fav, h('span', {}, '⭐ Favori')), draftInfo, err, save,
      draftNote ? h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { draftNote = null; m.close(); } }, 'Taslağı at') : null);
    const m = openModal({ title: n ? 'Notu düzenle' : 'Yeni gizli not', content: form, onClose: () => { if (openModalRef === m) openModalRef = null; } });
    openModalRef = m;
  }

  renderLocked();
}

/** Kasa için kompakt PIN girişi. onComplete(pin) true dönerse temizlenir. */
function pinEntry(onComplete) {
  let v = '';
  const dots = h('div', { class: 'pin-dots' }, Array.from({ length: 4 }, () => h('span', { class: 'pin-dot' })));
  const paint = () => [...dots.children].forEach((d, i) => d.classList.toggle('is-filled', i < v.length));
  let busy = false;
  const press = async (k) => {
    if (busy) return;
    v = k === 'back' ? v.slice(0, -1) : (v.length < 4 ? v + k : v);
    paint();
    if (v.length === 4 && isPin(v)) {
      busy = true;
      const ok = await onComplete(v).catch(() => false);
      if (!ok) { dots.classList.add('shake'); setTimeout(() => dots.classList.remove('shake'), 450); }
      v = ''; paint(); busy = false;
    }
  };
  return h('div', { class: 'pin pin--compact' }, dots,
    h('div', { class: 'pin-pad' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'].map((k) => k === ''
      ? h('span') : h('button', { class: 'pin-key', type: 'button', 'aria-label': k === 'back' ? 'Sil' : k, svg: k === 'back' ? icons.backspace : undefined, onclick: () => press(k) }, k === 'back' ? null : k))));
}
