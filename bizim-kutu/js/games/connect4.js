// OYUN — Dört Bir Yana (7 sütun × 6 satır). Taşlar sütunun en altına düşer; yatay, dikey ya da
// çapraz dört taşı ilk dizen kazanır. Tahta dolarsa berabere. Hamleler atomik RTDB işlemleriyle yazılır.
import { h, add, fill } from '../utils/helpers.js';
import { turnBanner, resultTitle, otherOf } from './common.js';
import { playSound } from '../utils/sound.js';

export const COLS = 7, ROWS = 6;
export const emptyGrid = () => '.'.repeat(COLS * ROWS);
const at = (g, r, c) => g[r * COLS + c];

/** Sütuna bırakılan taşın satırı (en alttaki boş satır) ya da -1. */
export function dropRow(grid, col) {
  if (col < 0 || col >= COLS) return -1;
  for (let r = ROWS - 1; r >= 0; r--) if (at(grid, r, col) === '.') return r;
  return -1;
}

/** Kazanan dörtlü (hücre indeksleri) ya da null. */
export function findFour(grid) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const v = at(grid, r, c);
    if (v === '.') continue;
    for (const [dr, dc] of dirs) {
      const cells = [0, 1, 2, 3].map((k) => [r + dr * k, c + dc * k]);
      if (cells.every(([rr, cc]) => rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && at(grid, rr, cc) === v)) return cells.map(([rr, cc]) => rr * COLS + cc);
    }
  }
  return null;
}

/** Saf hamle: geçersizse null. */
export function applyDrop(state, uid, col, players) {
  if (state.winner || state.turn !== uid) return null;
  const r = dropRow(state.grid, col);
  if (r < 0) return null;
  const i = r * COLS + col;
  const next = structuredClone(state);
  next.grid = state.grid.slice(0, i) + state.marks[uid] + state.grid.slice(i + 1);
  next.moves += 1; next.last = i;
  const four = findFour(next.grid);
  if (four) { next.winner = uid; next.line = four.join(','); next.tally[uid] = (next.tally[uid] || 0) + 1; }
  else if (next.moves >= COLS * ROWS) { next.winner = 'draw'; next.tally.draw = (next.tally.draw || 0) + 1; }
  else next.turn = otherOf(players, uid);
  return next;
}

export default {
  create({ players, host, prev }) {
    const other = otherOf(players, host);
    const starter = prev ? otherOf(players, prev.starter) : host;
    return { grid: emptyGrid(), marks: { [host]: 'X', [other]: 'O' }, turn: starter, starter, moves: 0, last: -1, winner: '', line: '',
      tally: prev?.tally || { [host]: 0, [other]: 0, draw: 0 } };
  },
  mount(el, api) {
    const banner = h('div');
    const board = h('div', { class: 'c4', role: 'grid', 'aria-label': 'Dört Bir Yana tahtası' });
    const colBtns = Array.from({ length: COLS }, (_, c) => h('button', { class: 'c4__col', type: 'button', 'aria-label': `${c + 1}. sütuna bırak`, onclick: () => drop(c) }));
    const cells = Array.from({ length: COLS * ROWS }, () => h('span', { class: 'c4__cell' }));
    add(board, ...cells);
    const cols = h('div', { class: 'c4__cols' }, colBtns);
    add(el, banner, h('div', { class: 'c4-wrap' }, cols, board));
    async function drop(c) {
      const s = api.session;
      if (!s || s.status !== 'active') return;
      const players = Object.keys(s.players);
      if (!applyDrop(s.state, api.me, c, players)) return;
      await api.act((sess, st) => {
        const next = applyDrop(st, api.me, c, players);
        if (!next) return undefined;
        sess.state = next;
        if (next.winner) { sess.status = 'finished'; sess.result = { winner: next.winner }; }
        return sess;
      });
      playSound('tick');
    }
    return {
      update(s) {
        const st = s.state;
        const line = st.line ? st.line.split(',').map(Number) : [];
        cells.forEach((c, i) => {
          const v = st.grid[i];
          c.className = `c4__cell${v === 'X' ? ' is-r' : v === 'O' ? ' is-y' : ''}${line.includes(i) ? ' is-win' : ''}${st.last === i ? ' is-last' : ''}`;
        });
        const myTurn = st.turn === api.me && !st.winner && s.status === 'active';
        colBtns.forEach((b, c) => { b.disabled = !myTurn || dropRow(st.grid, c) < 0; });
        const dot = (u) => (st.marks[u] === 'X' ? '🔴' : '🟡');
        fill(banner, st.winner ? h('div', { class: 'turn-banner' }, st.winner === 'draw' ? 'Berabere!' : `${api.name(st.winner)} kazandı!`)
          : turnBanner(api, st.turn, `Sıra sende! ${dot(api.me)} Bir sütun seç`, `${api.name(st.turn)} oynuyor… ${dot(st.turn)}`));
      },
    };
  },
  summary(s, api) {
    const st = s.state;
    return h('div', {}, resultTitle(api, s.result?.winner),
      h('p', { class: 'muted' }, `Bu oturumda: ${api.name(api.me)} ${st.tally?.[api.me] || 0} · ${api.name(api.partner)} ${st.tally?.[api.partner] || 0} · Berabere ${st.tally?.draw || 0}`));
  },
};
