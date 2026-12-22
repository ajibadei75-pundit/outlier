// Outlier Medical Consult - service worker (v15)
// 1. App files (same site): network first, so updates reach the device; cached copy when offline.
// 2. Pinned library and font files (CDN): cache first. They are version-locked, so they never change
//    and each phone downloads them once.
// 3. Patient data and sign-in requests are never cached.
const CACHE = 'outlier-medical-consult-shell-v24';
const LIB_CACHE = 'outlier-medical-consult-libs-v1';
const SHELL = ['./index.html', './404.html', './check.html', './assets/theme.css', './icons.js', './app.js', './phase3.js', './phase4.js',
  './manifest.json', './assets/logo-mark.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];
const LIB_HOSTS = ['cdn.jsdelivr.net', 'fonts.gstatic.com', 'fonts.googleapis.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== LIB_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // Libraries and fonts: cache first (pinned versions)
  if (LIB_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(LIB_CACHE).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
      return res;
    }).catch(() => fetch(e.request)));
    return;
  }

  if (url.origin !== self.location.origin) return;
  // App files: network first, cached copy offline
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
