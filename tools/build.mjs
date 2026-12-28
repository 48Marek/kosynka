// Копіює public у docs і генерує service worker, версія якого залежить від вмісту файлів.
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
cpSync('public', 'docs', { recursive: true });
const files = readdirSync('docs').filter(f => f !== 'sw.js' && !f.startsWith('.')).sort();
const h = createHash('sha256');
for (const f of files) h.update(f).update(readFileSync(`docs/${f}`));
const version = h.digest('hex').slice(0, 12);
writeFileSync('docs/sw.js', `const CACHE = 'kosynka-${version}';
const FILES = ${JSON.stringify(['./', ...files])};
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kosynka-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET') e.respondWith(
    caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r ?? fetch(e.request)));
});
`);
writeFileSync('docs/.nojekyll', '');
console.log('docs готово, версія', version);
