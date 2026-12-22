const CACHE_NAME = 'moto-zw-v8';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './firebase-client.js',
  './app.js',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/hero-concert.jpg',
  './assets/event-rooftop.jpg',
  './assets/fashion-jacket.jpg',
  './assets/fashion-dress.jpg',
  './assets/fashion-sneakers.jpg',
  './assets/fashion-linen.jpg',
  './assets/fashion-cap.jpg',
  './assets/perfume-oud.jpg',
  './assets/perfume-decant.jpg',
  './assets/perfume-smoke.jpg',
  './assets/dine-courtyard.jpg',
  './assets/dine-braai.jpg',
  './assets/dine-cafe.jpg',
  './assets/dine-rooftop.jpg',
  './assets/dine-pizza.jpg',
  './assets/dine-veranda.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
