// OYUN — Amiral Battı (8×8). Gemi konumları oturum durumunda DEĞİL, yalnızca sahibinin
// okuyabildiği games/private/{oturum}/{uid} altında tutulur (RTDB kuralı). Durumda yalnızca
// konumların SHA-256 taahhüdü bulunur. Atış yapılınca hedef tarafın cihazı kendi gemilerine bakıp
// "isabet/ıska" cevabını yazar. Oyun sonunda iki taraf da tahtasını açıklar; cihazlar taahhüdü ve
// verilen tüm cevapları doğrular (hile yapılırsa sonuç ekranında görünür).
import { h, add, clear, randomInt, randomId, sha256Hex } from '../utils/helpers.js';
import { rtdb } from '../firebase-config.js';
import { ref, set, get } from '../vendor/firebase.js';
import { otherOf, turnBanner, resultTitle } from './common.js';
import { playSound } from '../utils/sound.js';

export const N = 8;
export const FLEET = [4, 3, 3, 2, 2];
export const TOTAL = FLEET.reduce((a, b) => a + b, 0);
const COLS = 'ABCDEFGH';
export const cellName = (i) => `${COLS[i % N]}${Math.floor(i / N) + 1}`;

/** Rastgele, üst üste binmeyen ve birbirine değmeyen filo yerleşimi. */
export function randomFleet(rnd = randomInt) {
  for (let attempt = 0; attempt < 500; attempt++) {
    const taken = new Set(); const ships = [];
    let ok = true;
    for (const len of FLEET) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const horiz = rnd(2) === 0;
        const r = rnd(horiz ? N : N - len + 1), c = rnd(horiz ? N - len + 1 : N);
        const cells = Array.from({ length: len }, (_, k) => (horiz ? r * N + c + k : (r + k) * N + c));
        const touches = cells.some((i) => {
          const rr = Math.floor(i / N), cc = i % N;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const r2 = rr + dr, c2 = cc + dc;
            if (r2 >= 0 && r2 < N && c2 >= 0 && c2 < N && taken.has(r2 * N + c2)) return true;
          }
          return false;
        });
        if (!touches) { cells.forEach((i) => taken.add(i)); ships.push(cells); placed = true; }
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return ships;
  }
  throw new Error('Yerleşim üretilemedi');
}

/** Filo geçerli mi (boyutlar, düz çizgi, çakışma yok). */
export function validFleet(ships) {
  if (!Array.isArray(ships) || ships.length !== FLEET.length) return false;
  const lens = ships.map((s) => s.length).sort((a, b) => b - a);
  if (lens.join() !== [...FLEET].sort((a, b) => b - a).join()) return false;
  const all = new Set();
  for (const s of ships) {
    const sorted = [...s].sort((a, b) => a - b);
    const horiz = sorted.every((x, k) => x === sorted[0] + k && Math.floor(x / N) === Math.floor(sorted[0] / N));
    const vert = sorted.every((x, k) => x === sorted[0] + k * N);
    if (!horiz && !vert) return false;
    for (const x of s) { if (x < 0 || x >= N * N || all.has(x)) return false; all.add(x); }
  }
  return true;
}
export const fleetText = (ships) => ships.map((s) => [...s].sort((a, b) => a - b).join('.')).join('|');
export const commitOf = (ships, nonce) => sha256Hex(`${nonce}:${fleetText(ships)}`);

/** Atış cevabı: 'h' (isabet) / 'm' (ıska) ve batırılan gemi varsa uzunluğu. */
export function answerShot(ships, shotsOnMe, i) {
  const ship = ships.find((s) => s.includes(i));
  if (!ship) return { r: 'm', sunk: 0 };
  const hits = new Set([...Object.entries(shotsOnMe || {}).filter(([, v]) => v === 'h').map(([k]) => +k), i]);
  return { r: 'h', sunk: ship.every((x) => hits.has(x)) ? ship.length : 0 };
}

/** Açıklanan tahtaya göre verilen cevaplar doğru muydu? */
export function auditShots(ships, shotsOnOwner) {
  const cells = new Set(ships.flat());
  return Object.entries(shotsOnOwner || {}).every(([k, v]) => v === 'p' || (v === 'h') === cells.has(+k));
}

const privRef = (sid, uid) => ref(rtdb, `games/private/${sid}/${uid}`);

export default {
  create({ players, host, prev }) {
    const starter = prev ? otherOf(players, prev.starter) : host;
    return { phase: 'place', starter, turn: starter, ready: {}, shots: { [players[0]]: { x: 'x' }, [players[1]]: { x: 'x' } },
      hits: { [players[0]]: 0, [players[1]]: 0 }, sunk: { [players[0]]: 0, [players[1]]: 0 }, pending: null, revealed: {}, log: '' };
  },

  mount(el, api) {
    const root = h('div', { class: 'bship' });
    add(el, root);
    let fleet = null, nonce = null, answering = '', revealing = false, renderTok = 0;
    const players = () => Object.keys(api.session.players);

    // Bu oturum için kayıtlı gemilerim (başka cihazdan da okunabilir: kural kişiye göre)
    const loadMine = async () => {
      if (fleet) return fleet;
      try {
        const snap = await get(privRef(api.sid, api.me));
        const v = snap.exists() ? JSON.parse(snap.val().v) : null;
        if (v && v.round === (api.session.round || 1) && validFleet(v.ships)) { fleet = v.ships; nonce = v.nonce; }
      } catch {}
      return fleet;
    };

    async function ready() {
      if (!fleet) return;
      nonce = randomId(16);
      const hash = await commitOf(fleet, nonce);
      await set(privRef(api.sid, api.me), { v: JSON.stringify({ ships: fleet, nonce, round: api.session.round || 1 }) });
      await api.act((sess, st) => {
        if (st.phase !== 'place' || st.ready?.[api.me]) return undefined;
        st.ready = { ...(st.ready || {}), [api.me]: hash };
        if (players().every((p) => st.ready[p])) { st.phase = 'play'; st.turn = st.starter; }
        return sess;
      });
    }

    const fire = (i) => api.act((sess, st) => {
      if (st.phase !== 'play' || st.turn !== api.me || st.pending || st.shots?.[api.me]?.[i]) return undefined;
      st.shots[api.me] = { ...(st.shots[api.me] || {}), [i]: 'p' };
      st.pending = { by: api.me, i };
      return sess;
    });

    // Rakibin atışını kendi gemilerime göre cevapla
    async function answer(s) {
      const st = s.state; const p = st.pending;
      if (!p || p.by === api.me || st.phase !== 'play') return;
      const key = `${s.round}-${p.by}-${p.i}`;
      if (answering === key) return;
      answering = key;
      const ships = await loadMine();
      if (!ships) { answering = ''; return; }
      const res = answerShot(ships, st.shots?.[p.by], p.i);
      await api.act((sess, cur) => {
        if (!cur.pending || cur.pending.by !== p.by || cur.pending.i !== p.i) return undefined;
        cur.shots[p.by][p.i] = res.r;
        cur.pending = null;
        if (res.r === 'h') {
          cur.hits[p.by] = (cur.hits[p.by] || 0) + 1;
          if (res.sunk) cur.sunk[p.by] = (cur.sunk[p.by] || 0) + 1;
          cur.log = res.sunk ? `💥 ${api.name(p.by)} ${res.sunk}'lük gemiyi batırdı!` : `🔥 ${api.name(p.by)} isabet ettirdi (${cellName(p.i)}), tekrar atar.`;
          if (cur.hits[p.by] >= TOTAL) { cur.phase = 'reveal'; cur.winnerPending = p.by; cur.log = `🏆 ${api.name(p.by)} tüm filoyu batırdı!`; }
        } else { cur.turn = api.me; cur.log = `🌊 ${api.name(p.by)} ıskaladı (${cellName(p.i)}).`; }
        return sess;
      });
      answering = '';
    }

    // Oyun sonu: tahtamı açıkla; iki taraf da açıklayınca oyun biter
    async function reveal(s) {
      const st = s.state;
      if (st.phase !== 'reveal' || st.revealed?.[api.me] || revealing) return;
      revealing = true;
      const ships = await loadMine();
      if (!ships) { revealing = false; return; }
      await api.act((sess, cur) => {
        if (cur.phase !== 'reveal' || cur.revealed?.[api.me]) return undefined;
        cur.revealed = { ...(cur.revealed || {}), [api.me]: { f: fleetText(ships), n: nonce } };
        if (players().every((p) => cur.revealed[p])) { cur.phase = 'done'; sess.status = 'finished'; sess.result = { winner: cur.winnerPending }; }
        return sess;
      });
      revealing = false;
    }

    const grid = (label, cls, cellFn) => h('div', { class: 'bship__side' }, h('h4', {}, label),
      h('div', { class: `bship__grid ${cls}`, role: 'grid', 'aria-label': label }, Array.from({ length: N * N }, (_, i) => cellFn(i))));

    async function render(s) {
      const st = s.state;
      const tok = ++renderTok;
      if (st.phase !== 'place') await loadMine();
      if (tok !== renderTok) return;
      clear(root);
      add(root, h('div', { class: 'score-mini' }, `Batırılan gemi — ${api.name(api.me)}: ${st.sunk?.[api.me] || 0}/${FLEET.length} · ${api.name(api.partner)}: ${st.sunk?.[api.partner] || 0}/${FLEET.length}`));
      if (st.phase === 'place') {
        if (st.ready?.[api.me]) {
          add(root, h('div', { class: 'notice notice--ok' }, '⚓ Filon hazır ve gizli. Rakip konumlarını göremez.'), h('p', { class: 'muted center' }, `${api.name(api.partner)} gemilerini yerleştiriyor…`));
          if (fleet) add(root, grid('Senin denizin', 'is-mine', (i) => h('span', { class: `bship__cell${fleet.flat().includes(i) ? ' is-ship' : ''}` })));
          return;
        }
        if (!fleet) fleet = randomFleet();
        add(root, h('p', { class: 'muted' }, `Filon: ${FLEET.join(', ')} kareli gemiler. Beğenmezsen karıştır, sonra “Hazırım” de.`),
          grid('Senin denizin', 'is-mine', (i) => h('span', { class: `bship__cell${fleet.flat().includes(i) ? ' is-ship' : ''}` })),
          h('div', { class: 'row row--center' },
            h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { fleet = randomFleet(); render(api.session); } }, '🔀 Karıştır'),
            h('button', { class: 'btn btn--primary', type: 'button', onclick: (e) => { e.currentTarget.disabled = true; ready(); } }, '⚓ Hazırım')));
        return;
      }
      if (st.phase === 'play') {
        add(root, st.pending ? h('div', { class: 'turn-banner' }, st.pending.by === api.me ? `Atış: ${cellName(st.pending.i)} — cevap bekleniyor…` : `${api.name(st.pending.by)} ${cellName(st.pending.i)} karesine attı!`)
          : turnBanner(api, st.turn, 'Sıra sende! Rakip denizden bir kare seç 🎯', `${api.name(st.turn)} nişan alıyor…`));
        if (st.log) add(root, h('p', { class: 'notice' }, st.log));
        answer(s);
      }
      if (st.phase === 'reveal' || st.phase === 'done') {
        add(root, h('p', { class: 'notice notice--ok' }, st.log || 'Oyun bitti; tahtalar açılıyor…'));
        reveal(s);
      }
      const myShots = st.shots?.[api.me] || {}, theirShots = st.shots?.[api.partner] || {};
      const canFire = st.phase === 'play' && st.turn === api.me && !st.pending;
      const mine = new Set((fleet || []).flat());
      const enemyShips = st.revealed?.[api.partner] ? new Set(st.revealed[api.partner].f.split('|').flatMap((x) => x.split('.').map(Number))) : null;
      add(root, h('div', { class: 'bship__boards' },
        grid('Rakip deniz', 'is-enemy', (i) => {
          const v = myShots[i];
          return h('button', { class: `bship__cell${v === 'h' ? ' is-hit' : v === 'm' ? ' is-miss' : v === 'p' ? ' is-pending' : ''}${enemyShips?.has(i) && !v ? ' is-ship' : ''}`, type: 'button',
            disabled: !canFire || !!v, 'aria-label': `${cellName(i)}${v === 'h' ? ' isabet' : v === 'm' ? ' ıska' : ''}`, onclick: () => { fire(i); playSound('tick'); } }, v === 'h' ? '🔥' : v === 'm' ? '•' : '');
        }),
        grid('Senin denizin', 'is-mine', (i) => {
          const v = theirShots[i];
          return h('span', { class: `bship__cell${mine.has(i) ? ' is-ship' : ''}${v === 'h' ? ' is-hit' : v === 'm' ? ' is-miss' : ''}` }, v === 'h' ? '🔥' : v === 'm' ? '•' : '');
        })));
    }
    return { update: render };
  },

  summary(s, api) {
    const st = s.state;
    const box = h('p', { class: 'small muted' }, 'Tahtalar doğrulanıyor…');
    (async () => {
      const notes = [];
      for (const u of [api.me, api.partner]) {
        const r = st.revealed?.[u];
        if (!r) { notes.push(`${api.name(u)}: tahta açıklanmadı`); continue; }
        const ships = r.f.split('|').map((x) => x.split('.').map(Number));
        const okCommit = (await sha256Hex(`${r.n}:${r.f}`)) === st.ready?.[u] && validFleet(ships);
        const okShots = auditShots(ships, st.shots?.[otherOf([api.me, api.partner], u)]);
        notes.push(`${api.name(u)}: ${okCommit && okShots ? '✅ dürüst oynadı' : '⚠️ tahta taahhütle/cevaplarla uyuşmuyor'}`);
      }
      box.textContent = notes.join(' · ');
    })();
    return h('div', {}, resultTitle(api, s.result?.winner), box);
  },
};
