// Offline support: app shell cache-first, game data network-first.
const SHELL = 'scratch-lens-shell-v34';
const DATA = 'scratch-lens-data';
const SHELL_FILES = ['./', 'index.html', 'app.js', 'tiles/card.js', 'probability.js', 'session.js', 'feel.js', 'rooms.js', 'rooms.css', 'state.js', 'state.css', 'finder.js', 'finder.css', 'best.js', 'best.css', 'extras.js', 'extras.css', 'alerts.js', 'probability.css', 'slots.js', 'styles.css', 'refresh.css', 'flair.css', 'playful.css', 'flair.js', 'assets/gold-ticket-scene.png', 'assets/understanding-the-odds.png', 'manifest.webmanifest', 'icons/favicon.ico', 'icons/icon-16.png', 'icons/icon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-512-maskable.png', 'scratchtastic.mp3', 'jackpot.mp3'];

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

// An alert that arrives with the app closed (alerts.js, alerts/). Browsers require every one to show something.
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json() || {}; } catch { /* show the plain line */ }
  e.waitUntil(self.registration.showNotification(String(m.title || 'Scratchtastic'), {
    body: String(m.body || 'A scratch game list changed.'), icon: 'icons/icon-192.png', tag: 'changes-' + (m.state || ''), data: {state: m.state}}));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const st = e.notification.data?.state, to = /^(ny|vt)$/.test(st) ? st + '/' : /^(wa|sc|nm|nc)$/.test(st) ? './?state=' + st : null;
  e.waitUntil(self.clients.matchAll({type: 'window'}).then(async list => {
    if (!list[0]) return self.clients.openWindow(to || './');
    await list[0].focus();
    if (to) await list[0].navigate(new URL(to, self.registration.scope).href).catch(() => {});
  }));
});
