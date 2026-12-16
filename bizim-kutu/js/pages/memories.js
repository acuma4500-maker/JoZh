// Anı Defteri (Firestore: couples/main/memories) — kategori, favori, konum, yorum, tepki, arama, filtre,
// rastgele anı, "geçmiş yıllarda bugün", çöp kutusu (30 gün).
import { userName, userEmoji } from '../constants.js';
import { getState } from '../state.js';
import { h, clear, fill, add, randomInt } from '../utils/helpers.js';
import { icons } from '../utils/icons.js';
import { toast, emptyState, openModal, skeletonList, errorState, errorMessage, counted } from '../utils/ui.js';
import { formatISODate, parseISODate, todayISO, relativeTime } from '../utils/dates.js';
import { col, listen, query, orderBy, limit, createItem, updateItem, updateDoc, docRef, deleteDoc, serverTimestamp } from '../services/firestore.js';
import { addDoc, collection } from '../vendor/firebase.js';
import { db } from '../firebase-config.js';
import { notify } from '../services/notifications.js';
import { trashItem, ms } from '../services/shared.js';
import { trLower } from '../utils/chat-logic.js';
import { editModal, confirmRun, iconBtn } from '../utils/page-kit.js';
import { cleanText } from '../utils/validation.js';

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const MEMORY_CATEGORIES = [['', '— Kategori yok'], ['date', '💑 Buluşma'], ['travel', '✈️ Seyahat'], ['special', '🌟 Özel gün'], ['daily', '☕ Gündelik'], ['funny', '😂 Komik'], ['milestone', '🏁 Dönüm noktası'], ['other', '✨ Diğer']];
const REACTIONS = ['❤️', '🥹', '😂', '😍', '🔥', '🫶'];
export const MEMORY_SCHEMA = [
  { key: 'emoji', label: 'Emoji', type: 'emoji', default: '💗' },
  { key: 'title', label: 'Başlık', type: 'text', required: true, max: 80, placeholder: 'Örn. İlk kahvemiz' },
  { key: 'date', label: 'Tarih', type: 'date', required: true, half: true },
  { key: 'category', label: 'Kategori', type: 'select', options: MEMORY_CATEGORIES, half: true },
  { key: 'place', label: 'Konum', type: 'text', max: 80, placeholder: 'Örn. Moda sahili' },
  { key: 'description', label: 'Açıklama', type: 'textarea', max: 2000, rows: 5, placeholder: 'O gün neler oldu?' },
  { key: 'favorite', label: '⭐ Favorilerimize ekle', type: 'toggle' },
];

/** Arama + filtre (saf). */
export function filterMemories(items, { term = '', cat = 'all', fav = false, from = '', to = '' } = {}) {
  const t = trLower(term.trim());
  return items.filter((m) => (!fav || m.favorite) && (cat === 'all' || (m.category || '') === cat)
    && (!from || m.date >= from) && (!to || m.date <= to)
    && (!t || trLower(`${m.title} ${m.description || ''} ${m.place || ''}`).includes(t)));
}
/** Geçmiş yıllarda bugün (aynı ay-gün, önceki yıllar). */
export const onThisDay = (items, today) => items.filter((m) => m.date && m.date.slice(5) === today.slice(5) && m.date < today);

export default async function memories(page, { scope }) {
  const { uid } = getState();
  let all = [];
  const f = { term: '', cat: 'all', fav: false, from: '', to: '' };
  let order = 'desc';
  const listEl = h('div', { class: 'timeline' }, skeletonList(3));
  const specialEl = h('div', { class: 'stack' });
  const orderBtn = h('button', { class: 'chip', type: 'button', onclick: () => { order = order === 'desc' ? 'asc' : 'desc'; orderBtn.textContent = order === 'desc' ? 'En yeni önce' : 'En eski önce'; draw(); } }, 'En yeni önce');
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Anılarda ara…', 'aria-label': 'Anılarda ara', oninput: (e) => { f.term = e.target.value; draw(); } });
  const catSel = h('select', { class: 'input input--sm', 'aria-label': 'Kategori', onchange: (e) => { f.cat = e.target.value; draw(); } }, h('option', { value: 'all' }, 'Tüm kategoriler'), MEMORY_CATEGORIES.slice(1).map(([v, l]) => h('option', { value: v }, l)));
  const favBtn = h('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', onclick: () => { f.fav = !f.fav; favBtn.classList.toggle('chip--primary', f.fav); favBtn.setAttribute('aria-pressed', String(f.fav)); draw(); } }, '⭐ Favoriler');
  const fromIn = h('input', { class: 'input input--sm', type: 'date', 'aria-label': 'Başlangıç tarihi', onchange: (e) => { f.from = e.target.value; draw(); } });
  const toIn = h('input', { class: 'input input--sm', type: 'date', 'aria-label': 'Bitiş tarihi', onchange: (e) => { f.to = e.target.value; draw(); } });
  const randomBtn = h('button', { class: 'chip', type: 'button', onclick: () => { const live = all; if (!live.length) return toast('Henüz anı yok'); details(live[randomInt(live.length)]); } }, '🎲 Rastgele anı');

  add(page,
    h('div', { class: 'page-head' },
      h('div', {}, h('h2', { class: 'page-title' }, 'Anı Defteri'), h('p', { class: 'page-sub' }, 'Birlikte biriktirdiğimiz her şey.')),
      h('button', { class: 'btn btn--primary', type: 'button', onclick: () => editor() }, h('span', { svg: icons.plus }), 'Anı ekle')),
    specialEl, search,
    h('details', { class: 'filters' }, h('summary', {}, 'Filtreler'), h('div', { class: 'toolbar' }, catSel, favBtn, fromIn, toIn)),
    h('div', { class: 'toolbar' }, orderBtn, randomBtn, h('a', { class: 'chip', href: '#/timeline' }, '🕰️ Zaman çizelgesi')), listEl);

  scope.add(listen(query(col('memories'), orderBy('date', 'desc'), limit(1000)), (items) => {
    all = items.filter((m) => !m.trashedAt);
    draw();
  }, (e) => fill(listEl, errorState(errorMessage(e)))));

  function draw() {
    const today = todayISO();
    const otd = onThisDay(all, today);
    fill(specialEl, otd.length ? h('section', { class: 'card otd' }, h('h3', { class: 'section-title' }, '📅 Geçmiş yıllarda bugün'),
      otd.map((m) => h('button', { class: 'otd__item', type: 'button', onclick: () => details(m) }, `${m.emoji || '💗'} ${m.title} · ${m.date.slice(0, 4)}`))) : null);
    const t = (m) => ms(m.createdAt);
    const items = filterMemories(all, f).sort((a, b) => (a.date === b.date ? (order === 'desc' ? t(b) - t(a) : t(a) - t(b)) : (order === 'desc' ? (a.date < b.date ? 1 : -1) : (a.date < b.date ? -1 : 1))));
    clear(listEl);
    if (!items.length) {
      add(listEl, all.length ? emptyState({ emoji: '🔍', title: 'Eşleşen anı yok', text: 'Aramayı ya da filtreleri değiştir.' })
        : emptyState({ emoji: '📖', title: 'Anı defteriniz boş', text: 'İlk buluşmanız, ilk "günaydın"ınız… Hepsini buraya yazın.', action: { label: 'İlk anıyı ekle', onClick: () => editor() } }));
      return;
    }
    let lastGroup = '';
    for (const m of items.slice(0, 300)) {
      const d = parseISODate(m.date);
      const group = d ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : 'Tarihsiz';
      if (group !== lastGroup) { add(listEl, h('h3', { class: 'timeline__group' }, group)); lastGroup = group; }
      const reacts = Object.entries(m.reactions || {});
      add(listEl, h('article', { class: 'timeline__item card' },
        h('div', { class: 'timeline__dot', 'aria-hidden': 'true' }, m.emoji || '💗'),
        h('div', { class: 'timeline__content' },
          h('div', { class: 'card__row' },
            h('h4', { class: 'card__title' }, m.favorite ? '⭐ ' : '', m.title),
            h('div', { class: 'card__actions' },
              iconBtn('Ayrıntılar ve yorumlar', 'chat', () => details(m)),
              iconBtn('Düzenle', 'edit', () => editor(m)),
              iconBtn('Sil', 'trash', () => confirmRun({ title: 'Anı silinsin mi?', message: `"${m.title}" çöp kutusuna taşınır; 30 gün içinde geri alabilirsiniz.`, run: () => trashItem('memories', m.id), done: 'Çöp kutusuna taşındı' })))),
          h('p', { class: 'card__date' }, h('span', { svg: icons.calendar }), formatISODate(m.date), m.place ? ` · 📍 ${m.place}` : '', m.category ? ` · ${MEMORY_CATEGORIES.find((c) => c[0] === m.category)?.[1] || ''}` : ''),
          m.description ? h('p', { class: 'card__text' }, m.description) : null,
          reacts.length ? h('p', { class: 'react-sum' }, reacts.map(([u, e]) => h('span', { class: 'react-chip', title: userName(u) }, e))) : null,
          h('p', { class: 'card__meta' }, `${userName(m.createdBy)} ekledi · ${relativeTime(m.createdAt)}`,
            m.updatedBy && (m.updatedBy !== m.createdBy || ms(m.updatedAt) - ms(m.createdAt) > 60000) ? ` · ${userName(m.updatedBy)} düzenledi ${relativeTime(m.updatedAt)}` : ''))));
    }
  }

  function details(m) {
    const comments = h('div', { class: 'stack' }, h('p', { class: 'muted small' }, 'Yorumlar yükleniyor…'));
    const input = h('textarea', { class: 'input', rows: '2', maxLength: 500, placeholder: 'Bir yorum yaz…', 'aria-label': 'Yorum' });
    const reactRow = h('div', { class: 'react-row', role: 'group', 'aria-label': 'Tepki ver' }, REACTIONS.map((e) => h('button', {
      class: `react-row__btn${m.reactions?.[uid] === e ? ' is-mine' : ''}`, type: 'button', 'aria-label': `${e} tepkisi`, onclick: async () => {
        const next = { ...(m.reactions || {}) };
        if (next[uid] === e) delete next[uid]; else next[uid] = e;
        try { await updateDoc(docRef('memories', m.id), { reactions: next }); m.reactions = next; modal.close(); toast('Tepki kaydedildi'); } catch (err) { toast(errorMessage(err), { type: 'error' }); }
      } }, e)));
    const send = h('button', { class: 'btn btn--primary btn--sm', type: 'button', onclick: async () => {
      const text = cleanText(input.value, 500);
      if (!text) return;
      send.disabled = true;
      try {
        await addDoc(collection(db, 'couples', 'main', 'memories', m.id, 'comments'), { text, createdBy: uid, createdAt: serverTimestamp() });
        input.value = '';
        notify('comment', { title: `${userName(uid)} "${m.title}" anısına yorum yaptı`, body: text.slice(0, 120), link: '#/memories', key: `${m.id}_${Date.now()}` });
      } catch (e) { toast(errorMessage(e), { type: 'error' }); } finally { send.disabled = false; }
    } }, 'Gönder');
    const stop = listen(query(collection(db, 'couples', 'main', 'memories', m.id, 'comments'), orderBy('createdAt', 'asc'), limit(200)), (list) => {
      fill(comments, list.length ? list.map((c) => h('div', { class: 'comment' },
        h('p', { class: 'card__meta' }, `${userEmoji(c.createdBy)} ${userName(c.createdBy)} · ${relativeTime(c.createdAt)}`),
        h('p', {}, c.text),
        c.createdBy === uid ? h('button', { class: 'link-btn', type: 'button', onclick: () => confirmRun({ title: 'Yorum silinsin mi?', message: '', run: () => deleteDoc(docRef(`memories/${m.id}/comments`, c.id)) }) }, 'Sil') : null))
        : h('p', { class: 'muted small' }, 'Henüz yorum yok.'));
    }, () => fill(comments, h('p', { class: 'muted small' }, 'Yorumlar yüklenemedi.')));
    const modal = openModal({ title: `${m.emoji || '💗'} ${m.title}`, wide: true, onClose: () => stop(), content: h('div', { class: 'stack' },
      h('p', { class: 'card__date' }, formatISODate(m.date), m.place ? ` · 📍 ${m.place}` : ''),
      m.description ? h('p', { class: 'card__text' }, m.description) : null,
      reactRow,
      h('p', { class: 'muted small' }, `Oluşturulma: ${relativeTime(m.createdAt)}${m.updatedAt ? ` · Son düzenleme: ${relativeTime(m.updatedAt)}` : ''}`),
      h('h4', { class: 'section-title' }, '💬 Yorumlar'), comments, counted(input, 500), h('div', { class: 'row row--end' }, send)) });
  }

  function editor(m = null) {
    editModal({
      title: m ? 'Anıyı düzenle' : 'Yeni anı', schema: MEMORY_SCHEMA, values: m || { date: todayISO() }, submitLabel: m ? 'Kaydet' : 'Anıyı ekle',
      onSave: async (data) => {
        if (m) { await updateItem('memories', m.id, data); toast('Anı güncellendi 💗'); }
        else {
          const created = await createItem('memories', data);
          toast('Anı deftere eklendi 📖');
          notify('memory', { title: `Yeni anı: ${data.title}`, body: formatISODate(data.date), link: '#/memories', key: created.id });
        }
      },
    });
  }
}
