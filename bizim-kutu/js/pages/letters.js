// Mektuplar ve anı kapsülleri.
// Firestore: couples/main/letters/{id} (zarf: başlık, tür, açılma zamanı) ve couples/main/letterBodies/{id} (içerik).
// Tarihli mektubun İÇERİĞİ, açılma zamanı gelene kadar alıcıya SUNUCU KURALIYLA kapalıdır (request.time).
// Cihaz saatini ileri almak işe yaramaz.
import { userName, userEmoji, partnerOf } from '../constants.js';
import { getState, serverNow } from '../state.js';
import { h, fill, add } from '../utils/helpers.js';
import { emptyState, errorState, errorMessage, toast, skeletonList, openModal } from '../utils/ui.js';
import { todayISO, formatISODate, relativeTime, nextAnniversary } from '../utils/dates.js';
import { db } from '../firebase-config.js';
import { col, docRef, listen, query, orderBy, limit, getDoc, serverTimestamp } from '../services/firestore.js';
import { writeBatch, Timestamp, doc as fsDoc } from '../vendor/firebase.js';
import { updateDoc } from '../services/firestore.js';
import { notify } from '../services/notifications.js';
import { pageHead, tabBar, editModal, confirmRun } from '../utils/page-kit.js';
import { ms } from '../services/shared.js';
import { addDays } from '../utils/calendar-logic.js';

export const LETTER_KINDS = [
  ['now', '💌 Şimdi oku'], ['date', '📅 Belirli tarihte aç'], ['birthday', '🎂 Doğum gününde aç'], ['anniversary', '💍 Yıl dönümünde aç'],
  ['sad', '🌧️ Üzgün olduğunda aç'], ['miss', '🥺 Beni özlediğinde aç'], ['lonely', '🫂 Kendini yalnız hissettiğinde aç'],
  ['happy', '☀️ Mutlu olduğunda aç'], ['meetup', '💑 Buluşacağımız gün aç'], ['capsule', '⏳ Anı kapsülü'],
];
export const DATED_KINDS = ['date', 'birthday', 'anniversary', 'meetup', 'capsule'];
export const ENVELOPES = [['rose', '🌹 Gül'], ['cream', '🤍 Krem'], ['lavender', '💜 Lavanta'], ['night', '🌙 Gece'], ['gold', '✨ Altın']];
export const kindLabel = (k) => (LETTER_KINDS.find((x) => x[0] === k) || LETTER_KINDS[0])[1];

/** Mektup alıcı için açılabilir mi? (Sunucu kuralının istemci tarafı kopyası; asıl kontrol sunucudadır.) */
export function isOpenable(letter, nowMs) {
  return !letter.openAt || ms(letter.openAt) <= nowMs;
}

export default async function letters(page, { scope }) {
  const { uid } = getState();
  const partner = partnerOf(uid);
  let all = [];
  let tab = 'inbox';
  const listEl = h('div', { class: 'letter-grid' }, skeletonList(2));
  const tabs = tabBar([['inbox', '📬 Bana gelenler'], ['sent', '📤 Gönderdiklerim'], ['capsule', '⏳ Kapsüller']], tab, (v) => { tab = v; draw(); });
  add(page, pageHead('Mektuplarımız', 'Bugün yaz, zamanı gelince açılsın.', { label: 'Mektup yaz', onClick: () => compose() }), tabs.el, listEl);
  scope.add(listen(query(col('letters'), orderBy('createdAt', 'desc'), limit(300)), (list) => { all = list; draw(); }, (e) => fill(listEl, errorState(errorMessage(e)))));
  scope.interval(() => draw(), 60000); // kilit sayaçları

  function draw() {
    const now = serverNow();
    const pick = all.filter((l) => (tab === 'inbox' ? (l.to === uid || l.to === 'both') && l.from !== uid && l.kind !== 'capsule'
      : tab === 'sent' ? l.from === uid && l.kind !== 'capsule' : l.kind === 'capsule'));
    if (!pick.length) return fill(listEl, emptyState({ emoji: '💌', title: tab === 'inbox' ? 'Henüz mektup yok' : 'Burada henüz bir şey yok', text: tab === 'capsule' ? 'Bugünü bir kapsüle koyun; belirlediğiniz gün birlikte açın.' : 'İlk mektubu sen yaz.', action: { label: tab === 'capsule' ? 'Kapsül oluştur' : 'Mektup yaz', onClick: () => compose(tab === 'capsule' ? 'capsule' : 'now') } }));
    fill(listEl, ...pick.map((l) => {
      const mineToRead = (l.to === uid || l.to === 'both') || l.from === uid;
      const open = isOpenable(l, now);
      const days = l.openAt ? Math.ceil((ms(l.openAt) - now) / 86400000) : 0;
      return h('button', { class: `envelope envelope--${l.envelope || 'rose'}${l.readAt ? ' is-read' : ''}${open ? '' : ' is-locked'}`, type: 'button', disabled: !mineToRead,
        'aria-label': `${l.title}, ${kindLabel(l.kind)}${open ? '' : `, ${days} gün sonra açılır`}`, onclick: () => read(l) },
      h('span', { class: 'envelope__flap', 'aria-hidden': 'true' }),
      h('span', { class: 'envelope__seal', 'aria-hidden': 'true' }, open ? '💌' : '🔒'),
      h('strong', { class: 'envelope__title' }, l.title),
      h('small', {}, `${userEmoji(l.from)} ${userName(l.from)} → ${l.to === 'both' ? 'ikimiz' : userName(l.to)}`),
      h('small', {}, kindLabel(l.kind)),
      h('small', { class: 'envelope__when' }, l.openAt ? (open ? `${formatISODate(isoOf(l.openAt))} açıldı` : `🔒 ${formatISODate(isoOf(l.openAt))} · ${days} gün kaldı`) : (l.readAt ? 'Okundu' : l.from === uid ? 'Henüz okunmadı' : 'Yeni ✨')));
    }));
  }
  const isoOf = (t) => { const d = new Date(ms(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  async function read(l) {
    const now = serverNow();
    if (l.from !== uid && !isOpenable(l, now)) {
      toast(`🔒 Bu mektup ${formatISODate(isoOf(l.openAt))} tarihinde açılabilir.`);
      return;
    }
    const box = h('div', { class: 'letter-open' }, h('div', { class: `letter-anim envelope--${l.envelope || 'rose'}`, 'aria-hidden': 'true' }, h('span', { class: 'letter-anim__flap' }), h('span', { class: 'letter-anim__paper' })), h('p', { class: 'muted' }, 'Zarf açılıyor…'));
    const modal = openModal({ title: l.title, wide: true, content: box });
    try {
      const snap = await getDoc(docRef('letterBodies', l.id));
      if (!snap.exists()) throw Object.assign(new Error('Mektup içeriği bulunamadı.'), { code: 'not-found' });
      const body = snap.data();
      setTimeout(() => fill(box,
        h('article', { class: `letter-paper envelope--${l.envelope || 'rose'}` },
          h('p', { class: 'letter-paper__meta' }, `${userName(l.from)}'dan ${l.to === 'both' ? 'ikimize' : `${userName(l.to)}'ya`} · ${kindLabel(l.kind)} · ${relativeTime(l.createdAt)}`),
          h('p', { class: 'letter-paper__text' }, body.text),
          h('p', { class: 'letter-paper__sign' }, `— ${userName(l.from)} ${userEmoji(l.from)}`)),
        l.from === uid ? h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => remove(l, modal) }, 'Mektubu sil') : null), document.documentElement.classList.contains('reduce-motion') ? 0 : 900);
      if (l.from !== uid && !l.readAt) updateDoc(docRef('letters', l.id), { readAt: serverTimestamp() }).catch(() => {});
    } catch (e) {
      fill(box, h('p', { class: 'notice notice--warn' }, e?.code === 'permission-denied' ? '🔒 Bu mektubun açılma zamanı henüz gelmedi.' : errorMessage(e)));
    }
  }

  function remove(l, modal) {
    confirmRun({ title: 'Mektup silinsin mi?', message: 'Mektup kalıcı olarak silinir.', run: async () => {
      const b = writeBatch(db);
      b.delete(docRef('letterBodies', l.id)); b.delete(docRef('letters', l.id));
      await b.commit(); modal.close();
    }, done: 'Mektup silindi' });
  }

  function compose(kind = 'now') {
    const today = todayISO();
    const ann = nextAnniversary(new Date());
    const annISO = `${ann.date.getFullYear()}-${String(ann.date.getMonth() + 1).padStart(2, '0')}-${String(ann.date.getDate()).padStart(2, '0')}`;
    editModal({
      title: kind === 'capsule' ? 'Anı kapsülü' : 'Yeni mektup', submitLabel: 'Zarfı kapat ve gönder',
      values: { kind, to: kind === 'capsule' ? 'both' : partner, envelope: 'rose', openDate: kind === 'capsule' ? addDays(today, 365) : '' },
      schema: [
        { key: 'to', label: 'Kime', type: 'select', options: [[partner, `${userEmoji(partner)} ${userName(partner)}`], ['both', '💞 İkimize (kapsül)']], half: true },
        { key: 'kind', label: 'Ne zaman açılsın?', type: 'select', options: LETTER_KINDS, half: true },
        { key: 'openDate', label: 'Açılma tarihi', type: 'date', hint: `Tarihli türlerde gerekli (yıl dönümü için ${formatISODate(annISO)} önerilir). Saat 00.00'da açılır.` },
        { key: 'envelope', label: 'Zarf', type: 'select', options: ENVELOPES },
        { key: 'title', label: 'Başlık', type: 'text', required: true, max: 80, placeholder: 'Örn. Bir yıl sonra oku' },
        { key: 'text', label: 'Mektubun', type: 'textarea', required: true, max: 5000, rows: 8 },
      ],
      onSave: async (data) => {
        let openAt = null;
        if (DATED_KINDS.includes(data.kind)) {
          const dateISO = data.openDate || (data.kind === 'anniversary' ? annISO : '');
          if (!dateISO) throw new Error('Bu tür için açılma tarihi seç.');
          if (dateISO <= today) throw new Error('Açılma tarihi bugünden sonra olmalı.');
          const [yy, mm, dd] = dateISO.split('-').map(Number);
          openAt = Timestamp.fromDate(new Date(yy, mm - 1, dd, 0, 0, 0));
        }
        const id = fsDoc(col('letters')).id;
        const b = writeBatch(db);
        b.set(docRef('letters', id), { from: uid, to: data.to, title: data.title, kind: data.kind, envelope: data.envelope, openAt, readAt: null, createdAt: serverTimestamp() });
        b.set(docRef('letterBodies', id), { from: uid, text: data.text, createdAt: serverTimestamp() });
        await b.commit();
        if (data.to !== uid) notify('letter', { title: `${userName(uid)} sana bir mektup yazdı 💌`, body: openAt ? `${formatISODate(isoOf(openAt))} tarihinde açılabilir` : data.title, link: '#/letters', key: id });
        toast(openAt ? 'Zarf mühürlendi 🔒' : 'Mektup gönderildi 💌');
      },
    });
  }
}
