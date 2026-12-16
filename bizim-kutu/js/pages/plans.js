// Buluşma planlayıcısı (Firestore: couples/main/plans).
import { userName } from '../constants.js';
import { h, fill, add } from '../utils/helpers.js';
import { emptyState, errorState, errorMessage, toast, skeletonList, openModal } from '../utils/ui.js';
import { todayISO, formatISODate, relativeTime } from '../utils/dates.js';
import { createItem, updateItem } from '../services/firestore.js';
import { listenCol, trashItem } from '../services/shared.js';
import { pageHead, tabBar, iconBtn, editModal, confirmRun, tl, celebrate } from '../utils/page-kit.js';
import { countdownText } from '../utils/calendar-logic.js';

export const PLAN_STATUS = [['planning', '📝 Planlanıyor'], ['confirmed', '✅ Kesinleşti'], ['done', '💖 Tamamlandı'], ['postponed', '⏸️ Ertelendi'], ['cancelled', '✖️ İptal edildi']];
export const statusLabel = (s) => (PLAN_STATUS.find((x) => x[0] === s) || PLAN_STATUS[0])[1];

export const PLAN_SCHEMA = [
  { key: 'title', label: 'Buluşma adı', type: 'text', required: true, max: 80, placeholder: 'Örn. Sahilde gün batımı' },
  { key: 'date', label: 'Tarih', type: 'date', half: true },
  { key: 'time', label: 'Saat', type: 'time', half: true },
  { key: 'city', label: 'Şehir', type: 'text', max: 60, half: true },
  { key: 'place', label: 'Mekân', type: 'text', max: 80, half: true },
  { key: 'mapUrl', label: 'Konum bağlantısı', type: 'url', max: 500, placeholder: 'https://maps.google.com/…' },
  { key: 'budget', label: 'Tahmini bütçe (₺)', type: 'number', min: 0, max: 100000000, half: true },
  { key: 'status', label: 'Durum', type: 'select', options: PLAN_STATUS, half: true },
  { key: 'activities', label: 'Yapılacak aktiviteler', type: 'list', maxItems: 30 },
  { key: 'prep', label: 'Hazırlık listesi', type: 'checklist', maxItems: 40, placeholder: 'Örn. Rezervasyon yap' },
  { key: 'gifts', label: 'Alınacak hediyeler', type: 'list', maxItems: 30 },
  { key: 'notes', label: 'Ortak notlar', type: 'textarea', max: 2000 },
];

/** Yaklaşan (tarihi bugün/ileride, iptal/tamamlanmamış) en yakın buluşma. */
export function nextPlan(plans, today) {
  return plans.filter((p) => p.date && p.date >= today && !['done', 'cancelled'].includes(p.status))
    .sort((a, b) => (a.date === b.date ? (a.time || '').localeCompare(b.time || '') : a.date < b.date ? -1 : 1))[0] || null;
}

export default async function plans(page, { scope }) {
  const today = todayISO();
  let all = [];
  let tab = 'upcoming';
  const listEl = h('div', { class: 'card-list' }, skeletonList(2));
  const tabs = tabBar([['upcoming', '⏳ Yaklaşan'], ['done', '💖 Tamamlanan'], ['other', '⏸️ Ertelenen / İptal']], tab, (v) => { tab = v; draw(); });
  add(page, pageHead('Buluşmalarımız', 'Bir sonraki buluşmayı birlikte planlayalım.', { label: 'Buluşma planla', onClick: () => editor() }), tabs.el, listEl);
  scope.add(listenCol('plans', {}, (list) => { all = list; draw(); }, (e) => fill(listEl, errorState(errorMessage(e)))));

  function draw() {
    const pick = all.filter((p) => (tab === 'upcoming' ? ['planning', 'confirmed'].includes(p.status) : tab === 'done' ? p.status === 'done' : ['postponed', 'cancelled'].includes(p.status)));
    pick.sort((a, b) => (tab === 'upcoming' ? (a.date || '9999').localeCompare(b.date || '9999') : (b.date || '').localeCompare(a.date || '')));
    if (!pick.length) return fill(listEl, emptyState({ emoji: '💑', title: tab === 'upcoming' ? 'Planlanan buluşma yok' : 'Burada henüz bir şey yok', text: 'Tarih, mekân, bütçe, hazırlık listesi… Hepsi tek yerde.', action: tab === 'upcoming' ? { label: 'Buluşma planla', onClick: () => editor() } : null }));
    fill(listEl, ...pick.map(card));
  }

  function card(p) {
    const prep = p.prep || [];
    const doneCount = prep.filter((x) => x.done).length;
    return h('article', { class: 'card plan' },
      h('div', { class: 'card__row' },
        h('div', { class: 'task__main' },
          h('h4', { class: 'card__title' }, p.title),
          h('div', { class: 'task__tags' },
            h('span', { class: 'pill pill--primary' }, statusLabel(p.status)),
            p.date ? h('span', { class: 'pill' }, `📅 ${formatISODate(p.date)}${p.time ? ` ${p.time}` : ''} · ${countdownText(p.date, today)}`) : h('span', { class: 'pill' }, '📅 Tarih belli değil'),
            p.city || p.place ? h('span', { class: 'pill' }, `📍 ${[p.place, p.city].filter(Boolean).join(', ')}`) : null,
            p.budget ? h('span', { class: 'pill' }, `💰 ${tl(p.budget)}`) : null,
            prep.length ? h('span', { class: 'pill' }, `🧳 Hazırlık ${doneCount}/${prep.length}`) : null)),
        h('div', { class: 'card__actions' },
          iconBtn('Ayrıntılar', 'eye', () => details(p)),
          iconBtn('Düzenle', 'edit', () => editor(p)),
          iconBtn('Sil', 'trash', () => confirmRun({ title: 'Buluşma silinsin mi?', message: `"${p.title}" çöp kutusuna taşınır.`, run: () => trashItem('plans', p.id), done: 'Çöp kutusuna taşındı' })))),
      h('p', { class: 'card__meta' }, `${userName(p.createdBy)} planladı · ${relativeTime(p.createdAt)}`));
  }

  function details(p) {
    const sec = (title, items) => (items?.length ? h('div', {}, h('h4', { class: 'section-title' }, title), h('ul', { class: 'bullets' }, items.map((x) => h('li', {}, x)))) : null);
    const prepBox = h('div', { class: 'checklist__rows' }, (p.prep || []).map((it, i) => h('label', { class: `checklist__row${it.done ? ' is-done' : ''}` },
      h('input', { type: 'checkbox', checked: it.done, onchange: async (e) => {
        const prep = (p.prep || []).map((x, j) => (j === i ? { ...x, done: e.target.checked } : x));
        try { await updateItem('plans', p.id, { prep }); p.prep = prep; } catch (err) { toast(errorMessage(err), { type: 'error' }); e.target.checked = !e.target.checked; }
      } }), h('span', {}, it.t))));
    const finish = p.status !== 'done' ? h('button', { class: 'btn btn--primary btn--block', type: 'button', onclick: async () => {
      try { await updateItem('plans', p.id, { status: 'done' }); modal.close(); celebrate('Buluşma tamamlandı 💖'); askMemory(p); } catch (e) { toast(errorMessage(e), { type: 'error' }); }
    } }, '💖 Buluşma gerçekleşti') : !p.memoryId ? h('button', { class: 'btn btn--ghost btn--block', type: 'button', onclick: () => { modal.close(); askMemory(p); } }, '📖 Anı defterine aktar') : h('p', { class: 'notice notice--ok' }, '📖 Anı defterine aktarıldı');
    const modal = openModal({ title: p.title, wide: true, content: h('div', { class: 'stack' },
      h('p', {}, h('b', {}, statusLabel(p.status)), p.date ? ` · ${formatISODate(p.date)}${p.time ? ` ${p.time}` : ''} (${countdownText(p.date, today)})` : ''),
      p.city || p.place ? h('p', {}, `📍 ${[p.place, p.city].filter(Boolean).join(', ')}`) : null,
      p.mapUrl ? h('a', { class: 'btn btn--ghost btn--sm', href: p.mapUrl, target: '_blank', rel: 'noopener noreferrer' }, '🗺️ Konumu aç') : null,
      p.budget ? h('p', {}, `💰 Tahmini bütçe: ${tl(p.budget)}`) : null,
      sec('🎯 Aktiviteler', p.activities), (p.prep || []).length ? h('div', {}, h('h4', { class: 'section-title' }, '🧳 Hazırlık listesi'), prepBox) : null,
      sec('🎁 Hediyeler', p.gifts), p.notes ? h('div', {}, h('h4', { class: 'section-title' }, '📝 Notlar'), h('p', { class: 'card__text' }, p.notes)) : null,
      finish) });
  }

  function askMemory(p) {
    editModal({
      title: 'Anı defterine aktar', submitLabel: 'Anıyı kaydet', values: { title: p.title, date: p.date || today, description: [p.place, p.city].filter(Boolean).join(', ') },
      schema: [
        { key: 'title', label: 'Başlık', type: 'text', required: true, max: 80 },
        { key: 'date', label: 'Tarih', type: 'date', required: true },
        { key: 'description', label: 'Nasıl geçti?', type: 'textarea', max: 2000, rows: 4 },
      ],
      onSave: async (data) => {
        const created = await createItem('memories', { ...data, emoji: '💑' });
        await updateItem('plans', p.id, { memoryId: created.id });
        toast('Anı defterine eklendi 📖');
      },
    });
  }

  function editor(p = null) {
    editModal({
      title: p ? 'Buluşmayı düzenle' : 'Yeni buluşma', schema: PLAN_SCHEMA, values: p || {}, submitLabel: p ? 'Kaydet' : 'Planı kaydet',
      onSave: async (data) => {
        if (p) await updateItem('plans', p.id, data);
        else await createItem('plans', { ...data, memoryId: '' });
        if (data.status === 'done' && p?.status !== 'done') celebrate('Buluşma tamamlandı 💖'); else toast(p ? 'Güncellendi' : 'Buluşma planlandı 💑');
      },
    });
  }
}
