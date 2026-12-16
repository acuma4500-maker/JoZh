// Günlük ruh hali (Firestore: couples/main/moods/{uid}_{tarih}).
// Not: ruh hali verilerinden puan, teşhis ya da "ilişki kalitesi" çıkarımı YAPILMAZ.
import { userName, userEmoji } from '../constants.js';
import { getState } from '../state.js';
import { h, fill, add } from '../utils/helpers.js';
import { errorState, errorMessage, toast, skeletonList, counted, field } from '../utils/ui.js';
import { todayISO, formatISODate } from '../utils/dates.js';
import { docRef, setDoc, serverTimestamp, col, listen, query, orderBy, limit } from '../services/firestore.js';
import { notify } from '../services/notifications.js';
import { pageHead, tabBar } from '../utils/page-kit.js';
import { MONTHS, WEEKDAYS, monthGrid, parts } from '../utils/calendar-logic.js';
import { cleanText } from '../utils/validation.js';

export const MOODS = [
  ['ecstatic', '😍', 'Çok mutluyum'], ['happy', '😊', 'Mutluyum'], ['calm', '😌', 'Huzurluyum'], ['romantic', '🥰', 'Romantik hissediyorum'],
  ['missing', '🥺', 'Özledim'], ['normal', '😐', 'Normalim'], ['tired', '😴', 'Yorgunum'], ['sad', '😔', 'Üzgünüm'],
  ['angry', '😤', 'Sinirliyim'], ['worried', '😟', 'Endişeliyim'],
];
export const MOOD_QUESTIONS = ['Bugün nasılsın?', 'Günün nasıl geçti?', 'Bugün seni ne mutlu etti?', 'Bugün benden ne bekliyorsun?', 'Sana nasıl destek olabilirim?', 'Bugünün en güzel anı neydi?'];
export const moodOf = (id) => MOODS.find((m) => m[0] === id);
export const moodDocId = (uid, date) => `${uid}_${date}`;

export default async function mood(page, { scope }) {
  const { uid, partnerUid } = getState();
  const today = todayISO();
  let items = [];
  let [y, m] = parts(today);
  let view = 'today';
  const body = h('div', { class: 'stack' }, skeletonList(2));
  const tabs = tabBar([['today', '💭 Bugün'], ['history', '🗓️ Geçmiş']], view, (v) => { view = v; draw(); });
  add(page, pageHead('Ruh Halimiz', 'Bugün nasıl hissediyoruz? Yargı yok, puan yok; sadece paylaşmak.'), tabs.el, body);
  scope.add(listen(query(col('moods'), orderBy('date', 'desc'), limit(400)), (list) => { items = list; draw(); }, (e) => fill(body, errorState(errorMessage(e)))));

  const find = (u, d) => items.find((x) => x.uid === u && x.date === d);
  let picked = null;

  function draw() { if (view === 'today') drawToday(); else drawHistory(); }

  function partnerCard() {
    const p = find(partnerUid, today);
    const mo = p && moodOf(p.mood);
    return h('section', { class: 'card mood-card' },
      h('h3', { class: 'section-title' }, `${userEmoji(partnerUid)} ${userName(partnerUid)} bugün`),
      mo ? h('div', { class: 'mood-big' }, h('span', { class: 'mood-big__emoji', 'aria-hidden': 'true' }, mo[1]), h('strong', {}, mo[2])) : h('p', { class: 'muted' }, 'Henüz paylaşmadı.'),
      p?.note ? h('p', { class: 'card__text' }, p.note) : null,
      p?.answers ? h('dl', { class: 'qa-list' }, Object.entries(p.answers).filter(([, v]) => v).map(([k, v]) => [h('dt', {}, MOOD_QUESTIONS[+k] || ''), h('dd', {}, v)])) : null);
  }

  function drawToday() {
    const mine = find(uid, today);
    picked = picked || mine?.mood || null;
    const grid = h('div', { class: 'mood-grid', role: 'radiogroup', 'aria-label': 'Ruh halin' }, MOODS.map(([id, e, label]) => h('button', {
      class: `mood-opt${picked === id ? ' is-on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(picked === id), 'aria-label': label,
      onclick: () => { picked = id; drawToday(); } }, h('span', { 'aria-hidden': 'true' }, e), h('small', {}, label))));
    const note = h('textarea', { class: 'input', rows: '2', placeholder: 'Kısa bir not (isteğe bağlı)', value: mine?.note || '' });
    const qInputs = MOOD_QUESTIONS.map((q, i) => h('input', { class: 'input', maxLength: 280, placeholder: 'Boş bırakabilirsin', value: mine?.answers?.[i] || '', 'aria-label': q }));
    const tell = h('input', { type: 'checkbox', checked: !mine });
    const save = h('button', { class: 'btn btn--primary btn--block', type: 'button', onclick: async () => {
      if (!picked) { toast('Önce bir ruh hali seç 🙂'); return; }
      const answers = {};
      qInputs.forEach((inp, i) => { const v = cleanText(inp.value, 280, { multiline: false }); if (v) answers[String(i)] = v; });
      save.disabled = true;
      try {
        await setDoc(docRef('moods', moodDocId(uid, today)), { uid, date: today, mood: picked, note: cleanText(note.value, 280), answers, updatedAt: serverTimestamp() });
        if (tell.checked) { const mo = moodOf(picked); notify('mood', { title: `${userName(uid)}: ${mo[1]} ${mo[2]}`, body: cleanText(note.value, 120), link: '#/mood', key: `${uid}_${today}` }); }
        toast('Ruh halin paylaşıldı 💭');
      } catch (e) { toast(errorMessage(e), { type: 'error' }); } finally { save.disabled = false; }
    } }, mine ? 'Güncelle' : 'Paylaş');
    fill(body,
      h('section', { class: 'card stack' }, h('h3', { class: 'section-title' }, 'Bugün nasıl hissediyorsun?'), grid,
        field('Not', counted(note, 280)),
        h('details', { class: 'mood-q' }, h('summary', {}, 'Günlük sorular (isteğe bağlı)'), h('div', { class: 'stack' }, qInputs.map((inp, i) => field(MOOD_QUESTIONS[i], inp)))),
        h('label', { class: 'check-row' }, tell, h('span', {}, `${userName(partnerUid)}'ya bildirim gönder`)), save),
      partnerCard());
  }

  function drawHistory() {
    const grid = monthGrid(y, m);
    fill(body, h('div', { class: 'card cal' },
      h('div', { class: 'row row--between cal__head' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Önceki ay', onclick: () => { m -= 1; if (m < 1) { m = 12; y -= 1; } draw(); } }, '‹'),
        h('strong', { class: 'cal__title' }, `${MONTHS[m - 1]} ${y}`),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Sonraki ay', onclick: () => { m += 1; if (m > 12) { m = 1; y += 1; } draw(); } }, '›')),
      h('p', { class: 'muted small' }, `Üstte ${userName(uid)}, altta ${userName(partnerUid)}`),
      h('div', { class: 'cal__grid' }, WEEKDAYS.map((w) => h('span', { class: 'cal__wd' }, w)),
        grid.map((c) => {
          const a = find(uid, c.date), b = find(partnerUid, c.date);
          return h('div', { class: `cal__day mood-day${c.inMonth ? '' : ' is-out'}${c.date === today ? ' is-today' : ''}`, title: formatISODate(c.date),
            'aria-label': `${formatISODate(c.date)}: ${userName(uid)} ${a ? moodOf(a.mood)?.[2] : 'paylaşmadı'}, ${userName(partnerUid)} ${b ? moodOf(b.mood)?.[2] : 'paylaşmadı'}` },
          h('span', { class: 'mood-day__n' }, String(parts(c.date)[2])), h('span', {}, a ? moodOf(a.mood)?.[1] : '·'), h('span', {}, b ? moodOf(b.mood)?.[1] : '·'));
        }))),
    h('div', { class: 'card-list' }, items.filter((x) => x.note).slice(0, 30).map((x) => h('article', { class: 'card' },
      h('p', { class: 'card__meta' }, `${userEmoji(x.uid)} ${userName(x.uid)} · ${formatISODate(x.date)} · ${moodOf(x.mood)?.[1] || ''} ${moodOf(x.mood)?.[2] || ''}`),
      h('p', { class: 'card__text' }, x.note)))));
  }
}
