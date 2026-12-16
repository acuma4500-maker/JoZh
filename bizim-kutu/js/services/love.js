// Hızlı sevgi butonları (Realtime Database: love/*).
// love/events/{id}: { from, emoji, text, at } — gönderilen sevgi mesajları (geçmiş)
// love/last/{uid}: son gönderim zamanı — kurallar 10 sn'den sık gönderimi reddeder (yanlışlıkla bildirim yağmuru olmasın)
// love/custom/{uid}/{id}: { emoji, text } — kişinin kendi hızlı butonları
// love/seen/{uid}: en son gördüğüm sevgi mesajının zamanı (açılışta animasyon için)
import { rtdb } from '../firebase-config.js';
import { ref, push, set, update, remove, onValue, rtdbQuery, orderByChild, limitToLast, rtdbServerTimestamp } from '../vendor/firebase.js';
import { cleanText } from '../utils/validation.js';
import { notify } from './notifications.js';
import { userName } from '../constants.js';

export const LOVE_COOLDOWN_MS = 10000;
export const SAME_BUTTON_MS = 30000;
export const MAX_CUSTOM = 12;
const lastByButton = new Map();
let lastAny = 0;

/** Kalan bekleme süresi (ms). */
export function cooldownLeft(key, now = Date.now()) {
  return Math.max(0, lastAny + LOVE_COOLDOWN_MS - now, (lastByButton.get(key) || 0) + SAME_BUTTON_MS - now);
}

export async function sendLove(uid, { key, emoji, text }) {
  const left = cooldownLeft(key);
  if (left > 0) throw Object.assign(new Error(`Biraz bekle: ${Math.ceil(left / 1000)} sn`), { code: 'cooldown' });
  const e = cleanText(emoji, 16, { multiline: false });
  const t = cleanText(text, 60, { multiline: false });
  if (!e || !t) throw new Error('Boş sevgi mesajı gönderilemez.');
  const id = push(ref(rtdb, 'love/events')).key;
  await update(ref(rtdb, 'love'), {
    [`events/${id}`]: { from: uid, emoji: e, text: t, at: rtdbServerTimestamp() },
    [`last/${uid}`]: rtdbServerTimestamp(),
  });
  lastAny = Date.now(); lastByButton.set(key, Date.now());
  notify('love', { title: `${userName(uid)}: ${e} ${t}`, body: 'Bizim Kutu\'yu aç, sana bir şey gönderdi 💗', link: '#/home', key: id });
  return id;
}

export function subscribeLove(cb, n = 100) {
  return onValue(rtdbQuery(ref(rtdb, 'love/events'), orderByChild('at'), limitToLast(n)), (snap) => {
    const list = [];
    snap.forEach((c) => { list.push({ id: c.key, ...c.val() }); });
    cb(list);
  }, () => cb([]));
}

export function subscribeCustom(uid, cb) {
  return onValue(ref(rtdb, `love/custom/${uid}`), (s) => cb(Object.entries(s.val() || {}).map(([id, v]) => ({ id, ...v }))), () => cb([]));
}
export function addCustom(uid, emoji, text) {
  const e = cleanText(emoji, 16, { multiline: false });
  const t = cleanText(text, 60, { multiline: false });
  if (!e || !t) throw new Error('Emoji ve metin gerekli.');
  return set(push(ref(rtdb, `love/custom/${uid}`)), { emoji: e, text: t });
}
export const removeCustom = (uid, id) => remove(ref(rtdb, `love/custom/${uid}/${id}`));

export function subscribeSeen(uid, cb) {
  return onValue(ref(rtdb, `love/seen/${uid}`), (s) => cb(Number(s.val()) || 0), () => cb(0));
}
export const markLoveSeen = (uid, at) => set(ref(rtdb, `love/seen/${uid}`), at).catch(() => {});
