import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { ref, set, update, get, remove, serverTimestamp } from 'firebase/database';
import { env, A, B, X, DEV, PINS, seedDatabase } from './setup.mjs';

let t;
before(async () => { t = await env(); });
after(async () => { await t.cleanup(); });
beforeEach(async () => { await t.clearDatabase(); await seedDatabase(t); });

const db = (who) => (who ? t.authenticatedContext(DEV[who] || who).database() : t.unauthenticatedContext().database());
const seed = (path, val) => t.withSecurityRulesDisabled((ctx) => set(ref(ctx.database(), path), val));

test('varsayılan erişim kapalı; oturumsuz ve yanlış PIN\'li cihaz okuyamaz', async () => {
  await assertFails(get(ref(db(), 'chat/messages')));
  await assertFails(get(ref(db(X), 'chat/messages')));
  await assertFails(get(ref(db(X), 'presence')));
  await assertFails(set(ref(db(A), 'random/node'), 1));
  await assertSucceeds(get(ref(db(A), 'chat/messages')));
});

test('presence: yalnızca kendi durumunu yazar', async () => {
  await assertSucceeds(set(ref(db(A), `presence/${A}/connections/c1`), true));
  await assertSucceeds(set(ref(db(A), `presence/${A}/lastSeen`), serverTimestamp()));
  await assertFails(set(ref(db(A), `presence/${B}/connections/c1`), true));
  await assertFails(set(ref(db(X), `presence/${X}/connections/c1`), true));
  await assertFails(set(ref(db(A), `presence/${A}/online`), true));
  await assertSucceeds(get(ref(db(B), 'presence')));
});

test('typing: yalnızca kendi yazıyor bilgisini yazar', async () => {
  await assertSucceeds(set(ref(db(A), `typing/${A}`), { typing: true, ts: serverTimestamp() }));
  await assertFails(set(ref(db(B), `typing/${A}`), { typing: true, ts: serverTimestamp() }));
});

test('sohbet: gönderen doğrulanır, uzunluk ve zaman damgası denetlenir', async () => {
  await assertSucceeds(set(ref(db(A), 'chat/messages/m1'), { uid: A, text: 'Seni seviyorum', ts: serverTimestamp() }));
  await assertFails(set(ref(db(A), 'chat/messages/m2'), { uid: B, text: 'sahte', ts: serverTimestamp() }));
  await assertFails(set(ref(db(A), 'chat/messages/m3'), { uid: A, text: 'x'.repeat(2001), ts: serverTimestamp() }));
  await assertFails(set(ref(db(A), 'chat/messages/m4'), { uid: A, text: '', ts: serverTimestamp() }));
  await assertFails(set(ref(db(A), 'chat/messages/m5'), { uid: A, text: 'eski', ts: 1000 }));
  await assertFails(set(ref(db(A), 'chat/messages/m6'), { uid: A, text: 'x', ts: serverTimestamp(), html: '<b>' }));
});

test('sohbet: yalnızca gönderen kendi mesajını silebilir (silindi olarak)', async () => {
  await set(ref(db(A), 'chat/messages/m1'), { uid: A, text: 'merhaba', ts: serverTimestamp() });
  await assertFails(update(ref(db(B), 'chat/messages/m1'), { text: '', deleted: true }));
  await assertFails(update(ref(db(A), 'chat/messages/m1'), { text: 'düzenlendi', ts: 5 }));
  await assertFails(remove(ref(db(A), 'chat/messages/m1')));
  await assertSucceeds(update(ref(db(A), 'chat/messages/m1'), { text: '', deleted: true }));
});

test('görüldü bilgisi: yalnızca kendi, geriye gidemez', async () => {
  await assertSucceeds(update(ref(db(A), `chat/readReceipts/${A}`), { readAt: 2000, deliveredAt: 2000 }));
  await assertFails(update(ref(db(A), `chat/readReceipts/${A}`), { readAt: 1000 }));
  await assertFails(update(ref(db(B), `chat/readReceipts/${A}`), { readAt: 3000 }));
  await assertFails(update(ref(db(A), `chat/readReceipts/${A}`), { readAt: Date.now() + 10 * 60000 }));
});

test('oyun daveti: gönderen ben olmalıyım, yalnızca alıcı kabul eder', async () => {
  await assertSucceeds(set(ref(db(A), 'games/invitations/i1'), { from: A, to: B, game: 'xox', status: 'pending', createdAt: serverTimestamp() }));
  await assertFails(set(ref(db(A), 'games/invitations/i2'), { from: B, to: A, game: 'xox', status: 'pending', createdAt: serverTimestamp() }));
  await assertFails(set(ref(db(A), 'games/invitations/i3'), { from: A, to: A, game: 'xox', status: 'pending', createdAt: serverTimestamp() }));
  await assertFails(set(ref(db(A), 'games/invitations/i4'), { from: A, to: B, game: 'poker', status: 'pending', createdAt: serverTimestamp() }));
  await assertFails(update(ref(db(A), 'games/invitations/i1'), { status: 'accepted', respondedAt: serverTimestamp() }));
  await assertSucceeds(update(ref(db(B), 'games/invitations/i1'), { status: 'accepted', respondedAt: serverTimestamp() }));
  await assertFails(update(ref(db(B), 'games/invitations/i1'), { status: 'pending' }));
});

test('oyun daveti: süresi dolmuş davet kabul edilemez, reddedilebilir', async () => {
  await seed('games/invitations/old', { from: A, to: B, game: 'xox', status: 'pending', createdAt: Date.now() - 10 * 60 * 1000 });
  await assertFails(update(ref(db(B), 'games/invitations/old'), { status: 'accepted', respondedAt: serverTimestamp() }));
  await assertSucceeds(update(ref(db(B), 'games/invitations/old'), { status: 'declined', respondedAt: serverTimestamp() }));
  await assertFails(update(ref(db(B), 'games/invitations/old'), { status: 'accepted', respondedAt: serverTimestamp() }));
});

test('oyun geçmişi: sonuç kaydı bir kez yazılır, değiştirilemez', async () => {
  await assertSucceeds(set(ref(db(A), 'games/history/s1_1'), { game: 'xox', winner: A, at: serverTimestamp() }));
  await assertFails(set(ref(db(B), 'games/history/s1_1'), { game: 'xox', winner: B, at: serverTimestamp() }));
  await assertFails(remove(ref(db(A), 'games/history/s1_1')));
  await assertFails(set(ref(db(A), 'games/history/s1_2'), { game: 'xox', winner: 'birisi', at: serverTimestamp() }));
  await assertFails(set(ref(db(X), 'games/history/s1_3'), { game: 'xox', winner: A, at: serverTimestamp() }));
  await assertSucceeds(set(ref(db(B), 'games/history/s1_2'), { game: 'xox', winner: 'draw', at: serverTimestamp() }));
});

const board = () => Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`c${i}`, '-']));
const xoxSession = () => ({ game: 'xox', players: { [A]: true, [B]: true }, host: A, status: 'active', round: 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  state: { board: board(), marks: { [A]: 'X', [B]: 'O' }, turn: A, starter: A, moves: 0, winner: '', line: '', tally: { [A]: 0, [B]: 0, draw: 0 } } });

test('oyun oturumu: yalnızca iki oyuncu oluşturur/okur', async () => {
  await assertSucceeds(set(ref(db(B), 'games/sessions/s1'), xoxSession()));
  await assertFails(get(ref(db(X), 'games/sessions/s1')));
  await assertFails(set(ref(db(X), 'games/sessions/s2'), { ...xoxSession(), players: { [X]: true, [A]: true } }));
  await assertFails(set(ref(db(A), 'games/sessions/s3'), { ...xoxSession(), game: 'poker' }));
  await assertFails(remove(ref(db(A), 'games/sessions/s1')), 'aktif oyun silinemez');
});

test('XOX: sıra ve hücre geçerliliği kurallarla zorunlu', async () => {
  await seed('games/sessions/s1', { ...xoxSession(), createdAt: 1, updatedAt: 1 });
  // Sırası olmayan oyuncu hamle yapamaz
  await assertFails(update(ref(db(B), 'games/sessions/s1/state'), { 'board/c0': 'O', moves: 1, turn: A }));
  // Başkasının işaretini koyamaz
  await assertFails(update(ref(db(A), 'games/sessions/s1/state'), { 'board/c0': 'O', moves: 1, turn: B }));
  // Geçerli hamle
  await assertSucceeds(update(ref(db(A), 'games/sessions/s1/state'), { 'board/c4': 'X', moves: 1, turn: B }));
  // Aynı oyuncu art arda oynayamaz
  await assertFails(update(ref(db(A), 'games/sessions/s1/state'), { 'board/c0': 'X', moves: 2, turn: B }));
  // Dolu hücrenin üzerine yazılamaz
  await assertFails(update(ref(db(B), 'games/sessions/s1/state'), { 'board/c4': 'O', moves: 2, turn: A }));
  // Hamle sayısı atlanamaz
  await assertFails(update(ref(db(B), 'games/sessions/s1/state'), { 'board/c0': 'O', moves: 5, turn: A }));
  await assertSucceeds(update(ref(db(B), 'games/sessions/s1/state'), { 'board/c0': 'O', moves: 2, turn: A }));
  // İşaretler değiştirilemez
  await assertFails(update(ref(db(A), `games/sessions/s1/state/marks`), { [A]: 'O' }));
});

test('oyunda olma bilgisi: yalnızca kendim için', async () => {
  await seed('games/sessions/s1', { ...xoxSession(), createdAt: 1, updatedAt: 1 });
  await assertSucceeds(set(ref(db(A), `games/sessions/s1/here/${A}`), true));
  await assertFails(set(ref(db(A), `games/sessions/s1/here/${B}`), true));
});

test('skorlar yalnızca birer artar', async () => {
  await assertSucceeds(set(ref(db(A), `games/scores/xox/${A}`), 1));
  await assertSucceeds(set(ref(db(B), `games/scores/xox/${A}`), 2));
  await assertFails(set(ref(db(A), `games/scores/xox/${A}`), 10));
  await assertFails(set(ref(db(A), `games/scores/xox/${X}`), 1));
  await assertFails(set(ref(db(A), `games/scores/poker/${A}`), 1));
});

test('PIN denemeleri: sayaç her denemede 1 artar, en fazla 10, silinemez; secrets okunamaz', async () => {
  const d = t.authenticatedContext('yeni').database();
  await assertFails(set(ref(d, 'pinTry/yeni'), { pin: Number('0000'), pinText: '0000', person: A, n: 3 }));
  await assertSucceeds(set(ref(d, 'pinTry/yeni'), { pin: Number('0000'), pinText: '0000', person: A, n: 1 }));
  await assertFails(get(ref(d, 'chat/messages')));
  await assertFails(set(ref(d, 'pinTry/yeni'), { pin: Number(PINS[A]), pinText: PINS[A], person: A, n: 1 }), 'sıfırlanamaz');
  await assertFails(remove(ref(d, 'pinTry/yeni')), 'silinemez');
  await assertSucceeds(set(ref(d, 'pinTry/yeni'), { pin: Number(PINS[A]), pinText: PINS[A], person: A, n: 2 }));
  await assertSucceeds(get(ref(d, 'chat/messages')));
  await assertFails(set(ref(d, 'pinTry/cihazCuma'), { pin: Number('0000'), pinText: '0000', person: A, n: 2 }), 'başka cihaz');
  await assertFails(get(ref(d, 'secrets/pins')));
  await assertFails(get(ref(d, 'pinTry/cihazCuma')));
  for (let n = 3; n <= 10; n++) await assertSucceeds(set(ref(d, 'pinTry/yeni'), { pin: 0, pinText: '0000', person: A, n }));
  await assertFails(set(ref(d, 'pinTry/yeni'), { pin: Number(PINS[A]), pinText: PINS[A], person: A, n: 11 }), '10 deneme sınırı');
});

test('yanlış PIN\'li cihaz Cuma adına mesaj yazamaz', async () => {
  await assertFails(set(ref(db(X), 'chat/messages/m9'), { uid: A, text: 'sahte', ts: serverTimestamp() }));
  await assertFails(set(ref(db(X), `presence/${A}/connections/c1`), true));
});

test('birlikte izle: oda, varlık, geçmiş ve tepkiler', async () => {
  const room = (by, extra = {}) => ({ videoId: 'dQw4w9WgXcQ', state: 'paused', pos: 0, at: serverTimestamp(), by, cid: 'abc', ...extra });
  await assertSucceeds(set(ref(db(A), 'watch/room'), room(A)));
  await assertSucceeds(get(ref(db(B), 'watch/room')));
  await assertFails(get(ref(db(X), 'watch/room')), 'yanlış PIN\'li cihaz okuyamaz');
  await assertFails(set(ref(db(X), 'watch/room'), room(A)));
  await assertFails(set(ref(db(A), 'watch/room'), room(B)), 'başkası adına yazılamaz');
  await assertFails(set(ref(db(A), 'watch/room'), room(A, { videoId: '<script>' })), 'geçersiz video kimliği');
  await assertFails(set(ref(db(A), 'watch/room'), room(A, { state: 'dance' })));
  await assertFails(set(ref(db(A), 'watch/room'), room(A, { pos: -5 })));
  await assertFails(set(ref(db(A), 'watch/room'), room(A, { url: 'http://evil' })), 'fazla alan');
  await assertSucceeds(update(ref(db(B), 'watch/room'), { state: 'playing', pos: 12.5, at: serverTimestamp(), by: B, cid: 'xyz' }));
  // varlık: yalnızca kendi
  await assertSucceeds(set(ref(db(A), `watch/here/${A}`), true));
  await assertFails(set(ref(db(A), `watch/here/${B}`), true));
  // geçmiş
  await assertSucceeds(update(ref(db(A), 'watch/history/dQw4w9WgXcQ'), { videoId: 'dQw4w9WgXcQ', by: A, at: serverTimestamp() }));
  await assertSucceeds(update(ref(db(B), 'watch/history/dQw4w9WgXcQ'), { title: 'Şarkı' }));
  await assertFails(update(ref(db(A), 'watch/history/kotu'), { videoId: 'kotu', by: A, at: serverTimestamp() }));
  // izlerken sohbet + emoji: yalnızca kendi adına; ikisi de silebilir (temizle)
  await assertSucceeds(set(ref(db(A), 'watch/chat/m1'), { by: A, emoji: '❤️', at: serverTimestamp() }));
  await assertSucceeds(set(ref(db(B), 'watch/chat/m2'), { by: B, text: 'Bu sahne çok güzel 😍', at: serverTimestamp() }));
  await assertFails(set(ref(db(A), 'watch/chat/m3'), { by: B, text: 'sahte', at: serverTimestamp() }), 'başkası adına yazılamaz');
  await assertFails(set(ref(db(A), 'watch/chat/m4'), { by: A, at: serverTimestamp() }), 'boş mesaj');
  await assertFails(set(ref(db(A), 'watch/chat/m5'), { by: A, text: 'x'.repeat(501), at: serverTimestamp() }), 'çok uzun');
  await assertFails(set(ref(db(B), 'watch/chat/m1'), { by: B, text: 'değiştir', at: serverTimestamp() }), 'var olan mesaj değiştirilemez');
  await assertFails(set(ref(db(X), 'watch/chat/m6'), { by: A, text: 'x', at: serverTimestamp() }));
  await assertFails(remove(ref(db(X), 'watch/chat')), 'yanlış PIN\'li cihaz silemez');
  await assertSucceeds(remove(ref(db(B), 'watch/chat/m1')));
  await assertSucceeds(remove(ref(db(A), 'watch/chat')));
  // video kapatma: oda ve geçmiş kaydı silinebilir
  await assertSucceeds(set(ref(db(A), 'watch/room'), null));
  await assertSucceeds(remove(ref(db(B), 'watch/history/dQw4w9WgXcQ')));
  await assertFails(set(ref(db(X), 'watch/room'), null));
});

test('istatistik: herkes yalnızca kendi süresini artırabilir', async () => {
  await assertSucceeds(set(ref(db(A), `stats/time/${A}/chat`), 60));
  await assertSucceeds(set(ref(db(A), `stats/time/${A}/chat`), 120));
  await assertFails(set(ref(db(A), `stats/time/${A}/chat`), 100), 'süre azaltılamaz');
  await assertFails(set(ref(db(A), `stats/time/${A}/chat`), 120 + 3601), 'bir seferde en fazla 1 saat');
  await assertFails(set(ref(db(A), `stats/time/${B}/chat`), 60), 'başkası adına yazılamaz');
  await assertFails(set(ref(db(A), `stats/time/${A}/hack`), 60), 'bilinmeyen bölüm');
  await assertSucceeds(set(ref(db(B), `stats/daily/${B}/2026-11-23`), 300));
  await assertFails(set(ref(db(B), `stats/daily/${B}/dun`), 300));
  await assertSucceeds(get(ref(db(B), 'stats')));
  await assertFails(get(ref(db(X), 'stats')), 'yanlış PIN\'li cihaz okuyamaz');
  await assertFails(set(ref(db(X), `stats/time/${A}/chat`), 200));
});

test('sohbet 2.0: düzenleme (düzenlendi zamanı zorunlu), yanıt, tepki', async () => {
  await set(ref(db(A), 'chat/messages/m1'), { uid: A, text: 'merhaba', ts: serverTimestamp() });
  // düzenleme: yalnızca sahibi ve editedAt = sunucu zamanı ile
  await assertFails(update(ref(db(A), 'chat/messages/m1'), { text: 'sessizce değişti' }));
  await assertFails(update(ref(db(B), 'chat/messages/m1'), { text: 'başkası', editedAt: serverTimestamp() }));
  await assertSucceeds(update(ref(db(A), 'chat/messages/m1'), { text: 'merhaba aşkım', editedAt: serverTimestamp() }));
  // yanıt alıntısı oluşturulurken eklenir, sonradan değiştirilemez
  await assertSucceeds(set(ref(db(B), 'chat/messages/m2'), { uid: B, text: 'selam', ts: serverTimestamp(), replyTo: { id: 'm1', uid: A, text: 'merhaba aşkım' } }));
  await assertFails(update(ref(db(B), 'chat/messages/m2/replyTo'), { text: 'uydurma alıntı' }));
  await assertFails(set(ref(db(B), 'chat/messages/m3'), { uid: B, text: 'x', ts: serverTimestamp(), replyTo: { id: 'm1', uid: 'baskasi', text: 'x' } }));
  // tepki: herkes yalnızca kendi tepkisini yazar
  await assertSucceeds(set(ref(db(B), `chat/messages/m1/reactions/${B}`), '❤️'));
  await assertFails(set(ref(db(B), `chat/messages/m1/reactions/${A}`), '😂'));
  await assertFails(set(ref(db(A), `chat/messages/m1/reactions/${B}`), '😂'), 'mesaj sahibi bile karşı tarafın tepkisini yazamaz');
  await assertFails(set(ref(db(B), `chat/messages/yok/reactions/${B}`), '❤️'), 'olmayan mesaja tepki yok');
  await assertFails(set(ref(db(X), `chat/messages/m1/reactions/${X}`), '❤️'));
  await assertSucceeds(set(ref(db(B), `chat/messages/m1/reactions/${B}`), null));
  // silinen mesaj düzenlenemez, tepki alamaz
  await assertSucceeds(update(ref(db(A), 'chat/messages/m1'), { text: '', deleted: true, reactions: null, editedAt: null }));
  await assertFails(update(ref(db(A), 'chat/messages/m1'), { text: 'geri geldi', editedAt: serverTimestamp() }));
  await assertFails(set(ref(db(B), `chat/messages/m1/reactions/${B}`), '❤️'));
});

test('sohbet 2.0: sabitleme ortak, favoriler ve "benden sil" kişiye özel ve gizli', async () => {
  await set(ref(db(A), 'chat/messages/m1'), { uid: A, text: 'merhaba', ts: serverTimestamp() });
  await assertSucceeds(set(ref(db(B), 'chat/pinned'), { id: 'm1', by: B, at: serverTimestamp() }));
  await assertFails(set(ref(db(B), 'chat/pinned'), { id: 'm1', by: A, at: serverTimestamp() }));
  await assertFails(set(ref(db(B), 'chat/pinned'), { id: 'yok', by: B, at: serverTimestamp() }));
  await assertFails(set(ref(db(X), 'chat/pinned'), null));
  await assertSucceeds(set(ref(db(A), 'chat/pinned'), null));
  await assertSucceeds(set(ref(db(A), `chatMe/${A}/favorites/m1`), serverTimestamp()));
  await assertSucceeds(set(ref(db(A), `chatMe/${A}/hidden/m1`), true));
  await assertFails(set(ref(db(A), `chatMe/${B}/hidden/m1`), true));
  await assertFails(get(ref(db(B), `chatMe/${A}`)), 'partner favorilerimi göremez');
  await assertSucceeds(get(ref(db(A), `chatMe/${A}`)));
  await assertFails(set(ref(db(A), `chatMe/${A}/favorites/yok`), serverTimestamp()));
});

test('çevrim içi: bağlantı durumu, rahatsız etmeyin, aktiviteyi gizle', async () => {
  await assertSucceeds(set(ref(db(A), `presence/${A}/connections/c1`), { state: 'active', act: 'game', at: serverTimestamp() }));
  await assertSucceeds(set(ref(db(A), `presence/${A}/connections/c2`), true));
  await assertSucceeds(set(ref(db(A), `presence/${A}/connections/c4`), { state: 'away', act: '', at: serverTimestamp() }));
  await assertFails(set(ref(db(A), `presence/${A}/connections/c3`), { state: 'uyuyor', at: serverTimestamp() }));
  await assertFails(set(ref(db(A), `presence/${A}/connections/c3`), { state: 'away', act: '<script>', at: serverTimestamp() }));
  await assertSucceeds(update(ref(db(A), `presence/${A}`), { dnd: true, hide: true }));
  await assertFails(update(ref(db(B), `presence/${A}`), { dnd: null }));
});

test('hızlı sevgi: 10 sn bekleme kuralla zorunlu, gönderen sahte olamaz, geçmiş değiştirilemez', async () => {
  const love = (who, id) => update(ref(db(who), 'love'), { [`events/${id}`]: { from: who, emoji: '❤️', text: 'Seni seviyorum', at: serverTimestamp() }, [`last/${who}`]: serverTimestamp() });
  await assertSucceeds(love(A, 'e1'));
  await assertFails(love(A, 'e2'), 'hemen ikinci gönderim reddedilir');
  await assertSucceeds(love(B, 'e3'), 'karşı tarafın süresi ayrı');
  await assertFails(set(ref(db(A), 'love/events/e4'), { from: A, emoji: '❤️', text: 'x', at: serverTimestamp() }), 'bekleme kaydı olmadan gönderilemez');
  await assertFails(update(ref(db(A), 'love'), { 'events/e5': { from: B, emoji: '❤️', text: 'sahte', at: serverTimestamp() }, [`last/${A}`]: serverTimestamp() }));
  await assertFails(set(ref(db(A), 'love/events/e1'), null), 'geçmiş silinemez');
  await seed(`love/last/${A}`, Date.now() - 11000);
  await assertSucceeds(love(A, 'e6'));
  await assertSucceeds(set(ref(db(A), `love/custom/${A}/c1`), { emoji: '🌹', text: 'Gülüm' }));
  await assertFails(set(ref(db(A), `love/custom/${B}/c1`), { emoji: '🌹', text: 'Gülüm' }));
  await assertSucceeds(set(ref(db(B), `love/seen/${B}`), Date.now()));
  await assertFails(set(ref(db(B), `love/seen/${B}`), 5));
  await assertFails(get(ref(db(X), 'love/events')));
});

// ---------------- 2.0 oyunları: mühürlü cevap, gizli tahta, çizim ----------------
const session = (game, extra = {}) => ({ game, players: { [A]: true, [B]: true }, host: A, status: 'active', round: 1, state: { drawer: A, turnNo: 1 }, createdAt: 1, updatedAt: 1, ...extra });

test('yeni oyun kimlikleri kabul edilir, bilinmeyen reddedilir', async () => {
  for (const g of ['who-more', 'guess-me', 'would-you', 'word-chain', 'battleship', 'connect4', 'draw-guess', 'secret-answer', 'couple-quiz']) {
    await assertSucceeds(set(ref(db(A), `games/invitations/i-${g}`), { from: A, to: B, game: g, status: 'pending', createdAt: serverTimestamp() }));
  }
  await assertFails(set(ref(db(A), 'games/invitations/i-x'), { from: A, to: B, game: 'poker', status: 'pending', createdAt: serverTimestamp() }));
});

test('mühürlü cevap: karşı taraf kendi cevabını yazmadan OKUYAMAZ, sonradan değiştirilemez', async () => {
  await seed('games/sessions/s1', session('secret-answer'));
  await assertSucceeds(set(ref(db(A), `games/sealed/s1/r1q0/${A}`), 'Benim cevabım'));
  await assertFails(set(ref(db(A), `games/sealed/s1/r1q0/${B}`), 'sahte'));
  await assertFails(get(ref(db(B), `games/sealed/s1/r1q0/${A}`)));
  await assertFails(get(ref(db(B), 'games/sealed/s1')));
  await assertFails(get(ref(db(B), 'games')));
  await assertSucceeds(set(ref(db(B), `games/sealed/s1/r1q0/${B}`), 'Onun cevabı'));
  await assertSucceeds(get(ref(db(B), `games/sealed/s1/r1q0/${A}`)));
  await assertFails(set(ref(db(A), `games/sealed/s1/r1q0/${A}`), 'değiştirdim'));
  await assertFails(get(ref(db(X), `games/sealed/s1/r1q0/${A}`)));
  await assertFails(set(ref(db(A), `games/sealed/s1/kotu/${A}`), 'x'));
});

test('mühürlü cevap: oyun bitmeden silinemez; bitince oyuncu temizler', async () => {
  await seed('games/sessions/s2', session('who-more'));
  await set(ref(db(A), `games/sealed/s2/r1q0/${A}`), 'x');
  await assertFails(remove(ref(db(A), 'games/sealed/s2')));
  await seed('games/sessions/s2/status', 'finished');
  await assertSucceeds(remove(ref(db(A), 'games/sealed/s2')));
});

test('amiral battı: gemi konumlarını yalnızca sahibi okur', async () => {
  await seed('games/sessions/s3', session('battleship'));
  await assertSucceeds(set(ref(db(A), `games/private/s3/${A}`), { v: '{"ships":[]}' }));
  await assertFails(get(ref(db(B), `games/private/s3/${A}`)));
  await assertFails(get(ref(db(B), 'games/private/s3')));
  await assertFails(set(ref(db(B), `games/private/s3/${A}`), { v: 'x' }));
  await assertSucceeds(get(ref(db(A), `games/private/s3/${A}`)));
  await assertFails(set(ref(db(A), `games/private/yok/${A}`), { v: 'x' }));
  await assertFails(set(ref(db(A), `games/private/s3/${A}`), { v: 'x', extra: 1 }));
});

test('çizim: yalnızca o turun çizeni koordinat ekler; oyuncular okur', async () => {
  await seed('games/sessions/s4', session('draw-guess'));
  const stroke = { c: '#E56B75', w: 9, p: '10,10 50,60 90,90' };
  await assertSucceeds(set(ref(db(A), 'games/draw/s4/t1/k1'), stroke));
  await assertFails(set(ref(db(B), 'games/draw/s4/t1/k2'), stroke));
  await assertFails(set(ref(db(A), 'games/draw/s4/t2/k3'), stroke));
  await assertFails(set(ref(db(A), 'games/draw/s4/t1/k4'), { ...stroke, c: 'red' }));
  await assertFails(set(ref(db(A), 'games/draw/s4/t1/k1'), stroke));
  await assertSucceeds(get(ref(db(B), 'games/draw/s4')));
  await assertFails(get(ref(db(X), 'games/draw/s4')));
  await assertSucceeds(remove(ref(db(A), 'games/draw/s4/t1')));
});

test('oyun içi tepki: yalnızca kendi adına', async () => {
  await seed('games/sessions/s5', session('connect4'));
  await assertSucceeds(set(ref(db(A), `games/sessions/s5/react/${A}`), { e: '😍', at: serverTimestamp() }));
  await assertFails(set(ref(db(A), `games/sessions/s5/react/${B}`), { e: '😡', at: serverTimestamp() }));
});

test('her oyunun gerçek başlangıç durumu oturum kurallarınca kabul edilir', async () => {
  await import('../unit/_browser-stub.mjs');
  const { GAMES } = await import('../../js/games/registry.js');
  let checked = 0;
  for (const g of GAMES) {
    let state;
    try {
      const mod = (await import(`../../js/games/${g.id}.js`)).default;
      state = await mod.create({ players: [A, B], host: A, prev: null });
    } catch { continue; } // ağ/veritabanı verisi gerektiren oyunlar (ör. soru bankası, çift testi) burada atlanır
    await assertSucceeds(set(ref(db(B), `games/sessions/s-${g.id}`), {
      game: g.id, players: { [A]: true, [B]: true }, host: A, status: 'active', round: 1, state,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    checked++;
  }
  assert.ok(checked >= 12, `yalnızca ${checked} oyun denetlendi`);
});
