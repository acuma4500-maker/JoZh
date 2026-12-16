// Tarih yardımcıları. Tüm hesaplar cihazın yerel saat dilimini kullanır;
// gün sayısı takvim günü farkıyla hesaplandığı için yaz/kış saati geçişlerinden etkilenmez.
import { START_DATE } from '../constants.js';

const DAY = 86400000;
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** Yerel takvim tarihini (y, m, d) DST'den bağımsız bir gün sayısına çevirir. */
const dayNumber = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);

/**
 * Birliktelik süresi. Gün = takvim günü farkı; saat/dakika/saniye = bugün yerel gece yarısından beri geçen süre.
 * Başlangıç gelecekteyse `future: true` ve geri sayım değerleri döner.
 */
export function togetherDuration(now = new Date(), start = START_DATE) {
  const startLocal = new Date(start.year, start.month - 1, start.day, 0, 0, 0, 0);
  if (now < startLocal) {
    let ms = startLocal - now;
    const days = Math.floor(ms / DAY); ms -= days * DAY;
    const hours = Math.floor(ms / 3600000); ms -= hours * 3600000;
    const minutes = Math.floor(ms / 60000); ms -= minutes * 60000;
    return { future: true, days, hours, minutes, seconds: Math.floor(ms / 1000) };
  }
  const days = dayNumber(now.getFullYear(), now.getMonth() + 1, now.getDate()) - dayNumber(start.year, start.month, start.day);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  let ms = now - midnight;
  const hours = Math.floor(ms / 3600000); ms -= hours * 3600000;
  const minutes = Math.floor(ms / 60000); ms -= minutes * 60000;
  return { future: false, days, hours, minutes, seconds: Math.floor(ms / 1000) };
}

export const pad2 = (n) => String(n).padStart(2, '0');

export function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

export function formatTime(ts) {
  const d = new Date(toMillis(ts));
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatLongDate(d) {
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** 'YYYY-MM-DD' → '22 Ağustos 2026' (saat dilimi kaymasından kaçınmak için yerel olarak ayrıştırılır). */
export function formatISODate(iso) {
  const p = parseISODate(iso);
  return p ? formatLongDate(p) : '';
}

export function parseISODate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 ? d : null;
}

export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/** İki ISO tarih arası gün farkı (b - a). */
export function daysBetweenISO(a, b) {
  const pa = parseISODate(a), pb = parseISODate(b);
  if (!pa || !pb) return null;
  return dayNumber(pb.getFullYear(), pb.getMonth() + 1, pb.getDate()) - dayNumber(pa.getFullYear(), pa.getMonth() + 1, pa.getDate());
}

export function dayKey(ts) {
  const d = new Date(toMillis(ts));
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function dayLabel(ts, now = new Date()) {
  const diff = daysBetweenISO(dayKey(ts), todayISO(now));
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Dün';
  const d = new Date(toMillis(ts));
  if (diff > 1 && diff < 7) return d.toLocaleDateString('tr-TR', { weekday: 'long' });
  return formatLongDate(d);
}

export function relativeTime(ts, now = Date.now()) {
  const ms = toMillis(ts);
  if (!ms) return '';
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 45) return 'az önce';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} dk önce`;
  const hr = Math.round(m / 60);
  if (hr < 24) return `${hr} saat önce`;
  const d = Math.round(hr / 24);
  if (d < 7) return `${d} gün önce`;
  return formatLongDate(new Date(ms));
}

/** "14.30" gibi saatten sonra gelen bulunma eki: 14.30'da, 22.15'te, 09.40'ta, 18.00'de. */
export function timeSuffix(hour, minute) {
  const UNIT = ['da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da']; // sıfır, bir, iki, üç, dört, beş, altı, yedi, sekiz, dokuz
  const TENS = { 1: 'da', 2: 'de', 3: 'da', 4: 'ta', 5: 'de' };              // on, yirmi, otuz, kırk, elli
  const n = minute || hour;
  if (n % 10) return UNIT[n % 10];
  if (n === 0) return 'da';
  return TENS[Math.floor(n / 10)];
}
const clock = (d) => `${pad2(d.getHours())}.${pad2(d.getMinutes())}'${timeSuffix(d.getHours(), d.getMinutes())}`;

/** Son görülme: "Az önce", "5 dakika önce", "1 saat önce", "Bugün 14.30'da", "Dün 22.15'te", "3 Aralık 09.40'ta". */
export function seenAgo(ts, now = Date.now()) {
  const ms = toMillis(ts);
  if (!ms) return '';
  const diff = Math.max(0, now - ms);
  if (diff < 60000) return 'Az önce';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} dakika önce`;
  if (diff < 3 * 3600000) return `${Math.floor(diff / 3600000)} saat önce`;
  const d = new Date(ms);
  const label = dayLabel(ms, new Date(now));
  if (label === 'Bugün' || label === 'Dün') return `${label} ${clock(d)}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${clock(d)}`;
}

export function lastSeenText(ts, now = Date.now()) {
  const t = seenAgo(ts, now);
  if (!t) return 'Henüz görülmedi';
  return `Son görülme ${t.charAt(0).toLocaleLowerCase('tr-TR')}${t.slice(1)}`;
}

/**
 * Takvime göre doğru birliktelik süresi: yıl, ay (gerçek ay uzunlukları), gün, saat, dakika, saniye.
 * Başlangıç saati bilinmediği için başlangıç gününün 00:00'ı (cihazın yerel saati) kabul edilir.
 */
export function relationDuration(now = new Date(), start = START_DATE) {
  const s = new Date(start.year, start.month - 1, start.day, 0, 0, 0, 0);
  if (now < s) {
    let ms = s - now;
    const days = Math.floor(ms / DAY); ms -= days * DAY;
    return { future: true, years: 0, months: 0, days, hours: Math.floor(ms / 3600000), minutes: Math.floor((ms % 3600000) / 60000), seconds: Math.floor((ms % 60000) / 1000), totalDays: 0 };
  }
  // Tamamlanan takvim ayları; ay günü yoksa (31 → Şubat) ayın son günü esas alınır
  let total = (now.getFullYear() - start.year) * 12 + (now.getMonth() + 1 - start.month);
  const anchorOf = (k) => {
    const y = start.year + Math.floor((start.month - 1 + k) / 12), m = (start.month - 1 + k) % 12;
    return dayNumber(y, m + 1, Math.min(start.day, new Date(y, m + 1, 0).getDate()));
  };
  const todayN = dayNumber(now.getFullYear(), now.getMonth() + 1, now.getDate());
  if (anchorOf(total) > todayN) total -= 1;
  const years = Math.floor(total / 12), months = total % 12;
  const days = todayN - anchorOf(total);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const ms = now - midnight;
  return {
    future: false, years, months, days,
    hours: Math.floor(ms / 3600000), minutes: Math.floor((ms % 3600000) / 60000), seconds: Math.floor((ms % 60000) / 1000),
    totalDays: dayNumber(now.getFullYear(), now.getMonth() + 1, now.getDate()) - dayNumber(start.year, start.month, start.day),
  };
}

/** Sıradaki yıl dönümü (yıl dönümü günü bugünse bugünü verir). */
export function nextAnniversary(now = new Date(), start = START_DATE) {
  const today = dayNumber(now.getFullYear(), now.getMonth() + 1, now.getDate());
  let y = Math.max(now.getFullYear(), start.year + 1);
  // 29 Şubat başlangıçlarında artık olmayan yıllarda 28 Şubat kullanılır
  const dateOf = (yy) => { const last = new Date(yy, start.month, 0).getDate(); return new Date(yy, start.month - 1, Math.min(start.day, last)); };
  let d = dateOf(y);
  if (dayNumber(d.getFullYear(), d.getMonth() + 1, d.getDate()) < today) d = dateOf(++y);
  return { date: d, years: y - start.year, daysLeft: dayNumber(d.getFullYear(), d.getMonth() + 1, d.getDate()) - today };
}

/** Sıradaki aylık dönüm (ör. her ayın 22'si). */
export function nextMonthiversary(now = new Date(), start = START_DATE) {
  const today = dayNumber(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const startN = dayNumber(start.year, start.month, start.day);
  let y = now.getFullYear(), m = now.getMonth();
  const dateOf = () => new Date(y, m, Math.min(start.day, new Date(y, m + 1, 0).getDate()));
  let d = dateOf();
  const n = () => dayNumber(d.getFullYear(), d.getMonth() + 1, d.getDate());
  while (n() < today || n() <= startN) { m += 1; if (m > 11) { m = 0; y += 1; } d = dateOf(); }
  const months = (d.getFullYear() - start.year) * 12 + (d.getMonth() + 1 - start.month);
  return { date: d, months, daysLeft: n() - today };
}

/** Son tarih için kısa açıklama: "Bugün", "3 gün kaldı", "2 gün geçti". */
export function dueLabel(iso, now = new Date()) {
  if (!iso) return '';
  const diff = daysBetweenISO(todayISO(now), iso);
  if (diff === null) return '';
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Yarın';
  if (diff > 1) return `${diff} gün kaldı`;
  return `${-diff} gün gecikti`;
}

/** Yılın kaçıncı günü — "günün sorusu" için deterministik indeks. */
export function dayOfYearIndex(now = new Date()) {
  return dayNumber(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
