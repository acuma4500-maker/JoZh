// Ortak yapılacaklar (Firestore: couples/main/tasks) — alt görevler, kategori, kişi, durum, tekrar,
// arama, filtre, sıralama, tamamlananlar arşivi, çöp kutusu.
import { getState } from '../state.js';
import { userName, userEmoji, ALLOWED_UIDS } from '../constants.js';
import { h, clear, fill, add } from '../utils/helpers.js';
import { icons } from '../utils/icons.js';
import { toast, emptyState, skeletonList, errorState, errorMessage } from '../utils/ui.js';
import { dueLabel, formatISODate, relativeTime } from '../utils/dates.js';
import { col, listen, query, orderBy, limit, createItem, updateItem } from '../services/firestore.js';
import { notify } from '../services/notifications.js';
import { serverTimestamp } from '../vendor/firebase.js';
import { trashItem, ms } from '../services/shared.js';
import { trLower } from '../utils/chat-logic.js';
import { editModal, confirmRun, tabBar, progressBar } from '../utils/page-kit.js';
import { addDays, parts, iso, daysInMonth } from '../utils/calendar-logic.js';

const PRIORITY = { high: { label: 'Yüksek', emoji: '🔥', rank: 0 }, medium: { label: 'Orta', emoji: '🌤️', rank: 1 }, low: { label: 'Düşük', emoji: '🌱', rank: 2 } };
export const TASK_CATEGORIES = [['home', '🏠 Ev'], ['shopping', '🛒 Alışveriş'], ['travel', '✈️ Seyahat'], ['date', '💑 Buluşma'], ['work', '💼 İş / okul'], ['health', '💪 Sağlık'], ['gift', '🎁 Hediye'], ['other', '✨ Diğer']];
export const TASK_STATUS = [['waiting', '⏳ Bekliyor'], ['doing', '🚧 Devam ediyor'], ['done', '✅ Tamamlandı'], ['postponed', '⏸️ Ertelendi']];
export const TASK_REPEAT = [['none', 'Tekrarlanmaz'], ['daily', 'Her gün'], ['weekly', 'Her hafta'], ['monthly', 'Her ay']];
const lab = (arr, k) => (arr.find((x) => x[0] === k) || [k, ''])[1];

/** Sıralama: son tarihi olanlar önce (yakından uzağa), sonra önceliğe göre. */
export function sortTasks(items, by = 'due') {
  const pr = (t) => PRIORITY[t.priority]?.rank ?? 1;
  return [...items].sort((a, b) => {
    if (by === 'priority') return pr(a) - pr(b) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
    if (by === 'new') return ms(b.createdAt) - ms(a.createdAt);
    if (!!a.dueDate !== !!b.dueDate) return a.dueDate ? -1 : 1;
    if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
    return pr(a) - pr(b);
  });
}
/** Tekrarlanan görevin bir sonraki son tarihi. */
export function nextDue(due, repeat) {
  if (!due || !repeat || repeat === 'none') return '';
  if (repeat === 'daily') return addDays(due, 1);
  if (repeat === 'weekly') return addDays(due, 7);
  const [y, m, d] = parts(due);
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  return iso(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}
export function filterTasks(items, { term = '', owner = 'all', cat = 'all', status = 'all' } = {}) {
  const t = trLower(term.trim());
  return items.filter((x) => (owner === 'all' || (x.owner || 'both') === owner) && (cat === 'all' || x.category === cat)
    && (status === 'all' || (x.status || 'waiting') === status) && (!t || trLower(`${x.title} ${x.description || ''}`).includes(t)));
}

export const TASK_SCHEMA = [
  { key: 'title', label: 'Başlık', type: 'text', required: true, max: 120, placeholder: 'Örn. Hafta sonu piknik' },
  { key: 'dueDate', label: 'Son tarih', type: 'date', half: true },
  { key: 'priority', label: 'Öncelik', type: 'select', options: Object.entries(PRIORITY).map(([k, v]) => [k, `${v.emoji} ${v.label}`]), default: 'medium', half: true },
  { key: 'owner', label: 'Kimin görevi?', type: 'select', options: [['both', '💞 Ortak'], ...ALLOWED_UIDS.map((u) => [u, `${userEmoji(u)} ${userName(u)}`])], half: true },
  { key: 'category', label: 'Kategori', type: 'select', options: TASK_CATEGORIES, default: 'other', half: true },
  { key: 'status', label: 'Durum', type: 'select', options: TASK_STATUS.filter((s) => s[0] !== 'done'), half: true },
  { key: 'repeat', label: 'Tekrar', type: 'select', options: TASK_REPEAT, half: true },
  { key: 'description', label: 'Açıklama', type: 'textarea', max: 1000, placeholder: 'Detaylar (isteğe bağlı)' },
  { key: 'steps', label: 'Alt görevler', type: 'checklist', maxItems: 40 },
];

export default async function tasks(page, { scope }) {
  const { uid } = getState();
  let tab = 'open';
  let all = [];
  let sortBy = 'due';
  const f = { term: '', owner: 'all', cat: 'all', status: 'all' };
  const listEl = h('div', { class: 'card-list' }, skeletonList(3));
  const counts = h('span', { class: 'muted' });
  const tabs = tabBar([['open', '⏳ Yapılacaklar'], ['done', '✅ Tamamlananlar']], tab, (v) => { tab = v; draw(); });
  const sel = (label, opts, key) => h('select', { class: 'input input--sm', 'aria-label': label, onchange: (e) => { f[key] = e.target.value; draw(); } }, opts.map(([v, l]) => h('option', { value: v }, l)));
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Görevlerde ara…', 'aria-label': 'Görevlerde ara', oninput: (e) => { f.term = e.target.value; draw(); } });
  const sortSel = h('select', { class: 'input input--sm', 'aria-label': 'Sırala', onchange: (e) => { sortBy = e.target.value; draw(); } },
    [['due', '📅 Son tarihe göre'], ['priority', '🔥 Önceliğe göre'], ['new', '🆕 En yeni']].map(([v, l]) => h('option', { value: v }, l)));

  add(page,
    h('div', { class: 'page-head' },
      h('div', {}, h('h2', { class: 'page-title' }, 'Yapılacaklar'), h('p', { class: 'page-sub' }, 'Ortak planlarımız, hayallerimiz.')),
      h('button', { class: 'btn btn--primary', type: 'button', onclick: () => editor() }, h('span', { svg: icons.plus }), 'Görev ekle')),
    tabs.el, search,
    h('details', { class: 'filters' }, h('summary', {}, 'Filtre ve sıralama'), h('div', { class: 'toolbar' },
      sel('Kişi', [['all', 'Herkes'], ['both', '💞 Ortak'], ...ALLOWED_UIDS.map((u) => [u, `${userEmoji(u)} ${userName(u)}`])], 'owner'),
      sel('Kategori', [['all', 'Tüm kategoriler'], ...TASK_CATEGORIES], 'cat'),
      sel('Durum', [['all', 'Tüm durumlar'], ...TASK_STATUS.filter((s) => s[0] !== 'done')], 'status'), sortSel)),
    h('div', { class: 'toolbar' }, counts), listEl);

  scope.add(listen(query(col('tasks'), orderBy('createdAt', 'desc'), limit(500)), (items) => { all = items.filter((t) => !t.trashedAt); draw(); },
    (e) => fill(listEl, errorState(errorMessage(e)))));

  function draw() {
    const base = filterTasks(all.filter((t) => (tab === 'open' ? !t.done : t.done)), tab === 'done' ? { term: f.term, owner: f.owner, cat: f.cat } : f);
    const items = tab === 'open' ? sortTasks(base, sortBy) : base.sort((a, b) => ms(b.doneAt) - ms(a.doneAt));
    clear(listEl);
    counts.textContent = `${items.length} görev`;
    if (!items.length) {
      add(listEl, tab === 'open'
        ? emptyState({ emoji: '✨', title: all.some((t) => !t.done) ? 'Eşleşen görev yok' : 'Hepsi tamam!', text: 'Yeni bir plan, bir hayal, bir alışveriş listesi… Ekleyin.', action: { label: 'Görev ekle', onClick: () => editor() } })
        : emptyState({ emoji: '🌱', title: 'Henüz tamamlanan yok', text: 'Birlikte bitirdikleriniz burada görünür.' }));
      return;
    }
    for (const t of items) {
      const p = PRIORITY[t.priority] || PRIORITY.medium;
      const due = t.dueDate ? dueLabel(t.dueDate) : '';
      const steps = t.steps || [];
      const stepsDone = steps.filter((s) => s.done).length;
      const box = h('button', { class: `task-check${t.done ? ' is-done' : ''}`, type: 'button', role: 'checkbox', 'aria-checked': String(!!t.done), 'aria-label': t.done ? 'Tamamlanmadı olarak işaretle' : 'Tamamlandı olarak işaretle', svg: icons.check, onclick: (e) => toggle(t, e.currentTarget) });
      add(listEl, h('article', { class: `card task task--${t.priority || 'medium'}${t.done ? ' task--done' : ''}` },
        h('div', { class: 'card__row' }, box,
          h('div', { class: 'task__main' },
            h('h4', { class: 'card__title' }, t.title),
            t.description ? h('p', { class: 'card__text' }, t.description) : null,
            h('div', { class: 'task__tags' },
              h('span', { class: `pill pill--${t.priority || 'medium'}` }, `${p.emoji} ${p.label}`),
              t.dueDate ? h('span', { class: `pill${due.includes('gecikti') && !t.done ? ' pill--danger' : ''}` }, `📅 ${formatISODate(t.dueDate)} · ${due}`) : null,
              t.owner && t.owner !== 'both' ? h('span', { class: 'pill' }, `${userEmoji(t.owner)} ${userName(t.owner)}`) : h('span', { class: 'pill' }, '💞 Ortak'),
              t.category ? h('span', { class: 'pill' }, lab(TASK_CATEGORIES, t.category)) : null,
              !t.done && t.status && t.status !== 'waiting' ? h('span', { class: 'pill' }, lab(TASK_STATUS, t.status)) : null,
              t.repeat && t.repeat !== 'none' ? h('span', { class: 'pill' }, `🔁 ${lab(TASK_REPEAT, t.repeat)}`) : null),
            steps.length ? h('div', { class: 'stack' },
              h('div', { class: 'row' }, progressBar((stepsDone / steps.length) * 100, `${t.title} alt görevleri`), h('small', {}, `${stepsDone}/${steps.length}`)),
              h('div', { class: 'checklist__rows' }, steps.map((s, i) => h('label', { class: `checklist__row${s.done ? ' is-done' : ''}` },
                h('input', { type: 'checkbox', checked: s.done, onchange: (e) => toggleStep(t, i, e.target) }), h('span', {}, s.t))))) : null,
            h('p', { class: 'card__meta' }, t.done ? `${userName(t.doneBy)} tamamladı · ${relativeTime(t.doneAt)}` : `${userName(t.createdBy)} ekledi · ${relativeTime(t.createdAt)}`)),
          h('div', { class: 'card__actions' },
            h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Düzenle', svg: icons.edit, onclick: () => editor(t) }),
            h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Sil', svg: icons.trash, onclick: () => remove(t) })))));
    }
  }

  async function toggleStep(t, i, input) {
    const steps = t.steps.map((s, j) => (j === i ? { ...s, done: input.checked } : s));
    try { await updateItem('tasks', t.id, { steps }); } catch (e) { input.checked = !input.checked; toast(errorMessage(e), { type: 'error' }); }
  }

  async function toggle(t, btn) {
    try {
      const done = !t.done;
      btn?.classList.add('is-pop');
      await updateItem('tasks', t.id, done ? { done: true, doneBy: uid, doneAt: serverTimestamp(), status: 'done' } : { done: false, doneBy: '', doneAt: null, status: 'waiting' });
      if (done) {
        toast('Harika! Görev tamamlandı ✅');
        notify('task_done', { title: `Görev tamamlandı: ${t.title}`, body: `${userName(uid)} işaretledi`, link: '#/tasks', key: t.id });
        const next = nextDue(t.dueDate, t.repeat);
        if (next) {
          await createItem('tasks', { title: t.title, description: t.description || '', dueDate: next, priority: t.priority || 'medium', owner: t.owner || 'both', category: t.category || 'other', status: 'waiting', repeat: t.repeat, steps: (t.steps || []).map((s) => ({ ...s, done: false })), done: false, doneBy: '', doneAt: null });
          toast(`🔁 Sonraki tekrar eklendi: ${formatISODate(next)}`);
        }
      }
    } catch (e) { toast(errorMessage(e), { type: 'error' }); }
  }
  function remove(t) {
    confirmRun({ title: 'Görev silinsin mi?', message: `"${t.title}" çöp kutusuna taşınır; 30 gün içinde geri alabilirsiniz.`, run: () => trashItem('tasks', t.id), done: 'Görev çöp kutusuna taşındı' });
  }

  function editor(t = null) {
    editModal({
      title: t ? 'Görevi düzenle' : 'Yeni görev', schema: TASK_SCHEMA, values: t || {}, submitLabel: t ? 'Kaydet' : 'Görev ekle',
      onSave: async (data) => {
        if (t) await updateItem('tasks', t.id, t.done ? { ...data, status: 'done' } : data);
        else {
          const created = await createItem('tasks', { ...data, done: false, doneBy: '', doneAt: null });
          notify('task', { title: `Yeni görev: ${data.title}`, body: data.dueDate ? `Son tarih: ${formatISODate(data.dueDate)}` : '', link: '#/tasks', key: created.id });
        }
        toast(t ? 'Görev güncellendi' : 'Görev eklendi 📝');
      },
    });
  }
}
