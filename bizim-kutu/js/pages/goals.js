// Ortak hayaller ve hedefler (Firestore: couples/main/goals).
import { userName } from '../constants.js';
import { getState } from '../state.js';
import { h, fill, add } from '../utils/helpers.js';
import { emptyState, errorState, errorMessage, toast, skeletonList, openModal } from '../utils/ui.js';
import { formatISODate, relativeTime } from '../utils/dates.js';
import { createItem, updateItem, serverTimestamp } from '../services/firestore.js';
import { listenCol, trashItem } from '../services/shared.js';
import { pageHead, tabBar, iconBtn, editModal, confirmRun, celebrate, progressBar } from '../utils/page-kit.js';

export const GOAL_CATEGORIES = [['travel', '✈️ Seyahat'], ['marriage', '💍 Evlilik'], ['home', '🏠 Ev'], ['shopping', '🛍️ Alışveriş'], ['education', '🎓 Eğitim'], ['career', '💼 Kariyer'], ['saving', '🐷 Birikim'], ['activity', '🎡 Birlikte yapılacaklar'], ['other', '🌠 Diğer']];
export const PRIORITIES = [['high', '🔥 Yüksek'], ['medium', '🌤️ Orta'], ['low', '🌱 Düşük']];
export const GOAL_SCHEMA = [
  { key: 'title', label: 'Hayal / hedef', type: 'text', required: true, max: 80, placeholder: 'Örn. Kapadokya\'da balon turu' },
  { key: 'category', label: 'Kategori', type: 'select', options: GOAL_CATEGORIES, half: true },
  { key: 'priority', label: 'Öncelik', type: 'select', options: PRIORITIES, default: 'medium', half: true },
  { key: 'targetDate', label: 'Hedef tarihi', type: 'date', half: true },
  { key: 'progress', label: 'İlerleme (%)', type: 'number', min: 0, max: 100, half: true, hint: 'Alt görev varsa otomatik hesaplanır.' },
  { key: 'description', label: 'Açıklama', type: 'textarea', max: 1000 },
  { key: 'steps', label: 'Alt görevler', type: 'checklist', maxItems: 40 },
  { key: 'notes', label: 'Ortak notlar', type: 'textarea', max: 2000 },
];
const catLabel = (c) => (GOAL_CATEGORIES.find((x) => x[0] === c) || GOAL_CATEGORIES.at(-1))[1];

/** Alt görev varsa ilerleme onlardan hesaplanır. */
export function goalProgress(g) {
  const s = g.steps || [];
  if (s.length) return Math.round((s.filter((x) => x.done).length / s.length) * 100);
  return Math.max(0, Math.min(100, Number(g.progress) || 0));
}

export default async function goals(page, { scope }) {
  let all = [];
  let tab = 'open';
  let cat = 'all';
  const listEl = h('div', { class: 'card-list' }, skeletonList(2));
  const catSel = h('select', { class: 'input input--sm', 'aria-label': 'Kategori filtresi', onchange: (e) => { cat = e.target.value; draw(); } }, h('option', { value: 'all' }, 'Tüm kategoriler'), GOAL_CATEGORIES.map(([v, l]) => h('option', { value: v }, l)));
  const tabs = tabBar([['open', '🌠 Hayallerimiz'], ['done', '🏆 Gerçekleşenler']], tab, (v) => { tab = v; draw(); });
  add(page, pageHead('Hayallerimiz & Hedeflerimiz', 'Birlikte büyüttüğümüz hayaller.', { label: 'Hayal ekle', onClick: () => editor() }), tabs.el, h('div', { class: 'toolbar' }, catSel), listEl);
  scope.add(listenCol('goals', {}, (l) => { all = l; draw(); }, (e) => fill(listEl, errorState(errorMessage(e)))));

  function draw() {
    const rank = { high: 0, medium: 1, low: 2 };
    const pick = all.filter((g) => (tab === 'done' ? g.done : !g.done) && (cat === 'all' || g.category === cat))
      .sort((a, b) => (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1) || (a.targetDate || '9999').localeCompare(b.targetDate || '9999'));
    if (!pick.length) return fill(listEl, emptyState({ emoji: tab === 'done' ? '🏆' : '🌠', title: tab === 'done' ? 'Henüz gerçekleşen yok' : 'Bir hayal ekleyin', text: 'Seyahat, ev, evlilik, birlikte yapılacaklar…', action: tab === 'done' ? null : { label: 'Hayal ekle', onClick: () => editor() } }));
    fill(listEl, ...pick.map((g) => {
      const pct = goalProgress(g);
      return h('article', { class: `card goal${g.done ? ' is-done' : ''}` },
        h('div', { class: 'card__row' },
          h('div', { class: 'task__main' },
            h('h4', { class: 'card__title' }, g.title),
            h('div', { class: 'task__tags' }, h('span', { class: 'pill' }, catLabel(g.category)), h('span', { class: `pill pill--${g.priority || 'medium'}` }, PRIORITIES.find((p) => p[0] === g.priority)?.[1] || ''),
              g.targetDate ? h('span', { class: 'pill' }, `🎯 ${formatISODate(g.targetDate)}`) : null),
            g.description ? h('p', { class: 'card__text' }, g.description) : null,
            h('div', { class: 'row' }, progressBar(pct, `${g.title} ilerlemesi`), h('b', {}, `%${pct}`)),
            h('p', { class: 'card__meta' }, `${userName(g.createdBy)} ekledi · ${relativeTime(g.createdAt)}${g.done ? ` · ${userName(g.doneBy)} tamamladı` : ''}`)),
          h('div', { class: 'card__actions' },
            iconBtn('Ayrıntılar', 'eye', () => details(g)),
            iconBtn('Düzenle', 'edit', () => editor(g)),
            iconBtn('Sil', 'trash', () => confirmRun({ title: 'Hayal silinsin mi?', message: `"${g.title}" çöp kutusuna taşınır.`, run: () => trashItem('goals', g.id), done: 'Çöp kutusuna taşındı' })))));
    }));
  }

  async function setDone(g, done) {
    await updateItem('goals', g.id, done ? { done: true, doneBy: getState().uid, doneAt: serverTimestamp(), progress: 100 } : { done: false, doneBy: '', doneAt: null });
    if (done) celebrate('Bir hayal gerçek oldu! 🏆');
  }

  function details(g) {
    const rows = h('div', { class: 'checklist__rows' }, (g.steps || []).map((s, i) => h('label', { class: `checklist__row${s.done ? ' is-done' : ''}` },
      h('input', { type: 'checkbox', checked: s.done, onchange: async (e) => {
        const steps = g.steps.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x));
        try { await updateItem('goals', g.id, { steps, progress: goalProgress({ steps }) }); g.steps = steps; } catch (err) { toast(errorMessage(err), { type: 'error' }); }
      } }), h('span', {}, s.t))));
    const modal = openModal({ title: g.title, wide: true, content: h('div', { class: 'stack' },
      g.description ? h('p', { class: 'card__text' }, g.description) : null,
      (g.steps || []).length ? h('div', {}, h('h4', { class: 'section-title' }, 'Alt görevler'), rows) : null,
      g.notes ? h('div', {}, h('h4', { class: 'section-title' }, 'Notlar'), h('p', { class: 'card__text' }, g.notes)) : null,
      h('button', { class: `btn ${g.done ? 'btn--ghost' : 'btn--primary'} btn--block`, type: 'button', onclick: async () => {
        try { await setDone(g, !g.done); modal.close(); } catch (e) { toast(errorMessage(e), { type: 'error' }); }
      } }, g.done ? 'Tekrar hayallere taşı' : '🏆 Gerçekleşti!')) });
  }

  function editor(g = null) {
    editModal({ title: g ? 'Hayali düzenle' : 'Yeni hayal', schema: GOAL_SCHEMA, values: g || {}, onSave: async (data) => {
      const progress = goalProgress(data);
      if (g) await updateItem('goals', g.id, { ...data, progress });
      else await createItem('goals', { ...data, progress, done: false, doneBy: '', doneAt: null });
      toast(g ? 'Güncellendi' : 'Hayal eklendi 🌠');
    } });
  }
}
