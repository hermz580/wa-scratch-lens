// Offline support: app shell cache-first, game data network-first.
const SHELL = 'scratch-lens-shell-v33';
const DATA = 'scratch-lens-data';
const SHELL_FILES = ['./', 'index.html', 'app.js', 'tiles/card.js', 'probability.js', 'session.js', 'feel.js', 'rooms.js', 'rooms.css', 'state.js', 'state.css', 'finder.js', 'finder.css', 'best.js', 'best.css', 'extras.js', 'extras.css', 'probability.css', 'slots.js', 'styles.css', 'refresh.css', 'flair.css', 'playful.css', 'flair.js', 'assets/gold-ticket-scene.png', 'assets/understanding-the-odds.png', 'manifest.webmanifest', 'icons/favicon.ico', 'icons/icon-16.png', 'icons/icon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-512-maskable.png', 'scratchtastic.mp3', 'jackpot.mp3'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== SHELL && k !== DATA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/data/')) {
    const key = url.origin + url.pathname; // ignore cache-busting query
    e.respondWith(fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(DATA).then(c => c.put(key, copy)); }
      return res;
    }).catch(() => caches.open(DATA).then(c => c.match(key)).then(hit => hit || Response.error())));
    return;
  }
  // Shell: network-first so new versions show on the next open; cache only when offline.
  e.respondWith(caches.open(SHELL).then(c => fetch(e.request, {cache: 'no-cache'}).then(res => {
    if (res.ok) c.put(e.request, res.clone());
    return res;
  }).catch(() => c.match(e.request, {ignoreSearch: true}).then(hit => hit || Response.error()))));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window'}).then(list => list[0] ? list[0].focus() : self.clients.openWindow('./')));
});
