// Birbirimizi tanıyalım (Firestore: couples/main/about/{uid}). Herkes yalnızca KENDİ kartını düzenler.
// Bilinmeyen alanlar boş kalır; hiçbir bilgi otomatik doldurulmaz.
import { userName, userEmoji } from '../constants.js';
import { getState } from '../state.js';
import { h, fill, add } from '../utils/helpers.js';
import { errorState, errorMessage, toast, skeletonList, openModal, field } from '../utils/ui.js';
import { docRef, setDoc, serverTimestamp, col, listen } from '../services/firestore.js';
import { pageHead, tabBar } from '../utils/page-kit.js';
import { cleanText } from '../utils/validation.js';

export const ABOUT_FIELDS = [
  ['color', 'En sevdiği renk'], ['food', 'En sevdiği yemek'], ['fruit', 'En sevdiği meyve'], ['dessert', 'En sevdiği tatlı'],
  ['icecream', 'En sevdiği dondurma'], ['drink', 'En sevdiği içecek'], ['flower', 'En sevdiği çiçek'], ['perfume', 'En sevdiği parfüm'],
  ['song', 'En sevdiği şarkı'], ['artist', 'En sevdiği sanatçı'], ['film', 'En sevdiği film'], ['series', 'En sevdiği dizi'],
  ['season', 'En sevdiği mevsim'], ['city', 'En sevdiği şehir'], ['countries', 'Gitmek istediği ülkeler'], ['hobbies', 'Hobileri'],
  ['dreams', 'Hayalleri'], ['fears', 'Korkuları'], ['dislikes', 'Sevmediği şeyler'], ['joys', 'Mutlu olduğu şeyler'],
  ['gifts', 'Hediye tercihleri'], ['style', 'Giyim tercihleri'], ['shoe', 'Ayakkabı numarası'], ['size', 'Kıyafet bedeni'],
  ['dates', 'Önemli tarihleri'], ['callme', 'Kendisine nasıl hitap edilmesini sever?'], ['whenSad', 'Üzgün olduğunda nasıl davranılmasını ister?'],
  ['romantic', 'En sevdiği romantik aktivite'], ['together', 'Birlikte yapmak istedikleri'],
];
export const ABOUT_MAX = 300;

export default async function about(page, { scope }) {
  const { uid, partnerUid } = getState();
  let docs = {};
  let who = partnerUid;
  const body = h('div', { class: 'stack' }, skeletonList(2));
  const tabs = tabBar([[partnerUid, `${userEmoji(partnerUid)} ${userName(partnerUid)}`], [uid, `${userEmoji(uid)} Ben`]], who, (v) => { who = v; draw(); });
  add(page, pageHead('Birbirimizi Tanıyalım', 'Küçük ayrıntılar, büyük sevgi.'), tabs.el, body);
  scope.add(listen(col('about'), (list) => { docs = Object.fromEntries(list.map((d) => [d.id, d])); draw(); }, (e) => fill(body, errorState(errorMessage(e)))));

  function draw() {
    const d = docs[who] || {};
    const f = d.fields || {};
    const rows = ABOUT_FIELDS.filter(([k]) => f[k]).map(([k, label]) => h('div', { class: 'about-row' }, h('dt', {}, label), h('dd', {}, f[k])));
    const custom = (d.custom || []).filter((c) => c.label && c.value).map((c) => h('div', { class: 'about-row' }, h('dt', {}, c.label), h('dd', {}, c.value)));
    const filled = rows.length + custom.length;
    fill(body,
      who === uid ? h('button', { class: 'btn btn--primary', type: 'button', onclick: () => edit(d) }, '✏️ Kartımı düzenle') : null,
      h('section', { class: 'card' },
        h('h3', { class: 'section-title' }, `${userEmoji(who)} ${who === uid ? 'Benim kartım' : `${userName(who)}'nın kartı`} · ${filled} bilgi`),
        filled ? h('dl', { class: 'about-list' }, rows, custom) : h('p', { class: 'muted' }, who === uid ? 'Henüz bir şey yazmadın. Kartını doldur, sevgilin seni daha iyi tanısın 💕' : `${userName(who)} henüz kartını doldurmadı.`)),
      who !== uid && ABOUT_FIELDS.some(([k]) => !f[k]) ? h('details', { class: 'card' }, h('summary', {}, 'Boş kalan alanlar'), h('p', { class: 'muted small' }, ABOUT_FIELDS.filter(([k]) => !f[k]).map(([, l]) => l).join(' · '))) : null);
  }

  function edit(d) {
    const f = d.fields || {};
    const inputs = ABOUT_FIELDS.map(([k, label]) => [k, h('input', { class: 'input', maxLength: ABOUT_MAX, value: f[k] || '', 'aria-label': label, placeholder: 'Boş bırakabilirsin' })]);
    let custom = (d.custom || []).map((c) => ({ ...c }));
    const customBox = h('div', { class: 'stack' });
    const drawCustom = () => fill(customBox, ...custom.map((c, i) => h('div', { class: 'row' },
      h('input', { class: 'input', maxLength: 60, value: c.label, placeholder: 'Alan adı', 'aria-label': 'Özel alan adı', oninput: (e) => { c.label = e.target.value; } }),
      h('input', { class: 'input', maxLength: ABOUT_MAX, value: c.value, placeholder: 'Bilgi', 'aria-label': 'Özel alan bilgisi', oninput: (e) => { c.value = e.target.value; } }),
      h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Alanı sil', onclick: () => { custom.splice(i, 1); drawCustom(); } }, '✕'))),
    custom.length < 30 ? h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { custom.push({ label: '', value: '' }); drawCustom(); } }, '+ Özel alan ekle') : null);
    drawCustom();
    const save = h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, 'Kaydet');
    const form = h('form', { class: 'form', novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      const fields = {};
      for (const [k, inp] of inputs) { const v = cleanText(inp.value, ABOUT_MAX, { multiline: false }); if (v) fields[k] = v; }
      const cl = custom.map((c) => ({ label: cleanText(c.label, 60, { multiline: false }), value: cleanText(c.value, ABOUT_MAX, { multiline: false }) })).filter((c) => c.label && c.value).slice(0, 30);
      save.disabled = true;
      try { await setDoc(docRef('about', uid), { fields, custom: cl, updatedAt: serverTimestamp() }); toast('Kartın kaydedildi 💕'); modal.close(); }
      catch (err) { toast(errorMessage(err), { type: 'error' }); } finally { save.disabled = false; }
    } }, inputs.map(([k, inp]) => field(ABOUT_FIELDS.find((x) => x[0] === k)[1], inp)), h('h4', { class: 'section-title' }, 'Özel alanlar'), customBox, save);
    const modal = openModal({ title: 'Kartımı düzenle', wide: true, content: form });
  }
}
