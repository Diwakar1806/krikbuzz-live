const CACHE_PREFIX = 'krikbuzz-';
const CACHE_NAME = 'krikbuzz-static-v2';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/favicon.svg',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function shouldCacheAsset(url) {
  return (
    url.pathname.startsWith('/assets/') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.webmanifest')
  );
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Never intercept cross-origin requests, WebSockets, or REST API calls
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/ws') ||
    url.pathname.startsWith('/api/')
  ) {
    return;
  }

  const isNavigate = request.mode === 'navigate';
  if (!isNavigate && !shouldCacheAsset(url)) {
    return;
  }

  // Register waitUntil synchronously so the SW stays alive until async cache.put completes
  let resolveCacheDone;
  const cacheDone = new Promise((resolve) => {
    resolveCacheDone = resolve;
  });
  event.waitUntil(cacheDone);

  // Network-first with cache fallback for same-origin navigation and static assets
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, copy))
            .catch(() => {})
            .finally(resolveCacheDone);
        } else {
          resolveCacheDone();
        }
        return response;
      })
      .catch(async () => {
        resolveCacheDone();
        const cached = await caches.match(request);
        if (cached) {
          return cached;
        }
        if (isNavigate) {
          return (await caches.match('/index.html')) || Response.error();
        }
        return Response.error();
      })
  );
});
