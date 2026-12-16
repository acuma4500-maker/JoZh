// Ortak birikim ve bütçe — YALNIZCA kayıt/planlama. Gerçek para transferi, banka ya da ödeme entegrasyonu YOKTUR.
// Firestore: couples/main/savings (hedefler), savingsLog (katkılar), expenses (harcamalar). Para birimi: Türk lirası.
import { userName, userEmoji, ALLOWED_UIDS } from '../constants.js';
import { getState } from '../state.js';
import { h, fill, add } from '../utils/helpers.js';
import { emptyState, errorState, errorMessage, toast, skeletonList, openModal } from '../utils/ui.js';
import { formatISODate, todayISO, relativeTime } from '../utils/dates.js';
import { createItem, updateItem, deleteItem, col, listen, query, orderBy, limit } from '../services/firestore.js';
import { listenCol, trashItem } from '../services/shared.js';
import { pageHead, tabBar, iconBtn, editModal, confirmRun, tl, progressBar, celebrate } from '../utils/page-kit.js';
import { MONTHS, parts } from '../utils/calendar-logic.js';

export const SAVING_KINDS = [['general', '🐷 Genel birikim'], ['date', '💑 Buluşma bütçesi'], ['travel', '✈️ Seyahat bütçesi'], ['home', '🏠 Ev'], ['gift', '🎁 Hediye'], ['other', '✨ Diğer']];
export const EXPENSE_CATEGORIES = [['food', '🍽️ Yemek'], ['date', '💑 Buluşma'], ['travel', '✈️ Seyahat'], ['gift', '🎁 Hediye'], ['fun', '🎬 Eğlence'], ['transport', '🚕 Ulaşım'], ['home', '🏠 Ev'], ['shopping', '🛍️ Alışveriş'], ['other', '🧾 Diğer']];
const label = (arr, k) => (arr.find((x) => x[0] === k) || arr.at(-1))[1];

/** Hedef başına toplam ve kişi katkıları. */
export function savingTotals(logs) {
  const by = {};
  for (const l of logs) {
    const t = (by[l.goalId] ||= { total: 0, people: {} });
    t.total += Number(l.amount) || 0;
    t.people[l.createdBy] = (t.people[l.createdBy] || 0) + (Number(l.amount) || 0);
  }
  for (const v of Object.values(by)) { v.total = Math.round(v.total * 100) / 100; }
  return by;
}

/** Aylık harcama özeti: { 'YYYY-MM': { total, byCat: {}, byPerson: {} } } */
export function monthlySummary(expenses) {
  const out = {};
  for (const e of expenses) {
    const key = (e.date || '').slice(0, 7);
    if (!key) continue;
    const m = (out[key] ||= { total: 0, byCat: {}, byPerson: {} });
    const a = Number(e.amount) || 0;
    m.total += a; m.byCat[e.category] = (m.byCat[e.category] || 0) + a; m.byPerson[e.paidBy] = (m.byPerson[e.paidBy] || 0) + a;
  }
  return out;
}

export default async function savings(page, { scope }) {
  const { uid } = getState();
  let goals = [], logs = [], expenses = [];
  let tab = 'goals';
  const body = h('div', { class: 'stack' }, skeletonList(2));
  const tabs = tabBar([['goals', '🐷 Birikim'], ['expenses', '🧾 Harcamalar'], ['summary', '📊 Aylık özet']], tab, (v) => { tab = v; draw(); });
  add(page, pageHead('Birikim & Bütçe', 'Sadece plan ve kayıt — gerçek para hareketi yok.'), tabs.el, body);
  const fail = (e) => fill(body, errorState(errorMessage(e)));
  scope.add(listenCol('savings', {}, (l) => { goals = l; draw(); }, fail));
  scope.add(listen(query(col('savingsLog'), orderBy('createdAt', 'desc'), limit(2000)), (l) => { logs = l; draw(); }, () => {}));
  scope.add(listenCol('expenses', { order: 'date', dir: 'desc', max: 1000 }, (l) => { expenses = l; draw(); }, () => {}));

  function draw() { if (tab === 'goals') drawGoals(); else if (tab === 'expenses') drawExpenses(); else drawSummary(); }

  function drawGoals() {
    const totals = savingTotals(logs);
    fill(body, h('button', { class: 'btn btn--primary', type: 'button', onclick: () => goalEditor() }, '+ Birikim hedefi'),
      goals.length ? h('div', { class: 'card-list' }, goals.map((g) => {
        const t = totals[g.id] || { total: 0, people: {} };
        const pct = g.target ? (t.total / g.target) * 100 : 0;
        return h('article', { class: 'card' },
          h('div', { class: 'card__row' },
            h('div', { class: 'task__main' },
              h('h4', { class: 'card__title' }, `${g.emoji || '🐷'} ${g.title}`),
              h('div', { class: 'task__tags' }, h('span', { class: 'pill' }, label(SAVING_KINDS, g.kind)), g.targetDate ? h('span', { class: 'pill' }, `🎯 ${formatISODate(g.targetDate)}`) : null),
              h('div', { class: 'row' }, progressBar(pct, `${g.title} birikimi`), h('b', {}, `%${Math.min(100, Math.round(pct))}`)),
              h('p', {}, h('b', {}, tl(t.total)), ` / ${tl(g.target)} · Kalan: ${tl(Math.max(0, g.target - t.total))}`),
              h('p', { class: 'muted small' }, ALLOWED_UIDS.map((u) => `${userEmoji(u)} ${userName(u)}: ${tl(t.people[u] || 0)}`).join(' · '))),
            h('div', { class: 'card__actions' },
              iconBtn('Geçmiş', 'eye', () => history(g)),
              iconBtn('Düzenle', 'edit', () => goalEditor(g)),
              iconBtn('Sil', 'trash', () => confirmRun({ title: 'Hedef silinsin mi?', message: `"${g.title}" çöp kutusuna taşınır; katkı kayıtları korunur.`, run: () => trashItem('savings', g.id), done: 'Çöp kutusuna taşındı' })))),
          h('div', { class: 'row' },
            h('button', { class: 'btn btn--primary btn--sm', type: 'button', onclick: () => contribute(g, 1, t) }, '+ Katkı ekle'),
            h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => contribute(g, -1, t) }, '− Çekiş kaydet')));
      })) : emptyState({ emoji: '🐷', title: 'Henüz birikim hedefi yok', text: 'Bir tatil, bir hediye, ortak bir ev… Hedef koyun, katkıları kaydedin.' }));
  }

  function contribute(g, sign, t) {
    editModal({ title: sign > 0 ? `${g.title}: katkı` : `${g.title}: çekiş`, submitLabel: 'Kaydet', values: { date: todayISO() },
      schema: [
        { key: 'amount', label: 'Tutar (₺)', type: 'number', integer: false, required: true, min: 0.01, max: 1000000000 },
        { key: 'date', label: 'Tarih', type: 'date', required: true },
        { key: 'note', label: 'Not', type: 'text', max: 120 },
      ],
      onSave: async (data) => {
        await createItem('savingsLog', { goalId: g.id, amount: sign * data.amount, date: data.date, note: data.note });
        const after = t.total + sign * data.amount;
        if (sign > 0 && t.total < g.target && after >= g.target) celebrate('Hedefe ulaştınız! 🎉'); else toast('Kaydedildi 🐷');
      } });
  }

  function history(g) {
    const mine = logs.filter((l) => l.goalId === g.id);
    openModal({ title: `${g.title} · geçmiş`, wide: true, content: mine.length ? h('ul', { class: 'ledger' }, mine.map((l) => h('li', {},
      h('span', {}, `${userEmoji(l.createdBy)} ${formatISODate(l.date)}${l.note ? ` · ${l.note}` : ''}`),
      h('b', { class: l.amount < 0 ? 'text-danger' : '' }, `${l.amount < 0 ? '−' : '+'}${tl(Math.abs(l.amount))}`),
      l.createdBy === uid ? iconBtn('Kaydı sil', 'trash', () => confirmRun({ title: 'Kayıt silinsin mi?', message: 'Bu katkı kaydı kalıcı olarak silinir.', run: () => deleteItem('savingsLog', l.id), done: 'Silindi' })) : null)))
      : h('p', { class: 'muted' }, 'Henüz kayıt yok.') });
  }

  function goalEditor(g = null) {
    editModal({ title: g ? 'Hedefi düzenle' : 'Yeni birikim hedefi', values: g || {}, schema: [
      { key: 'title', label: 'Başlık', type: 'text', required: true, max: 80 },
      { key: 'target', label: 'Hedef tutar (₺)', type: 'number', integer: false, required: true, min: 1, max: 1000000000, half: true },
      { key: 'targetDate', label: 'Hedef tarihi', type: 'date', half: true },
      { key: 'kind', label: 'Tür', type: 'select', options: SAVING_KINDS, half: true },
      { key: 'emoji', label: 'Emoji', type: 'emoji', default: '🐷', half: true },
    ], onSave: async (data) => { if (g) await updateItem('savings', g.id, data); else await createItem('savings', data); toast('Kaydedildi'); } });
  }

  function drawExpenses() {
    fill(body, h('button', { class: 'btn btn--primary', type: 'button', onclick: () => expenseEditor() }, '+ Harcama ekle'),
      expenses.length ? h('div', { class: 'card-list' }, expenses.slice(0, 200).map((e) => h('article', { class: 'card' },
        h('div', { class: 'card__row' },
          h('div', { class: 'task__main' }, h('h4', { class: 'card__title' }, e.title),
            h('p', { class: 'muted small' }, `${label(EXPENSE_CATEGORIES, e.category)} · ${formatISODate(e.date)} · ${userEmoji(e.paidBy)} ${userName(e.paidBy)} ödedi`),
            e.note ? h('p', { class: 'card__text' }, e.note) : null,
            h('p', { class: 'card__meta' }, `${userName(e.createdBy)} ekledi · ${relativeTime(e.createdAt)}`)),
          h('b', { class: 'amount' }, tl(e.amount)),
          h('div', { class: 'card__actions' }, iconBtn('Düzenle', 'edit', () => expenseEditor(e)),
            iconBtn('Sil', 'trash', () => confirmRun({ title: 'Harcama silinsin mi?', message: `"${e.title}" çöp kutusuna taşınır.`, run: () => trashItem('expenses', e.id), done: 'Çöp kutusuna taşındı' })))))))
        : emptyState({ emoji: '🧾', title: 'Harcama kaydı yok', text: 'Ortak harcamalarınızı kaydedin; aylık özet otomatik çıkar.' }));
  }

  function expenseEditor(e = null) {
    editModal({ title: e ? 'Harcamayı düzenle' : 'Yeni harcama', values: e || { date: todayISO(), paidBy: uid }, schema: [
      { key: 'title', label: 'Ne için?', type: 'text', required: true, max: 80 },
      { key: 'amount', label: 'Tutar (₺)', type: 'number', integer: false, required: true, min: 0.01, max: 1000000000, half: true },
      { key: 'date', label: 'Tarih', type: 'date', required: true, half: true },
      { key: 'category', label: 'Kategori', type: 'select', options: EXPENSE_CATEGORIES, half: true },
      { key: 'paidBy', label: 'Kim ödedi?', type: 'select', options: ALLOWED_UIDS.map((u) => [u, `${userEmoji(u)} ${userName(u)}`]), half: true },
      { key: 'note', label: 'Not', type: 'text', max: 300 },
    ], onSave: async (data) => { if (e) await updateItem('expenses', e.id, data); else await createItem('expenses', data); toast('Kaydedildi 🧾'); } });
  }

  function drawSummary() {
    const sum = monthlySummary(expenses);
    const keys = Object.keys(sum).sort().reverse();
    if (!keys.length) return fill(body, emptyState({ emoji: '📊', title: 'Özet için harcama gerekli', text: 'Harcama ekledikçe aylık özet burada oluşur.' }));
    fill(body, ...keys.slice(0, 12).map((k) => {
      const s = sum[k];
      const [yy, mm] = parts(`${k}-01`);
      const max = Math.max(...Object.values(s.byCat));
      return h('section', { class: 'card' },
        h('div', { class: 'row row--between' }, h('h3', { class: 'section-title' }, `${MONTHS[mm - 1]} ${yy}`), h('b', {}, tl(s.total))),
        h('div', { class: 'bars' }, Object.entries(s.byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => h('div', { class: 'bars__row' },
          h('span', { class: 'bars__label' }, label(EXPENSE_CATEGORIES, c)), h('span', { class: 'bars__track' }, h('span', { class: 'bars__fill', style: { width: `${(v / max) * 100}%` } })), h('b', {}, tl(v))))),
        h('p', { class: 'muted small' }, ALLOWED_UIDS.map((u) => `${userEmoji(u)} ${userName(u)} ödedi: ${tl(s.byPerson[u] || 0)}`).join(' · ')));
    }));
  }
}
