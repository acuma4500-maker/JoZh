// Soru-Cevap (1000 soru): günün sorusu, kategori, rastgele, geç, favoriler, geçmiş.
// Cevaplar couples/main/qaSealed/{soru}_{kişi} belgelerinde durur. Karşı tarafın cevabı,
// SEN de aynı soruyu cevaplayana kadar SUNUCU KURALIYLA okunamaz (yalnızca arayüzde gizlenmez).
import { userName, userEmoji } from '../constants.js';
import { getState } from '../state.js';
import { h, fill, add, randomInt } from '../utils/helpers.js';
import { errorState, errorMessage, toast, skeletonList, counted } from '../utils/ui.js';
import { relativeTime } from '../utils/dates.js';
import { allQuestions, questionOfDay } from '../utils/questions-data.js';
import { col, docRef, getDoc, getDocs, setDoc, query, where, limit, serverTimestamp, listen } from '../services/firestore.js';
import { notify } from '../services/notifications.js';
import { pageHead, tabBar } from '../utils/page-kit.js';
import { cleanText } from '../utils/validation.js';

export const sealedId = (qid, uid) => `${qid}_${uid}`;

export default async function questions(page, { scope }) {
  const { uid, partnerUid } = getState();
  let all = [], cats = [];
  let mine = new Map(); // qid → cevabım
  let favs = new Set();
  let tab = 'today';
  let current = null;
  let category = 'random';
  const skipped = new Set();
  const body = h('div', { class: 'stack' }, skeletonList(2));
  const tabs = tabBar([['today', '☀️ Günün sorusu'], ['browse', '🎲 Soru seç'], ['fav', '⭐ Favoriler'], ['history', '📜 Geçmiş']], tab, (v) => { tab = v; draw(); });
  add(page, pageHead('Soru-Cevap', '1000 soru. Cevapların, ikiniz de cevaplayınca açılır.'), tabs.el, body);

  try { all = await allQuestions(); } catch (e) { fill(body, errorState(errorMessage(e))); return; }
  cats = [...new Map(all.map((q) => [q.category, { id: q.category, name: q.categoryName, emoji: q.emoji }])).values()];
  const byId = new Map(all.map((q) => [q.id, q]));

  scope.add(listen(query(col('qaSealed'), where('uid', '==', uid), limit(1000)), (list) => { mine = new Map(list.map((x) => [x.qid, x])); draw(); }, (e) => fill(body, errorState(errorMessage(e)))));
  scope.add(listen(query(col('qaFav'), where('uid', '==', uid), limit(1)), (list) => { favs = new Set(list[0]?.ids || []); if (tab === 'fav') draw(); }, () => {}));

  async function partnerAnswer(qid) {
    try { const s = await getDoc(docRef('qaSealed', sealedId(qid, partnerUid))); return s.exists() ? s.data() : null; }
    catch (e) { if (e?.code === 'permission-denied') return { locked: true }; throw e; }
  }
  async function toggleFav(qid) {
    const next = new Set(favs); if (next.has(qid)) next.delete(qid); else next.add(qid);
    try { await setDoc(docRef('qaFav', uid), { uid, ids: [...next].slice(-500), updatedAt: serverTimestamp() }); favs = next; draw(); } catch (e) { toast(errorMessage(e), { type: 'error' }); }
  }

  function questionCard(q) {
    const my = mine.get(q.id);
    const answerBox = h('div', { class: 'stack' });
    const partnerBox = h('div', { class: 'qa-partner' });
    const favBtn = h('button', { class: `chip${favs.has(q.id) ? ' chip--primary' : ''}`, type: 'button', 'aria-pressed': String(favs.has(q.id)), onclick: () => toggleFav(q.id) }, favs.has(q.id) ? '⭐ Favoride' : '☆ Favorilere ekle');
    if (my) {
      add(answerBox, h('p', { class: 'qa-mine' }, h('b', {}, `${userEmoji(uid)} Senin cevabın: `), my.text));
    } else {
      const input = h('textarea', { class: 'input', rows: '3', maxLength: 1000, placeholder: 'Cevabını yaz…', 'aria-label': 'Cevabın' });
      const send = h('button', { class: 'btn btn--primary', type: 'button', onclick: async () => {
        const text = cleanText(input.value, 1000);
        if (!text) { toast('Önce cevabını yaz 🙂'); return; }
        send.disabled = true;
        try {
          await setDoc(docRef('qaSealed', sealedId(q.id, uid)), { qid: q.id, uid, text, createdAt: serverTimestamp() });
          notify('question', { title: `${userName(uid)} bir soruyu cevapladı 💬`, body: q.text.slice(0, 120), link: '#/questions', key: `${q.id}_${uid}` });
          toast('Cevabın mühürlendi 💌');
        } catch (e) { toast(errorMessage(e), { type: 'error' }); send.disabled = false; }
      } }, 'Cevapla');
      add(answerBox, counted(input, 1000), h('div', { class: 'row' }, send));
    }
    const card = h('section', { class: 'card qa-card' },
      h('p', { class: 'pill' }, `${q.emoji} ${q.categoryName} · #${q.id}`),
      h('h3', { class: 'qa-card__q' }, q.text), answerBox, partnerBox, h('div', { class: 'row' }, favBtn));
    // Karşı tarafın cevabı (kurala göre: ben cevaplamadıysam okunamaz)
    if (my) {
      fill(partnerBox, h('p', { class: 'muted small' }, 'Yükleniyor…'));
      partnerAnswer(q.id).then((p) => fill(partnerBox, p?.text ? h('p', { class: 'qa-theirs' }, h('b', {}, `${userEmoji(partnerUid)} ${userName(partnerUid)}: `), p.text)
        : h('p', { class: 'muted small' }, `${userName(partnerUid)} henüz cevaplamadı. Cevaplayınca burada görünecek.`))).catch(() => fill(partnerBox));
    } else fill(partnerBox, h('p', { class: 'muted small' }, `🔒 ${userName(partnerUid)}'nın cevabı, sen de cevaplayınca açılır.`));
    return card;
  }

  async function draw() {
    if (tab === 'today') {
      const q = await questionOfDay();
      return fill(body, h('p', { class: 'muted small' }, 'Günün sorusu ikiniz için de aynıdır.'), questionCard(q));
    }
    if (tab === 'browse') {
      const sel = h('select', { class: 'input', 'aria-label': 'Kategori', onchange: (e) => { category = e.target.value; current = null; draw(); } },
        h('option', { value: 'random', selected: category === 'random' }, '🎲 Tüm kategoriler'), cats.map((c) => h('option', { value: c.id, selected: category === c.id }, `${c.emoji} ${c.name}`)));
      if (!current) current = pickNext();
      return fill(body, h('div', { class: 'row' }, sel, h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { if (current) skipped.add(current.id); current = pickNext(); draw(); } }, '⏭️ Geç')),
        current ? questionCard(current) : h('p', { class: 'notice' }, 'Bu kategorideki tüm soruları cevapladınız 🎉'),
        h('p', { class: 'muted small' }, `Cevapladığın: ${mine.size} / ${all.length}`));
    }
    if (tab === 'fav') {
      const list = [...favs].map((id) => byId.get(id)).filter(Boolean);
      return fill(body, list.length ? list.map(questionCard) : h('p', { class: 'notice' }, 'Henüz favori soru yok. Beğendiğin soruyu ☆ ile ekle.'));
    }
    const answered = [...mine.values()].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)).slice(0, 30);
    fill(body, answered.length ? answered.map((a) => {
      const q = byId.get(a.qid);
      return q ? h('div', {}, h('p', { class: 'card__meta' }, relativeTime(a.createdAt)), questionCard(q)) : null;
    }) : h('p', { class: 'notice' }, 'Henüz cevapladığın soru yok.'));
  }

  function pickNext() {
    const pool = all.filter((q) => (category === 'random' || q.category === category) && !mine.has(q.id) && !skipped.has(q.id));
    return pool.length ? pool[randomInt(pool.length)] : null;
  }
  void getDocs;
}
