import test, { before, after, beforeEach } from 'node:test';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, collection, query, where, serverTimestamp, Timestamp } from 'firebase/firestore';
import { env, A, B, X, DEV, PINS, VAULT_PIN, seedFirestore } from './setup.mjs';

let t;
before(async () => { t = await env(); });
after(async () => { await t.cleanup(); });
beforeEach(async () => { await t.clearFirestore(); await seedFirestore(t); });

const fs = (who) => (who ? t.authenticatedContext(DEV[who] || who).firestore() : t.unauthenticatedContext().firestore());
const p = (...s) => ['couples', 'main', ...s].join('/');
const memory = (uid, extra = {}) => ({ title: 'İlk kahve', date: '2026-08-22', description: 'Moda sahili', emoji: '☕', createdBy: uid, createdAt: serverTimestamp(), updatedBy: uid, updatedAt: serverTimestamp(), ...extra });

test('oturumsuz kullanıcı hiçbir şey okuyamaz/yazamaz', async () => {
  await assertFails(getDoc(doc(fs(), p('memories', 'm1'))));
  await assertFails(setDoc(doc(fs(), p('memories', 'm1')), memory('x')));
});

test('yanlış PIN girmiş cihaz hiçbir veriye erişemez', async () => {
  await assertFails(getDoc(doc(fs(X), p('memories', 'm1'))));
  await assertFails(setDoc(doc(fs(X), p('memories', 'm1')), memory(X)));
  await assertFails(getDocs(collection(fs(X), p('tasks'))));
  await assertFails(getDoc(doc(fs(X), 'couples/main')));
});

test('Cuma ve İlayda ortak anı ekler, ikisi de okur', async () => {
  await assertSucceeds(setDoc(doc(fs(A), p('memories', 'm1')), memory(A)));
  await assertSucceeds(getDoc(doc(fs(B), p('memories', 'm1'))));
  await assertSucceeds(updateDoc(doc(fs(B), p('memories', 'm1')), { title: 'İlk kahvemiz', updatedBy: B, updatedAt: serverTimestamp() }));
  await assertSucceeds(deleteDoc(doc(fs(B), p('memories', 'm1'))));
});

test('başka kullanıcı adına veri oluşturulamaz', async () => {
  await assertFails(setDoc(doc(fs(A), p('memories', 'm1')), memory(B)));
  await assertFails(setDoc(doc(fs(A), p('memories', 'm2')), memory(A, { createdAt: Timestamp.fromDate(new Date(2020, 1, 1)) })));
});

test('şema doğrulaması: fazla alan, uzun başlık, hatalı tarih reddedilir', async () => {
  await assertFails(setDoc(doc(fs(A), p('memories', 'm1')), memory(A, { photoUrl: 'x' })));
  await assertFails(setDoc(doc(fs(A), p('memories', 'm1')), memory(A, { title: 'x'.repeat(81) })));
  await assertFails(setDoc(doc(fs(A), p('memories', 'm1')), memory(A, { date: '22.08.2026' })));
  await assertFails(setDoc(doc(fs(A), p('memories', 'm1')), memory(A, { title: '' })));
});

test('güncellemede oluşturan bilgisi değiştirilemez', async () => {
  await setDoc(doc(fs(A), p('memories', 'm1')), memory(A));
  await assertFails(updateDoc(doc(fs(B), p('memories', 'm1')), { createdBy: B, updatedBy: B, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(fs(B), p('memories', 'm1')), { title: 'x', updatedBy: A, updatedAt: serverTimestamp() }));
});

test('film: geçersiz durum/puan reddedilir', async () => {
  const base = { title: 'Amélie', kind: 'film', genre: 'Romantik', description: '', status: 'watchlist', favorite: false, rating: 0, comment: '', createdBy: A, createdAt: serverTimestamp(), updatedBy: A, updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(doc(fs(A), p('movies', 'f1')), base));
  await assertFails(setDoc(doc(fs(A), p('movies', 'f2')), { ...base, status: 'trash' }));
  await assertFails(setDoc(doc(fs(A), p('movies', 'f3')), { ...base, rating: 9 }));
  await assertSucceeds(updateDoc(doc(fs(B), p('movies', 'f1')), { status: 'watched', rating: 5, updatedBy: B, updatedAt: serverTimestamp() }));
});

test('görev: tamamlayan kişi ben olmalıyım', async () => {
  const task = { title: 'Piknik', description: '', dueDate: '2026-12-01', priority: 'high', done: false, doneBy: '', doneAt: null, createdBy: A, createdAt: serverTimestamp(), updatedBy: A, updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(doc(fs(A), p('tasks', 't1')), task));
  await assertFails(updateDoc(doc(fs(B), p('tasks', 't1')), { done: true, doneBy: A, doneAt: serverTimestamp(), updatedBy: B, updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(fs(B), p('tasks', 't1')), { done: true, doneBy: B, doneAt: serverTimestamp(), updatedBy: B, updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(fs(A), p('tasks', 't2')), { ...task, done: true }));
});

test('kasa: yalnızca kasa PIN\'i doğrulanmış cihaz okur/yazar ve yalnızca şifreli alanlar kabul edilir', async () => {
  const note = (u) => ({ v: 1, iv: 'AAAAAAAAAAAAAAAA', ct: 'c2lmcmVsaQ==', createdBy: u, createdAt: serverTimestamp(), updatedBy: u, updatedAt: serverTimestamp() });
  await assertSucceeds(setDoc(doc(fs(A), p('vaultNotes', 'n1')), note(A)));
  await assertSucceeds(getDoc(doc(fs(A), p('vaultNotes', 'n1'))));
  await assertFails(getDoc(doc(fs(B), p('vaultNotes', 'n1'))), 'kasa PIN\'i doğrulanmamış cihaz okuyamaz');
  await assertFails(setDoc(doc(fs(B), p('vaultNotes', 'n2')), note(B)));
  await assertFails(getDocs(collection(fs(B), p('vaultNotes'))));
  await assertFails(getDoc(doc(fs(X), p('vaultNotes', 'n1'))));
  await assertFails(setDoc(doc(fs(A), p('vaultNotes', 'n3')), { ...note(A), title: 'düz metin başlık' }));
  const cfg = { v: 1, salt: 'MDEyMzQ1Njc4OWFiY2RlZg==', iterations: 600000, check: { iv: 'AAAA', ct: 'BBBB' }, createdBy: A, createdAt: serverTimestamp(), updatedBy: A, updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(doc(fs(A), p('vault', 'config')), cfg));
  await assertFails(getDoc(doc(fs(B), p('vault', 'config'))));
  await assertFails(setDoc(doc(fs(A), p('vault', 'other')), cfg));
  await assertFails(deleteDoc(doc(fs(A), p('vault', 'config'))));
});

test('kasa PIN denemeleri: doğru PIN açar, yanlışı açmaz, sayaç atlanamaz, 10\'u geçemez, silinemez', async () => {
  const b = fs(B);
  const t = (pin, n) => ({ pin: Number(pin), pinText: pin, n, at: serverTimestamp() });
  await assertFails(setDoc(doc(b, `vaultTry/${DEV[B]}`), t('0000', 3)), 'ilk deneme n=1 olmalı');
  await assertSucceeds(setDoc(doc(b, `vaultTry/${DEV[B]}`), t('0000', 1)));
  await assertFails(getDoc(doc(b, p('vaultNotes', 'x'))), 'yanlış kasa PIN\'i');
  await assertFails(setDoc(doc(b, `vaultTry/${DEV[B]}`), t(VAULT_PIN, 1)), '10 dk dolmadan sayaç sıfırlanamaz');
  await assertSucceeds(setDoc(doc(b, `vaultTry/${DEV[B]}`), t(VAULT_PIN, 2)));
  await assertSucceeds(getDocs(collection(b, p('vaultNotes'))), 'doğru kasa PIN\'i');
  await assertFails(setDoc(doc(b, `vaultTry/${DEV[A]}`), t(VAULT_PIN, 2)), 'başka cihazın kaydı');
  await assertFails(deleteDoc(doc(b, `vaultTry/${DEV[B]}`)));
  for (let n = 3; n <= 10; n++) await assertSucceeds(setDoc(doc(b, `vaultTry/${DEV[B]}`), t('0000', n)));
  await assertFails(setDoc(doc(b, `vaultTry/${DEV[B]}`), t(VAULT_PIN, 11)), '10 deneme sınırı');
  await assertFails(setDoc(doc(b, `vaultTry/${DEV[B]}`), { pin: 1, pinText: '0001', n: 11, at: Timestamp.fromDate(new Date(2020, 0, 1)) }), 'istemci saati kullanılamaz');
  await assertFails(setDoc(doc(fs(X), `vaultTry/${DEV[X]}`), t(VAULT_PIN, 1)), 'giriş PIN\'i yanlış cihaz kasa denemesi yapamaz');
});

test('bildirimler: yalnızca partnere gönderilir, yalnızca alıcı okur ve okundu yapar', async () => {
  const n = (from, to) => ({ type: 'memory', to, from, title: 'Yeni anı', body: '', link: '#/memories', read: false, createdAt: serverTimestamp() });
  await assertSucceeds(setDoc(doc(fs(A), p('notifications', 'n1')), n(A, B)));
  await assertFails(setDoc(doc(fs(A), p('notifications', 'n2')), n(A, A)));
  await assertFails(setDoc(doc(fs(A), p('notifications', 'n3')), n(B, A)));
  await assertSucceeds(getDocs(query(collection(fs(B), p('notifications')), where('to', '==', B))));
  await assertFails(getDocs(query(collection(fs(A), p('notifications')), where('to', '==', B))));
  await assertFails(updateDoc(doc(fs(A), p('notifications', 'n1')), { read: true }));
  await assertSucceeds(updateDoc(doc(fs(B), p('notifications', 'n1')), { read: true }));
  await assertFails(updateDoc(doc(fs(B), p('notifications', 'n1')), { title: 'değişti' }));
});

test('soru-cevap: herkes yalnızca kendi cevabını yazar', async () => {
  const ref = (u) => doc(fs(u), p('qaAnswers', 's1-5'));
  await assertFails(setDoc(ref(A), { qid: 5, category: 'romantik', question: 'Soru?', answers: { [B]: 'sahte' }, sessionId: 's1', createdBy: A, createdAt: serverTimestamp() }));
  await assertSucceeds(setDoc(ref(A), { qid: 5, category: 'romantik', question: 'Soru?', answers: { [A]: 'benim cevabım' }, sessionId: 's1', createdBy: A, createdAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(ref(B), { [`answers.${B}`]: 'onun cevabı' }));
  await assertFails(updateDoc(ref(B), { [`answers.${A}`]: 'değiştirdim' }));
  await assertFails(updateDoc(ref(B), { question: 'başka' }));
  await assertFails(setDoc(doc(fs(A), p('qaAnswers', 'x')), { qid: 2001, category: 'r', question: 'S?', answers: { [A]: 'a' }, sessionId: 's', createdBy: A, createdAt: serverTimestamp() }));
});

test('profil: yalnızca kendi profilim ve izinli alanlar', async () => {
  await assertSucceeds(setDoc(doc(fs(A), p('profiles', A)), { nickname: 'Ayıcık', prefs: { theme: 'dark' }, updatedAt: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(fs(A), p('profiles', A)), { prefs: { theme: 'dark', chat: { wall: 'hearts', bubble: 'blue' }, home: { order: ['love'], hidden: [] }, hidePreview: true }, updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(fs(A), p('profiles', A)), { prefs: { pin: '1234' }, updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(fs(A), p('profiles', B)), { nickname: 'x', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(fs(A), p('profiles', A)), { nickname: 'x', role: 'admin', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(fs(A), p('profiles', A)), { nickname: 'x'.repeat(25), updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(fs(B), p('profiles', A))));
});

test('couples/main dışındaki yollar kapalı', async () => {
  await assertFails(setDoc(doc(fs(A), 'couples/other/memories/m1'), memory(A)));
  await assertFails(setDoc(doc(fs(A), 'anything/else'), { a: 1 }));
  await assertFails(getDoc(doc(fs(A), 'users/' + A)));
});

test('PIN kayıtları: herkes yalnızca kendi cihaz kaydını yazar, sayaç atlanamaz ve 10\'u geçemez', async () => {
  const yeni = t.authenticatedContext('yeniCihaz').firestore();
  await assertFails(setDoc(doc(yeni, 'pinTry/yeniCihaz'), { pin: Number('1111'), pinText: '1111', person: A, n: 5 }), 'ilk deneme n=1 olmalı');
  await assertSucceeds(setDoc(doc(yeni, 'pinTry/yeniCihaz'), { pin: Number('0000'), pinText: '0000', person: A, n: 1 }));
  await assertFails(getDoc(doc(yeni, p('memories', 'x'))), 'yanlış PIN → erişim yok');
  await assertFails(setDoc(doc(yeni, 'pinTry/yeniCihaz'), { pin: Number('1111'), pinText: '1111', person: A, n: 1 }), 'sayaç sıfırlanamaz');
  await assertSucceeds(setDoc(doc(yeni, 'pinTry/yeniCihaz'), { pin: Number(PINS[A]), pinText: PINS[A], person: A, n: 2 }));
  await assertSucceeds(getDoc(doc(yeni, p('memories', 'x'))), 'doğru PIN → erişim var');
  await assertFails(setDoc(doc(yeni, 'pinTry/cihazCuma'), { pin: Number('0000'), pinText: '0000', person: A, n: 2 }), 'başka cihazın kaydı');
  await assertFails(deleteDoc(doc(yeni, 'pinTry/yeniCihaz')), 'silinip sayaç sıfırlanamaz');
  await assertFails(setDoc(doc(yeni, 'pinTry/yeniCihaz'), { pin: Number('0000'), pinText: '0000', person: A, n: 11 }));
});

test('PIN\'ler (secrets) okunamaz ve yazılamaz', async () => {
  await assertFails(getDoc(doc(fs(A), 'secrets/pins')));
  await assertFails(setDoc(doc(fs(A), 'secrets/pins'), { [A]: '0000' }));
});

test('Cuma\'nın PIN\'iyle İlayda olunamaz', async () => {
  const c = t.authenticatedContext('sahte').firestore();
  await assertSucceeds(setDoc(doc(c, 'pinTry/sahte'), { pin: Number(PINS[A]), pinText: PINS[A], person: B, n: 1 }));
  await assertFails(getDoc(doc(c, p('memories', 'x'))));
});

test('secrets/pins sayı olarak (baştaki sıfır düşmüş) kaydedilse de eşleşir', async () => {
  await t.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'secrets/pins'), { [A]: Number(PINS[A]), [B]: PINS[B], vault: Number(VAULT_PIN) });
  });
  await assertSucceeds(getDoc(doc(fs(A), p('memories', 'x'))), 'giriş PIN\'i sayı (0111 → 111)');
  await assertSucceeds(getDocs(collection(fs(A), p('vaultNotes'))), 'kasa PIN\'i sayı');
  await assertFails(getDocs(collection(fs(B), p('vaultNotes'))), 'doğrulanmamış cihaz yine okuyamaz');
});

// ---------------- 2.0 Aşama 4–6: ortak alan koleksiyonları ----------------
const meta = (uid) => ({ createdBy: uid, createdAt: serverTimestamp(), updatedBy: uid, updatedAt: serverTimestamp() });
const event = (uid, extra = {}) => ({ title: 'Doğum günü', date: '2027-03-10', time: '19:30', category: 'birthday', color: 'rose', repeat: 'yearly', remind: 1440, note: '', done: false, ...meta(uid), ...extra });

test('takvim: geçerli etkinlik eklenir; yanlış saat/kategori/sahip reddedilir', async () => {
  await assertSucceeds(setDoc(doc(fs(A), p('events', 'e1')), event(A)));
  await assertFails(setDoc(doc(fs(A), p('events', 'e2')), event(A, { time: '25:00' })));
  await assertFails(setDoc(doc(fs(A), p('events', 'e3')), event(A, { category: 'parti' })));
  await assertFails(setDoc(doc(fs(A), p('events', 'e4')), event(B)));
  await assertFails(setDoc(doc(fs(X), p('events', 'e5')), event(A)));
  await assertSucceeds(getDoc(doc(fs(B), p('events', 'e1'))));
});

test('çöp kutusu: taşıma sunucu zamanı + ben; başkası adına taşınamaz; geri alınır', async () => {
  await setDoc(doc(fs(A), p('memories', 'm1')), memory(A));
  await assertFails(updateDoc(doc(fs(B), p('memories', 'm1')), { trashedAt: serverTimestamp(), trashedBy: A, updatedBy: B, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(fs(B), p('memories', 'm1')), { trashedAt: Timestamp.fromDate(new Date(2020, 1, 1)), trashedBy: B, updatedBy: B, updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(fs(B), p('memories', 'm1')), { trashedAt: serverTimestamp(), trashedBy: B, updatedBy: B, updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(fs(A), p('memories', 'm1')), { trashedAt: null, trashedBy: '', updatedBy: A, updatedAt: serverTimestamp() }));
});

test('anı tepkisi: herkes yalnızca kendi tepkisini yazar; yorum sahibi siler', async () => {
  await setDoc(doc(fs(A), p('memories', 'm1')), memory(A));
  await assertSucceeds(updateDoc(doc(fs(B), p('memories', 'm1')), { [`reactions.${B}`]: '😍' }));
  await assertFails(updateDoc(doc(fs(B), p('memories', 'm1')), { [`reactions.${A}`]: '😡' }));
  await assertFails(updateDoc(doc(fs(B), p('memories', 'm1')), { [`reactions.${B}`]: '😍', title: 'değişti' }));
  const c = (u) => doc(fs(u), p('memories', 'm1', 'comments', 'c1'));
  await assertSucceeds(setDoc(c(B), { text: 'Ne güzel gündü', createdBy: B, createdAt: serverTimestamp() }));
  await assertFails(setDoc(doc(fs(A), p('memories', 'm1', 'comments', 'c2')), { text: 'x', createdBy: B, createdAt: serverTimestamp() }));
  await assertFails(deleteDoc(c(A)));
  await assertSucceeds(deleteDoc(c(B)));
});

test('ruh hali: belge kimliği kişi_tarih; başkasının ruh hali yazılamaz', async () => {
  const mood = (uid, date = '2026-12-16') => ({ uid, date, mood: 'happy', note: '', answers: { 0: 'iyi' }, updatedAt: serverTimestamp() });
  await assertSucceeds(setDoc(doc(fs(A), p('moods', `${A}_2026-12-16`)), mood(A)));
  await assertFails(setDoc(doc(fs(A), p('moods', `${B}_2026-12-16`)), mood(B)));
  await assertFails(setDoc(doc(fs(A), p('moods', `${A}_2026-12-17`)), mood(A)));
  await assertFails(setDoc(doc(fs(A), p('moods', `${A}_2026-12-16`)), { ...mood(A), score: 7 }));
  await assertSucceeds(getDoc(doc(fs(B), p('moods', `${A}_2026-12-16`))));
});

test('mektup: içerik açılma zamanından önce alıcıya okunmaz (sunucu saati)', async () => {
  const future = Timestamp.fromDate(new Date(Date.now() + 7 * 86400000));
  const { writeBatch } = await import('firebase/firestore');
  const dbA = fs(A);
  const b = writeBatch(dbA);
  b.set(doc(dbA, p('letters', 'l1')), { from: A, to: B, title: 'Gelecek', kind: 'date', envelope: 'rose', openAt: future, readAt: null, createdAt: serverTimestamp() });
  b.set(doc(dbA, p('letterBodies', 'l1')), { from: A, text: 'Gizli satırlar', createdAt: serverTimestamp() });
  await assertSucceeds(b.commit());
  await assertSucceeds(getDoc(doc(fs(A), p('letterBodies', 'l1'))));
  await assertFails(getDoc(doc(fs(B), p('letterBodies', 'l1'))));
  await assertFails(getDocs(collection(fs(B), p('letterBodies'))));
  await assertFails(updateDoc(doc(fs(B), p('letters', 'l1')), { readAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(fs(B), p('letters', 'l1')), { openAt: null }));
  // Zamanı gelmiş mektup (sunucuda geçmiş tarihli kayıt)
  await t.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, p('letters', 'l2')), { from: A, to: B, title: 'Açıldı', kind: 'date', envelope: 'rose', openAt: Timestamp.fromDate(new Date(Date.now() - 60000)), readAt: null, createdAt: Timestamp.now() });
    await setDoc(doc(db, p('letterBodies', 'l2')), { from: A, text: 'Artık okuyabilirsin', createdAt: Timestamp.now() });
  });
  await assertSucceeds(getDoc(doc(fs(B), p('letterBodies', 'l2'))));
  await assertSucceeds(updateDoc(doc(fs(B), p('letters', 'l2')), { readAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(fs(A), p('letters', 'l2')), { title: 'x' }));
  // Geçmiş tarihli yeni mektup ve başkası adına içerik reddedilir
  await assertFails(setDoc(doc(fs(A), p('letters', 'l3')), { from: A, to: B, title: 'x', kind: 'date', envelope: 'rose', openAt: Timestamp.fromDate(new Date(2020, 0, 1)), readAt: null, createdAt: serverTimestamp() }));
  await assertFails(setDoc(doc(fs(B), p('letterBodies', 'l9')), { from: B, text: 'sahte', createdAt: serverTimestamp() }));
});

test('günün sorusu: karşı cevap ancak kendi cevabın yazılınca okunur', async () => {
  const ans = (uid, text) => ({ qid: 12, uid, text, createdAt: serverTimestamp() });
  await assertSucceeds(setDoc(doc(fs(A), p('qaSealed', `12_${A}`)), ans(A, 'benimki')));
  await assertFails(getDoc(doc(fs(B), p('qaSealed', `12_${A}`))));
  await assertFails(setDoc(doc(fs(B), p('qaSealed', `12_${A}`)), ans(A, 'sahte')));
  await assertSucceeds(setDoc(doc(fs(B), p('qaSealed', `12_${B}`)), ans(B, 'onunki')));
  await assertSucceeds(getDoc(doc(fs(B), p('qaSealed', `12_${A}`))));
  await assertFails(updateDoc(doc(fs(A), p('qaSealed', `12_${A}`)), { text: 'değiştirdim' }));
  await assertFails(getDocs(collection(fs(B), p('qaSealed'))));
  await assertSucceeds(getDocs(query(collection(fs(B), p('qaSealed')), where('uid', '==', B))));
});

test('birikim hareketi: yalnızca eklenir, değiştirilemez; hakkımızda yalnızca kendi kartı', async () => {
  const log = { goalId: 'g1', amount: 250, date: '2026-12-16', note: 'Ekim', ...meta(A) };
  await assertSucceeds(setDoc(doc(fs(A), p('savingsLog', 's1')), log));
  await assertFails(updateDoc(doc(fs(A), p('savingsLog', 's1')), { amount: 9999 }));
  await assertFails(setDoc(doc(fs(A), p('savingsLog', 's2')), { ...log, amount: 0 }));
  await assertFails(deleteDoc(doc(fs(B), p('savingsLog', 's1'))));
  await assertSucceeds(setDoc(doc(fs(A), p('about', A)), { fields: { color: 'Mavi' }, custom: [], updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(fs(A), p('about', B)), { fields: { color: 'Kırmızı' }, custom: [], updatedAt: serverTimestamp() }));
});

test('profil: yeni tercihler (tema, yazı boyutu, son görülme) kaydedilir', async () => {
  await assertSucceeds(setDoc(doc(fs(A), p('profiles', A)), { prefs: { theme: 'lavender', fontSize: 'lg', vibrate: false, sound: true, avatar: '🐻', hideLastSeen: true }, updatedAt: serverTimestamp() }));
});
