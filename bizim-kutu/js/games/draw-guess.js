// OYUN — Çiz ve Tahmin Et. Çizen kelimeyi seçer; kelime yalnızca çizenin okuyabildiği
// games/private altında tutulur, durumda yalnızca SHA-256 taahhüdü bulunur.
// Çizimler Firebase Storage KULLANILMADAN, sadeleştirilmiş koordinat dizileri olarak
// Realtime Database'e (games/draw/{oturum}/t{tur}) yazılır; yalnızca o turun çizeni ekleyebilir.
// Tahminleri çizenin cihazı kontrol eder. Tur sonunda kelime ve nonce açılır, tahmin eden doğrular.
import { h, add, clear, randomId, sha256Hex, shuffle } from '../utils/helpers.js';
import { rtdb } from '../firebase-config.js';
import { ref, set, get, push, remove, onValue } from '../vendor/firebase.js';
import { otherOf, toArray, resultTitle, scoreLine, winnerByScore, draft, clearDraft } from './common.js';
import { DRAW_WORDS } from './pair-data.js';
import { playSound } from '../utils/sound.js';
import { serverNow } from '../state.js';

export const TURNS = 4;
export const TURN_SEC = 80;
export const W = 1000, H = 750;
export const COLORS = ['#3D2932', '#E56B75', '#E88FA5', '#F2A77D', '#E9C24F', '#65B89A', '#6FA4E3', '#A98ADA'];
export const SIZES = [4, 9, 18];

export const normalizeGuess = (s) => String(s || '').trim().replace(/İ/g, 'i').replace(/I/g, 'ı').toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');
export const maskOf = (word) => word.split(' ').map((w) => w.split('').map(() => '_').join(' ')).join('   ');

/** Noktaları sadeleştirir (aradaki mesafe < minDist olanları atar) ve "x,y x,y" metnine çevirir. */
export function encodePoints(points, minDist = 6) {
  const out = [];
  for (const [x, y] of points) {
    const p = [Math.round(Math.max(0, Math.min(W, x))), Math.round(Math.max(0, Math.min(H, y)))];
    const last = out.at(-1);
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= minDist) out.push(p);
  }
  if (points.length && out.length === 1) out.push([...out[0]]);
  return out.map((p) => p.join(',')).join(' ');
}
export const decodePoints = (s) => String(s || '').split(' ').map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite));

const privRef = (sid, uid) => ref(rtdb, `games/private/${sid}/${uid}`);
const drawRef = (sid, turnNo) => ref(rtdb, `games/draw/${sid}/t${turnNo}`);

export default {
  create({ players, host, prev }) {
    const starter = prev ? otherOf(players, prev.starter) : host;
    return { phase: 'pick', starter, drawer: starter, turnNo: (prev?.turnNo || 0) + 1, firstTurn: (prev?.turnNo || 0) + 1, turnAt: serverNow(),
      wordHash: '', mask: '', guesses: [], scores: { [players[0]]: 0, [players[1]]: 0 }, history: [] };
  },

  mount(el, api) {
    const root = h('div', { class: 'drawg' });
    add(el, root);
    let secret = null, tick = null, unsub = null, watchingTurn = 0, checking = new Set(), ending = false;
    let color = COLORS[0], size = SIZES[1];
    api.scope.add(() => { clearInterval(tick); unsub?.(); });
    const players = () => Object.keys(api.session.players);
    const canvas = h('canvas', { class: 'drawg__canvas', width: String(W), height: String(H), 'aria-label': 'Çizim alanı' });
    const ctx = canvas.getContext('2d');
    let strokes = [];

    const paint = () => {
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const s of strokes) {
        const pts = decodePoints(s.p);
        if (!pts.length) continue;
        ctx.strokeStyle = s.c; ctx.lineWidth = s.w;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
        ctx.stroke();
      }
    };
    const watch = (turnNo) => {
      if (watchingTurn === turnNo) return;
      unsub?.(); watchingTurn = turnNo; strokes = []; paint();
      unsub = onValue(drawRef(api.sid, turnNo), (snap) => {
        const list = [];
        snap.forEach((c) => { list.push(c.val()); });
        strokes = [...list, ...pendingLocal];
        paint();
      }, () => {});
    };

    // Çizim (yalnızca çizen): her 300 ms'de ya da parmak kalkınca bir parça gönderilir
    let drawingPts = null, pendingLocal = [], flushT = null;
    const toXY = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
    const flush = () => {
      if (!drawingPts || drawingPts.length < 1) return;
      const st = api.session?.state;
      const stroke = { c: color, w: size, p: encodePoints(drawingPts) };
      drawingPts = drawingPts.slice(-1); // sonraki parça kesintisiz devam etsin
      pendingLocal.push(stroke);
      push(drawRef(api.sid, st.turnNo), stroke).then(() => { pendingLocal = pendingLocal.filter((x) => x !== stroke); }).catch(() => { pendingLocal = pendingLocal.filter((x) => x !== stroke); api.toast('Çizim gönderilemedi.', { type: 'error' }); });
    };
    const isMyDraw = () => api.session?.state?.phase === 'draw' && api.session.state.drawer === api.me && api.session.status === 'active';
    canvas.addEventListener('pointerdown', (e) => {
      if (!isMyDraw()) return;
      e.preventDefault(); canvas.setPointerCapture?.(e.pointerId);
      drawingPts = [toXY(e)];
      clearInterval(flushT); flushT = setInterval(flush, 300);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawingPts) return;
      const p = toXY(e); drawingPts.push(p);
      const prev = drawingPts.at(-2);
      ctx.strokeStyle = color; ctx.lineWidth = size; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    });
    const end = () => { if (!drawingPts) return; clearInterval(flushT); flush(); drawingPts = null; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('pointerleave', end);
    api.scope.add(() => clearInterval(flushT));
    canvas.style.touchAction = 'none';

    const loadSecret = async (turnNo) => {
      if (secret?.turnNo === turnNo) return secret;
      try {
        const snap = await get(privRef(api.sid, api.me));
        const v = snap.exists() ? JSON.parse(snap.val().v) : null;
        if (v?.turnNo === turnNo && v.sid === api.sid) secret = v;
      } catch {}
      return secret?.turnNo === turnNo ? secret : null;
    };

    async function pickWord(word) {
      const st = api.session.state;
      const nonce = randomId(12);
      secret = { word, nonce, turnNo: st.turnNo, sid: api.sid };
      await set(privRef(api.sid, api.me), { v: JSON.stringify(secret) });
      const hash = await sha256Hex(`${nonce}:${normalizeGuess(word)}`);
      await api.act((sess, cur) => {
        if (cur.phase !== 'pick' || cur.drawer !== api.me || cur.turnNo !== st.turnNo) return undefined;
        cur.phase = 'draw'; cur.wordHash = hash; cur.mask = maskOf(word); cur.turnAt = api.serverNow(); cur.guesses = [];
        return sess;
      });
    }

    const endTurn = (st, ok, by) => api.act((sess, cur) => {
      if (cur.phase !== 'draw' || cur.turnNo !== st.turnNo) return undefined;
      if (ok) { cur.scores[by] = (cur.scores[by] || 0) + 1; cur.scores[api.me] = (cur.scores[api.me] || 0) + 1; }
      cur.history = [...toArray(cur.history), { drawer: api.me, word: secret.word, nonce: secret.nonce, hash: cur.wordHash, ok: !!ok }];
      const done = cur.turnNo - (cur.firstTurn || 1) + 1 >= TURNS;
      if (done) { cur.phase = 'done'; sess.status = 'finished'; sess.result = { winner: winnerByScore(cur.scores, players()) }; }
      else { cur.phase = 'pick'; cur.turnNo += 1; cur.drawer = otherOf(players(), cur.drawer); cur.wordHash = ''; cur.mask = ''; cur.guesses = []; cur.turnAt = api.serverNow(); }
      return sess;
    });

    // Çizen cihaz: yeni tahminleri kontrol eder; süre dolunca turu bitirir
    async function judge(s) {
      const st = s.state;
      if (st.phase !== 'draw' || st.drawer !== api.me || ending) return;
      const sec = await loadSecret(st.turnNo);
      if (!sec) return;
      const g = toArray(st.guesses).find((x) => !checking.has(`${st.turnNo}-${x.k}`) && normalizeGuess(x.g) === normalizeGuess(sec.word));
      toArray(st.guesses).forEach((x) => checking.add(`${st.turnNo}-${x.k}`));
      if (g) { ending = true; await endTurn(st, true, g.by); ending = false; playSound('win'); }
    }
    async function timeUp(s) {
      const st = s.state;
      if (st.drawer !== api.me || ending) return;
      if (!(await loadSecret(st.turnNo))) return;
      ending = true; await endTurn(st, false); ending = false;
    }
    const guess = (text) => api.act((sess, cur) => {
      if (cur.phase !== 'draw' || cur.drawer === api.me) return undefined;
      cur.guesses = [...toArray(cur.guesses), { by: api.me, g: text.slice(0, 40), k: toArray(cur.guesses).length + 1 }].slice(-30);
      return sess;
    });
    const clearCanvas = () => remove(drawRef(api.sid, api.session.state.turnNo)).catch(() => {});

    function render(s) {
      const st = s.state; clearInterval(tick); clear(root);
      const myDraw = st.drawer === api.me;
      add(root, h('div', { class: 'round-info' }, `Tur ${st.turnNo - (st.firstTurn || 1) + 1}/${TURNS}`, h('span', { class: 'pill' }, `${api.name(api.me)} ${st.scores?.[api.me] || 0} · ${api.name(api.partner)} ${st.scores?.[api.partner] || 0}`)));
      const last = toArray(st.history).at(-1);
      if (last && st.phase === 'pick') {
        const note = h('p', { class: 'notice' }, `Önceki kelime: “${last.word}” ${last.ok ? '— bilindi 🎉' : '— süre doldu ⏰'}`);
        sha256Hex(`${last.nonce}:${normalizeGuess(last.word)}`).then((x) => { if (x !== last.hash) note.textContent += ' ⚠️ taahhüt doğrulanamadı'; });
        add(root, note);
      }
      if (st.phase === 'pick') {
        if (myDraw) {
          const options = shuffle(DRAW_WORDS).slice(0, 3);
          add(root, h('div', { class: 'card game-panel' }, h('h3', {}, 'Çizeceğin kelimeyi seç ✏️'), h('p', { class: 'muted small' }, 'Kelimeyi yalnızca sen görürsün.'),
            h('div', { class: 'chip-row' }, options.map((w) => h('button', { class: 'chip chip--primary', type: 'button', onclick: (e) => { e.currentTarget.disabled = true; pickWord(w); } }, w)))));
        } else add(root, h('p', { class: 'muted center' }, `${api.name(st.drawer)} çizeceği kelimeyi seçiyor…`));
        return;
      }
      if (st.phase !== 'draw') return;
      watch(st.turnNo);
      const timerEl = h('div', { class: 'game-timer', role: 'timer' });
      let fired = false;
      const upd = () => {
        const left = Math.max(0, Math.ceil((st.turnAt + TURN_SEC * 1000 - api.serverNow()) / 1000));
        timerEl.textContent = `⏱️ ${left} sn`; timerEl.classList.toggle('is-low', left <= 10);
        if (left <= 0 && !fired) { fired = true; timeUp(s); }
      };
      upd(); tick = setInterval(upd, 500);
      add(root, h('div', { class: 'row row--between' }, h('strong', {}, myDraw ? `Çiz: “${secret?.turnNo === st.turnNo ? secret.word : '…'}”` : `${api.name(st.drawer)} çiziyor · ${st.mask}`), timerEl));
      add(root, h('div', { class: 'drawg__board' }, canvas));
      if (myDraw) {
        if (secret?.turnNo !== st.turnNo) loadSecret(st.turnNo).then((x) => { if (x && api.session?.state?.turnNo === st.turnNo) render(api.session); });
        add(root, h('div', { class: 'drawg__tools' },
          COLORS.map((c) => h('button', { class: `drawg__color${c === color ? ' is-on' : ''}`, type: 'button', style: { background: c }, 'aria-label': `Renk ${c}`, onclick: () => { color = c; render(api.session); } })),
          SIZES.map((w) => h('button', { class: `drawg__size${w === size ? ' is-on' : ''}`, type: 'button', 'aria-label': `Kalınlık ${w}`, onclick: () => { size = w; render(api.session); } }, h('i', { style: { width: `${w}px`, height: `${w}px` } }))),
          h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: clearCanvas }, '🧽 Temizle')));
        judge(s);
      } else {
        const dkey = `dg-${api.sid}-${st.turnNo}`;
        const input = draft(dkey, h('input', { class: 'input', maxlength: '40', autocomplete: 'off', placeholder: 'Tahminin', 'aria-label': 'Tahmin' }));
        add(root, h('form', { class: 'answer-form', onsubmit: (e) => { e.preventDefault(); const v = input.value.trim(); if (!v) return; clearDraft(dkey); input.value = ''; guess(v); } },
          input, h('button', { class: 'btn btn--primary', type: 'submit' }, 'Tahmin et')));
      }
      const gs = toArray(st.guesses);
      if (gs.length) add(root, h('div', { class: 'chip-row' }, gs.slice(-8).map((x) => h('span', { class: 'chip' }, `${api.emoji(x.by)} ${x.g}`))));
    }
    return { update: render };
  },

  summary(s, api) {
    const st = s.state;
    return h('div', {}, resultTitle(api, s.result?.winner), scoreLine(api, st.scores),
      h('p', { class: 'small' }, toArray(st.history).map((x) => `${api.name(x.drawer)}: “${x.word}” ${x.ok ? '✅' : '⏰'}`).join(' · ')));
  },
};
