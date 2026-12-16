// 2.0 Aşama 4–6: ortak alan sayfalarının saf mantığı
import './_browser-stub.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { monthGrid, occurrences, nextOccurrence, countdownText, anniversaryEvents, dueReminders, weekOf } from '../../js/utils/calendar-logic.js';
import { validateRecord, isHttpsUrl } from '../../js/utils/forms.js';
import { sortTasks, nextDue, filterTasks } from '../../js/pages/tasks.js';
import { filterMemories, onThisDay } from '../../js/pages/memories.js';
import { savingTotals, monthlySummary } from '../../js/pages/savings.js';
import { mergeTimeline } from '../../js/pages/timeline.js';
import { restorePayload } from '../../js/pages/backup.js';
import { goalProgress } from '../../js/pages/goals.js';
import { isOpenable } from '../../js/pages/letters.js';
import { nextPlan } from '../../js/pages/plans.js';
import { moodOf, moodDocId } from '../../js/pages/mood.js';

const A = 'pt0Kmbc9rqdJekFyvA1wLItUnxw1', B = 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1';

test('takvim: ay ızgarası pazartesi başlar, 42 gün', () => {
  const g = monthGrid(2026, 12);
  assert.equal(g.length, 42);
  assert.equal(g[0].date, '2026-11-30'); // 1 Aralık 2026 salı
  assert.ok(g.find((c) => c.date === '2026-12-31').inMonth);
  assert.deepEqual(weekOf('2026-12-16'), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
});

test('takvim: tekrarlar (haftalık, aylık ay sonu, yıllık 29 Şubat)', () => {
  assert.deepEqual(occurrences({ date: '2026-12-01', repeat: 'weekly' }, '2026-12-10', '2026-12-31'), ['2026-12-15', '2026-12-22', '2026-12-29']);
  assert.deepEqual(occurrences({ date: '2027-01-31', repeat: 'monthly' }, '2027-01-01', '2027-04-30'), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  assert.deepEqual(occurrences({ date: '2028-02-29', repeat: 'yearly' }, '2029-01-01', '2029-12-31'), ['2029-02-28']);
  assert.deepEqual(occurrences({ date: '2026-12-01', repeat: 'none' }, '2026-12-02', '2026-12-31'), []);
  assert.equal(nextOccurrence({ date: '2026-08-22', repeat: 'yearly' }, '2026-12-16'), '2027-08-22');
});

test('takvim: geri sayım metni ve yıl dönümü yalnızca başlangıç tarihinden', () => {
  assert.equal(countdownText('2026-12-16', '2026-12-16'), 'Bugün');
  assert.equal(countdownText('2026-12-17', '2026-12-16'), 'Yarın');
  assert.equal(countdownText('2026-12-26', '2026-12-16'), '10 gün sonra');
  assert.equal(countdownText('2026-12-13', '2026-12-16'), '3 gün önce');
  const an = anniversaryEvents('2026-01-01', '2028-12-31');
  assert.deepEqual(an.map((x) => x.date), ['2027-08-22', '2028-08-22']);
  assert.match(an[0].title, /^1\. yıl/);
});

test('takvim: hatırlatma penceresi (1 gün önce, saat yoksa 09:00)', () => {
  const ev = { date: '2026-12-17', time: '', remind: 1440 };
  const at = new Date(2026, 11, 16, 9, 3).getTime();
  assert.equal(dueReminders([ev], at).length, 1);
  assert.equal(dueReminders([ev], new Date(2026, 11, 16, 9, 30).getTime()).length, 0);
  assert.equal(dueReminders([{ ...ev, remind: -1 }], at).length, 0);
  assert.equal(dueReminders([{ ...ev, done: true }], at).length, 0);
});

test('form doğrulama: zorunlu, uzunluk, https, sayı, liste, kontrol listesi', () => {
  const schema = [
    { key: 'title', type: 'text', label: 'Başlık', required: true, max: 10 },
    { key: 'url', type: 'url', label: 'Bağlantı' },
    { key: 'budget', type: 'number', label: 'Bütçe', min: 0, max: 100 },
    { key: 'items', type: 'list', label: 'Liste', maxItems: 3 },
    { key: 'prep', type: 'checklist', label: 'Hazırlık' },
    { key: 'date', type: 'date', label: 'Tarih' },
  ];
  assert.equal(validateRecord(schema, { title: '' }).ok, false);
  assert.equal(validateRecord(schema, { title: 'x'.repeat(11) }).ok, false);
  assert.equal(validateRecord(schema, { title: 'ok', url: 'http://a.com' }).ok, false);
  assert.equal(validateRecord(schema, { title: 'ok', url: 'javascript:alert(1)' }).ok, false);
  assert.equal(validateRecord(schema, { title: 'ok', budget: '200' }).ok, false);
  assert.equal(validateRecord(schema, { title: 'ok', date: '2026-13-40' }).ok, false);
  const r = validateRecord(schema, { title: ' Piknik ', url: 'https://maps.app/x', budget: '50', items: 'a\n\nb', prep: [{ t: 'Sepet', done: true }], date: '2026-12-20' });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.data.title, 'Piknik');
  assert.equal(r.data.budget, 50);
  assert.deepEqual(r.data.items, ['a', 'b']);
  assert.ok(isHttpsUrl('https://bizimkutu.technology') && !isHttpsUrl('ftp://x'));
});

test('görevler: sıralama, filtre, tekrarlayan görev tarihi', () => {
  const items = [
    { id: 1, title: 'Süt al', priority: 'low', dueDate: '2026-12-20', owner: A, category: 'shopping', status: 'waiting' },
    { id: 2, title: 'Bilet', priority: 'high', dueDate: '', owner: 'both', category: 'travel', status: 'doing' },
    { id: 3, title: 'Hediye', priority: 'high', dueDate: '2026-12-18', category: 'gift' },
  ];
  assert.deepEqual(sortTasks(items, 'due').map((x) => x.id), [3, 1, 2]);
  assert.deepEqual(sortTasks(items, 'priority').map((x) => x.id), [3, 2, 1]);
  assert.deepEqual(filterTasks(items, { owner: 'both' }).map((x) => x.id), [2, 3]);
  assert.deepEqual(filterTasks(items, { term: 'HEDİYE' }).map((x) => x.id), [3]);
  assert.equal(nextDue('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(nextDue('2026-12-31', 'daily'), '2027-01-01');
  assert.equal(nextDue('2026-12-16', 'weekly'), '2026-12-23');
  assert.equal(nextDue('2026-12-16', 'none'), '');
});

test('anılar: arama/filtre ve geçmiş yıllarda bugün', () => {
  const items = [
    { title: 'İlk kahve', description: 'Moda', place: 'Kadıköy', date: '2025-12-16', category: 'date', favorite: true },
    { title: 'Kar', date: '2026-01-02', category: 'travel' },
    { title: 'Bugün', date: '2026-12-16' },
  ];
  assert.equal(filterMemories(items, { term: 'kadıköy' }).length, 1);
  assert.equal(filterMemories(items, { fav: true }).length, 1);
  assert.equal(filterMemories(items, { cat: 'travel' }).length, 1);
  assert.equal(filterMemories(items, { from: '2026-01-01', to: '2026-06-01' }).length, 1);
  assert.deepEqual(onThisDay(items, '2026-12-16').map((x) => x.title), ['İlk kahve']);
});

test('birikim ve harcama özetleri', () => {
  const t = savingTotals([{ goalId: 'g', amount: 100, createdBy: A }, { goalId: 'g', amount: 50.5, createdBy: B }, { goalId: 'g', amount: -20, createdBy: A }]);
  assert.equal(t.g.total, 130.5);
  assert.equal(t.g.people[A], 80);
  const m = monthlySummary([{ date: '2026-12-01', amount: 100, category: 'food', paidBy: A }, { date: '2026-12-15', amount: 40, category: 'food', paidBy: B }, { date: '2026-11-30', amount: 10, category: 'other', paidBy: A }]);
  assert.equal(m['2026-12'].total, 140);
  assert.equal(m['2026-12'].byCat.food, 140);
  assert.equal(m['2026-11'].byPerson[A], 10);
});

test('zaman tüneli: başlangıç + anılar + gerçekleşen buluşma/hedef, tarih sırasıyla; uydurma yok', () => {
  const tl = mergeTimeline({
    memories: [{ id: 'm', date: '2026-09-01', title: 'Kahve' }],
    plans: [{ id: 'p', date: '2026-10-01', title: 'Sinema', status: 'done' }, { id: 'q', date: '2026-11-01', title: 'Plan', status: 'planning' }],
    goals: [{ id: 'g', done: true, doneAt: new Date(2026, 11, 1).getTime(), title: 'Hedef' }],
  });
  assert.deepEqual(tl.map((x) => x.title), ['Sevgili olduk 💞', 'Kahve', 'Sinema', 'Hedef']);
});

test('yedekten geri yükleme: yalnızca izinli alanlar, geçersiz kimlik reddedilir', () => {
  const r = restorePayload('memories', { id: 'abc_1', title: 'Anı', date: '2026-09-01', description: 'x', emoji: '☕', createdBy: 'kotu', isAdmin: true }, A);
  assert.equal(r.title, 'Anı');
  assert.equal(r.isAdmin, undefined);
  assert.equal(r.createdBy, undefined);
  assert.equal(restorePayload('memories', { id: '../x', title: 'a' }, A), null);
  assert.equal(restorePayload('bilinmeyen', { id: 'a', title: 'a' }, A), null);
  assert.equal(restorePayload('tasks', { id: 't1', title: 'Görev', done: true, doneBy: B }, A).doneBy, A);
});

test('hedef ilerlemesi, mektup kilidi, sıradaki buluşma, ruh hali kimliği', () => {
  assert.equal(goalProgress({ steps: [{ done: true }, { done: false }] }), 50);
  assert.equal(goalProgress({ progress: 140 }), 100);
  const now = Date.now();
  assert.equal(isOpenable({ openAt: null }, now), true);
  assert.equal(isOpenable({ openAt: { toMillis: () => now + 1000 } }, now), false);
  assert.equal(nextPlan([{ date: '2026-12-20', status: 'planning' }, { date: '2026-12-18', status: 'cancelled' }, { date: '2026-12-10', status: 'planning' }], '2026-12-16').date, '2026-12-20');
  assert.equal(moodDocId(A, '2026-12-16'), `${A}_2026-12-16`);
  assert.ok(moodOf('happy'));
});

test('kasa: notlar şifreli içerikteki bilgilere göre filtrelenir; sabitlenen üstte; silinenler ayrı', async () => {
  const { arrangeNotes, folderLabel } = await import('../../js/pages/vault.js');
  const n = (id, plain, t) => ({ id, plain, updatedAt: t, createdAt: t });
  const notes = [n('a', { title: 'Hediye fikri', body: 'kolye', folder: 'surprise' }, 3), n('b', { title: 'Şifre değil', body: 'x', pinned: true }, 1),
    n('c', { title: 'Eski', body: 'y', deleted: true }, 5), n('d', null, 9), n('e', { title: 'Plan', body: 'tatil', favorite: true, folder: 'plans' }, 2)];
  assert.deepEqual(arrangeNotes(notes).map((x) => x.id), ['b', 'a', 'e']);
  assert.deepEqual(arrangeNotes(notes, { view: 'trash' }).map((x) => x.id), ['c']);
  assert.deepEqual(arrangeNotes(notes, { view: 'fav' }).map((x) => x.id), ['e']);
  assert.deepEqual(arrangeNotes(notes, { term: 'KOLYE' }).map((x) => x.id), ['a']);
  assert.deepEqual(arrangeNotes(notes, { folder: 'plans' }).map((x) => x.id), ['e']);
  assert.deepEqual(arrangeNotes(notes, { sort: 'title' }).map((x) => x.id), ['b', 'a', 'e']);
  assert.equal(folderLabel('nope'), '🗂️ Genel');
});
