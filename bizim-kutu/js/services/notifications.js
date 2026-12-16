// Uygulama içi bildirim merkezi (Firestore: couples/main/notifications).
// Mesaj bildirimleri ayrıca sohbetin okundu bilgisinden türetilir (her mesaj için belge yazılmaz).
import { col, docRef, listen, query, where, orderBy, limit, startAfter, serverTimestamp } from './firestore.js';
import { addDoc, setDoc, updateDoc, writeBatch, deleteDoc, getDocs } from '../vendor/firebase.js';
import { db } from '../firebase-config.js';
import { getState, setState } from '../state.js';
import { cleanText, LIMITS } from '../utils/validation.js';
import { toast } from '../utils/ui.js';
import { on } from '../features.js';

const PREF_OF = { message: 'message', game_invite: 'game', game_accept: 'game', memory: 'memory', task: 'task', task_done: 'task', love: 'love', watch: 'watch', mood: 'mood', letter: 'letter', question: 'question', event: 'event', plan: 'event', goal: 'memory', comment: 'memory' };
export const NOTIF_EMOJI = { message: '💬', game_invite: '🎮', game_accept: '🎉', memory: '📖', task: '📝', task_done: '✅', love: '💗', mood: '💭', letter: '💌', question: '💬', event: '📅', plan: '💑', goal: '🌠', comment: '🗨️' };

export function allowed(type) {
  const p = getState().prefs?.notif || {};
  return p[PREF_OF[type] || type] !== false;
}

/** Rahatsız etmeyin açıkken ekranda açılır bildirim gösterilmez (rozetler ve bildirim listesi güncellenir). */
export const quiet = () => !!getState().presence?.[getState().uid]?.dnd;

/** Bildirim belgesi kimliği: aynı olay (ör. aynı görevin tamamlanması) için tek bildirim. */
export const notifId = (type, key) => `${type}_${String(key)}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 120);

/**
 * Partnere bildirim gönderir. Başarısız olsa bile ana işlemi engellemez.
 * `key` verilirse belge kimliği sabittir: aynı olay ikinci kez bildirilemez (kurallar yalnızca oluşturmaya izin verir).
 */
export async function notify(type, { title, body = '', link = '', key = '' }) {
  const { uid, partnerUid } = getState();
  if (!uid || !partnerUid || !on('notifications')) return; // bildirimler bölümü açılınca devreye girer
  const data = {
    type, to: partnerUid, from: uid,
    title: cleanText(title, LIMITS.notifTitle, { multiline: false }),
    body: cleanText(body, LIMITS.notifBody, { multiline: false }),
    link: String(link).slice(0, 100), read: false, createdAt: serverTimestamp()
  };
  try {
    if (key) await setDoc(docRef('notifications', notifId(type, key)), data);
    else await addDoc(col('notifications'), data);
  } catch (e) { console.warn('bildirim gönderilemedi', e?.code || e); } // aynı olay zaten bildirildiyse kurallar reddeder
}

let seen = null;
export const NOTIF_PAGE = 50;
const ms = (n) => n.createdAt?.toMillis?.() || Date.now();

/**
 * Bildirimleri canlı dinler: en yeni NOTIF_PAGE kayıt, sunucuda tarihe göre sıralı.
 * (Bu sorgu "to + createdAt" bileşik dizinini ister; dizin henüz yoksa eski tek alanlı sorguya düşülür.)
 */
export function startNotifications(uid, onNew) {
  seen = null;
  let unsub = null, stopped = false, cleaned = false;
  const handle = (items) => {
    const sorted = items.sort((a, b) => ms(b) - ms(a)).slice(0, NOTIF_PAGE);
    if (!cleaned) { cleaned = true; cleanupOld(uid); }
    const first = seen === null;
    seen ||= new Set();
    for (const n of sorted) {
      if (!seen.has(n.id)) {
        seen.add(n.id);
        if (!first && !n.read && allowed(n.type)) onNew?.(n);
      }
    }
    setState({ notifications: sorted });
  };
  const fallback = () => {
    if (stopped) return;
    console.warn('Bildirim dizini yok: firestore.indexes.json içindeki dizini Firebase\'e ekleyin (FIREBASE_SETUP.md).');
    unsub = listen(query(col('notifications'), where('to', '==', uid), limit(300)), handle, () => {});
  };
  unsub = listen(query(col('notifications'), where('to', '==', uid), orderBy('createdAt', 'desc'), limit(NOTIF_PAGE)), handle,
    (e) => { if (e?.code === 'failed-precondition') fallback(); });
  return () => { stopped = true; unsub?.(); };
}

/** Daha eski bildirimler (sayfalama). */
export async function loadOlderNotifications(uid, before, n = NOTIF_PAGE) {
  const snap = await getDocs(query(col('notifications'), where('to', '==', uid), orderBy('createdAt', 'desc'), startAfter(before), limit(n)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
}

/** Sorgunun TÜM sonuçlarını 400'lük gruplar hâlinde siler/günceller (yalnızca ekrandakiler değil). */
async function batchAll(q, apply, filter = () => true) {
  let total = 0;
  for (let i = 0; i < 20; i++) {
    const snap = await getDocs(query(q, limit(400)));
    const docs = snap.docs.filter((d) => filter(d.data()));
    if (!docs.length) break;
    const batch = writeBatch(db);
    docs.forEach((d) => apply(batch, d.ref));
    await batch.commit();
    total += docs.length;
    if (snap.size < 400 || docs.length < snap.size) break;
  }
  return total;
}

/** Okunmuş ve 14 günden eski bildirimleri temizler (yalnızca ekrandakiler değil, tümü). */
async function cleanupOld(uid) {
  const cutoff = Date.now() - 14 * 86400000;
  try {
    await batchAll(query(col('notifications'), where('to', '==', uid), where('read', '==', true)),
      (b, r) => b.delete(r), (n) => (n.createdAt?.toMillis?.() || Date.now()) < cutoff);
  } catch (e) { console.warn('bildirim temizliği', e?.code || e); }
}

export const markNotificationRead = (id) => updateDoc(docRef('notifications', id), { read: true });

/** Bütün okunmamış bildirimleri okundu yapar (ekranda yüklü olmayanlar dahil). */
export async function markAllRead() {
  const { uid } = getState();
  return batchAll(query(col('notifications'), where('to', '==', uid), where('read', '==', false)), (b, r) => b.update(r, { read: true }));
}

/** Bana gelen bütün bildirimleri siler. */
export async function clearNotifications() {
  const { uid } = getState();
  return batchAll(query(col('notifications'), where('to', '==', uid)), (b, r) => b.delete(r));
}

export const deleteNotification = (id) => deleteDoc(docRef('notifications', id));

/** Sekme arka plandayken tarayıcı bildirimi (izin verildiyse). Push altyapısı gerektirmez. */
export function systemNotify(title, body, link, kind = '') {
  try {
    const s = getState();
    if (!s.prefs.system || !('Notification' in window) || Notification.permission !== 'granted') return;
    if (document.visibilityState === 'visible' || quiet()) return;
    // İçeriği gizle: kilit ekranında yalnızca genel bir metin görünür
    if (s.prefs.hidePreview) { title = 'Bizim Kutu'; body = kind === 'message' ? 'Bizim Kutu\'dan yeni mesajın var 💌' : 'Bizim Kutu\'dan yeni bir bildirimin var'; }
    const n = new Notification(title, { body, icon: 'assets/icons/icon-192.png', tag: link || 'bizim-kutu', badge: 'assets/icons/icon-192.png' });
    n.onclick = () => { window.focus(); if (link) location.hash = link; n.close(); };
  } catch {}
}

export function announce(n) {
  const emoji = NOTIF_EMOJI[n.type] || '🔔';
  if (!quiet()) toast(`${emoji} ${n.title}`, { duration: 4500, action: n.link ? { label: 'Aç', onClick: () => { location.hash = n.link; } } : undefined });
  systemNotify(n.title, n.body, n.link, n.type);
}
