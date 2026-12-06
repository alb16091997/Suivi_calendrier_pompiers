const CACHE_NAME = 'calendriers-pompiers-v2';
const ENTRY_HTML = './index_test.html'; // Remplace par './index_test.html' si ton fichier s'appelle ainsi

const ASSETS_TO_CACHE = [
  './',
  ENTRY_HTML,
  './manifest.json',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Ne pas intercepter Firebase / API d'adresses / tuiles carto
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('data.gouv.fr') ||
    url.hostname.includes('geopf.fr') ||
    url.hostname.includes('openstreetmap.org')
  ) {
    return;
  }

  // Navigation de page : réseau d'abord, repli sur le cache HTML hors ligne
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match(event.request).then(cached => cached || caches.match(ENTRY_HTML))
        )
    );
    return;
  }

  // Autres ressources (CSS, JS, manifest, CDN) : cache d'abord puis réseau
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request)
        .then(response => {
          if (response && response.ok && (response.type === 'basic' || response.type === 'cors')) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(ENTRY_HTML));
    })
  );
});
