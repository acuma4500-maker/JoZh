// Takvim hesapları (saf fonksiyonlar; birim testleri tests/unit/stage4.test.mjs).
import { START_DATE } from '../constants.js';

export const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const p2 = (n) => String(n).padStart(2, '0');
export const iso = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`; // m: 1-12
export const parts = (s) => s.split('-').map(Number);
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const toDay = (s) => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) / 86400000; };
const fromDay = (n) => { const d = new Date(n * 86400000); return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); };
export const addDays = (s, n) => fromDay(toDay(s) + n);
export const diffDays = (a, b) => toDay(b) - toDay(a);
/** Pazartesi=0 … Pazar=6 */
export const weekdayIdx = (s) => (new Date(toDay(s) * 86400000).getUTCDay() + 6) % 7;

/** Ay görünümü: Pazartesi başlayan 6 haftalık (42 gün) ızgara. m: 1-12 */
export function monthGrid(y, m) {
  const first = iso(y, m, 1);
  const start = addDays(first, -weekdayIdx(first));
  return Array.from({ length: 42 }, (_, i) => { const d = addDays(start, i); return { date: d, inMonth: parts(d)[1] === m }; });
}
export const weekOf = (s) => { const start = addDays(s, -weekdayIdx(s)); return Array.from({ length: 7 }, (_, i) => addDays(start, i)); };

/**
 * Tekrarlanan etkinliğin [from, to] aralığındaki tarihleri.
 * repeat: none | weekly | monthly | yearly. Ay sonu (31) olmayan aylarda ayın son gününe kayar; 29 Şubat → 28 Şubat.
 */
export function occurrences(ev, from, to) {
  const out = [];
  if (!ev?.date || ev.date > to) return out;
  const rep = ev.repeat || 'none';
  if (rep === 'none') { if (ev.date >= from) out.push(ev.date); return out; }
  if (rep === 'weekly') {
    let d = ev.date;
    if (d < from) d = addDays(d, Math.ceil(diffDays(d, from) / 7) * 7);
    for (; d <= to && out.length < 400; d = addDays(d, 7)) out.push(d);
    return out;
  }
  const [y0, m0, d0] = parts(ev.date);
  const [fy, fm] = parts(from);
  const step = rep === 'yearly' ? 12 : 1;
  let k = Math.max(0, Math.floor(((fy - y0) * 12 + (fm - m0)) / step) - 1);
  for (; out.length < 400; k++) {
    const tot = (m0 - 1) + k * step;
    const y = y0 + Math.floor(tot / 12), m = (tot % 12) + 1;
    const d = iso(y, m, Math.min(d0, daysInMonth(y, m)));
    if (d > to) break;
    if (d >= from) out.push(d);
  }
  return out;
}

/** Bir sonraki gerçekleşme (bugün dahil) ya da null. */
export function nextOccurrence(ev, today) {
  return occurrences(ev, today, addDays(today, 800))[0] || null;
}

/** "Bugün", "Yarın", "3 gün sonra", "2 gün önce" */
export function countdownText(date, today) {
  const n = diffDays(today, date);
  if (n === 0) return 'Bugün';
  if (n === 1) return 'Yarın';
  if (n === -1) return 'Dün';
  return n > 0 ? `${n} gün sonra` : `${-n} gün önce`;
}

/** İlişki yıl dönümleri (başlangıç tarihi bilinen tek tarihtir; başka tarih uydurulmaz). */
export function anniversaryEvents(from, to) {
  const start = iso(START_DATE.year, START_DATE.month, START_DATE.day);
  return occurrences({ date: start, repeat: 'yearly' }, from, to).filter((d) => d > start)
    .map((d) => ({ id: `anniv-${d}`, date: d, title: `${parts(d)[0] - START_DATE.year}. yıl dönümümüz 💍`, category: 'anniversary', color: 'rose', builtin: true }));
}

export const EVENT_CATEGORIES = [
  ['date', '💑 Buluşma'], ['birthday', '🎂 Doğum günü'], ['anniversary', '💍 Yıl dönümü'], ['travel', '✈️ Seyahat'],
  ['special', '🌟 Özel gün'], ['plan', '📌 Ortak plan'], ['movie', '🍿 Film gecesi'], ['reminder', '⏰ Hatırlatma'], ['other', '✨ Diğer'],
];
export const EVENT_COLORS = [['rose', 'Gül'], ['peach', 'Şeftali'], ['sun', 'Güneş'], ['mint', 'Nane'], ['sky', 'Gök'], ['lilac', 'Leylak'], ['plum', 'Erik'], ['gray', 'Gri']];
export const REPEATS = [['none', 'Tekrarlanmaz'], ['weekly', 'Her hafta'], ['monthly', 'Her ay'], ['yearly', 'Her yıl']];
export const REMINDERS = [[-1, 'Hatırlatma yok'], [0, 'Etkinlik anında'], [15, '15 dakika önce'], [60, '1 saat önce'], [1440, '1 gün önce']];
export const catLabel = (id) => (EVENT_CATEGORIES.find((c) => c[0] === id) || EVENT_CATEGORIES.at(-1))[1];

/**
 * Hatırlatma zamanı gelmiş etkinlikler: [now - pencere, now] arasında hatırlatma anı olanlar.
 * Saat girilmemiş etkinliklerde etkinlik saati 09.00 kabul edilir.
 */
export function dueReminders(events, nowMs, windowMs = 10 * 60000) {
  const out = [];
  const d = new Date(nowMs);
  const today = iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
  for (const ev of events) {
    if (ev.remind === undefined || ev.remind < 0 || ev.done) continue;
    for (const day of occurrences(ev, addDays(today, -1), addDays(today, 2))) {
      const [y, m, dd] = parts(day);
      const [hh, mm] = (ev.time || '09:00').split(':').map(Number);
      const at = new Date(y, m - 1, dd, hh, mm).getTime() - ev.remind * 60000;
      if (at <= nowMs && at > nowMs - windowMs) out.push({ ev, day, at });
    }
  }
  return out;
}
