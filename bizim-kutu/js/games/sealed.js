// Mühürlü (aynı anda, gizli) cevaplı oyunlar için ortak motor.
// Cevaplar games/sealed/{oturum}/r{tur}q{soru}/{uid} altına yazılır. RTDB kuralları gereği:
//   - herkes yalnızca KENDİ cevabını yazabilir, bir kez (sonradan değiştirilemez),
//   - karşı tarafın cevabı ancak kendi cevabın da yazıldıktan sonra okunabilir.
// Böylece "erken okuma" istemcide değil, sunucu kurallarında engellenir.
import { rtdb } from '../firebase-config.js';
import { ref, set, get } from '../vendor/firebase.js';
import { h, clear, add } from '../utils/helpers.js';
import { otherOf, toArray, resultTitle, scoreLine, winnerByScore, draft, clearDraft } from './common.js';
import { playSound } from '../utils/sound.js';
import { serverNow } from '../state.js';

export const sealedKey = (round, idx) => `r${round || 1}q${idx}`;
const sealedRef = (sid, key, uid) => ref(rtdb, `games/sealed/${sid}/${key}/${uid}`);

export async function writeSealed(sid, key, uid, value) {
  try { await set(sealedRef(sid, key, uid), String(value)); }
  catch (e) {
    // Zaten yazılmışsa (ör. iki sekme) kural yeniden yazmayı reddeder: mevcut değer geçerlidir.
    const cur = await get(sealedRef(sid, key, uid)).catch(() => null);
    if (!cur?.exists()) throw e;
  }
}
export async function readSealed(sid, key, uid) {
  const s = await get(sealedRef(sid, key, uid));
  return s.exists() ? s.val() : null;
}

/** Saf yardımcı: iki oyuncunun da cevapladığını söyler. */
export const bothAnswered = (answered, players) => players.every((p) => answered?.[p]);

/** Uyum yüzdesi (işbirlikçi oyunlar). */
export const harmonyPct = (history) => {
  const list = toArray(history);
  if (!list.length) return 0;
  return Math.round((list.filter((x) => x.match).length / list.length) * 100);
};

/**
 * Oyun tanımı üretir.
 * cfg: {
 *   rounds, coop, timer (sn, isteğe bağlı),
 *   pick({players, host, prev}) → items (dizi; durumda saklanır),
 *   prompt(item, ctx) → { title, sub? },             ctx = { st, api, idx, subject, iAmSubject }
 *   options(item, ctx) → [[değer, etiket], …] | null  (null → serbest metin)
 *   judge(item, answers, ctx) → { match?, points?: {uid: n}, note? }
 *   reveal(item, entry, ctx) → düğüm (isteğe bağlı; varsayılan iki cevap yan yana)
 *   label(item, value, ctx) → metin (seçenek değerini okunur yapar)
 *   intro → kısa açıklama
 * }
 */
export function sealedGame(cfg) {
  return {
    async create({ players, host, prev }) {
      const items = await cfg.pick({ players, host, prev });
      if (!Array.isArray(items) || !items.length) throw new Error(cfg.emptyText || 'Bu oyun için soru bulunamadı.');
      const starter = prev ? otherOf(players, prev.starter || host) : host;
      return { items, idx: 0, phase: 'answer', answered: {}, history: [], starter, qAt: cfg.timer ? serverNow() : 0,
        scores: { [players[0]]: 0, [players[1]]: 0 }, extra: cfg.extra ? cfg.extra({ players, host, prev }) : null };
    },

    mount(el, api) {
      const root = h('div', { class: 'sealed-game' });
      add(el, root);
      const players = () => Object.keys(api.session.players);
      let busy = false, revealing = '', tick = null;
      api.scope.add(() => clearInterval(tick));

      const ctxOf = (s) => {
        const st = s.state;
        const subject = st.idx % 2 === 0 ? st.starter : otherOf(players(), st.starter);
        return { st, api, idx: st.idx, subject, iAmSubject: subject === api.me, round: s.round || 1 };
      };
      const label = (item, v, ctx) => (cfg.label ? cfg.label(item, v, ctx) : v === '-' ? '⏰ Süre doldu' : v);

      async function submit(value) {
        const s = api.session; const st = s.state;
        if (busy || st.phase !== 'answer' || st.answered?.[api.me]) return;
        busy = true;
        try {
          await writeSealed(api.sid, sealedKey(s.round, st.idx), api.me, value);
          await api.act((sess, cur) => {
            if (cur.phase !== 'answer' || cur.idx !== st.idx || cur.answered?.[api.me]) return undefined;
            cur.answered = { ...(cur.answered || {}), [api.me]: true };
            return sess;
          });
          playSound('pop');
        } catch (e) { api.toast(e?.message || 'Cevap gönderilemedi.', { type: 'error' }); }
        busy = false;
      }

      // İki cevap da yazılınca: her iki cihaz da karşı cevabı okuyabilir; biri turu açar.
      async function tryReveal(s) {
        const st = s.state; const key = `${s.round}-${st.idx}`;
        if (st.phase !== 'answer' || !bothAnswered(st.answered, players()) || revealing === key) return;
        revealing = key;
        try {
          const sk = sealedKey(s.round, st.idx);
          const [mine, theirs] = await Promise.all([readSealed(api.sid, sk, api.me), readSealed(api.sid, sk, api.partner)]);
          if (mine === null || theirs === null) { revealing = ''; return; }
          const answers = { [api.me]: mine, [api.partner]: theirs };
          const item = toArray(st.items)[st.idx];
          const ctx = ctxOf(s);
          const j = cfg.judge(item, answers, ctx) || {};
          await api.act((sess, cur) => {
            if (cur.phase !== 'answer' || cur.idx !== st.idx) return undefined;
            cur.phase = 'reveal';
            for (const [u, p] of Object.entries(j.points || {})) cur.scores[u] = (cur.scores[u] || 0) + p;
            cur.history = [...toArray(cur.history), { i: st.idx, a: answers, match: !!j.match, note: j.note || '' }];
            return sess;
          });
          playSound(j.match ? 'ok' : 'pop');
        } catch { revealing = ''; }
      }

      const next = () => api.act((sess, cur) => {
        if (cur.phase !== 'reveal') return undefined;
        cur.idx += 1; cur.answered = {}; cur.qAt = api.serverNow();
        if (cur.idx >= toArray(cur.items).length) {
          cur.phase = 'done'; sess.status = 'finished';
          sess.result = cfg.coop ? { harmony: harmonyPct(cur.history) } : { winner: winnerByScore(cur.scores, Object.keys(sess.players)) };
        } else cur.phase = 'answer';
        return sess;
      });

      function render(s) {
        const st = s.state; clear(root); clearInterval(tick);
        const items = toArray(st.items); const item = items[st.idx];
        if (!item) return;
        const ctx = ctxOf(s);
        const p = cfg.prompt(item, ctx);
        add(root, h('div', { class: 'round-info' }, `Soru ${st.idx + 1}/${items.length}`,
          cfg.coop ? h('span', { class: 'pill' }, `Uyum %${harmonyPct(st.history)}`) : h('span', { class: 'pill' }, `${api.name(api.me)} ${st.scores?.[api.me] || 0} · ${api.name(api.partner)} ${st.scores?.[api.partner] || 0}`)));
        add(root, h('div', { class: 'card question-card pop-in' }, p.sub ? h('small', { class: 'muted' }, p.sub) : null, h('h3', { class: 'question-card__text' }, p.title)));

        if (st.phase === 'answer') {
          if (st.answered?.[api.me]) {
            add(root, h('div', { class: 'notice notice--ok' }, '🔒 Cevabın mühürlendi. Karşı taraf cevaplamadan kimse göremez.'),
              h('p', { class: 'muted center' }, st.answered?.[api.partner] ? 'Cevaplar açılıyor…' : `${api.name(api.partner)} cevaplıyor…`));
            tryReveal(s);
            return;
          }
          if (cfg.timer && st.qAt) {
            const timerEl = h('div', { class: 'game-timer', role: 'timer' });
            const upd = () => {
              const left = Math.max(0, Math.ceil((st.qAt + cfg.timer * 1000 - api.serverNow()) / 1000));
              timerEl.textContent = `⏱️ ${left} sn`;
              timerEl.classList.toggle('is-low', left <= 5);
              if (left <= 0) { clearInterval(tick); submit('-'); }
            };
            upd(); tick = setInterval(upd, 500);
            add(root, timerEl);
          }
          const opts = cfg.options ? cfg.options(item, ctx) : null;
          if (opts) {
            add(root, h('div', { class: 'choice-grid' }, opts.map(([v, l]) => h('button', { class: 'choice-btn', type: 'button', onclick: (e) => { e.currentTarget.classList.add('is-picked'); submit(v); } }, l))));
          } else {
            const dkey = `sealed-${api.sid}-${s.round}-${st.idx}`;
            const input = draft(dkey, h('textarea', { class: 'input', rows: '3', maxlength: '500', placeholder: 'Cevabın (karşı taraf cevaplamadan göremez)', 'aria-label': 'Cevap' }));
            const err = h('p', { class: 'form-error', role: 'alert' });
            add(root, h('form', { class: 'answer-form', onsubmit: (e) => {
              e.preventDefault();
              const v = input.value.trim();
              if (!v) { err.textContent = 'Bir şeyler yaz 💭'; return; }
              clearDraft(dkey); submit(v.slice(0, 500));
            } }, input, h('button', { class: 'btn btn--primary', type: 'submit' }, '🔒 Mühürle ve gönder'), err));
          }
          add(root, h('p', { class: 'muted small center' }, st.answered?.[api.partner] ? `${api.name(api.partner)} cevabını mühürledi ✔` : `${api.name(api.partner)} henüz cevaplamadı`));
          return;
        }

        if (st.phase === 'reveal') {
          const entry = toArray(st.history).find((x) => x.i === st.idx);
          if (!entry) return;
          add(root, cfg.reveal ? cfg.reveal(item, entry, ctx) : h('div', { class: 'reveal-grid' },
            [api.me, api.partner].map((u) => h('div', { class: 'card reveal-card' }, h('small', {}, `${api.emoji(u)} ${api.name(u)}`), h('strong', {}, label(item, entry.a?.[u], ctx))))));
          if (entry.note) add(root, h('p', { class: `center ${entry.match ? 'text-success' : ''}` }, entry.note));
          add(root, h('div', { class: 'row row--center' }, h('button', { class: 'btn btn--primary', type: 'button', onclick: next }, st.idx + 1 >= items.length ? 'Sonuçları gör' : 'Sonraki soru →')));
        }
      }
      return { update: render };
    },

    summary(s, api) {
      const st = s.state;
      const items = toArray(st.items);
      const ctxBase = { st, api };
      const lines = toArray(st.history).map((x) => {
        const it = items[x.i];
        const p = cfg.prompt(it, { ...ctxBase, idx: x.i, subject: x.i % 2 === 0 ? st.starter : otherOf([api.me, api.partner], st.starter), iAmSubject: false });
        const lab = (v) => (cfg.label ? cfg.label(it, v, ctxBase) : v === '-' ? '⏰' : v);
        return h('p', { class: 'small' }, `${x.match ? '💞' : '•'} ${p.title} — ${api.name(api.me)}: "${lab(x.a?.[api.me])}" / ${api.name(api.partner)}: "${lab(x.a?.[api.partner])}"`);
      });
      return h('div', {},
        cfg.summaryTitle ? h('h3', { class: 'result__title' }, cfg.summaryTitle)
          : cfg.coop ? h('h3', { class: 'result__title' }, `Uyumunuz %${s.result?.harmony ?? harmonyPct(st.history)} 💞`) : resultTitle(api, s.result?.winner),
        cfg.coop ? null : scoreLine(api, st.scores),
        cfg.coop ? h('p', { class: 'muted' }, 'Bu bir eğlence oyunu; puan ilişkinizi ölçmez 🙂') : null,
        h('details', { class: 'history' }, h('summary', {}, 'Tüm cevaplar'), lines));
    },
  };
}
