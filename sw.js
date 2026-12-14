// Keeps the app shell and snapshot on the phone so the app opens instantly and works offline.
// Strava requests always go to the network and are never cached here.
const VERSION = 'rj-v2';
const SHELL = ['./', 'index.html', 'app.js', 'manifest.webmanifest',
  'data/summary.json', 'data/annual.json', 'data/monthly.json', 'data/marathons.json', 'data/milestones.json', 'data/plan.json',
  'fonts/bebas-neue-latin-400-normal.woff2', 'fonts/outfit-latin-400-normal.woff2', 'fonts/outfit-latin-500-normal.woff2',
  'fonts/outfit-latin-600-normal.woff2', 'fonts/outfit-latin-700-normal.woff2', 'fonts/jetbrains-mono-latin-500-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Serve from the phone straight away, then quietly fetch a fresh copy for next time.
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const key = url.origin + url.pathname;
    const hit = await c.match(key);
    const net = fetch(e.request).then((r) => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
