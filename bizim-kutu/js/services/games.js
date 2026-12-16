// Oyun merkezi altyapısı (Realtime Database):
//   games/invitations/{id}  — davetler (bekliyor → kabul/ret/iptal)
//   games/sessions/{id}     — oyun oturumu (davet kimliğiyle aynı); durum, sıra, oyuncular
//   games/scores/{oyun}/{uid|draw} — toplam galibiyetler
//   games/history/{oturum}_{tur}   — oyun sonucu özeti (bir kez yazılır; skorun bir kez artmasını sağlar)
//   games/sealed/{oturum}/…  — mühürlü cevaplar (karşı taraf ancak kendi cevabını yazınca okur)
//   games/private/{oturum}/{uid} — yalnızca sahibinin okuyabildiği gizli oyun verisi (gemi konumu, kelime)
//   games/draw/{oturum}/t{tur} — Çiz ve Tahmin Et çizgi koordinatları
// Hamleler RTDB işlemleriyle (transaction) yazılır; aynı anda yapılan hamleler çakışmaz.
import { rtdb } from '../firebase-config.js';
import {
  ref, push, set, update, remove, onValue, get, rtdbQuery, orderByChild, limitToLast, endBefore,
  rtdbServerTimestamp, rtdbTransaction, onDisconnect
} from '../vendor/firebase.js';
import { getState, serverNow } from '../state.js';
import { gameById } from '../games/registry.js';
import { notify } from './notifications.js';
import { userName } from '../constants.js';

export const INVITE_TTL = 2 * 60 * 1000;

export async function loadGame(id) {
  const g = gameById(id);
  if (!g) throw new Error('Bilinmeyen oyun.');
  return (await g.module()).default;
}

export async function sendInvite(gameId) {
  const { uid, partnerUid, presence } = getState();
  if (!presence[partnerUid]?.online) throw new Error(`${userName(partnerUid)} şu an çevrim dışı. Canlı oyunlar ikiniz de çevrim içiyken başlar.`);
  const r = push(ref(rtdb, 'games/invitations'));
  await set(r, { from: uid, to: partnerUid, game: gameId, status: 'pending', createdAt: rtdbServerTimestamp() });
  const g = gameById(gameId);
  notify('game_invite', { title: `${userName(uid)} seni ${g.name} oynamaya çağırıyor`, body: 'Oyun merkezinden kabul edebilirsin.', link: '#/games', key: r.key });
  return r.key;
}

export function subscribeInvites(cb) {
  const q = rtdbQuery(ref(rtdb, 'games/invitations'), orderByChild('createdAt'), limitToLast(20));
  return onValue(q, (snap) => {
    const list = [];
    snap.forEach((c) => { list.push({ id: c.key, ...c.val() }); });
    cb(list.reverse());
  }, (e) => console.warn('invites', e));
}

export const isInviteLive = (inv, now = serverNow()) => inv.status === 'pending' && typeof inv.createdAt === 'number' && now - inv.createdAt < INVITE_TTL;

/**
 * Daveti kabul eder. İki aşama, ikisi de atomik:
 *  1) Davet durumu "bekliyor → kabul" (yalnızca bir cihaz başarır; süresi dolmuşsa olmaz)
 *  2) Oturum yalnızca henüz yoksa oluşturulur (var olan oturumun üzerine asla yazılmaz)
 * Aynı davet iki cihazdan aynı anda kabul edilse bile tek oturum oluşur.
 */
export async function acceptInvite(inv) {
  const { uid } = getState();
  if (inv.to !== uid) throw new Error('Bu davet sana ait değil.');
  if (!isInviteLive(inv)) throw new Error('Davetin süresi dolmuş.');
  const mod = await loadGame(inv.game);
  const players = [inv.from, inv.to];
  const state = await mod.create({ players, host: inv.from, prev: null });
  let reason = '';
  const res = await rtdbTransaction(ref(rtdb, `games/invitations/${inv.id}`), (cur) => {
    if (cur === null) return cur; // yerel önbellek boş: sunucu verisiyle yeniden denenir
    if (cur.to !== uid) { reason = 'Bu davet sana ait değil.'; return undefined; }
    if (cur.status !== 'pending') { reason = cur.status; return undefined; }
    if (serverNow() - (cur.createdAt || 0) >= INVITE_TTL) { reason = 'Davetin süresi dolmuş.'; return undefined; }
    return { ...cur, status: 'accepted', respondedAt: rtdbServerTimestamp() };
  }, { applyLocally: false });
  if (!res.committed) {
    if (reason === 'accepted') return inv.id; // başka cihazımdan zaten kabul edildi: aynı oyuna katıl
    throw new Error(reason === 'cancelled' ? 'Davet geri çekildi.' : reason === 'declined' ? 'Bu daveti reddettin.' : reason || 'Davet artık geçerli değil.');
  }
  await rtdbTransaction(sessionRef(inv.id), (cur) => (cur === null ? {
    game: inv.game, players: { [inv.from]: true, [inv.to]: true }, host: inv.from,
    status: 'active', round: 1, state, createdAt: rtdbServerTimestamp(), updatedAt: rtdbServerTimestamp()
  } : undefined), { applyLocally: false });
  const g = gameById(inv.game);
  notify('game_accept', { title: `${userName(uid)} ${g.name} davetini kabul etti`, body: 'Oyun başladı!', link: `#/play/${inv.id}`, key: inv.id });
  return inv.id;
}

/** Bekleyen daveti atomik olarak reddeder/geri çeker (kabul edilmiş davet değişmez). */
async function closeInvite(inv, status) {
  const res = await rtdbTransaction(ref(rtdb, `games/invitations/${inv.id}`), (cur) => {
    if (cur === null) return cur;
    if (cur.status !== 'pending') return undefined;
    return { ...cur, status, respondedAt: rtdbServerTimestamp() };
  }, { applyLocally: false });
  if (!res.committed && res.snapshot.val()?.status === 'accepted') throw new Error('Davet zaten kabul edildi.');
}
export const declineInvite = (inv) => closeInvite(inv, 'declined');
export const cancelInvite = (inv) => closeInvite(inv, 'cancelled');

/**
 * Temizlik: 1 günden eski kendi davetlerim ve 7 günden eski BİTMİŞ oyun oturumları.
 * Oyun sonuçları games/history'de özet olarak kalır (skorlar silinmez).
 */
export async function cleanupOldGames() {
  const { uid } = getState();
  const now = serverNow();
  const jobs = [];
  try {
    const snap = await get(rtdbQuery(ref(rtdb, 'games/invitations'), orderByChild('createdAt'), limitToLast(100)));
    snap.forEach((c) => {
      const v = c.val();
      if (v.from === uid && now - (v.createdAt || 0) > 86400000) jobs.push(remove(c.ref));
    });
  } catch {}
  try {
    const snap = await get(rtdbQuery(ref(rtdb, 'games/sessions'), orderByChild('createdAt'), endBefore(now - 7 * 86400000), limitToLast(50)));
    snap.forEach((c) => {
      const v = c.val();
      if (v?.players?.[uid] && v.status !== 'active') {
        // Önce oyuna bağlı gizli veriler (mühürlü cevaplar, gizli tahta/kelime, çizimler), sonra oturum
        const sid = c.key;
        jobs.push(Promise.allSettled([
          remove(ref(rtdb, `games/sealed/${sid}`)), remove(ref(rtdb, `games/private/${sid}/${uid}`)), remove(ref(rtdb, `games/draw/${sid}`)),
        ]).then(() => remove(c.ref)));
      }
    });
  } catch {}
  await Promise.allSettled(jobs);
}

/**
 * Oyun sonucunu TAM BİR KEZ işler: games/history/{oturum}_{tur} kaydı yalnızca yoksa oluşturulur;
 * bunu başaran cihaz skoru artırır. Aynı sonuç iki kez gelirse skor iki kez artmaz.
 */
export async function recordResult(sid, round, gameId, winner, scored = true) {
  const id = `${sid}_${round || 1}`;
  const res = await rtdbTransaction(ref(rtdb, `games/history/${id}`), (cur) => (cur === null
    ? { game: gameId, winner: winner || 'none', at: rtdbServerTimestamp() } : undefined), { applyLocally: false });
  if (res.committed && scored && winner) await addScore(gameId, winner);
  return res.committed;
}

// --- Oturum ---
export const sessionRef = (sid) => ref(rtdb, `games/sessions/${sid}`);

export function subscribeSession(sid, cb, onError) {
  return onValue(sessionRef(sid), (s) => cb(s.exists() ? { id: sid, ...s.val() } : null), onError);
}

/**
 * Oturum üzerinde atomik değişiklik. mutator(session) yeni oturumu döndürür ya da
 * değişiklik yoksa undefined. Döner: { committed, session }
 */
export async function act(sid, mutator) {
  const res = await rtdbTransaction(sessionRef(sid), (cur) => {
    if (cur === null) return cur; // yerel önbellek boş: sunucu verisiyle yeniden denenir
    const draft = structuredClone(cur);
    const next = mutator(draft);
    if (next === undefined) return undefined; // vazgeç
    next.updatedAt = rtdbServerTimestamp();
    return next;
  }, { applyLocally: true });
  return { committed: res.committed, session: res.snapshot.val() };
}

/** Oyuncunun oyunda olduğunu bildirir; bağlantı koparsa sunucu kaydı siler. */
export async function joinSession(sid, uid) {
  const r = ref(rtdb, `games/sessions/${sid}/here/${uid}`);
  await onDisconnect(r).remove();
  await set(r, true);
  return async () => { try { await onDisconnect(r).cancel(); await remove(r); } catch {} };
}

export async function addScore(gameId, key) {
  for (let i = 0; i < 3; i++) {
    try { await rtdbTransaction(ref(rtdb, `games/scores/${gameId}/${key}`), (v) => (typeof v === 'number' ? v + 1 : 1)); return; }
    catch (e) { console.warn('skor', e?.code || e); await new Promise((r) => setTimeout(r, 1500 * (i + 1))); }
  }
}

export function subscribeScores(gameId, cb) {
  return onValue(ref(rtdb, `games/scores/${gameId}`), (s) => cb(s.val() || {}), () => cb({}));
}
