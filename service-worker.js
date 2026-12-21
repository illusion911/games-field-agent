const scope = self.registration.scope;
const cachePrefix = `field-agent:${scope}:`;
const cacheName = `${cachePrefix}0.1.0-r2`;
const shell = [
  'index.html', 'manifest.webmanifest', 'css/styles.css', 'js/app.js',
  'js/grid-engine.js', 'js/session-code.js', 'js/storage.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'
].map(path => new URL(path, scope).href);
const assetUrls = new Set(shell);
const indexUrl = shell[0];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(
    shell.map(url => new Request(url, { cache: 'reload' }))
  )));
});

// A waiting update activates naturally once all tabs using the old shell close.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;

  const url = new URL(request.url);
  const scopeUrl = new URL(scope);
  const isEntry = url.pathname === scopeUrl.pathname ||
    url.pathname === new URL(indexUrl).pathname;
  const key = request.mode === 'navigate' && isEntry ? indexUrl : request.url;
  if (!assetUrls.has(key)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(key)) || fetch(request);
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'offline-status' || !event.ports[0]) return;
  event.waitUntil((async () => {
    let ready = false;
    try {
      const cache = await caches.open(cacheName);
      ready = (await Promise.all(shell.map(url => cache.match(url)))).every(Boolean);
    } finally {
      event.ports[0].postMessage(ready);
    }
  })());
});
