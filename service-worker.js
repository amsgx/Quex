const CACHE_NAME = 'vdr-cache-v1';
const ASSETS = [
  './', './index.html',
  './css/style.css',
  './js/main.js','./js/state.js','./js/ui.js','./js/game.js',
  './js/questions.js','./js/challenges.js','./js/a11y.js',
  './manifest.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  e.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(res => {
      const copy = res.clone();
      caches.open(CACHE_NAME).then(c => c.put(request, copy)).catch(()=>{});
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});