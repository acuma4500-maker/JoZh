import test from 'node:test';
import assert from 'node:assert/strict';
import { relationDuration, nextAnniversary, nextMonthiversary, timeSuffix, seenAgo, lastSeenText } from '../../js/utils/dates.js';
import { searchMessages, highlightParts, reactionSummary } from '../../js/utils/chat-logic.js';
import { arrangeCards, moveItem } from '../../js/utils/home-logic.js';
import { summarize, presenceText, activityOf } from '../../js/utils/presence-logic.js';
import { pickForDay, LOVE_PRESETS } from '../../js/utils/romance-data.js';

const START = { year: 2026, month: 8, day: 22 };

test('ilişki sayacı takvim aylarına göre doğru (ay = 30 gün varsayılmaz)', () => {
  const d = relationDuration(new Date(2026, 11, 16, 15, 4, 5), START);
  assert.deepEqual([d.years, d.months, d.days, d.hours, d.minutes, d.seconds, d.totalDays], [0, 3, 24, 15, 4, 5, 116]);
  // 22 Şubat → 1 Mart: Şubat 28 gün çeker → 6 ay 7 gün
  const m = relationDuration(new Date(2027, 2, 1, 0, 0, 1), START);
  assert.deepEqual([m.years, m.months, m.days], [0, 6, 7]);
  const y = relationDuration(new Date(2027, 7, 22, 9), START);
  assert.deepEqual([y.years, y.months, y.days], [1, 0, 0]);
  const before = relationDuration(new Date(2026, 7, 21, 12), START);
  assert.equal(before.future, true);
  assert.equal(before.days, 0);
  assert.equal(before.hours, 12);
});

test('31 gün çeken başlangıç: ay sonu taşmaları', () => {
  const s = { year: 2026, month: 1, day: 31 };
  const d = relationDuration(new Date(2026, 2, 1, 0, 0, 0), s); // 31 Ocak → 1 Mart
  assert.deepEqual([d.months, d.days], [1, 1]);
});

test('yaklaşan yıl dönümü ve aylık dönüm', () => {
  const a = nextAnniversary(new Date(2026, 11, 16), START);
  assert.equal(a.years, 1); assert.equal(a.daysLeft, 249);
  const today = nextAnniversary(new Date(2027, 7, 22, 20), START);
  assert.equal(today.daysLeft, 0);
  const mv = nextMonthiversary(new Date(2026, 11, 16), START);
  assert.equal(mv.months, 4); assert.equal(mv.daysLeft, 6);
  const mv2 = nextMonthiversary(new Date(2026, 11, 23), START);
  assert.equal(mv2.months, 5); assert.equal(mv2.date.getMonth(), 0);
  // Başlangıç günü kendisi aylık dönüm sayılmaz
  assert.equal(nextMonthiversary(new Date(2026, 7, 22), START).months, 1);
});

test('saat ekleri ve son görülme metinleri', () => {
  assert.equal(timeSuffix(14, 30), 'da');
  assert.equal(timeSuffix(22, 15), 'te');
  assert.equal(timeSuffix(9, 40), 'ta');
  assert.equal(timeSuffix(18, 0), 'de');
  assert.equal(timeSuffix(10, 0), 'da');
  assert.equal(timeSuffix(13, 50), 'de');
  assert.equal(timeSuffix(0, 0), 'da');
  const now = new Date(2026, 11, 16, 18, 0).getTime();
  assert.equal(seenAgo(now - 20000, now), 'Az önce');
  assert.equal(seenAgo(now - 5 * 60000, now), '5 dakika önce');
  assert.equal(seenAgo(now - 65 * 60000, now), '1 saat önce');
  assert.equal(seenAgo(new Date(2026, 11, 16, 14, 30).getTime(), now), 'Bugün 14.30\'da');
  assert.equal(seenAgo(new Date(2026, 11, 15, 22, 15).getTime(), now), 'Dün 22.15\'te');
  assert.equal(lastSeenText(now - 5 * 60000, now), 'Son görülme 5 dakika önce');
});

test('sohbet arama: Türkçe büyük/küçük harf, silinen ve benden silinen hariç', () => {
  const list = [
    { id: 'a', uid: 'x', text: 'İstanbul\'a gidelim mi?', ts: 1 },
    { id: 'b', uid: 'y', text: 'istanbul çok güzel', ts: 2 },
    { id: 'c', uid: 'y', text: '', deleted: true, ts: 3 },
    { id: 'd', uid: 'x', text: 'İSTANBUL', ts: 4 },
  ];
  assert.deepEqual(searchMessages(list, 'istanbul', { d: true }).map((m) => m.id), ['b', 'a']);
  assert.deepEqual(searchMessages(list, 'i'), [], 'en az 2 harf');
  assert.deepEqual(highlightParts('Seni seviyorum', 'sev'), [{ t: 'Seni ', hit: false }, { t: 'sev', hit: true }, { t: 'iyorum', hit: false }]);
});

test('tepkiler gruplanır, benimki işaretlenir', () => {
  assert.deepEqual(reactionSummary({ u1: '❤️', u2: '❤️' }, 'u1'), [{ emoji: '❤️', count: 2, mine: true }]);
  assert.deepEqual(reactionSummary({ u1: '😂', u2: '❤️' }, 'u3').map((r) => r.emoji).sort(), ['❤️', '😂']);
  assert.deepEqual(reactionSummary(null, 'u1'), []);
});

test('ana sayfa kartları: kişisel sıra, gizleme, yeni kartlar sona', () => {
  const all = ['counter', 'love', 'message', 'memory'];
  assert.deepEqual(arrangeCards(all, {}), all);
  assert.deepEqual(arrangeCards(all, { order: ['message', 'counter', 'bilinmeyen'], hidden: ['love'] }), ['message', 'counter', 'memory']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 'c', -1), ['a', 'c', 'b']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 'a', -1), ['a', 'b', 'c']);
});

test('çevrim içi durum: çok sekme, uzakta, aktivite, gizleme, rahatsız etmeyin', () => {
  const now = 1_000_000;
  const p = { connections: { c1: { state: 'away', act: '', at: 5 }, c2: { state: 'active', act: 'game', at: 9 } }, lastSeen: 1 };
  const s = summarize(p, null, now);
  assert.equal(s.state, 'active'); assert.equal(s.act, 'game');
  assert.equal(presenceText(s), '🎮 Oyun oynuyor');
  assert.equal(presenceText(summarize({ connections: { c1: { state: 'away', at: 1 } } }, null, now)), '🟡 Uzakta');
  assert.equal(presenceText(summarize({ connections: { c1: true } }, null, now)), '🟢 Çevrim içi', 'eski kayıt biçimi');
  assert.equal(presenceText(summarize(p, { typing: true, ts: now - 1000 }, now)), '💬 Mesaj yazıyor');
  assert.equal(presenceText(summarize(p, { typing: true, ts: now - 60000 }, now)), '🎮 Oyun oynuyor', 'eski yazıyor sinyali yok sayılır');
  assert.equal(presenceText(summarize({ ...p, hide: true }, null, now)), '🟢 Çevrim içi');
  assert.equal(presenceText(summarize({ ...p, dnd: true }, null, now)), '❤️ Rahatsız etmeyin');
  assert.match(presenceText(summarize({ lastSeen: now - 120000 }, null, now), now), /^Son görülme/);
  assert.equal(activityOf('/play/abc'), 'game');
  assert.equal(activityOf('/watch'), 'youtube');
});

test('günlük içerik iki cihazda aynı gün aynı', () => {
  const d = new Date(2026, 11, 16, 9), e = new Date(2026, 11, 16, 23);
  assert.equal(pickForDay(['a', 'b', 'c'], d), pickForDay(['a', 'b', 'c'], e));
  assert.equal(LOVE_PRESETS.length, 11);
});
