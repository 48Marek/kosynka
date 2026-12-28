const CACHE = 'kosynka-0d1c16d10317';
const FILES = ["./","app.js","back-guitar.svg","back-hustka.svg","back-lviv.svg","back-shose.svg","engine.js","icon-180.png","icon-192.png","icon-512.png","index.html","manifest.webmanifest","style.css","table-guitar.svg","table-hustka.svg","table-lviv.svg","table-shose.svg"];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kosynka-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET') e.respondWith(
    caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r ?? fetch(e.request)));
});
