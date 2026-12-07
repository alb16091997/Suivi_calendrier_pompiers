const CACHE_NAME = 'calendriers-pompiers-v2';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

function isCoreStaticRequest(request, url) {
  if (url.origin !== self.location.origin) return false;
  const path = url.pathname;
  return (
    request.mode === 'navigate' ||
    path.endsWith('/') ||
    path.endsWith('/index.html') ||
    path.endsWith('/manifest.json') ||
    path.endsWith('/icon-192.png') ||
    path.endsWith('/icon-512.png')
  );
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Ressources locales essentielles : réseau d'abord, repli sur le cache hors-ligne
  if (isCoreStaticRequest(request, url)) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  // Autres requêtes (Firestore, API adresse/IGN, tuiles Leaflet) : réseau avec repli cache si présent
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
