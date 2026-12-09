// Service worker: caches the app shell so the app opens offline.
// IMPORTANT: bump CACHE_VERSION on every release so phones pick up new code.
const CACHE_VERSION = 'v0.1.1';
const CACHE = `expense-tracker-${CACHE_VERSION}`;

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './js/app.js',
  './js/db.js',
  './js/store.js',
  './js/utils.js',
  './js/notifications.js',
  './js/logic/defaults.js',
  './js/logic/recurring.js',
  './js/logic/budget.js',
  './js/logic/autocat.js',
  './js/components/donut.js',
  './js/components/toast.js',
  './js/components/txRow.js',
  './js/components/categoryDialog.js',
  './js/views/home.js',
  './js/views/entry.js',
  './js/views/categories.js',
  './js/views/categoryDetail.js',
  './js/views/history.js',
  './js/views/recurring.js',
  './js/views/settings.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // Only delete this app's own old caches: other apps on the same github.io origin share Cache Storage.
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('expense-tracker-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate for same-origin GET requests.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});

// Tapping a budget notification opens (or focuses) the app.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          client.navigate?.(target);
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
