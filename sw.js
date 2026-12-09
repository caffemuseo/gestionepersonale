const CACHE_NAME = 'pwa-personale-v13';
const ASSETS = ['./', './index.html', './orari.html', './qr-bar.html', './pureqr.js', './jsQR.js', './manifest.json', './firebase-sync.js', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => Promise.allSettled(ASSETS.map((a) => c.add(a)))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE_NAME).then((ca) => ca.put(event.request, c)); } return r; })
      .catch(() => caches.match(event.request))
  );
});
