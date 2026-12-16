// Ortak takvim (Firestore: couples/main/events) — ay/hafta görünümü, tekrarlar, hatırlatmalar.
import { userName } from '../constants.js';
import { h, fill, add } from '../utils/helpers.js';
import { emptyState, errorState, errorMessage, toast, skeletonList } from '../utils/ui.js';
import { todayISO, formatISODate, relativeTime } from '../utils/dates.js';
import { createItem, updateItem } from '../services/firestore.js';
import { listenCol, trashItem } from '../services/shared.js';
import { pageHead, tabBar, iconBtn, editModal, confirmRun } from '../utils/page-kit.js';
import {
  MONTHS, WEEKDAYS, monthGrid, weekOf, occurrences, countdownText, anniversaryEvents, addDays, parts,
  EVENT_CATEGORIES, EVENT_COLORS, REPEATS, REMINDERS, catLabel, nextOccurrence
} from '../utils/calendar-logic.js';

export const EVENT_SCHEMA = [
  { key: 'title', label: 'Başlık', type: 'text', required: true, max: 80, placeholder: 'Örn. Doğum günü sürprizi' },
  { key: 'date', label: 'Tarih', type: 'date', required: true, half: true },
  { key: 'time', label: 'Saat', type: 'time', half: true },
  { key: 'category', label: 'Kategori', type: 'select', options: EVENT_CATEGORIES, half: true },
  { key: 'color', label: 'Renk', type: 'select', options: EVENT_COLORS, half: true },
  { key: 'repeat', label: 'Tekrar', type: 'select', options: REPEATS, half: true },
  { key: 'remind', label: 'Hatırlatma', type: 'select', options: REMINDERS, default: -1, half: true },
  { key: 'note', label: 'Not', type: 'textarea', max: 1000 },
];

export default async function calendar(page, { scope }) {
  const today = todayISO();
  let [y, m] = parts(today);
  let selected = today;
  let view = 'month';
  let events = [], plans = [];
  const body = h('div', { class: 'stack' }, skeletonList(2));

  const tabs = tabBar([['month', '🗓️ Ay'], ['week', '📆 Hafta'], ['upcoming', '⏳ Yaklaşan'], ['history', '✅ Geçmiş']], view, (v) => { view = v; draw(); });
  add(page, pageHead('Ortak Takvim', 'İkimizin planları, özel günleri.', { label: 'Etkinlik ekle', onClick: () => editor(null, selected) }), tabs.el, body);

  const fail = (e) => fill(body, errorState(errorMessage(e)));
  scope.add(listenCol('events', { order: 'date', dir: 'asc', max: 500 }, (list) => { events = list; draw(); }, fail));
  scope.add(listenCol('plans', { order: 'createdAt', dir: 'desc', max: 200 }, (list) => { plans = list; draw(); }, () => {}));

  /** [from,to] aralığındaki tüm gerçekleşmeler (etkinlik + buluşma + yıl dönümü). */
  function itemsBetween(from, to) {
    const out = [];
    for (const ev of events) for (const d of occurrences(ev, from, to)) out.push({ ...ev, on: d, kind: 'event' });
    for (const p of plans) if (p.date && p.date >= from && p.date <= to && p.status !== 'cancelled') out.push({ id: p.id, title: `💑 ${p.title}`, on: p.date, time: p.time, color: 'rose', category: 'date', kind: 'plan', done: p.status === 'done' });
    for (const a of anniversaryEvents(from, to)) out.push({ ...a, on: a.date, kind: 'builtin' });
    return out.sort((a, b) => (a.on === b.on ? (a.time || '99').localeCompare(b.time || '99') : a.on < b.on ? -1 : 1));
  }

  function eventRow(it) {
    const isEv = it.kind === 'event';
    return h('article', { class: `card ev ev--${it.color || 'rose'}${it.done ? ' is-done' : ''}` },
      h('div', { class: 'card__row' },
        h('div', { class: 'ev__when' }, h('b', {}, formatISODate(it.on)), h('small', { class: 'muted' }, `${it.time || 'Tüm gün'} · ${countdownText(it.on, today)}`)),
        h('div', { class: 'task__main' },
          h('h4', { class: 'card__title' }, it.title),
          h('div', { class: 'task__tags' }, h('span', { class: 'pill' }, catLabel(it.category)), it.repeat && it.repeat !== 'none' ? h('span', { class: 'pill' }, `🔁 ${REPEATS.find((r) => r[0] === it.repeat)?.[1]}`) : null,
            isEv && it.remind >= 0 ? h('span', { class: 'pill' }, `⏰ ${REMINDERS.find((r) => r[0] === it.remind)?.[1]}`) : null),
          it.note ? h('p', { class: 'card__text' }, it.note) : null,
          isEv ? h('p', { class: 'card__meta' }, `${userName(it.createdBy)} ekledi · ${relativeTime(it.createdAt)}`) : null),
        isEv ? h('div', { class: 'card__actions' },
          iconBtn(it.done ? 'Tamamlanmadı yap' : 'Tamamlandı', 'check', () => updateItem('events', it.id, { done: !it.done }).catch((e) => toast(errorMessage(e), { type: 'error' }))),
          iconBtn('Düzenle', 'edit', () => editor(it)),
          iconBtn('Sil', 'trash', () => confirmRun({ title: 'Etkinlik silinsin mi?', message: `"${it.title}" çöp kutusuna taşınır (30 gün içinde geri alınabilir).`, run: () => trashItem('events', it.id), done: 'Çöp kutusuna taşındı' })))
          : it.kind === 'plan' ? h('a', { class: 'btn btn--ghost btn--sm', href: '#/plans' }, 'Aç') : null));
  }

  function draw() {
    if (view === 'month') return drawMonth();
    if (view === 'week') return drawWeek();
    if (view === 'upcoming') {
      const list = itemsBetween(today, addDays(today, 120)).filter((x) => !x.done);
      // Tekrarlanan etkinliklerin yalnızca ilk gerçekleşmesi
      const seen = new Set();
      const uniq = list.filter((x) => (x.kind !== 'event' || !x.repeat || x.repeat === 'none') || (!seen.has(x.id) && seen.add(x.id)));
      return fill(body, uniq.length ? h('div', { class: 'card-list' }, uniq.slice(0, 60).map(eventRow))
        : emptyState({ emoji: '🗓️', title: 'Yaklaşan bir şey yok', text: 'Bir buluşma, bir film gecesi… Takvime ekleyin.', action: { label: 'Etkinlik ekle', onClick: () => editor(null, today) } }));
    }
    const past = events.filter((e) => e.done || ((!e.repeat || e.repeat === 'none') && e.date < today)).sort((a, b) => (a.date < b.date ? 1 : -1));
    fill(body, past.length ? h('div', { class: 'card-list' }, past.slice(0, 100).map((e) => eventRow({ ...e, on: e.date, kind: 'event' })))
      : emptyState({ emoji: '✅', title: 'Geçmiş boş', text: 'Tamamlanan ve geçmiş etkinlikler burada görünür.' }));
  }

  function dayList() {
    const list = itemsBetween(selected, selected);
    return h('div', { class: 'stack' },
      h('div', { class: 'row row--between' }, h('h3', { class: 'section-title' }, `${formatISODate(selected)} · ${countdownText(selected, today)}`),
        h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => editor(null, selected) }, '+ Bu güne ekle')),
      list.length ? h('div', { class: 'card-list' }, list.map(eventRow)) : h('p', { class: 'muted small' }, 'Bu günde etkinlik yok.'));
  }

  function drawMonth() {
    const grid = monthGrid(y, m);
    const marks = itemsBetween(grid[0].date, grid[41].date);
    const byDay = {};
    for (const it of marks) (byDay[it.on] ||= []).push(it);
    fill(body,
      h('div', { class: 'card cal' },
        h('div', { class: 'row row--between cal__head' },
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Önceki ay', onclick: () => { m -= 1; if (m < 1) { m = 12; y -= 1; } draw(); } }, '‹'),
          h('strong', { class: 'cal__title', 'aria-live': 'polite' }, `${MONTHS[m - 1]} ${y}`),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Sonraki ay', onclick: () => { m += 1; if (m > 12) { m = 1; y += 1; } draw(); } }, '›')),
        h('div', { class: 'cal__grid', role: 'grid', 'aria-label': `${MONTHS[m - 1]} ${y}` },
          WEEKDAYS.map((w) => h('span', { class: 'cal__wd', 'aria-hidden': 'true' }, w)),
          grid.map((c) => {
            const its = byDay[c.date] || [];
            return h('button', {
              class: `cal__day${c.inMonth ? '' : ' is-out'}${c.date === today ? ' is-today' : ''}${c.date === selected ? ' is-sel' : ''}`, type: 'button',
              'aria-label': `${formatISODate(c.date)}${its.length ? `, ${its.length} etkinlik` : ''}`, 'aria-pressed': String(c.date === selected),
              onclick: () => { selected = c.date; draw(); } },
            h('span', {}, String(parts(c.date)[2])),
            h('span', { class: 'cal__dots', 'aria-hidden': 'true' }, its.slice(0, 3).map((it) => h('i', { class: `dot-${it.color || 'rose'}` }))));
          })),
        h('div', { class: 'row row--center' }, h('button', { class: 'chip', type: 'button', onclick: () => { [y, m] = parts(today); selected = today; draw(); } }, 'Bugün'))),
      dayList());
  }

  function drawWeek() {
    const days = weekOf(selected);
    const all = itemsBetween(days[0], days[6]);
    fill(body,
      h('div', { class: 'row row--between' },
        h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { selected = addDays(selected, -7); draw(); } }, '‹ Önceki hafta'),
        h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { selected = addDays(selected, 7); draw(); } }, 'Sonraki hafta ›')),
      h('div', { class: 'card-list' }, days.map((d, i) => {
        const its = all.filter((x) => x.on === d);
        return h('section', { class: `card week-day${d === today ? ' is-today' : ''}` },
          h('div', { class: 'row row--between' }, h('strong', {}, `${WEEKDAYS[i]} · ${formatISODate(d)}`),
            h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': `${formatISODate(d)} gününe ekle`, onclick: () => editor(null, d) }, '+')),
          its.length ? h('ul', { class: 'week-day__list' }, its.map((it) => h('li', { class: `ev-chip ev--${it.color || 'rose'}` }, `${it.time ? `${it.time} ` : ''}${it.title}`))) : h('p', { class: 'muted small' }, '—'));
      })));
  }

  function editor(ev = null, date = today) {
    editModal({
      title: ev ? 'Etkinliği düzenle' : 'Yeni etkinlik', schema: EVENT_SCHEMA, values: ev || { date }, submitLabel: ev ? 'Kaydet' : 'Takvime ekle',
      onSave: async (data) => {
        if (ev) await updateItem('events', ev.id, data);
        else await createItem('events', { ...data, done: false });
        selected = data.date; [y, m] = parts(data.date);
        toast(ev ? 'Etkinlik güncellendi' : 'Takvime eklendi 📅');
      },
    });
  }
  void nextOccurrence;
}
