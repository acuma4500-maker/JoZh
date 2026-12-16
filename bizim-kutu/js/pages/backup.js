// Yedekleme: verileri JSON olarak cihaza indirme ve yedekten geri yükleme.
// - Dosya yalnızca cihazda okunur; hiçbir sunucuya/depolamaya YÜKLENMEZ (Firebase Storage yok).
// - Geri yükleme mevcut kayıtları SİLMEZ, aynı kimlikli kayıt varsa ATLAR (çoğaltma olmaz).
// - Özel kasa burada yer almaz; kasa yalnızca kendi sayfasından ŞİFRELİ yedeklenir.
import { getState } from '../state.js';
import { userName } from '../constants.js';
import { h, fill, add } from '../utils/helpers.js';
import { toast, errorMessage, setLoading } from '../utils/ui.js';
import { col, docRef, getDocs, getDoc, setDoc, query, limit, where, serverTimestamp } from '../services/firestore.js';
import { loadAllMessages } from '../services/realtime.js';
import { rtdb } from '../firebase-config.js';
import { ref, get } from '../vendor/firebase.js';
import { pageHead } from '../utils/page-kit.js';
import { serverNow } from '../state.js';

/** Geri yüklenebilen koleksiyonlar ve içerik alanları (oluşturan/zaman bilgisi sunucuda yeniden yazılır). */
export const RESTORABLE = {
  memories: ['title', 'date', 'description', 'emoji', 'category', 'favorite', 'place'],
  tasks: ['title', 'description', 'dueDate', 'priority', 'done', 'category', 'owner', 'status', 'steps', 'repeat'],
  movies: ['title', 'kind', 'genre', 'description', 'status', 'favorite', 'rating', 'comment'],
  events: ['title', 'date', 'time', 'category', 'color', 'repeat', 'remind', 'note', 'done'],
  plans: ['title', 'date', 'time', 'city', 'place', 'mapUrl', 'budget', 'status', 'activities', 'prep', 'gifts', 'notes', 'memoryId'],
  goals: ['title', 'description', 'category', 'priority', 'targetDate', 'progress', 'steps', 'notes', 'done'],
  timeline: ['title', 'date', 'kind', 'emoji', 'description'],
  savings: ['title', 'target', 'targetDate', 'kind', 'emoji'],
  expenses: ['title', 'amount', 'category', 'date', 'paidBy', 'note'],
};
/** Eksik alanlar için varsayılanlar (eski sürüm yedekleri de geri yüklenebilsin). */
const DEFAULTS = {
  memories: { description: '', emoji: '💗' },
  tasks: { description: '', dueDate: '', priority: 'medium', done: false },
  movies: { kind: 'film', genre: '', description: '', status: 'watchlist', favorite: false, rating: 0, comment: '' },
  events: { time: '', category: 'other', color: 'rose', repeat: 'none', remind: -1, note: '', done: false },
  plans: { date: '', time: '', city: '', place: '', mapUrl: '', budget: 0, status: 'planning', activities: [], prep: [], gifts: [], notes: '', memoryId: '' },
  goals: { description: '', category: 'other', priority: 'medium', targetDate: '', progress: 0, steps: [], notes: '', done: false },
  timeline: { kind: 'moment', emoji: '✨', description: '' },
  savings: { targetDate: '', kind: 'general', emoji: '🐷' },
  expenses: { category: 'other', note: '' },
};
const EXPORT_ONLY = ['moods', 'letters', 'about', 'savingsLog', 'qaSealed', 'qaAnswers', 'stories'];

/** Yedek kaydından geri yüklenecek veriyi hazırlar; geçersizse null. Saf fonksiyon (birim testli). */
export function restorePayload(colName, item, me) {
  const fields = RESTORABLE[colName];
  if (!fields || !item || typeof item !== 'object' || typeof item.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(item.id)) return null;
  const out = { ...(DEFAULTS[colName] || {}) };
  for (const f of fields) if (item[f] !== undefined && item[f] !== null) out[f] = item[f];
  if (colName === 'tasks') { out.done = !!out.done; out.doneBy = out.done ? me : ''; }
  if (colName === 'goals') { out.done = !!out.done; out.doneBy = out.done ? me : ''; }
  if (!out.title) return null;
  return out;
}

const toPlain = (v) => (v && typeof v === 'object' && typeof v.toMillis === 'function' ? v.toMillis() : Array.isArray(v) ? v.map(toPlain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toPlain(x)])) : v);

export default async function backup(page) {
  const { uid } = getState();
  const status = h('div', { class: 'stack', 'aria-live': 'polite' });
  const exportBtn = h('button', { class: 'btn btn--primary btn--block', type: 'button', onclick: doExport }, '💾 Yedeği indir (JSON)');
  const fileInput = h('input', { class: 'input', type: 'file', accept: 'application/json,.json', 'aria-label': 'Yedek dosyası' });
  const restoreBtn = h('button', { class: 'btn btn--ghost btn--block', type: 'button', onclick: doRestore }, '♻️ Yedekten geri yükle');
  add(page, pageHead('Yedekleme', 'Verilerinizi cihazınıza indirin, gerekirse geri yükleyin.'),
    h('p', { class: 'notice notice--warn' }, '⚠️ Yedek dosyası mesajlarınız, anılarınız ve kişisel bilgileriniz gibi özel bilgiler içerir. Güvenli bir yerde saklayın, kimseyle paylaşmayın.'),
    h('section', { class: 'card stack' }, h('h3', { class: 'section-title' }, 'Dışa aktar'),
      h('p', { class: 'muted small' }, 'Anılar, sohbet geçmişi, film/dizi listesi, YouTube izleme geçmişi, görevler, hayaller, takvim, buluşmalar, ruh hali, mektup zarfları (açılabilenlerin içeriği), birikim ve harcamalar. Özel kasa bu dosyaya dahil değildir; kasayı kendi sayfasından şifreli yedekleyin.'), exportBtn),
    h('section', { class: 'card stack' }, h('h3', { class: 'section-title' }, 'Geri yükle'),
      h('p', { class: 'muted small' }, 'Mevcut kayıtlar silinmez; aynı kayıt zaten varsa atlanır. Sohbet mesajları, ruh hali ve mektuplar güvenlik nedeniyle geri yüklenmez (yalnızca yedekte saklanır).'), fileInput, restoreBtn),
    status);

  async function doExport() {
    setLoading(exportBtn, true, 'Hazırlanıyor…');
    try {
      const data = { app: 'bizim-kutu', version: 2, exportedAt: new Date(serverNow()).toISOString(), exportedBy: userName(uid), collections: {} };
      for (const name of [...Object.keys(RESTORABLE), ...EXPORT_ONLY]) {
        try {
          const q = name === 'qaSealed' ? query(col(name), where('uid', '==', uid), limit(5000)) : query(col(name), limit(5000));
          const snap = await getDocs(q);
          data.collections[name] = snap.docs.map((d) => toPlain({ id: d.id, ...d.data() }));
        } catch (e) { data.collections[name] = { error: e?.code || 'okunamadı' }; }
      }
      // Açılabilen mektupların içeriği (kilitli olanlar sunucu kuralı gereği okunamaz)
      data.collections.letterBodies = [];
      for (const l of Array.isArray(data.collections.letters) ? data.collections.letters : []) {
        try { const s = await getDoc(docRef('letterBodies', l.id)); if (s.exists()) data.collections.letterBodies.push({ id: l.id, ...toPlain(s.data()) }); } catch { /* kilitli */ }
      }
      try { data.chat = (await loadAllMessages(20000)).map((m) => ({ id: m.id, uid: m.uid, text: m.deleted ? '' : m.text, ts: m.ts, deleted: !!m.deleted, editedAt: m.editedAt || null })); } catch (e) { data.chat = { error: e?.code || 'okunamadı' }; }
      try { const s = await get(ref(rtdb, 'watch/history')); data.youtube = Object.values(s.val() || {}); } catch { data.youtube = []; }
      const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
      const a = h('a', { href: URL.createObjectURL(blob), download: `bizim-kutu-yedek-${new Date().toISOString().slice(0, 10)}.json` });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      const counts = Object.entries(data.collections).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k}: ${v.length}`).join(', ');
      fill(status, h('p', { class: 'notice notice--ok' }, `Yedek indirildi. ${counts}; sohbet: ${Array.isArray(data.chat) ? data.chat.length : 0} mesaj.`));
    } catch (e) { toast(errorMessage(e), { type: 'error' }); } finally { setLoading(exportBtn, false); }
  }

  async function doRestore() {
    const file = fileInput.files?.[0];
    if (!file) { toast('Önce yedek dosyasını seç.'); return; }
    if (file.size > 20 * 1024 * 1024) { toast('Dosya çok büyük (en fazla 20 MB).', { type: 'error' }); return; }
    let data;
    try { data = JSON.parse(await file.text()); } catch { toast('Dosya okunamadı: geçerli bir JSON değil.', { type: 'error' }); return; }
    if (data?.app !== 'bizim-kutu' || typeof data.collections !== 'object') { toast('Bu dosya bir Bizim Kutu yedeği değil.', { type: 'error' }); return; }
    setLoading(restoreBtn, true, 'Geri yükleniyor…');
    let added = 0, skipped = 0, failed = 0;
    for (const [name, list] of Object.entries(data.collections)) {
      if (!RESTORABLE[name] || !Array.isArray(list)) continue;
      for (const item of list.slice(0, 5000)) {
        const payload = restorePayload(name, item, uid);
        if (!payload) { failed++; continue; }
        try {
          const r = docRef(name, item.id);
          if ((await getDoc(r)).exists()) { skipped++; continue; }
          const extra = name === 'tasks' || name === 'goals' ? { doneAt: payload.done ? serverTimestamp() : null } : {};
          await setDoc(r, { ...payload, ...extra, createdBy: uid, createdAt: serverTimestamp(), updatedBy: uid, updatedAt: serverTimestamp() });
          added++;
        } catch (e) { failed++; console.warn('geri yükleme', name, e?.code || e); }
      }
    }
    setLoading(restoreBtn, false);
    fill(status, h('p', { class: `notice ${failed ? 'notice--warn' : 'notice--ok'}` }, `Geri yükleme bitti: ${added} kayıt eklendi, ${skipped} kayıt zaten vardı (atlandı)${failed ? `, ${failed} kayıt eklenemedi` : ''}.`));
  }
}
