// Realtime Database: sohbet, yazıyor göstergesi, iletildi/görüldü bilgileri.
import { rtdb } from '../firebase-config.js';
import {
  ref, push, set, update, onValue, onChildAdded, onChildChanged, onChildRemoved, get,
  rtdbQuery, orderByKey, orderByChild, startAt, limitToLast, endBefore, rtdbServerTimestamp, onDisconnect
} from '../vendor/firebase.js';
import { LIMITS, cleanText } from '../utils/validation.js';

const messagesRef = () => ref(rtdb, 'chat/messages');

const toMsg = (snap) => ({ id: snap.key, ...snap.val() });

/** Son n mesajı canlı dinler. Dönüş: abonelikten çıkış. */
export function subscribeMessages({ onAdd, onChange, onRemove, onError }, n = 40) {
  const q = rtdbQuery(messagesRef(), orderByKey(), limitToLast(n));
  const u1 = onChildAdded(q, (s) => onAdd?.(toMsg(s)), onError);
  const u2 = onChildChanged(q, (s) => onChange?.(toMsg(s)), onError);
  const u3 = onChildRemoved(q, (s) => onRemove?.(s.key), onError);
  return () => { u1(); u2(); u3(); };
}

/** Daha eski mesajları sayfalı getirir. */
export async function loadOlderMessages(beforeKey, n = 40) {
  const snap = await get(rtdbQuery(messagesRef(), orderByKey(), endBefore(beforeKey), limitToLast(n)));
  const out = [];
  snap.forEach((c) => { out.push(toMsg(c)); });
  return out;
}

/** Son mesajları dinler (ana sayfa, okunmamış sayacı, bildirimler). */
export function subscribeRecent(cb, n = 30) {
  return onValue(rtdbQuery(messagesRef(), orderByKey(), limitToLast(n)), (snap) => {
    const list = [];
    snap.forEach((c) => { list.push(toMsg(c)); });
    cb(list);
  }, (e) => console.warn('recent messages', e));
}

/**
 * Okunmamış mesajlar: readAt'ten sonraki TÜM partner mesajlarını sayar (son 30 ile sınırlı değil).
 * readAt değişince sorgu yeniden kurulur. Dönüş: { update(readAt), stop() }
 */
export function subscribeUnread(myUid, cb) {
  let unsub = null, current = -1;
  const start = (readAt) => {
    if (readAt === current) return;
    current = readAt;
    unsub?.();
    const q = rtdbQuery(messagesRef(), orderByChild('ts'), startAt((readAt || 0) + 1));
    unsub = onValue(q, (snap) => {
      let n = 0;
      snap.forEach((c) => { const m = c.val(); if (m && m.uid !== myUid && !m.deleted && typeof m.ts === 'number') n += 1; });
      cb(n);
    }, (e) => console.warn('unread', e));
  };
  return { update: start, stop: () => { unsub?.(); unsub = null; } };
}

// --- Giden kutusu: gönderilmemiş mesajlar cihazda saklanır (sayfa kapansa bile kaybolmaz) ---
const outboxKey = (uid) => `bk.outbox.${uid}`;
export function readOutbox(uid) {
  try { const v = JSON.parse(localStorage.getItem(outboxKey(uid)) || '[]'); return Array.isArray(v) ? v.filter((x) => x && x.id && typeof x.text === 'string') : []; } catch { return []; }
}
function writeOutbox(uid, list) { try { localStorage.setItem(outboxKey(uid), JSON.stringify(list.slice(-50))); } catch {} }
function outboxPut(uid, item) { writeOutbox(uid, [...readOutbox(uid).filter((x) => x.id !== item.id), item]); }
export function outboxRemove(uid, id) { writeOutbox(uid, readOutbox(uid).filter((x) => x.id !== id)); }

/** Mesaj sunucuda var mı? (giden kutusundaki mesaj daha önce ulaşmış olabilir) */
export async function messageExists(id) {
  try { return (await get(ref(rtdb, `chat/messages/${id}`))).exists(); } catch { return false; }
}

/**
 * Mesaj gönderir. Anahtar hemen döner; `done` sunucu onayında çözülür.
 * Gönderilene kadar mesaj cihazdaki giden kutusunda durur; başarısız olursa orada "gönderilemedi" olarak kalır.
 */
export function sendMessage(uid, text) {
  const clean = cleanText(text, LIMITS.message);
  if (!clean) throw new Error('Boş mesaj gönderilemez.');
  const r = push(messagesRef());
  outboxPut(uid, { id: r.key, text: clean, at: Date.now() });
  const done = set(r, { uid, text: clean, ts: rtdbServerTimestamp() })
    .then(() => { outboxRemove(uid, r.key); })
    .catch((e) => { outboxPut(uid, { id: r.key, text: clean, at: Date.now(), failed: true }); throw e; });
  return { id: r.key, text: clean, done };
}

/** Gönderilemeyen mesajı yeniden gönderir (yeni anahtarla; eskisi giden kutusundan kalkar). */
export function resendMessage(uid, item) {
  outboxRemove(uid, item.id);
  return sendMessage(uid, item.text);
}

/** Mesajı herkes için siler (yalnızca gönderen; kurallar da bunu zorlar). */
export function deleteMessage(id) {
  return update(ref(rtdb, `chat/messages/${id}`), { text: '', deleted: true });
}

// --- Yazıyor göstergesi ---
// Yazarken sinyal en fazla 2 sn'de bir yenilenir (karşı taraf 8 sn içinde yenilenmeyen sinyali yok sayar).
export const TYPING_REFRESH_MS = 2000;
export const TYPING_STALE_MS = 8000;
let typingSet = false;
let lastTypingWrite = 0;
export function setTyping(uid, typing) {
  if (!typing && !typingSet) return Promise.resolve();
  if (typing && typingSet && Date.now() - lastTypingWrite < TYPING_REFRESH_MS) return Promise.resolve();
  typingSet = typing;
  lastTypingWrite = typing ? Date.now() : 0;
  const r = ref(rtdb, `typing/${uid}`);
  if (typing) onDisconnect(r).remove().catch(() => {});
  return set(r, typing ? { typing: true, ts: rtdbServerTimestamp() } : null).catch(() => {});
}
export function subscribeTyping(partnerUid, cb) {
  return onValue(ref(rtdb, `typing/${partnerUid}`), (s) => cb(s.val()), () => cb(null));
}

// --- İletildi / görüldü ---
// İstenen değer (want) yalnızca sunucu yazımı başarılı olunca "yazıldı" (lastWritten) sayılır;
// başarısız yazım birkaç saniye sonra yeniden denenir.
const lastWritten = { readAt: 0, deliveredAt: 0 };
const want = { readAt: 0, deliveredAt: 0 };
let flushing = false, again = false, retryTimer = 0, receiptUid = null;
/** Monoton artan şekilde okuma/iletme zamanını yazar. */
export function markReceipt(uid, kind, ts) {
  if (!ts || ts <= want[kind]) return;
  want[kind] = ts;
  if (kind === 'readAt' && ts > want.deliveredAt) want.deliveredAt = ts; // okunan, iletilmiştir
  receiptUid = uid;
  flushReceipts();
}
async function flushReceipts() {
  if (!receiptUid) return;
  if (flushing) { again = true; return; }
  const patch = {};
  for (const k of ['readAt', 'deliveredAt']) if (want[k] > lastWritten[k]) patch[k] = want[k];
  if (!Object.keys(patch).length) return;
  flushing = true;
  try {
    await update(ref(rtdb, `chat/readReceipts/${receiptUid}`), patch);
    for (const [k, v] of Object.entries(patch)) lastWritten[k] = Math.max(lastWritten[k], v);
  } catch (e) {
    console.warn('receipt', e?.code || e);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(flushReceipts, 5000);
  } finally {
    flushing = false;
    if (again) { again = false; flushReceipts(); }
  }
}
export function primeReceipts(own) {
  lastWritten.readAt = Math.max(lastWritten.readAt, own?.readAt || 0);
  lastWritten.deliveredAt = Math.max(lastWritten.deliveredAt, own?.deliveredAt || 0);
  want.readAt = Math.max(want.readAt, lastWritten.readAt);
  want.deliveredAt = Math.max(want.deliveredAt, lastWritten.deliveredAt);
}
/** Çıkışta (başka kullanıcıyla giriş yapılırsa) önceki değerler taşınmasın. */
export function resetReceipts() {
  for (const o of [lastWritten, want]) { o.readAt = 0; o.deliveredAt = 0; }
  clearTimeout(retryTimer); receiptUid = null;
}
export function subscribeReceipts(cb) {
  return onValue(ref(rtdb, 'chat/readReceipts'), (s) => cb(s.val() || {}), (e) => console.warn('receipts', e));
}

export { messageStatus, unreadCount } from '../utils/chat-logic.js';
