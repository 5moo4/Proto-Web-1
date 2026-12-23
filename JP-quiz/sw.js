const CACHE = 'kana-speed-quiz-v7';
const PREFIX = 'kana-speed-quiz-';
const SHARED_STYLES = ['../owmoosa-projects.css', '../owmoosa-logo-link.css'];
const ASSETS = ['./', './index.html', './styles.css', './app.js', './hiragana-additions.js', './katakana-additions.js', './manifest.webmanifest', './favicon.svg', ...SHARED_STYLES];
self.addEventListener('install', event => event.waitUntil(
  caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(url => new Request(url, {cache:'reload'})))).then(() => self.skipWaiting())
));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope);
  const isSharedStyle = SHARED_STYLES.some(style => new URL(style, scope).pathname === url.pathname);
  if (event.request.method !== 'GET' || url.origin !== scope.origin || (!url.pathname.startsWith(scope.pathname) && !isSharedStyle)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request, {ignoreSearch:true});
    if (cached) return cached;
    if (event.request.mode === 'navigate') return (await cache.match('./index.html')) || fetch(event.request);
    return fetch(event.request);
  })());
});


