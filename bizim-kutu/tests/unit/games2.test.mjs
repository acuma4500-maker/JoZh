// 2.0 Aşama 5: yeni oyunların saf mantığı
import './_browser-stub.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import connect4, { dropRow, findFour, applyDrop, emptyGrid, COLS, ROWS } from '../../js/games/connect4.js';
import { checkWord, nextLetter, normalizeWord } from '../../js/games/word-chain.js';
import { randomFleet, validFleet, answerShot, auditShots, fleetText, commitOf, FLEET, TOTAL } from '../../js/games/battleship.js';
import { encodePoints, decodePoints, normalizeGuess, maskOf } from '../../js/games/draw-guess.js';
import { buildQuiz, dateDistractors } from '../../js/games/couple-quiz.js';
import { judgeGuess, pickGuessMe } from '../../js/games/guess-me.js';
import { pickWhoMore } from '../../js/games/who-more.js';
import { pickWouldYou } from '../../js/games/would-you.js';
import { bothAnswered, harmonyPct, sealedKey } from '../../js/games/sealed.js';
import { WHO_MORE, WOULD_YOU, GUESS_ME, DRAW_WORDS } from '../../js/games/pair-data.js';
import { GAMES } from '../../js/games/registry.js';
import { GAME_IDS } from '../../js/utils/validation.js';
import { readFileSync } from 'node:fs';

const A = 'pt0Kmbc9rqdJekFyvA1wLItUnxw1', B = 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1';
const P = [A, B];

test('oyun listesi: 16 oyun, kimlikler doğrulama ve RTDB kurallarıyla aynı', () => {
  assert.equal(GAMES.length, 16);
  assert.deepEqual([...GAMES.map((g) => g.id)].sort(), [...GAME_IDS].sort());
  const rules = readFileSync(new URL('../../firebase/database.rules.json', import.meta.url), 'utf8');
  for (const id of GAME_IDS) assert.ok(rules.includes(`|${id}|`) || rules.includes(`(${id}|`) || rules.includes(`|${id})`), id);
  for (const g of GAMES) assert.ok(Array.isArray(g.howTo) && g.howTo.length, `${g.id} nasıl oynanır`);
});

test('soru havuzları: Kim Daha Çok ≥100, Hangisini Seçerdin ≥100, tekrar yok', () => {
  assert.ok(WHO_MORE.length >= 100 && WOULD_YOU.length >= 100);
  assert.equal(new Set(WHO_MORE).size, WHO_MORE.length);
  assert.equal(new Set(WOULD_YOU.map((x) => x.join('|'))).size, WOULD_YOU.length);
  assert.ok(GUESS_ME.every((q) => q.o.length === 4));
  assert.ok(DRAW_WORDS.length >= 100);
  assert.equal(new Set(pickWhoMore()).size, 10);
  assert.equal(new Set(pickWouldYou()).size, 10);
  assert.equal(new Set(pickGuessMe()).size, 8);
});

test('Dört Bir Yana: düşme, yatay/dikey/çapraz kazanma, dolu sütun', () => {
  let s = connect4.create({ players: P, host: A, prev: null });
  assert.equal(s.grid.length, COLS * ROWS);
  assert.equal(dropRow(s.grid, 0), ROWS - 1);
  assert.equal(applyDrop(s, B, 0, P), null, 'sırası olmayan oynayamaz');
  for (const [u, c] of [[A, 0], [B, 0], [A, 1], [B, 1], [A, 2], [B, 2]]) s = applyDrop(s, u, c, P);
  s = applyDrop(s, A, 3, P);
  assert.equal(s.winner, A);
  assert.equal(s.line.split(',').length, 4);
  // dikey
  let g = emptyGrid();
  for (let r = 2; r < 6; r++) g = g.slice(0, r * COLS + 4) + 'O' + g.slice(r * COLS + 5);
  assert.ok(findFour(g));
  // çapraz
  g = emptyGrid();
  for (let k = 0; k < 4; k++) { const i = (5 - k) * COLS + k; g = g.slice(0, i) + 'X' + g.slice(i + 1); }
  assert.ok(findFour(g));
  // dolu sütun
  let full = connect4.create({ players: P, host: A, prev: null });
  for (let k = 0; k < ROWS; k++) full = applyDrop(full, full.turn, 6, P);
  assert.equal(applyDrop(full, full.turn, 6, P), null);
});

test('Dört Bir Yana: tahta dolarsa berabere', () => {
  // Kazanansız dolu tahta deseni (sütun çiftleri dönüşümlü)
  let s = connect4.create({ players: P, host: A, prev: null });
  const order = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6];
  for (const c of order) { const n = applyDrop(s, s.turn, c, P); assert.ok(n, `sütun ${c}`); s = n; if (s.winner) break; }
  assert.equal(s.winner, 'draw');
});

test('Kelime Zinciri: Türkçe harfler, son harf kuralı, ğ istisnası, tekrar yasağı', () => {
  assert.equal(normalizeWord('  İZMİR '), 'izmir');
  assert.equal(nextLetter('dağ'), 'a');
  assert.equal(nextLetter('kalem'), 'm');
  assert.ok(checkWord('elma', []).ok);
  assert.ok(checkWord('armut', [{ w: 'elma' }]).ok);
  assert.ok(!checkWord('kiraz', [{ w: 'elma' }]).ok);
  assert.ok(!checkWord('elma', [{ w: 'şişe' }, { w: 'elma' }]).ok, 'tekrar');
  assert.ok(!checkWord('a', []).ok);
  assert.ok(!checkWord('hello1', []).ok);
  assert.ok(!checkWord('iki kelime', []).ok);
  assert.ok(checkWord('ağaç', [{ w: 'dağ' }]).ok, 'dağ → a');
  assert.ok(checkWord('çiçek', [{ w: 'ağaç' }]).ok);
  assert.ok(checkWord('Işık', [{ w: 'arı' }]).ok);
});

test('Amiral Battı: geçerli rastgele filo, cevaplar, batırma, denetim, taahhüt', async () => {
  for (let i = 0; i < 30; i++) assert.ok(validFleet(randomFleet()));
  const ships = [[0, 1, 2, 3], [16, 24, 32], [20, 21, 22], [50, 51], [62, 63]];
  assert.ok(validFleet(ships));
  assert.ok(!validFleet([[0, 1, 2, 3], [3, 11, 19], [20, 21, 22], [50, 51], [62, 63]]), 'çakışma');
  assert.ok(!validFleet([[0, 1, 2, 4], [16, 24, 32], [20, 21, 22], [50, 51], [62, 63]]), 'kopuk');
  assert.ok(!validFleet([[6, 7, 8, 9], [16, 24, 32], [20, 21, 22], [50, 51], [62, 63]]), 'satır taşması');
  assert.equal(FLEET.reduce((a, b) => a + b), TOTAL);
  assert.deepEqual(answerShot(ships, {}, 5), { r: 'm', sunk: 0 });
  assert.deepEqual(answerShot(ships, {}, 50), { r: 'h', sunk: 0 });
  assert.deepEqual(answerShot(ships, { 50: 'h' }, 51), { r: 'h', sunk: 2 });
  assert.ok(auditShots(ships, { x: 'x', 50: 'h', 5: 'm', 7: 'p' }));
  assert.ok(!auditShots(ships, { 50: 'm' }), 'isabeti ıska diye bildirmek yakalanır');
  const h1 = await commitOf(ships, 'n1');
  assert.equal(h1, await commitOf(ships.map((s) => [...s].reverse()), 'n1'));
  assert.notEqual(h1, await commitOf(ships, 'n2'));
  assert.equal(fleetText(ships).split('|').length, 5);
});

test('Çiz ve Tahmin Et: koordinat sıkıştırma, sınırlar, tahmin karşılaştırma', () => {
  const enc = encodePoints([[0, 0], [1, 1], [10, 10], [2000, -5]]);
  assert.equal(enc, '0,0 10,10 1000,0');
  assert.deepEqual(decodePoints(enc), [[0, 0], [10, 10], [1000, 0]]);
  assert.equal(encodePoints([[5, 5]]), '5,5 5,5', 'tek dokunuş nokta olarak çizilir');
  assert.deepEqual(decodePoints('1,2 x,3 4,5'), [[1, 2], [4, 5]]);
  assert.equal(normalizeGuess('  KEDİ '), 'kedi');
  assert.equal(normalizeGuess('IŞIK'), 'ışık');
  assert.equal(maskOf('kardan adam'), '_ _ _ _ _ _   _ _ _ _');
});

test('Çift Bilgi Yarışması: yalnızca kayıtlı bilgilerden soru, doğru seçenek kayıttaki değer', () => {
  let seed = 7; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const data = {
    fieldLabels: [['color', 'En sevdiği renk'], ['food', 'En sevdiği yemek'], ['city', 'Doğduğu şehir'], ['song', 'Şarkısı']],
    about: { [A]: { fields: { color: 'Mavi', food: 'Mantı', city: 'Ankara', song: 'X' } }, [B]: { fields: { color: 'Pembe', food: 'Sushi', city: 'İzmir', song: '' } } },
    memories: [
      { title: 'İlk kahve', date: '2026-08-22', place: 'Moda' }, { title: 'Sinema', date: '2026-09-05', place: 'Kadıköy' },
      { title: 'Kar', date: '2026-11-30', place: 'Uludağ' }, { title: 'Piknik', date: '2026-10-10', place: 'Emirgan' },
    ],
    timeline: [], plans: [],
  };
  const qs = buildQuiz(data, P, rand, 50);
  assert.ok(qs.length >= 8);
  for (const q of qs) {
    assert.equal(q.o.length, 4);
    assert.equal(new Set(q.o).size, 4);
    assert.ok(q.c >= 0 && q.c < 4);
  }
  const color = qs.find((q) => q.q.includes('renk') && q.q.startsWith('Cuma'));
  if (color) assert.equal(color.o[color.c], 'Mavi');
  const kahve = qs.find((q) => q.q.includes('İlk kahve') && q.q.includes('nerede'));
  assert.equal(kahve.o[kahve.c], 'Moda');
  // Boş alanlardan soru üretilmez
  assert.ok(!qs.some((q) => q.o.includes('')));
  // Hiç kayıt yoksa yalnızca bilinen tek tarih (başlangıç) kalır
  assert.equal(buildQuiz({ fieldLabels: [], about: {}, memories: [] }, P, rand).length, 1);
  const d = dateDistractors('2026-08-22', [], rand);
  assert.equal(d.length, 3);
  assert.ok(!d.includes('2026-08-22'));
});

test('mühürlü oyun yardımcıları ve Beni Tahmin Et puanı', () => {
  assert.equal(sealedKey(2, 5), 'r2q5');
  assert.match(sealedKey(1, 0), /^r[0-9]{1,4}q[0-9]{1,3}$/);
  assert.ok(bothAnswered({ [A]: true, [B]: true }, P));
  assert.ok(!bothAnswered({ [A]: true }, P));
  assert.equal(harmonyPct([{ match: true }, { match: false }, { match: true }, { match: true }]), 75);
  assert.equal(harmonyPct([]), 0);
  assert.deepEqual(judgeGuess({ [A]: '2', [B]: '2' }, A, P), { match: true, points: { [B]: 1 } });
  assert.deepEqual(judgeGuess({ [A]: '2', [B]: '1' }, A, P), { match: false, points: { [B]: 0 } });
  assert.deepEqual(judgeGuess({ [A]: '-', [B]: '-' }, A, P), { match: false, points: { [B]: 0 } });
});
