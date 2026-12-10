const prefix = 'cbm-check-shell-' + new URL(self.registration.scope).pathname + '-';
const cacheName = prefix + 'v0.6.4';
const files = ['./', './index.html', './app.mjs', './activation.mjs', './calendar.mjs', './checklist.mjs',
  './workdays.mjs', './schedule.mjs', './configuration.mjs', './rule-engine.mjs', './store.mjs', './time-blocks.mjs',
  './style.css', './manifest.webmanifest', './icon.svg'];
const urls = new Set(files.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(files.map(path => new Request(path, { cache: 'reload' })))
  ).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== cacheName)
    .map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  if (!urls.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    (await cache.match(url.href)) || fetch(request)
  ));
});
