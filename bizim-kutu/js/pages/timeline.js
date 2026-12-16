// İlişki zaman çizelgesi: elle eklenen olaylar (couples/main/timeline) + anılar + gerçekleşen buluşmalar + tamamlanan hedefler.
// Otomatik olay UYDURULMAZ; tek sabit kayıt, uygulamada tanımlı başlangıç tarihidir (sevgili olduğumuz gün).
import { START_DATE, userName } from '../constants.js';
import { h, fill, add } from '../utils/helpers.js';
import { emptyState, errorState, errorMessage, toast, skeletonList } from '../utils/ui.js';
import { formatISODate, todayISO } from '../utils/dates.js';
import { createItem, updateItem } from '../services/firestore.js';
import { listenCol, trashItem, ms } from '../services/shared.js';
import { pageHead, iconBtn, editModal, confirmRun } from '../utils/page-kit.js';
import { iso, parts } from '../utils/calendar-logic.js';

export const TIMELINE_KINDS = [['met', '👋 Tanışma'], ['couple', '💞 Sevgili olma'], ['firstDate', '☕ İlk buluşma'], ['special', '🌟 Özel gün'], ['travel', '✈️ Seyahat'], ['moment', '✨ Unutulmaz an'], ['goal', '🏆 Tamamlanan hedef']];
const kindLabel = (k) => (TIMELINE_KINDS.find((x) => x[0] === k) || TIMELINE_KINDS[5])[1];
export const TIMELINE_SCHEMA = [
  { key: 'title', label: 'Başlık', type: 'text', required: true, max: 80 },
  { key: 'date', label: 'Tarih', type: 'date', required: true, half: true },
  { key: 'kind', label: 'Tür', type: 'select', options: TIMELINE_KINDS, half: true },
  { key: 'emoji', label: 'Emoji', type: 'emoji', default: '✨' },
  { key: 'description', label: 'Açıklama', type: 'textarea', max: 1000 },
];

/** Kaynakları tek zaman çizelgesinde birleştirir (eskiden yeniye). */
export function mergeTimeline({ own = [], memories = [], plans = [], goals = [] }, start = START_DATE) {
  const startISO = iso(start.year, start.month, start.day);
  const out = [{ key: 'start', date: startISO, title: 'Sevgili olduk 💞', emoji: '💞', kind: 'couple', source: 'builtin' }];
  for (const t of own) out.push({ key: `t-${t.id}`, ...t, source: 'timeline' });
  for (const m of memories) out.push({ key: `m-${m.id}`, date: m.date, title: m.title, emoji: m.emoji || '📖', kind: 'moment', description: m.description, source: 'memory' });
  for (const p of plans) if (p.status === 'done' && p.date) out.push({ key: `p-${p.id}`, date: p.date, title: p.title, emoji: '💑', kind: 'special', source: 'plan' });
  for (const g of goals) if (g.done && g.doneAt) { const d = new Date(ms(g.doneAt)); out.push({ key: `g-${g.id}`, date: iso(d.getFullYear(), d.getMonth() + 1, d.getDate()), title: g.title, emoji: '🏆', kind: 'goal', source: 'goal' }); }
  return out.filter((x) => x.date).sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1));
}

export default async function timeline(page, { scope }) {
  const src = { own: [], memories: [], plans: [], goals: [] };
  const listEl = h('div', { class: 'timeline' }, skeletonList(3));
  add(page, pageHead('Zaman Çizelgemiz', 'Tanıştığımız günden bugüne.', { label: 'Olay ekle', onClick: () => editor() }), listEl);
  const fail = (e) => fill(listEl, errorState(errorMessage(e)));
  scope.add(listenCol('timeline', { order: 'date', dir: 'asc', max: 500 }, (l) => { src.own = l; draw(); }, fail));
  scope.add(listenCol('memories', { order: 'date', dir: 'asc', max: 500 }, (l) => { src.memories = l; draw(); }, () => {}));
  scope.add(listenCol('plans', {}, (l) => { src.plans = l; draw(); }, () => {}));
  scope.add(listenCol('goals', {}, (l) => { src.goals = l; draw(); }, () => {}));

  function draw() {
    const items = mergeTimeline(src);
    const today = todayISO();
    if (items.length <= 1 && !src.own.length) {
      fill(listEl, emptyState({ emoji: '🕰️', title: 'Zaman çizelgemiz yeni başlıyor', text: 'Tanıştığınız gün, ilk buluşmanız… Bildiğiniz olayları siz ekleyin.', action: { label: 'Olay ekle', onClick: () => editor() } }));
    } else fill(listEl);
    let lastYear = '';
    for (const it of items) {
      const yr = String(parts(it.date)[0]);
      if (yr !== lastYear) { add(listEl, h('h3', { class: 'timeline__group' }, yr)); lastYear = yr; }
      add(listEl, h('article', { class: `timeline__item card${it.date > today ? ' is-future' : ''}` },
        h('div', { class: 'timeline__dot', 'aria-hidden': 'true' }, it.emoji || '✨'),
        h('div', { class: 'timeline__content' },
          h('div', { class: 'card__row' }, h('h4', { class: 'card__title' }, it.title),
            it.source === 'timeline' ? h('div', { class: 'card__actions' },
              iconBtn('Düzenle', 'edit', () => editor(it)),
              iconBtn('Sil', 'trash', () => confirmRun({ title: 'Olay silinsin mi?', message: `"${it.title}" çöp kutusuna taşınır.`, run: () => trashItem('timeline', it.id), done: 'Çöp kutusuna taşındı' }))) : null),
          h('p', { class: 'card__date' }, `${formatISODate(it.date)} · ${kindLabel(it.kind)}${it.source === 'memory' ? ' · Anı defterinden' : it.source === 'plan' ? ' · Buluşmalardan' : it.source === 'goal' ? ' · Hayallerimizden' : ''}`),
          it.description ? h('p', { class: 'card__text' }, it.description) : null,
          it.createdBy ? h('p', { class: 'card__meta' }, `${userName(it.createdBy)} ekledi`) : null)));
    }
  }

  function editor(t = null) {
    editModal({ title: t ? 'Olayı düzenle' : 'Yeni olay', schema: TIMELINE_SCHEMA, values: t || {}, onSave: async (data) => {
      if (t) await updateItem('timeline', t.id, data); else await createItem('timeline', data);
      toast('Zaman çizelgesine eklendi 🕰️');
    } });
  }
}
