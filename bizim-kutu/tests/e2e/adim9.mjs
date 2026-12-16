// Uçtan uca test: iki gerçek tarayıcı (Cuma & İlayda) + Firebase Emülatörleri (Auth, Firestore, RTDB).
// Çalıştırma: npm run test:e2e   (firebase emulators:exec içinde çalışır; ayrıntı README'de)
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
// Playwright yerel ya da global kurulumdan yüklenir.
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(`${execSync('npm root -g').toString().trim()}/playwright`); } })();
const { chromium, devices } = pw;
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const A = 'pt0Kmbc9rqdJekFyvA1wLItUnxw1', B = 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1';
const PINS = { cuma: '0111', ilayda: '2222' }; // test PIN'leri (gerçekleri değil)
const PORT = 5174;
const BASE = `http://127.0.0.1:${PORT}/?emulator`;
const SHOTS = process.env.SHOTS_DIR || '';
const results = [];
let failures = 0;
const live = {};

async function step(name, fn) {
  // Hata ayıklama için yalnızca bazı adımlar: ONLY="PIN ile giri|Hızlı sevgi"
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return;
  const t0 = Date.now();
  // Önceki adımdan açık kalmış pencere varsa kapat (bir adımın hatası diğerlerini zincirleme düşürmesin)
  for (const pg of Object.values(live)) {
    for (let i = 0; i < 3 && await pg.locator('.modal-backdrop:not(.modal-backdrop--out)').count().catch(() => 0); i++) { await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(250); }
  }
  try { await fn(); results.push(`✅ ${name} (${Date.now() - t0} ms)`); }
  catch (e) { failures++; if (SHOTS) for (const [n, pg] of Object.entries(live)) await pg.screenshot({ path: `${SHOTS}/fail-${failures}-${n}.png` }).catch(() => {}); results.push(`❌ ${name}\n     ${String(e.message).split('\n').slice(0, Number(process.env.ERRLINES || 4)).join('\n     ')}`); }
  console.log(results.at(-1));
}

async function seed() {
  // Temiz başlangıç + emülatöre test PIN'lerini (secrets/pins) yerleştir
  await fetch('http://127.0.0.1:9099/emulator/v1/projects/jozh-love/accounts', { method: 'DELETE' });
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/jozh-love/databases/(default)/documents', { method: 'DELETE' });
  const pins = { [A]: Number(PINS.cuma), [B]: Number(PINS.ilayda) }; // konsoldaki gibi sayı
  await fetch('http://127.0.0.1:9000/.json?ns=jozh-love-default-rtdb', { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ secrets: { pins } }) });
  const r = await fetch('http://127.0.0.1:8080/v1/projects/jozh-love/databases/(default)/documents/secrets/pins', {
    method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { [A]: { integerValue: String(Number(PINS.cuma)) }, [B]: { stringValue: PINS.ilayda }, vault: { stringValue: '“4444”' } } }), // konsoldaki gibi eğik tırnaklı
  });
  if (!r.ok) throw new Error('secrets yazılamadı: ' + await r.text());
}

async function firestoreDocs(path) {
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/jozh-love/databases/(default)/documents/${path}`, { headers: { Authorization: 'Bearer owner' } });
  return r.json();
}

const server = spawn(process.execPath, [fileURLToPath(new URL('../../tools/serve.mjs', import.meta.url)), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const browser = await chromium.launch();
const errors = [];
async function newUser(device) {
  const ctx = await browser.newContext({ ...device, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  await ctx.addInitScript({ path: fileURLToPath(new URL('./fake-youtube.js', import.meta.url)) });
  // Hata baloncuklarını (toast--error) konsola yaz: başarısız adımın nedeni raporda görünsün.
  await ctx.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
      if (n.classList?.contains('toast--error')) console.warn(`HATA-BALONU: ${n.textContent}`);
    }))).observe(document.body, { childList: true, subtree: true }));
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on('console', (m) => { if (m.text().startsWith('HATA-BALONU')) errors.push(`${new Date().toISOString().slice(11, 19)} ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/permission|PERMISSION|ERR_|Failed to load resource|WebChannel|transport errored/i.test(m.text())) errors.push(`console: ${m.text()}`); });
  return { ctx, page };
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

async function enterPin(page, pin) {
  for (const d of pin) await page.locator('.pin-key', { hasText: d }).first().click();
}
async function login(page, who, { pin, expectError } = {}) {
  await page.goto(`${BASE}#/home`);
  await page.locator('.pin-pad').waitFor();
  await enterPin(page, pin || PINS[who]);
  if (expectError) { await page.locator('.auth-hint', { hasText: expectError }).waitFor({ timeout: 15000 }); return; }
  await page.locator('.hero').waitFor({ timeout: 20000 });
}
const go = (page, hash) => page.evaluate((h) => { location.hash = h; }, hash);

try {
  await seed();
  const cuma = await newUser(devices['iPhone 13']);
  const ilayda = await newUser(devices['Pixel 5']);
  const third = await newUser({ viewport: { width: 1280, height: 800 } });
  Object.assign(live, { cuma: cuma.page, ilayda: ilayda.page });
  await step('Adım 9: yanlış PIN engelleniyor', async () => {
    await login(third.page, 'x', { pin: '9999', expectError: 'PIN hatalı' });
    assert.equal(await third.page.locator('.shell').count(), 0);
  });
  await step('Çift dokunuş: aynı rakama hızlı iki dokunuş iki rakam girer, yakınlaştırma olmaz', async () => {
    const phone = await newUser(devices['iPhone 13']);
    const p = phone.page;
    await p.goto(`${BASE}#/home`);
    await p.locator('.pin-pad').waitFor();
    const key = p.locator('.pin-key', { hasText: '2' }).first();
    const scale0 = await p.evaluate(() => window.visualViewport?.scale || 1);
    await key.tap(); await key.tap();
    await p.waitForTimeout(150);
    assert.equal(await p.locator('.pin-dot.is-filled').count(), 2, 'iki rakam girilmeli');
    assert.equal(await p.evaluate(() => window.visualViewport?.scale || 1), scale0, 'yakınlaştırma olmamalı');
    assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).touchAction), 'pan-x pan-y');
    await phone.ctx.close();
  });

  await step('Adım 9: Cuma PIN ile giriyor, ana sayfa açılıyor', async () => { await login(cuma.page, 'cuma'); });
  await step('Adım 9: İlayda PIN ile giriyor', async () => { await login(ilayda.page, 'ilayda'); });
  await step('Adım 9: menüde Ana Sayfa, Sohbet, İzle, Oyunlar, Ortak Alan; tüm bölümler açık', async () => {
    const labels = await cuma.page.locator('.tab:visible .tab__label').allInnerTexts();
    assert.deepEqual(labels, ['Ana Sayfa', 'Sohbet', 'İzle', 'Oyunlar', 'Ortak Alan']);
    // artık tüm bölümler açık
    await go(cuma.page, '#/home');
  });
  await step('Adım 9: sayaç ve çevrim içi durum', async () => {
    await cuma.page.locator('.counter-days__num').waitFor();
    await cuma.page.locator('.partner-chip__sub', { hasText: 'Çevrim içi' }).waitFor({ timeout: 10000 });
    await cuma.page.locator('.home-card__quote').waitFor();
    await shot(cuma.page, 'adim1-home');
  });
  await step('5. Sohbet: mesaj anlık iletiliyor + yazıyor göstergesi', async () => {
    await go(cuma.page, '#/chat'); await go(ilayda.page, '#/home');
    await cuma.page.locator('.composer__input').waitFor();
    await cuma.page.fill('.composer__input', 'Günaydın sevgilim ☀️');
    await cuma.page.click('.composer__send');
    await ilayda.page.locator('.home-card__text', { hasText: 'Günaydın sevgilim' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.tab .badge:not([hidden])').first().waitFor({ timeout: 5000 });
    await go(ilayda.page, '#/chat');
    await ilayda.page.locator('.msg--them .msg__text', { hasText: 'Günaydın sevgilim' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.composer__input').type('Sana da güna', { delay: 30 });
    await cuma.page.locator('.chat-head__status.is-typing').waitFor({ timeout: 8000 });
  });

  await step('Sohbet: okunmamış mesaj ayırıcısı ve sohbet ilk okunmamış mesajda açılıyor', async () => {
    await go(ilayda.page, '#/home');
    await ilayda.page.waitForTimeout(400);
    for (const t of ['Okunmamış bir', 'Okunmamış iki']) {
      await cuma.page.fill('.composer__input', t);
      await cuma.page.click('.composer__send');
      await cuma.page.locator('.msg--me .msg__text', { hasText: t }).waitFor({ timeout: 8000 });
    }
    await cuma.page.waitForTimeout(600);
    await go(ilayda.page, '#/chat');
    await ilayda.page.locator('.unread-sep', { hasText: '2 okunmamış mesaj' }).waitFor({ timeout: 10000 });
    const after = await ilayda.page.locator('.unread-sep ~ .msg .msg__text').allInnerTexts();
    assert.deepEqual(after.slice(0, 2), ['Okunmamış bir', 'Okunmamış iki']);
  });

  await step('6. Görüldü bilgisi: İlayda okuyunca Cuma\'da çift pembe tik', async () => {
    await cuma.page.locator('.msg--me .tick--read').last().waitFor({ timeout: 10000 });
    await ilayda.page.fill('.composer__input', 'Sana da günaydın 💕');
    await ilayda.page.locator('.composer__send').click();
    await cuma.page.locator('.msg--them .msg__text', { hasText: 'Sana da günaydın' }).waitFor({ timeout: 10000 });
    await shot(cuma.page, '02-chat-cuma');
  });

  await step('XSS: HTML içeren mesaj metin olarak gösterilir, çalıştırılmaz', async () => {
    await cuma.page.fill('.composer__input', '<img src=x onerror="window.__xss=1"><b>kalın</b>');
    await cuma.page.click('.composer__send');
    await ilayda.page.locator('.msg__text', { hasText: '<b>kalın</b>' }).waitFor({ timeout: 10000 });
    assert.equal(await ilayda.page.evaluate(() => window.__xss), undefined);
    assert.equal(await ilayda.page.locator('.msg__text img, .msg__text b').count(), 0);
  });

  await step('Sohbet: mesaj silme iki tarafta da "silindi" olur; boş mesaj gönderilemez', async () => {
    await cuma.page.locator('.msg--me .msg__bubble').last().click({ button: 'right' });
    await cuma.page.getByRole('button', { name: 'Herkesten sil' }).click();
    await cuma.page.getByRole('button', { name: 'Sil', exact: true }).click();
    await ilayda.page.locator('.msg--deleted', { hasText: 'Bu mesaj silindi' }).waitFor({ timeout: 10000 });
    await cuma.page.fill('.composer__input', '    ');
    assert.equal(await cuma.page.locator('.composer__send').isDisabled(), true);
  });

  await step('Yazıyor göstergesi yazmaya devam ettikçe kesintisiz kalıyor', async () => {
    await go(cuma.page, '#/chat'); await go(ilayda.page, '#/chat');
    await ilayda.page.locator('.composer__input').fill('');
    await ilayda.page.locator('.composer__input').click();
    const samples = [];
    const sampler = (async () => { for (let i = 0; i < 26; i++) { await cuma.page.waitForTimeout(500); samples.push(await cuma.page.locator('.chat-head__status').innerText()); } })();
    // Düşünerek yazma: kelimeler arasında 4 sn duraklama
    for (const word of ['seni ', 'çok ', 'seviyorum']) { await ilayda.page.keyboard.type(word, { delay: 120 }); await ilayda.page.waitForTimeout(4000); }
    await sampler;
    console.log('    durumlar:', samples.join(' | '));
    assert.ok(samples.slice(2, 24).every((t) => t === 'yazıyor…'), 'duraklamalarla yazarken de "yazıyor…" sürmeli');
    // Gönderince hemen kalkmalı
    await ilayda.page.locator('.composer__send').click();
    await cuma.page.locator('.chat-head__status:not(.is-typing)').waitFor({ timeout: 3000 });
  });

  await step('Klavye düzeni: üst bar sabit, klavye açıkken alt menü gizli, yazı kutusu görünür', async () => {
    await go(cuma.page, '#/chat');
    await cuma.page.locator('.composer__input').waitFor();
    const top0 = (await cuma.page.locator('.topbar').boundingBox()).y;
    // Klavyeyi taklit: görünen alan 400px'e düşer
    await cuma.page.evaluate(() => { document.activeElement?.blur(); window.__vvTest = { height: 400 }; });
    await cuma.page.locator('.composer__input').focus();
    await cuma.page.waitForTimeout(500);
    const top1 = (await cuma.page.locator('.topbar').boundingBox()).y;
    assert.equal(top1, top0, 'üst bar yerinde kalmalı');
    assert.equal(await cuma.page.locator('.tabbar').isVisible(), false, 'alt menü gizlenmeli');
    const comp = await cuma.page.locator('.composer').boundingBox();
    assert.ok(comp.y + comp.height <= 400 + 1, `yazı kutusu görünen alanda olmalı (${comp.y + comp.height})`);
    await shot(cuma.page, 'kb-open-chat');
    await cuma.page.evaluate(() => { delete window.__vvTest; document.activeElement.blur(); });
    await cuma.page.waitForTimeout(600);
    assert.equal(await cuma.page.locator('.tabbar').isVisible(), true);
    await shot(cuma.page, 'kb-closed-chat');
    // sayfa (belge) hiç kaymamalı; yalnızca orta alan kayar
    assert.equal(await cuma.page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1), true, 'belge kaymamalı');
    await go(cuma.page, '#/home');
    await cuma.page.locator('.hero').waitFor();
    await cuma.page.waitForTimeout(300);
    const active = await cuma.page.locator('.tab.is-active .tab__label').allInnerTexts();
    assert.deepEqual(active, ['Ana Sayfa'], 'yalnızca Ana Sayfa seçili olmalı');
    await shot(cuma.page, 'home-layout');
  });

  const menuOn = async (page, sel, text) => {
    await page.locator(`${sel} .msg__bubble`, { hasText: text }).last().click({ button: 'right' });
    await page.locator('.modal-backdrop:not(.modal-backdrop--out) .action-list').waitFor({ timeout: 5000 });
  };

  await step('Sohbet 2.0: yanıtla, tepki ve düzenleme iki tarafta senkron', async () => {
    await go(cuma.page, '#/chat'); await go(ilayda.page, '#/chat');
    await cuma.page.locator('.composer__input').fill('Bugün film izleyelim mi?');
    await cuma.page.click('.composer__send');
    await ilayda.page.locator('.msg--them .msg__text', { hasText: 'Bugün film izleyelim mi?' }).waitFor({ timeout: 10000 });
    // İlayda yanıtlıyor
    await menuOn(ilayda.page, '.msg--them', 'Bugün film izleyelim mi?');
    await ilayda.page.getByRole('button', { name: 'Yanıtla' }).click();
    await ilayda.page.locator('.composer-ctx', { hasText: 'yanıtlanıyor' }).waitFor();
    await ilayda.page.locator('.composer__input').fill('Olur 🍿');
    await ilayda.page.click('.composer__send');
    await cuma.page.locator('.msg--them', { hasText: 'Olur 🍿' }).locator('.msg__quote', { hasText: 'Bugün film izleyelim mi?' }).waitFor({ timeout: 10000 });
    // İlayda tepki veriyor → Cuma görüyor
    await menuOn(ilayda.page, '.msg--them', 'Bugün film izleyelim mi?');
    await ilayda.page.getByRole('button', { name: '❤️ tepkisi' }).click();
    await cuma.page.locator('.msg--me', { hasText: 'Bugün film izleyelim mi?' }).locator('.react-chip', { hasText: '❤️' }).waitFor({ timeout: 10000 });
    // Cuma düzenliyor → İlayda "düzenlendi" görüyor
    await menuOn(cuma.page, '.msg--me', 'Bugün film izleyelim mi?');
    await cuma.page.getByRole('button', { name: 'Düzenle' }).click();
    assert.equal(await cuma.page.locator('.composer__input').inputValue(), 'Bugün film izleyelim mi?');
    await cuma.page.locator('.composer__input').fill('Bugün dizi izleyelim mi?');
    await cuma.page.click('.composer__send');
    await ilayda.page.locator('.msg--them', { hasText: 'Bugün dizi izleyelim mi?' }).locator('.msg__edited').waitFor({ timeout: 10000 });
    assert.equal(await cuma.page.locator('.composer__input').inputValue(), '', 'düzenleme sonrası yazı alanı boş');
  });

  await step('Sohbet 2.0: sabitle, ara, favori, benden sil, taslak', async () => {
    await menuOn(cuma.page, '.msg--me', 'Bugün dizi izleyelim mi?');
    await cuma.page.getByRole('button', { name: 'Sabitle' }).click();
    await ilayda.page.locator('.pinbar:not([hidden])', { hasText: 'Bugün dizi izleyelim mi?' }).waitFor({ timeout: 10000 });
    // arama
    await ilayda.page.getByRole('button', { name: 'Sohbette ara' }).click();
    await ilayda.page.getByLabel('Aranacak kelime').fill('dizi');
    await ilayda.page.locator('.search-hit mark', { hasText: 'dizi' }).first().waitFor({ timeout: 10000 });
    await ilayda.page.locator('.search-hit').first().click();
    await ilayda.page.locator('.msg--flash').waitFor({ timeout: 5000 });
    // favori (yalnızca bende)
    await menuOn(ilayda.page, '.msg--them', 'Bugün dizi izleyelim mi?');
    await ilayda.page.getByRole('button', { name: 'Favorilere ekle' }).click();
    await ilayda.page.locator('.msg--them', { hasText: 'Bugün dizi izleyelim mi?' }).locator('.msg__fav').waitFor({ timeout: 8000 });
    assert.equal(await cuma.page.locator('.msg__fav').count(), 0, 'favori karşı tarafta görünmez');
    // benden sil: yalnızca İlayda'dan kalkar
    await menuOn(ilayda.page, '.msg--me', 'Olur 🍿');
    await ilayda.page.getByRole('button', { name: 'Benden sil' }).click();
    await ilayda.page.getByRole('button', { name: 'Benden sil', exact: true }).last().click();
    await ilayda.page.locator('.msg--me .msg__text', { hasText: 'Olur 🍿' }).waitFor({ state: 'detached', timeout: 8000 });
    await cuma.page.locator('.msg--them .msg__text', { hasText: 'Olur 🍿' }).waitFor({ timeout: 3000 });
    // taslak: sayfadan çıkıp dönünce yazı yerinde
    await ilayda.page.locator('.composer__input').fill('yarım kalan taslak');
    await go(ilayda.page, '#/home'); await ilayda.page.locator('.home-grid').waitFor();
    await go(ilayda.page, '#/chat');
    await ilayda.page.waitForFunction(() => document.querySelector('.composer__input')?.value === 'yarım kalan taslak', null, { timeout: 5000 });
    await ilayda.page.locator('.composer__input').fill('');
    // sabitlemeyi kaldır
    await cuma.page.getByRole('button', { name: 'Sabitlemeyi kaldır' }).click();
    await ilayda.page.locator('.pinbar').waitFor({ state: 'hidden', timeout: 8000 });
  });

  await step('Hızlı sevgi: buton → karşı tarafta animasyon; bekleme süresi; geçmiş', async () => {
    await go(cuma.page, '#/home'); await go(ilayda.page, '#/home');
    await cuma.page.locator('.love-btn', { hasText: 'Seni özledim' }).click();
    await ilayda.page.locator('.love-overlay .love-card__text', { hasText: 'Seni özledim' }).waitFor({ timeout: 10000 });
    await ilayda.page.getByRole('button', { name: 'Teşekkürler ❤️' }).click();
    await ilayda.page.locator('.love-overlay').waitFor({ state: 'detached', timeout: 5000 });
    await cuma.page.waitForTimeout(1300);
    await cuma.page.locator('.love-btn', { hasText: 'Aklımdasın' }).click();
    await cuma.page.locator('.toast', { hasText: 'Biraz bekle' }).waitFor({ timeout: 5000 });
    await ilayda.page.getByRole('button', { name: '🕒 Geçmiş' }).click();
    await ilayda.page.locator('.love-history__item', { hasText: 'Seni özledim' }).waitFor({ timeout: 8000 });
    await ilayda.page.keyboard.press('Escape');
  });

  await step('Ana sayfa: yıl/ay/gün sayacı; kartları gizle ve sırala (kişiye özel)', async () => {
    await cuma.page.locator('.ymd').waitFor();
    await cuma.page.locator('.hero__note', { hasText: '00.00' }).waitFor();
    await cuma.page.getByRole('button', { name: '✏️ Ana sayfayı düzenle' }).click();
    await cuma.page.locator('.card-editor__row', { hasText: 'Günlük sevgi mesajı' }).locator('input').uncheck();
    await cuma.page.getByRole('button', { name: 'Kaydet' }).click();
    await cuma.page.locator('[data-card="dailyLove"]').waitFor({ state: 'detached', timeout: 5000 });
    assert.ok(await ilayda.page.locator('[data-card="dailyLove"]').count() === 1, 'İlayda\'nın ana sayfası değişmez');
    await cuma.page.getByRole('button', { name: '✏️ Ana sayfayı düzenle' }).click();
    await cuma.page.getByRole('button', { name: 'Sıfırla' }).click();
    await cuma.page.getByRole('button', { name: 'Sıfırla' }).last().click();
    await cuma.page.getByRole('button', { name: 'Kaydet' }).click();
    await cuma.page.locator('[data-card="dailyLove"]').waitFor({ timeout: 5000 });
  });

  await step('Çevrim içi: rahatsız etmeyin ve oyun aktivitesi karşı tarafta görünür', async () => {
    await go(ilayda.page, '#/profile');
    const dnd = ilayda.page.locator('.switch-row', { hasText: 'Rahatsız etmeyin' });
    await dnd.locator('.switch').click();
    await ilayda.page.waitForFunction(() => [...document.querySelectorAll('.switch-row')].find((r) => r.textContent.includes('Rahatsız etmeyin'))?.querySelector('input').checked === true);
    await cuma.page.locator('.presence-card', { hasText: 'İlayda' }).locator('small', { hasText: 'Rahatsız etmeyin' }).waitFor({ timeout: 10000 });
    await dnd.locator('.switch').click();
    await cuma.page.locator('.presence-card', { hasText: 'İlayda' }).locator('small', { hasText: 'Çevrim içi' }).waitFor({ timeout: 10000 });
    await go(ilayda.page, '#/home');
  });

  await step('9. Anı defteri: ekleme (Cuma) → İlayda görür → düzenleme (İlayda) → Cuma görür', async () => {
    await go(cuma.page, '#/memories'); await go(ilayda.page, '#/memories');
    await cuma.page.getByRole('button', { name: 'Anı ekle' }).click();
    await cuma.page.fill('.modal input.input:not([type=date])', 'İlk kahvemiz');
    await cuma.page.fill('.modal input[type=date]', '2026-08-22');
    await cuma.page.fill('.modal textarea', 'Moda sahilinde, rüzgârlı bir akşam.');
    await cuma.page.click('.modal button[type=submit]');
    await ilayda.page.locator('.timeline__item .card__title', { hasText: 'İlk kahvemiz' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.timeline__item').first().getByRole('button', { name: 'Düzenle' }).click();
    await ilayda.page.fill('.modal input.input:not([type=date])', 'İlk kahvemiz ☕');
    await ilayda.page.click('.modal button[type=submit]');
    await cuma.page.locator('.timeline__item .card__title', { hasText: 'İlk kahvemiz ☕' }).waitFor({ timeout: 10000 });
    await cuma.page.locator('.card__meta', { hasText: 'İlayda düzenledi' }).waitFor({ timeout: 10000 });
    await shot(cuma.page, '03-memories');
  });

  await step('Bildirim: İlayda\'ya "Yeni anı" bildirimi düştü ve okundu yapılabiliyor', async () => {
    await go(ilayda.page, '#/notifications');
    await ilayda.page.locator('.notif.is-unread', { hasText: 'Yeni anı' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.notif.is-unread', { hasText: 'Yeni anı' }).getByRole('button', { name: 'Okundu işaretle' }).click();
    await ilayda.page.locator('.notif:not(.is-unread)', { hasText: 'Yeni anı' }).waitFor({ timeout: 10000 });
  });

  await step('Bildirimler: zil rozeti, görev bildirimi, tümünü okundu yap, kendime bildirim yok', async () => {
    await go(cuma.page, '#/tasks');
    await cuma.page.getByRole('tab', { name: /Yapılacaklar/ }).click();
    await cuma.page.getByRole('button', { name: 'Görev ekle' }).first().click();
    await cuma.page.fill('.modal input.input >> nth=0', 'Çiçek al');
    await cuma.page.click('.modal button[type=submit]');
    await go(ilayda.page, '#/home');
    await ilayda.page.locator('.bell .badge:not([hidden])').waitFor({ timeout: 10000 });
    await go(ilayda.page, '#/notifications');
    await ilayda.page.locator('.notif.is-unread', { hasText: 'Yeni görev: Çiçek al' }).waitFor({ timeout: 10000 });
    await ilayda.page.getByRole('button', { name: /Tümünü okundu yap/ }).click();
    await ilayda.page.locator('.notif.is-unread').first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
    assert.equal(await ilayda.page.locator('.notif.is-unread:not([href])').count(), 0, 'okunmamış Firestore bildirimi kalmamalı');
    await go(cuma.page, '#/notifications');
    assert.equal(await cuma.page.locator('.notif', { hasText: 'Çiçek al' }).count(), 0, 'gönderen kendi bildirimini görmemeli');
    await shot(ilayda.page, 'adim6-notifs');
  });

  await step('Anı defteri: ana sayfada "Son anı" kartı, silme iki tarafta, tarih sırası', async () => {
    await go(ilayda.page, '#/home');
    await ilayda.page.locator('.home-card', { hasText: 'Son anı' }).locator('.home-card__text', { hasText: 'İlk kahvemiz' }).waitFor({ timeout: 10000 });
    await go(cuma.page, '#/memories'); await go(ilayda.page, '#/memories');
    await cuma.page.getByRole('button', { name: 'Anı ekle' }).click();
    await cuma.page.fill('.modal input.input:not([type=date])', 'Silinecek anı');
    await cuma.page.fill('.modal input[type=date]', '2026-09-01');
    await cuma.page.click('.modal button[type=submit]');
    await ilayda.page.locator('.timeline__item .card__title', { hasText: 'Silinecek anı' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.timeline__item', { hasText: 'Silinecek anı' }).getByRole('button', { name: 'Sil' }).click();
    await ilayda.page.getByRole('button', { name: 'Sil', exact: true }).last().click();
    await cuma.page.locator('.timeline__item .card__title', { hasText: 'Silinecek anı' }).waitFor({ state: 'detached', timeout: 10000 });
    await cuma.page.getByRole('button', { name: 'Anı ekle' }).click();
    await cuma.page.fill('.modal input.input:not([type=date])', 'Eylül yürüyüşü');
    await cuma.page.fill('.modal input[type=date]', '2026-09-10');
    await cuma.page.click('.modal button[type=submit]');
    await cuma.page.locator('.timeline__item .card__title', { hasText: 'Eylül yürüyüşü' }).waitFor();
    const titles = await cuma.page.locator('.timeline__item .card__title').allInnerTexts();
    assert.deepEqual(titles, ['Eylül yürüyüşü', 'İlk kahvemiz ☕']);
    await shot(cuma.page, 'adim3-memories');
  });

  await step('11. Görevler iki cihazda güncelleniyor (ekle → tamamla)', async () => {
    await go(cuma.page, '#/tasks'); await go(ilayda.page, '#/tasks');
    await cuma.page.getByRole('button', { name: 'Görev ekle' }).first().click();
    await cuma.page.fill('.modal input.input >> nth=0', 'Hafta sonu piknik');
    await cuma.page.fill('.modal input[type=date]', '2026-12-05');
    await cuma.page.click('.modal button[type=submit]');
    await ilayda.page.locator('.task .card__title', { hasText: 'Hafta sonu piknik' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.task', { hasText: 'Hafta sonu piknik' }).locator('.task-check').click();
    await cuma.page.locator('.task .card__title', { hasText: 'Hafta sonu piknik' }).waitFor({ state: 'detached', timeout: 10000 });
    await cuma.page.getByRole('tab', { name: /Tamamlananlar/ }).click();
    await cuma.page.locator('.task--done', { hasText: 'İlayda tamamladı' }).waitFor({ timeout: 10000 });
  });

  const PASS = 'İlkKahvemiz@Moda2026';
  await step('Görevler: son tarihli görev ana sayfada "Yaklaşan görev", geri alma, silme', async () => {
    await go(cuma.page, '#/tasks'); await go(ilayda.page, '#/tasks');
    await cuma.page.getByRole('tab', { name: /Yapılacaklar/ }).click();
    await cuma.page.getByRole('button', { name: 'Görev ekle' }).first().click();
    await cuma.page.fill('.modal input.input >> nth=0', 'Sinema bileti al');
    await cuma.page.fill('.modal input[type=date]', '2026-11-28');
    await cuma.page.locator('.modal select >> nth=0').selectOption('high');
    await cuma.page.click('.modal button[type=submit]');
    await ilayda.page.locator('.task .card__title', { hasText: 'Sinema bileti al' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.task', { hasText: 'Sinema bileti al' }).locator('.pill', { hasText: 'Yüksek' }).waitFor();
    await go(ilayda.page, '#/home');
    await ilayda.page.locator('.home-card', { hasText: 'Yaklaşan yapılacaklar' }).locator('.home-card__text', { hasText: 'Sinema bileti al' }).waitFor({ timeout: 10000 });
    // tamamla → geri al
    await cuma.page.locator('.task', { hasText: 'Sinema bileti al' }).locator('.task-check').click();
    await cuma.page.getByRole('tab', { name: /Tamamlananlar/ }).click();
    await cuma.page.locator('.task--done', { hasText: 'Sinema bileti al' }).locator('.task-check').click();
    await cuma.page.getByRole('tab', { name: /Yapılacaklar/ }).click();
    await cuma.page.locator('.task:not(.task--done) .card__title', { hasText: 'Sinema bileti al' }).waitFor({ timeout: 10000 });
    // sil
    await cuma.page.locator('.task', { hasText: 'Sinema bileti al' }).getByRole('button', { name: 'Sil' }).click();
    await cuma.page.getByRole('button', { name: 'Sil', exact: true }).last().click();
    await cuma.page.locator('.task .card__title', { hasText: 'Sinema bileti al' }).waitFor({ state: 'detached', timeout: 10000 });
    await shot(cuma.page, 'adim4-tasks');
  });

  await step('Mobil menü: Yapılacaklar "Ortak Alan" menüsünden açılıyor', async () => {
    await go(cuma.page, '#/more');
    await cuma.page.locator('.more-item', { hasText: 'Yapılacaklar' }).click();
    await cuma.page.locator('.page-title', { hasText: 'Yapılacaklar' }).waitFor();
  });

  await step('10. Film listesi senkronize; "İzledik" ile İzlediklerimiz\'e taşınır', async () => {
    await go(cuma.page, '#/movies'); await go(ilayda.page, '#/movies');
    await cuma.page.getByRole('button', { name: 'Ekle', exact: true }).click();
    await cuma.page.fill('.modal input.input >> nth=0', 'Amélie');
    await cuma.page.fill('.modal input[list=genre-list]', 'Romantik');
    await cuma.page.click('.modal button[type=submit]');
    await ilayda.page.locator('.movie .card__title', { hasText: 'Amélie' }).waitFor({ timeout: 10000 });
    await ilayda.page.getByRole('button', { name: '✅ İzledik' }).click();
    await cuma.page.locator('.movie .card__title', { hasText: 'Amélie' }).waitFor({ state: 'detached', timeout: 10000 });
    await cuma.page.getByRole('tab', { name: /İzlediklerimiz/ }).click();
    await cuma.page.locator('.movie .card__title', { hasText: 'Amélie' }).waitFor({ timeout: 10000 });
  });

  await step('Filmler: favori, puan + ortak yorum, ana sayfada "İzlenecek", silme', async () => {
    await go(cuma.page, '#/movies'); await go(ilayda.page, '#/movies');
    await cuma.page.getByRole('tab', { name: /İzlemek istediklerimiz/ }).click();
    await ilayda.page.getByRole('tab', { name: /İzlemek istediklerimiz/ }).click();
    await cuma.page.locator('.page-head').getByRole('button', { name: 'Ekle' }).click();
    await cuma.page.fill('.modal input.input >> nth=0', 'Gilmore Girls');
    await cuma.page.locator('.modal select').first().selectOption('dizi');
    await cuma.page.click('.modal button[type=submit]');
    await ilayda.page.locator('.movie .card__title', { hasText: 'Gilmore Girls' }).waitFor({ timeout: 10000 });
    await go(ilayda.page, '#/home');
    await ilayda.page.locator('.home-card', { hasText: 'İzlenecek' }).locator('.home-card__text', { hasText: 'Gilmore Girls' }).waitFor({ timeout: 10000 });
    // favori
    await cuma.page.locator('.movie', { hasText: 'Gilmore Girls' }).getByRole('button', { name: 'Favorilere ekle' }).click();
    await cuma.page.getByRole('tab', { name: /Favorilerimiz/ }).click();
    await cuma.page.locator('.movie .card__title', { hasText: 'Gilmore Girls' }).waitFor({ timeout: 10000 });
    // puan + yorum
    await cuma.page.locator('.movie', { hasText: 'Gilmore Girls' }).getByRole('button', { name: 'Düzenle' }).click();
    await cuma.page.getByRole('radio', { name: '4 yıldız' }).click();
    await cuma.page.locator('.modal textarea').last().fill('Sonbahar dizisi 🍂');
    await cuma.page.click('.modal button[type=submit]');
    await go(ilayda.page, '#/movies');
    await ilayda.page.getByRole('tab', { name: /Favorilerimiz/ }).click();
    await ilayda.page.locator('.movie__comment', { hasText: 'Sonbahar dizisi' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.movie', { hasText: 'Gilmore Girls' }).locator('.star.is-on').nth(3).waitFor();
    await shot(ilayda.page, 'adim5-movies');
    // sil
    await ilayda.page.locator('.movie', { hasText: 'Gilmore Girls' }).getByRole('button', { name: 'Sil' }).click();
    await ilayda.page.getByRole('button', { name: 'Sil', exact: true }).last().click();
    await cuma.page.locator('.movie .card__title', { hasText: 'Gilmore Girls' }).waitFor({ state: 'detached', timeout: 10000 });
  });

  const VAULT = '4444'; // test kasa PIN'i (gerçeği değil)
  const vaultPin = async (page, pin) => { for (const d of pin) await page.locator('.vault-locked .pin-key', { hasText: d }).first().click(); };
  await step('12. Özel kasa: PIN ile açılır, notlar şifreli saklanır', async () => {
    await go(cuma.page, '#/vault');
    await cuma.page.locator('.vault-locked .pin-pad').waitFor({ timeout: 10000 });
    await vaultPin(cuma.page, '1234');
    await cuma.page.locator('.vault-locked .auth-hint', { hasText: 'PIN hatalı' }).waitFor({ timeout: 15000 });
    await vaultPin(cuma.page, VAULT);
    await cuma.page.getByRole('button', { name: 'Gizli not' }).waitFor({ timeout: 20000 });
    await cuma.page.getByRole('button', { name: 'Gizli not' }).click();
    await cuma.page.fill('.modal input.input', 'Sürpriz planı');
    await cuma.page.fill('.modal textarea', 'Yıldönümünde Kapadokya balonu 🎈');
    await cuma.page.click('.modal button[type=submit]');
    await cuma.page.locator('.vault-note .card__title', { hasText: 'Sürpriz planı' }).waitFor({ timeout: 10000 });
    const raw = JSON.stringify(await firestoreDocs('couples/main/vaultNotes'));
    assert.ok(raw.includes('"ct"'), 'şifreli belge var');
    assert.ok(!/Sürpriz|Kapadokya|balonu/.test(raw), 'sunucuda düz metin olmamalı');
    await shot(cuma.page, '04-vault-open');
  });

  await step('12b. Kasa: İlayda yanlış PIN ile açamaz, doğru PIN ile notu okur; kilitle → yeniden PIN', async () => {
    await go(ilayda.page, '#/vault');
    await ilayda.page.locator('.vault-locked .pin-pad').waitFor({ timeout: 10000 });
    await vaultPin(ilayda.page, '9876');
    await ilayda.page.locator('.vault-locked .auth-hint', { hasText: /PIN hatalı\. 9 deneme/ }).waitFor({ timeout: 15000 });
    assert.equal(await ilayda.page.locator('.vault-note').count(), 0);
    await vaultPin(ilayda.page, VAULT);
    await ilayda.page.locator('.vault-note .card__text', { hasText: 'Kapadokya balonu' }).waitFor({ timeout: 20000 });
    await ilayda.page.getByRole('button', { name: 'Kilitle' }).click();
    await ilayda.page.locator('.vault-locked').waitFor();
    assert.equal(await ilayda.page.locator('.vault-note').count(), 0, 'kilitliyken notlar DOM\'da olmamalı');
    await vaultPin(ilayda.page, VAULT);
    await ilayda.page.locator('.vault-note .card__text', { hasText: 'Kapadokya balonu' }).waitFor({ timeout: 20000 });
  });

  const yt = (page, fn) => page.evaluate(fn);
  const ytState = (page) => page.evaluate(() => window.__yt?.getPlayerState?.());
  const ytTime = (page) => page.evaluate(() => window.__yt?.getCurrentTime?.() ?? -1);
  await step('İzle 1: link yapıştırılınca video iki tarafta açılıyor, son izlenenlere ekleniyor', async () => {
    await go(cuma.page, '#/watch'); await go(ilayda.page, '#/watch');
    await cuma.page.locator('.watch-form input').fill('https://youtu.be/dQw4w9WgXcQ?si=paylas');
    await cuma.page.locator('.watch-form button').click();
    await cuma.page.locator('.fake-yt', { hasText: 'dQw4w9WgXcQ' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.fake-yt', { hasText: 'dQw4w9WgXcQ' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.watch-history__item', { hasText: 'Test videosu dQw4w9WgXcQ' }).waitFor({ timeout: 15000 });
  });
  const ctl = async (page, name) => {
    if (!(await page.locator('.watch-player.show-controls').count())) await page.locator('.wctl').click({ position: { x: 12, y: 12 } });
    await page.locator('.wctl__row').getByRole('button', { name }).click();
  };
  await step('İzle 2: kendi oynatıcımız — biri oynatınca diğerinde de oynuyor; durdurunca duruyor; konumlar aynı', async () => {
    await cuma.page.waitForTimeout(800);
    assert.equal(await cuma.page.locator('.watch-player__frame').evaluate((e) => getComputedStyle(e).pointerEvents), 'none', 'YouTube düğmeleri kapalı');
    await cuma.page.locator('.wctl__big').click();
    await ilayda.page.waitForFunction(() => window.__yt?.getPlayerState() === 1, null, { timeout: 8000 });
    await ilayda.page.waitForTimeout(2500);
    await ctl(ilayda.page, 'Durdur');
    await cuma.page.waitForFunction(() => window.__yt?.getPlayerState() === 2, null, { timeout: 8000 });
    await cuma.page.waitForTimeout(800);
    const [a, b] = [await ytTime(cuma.page), await ytTime(ilayda.page)];
    assert.ok(a > 1.5 && Math.abs(a - b) < 1.5, `konumlar yakın olmalı (${a.toFixed(2)} / ${b.toFixed(2)})`);
    await cuma.page.locator('.wctl__time', { hasText: '/ 10:00' }).waitFor();
  });
  await step('İzle 3: sarma çubuğu ve 10 sn ileri diğer tarafa yansıyor', async () => {
    await cuma.page.locator('.wctl__seek').fill('120');
    await ilayda.page.waitForFunction(() => Math.abs(window.__yt.getCurrentTime() - 120) < 1.5, null, { timeout: 8000 });
    await ctl(ilayda.page, '10 saniye ileri');
    await cuma.page.waitForFunction(() => Math.abs(window.__yt.getCurrentTime() - 130) < 1.5, null, { timeout: 8000 });
    await ctl(cuma.page, 'Sesi kapat');
    assert.equal(await cuma.page.evaluate(() => window.__yt.isMuted()), true);
    assert.equal(await ilayda.page.evaluate(() => window.__yt.isMuted()), false, 'ses her cihazda ayrı');
  });
  await step('İzle 4: emoji ve mesaj sohbete düşüyor, iki ekranda da uçuşuyor; tam ekranda da görünüyor', async () => {
    await ilayda.page.locator('.watch-react', { hasText: '❤️' }).click();
    await cuma.page.locator('.reaction-float', { hasText: '❤️' }).waitFor({ timeout: 8000 });
    await ilayda.page.locator('.reaction-float', { hasText: '❤️' }).waitFor({ timeout: 8000 });
    await cuma.page.locator('.wchat__msg.is-emoji', { hasText: '❤️' }).waitFor({ timeout: 8000 });
    await cuma.page.locator('.wchat__form input').fill('Bu kısım çok güzel 😍');
    await cuma.page.locator('.wchat__form button').click();
    await ilayda.page.locator('.wchat__msg', { hasText: 'Bu kısım çok güzel' }).waitFor({ timeout: 8000 });
    await cuma.page.locator('.wchat__msg.is-mine', { hasText: 'Bu kısım çok güzel' }).waitFor();
    // tam ekran: emoji çubuğu ve gelen mesajlar videonun üstünde
    await ctl(cuma.page, 'Tam ekran');
    await cuma.page.locator('.watch-player.is-fs').waitFor();
    await ilayda.page.locator('.wchat__form input').fill('Tam ekranda görüyor musun?');
    await ilayda.page.locator('.wchat__form button').click();
    await cuma.page.locator('.watch-msg-float', { hasText: 'Tam ekranda görüyor musun' }).waitFor({ timeout: 8000 });
    await cuma.page.locator('.watch-fs-react__btn', { hasText: '🔥' }).click();
    await ilayda.page.locator('.reaction-float', { hasText: '🔥' }).waitFor({ timeout: 8000 });
    await shot(cuma.page, '10b-watch-fs');
    await ctl(cuma.page, 'Tam ekrandan çık');
    await cuma.page.locator('.watch-player.is-fs').waitFor({ state: 'detached' });
  });
  await step('İzle 5: biri sayfadan çıkınca video iki tarafta da duruyor ve tek başına oynatılamıyor', async () => {
    await yt(cuma.page, () => window.__yt.playVideo());
    await ilayda.page.waitForFunction(() => window.__yt?.getPlayerState() === 1, null, { timeout: 8000 });
    await go(ilayda.page, '#/home');
    await cuma.page.waitForFunction(() => window.__yt?.getPlayerState() === 2, null, { timeout: 8000 });
    await cuma.page.locator('.watch-overlay', { hasText: 'İlayda bekleniyor' }).waitFor({ timeout: 8000 });
    await yt(cuma.page, () => window.__yt.playVideo());
    await cuma.page.waitForTimeout(600);
    assert.equal(await ytState(cuma.page), 2, 'partner yokken oynamamalı');
  });
  await step('İzle 6: başka sayfadayken partner video açınca "birlikte izlemek istiyor" bildirimi', async () => {
    await cuma.page.locator('.watch-form input').fill('https://www.youtube.com/watch?v=9bZkp7q19f0');
    await cuma.page.locator('.watch-form button').click();
    await ilayda.page.locator('.toast', { hasText: 'birlikte izlemek istiyor' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.toast', { hasText: 'birlikte izlemek istiyor' }).getByRole('button', { name: 'Aç' }).click();
    await ilayda.page.locator('.fake-yt', { hasText: '9bZkp7q19f0' }).waitFor({ timeout: 10000 });
    await cuma.page.locator('.watch-overlay').waitFor({ state: 'hidden', timeout: 8000 });
    await shot(cuma.page, '10-watch');
  });
  await step('İzle 7: "şu an izleniyor" satırı sağa kaydırılınca "Videoyu kapat" çıkıyor; video iki tarafta da kapanıyor', async () => {
    const row = cuma.page.locator('.watch-history__item.is-current');
    await row.waitFor({ timeout: 10000 });
    await cuma.page.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 12000 }); // bildirim balonları kapansın
    await row.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await cuma.page.waitForTimeout(700);
    const box = await row.boundingBox();
    // Gerçek parmak hareketi (dokunmatik olaylar)
    const cdp = await cuma.ctx.newCDPSession(cuma.page);
    const y = box.y + box.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 20, y }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + 20 + i * 18, y: y + 1 }] }); await cuma.page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cuma.page.waitForTimeout(300);
    await cuma.page.locator('.swipe.is-open .swipe__action', { hasText: 'Videoyu kapat' }).click();
    await ilayda.page.locator('.watch-player').waitFor({ state: 'hidden', timeout: 8000 });
    await cuma.page.locator('.watch-player').waitFor({ state: 'hidden', timeout: 8000 });
    assert.equal(await ilayda.page.locator('.fake-yt').count(), 0, 'oynatıcı kaldırıldı');
    await ilayda.page.locator('.watch-history__item', { hasText: '9bZkp7q19f0' }).waitFor({ state: 'detached', timeout: 8000 });
    await ilayda.page.locator('.watch-history__item', { hasText: 'dQw4w9WgXcQ' }).waitFor();
    // eski bir videoyu listeden dokunarak yeniden aç
    await ilayda.page.locator('.watch-history__item', { hasText: 'dQw4w9WgXcQ' }).click();
    await cuma.page.locator('.fake-yt', { hasText: 'dQw4w9WgXcQ' }).waitFor({ timeout: 10000 });
  });

  await step('13. Oyun daveti karşı tarafa ulaşıyor ve kabul ediliyor', async () => {
    await go(cuma.page, '#/games'); await go(ilayda.page, '#/games');
    await cuma.page.locator('.game-card', { hasText: 'XOX' }).getByRole('button', { name: 'Davet et' }).click();
    await ilayda.page.locator('.invite--in', { hasText: 'XOX' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.invite--in').getByRole('button', { name: 'Kabul et' }).click();
    await ilayda.page.locator('.xox').waitFor({ timeout: 10000 });
    await cuma.page.locator('.xox').waitFor({ timeout: 10000 });
  });

  await step('14. XOX hamleleri senkron; sıra dışı hamle yok; kazanan ve skor', async () => {
    const cell = (p, i) => p.locator('.xox__cell').nth(i);
    assert.equal(await cell(ilayda.page, 0).isDisabled(), true, 'İlayda\'nın sırası değil');
    await cell(cuma.page, 0).click();  await ilayda.page.locator('.xox__cell.is-x').first().waitFor();
    await cell(ilayda.page, 3).click(); await cuma.page.locator('.xox__cell.is-o').first().waitFor();
    await cell(cuma.page, 1).click();  await ilayda.page.locator('.xox__cell.is-x >> nth=1').waitFor();
    await cell(ilayda.page, 4).click(); await cuma.page.locator('.xox__cell.is-o >> nth=1').waitFor();
    await cell(cuma.page, 2).click();
    await cuma.page.locator('.result__title', { hasText: 'Kazandın' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.result__title', { hasText: 'Cuma kazandı' }).waitFor({ timeout: 10000 });
    await shot(ilayda.page, '05-xox-result');
    await ilayda.page.getByRole('button', { name: 'Tekrar oyna' }).click();
    await cuma.page.getByRole('button', { name: /Kabul et, tekrar oyna/ }).click();
    await cuma.page.locator('.play-overlay[hidden]').waitFor({ state: 'attached', timeout: 10000 });
    await ilayda.page.locator('.turn-banner.is-mine').waitFor({ timeout: 10000 }); // rövanşta İlayda başlar
    await go(cuma.page, '#/games');
    await cuma.page.locator('.game-card', { hasText: 'XOX' }).locator('.game-card__score', { hasText: 'Cuma 1' }).waitFor({ timeout: 10000 });
    // Sonuç tam bir kez işlenir: oyun geçmişinde tek özet kaydı, skor yalnızca 1
    const rest = async (p) => (await fetch(`http://127.0.0.1:9000/${p}.json?ns=jozh-love-default-rtdb`, { headers: { Authorization: 'Bearer owner' } })).json();
    const hist = Object.values((await rest('games/history')) || {}).filter((x) => x.game === 'xox');
    assert.equal(hist.length, 1, 'XOX için tek geçmiş kaydı');
    assert.equal((await rest('games/scores/xox'))?.pt0Kmbc9rqdJekFyvA1wLItUnxw1, 1, 'skor bir kez artmalı');
  });

  async function startGame(name) {
    await go(cuma.page, '#/games'); await go(ilayda.page, '#/games');
    // Önceki oyundan kalan bildirim baloncukları alttaki kartın düğmesini örtebilir: kaybolmalarını bekle.
    await cuma.page.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 10000 }).catch(() => {});
    await cuma.page.locator('.game-card', { has: cuma.page.locator('.game-card__name', { hasText: name }) }).getByRole('button', { name: 'Davet et' }).click();
    await ilayda.page.locator('.invite--in', { hasText: name }).getByRole('button', { name: 'Kabul et' }).click({ timeout: 10000 });
    await ilayda.page.locator('.play-head').waitFor({ timeout: 10000 });
    await cuma.page.locator('.play-head').waitFor({ timeout: 10000 });
  }

  await step('15a. Hafıza oyunu: aynı tahta, çevrilen kart iki tarafta görünür', async () => {
    await startGame('Hafıza Oyunu');
    await cuma.page.locator('.mcard').nth(15).waitFor();
    assert.equal(await cuma.page.locator('.mcard').count(), 16);
    await cuma.page.locator('.mcard').nth(0).click();
    await ilayda.page.locator('.mcard.is-up').first().waitFor({ timeout: 8000 });
    const symC = await cuma.page.locator('.mcard').nth(0).locator('.mcard__front').innerText();
    const symI = await ilayda.page.locator('.mcard').nth(0).locator('.mcard__front').innerText();
    assert.equal(symC, symI);
    await cuma.page.locator('.mcard').nth(1).click();
    await ilayda.page.waitForFunction(() => document.querySelectorAll('.mcard.is-up').length === 2 || document.querySelector('.turn-banner.is-mine'), null, { timeout: 8000 });
    await shot(ilayda.page, '06-memory');
  });

  await step('15b. Birbirimizi tanıyoruz: gizli cevap → açılış → puanlama', async () => {
    await startGame('Ne Kadar Tanıyoruz');
    await cuma.page.getByRole('button', { name: /Favoriler/ }).click();
    await cuma.page.locator('.answer-form input').fill('Mantı');
    await cuma.page.locator('.answer-form button').click();
    await ilayda.page.locator('.answer-form input').fill('Mantı');
    await ilayda.page.locator('.answer-form button').click();
    await cuma.page.getByRole('button', { name: /Bildi/ }).click({ timeout: 10000 });
    await ilayda.page.locator('.score-mini', { hasText: 'İlayda 2' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.round-info', { hasText: 'Tur 2/6' }).waitFor();
  });

  await step('15c. Doğruluk mu Cesaret mi: seçim ve tamamlama senkron', async () => {
    await startGame('Doğruluk');
    await cuma.page.locator('.td-choice--truth').click();
    await ilayda.page.locator('.td-card--truth').waitFor({ timeout: 8000 });
    await cuma.page.locator('.td form textarea').fill('Seni ilk gördüğüm an 💘');
    await cuma.page.getByRole('button', { name: /Tamamladım/ }).click();
    await ilayda.page.locator('.td-history__answer', { hasText: 'Seni ilk gördüğüm an' }).waitFor({ timeout: 8000 });
    await ilayda.page.locator('.td-choice--dare').waitFor();
  });

  await step('15d. Emojiyle anlat: ipucu, doğru tahmin otomatik algılanır', async () => {
    await startGame('Emojiyle Anlat');
    await cuma.page.getByPlaceholder(/kendi kelimeni yaz/).fill('Aslan Kral');
    // Klavyeden emoji yaz: harfler atılır, emojiler kalır; hazır emojiler de eklenebilir
    const emo = cuma.page.getByLabel('Emojiler', { exact: true });
    await emo.fill('🦁 aslan 🎞️');
    assert.equal(await emo.inputValue(), '🦁🎞️');
    await cuma.page.locator('.emoji-grid__item', { hasText: '👑' }).first().click();
    assert.equal(await emo.inputValue(), '🦁🎞️👑');
    await cuma.page.getByRole('button', { name: 'İpucunu gönder' }).click();
    await ilayda.page.locator('.emoji-clue', { hasText: '🦁🎞️👑' }).waitFor({ timeout: 8000 });
    const fb = JSON.stringify(await (await fetch('http://127.0.0.1:9000/games/sessions.json?ns=jozh-love-default-rtdb', { headers: { Authorization: 'Bearer owner' } })).json());
    assert.ok(!/Aslan Kral/i.test(fb), 'gizli kelime veritabanında düz metin olmamalı');
    await ilayda.page.locator('.answer-form input').fill('aslan kral');
    await ilayda.page.locator('.answer-form button').click({ timeout: 8000 }).catch(async (e) => {
      const info = await ilayda.page.evaluate(() => {
        const b = document.querySelector('.answer-form button'); const r = b.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { rect: [r.x, r.y, r.width, r.height], vh: innerHeight, top: top?.outerHTML.slice(0, 200), disabled: b.disabled, toasts: document.getElementById('toasts')?.innerText };
      });
      throw new Error('tahmin butonu tıklanamadı: ' + JSON.stringify(info) + ' ' + String(e.message).split('\n').slice(-4).join(' | '));
    });
    await ilayda.page.locator('.notice', { hasText: 'Bildi' }).waitFor({ timeout: 10000 });
    await cuma.page.locator('.notice', { hasText: 'Aslan Kral' }).waitFor({ timeout: 10000 });
  });

  await step('15e. Birlikte hikâye: sırayla cümle, kaydet, önceki hikâyelerde görün', async () => {
    await startGame('Birlikte Hikâye');
    await cuma.page.locator('.story-input').fill('Valizi açtığımızda içinden bir harita çıktı.');
    await cuma.page.getByRole('button', { name: /Cümleyi ekle/ }).click();
    await ilayda.page.locator('.story-input').fill('Haritada kırmızı bir kalp, sahilimizi gösteriyordu.');
    await ilayda.page.getByRole('button', { name: /Cümleyi ekle/ }).click();
    await cuma.page.locator('.story-line', { hasText: 'kırmızı bir kalp' }).waitFor({ timeout: 8000 });
    await cuma.page.locator('.story-title').fill('Kayıp valiz');
    await cuma.page.locator('.story-title').blur();
    await cuma.page.waitForTimeout(400);
    await cuma.page.getByRole('button', { name: /tamamla ve kaydet/ }).click();
    await ilayda.page.locator('.result__title', { hasText: 'kaydedildi' }).waitFor({ timeout: 10000 });
    await go(ilayda.page, '#/stories');
    await ilayda.page.locator('.story-card .card__title', { hasText: 'Kayıp valiz' }).waitFor({ timeout: 10000 });
  });

  await step('15f. Soru Cevap: soru, gizli cevaplar, açılış, geçmiş ve sayaç', async () => {
    await startGame('Soru Cevap');
    await cuma.page.locator('.chip', { hasText: 'Romantik' }).click();
    await cuma.page.locator('.qa form textarea').waitFor({ timeout: 8000 });
    await cuma.page.locator('.qa form textarea').fill('Gün batımında sahilde');
    await cuma.page.getByRole('button', { name: 'Gizlice gönder' }).click();
    await ilayda.page.locator('.qa form textarea').fill('Kar yağarken şömine başında');
    const v = await ilayda.page.locator('.qa form textarea').inputValue();
    assert.equal(v, 'Kar yağarken şömine başında', 'İlayda textarea değeri');
    await ilayda.page.getByRole('button', { name: 'Gizlice gönder' }).click();
    // Cuma önce cevapladıysa ara "gönderildi" notu atlanıp doğrudan açılışa geçilebilir: ikisi de geçerli.
    await ilayda.page.locator('.qa .notice--ok').or(ilayda.page.locator('.qa', { hasText: 'Gün batımında sahilde' })).first().waitFor({ timeout: 8000 }).catch(async () => { throw new Error('İlayda commit görünmedi; toast: ' + await ilayda.page.locator('#toasts').innerText()); });
    await cuma.page.locator('.reveal-card', { hasText: 'şömine' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.reveal-card', { hasText: 'Gün batımında' }).waitFor({ timeout: 10000 });
    await cuma.page.locator('.qa-count strong', { hasText: '1' }).waitFor({ timeout: 10000 });
    await cuma.page.locator('.qa-history__item').first().click();
    await cuma.page.locator('.qa-history__item', { hasText: 'şömine' }).waitFor({ timeout: 10000 });
    await shot(cuma.page, '07-questions');
  });

  await step('İstatistik: Daha menüsünde Hikâyelerimiz yerine İstatistiklerimiz; süre, mesaj ve oyun sayıları', async () => {
    await go(cuma.page, '#/more');
    await cuma.page.locator('.more-item', { hasText: 'İstatistiklerimiz' }).waitFor();
    assert.equal(await cuma.page.locator('.more-item', { hasText: 'Hikâyelerimiz' }).count(), 0, 'Hikâyelerimiz menüden kalktı');
    await cuma.page.locator('.more-item', { hasText: 'İstatistiklerimiz' }).click();
    await cuma.page.locator('.stats-hero__big').waitFor({ timeout: 10000 });
    // sayaç dakikada bir yazar; sayfadan çıkınca (arka plana alınınca) da yazar
    await cuma.page.waitForFunction(() => document.querySelectorAll('.stats-bar').length > 0, null, { timeout: 70000 });
    let raw = {};
    for (let i = 0; i < 40; i++) {
      raw = await (await fetch('http://127.0.0.1:9000/stats.json?ns=jozh-love-default-rtdb', { headers: { Authorization: 'Bearer owner' } })).json() || {};
      if (raw.time?.[A]?.chat > 0 && raw.time?.[A]?.games > 0 && raw.time?.[B]) break;
      await cuma.page.waitForTimeout(2000);
    }
    assert.ok(raw.time?.[A]?.chat > 0 && raw.time?.[A]?.games > 0 && raw.time?.[B], 'iki kişinin sohbet ve oyun süresi sayıldı ' + JSON.stringify(raw));
    await cuma.page.locator('.stats-tile', { hasText: 'Toplam mesaj' }).locator('b', { hasText: /^[1-9]/ }).waitFor({ timeout: 10000 });
    await cuma.page.locator('.stats-tile', { hasText: 'Biten oyun' }).locator('b', { hasText: /^[1-9]/ }).waitFor({ timeout: 10000 });
    await cuma.page.locator('.stats-tile', { hasText: 'Anı' }).first().locator('b', { hasText: /^\d/ }).waitFor({ timeout: 10000 });
    await shot(cuma.page, '11-stats');
  });

  // ================= 2.0 Aşama 4–6 =================
  const isoIn = (days) => { const d = new Date(Date.now() + days * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const modalField = (page, label) => page.locator('.modal').getByLabel(label, { exact: true });

  await step('Ortak Alan: takvim etkinliği bir tarafta eklenir, diğerinde "Yaklaşan"da görünür', async () => {
    await go(cuma.page, '#/calendar'); await go(ilayda.page, '#/calendar');
    await cuma.page.getByRole('button', { name: 'Etkinlik ekle' }).first().click();
    await modalField(cuma.page, 'Başlık').fill('Yılbaşı yemeği');
    await modalField(cuma.page, 'Tarih').fill(isoIn(8));
    await modalField(cuma.page, 'Saat').fill('20:00');
    await cuma.page.locator('.modal button[type=submit]').click();
    await ilayda.page.getByRole('tab', { name: /Yaklaşan/ }).click();
    await ilayda.page.locator('.ev', { hasText: 'Yılbaşı yemeği' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.ev', { hasText: 'Yılbaşı yemeği' }).locator('.ev__when', { hasText: '8 gün sonra' }).waitFor();
    await shot(ilayda.page, '20-calendar');
  });

  await step('Mektup: tarihli mektup alıcıda kilitli (sunucu kuralı); hemen açılan mektup okunur', async () => {
    await go(cuma.page, '#/letters'); await go(ilayda.page, '#/letters');
    await cuma.page.getByRole('button', { name: 'Mektup yaz' }).first().click();
    await modalField(cuma.page, 'Ne zaman açılsın?').selectOption('date');
    await modalField(cuma.page, 'Açılma tarihi').fill(isoIn(30));
    await modalField(cuma.page, 'Başlık').fill('Bir ay sonra oku');
    await modalField(cuma.page, 'Mektubun').fill('Gelecekteki sana: çok seviliyorsun.');
    await cuma.page.locator('.modal button[type=submit]').click();
    const locked = ilayda.page.locator('.envelope.is-locked', { hasText: 'Bir ay sonra oku' });
    await locked.waitFor({ timeout: 10000 });
    await locked.click();
    await ilayda.page.locator('.toast', { hasText: '🔒 Bu mektup' }).waitFor({ timeout: 5000 });
    assert.equal(await ilayda.page.locator('.letter-paper').count(), 0, 'kilitli mektup açılmamalı');
    await cuma.page.getByRole('button', { name: 'Mektup yaz' }).first().click();
    await modalField(cuma.page, 'Başlık').fill('Şimdi oku');
    await modalField(cuma.page, 'Mektubun').fill('Günaydın güzel insan ☀️');
    await cuma.page.locator('.modal button[type=submit]').click();
    await ilayda.page.locator('.envelope:not(.is-locked)', { hasText: 'Şimdi oku' }).click({ timeout: 10000 });
    await ilayda.page.locator('.letter-paper__text', { hasText: 'Günaydın güzel insan' }).waitFor({ timeout: 10000 });
    await shot(ilayda.page, '21-letter');
    await ilayda.page.keyboard.press('Escape');
    await cuma.page.getByRole('tab', { name: /Gönderdiklerim/ }).click();
    await cuma.page.locator('.envelope', { hasText: 'Şimdi oku' }).locator('.envelope__when', { hasText: 'Okundu' }).waitFor({ timeout: 10000 });
  });

  await step('Ruh hali: paylaşılan ruh hali karşı tarafta görünür (puan/teşhis yok)', async () => {
    await go(cuma.page, '#/mood'); await go(ilayda.page, '#/mood');
    await cuma.page.locator('.mood-opt').nth(1).click();
    await cuma.page.getByRole('button', { name: 'Paylaş' }).click();
    await ilayda.page.locator('.mood-card .mood-big').first().waitFor({ timeout: 10000 });
    assert.ok(!/puan|skor|teşhis/i.test(await ilayda.page.locator('.mood-card').first().innerText()), 'puan/teşhis üretilmemeli');
  });

  await step('Çöp kutusu: silinen anı burada; geri yüklenince iki tarafta yeniden görünür', async () => {
    await go(cuma.page, '#/trash');
    const item = cuma.page.locator('.card', { hasText: 'Silinecek anı' });
    await item.waitFor({ timeout: 10000 });
    await item.getByRole('button', { name: /Geri yükle/ }).click();
    await go(ilayda.page, '#/memories');
    await ilayda.page.locator('.timeline__item .card__title', { hasText: 'Silinecek anı' }).waitFor({ timeout: 10000 });
  });

  await step('Kasa 2.0: favori, silinenlere taşı → geri al; kilitlenince açık metin DOM\'dan silinir', async () => {
    await go(cuma.page, '#/vault');
    await cuma.page.locator('.vault-locked .pin-pad').waitFor({ timeout: 10000 });
    await vaultPin(cuma.page, VAULT);
    const note = cuma.page.locator('.vault-note', { hasText: 'Sürpriz planı' });
    await note.waitFor({ timeout: 20000 });
    await note.getByRole('button', { name: 'Favorile' }).click();
    const seenToasts = new Set();
    for (let i = 0; i < 12; i++) { for (const t of await cuma.page.locator('.toast').allInnerTexts().catch(() => [])) seenToasts.add(t); await cuma.page.waitForTimeout(150); }
    try {
      await cuma.page.locator('.vault-note .card__title', { hasText: '⭐ Sürpriz planı' }).waitFor({ timeout: 10000 });
    } catch (e) {
      const dump = await cuma.page.locator('.vault').innerText().catch(() => '?');
      const tries = await firestoreDocs('vaultTry');
      const nd = await firestoreDocs('couples/main/vaultNotes');
      const brief = (x) => JSON.stringify(x).replace(/"(ct|iv|pin|pinText)":\{[^}]*\}/g, '"$1":"…"').slice(0, 700);
      throw new Error(`favori işareti görünmedi. Baloncuklar: ${[...seenToasts].join(' | ')} || Ekran: ${dump.replace(/\s+/g, ' ').slice(-160)} || vaultTry: ${brief(tries)} || notlar: ${brief(nd)} || saat: ${new Date().toISOString()}`);
    }
    await cuma.page.getByRole('tab', { name: /Favoriler/ }).click();
    await cuma.page.locator('.vault-note', { hasText: 'Sürpriz planı' }).waitFor({ timeout: 10000 });
    await cuma.page.getByRole('tab', { name: /Notlar/ }).click();
    await cuma.page.locator('.vault-note', { hasText: 'Sürpriz planı' }).getByRole('button', { name: 'Silinenlere taşı' }).click();
    await cuma.page.locator('.vault-note', { hasText: 'Sürpriz planı' }).waitFor({ state: 'detached', timeout: 10000 });
    await cuma.page.getByRole('tab', { name: /Silinenler/ }).click();
    await cuma.page.locator('.vault-note', { hasText: 'Sürpriz planı' }).getByRole('button', { name: /Geri al/ }).click();
    await cuma.page.getByRole('tab', { name: /Notlar/ }).click();
    await cuma.page.locator('.vault-note', { hasText: 'Sürpriz planı' }).waitFor({ timeout: 10000 });
    const raw = JSON.stringify(await firestoreDocs('couples/main/vaultNotes'));
    assert.ok(!/Sürpriz|Kapadokya|favorite|deleted/.test(raw), 'favori/silindi bilgisi de şifreli');
    await cuma.page.getByRole('button', { name: 'Kilitle' }).click();
    assert.equal(await cuma.page.locator('text=Kapadokya').count(), 0);
  });

  await step('Oyun: Dört Bir Yana — dikey dörtlü kazanır, iki tarafta senkron', async () => {
    await startGame('Dört Bir Yana');
    const drop = async (p, c) => { await p.locator('.c4__col').nth(c).click(); };
    for (let k = 0; k < 3; k++) {
      await cuma.page.locator('.turn-banner.is-mine').waitFor({ timeout: 10000 }); await drop(cuma.page, 0);
      await ilayda.page.locator('.turn-banner.is-mine').waitFor({ timeout: 10000 }); await drop(ilayda.page, 1);
    }
    await cuma.page.locator('.turn-banner.is-mine').waitFor({ timeout: 10000 }); await drop(cuma.page, 0);
    await cuma.page.locator('.result__title', { hasText: 'Kazandın' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.result__title', { hasText: 'Cuma kazandı' }).waitFor({ timeout: 10000 });
    assert.equal(await ilayda.page.locator('.c4__cell.is-win').count(), 4);
    await shot(ilayda.page, '22-connect4');
  });

  await step('Oyun: Gizli Cevap — karşı cevap kendi cevabını yazmadan görünmez, sonra ikisi açılır', async () => {
    await startGame('Gizli Cevap');
    await cuma.page.locator('.sealed-game textarea').fill('Seninle deniz kenarında kahvaltı');
    await cuma.page.getByRole('button', { name: /Mühürle/ }).click();
    await ilayda.page.locator('.sealed-game', { hasText: 'cevabını mühürledi' }).waitFor({ timeout: 10000 });
    assert.equal(await ilayda.page.locator('text=deniz kenarında kahvaltı').count(), 0, 'erken görünmemeli');
    // RTDB'de doğrudan okumayı dene: kural reddetmeli
    const denied = await ilayda.page.evaluate(async (uidA) => {
      const { rtdb } = await import('./js/firebase-config.js');
      const { ref, get } = await import('./js/vendor/firebase.js');
      const sid = location.hash.split('/').pop();
      try { await get(ref(rtdb, `games/sealed/${sid}/r1q0/${uidA}`)); return false; } catch { return true; }
    }, A);
    assert.ok(denied, 'mühürlü cevap kuralla okunamamalı');
    await ilayda.page.locator('.sealed-game textarea').fill('Sabah kahvesi ve sen');
    await ilayda.page.getByRole('button', { name: /Mühürle/ }).click();
    await cuma.page.locator('.reveal-card', { hasText: 'Sabah kahvesi ve sen' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.reveal-card', { hasText: 'deniz kenarında kahvaltı' }).waitFor({ timeout: 10000 });
    await shot(cuma.page, '23-secret');
  });

  await step('Oyun: Kim Daha Çok — seçimler mühürlü, ikisi seçince açılır', async () => {
    await startGame('Kim Daha Çok');
    await cuma.page.locator('.choice-btn').first().click();
    await ilayda.page.locator('.choice-btn').nth(1).click();
    await cuma.page.locator('.reveal-card').first().waitFor({ timeout: 10000 });
    await ilayda.page.locator('.reveal-card').first().waitFor({ timeout: 10000 });
    await cuma.page.locator('text=Aynı kişiyi seçtiniz').waitFor({ timeout: 5000 }); // Cuma "Ben", İlayda "Cuma" seçti
  });

  await step('Oyun: Amiral Battı — gemiler rakibe gizli; atış cevabı karşı cihazdan gelir', async () => {
    await startGame('Amiral Battı');
    await cuma.page.getByRole('button', { name: /Hazırım/ }).click();
    await ilayda.page.getByRole('button', { name: /Hazırım/ }).click();
    await cuma.page.locator('.bship__grid.is-enemy').waitFor({ timeout: 10000 });
    assert.equal(await ilayda.page.locator('.bship__grid.is-enemy .is-ship').count(), 0, 'rakip gemileri görünmemeli');
    const priv = await ilayda.page.evaluate(async (uidA) => {
      const { rtdb } = await import('./js/firebase-config.js');
      const { ref, get } = await import('./js/vendor/firebase.js');
      const sid = location.hash.split('/').pop();
      try { await get(ref(rtdb, `games/private/${sid}/${uidA}`)); return 'okundu'; } catch { return 'reddedildi'; }
    }, A);
    assert.equal(priv, 'reddedildi');
    await cuma.page.locator('.bship__grid.is-enemy .bship__cell').nth(0).click();
    await cuma.page.locator('.bship__grid.is-enemy .bship__cell').nth(0).and(cuma.page.locator('.is-hit, .is-miss')).waitFor({ timeout: 10000 });
    await shot(cuma.page, '24-battleship');
  });

  await step('Oyun: Kelime Zinciri — son harf kuralı, hatalı kelime reddi, senkron zincir', async () => {
    await startGame('Kelime Zinciri');
    await cuma.page.locator('.wordchain input').fill('elma');
    await cuma.page.getByRole('button', { name: 'Gönder' }).click();
    await ilayda.page.locator('.chain__word', { hasText: 'elma' }).waitFor({ timeout: 10000 });
    await ilayda.page.locator('.wordchain input').fill('kiraz');
    await ilayda.page.getByRole('button', { name: 'Gönder' }).click();
    await ilayda.page.locator('.form-error', { hasText: '"A" harfiyle' }).waitFor();
    await ilayda.page.locator('.wordchain input').fill('armut');
    await ilayda.page.getByRole('button', { name: 'Gönder' }).click();
    await cuma.page.locator('.chain__word', { hasText: 'armut' }).waitFor({ timeout: 10000 });
  });

  await step('Oyun: Çiz ve Tahmin Et — çizim koordinatları karşıya gider, doğru tahmin puanlanır', async () => {
    await startGame('Çiz ve Tahmin Et');
    const chip = cuma.page.locator('.drawg .chip').first();
    await chip.waitFor({ timeout: 10000 });
    const word = (await chip.innerText()).trim();
    await chip.click();
    await cuma.page.locator('.drawg__canvas').waitFor({ timeout: 10000 });
    assert.equal(await ilayda.page.locator(`text="Çiz: “${word}”"`).count(), 0, 'kelime tahmin edene görünmemeli');
    const box = await cuma.page.locator('.drawg__canvas').boundingBox();
    await cuma.page.mouse.move(box.x + 30, box.y + 30); await cuma.page.mouse.down();
    for (let i = 1; i <= 10; i++) await cuma.page.mouse.move(box.x + 30 + i * 15, box.y + 30 + i * 8);
    await cuma.page.mouse.up();
    let strokes = null;
    for (let i = 0; i < 20 && !strokes; i++) { strokes = await (await fetch('http://127.0.0.1:9000/games/draw.json?ns=jozh-love-default-rtdb', { headers: { Authorization: 'Bearer owner' } })).json(); if (!strokes) await cuma.page.waitForTimeout(300); }
    assert.ok(strokes && JSON.stringify(strokes).includes('"p"'), 'çizim RTDB\'ye koordinat olarak yazıldı');
    await ilayda.page.locator('.drawg input').fill(word);
    await ilayda.page.getByRole('button', { name: 'Tahmin et' }).click();
    await ilayda.page.locator('.notice', { hasText: 'bilindi' }).waitFor({ timeout: 10000 });
    await shot(ilayda.page, '25-draw');
  });

  await step('Oyunlar: 16 oyun, "Nasıl oynanır?" ve oyun istatistikleri', async () => {
    await go(cuma.page, '#/games');
    await cuma.page.locator('.game-card').nth(15).waitFor({ timeout: 10000 });
    assert.equal(await cuma.page.locator('.game-card').count(), 16);
    await cuma.page.locator('.game-card', { hasText: 'Amiral Battı' }).getByRole('button', { name: /nasıl oynanır/ }).click();
    await cuma.page.locator('.modal li').first().waitFor();
    await cuma.page.keyboard.press('Escape');
    await cuma.page.locator('.game-stats', { hasText: 'Son oyunlar' }).waitFor({ timeout: 10000 });
  });

  await step('Profil: tema, yazı boyutu ve profil emojisi uygulanır', async () => {
    await go(cuma.page, '#/profile');
    await cuma.page.locator('.theme-opt', { hasText: 'Lavanta' }).click();
    await cuma.page.waitForFunction(() => document.documentElement.dataset.theme === 'lavender');
    await cuma.page.getByRole('radio', { name: 'Büyük', exact: true }).click();
    await cuma.page.waitForFunction(() => document.documentElement.dataset.font === 'lg');
    await cuma.page.locator('.avatar-opt', { hasText: '🐻' }).click();
    await ilayda.page.evaluate(() => { location.hash = '#/profile'; });
    await ilayda.page.locator('.profile-card__avatar', { hasText: '🐻' }).waitFor({ timeout: 10000 });
    await shot(cuma.page, '26-theme');
    await cuma.page.locator('.theme-opt', { hasText: 'Sistem' }).click();
    await cuma.page.getByRole('radio', { name: 'Normal', exact: true }).click();
  });

  await step('Adım 9: profil kaydı (takma ad) ve çıkış', async () => {
    await go(cuma.page, '#/profile');
    await cuma.page.locator('.settings input.input').first().fill('Ayıcık');
    await cuma.page.getByRole('button', { name: 'Kaydet' }).click();
    await ilayda.page.evaluate(() => { location.hash = '#/profile'; });
    await ilayda.page.locator('.profile-card__nick', { hasText: 'Ayıcık' }).waitFor({ timeout: 10000 });
    await cuma.page.getByRole('button', { name: 'Oturumu kapat' }).click();
    await cuma.page.getByRole('button', { name: 'Çıkış yap' }).click();
    await cuma.page.locator('.pin-pad').waitFor({ timeout: 15000 });
  });
} catch (e) { failures++; results.push(`❌ beklenmeyen hata: ${e.stack}`); }
finally { await browser.close(); server.kill(); }
console.log('\n' + results.join('\n'));
if (errors.length) console.log('\nTarayıcı hataları:\n' + [...new Set(errors)].slice(0, 20).join('\n'));
console.log(`\n${results.length - failures}/${results.length} adım başarılı`);
process.exit(failures || errors.length ? 1 : 0);
