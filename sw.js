// Caches the app shell only. API responses (your private data) are never cached.
const V = 'pc-shell-v1';
const SHELL = ['/', '/app.js', '/app.css', '/schema.js', '/logo.svg', '/manifest.webmanifest', '/icon-192.png', '/favicon-64.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const key = e.request.mode === 'navigate' ? '/' : url.pathname;
  if (!SHELL.includes(key)) return;
  // Network first, so updates arrive; cache when offline.
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(V).then(c => c.put(key, copy))); }
    return res;
  }).catch(() => caches.match(key)));
});
