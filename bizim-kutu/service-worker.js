/* Bizim Kutu service worker
 * - Uygulama kabuğu sürümlü önbellekte tutulur (çevrim dışı açılış + hızlı yükleme).
 * - Firebase ve diğer üçüncü taraf istekleri ASLA önbelleğe alınmaz (kişisel veri cihaza yazılmaz).
 * - Yeni sürüm "bekleyen" durumda kalır; uygulama kullanıcıya "Güncelle" sorar ve SKIP_WAITING gönderir.
 * Dağıtımda tools/make-zip.sh VERSION değerini dosya içeriklerinin karmasıyla otomatik günceller.
 */
const VERSION = 'bk-1.0.0-dev';
const CACHE = `bizim-kutu-${VERSION}`;
const SHELL = [
  './', './index.html', './manifest.json',
  './css/variables.css', './css/global.css', './css/components.css', './css/animations.css', './css/responsive.css',
  './js/app.js', './js/features.js', './js/viewport.js', './js/auth.js', './js/router.js', './js/state.js', './js/constants.js', './js/firebase-config.js', './js/vendor/firebase.js',
  './js/services/firestore.js', './js/services/realtime.js', './js/services/presence.js', './js/services/notifications.js',
  './js/services/games.js', './js/services/crypto.js',
  './js/pages/login.js', './js/pages/home.js', './js/pages/chat.js', './js/pages/memories.js', './js/pages/movies.js', './js/pages/tasks.js',
  './js/pages/vault.js', './js/pages/games.js', './js/pages/play.js', './js/pages/stories.js', './js/pages/notifications.js',
  './js/pages/profile.js', './js/pages/more.js',
  './js/games/registry.js', './js/games/common.js', './js/games/xox.js', './js/games/know-me.js', './js/games/truth-dare.js',
  './js/games/emoji.js', './js/games/memory.js', './js/games/story.js', './js/games/story-data.js', './js/games/questions.js',
  './js/utils/helpers.js', './js/utils/dates.js', './js/utils/validation.js', './js/utils/icons.js', './js/utils/ui.js',
  './js/utils/chat-logic.js', './js/utils/questions-data.js', './js/utils/youtube.js', './js/pages/watch.js', './js/pages/stats.js', './js/services/usage.js', './js/utils/stats-logic.js', './js/utils/romance-data.js', './js/utils/home-logic.js', './js/utils/presence-logic.js', './js/services/love.js', './js/components/love-overlay.js',
  './css/spaces.css', './js/games/battleship.js', './js/games/connect4.js', './js/games/couple-quiz.js', './js/games/draw-guess.js', './js/games/guess-me.js', './js/games/pair-data.js', './js/games/sealed.js', './js/games/secret-answer.js', './js/games/who-more.js', './js/games/word-chain.js', './js/games/would-you.js', './js/pages/about.js', './js/pages/activities.js', './js/pages/backup.js', './js/pages/calendar.js', './js/pages/goals.js', './js/pages/letters.js', './js/pages/mood.js', './js/pages/plans.js', './js/pages/questions.js', './js/pages/savings.js', './js/pages/timeline.js', './js/pages/trash.js', './js/services/shared.js', './js/utils/calendar-logic.js', './js/utils/forms.js', './js/utils/page-kit.js', './js/utils/sound.js',
  './data/questions.json',
  './assets/icons/icon.svg', './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/apple-touch-icon.png', './assets/icons/maskable-512.png',
  './assets/fonts/nunito-latin-wght-normal.woff2', './assets/fonts/nunito-latin-ext-wght-normal.woff2',
  './assets/fonts/fraunces-latin-wght-normal.woff2', './assets/fonts/fraunces-latin-ext-wght-normal.woff2', './assets/fonts/fraunces-latin-wght-italic.woff2',
];

self.addEventListener('install', (event) => {
  // İlk kurulumda hemen devreye girer. Güncellemede ise yeni sürüm BEKLER: uygulama kullanıcıya
  // "Güncelle" sorar (giriş ekranındaysa doğrudan uygular) ve SKIP_WAITING gönderir.
  // Böylece açık sayfa eski ve yeni dosyaları karıştırmaz.
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => { if (!self.registration.active) return self.skipWaiting(); }));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('bizim-kutu-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Firebase vb.: doğrudan ağ

  // Sayfa gezintisi: bu sürümün index'i (aynı sürümün JS/CSS dosyalarıyla tutarlı).
  // Yeni sürüm ayrı önbelleğe kurulur ve kullanıcı onayıyla devreye girer; ağdaki index eski önbelleğe yazılmaz.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match('./index.html');
      if (cached) return cached;
      try {
        const fresh = await fetch(req);
        if (fresh.ok && fresh.type === 'basic') cache.put('./index.html', fresh.clone());
        return fresh;
      } catch {
        return offlinePage();
      }
    })());
    return;
  }

  // Statik dosyalar: önce BU sürümün önbelleği, yoksa ağ (yalnızca başarılı yanıtlar önbelleğe girer)
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch {
      return new Response('', { status: 504, statusText: 'Çevrim dışı' });
    }
  })());
});

function offlinePage() {
  return new Response(`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bizim Kutu</title><body style="font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#fff5f7;color:#5a2a3a;text-align:center;padding:16px">
<div><div style="font-size:48px">📦</div><h1 style="font-size:20px">İnternet bağlantısı yok</h1><p>Bağlantı gelince sayfayı yenile.</p>
<button onclick="location.reload()" style="padding:10px 18px;border-radius:12px;border:0;background:#c2185b;color:#fff;font-size:16px">Yenile</button></div></body></html>`,
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
