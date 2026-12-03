// Service worker: guarda os ficheiros da app para funcionar offline.
// Ao alterar qualquer ficheiro da app, sobe o número da versão da cache.
const CACHE = 'gestao-carros-v3';
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/format.js',
  './js/logic.js',
  './js/logos.js',
  './js/station-images.js',
  './js/store.js',
  './js/validate.js',
  './js/report.js',
  './js/ui.js',
  './js/views.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' ignora a cache HTTP do navegador; sem isto, uma versão nova podia guardar ficheiros antigos.
  const fresh = PRECACHE.map((url) => new Request(url, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)),
  );
});
