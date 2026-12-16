// Karşı taraftan gelen hızlı sevgi mesajları: uygulama açıkken anında, kapalıyken
// bir sonraki açılışta tam ekran animasyonla gösterilir. Görüldüğünde love/seen güncellenir.
import { h, add } from '../utils/helpers.js';
import { getState } from '../state.js';
import { userName } from '../constants.js';
import { subscribeLove, subscribeSeen, markLoveSeen } from '../services/love.js';
import { allowed, systemNotify } from '../services/notifications.js';

export function startLoveWatcher(uid, partnerUid) {
  let seen = null, events = null, showing = false;
  const queue = [];
  const offs = [];
  const check = () => {
    if (seen === null || events === null) return;
    const fresh = events.filter((e) => e.from === partnerUid && typeof e.at === 'number' && e.at > seen && !queue.some((q) => q.id === e.id));
    if (!fresh.length) return;
    queue.push(...fresh);
    seen = Math.max(seen, ...fresh.map((e) => e.at));
    drain();
  };
  function drain() {
    if (showing || !queue.length) return;
    if (document.visibilityState !== 'visible') {
      const e = queue.at(-1);
      systemNotify(`${userName(e.from)}: ${e.emoji}`, e.text, '#/home', 'love');
      return; // görünür olunca gösterilir
    }
    if (!allowed('love') || getState().presence?.[uid]?.dnd) { const last = queue.at(-1); queue.length = 0; markLoveSeen(uid, last.at); return; }
    const batch = queue.splice(0, queue.length);
    showing = true;
    show(batch, () => { showing = false; markLoveSeen(uid, Math.max(...batch.map((e) => e.at))); drain(); });
  }
  offs.push(subscribeSeen(uid, (v) => { seen = Math.max(seen ?? 0, v); check(); }));
  offs.push(subscribeLove((list) => { events = list; check(); }, 30));
  const vis = () => { if (document.visibilityState === 'visible') drain(); };
  document.addEventListener('visibilitychange', vis);
  offs.push(() => document.removeEventListener('visibilitychange', vis));
  return () => offs.forEach((f) => f());
}

function show(batch, done) {
  const last = batch.at(-1);
  const reduce = document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const floats = reduce ? [] : Array.from({ length: 18 }, (_, i) => {
    const e = batch[i % batch.length].emoji;
    const el = h('span', { class: 'love-float', 'aria-hidden': 'true' }, e);
    el.style.left = `${5 + Math.random() * 90}%`;
    el.style.animationDelay = `${Math.random() * 1.2}s`;
    el.style.fontSize = `${22 + Math.random() * 26}px`;
    return el;
  });
  let closed = false;
  const close = () => { if (closed) return; closed = true; overlay.classList.add('love-overlay--out'); setTimeout(() => { overlay.remove(); done(); }, 300); };
  const overlay = h('div', { class: 'love-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Sevgi mesajı', onclick: close },
    ...floats,
    h('div', { class: 'love-card' },
      h('div', { class: 'love-card__emoji heartbeat', 'aria-hidden': 'true' }, last.emoji),
      h('p', { class: 'love-card__from' }, `${userName(last.from)} sana gönderdi`),
      h('p', { class: 'love-card__text' }, last.text),
      batch.length > 1 ? h('p', { class: 'muted small' }, `ve ${batch.length - 1} sevgi mesajı daha 💗`) : null,
      h('button', { class: 'btn btn--primary btn--sm', type: 'button', onclick: (e) => { e.stopPropagation(); close(); } }, 'Teşekkürler ❤️')));
  add(document.body, overlay);
  overlay.querySelector('button').focus({ preventScroll: true });
  setTimeout(close, 6000);
}
