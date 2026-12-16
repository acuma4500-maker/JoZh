// OYUN — Kelime Zinciri. Her kelime öncekinin SON harfiyle başlar (Türkçe alfabe; kelime "ğ"
// ile bitiyorsa ondan önceki harf geçerlidir). Aynı kelime iki kez kullanılamaz.
// Süre 30 sn: süre dolarsa 1 can gider. Uygulamada sözlük yoktur; uydurma bir kelimeye karşı
// taraf "İtiraz" eder: kelime silinir, yazan 1 can kaybeder. Canı biten kaybeder.
import { h, add, clear } from '../utils/helpers.js';
import { otherOf, toArray, turnBanner, resultTitle, draft, clearDraft } from './common.js';
import { playSound } from '../utils/sound.js';
import { serverNow } from '../state.js';

export const LIVES = 3;
export const TURN_SEC = 30;
export const MAX_WORDS = 80;
const TR_WORD = /^[abcçdefgğhıijklmnoöprsştuüvyzâîû]{2,24}$/;

export function normalizeWord(w) {
  return String(w || '').trim().replace(/İ/g, 'i').replace(/I/g, 'ı').toLocaleLowerCase('tr-TR')
    .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');
}
/** Sonraki kelimenin başlaması gereken harf. */
export function nextLetter(word) {
  const w = normalizeWord(word);
  if (!w) return '';
  const last = w.at(-1);
  return last === 'ğ' && w.length > 1 ? w.at(-2) : last;
}
/** Saf doğrulama: { ok, error }. */
export function checkWord(word, words) {
  const w = normalizeWord(word);
  if (!TR_WORD.test(w)) return { ok: false, error: 'Yalnızca Türkçe harflerden oluşan, en az 2 harfli tek kelime yaz.' };
  const list = toArray(words).map((x) => x.w);
  if (list.length && w[0] !== nextLetter(list.at(-1))) return { ok: false, error: `Kelime "${nextLetter(list.at(-1)).toLocaleUpperCase('tr-TR')}" harfiyle başlamalı.` };
  if (list.includes(w)) return { ok: false, error: 'Bu kelime zaten kullanıldı.' };
  return { ok: true, word: w };
}

function finishIfDead(sess, st, players) {
  const dead = players.find((p) => (st.lives[p] ?? 0) <= 0);
  if (dead) { sess.status = 'finished'; sess.result = { winner: otherOf(players, dead) }; st.phase = 'done'; return true; }
  if (toArray(st.words).length >= MAX_WORDS) {
    const [a, b] = players;
    sess.status = 'finished'; sess.result = { winner: st.lives[a] === st.lives[b] ? 'draw' : st.lives[a] > st.lives[b] ? a : b }; st.phase = 'done'; return true;
  }
  return false;
}

export default {
  create({ players, host, prev }) {
    const starter = prev ? otherOf(players, prev.starter) : host;
    return { words: [], turn: starter, starter, turnAt: serverNow(), lives: { [players[0]]: LIVES, [players[1]]: LIVES }, phase: 'play', log: '' };
  },
  mount(el, api) {
    const root = h('div', { class: 'wordchain' });
    add(el, root);
    let tick = null;
    api.scope.add(() => clearInterval(tick));
    const players = () => Object.keys(api.session.players);

    const play = (w) => api.act((sess, st) => {
      if (st.phase !== 'play' || st.turn !== api.me) return undefined;
      const c = checkWord(w, st.words);
      if (!c.ok) return undefined;
      st.words = [...toArray(st.words), { w: c.word, by: api.me }];
      st.turn = otherOf(players(), api.me); st.turnAt = api.serverNow(); st.log = '';
      finishIfDead(sess, st, players());
      return sess;
    });
    const challenge = () => api.act((sess, st) => {
      const list = toArray(st.words);
      const last = list.at(-1);
      if (st.phase !== 'play' || !last || last.by === api.me || st.turn !== api.me) return undefined;
      st.words = list.slice(0, -1);
      st.lives[last.by] = (st.lives[last.by] || 0) - 1;
      st.turn = last.by; st.turnAt = api.serverNow();
      st.log = `“${last.w}” itiraz üzerine silindi; ${api.name(last.by)} 1 can kaybetti.`;
      finishIfDead(sess, st, players());
      return sess;
    });
    const timeout = () => api.act((sess, st) => {
      if (st.phase !== 'play' || api.serverNow() < st.turnAt + TURN_SEC * 1000) return undefined;
      const loser = st.turn;
      st.lives[loser] = (st.lives[loser] || 0) - 1;
      st.turn = otherOf(players(), loser); st.turnAt = api.serverNow();
      st.log = `⏰ ${api.name(loser)} süreyi kaçırdı, 1 can gitti.`;
      finishIfDead(sess, st, players());
      return sess;
    });

    function render(s) {
      const st = s.state; clear(root); clearInterval(tick);
      const list = toArray(st.words);
      const hearts = (u) => '❤️'.repeat(Math.max(0, st.lives?.[u] || 0)) + '🤍'.repeat(Math.max(0, LIVES - (st.lives?.[u] || 0)));
      add(root, h('div', { class: 'score-mini' }, `${api.name(api.me)} ${hearts(api.me)} · ${api.name(api.partner)} ${hearts(api.partner)}`));
      if (st.phase !== 'play') return;
      add(root, turnBanner(api, st.turn, 'Sıra sende!', `${api.name(st.turn)} düşünüyor…`));
      const timerEl = h('div', { class: 'game-timer', role: 'timer' });
      let claimed = false;
      const upd = () => {
        const left = Math.max(0, Math.ceil((st.turnAt + TURN_SEC * 1000 - api.serverNow()) / 1000));
        timerEl.textContent = `⏱️ ${left} sn`;
        timerEl.classList.toggle('is-low', left <= 5);
        if (left <= 0 && !claimed) { claimed = true; setTimeout(timeout, st.turn === api.me ? 0 : 1500); }
      };
      upd(); tick = setInterval(upd, 500);
      add(root, timerEl);
      if (st.log) add(root, h('p', { class: 'notice' }, st.log));
      add(root, h('div', { class: 'chain', 'aria-label': 'Kelime zinciri' },
        list.length ? list.slice(-12).map((x) => h('span', { class: `chain__word${x.by === api.me ? ' is-me' : ''}` }, x.w)) : h('span', { class: 'muted' }, 'İlk kelime serbest — istediğin kelimeyle başla!')));
      if (st.turn !== api.me) return;
      const letter = list.length ? nextLetter(list.at(-1).w) : '';
      const dkey = `wc-${api.sid}-${s.round}-${list.length}`;
      const input = draft(dkey, h('input', { class: 'input', maxlength: '24', autocomplete: 'off', autocapitalize: 'off', placeholder: letter ? `${letter.toLocaleUpperCase('tr-TR')} harfiyle başlayan kelime` : 'Bir kelime yaz', 'aria-label': 'Kelime' }));
      const err = h('p', { class: 'form-error', role: 'alert' });
      add(root, h('form', { class: 'answer-form', onsubmit: (e) => {
        e.preventDefault();
        const c = checkWord(input.value, st.words);
        if (!c.ok) { err.textContent = c.error; playSound('bad'); return; }
        clearDraft(dkey); play(c.word); playSound('pop');
      } }, input, h('button', { class: 'btn btn--primary', type: 'submit' }, 'Gönder'), err));
      const last = list.at(-1);
      if (last && last.by !== api.me) add(root, h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: challenge }, `🙋 İtiraz: “${last.w}” diye bir kelime yok`));
    }
    return { update: render };
  },
  summary(s, api) {
    const list = toArray(s.state.words);
    return h('div', {}, resultTitle(api, s.result?.winner),
      h('p', { class: 'muted' }, `${list.length} kelimelik zincir kurdunuz 🔗`),
      list.length ? h('p', { class: 'small' }, list.map((x) => x.w).join(' → ')) : null);
  },
};
