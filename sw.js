// Dobarlan PWA Service Worker — Çevrimdışı App Shell & Statik Varlık Önbelleği
const CACHE_NAME = 'dobarlan-pwa-v1';

const APP_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/vendor/chart.umd.min.js',
  './js/app.js',
  './js/store.js',
  './js/db.js',
  './js/data.js',
  './js/icons.js',
  './js/utils.js',
  './js/gemini.js',
  './js/notifications.js',
  './js/views/today.js',
  './js/views/nutrition.js',
  './js/views/workout.js',
  './js/views/progress.js',
  './js/views/transform.js',
  './js/views/settings.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Gemini API ve dış dinamik istekleri önbelleğe alma
  if (url.hostname.includes('generativelanguage.googleapis.com')) {
    return;
  }

  // Aynı origin statik varlıklar: Cache First + Arka planda güncelleme
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return res;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
    return;
  }

  // Google Fonts gibi dış varlıklar için Network First + Cache Fallback
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return res;
      })
      .catch(() => caches.match(request))
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      if (clients.length > 0) {
        return clients[0].focus();
      }
      return self.clients.openWindow('./index.html');
    })
  );
});
