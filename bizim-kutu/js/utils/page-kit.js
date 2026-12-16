// Sayfalar için küçük ortak parçalar.
import { h, fill } from './helpers.js';
import { icons } from './icons.js';
import { openModal, toast, confirmDialog, errorMessage } from './ui.js';
import { buildForm } from './forms.js';

export function pageHead(title, sub, action) {
  return h('div', { class: 'page-head' },
    h('div', {}, h('h2', { class: 'page-title' }, title), sub ? h('p', { class: 'page-sub' }, sub) : null),
    action ? h('button', { class: 'btn btn--primary', type: 'button', onclick: action.onClick }, h('span', { svg: icons.plus }), action.label) : null);
}

/** Sekme çubuğu. items: [[id, etiket]]. Döner: { el, set(id) } */
export function tabBar(items, current, onChange) {
  const el = h('div', { class: 'tabs', role: 'tablist' });
  let cur = current;
  const draw = () => fill(el, ...items.map(([id, label]) => h('button', {
    class: `tabs__btn${cur === id ? ' is-active' : ''}`, type: 'button', role: 'tab', 'aria-selected': String(cur === id),
    onclick: () => { cur = id; draw(); onChange(id); } }, label)));
  draw();
  return { el, set(id) { cur = id; draw(); }, get value() { return cur; } };
}

export const iconBtn = (label, icon, onclick) => h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': label, svg: icons[icon], onclick });

/** Şemalı düzenleyici modalı. */
export function editModal({ title, schema, values, submitLabel, onSave, extra }) {
  const form = buildForm({ schema, values, submitLabel, extra, onSubmit: async (data) => { await onSave(data); modal.close(); } });
  const modal = openModal({ title, content: form });
  return modal;
}

/** Onaylı işlem (çöp kutusuna taşıma, silme…). */
export async function confirmRun({ title, message, confirmText = 'Sil', danger = true, run, done }) {
  if (!(await confirmDialog({ title, message, confirmText, danger }))) return false;
  try { await run(); if (done) toast(done); return true; } catch (e) { toast(errorMessage(e), { type: 'error' }); return false; }
}

/** Basit kutlama: konfeti kalpler. */
export function celebrate(text = 'Tebrikler! 🎉') {
  if (document.documentElement.classList.contains('reduce-motion')) { toast(text); return; }
  const box = h('div', { class: 'celebrate', 'aria-hidden': 'true' }, Array.from({ length: 18 }, (_, i) =>
    h('span', { style: { left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 0.12}s` } }, ['💖', '🎉', '✨', '💕', '🌟', '🥳'][i % 6])));
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2600);
  toast(text);
}

/** Türk lirası biçimi: 1.234,50 ₺ */
export const tl = (n) => `${Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₺`;

export const progressBar = (pct, label) => h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(pct)), 'aria-label': label || 'İlerleme' },
  h('span', { class: 'progress__bar', style: { width: `${Math.max(0, Math.min(100, pct))}%` } }));
