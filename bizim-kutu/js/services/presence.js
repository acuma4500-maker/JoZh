// Çevrim içi durum: presence/{uid}/connections/{bağlantı} + lastSeen (sunucu zamanı).
// Her sekme/cihaz kendi bağlantı kaydını ekler: { state: 'active'|'away', act, at }.
// onDisconnect() sunucu tarafında çalıştığı için sekme çöktüğünde veya internet koptuğunda da kayıt silinir.
// - Arka planda kalan sekme ya da 5 dk dokunulmayan ekran "uzakta" sayılır (aktif kullanım değildir).
// - Birden fazla sekme/cihaz: herhangi biri aktifse aktif; aktivite en son aktif olan bağlantıdan alınır.
// - presence/{uid}/dnd: rahatsız etmeyin · presence/{uid}/hide: aktiviteyi gizle (yalnızca çevrim içi/uzakta görünür)
import { rtdb } from '../firebase-config.js';
import { ref, onValue, push, set, update, onDisconnect, rtdbServerTimestamp, remove } from '../vendor/firebase.js';
import { setState, getState, subscribe, serverNow } from '../state.js';

const IDLE_MS = 5 * 60 * 1000;
let myConnRef = null;
let unsubs = [];
let current = { state: '', act: '' };

export { activityOf, summarize, presenceText, dotClass } from '../utils/presence-logic.js';
import { activityOf, summarize } from '../utils/presence-logic.js';

export function startPresence(uid) {
  stopPresence();
  current = { state: '', act: '' };
  let lastInput = Date.now();
  const desired = () => ({
    state: document.visibilityState === 'visible' && Date.now() - lastInput < IDLE_MS ? 'active' : 'away',
    act: activityOf(getState().route || ''),
  });
  const push2 = () => {
    if (!myConnRef) return;
    const d = desired();
    if (d.state === current.state && d.act === current.act) return;
    current = d;
    set(myConnRef, { ...d, at: rtdbServerTimestamp() }).catch(() => {});
  };
  const connectedRef = ref(rtdb, '.info/connected');
  unsubs.push(onValue(connectedRef, async (snap) => {
    const connected = snap.val() === true;
    setState({ connected });
    if (!connected) return;
    try {
      const conn = push(ref(rtdb, `presence/${uid}/connections`));
      // Önce onDisconnect kur, sonra kendini çevrim içi yaz (sıralama önemli).
      await onDisconnect(conn).remove();
      const seenRef = ref(rtdb, `presence/${uid}/lastSeen`);
      const hideSeen = !!getState().prefs?.hideLastSeen; // "Son görülmemi gizle": kayıt hiç tutulmaz
      if (hideSeen) await onDisconnect(seenRef).remove(); else await onDisconnect(seenRef).set(rtdbServerTimestamp());
      current = desired();
      await set(conn, { ...current, at: rtdbServerTimestamp() });
      if (hideSeen) await remove(seenRef); else await set(seenRef, rtdbServerTimestamp());
      myConnRef = conn;
    } catch (e) { console.warn('presence', e); }
  }));
  unsubs.push(onValue(ref(rtdb, '.info/serverTimeOffset'), (snap) => setState({ serverOffset: Number(snap.val()) || 0 })));

  let raw = {}, typing = {};
  const recompute = () => {
    const presence = {};
    const now = serverNow();
    for (const u of new Set([...Object.keys(raw), ...Object.keys(typing)])) presence[u] = summarize(raw[u], typing[u], now);
    setState({ presence });
  };
  unsubs.push(onValue(ref(rtdb, 'presence'), (snap) => { raw = snap.val() || {}; recompute(); }, (err) => console.warn('presence listen', err)));
  unsubs.push(onValue(ref(rtdb, 'typing'), (snap) => { typing = snap.val() || {}; recompute(); }, () => {}));
  // "yazıyor" sinyali eskiyince kalksın
  const tTimer = setInterval(() => { if (Object.keys(typing).length) recompute(); }, 3000);
  unsubs.push(() => clearInterval(tTimer));

  // Aktif/uzakta ve aktivite takibi
  const onInput = () => { const wasIdle = Date.now() - lastInput >= IDLE_MS; lastInput = Date.now(); if (wasIdle) push2(); };
  const evs = ['pointerdown', 'keydown', 'touchstart', 'wheel'];
  evs.forEach((e) => window.addEventListener(e, onInput, { passive: true }));
  document.addEventListener('visibilitychange', push2);
  const idleTimer = setInterval(push2, 30000);
  const unRoute = subscribe(push2, ['route']);
  unsubs.push(() => { evs.forEach((e) => window.removeEventListener(e, onInput)); document.removeEventListener('visibilitychange', push2); clearInterval(idleTimer); unRoute(); });
}

/** "Son görülmemi gizle": açıkken son görülme zamanı veritabanından silinir ve hiç yazılmaz. */
export async function setLastSeenHidden(uid, hidden) {
  const seenRef = ref(rtdb, `presence/${uid}/lastSeen`);
  if (hidden) { await onDisconnect(seenRef).remove(); await remove(seenRef); }
  else { await onDisconnect(seenRef).set(rtdbServerTimestamp()); await set(seenRef, rtdbServerTimestamp()); }
}

/** Rahatsız etmeyin / aktiviteyi gizle (iki cihazda da geçerli). */
export function setPresenceFlags(uid, flags) {
  const patch = {};
  if ('dnd' in flags) patch.dnd = flags.dnd ? true : null;
  if ('hide' in flags) patch.hide = flags.hide ? true : null;
  return update(ref(rtdb, `presence/${uid}`), patch);
}

/** Çıkışta: bağlantı kaydını sil, son görülmeyi yaz. */
export async function stopPresence() {
  const uid = getState().uid;
  unsubs.forEach((u) => u()); unsubs = [];
  if (myConnRef && uid) {
    try {
      await remove(myConnRef);
      if (!getState().prefs?.hideLastSeen) await set(ref(rtdb, `presence/${uid}/lastSeen`), rtdbServerTimestamp());
    } catch {}
  }
  myConnRef = null;
}

export const isOnline = (uid) => !!getState().presence[uid]?.online;
