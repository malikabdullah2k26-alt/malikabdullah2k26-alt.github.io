/* Abdxtune service worker - caches only the app shell.
   Songs, API calls, playlists, favourites and offline downloads are NOT touched. */
const CACHE = 'abdxtune-shell-v1';
const SHELL = ['./', './index.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('abdxtune-shell-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;       // streaming / APIs / images: network as usual
  if (req.headers.has('range')) return;                  // audio seeking: never intercept

  // Page: network first (always the newest site), cached copy only when offline
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {}); return res; })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // Own static files (icons, manifest): cache first
  if (SHELL.some((p) => new URL(p, self.location).pathname === url.pathname)) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req)));
  }
});
