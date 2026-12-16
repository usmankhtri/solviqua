/* Solviqua Daily-Update-Safe Service Worker */
const CACHE_NAME = '__SOLVIQUA_CACHE_NAME__';
const CORE_ASSETS = [
  '/',
  '/offline',
  '/api/search-index.json',
  '/static/solviqua.min.css',
  '/static/solviqua.js',
  '/static/logo.svg',
  '/static/og-solviqua.png',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS).catch(() => undefined))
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

function networkFirst(request, fallbackUrl) {
  return fetch(request)
    .then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    })
    .catch(() =>
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fallbackUrl ? caches.match(fallbackUrl) : undefined;
      })
    );
}

function staleWhileRevalidate(event, request) {
  return caches.match(request).then((cached) => {
    const fetchPromise = fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          );
        }
        return response;
      })
      .catch(() => cached);

    return cached || fetchPromise;
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-First for search index & catalog so daily studio drops appear immediately
  if (url.pathname === '/api/search-index.json' || url.pathname === '/api/catalog') {
    event.respondWith(networkFirst(request));
    return;
  }

  // Never cache studio execution calls
  if (url.pathname.startsWith('/api/')) return;

  // Stale-While-Revalidate for version-agnostic static assets & lazy studio bundles
  if (url.pathname.startsWith('/static/')) {
    event.respondWith(staleWhileRevalidate(event, request));
    return;
  }

  // Network-First for HTML page navigations with offline fallback
  const acceptHeader = request.headers.get('accept') || '';
  if (request.mode === 'navigate' || acceptHeader.includes('text/html')) {
    event.respondWith(networkFirst(request, '/offline'));
  }
});
