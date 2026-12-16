// OYUN — Çift Bilgi Yarışması. Sorular YALNIZCA sizin kaydettiğiniz bilgilerden üretilir
// (Hakkımızda, Anılar, Zaman tüneli, gerçekleşen buluşmalar, ilişki başlangıç tarihi).
// Hiçbir bilgi uydurulmaz: doğru cevap her zaman kayıtlı bir veridir; yanlış seçenekler de
// başka kayıtlarınızdan seçilir (yalnızca tarih sorularında gün/ay kaydırılmış tarihler kullanılır).
// Kayıt yetersizse oyun başlamaz ve neyi doldurmanız gerektiğini söyler.
import { shuffle } from '../utils/helpers.js';
import { userName, START_DATE } from '../constants.js';
import { formatISODate } from '../utils/dates.js';
import { sealedGame } from './sealed.js';

export const ROUNDS = 8;
export const TIMER = 20;
export const MIN_QUESTIONS = 4;
export const QUIZ_CATS = { about: '🙋 Hakkımızda', memories: '📖 Anılarımız', dates: '📅 Tarihlerimiz', places: '📍 Yerlerimiz' };

const uniq = (arr) => [...new Set(arr.map((x) => String(x).trim()).filter(Boolean))];
const pad = (n) => String(n).padStart(2, '0');
const startISO = () => `${START_DATE.year}-${pad(START_DATE.month)}-${pad(START_DATE.day)}`;

/** Tarih yanlış seçenekleri: önce gerçek diğer tarihler, yetmezse ±gün/ay kaydırmaları. */
export function dateDistractors(correct, others, rand = undefined) {
  const pool = uniq(others).filter((d) => d !== correct);
  const out = shuffle(pool, rand).slice(0, 3);
  const [y, m, d] = correct.split('-').map(Number);
  const shifts = [[0, 1, 0], [0, -1, 0], [0, 0, 3], [0, 0, -3], [1, 0, 0], [-1, 0, 0], [0, 2, 0], [0, 0, 7]];
  for (const [dy, dm, dd] of shifts) {
    if (out.length >= 3) break;
    const t = new Date(y + dy, m - 1 + dm, d + dd);
    const iso = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
    if (iso !== correct && !out.includes(iso)) out.push(iso);
  }
  return out;
}

function mc(cat, q, correct, wrong, rand, show = (x) => x) {
  const opts = shuffle(uniq([correct, ...wrong]).slice(0, 4), rand);
  if (opts.length < 4 || !opts.includes(String(correct).trim())) return null;
  return { cat, q, o: opts.map(show), c: opts.indexOf(String(correct).trim()) };
}

/**
 * Saf soru üretici. data: { about: {uid: {fields:{…}}}, fieldLabels: [[key,label]], memories, timeline, plans }
 * Döner: [{ cat, q, o: [4 seçenek], c: doğru indeks }]
 */
export function buildQuiz(data, players, rand = undefined, n = ROUNDS) {
  const qs = [];
  const labels = Object.fromEntries(data.fieldLabels || []);
  // Hakkımızda: X'in <alan> cevabı. Yanlışlar: aynı alanın diğer kişideki cevabı + aynı kişinin diğer cevapları.
  for (const u of players) {
    const f = data.about?.[u]?.fields || {};
    for (const [k, v] of Object.entries(f)) {
      if (!v || !labels[k]) continue;
      const otherSame = players.filter((p) => p !== u).map((p) => data.about?.[p]?.fields?.[k]).filter(Boolean);
      const sameOther = Object.entries(f).filter(([kk, vv]) => kk !== k && vv).map(([, vv]) => vv);
      const q = mc('about', `${userName(u)} — ${labels[k]}`, v, shuffle(uniq([...otherSame, ...sameOther]).filter((x) => x !== String(v).trim()), rand).slice(0, 3), rand);
      if (q) qs.push(q);
    }
  }
  const mems = (data.memories || []).filter((m) => m.title && /^\d{4}-\d{2}-\d{2}$/.test(m.date || ''));
  const allDates = [...mems.map((m) => m.date), ...(data.timeline || []).map((t) => t.date).filter(Boolean)];
  for (const m of mems) {
    qs.push(mc('dates', `“${m.title}” anısı hangi tarihte?`, m.date, dateDistractors(m.date, allDates, rand), rand, formatISODate));
    if (m.place) {
      const places = uniq([...mems.map((x) => x.place), ...(data.plans || []).map((p) => p.place || p.city)]).filter((p) => p && p !== m.place);
      qs.push(mc('places', `“${m.title}” anısı nerede geçti?`, m.place, shuffle(places, rand).slice(0, 3), rand));
    }
  }
  // Anı başlığı → tarih tersinden: "Şu tarihte ne oldu?"
  if (mems.length >= 4) {
    for (const m of shuffle(mems, rand).slice(0, 3)) {
      const others = shuffle(mems.filter((x) => x.title !== m.title && x.date !== m.date), rand).slice(0, 3).map((x) => x.title);
      qs.push(mc('memories', `${formatISODate(m.date)} tarihinde hangi anımız yaşandı?`, m.title, others, rand));
    }
  }
  for (const t of (data.timeline || []).filter((x) => x.title && /^\d{4}-\d{2}-\d{2}$/.test(x.date || ''))) {
    qs.push(mc('dates', `Zaman tünelimiz: “${t.title}” ne zamandı?`, t.date, dateDistractors(t.date, allDates, rand), rand, formatISODate));
  }
  for (const p of (data.plans || []).filter((x) => x.status === 'done' && x.title && x.city)) {
    const cities = uniq((data.plans || []).map((x) => x.city)).filter((c) => c !== p.city);
    qs.push(mc('places', `“${p.title}” buluşması hangi şehirdeydi?`, p.city, shuffle([...cities, ...mems.map((x) => x.place).filter(Boolean)], rand).slice(0, 3), rand));
  }
  const s = startISO();
  qs.push(mc('dates', 'Sevgili olduğumuz gün hangisi?', s, dateDistractors(s, [], rand), rand, formatISODate));
  const valid = qs.filter(Boolean);
  // Kategorileri karıştırarak seç
  return shuffle(valid, rand).slice(0, n);
}

async function loadData(players) {
  const { getDocs, getDoc, col, docRef } = await import('../services/firestore.js');
  const { ABOUT_FIELDS } = await import('../pages/about.js');
  const notTrashed = (snap) => snap.docs.map((d) => d.data()).filter((x) => !x.trashedAt);
  const [mem, tl, pl, ...ab] = await Promise.all([
    getDocs(col('memories')).then(notTrashed).catch(() => []),
    getDocs(col('timeline')).then(notTrashed).catch(() => []),
    getDocs(col('plans')).then(notTrashed).catch(() => []),
    ...players.map((u) => getDoc(docRef('about', u)).then((d) => (d.exists() ? d.data() : null)).catch(() => null)),
  ]);
  return { memories: mem, timeline: tl, plans: pl, about: Object.fromEntries(players.map((u, i) => [u, ab[i]])), fieldLabels: ABOUT_FIELDS };
}

export default sealedGame({
  rounds: ROUNDS, timer: TIMER,
  emptyText: 'Yarışma için yeterli kayıt yok. Önce Hakkımızda ve Anılar sayfalarına birkaç bilgi ekleyin.',
  pick: async ({ players }) => {
    const qs = buildQuiz(await loadData(players), players);
    return qs.length >= MIN_QUESTIONS ? qs : [];
  },
  prompt: (it) => ({ sub: `${QUIZ_CATS[it.cat] || ''} · ${TIMER} saniye`, title: it.q }),
  options: (it) => it.o.map((t, i) => [String(i), t]),
  label: (it, v) => (v === '-' || v === undefined ? '⏰ Süre doldu' : `${it.o[+v]}${+v === it.c ? ' ✅' : ' ❌'}`),
  judge: (it, a, { api }) => {
    const ok = (u) => a[u] !== '-' && +a[u] === it.c;
    return { match: ok(api.me) && ok(api.partner), points: { [api.me]: ok(api.me) ? 1 : 0, [api.partner]: ok(api.partner) ? 1 : 0 }, note: `Doğru cevap: ${it.o[it.c]}` };
  },
});
