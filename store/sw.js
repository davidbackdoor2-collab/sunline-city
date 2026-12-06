/* Side Door service worker.
   - The store itself: network first (changes show up right away), cached
     copy when offline. Icons and screenshots: cached after the first view.
   - Downloaded apps: store.js saves each app into a cache named
     "sidedoor-app:<id>:<stamp>". Requests for <store>/app/<id>/... are
     answered from that cache, and so are the app's scripts, styles and fonts
     from other sites. Anything an app loads that wasn't downloaded is fetched
     and kept for next time. */
const CACHE = 'sidedoor-v2';
const SHELL = ['./', 'index.html', 'store.css', 'store.js', 'apps.json', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const APP_PREFIX = 'sidedoor-app:';
const META = '.sidedoor.json';
const SCOPE = new URL(self.registration.scope);
const APP_ROOT = SCOPE.pathname + 'app/';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => /^sidedoor-v\d+$/.test(k) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === SCOPE.origin;
  if (same && url.pathname.startsWith(APP_ROOT)) {
    e.respondWith(fromApp(req, url));
  } else if (same && url.pathname.startsWith(SCOPE.pathname)) {
    e.respondWith(/\.(png|jpe?g|webp|gif|svg)$/i.test(url.pathname) ? cacheFirst(req) : networkFirst(req));
  } else {
    e.respondWith(forApp(e));
  }
});

/* ---------- Downloaded apps ---------- */
async function findApp(id) {
  const keys = (await caches.keys()).filter(k => k.startsWith(APP_PREFIX + id + ':'));
  for (let i = keys.length - 1; i >= 0; i--) {
    const cache = await caches.open(keys[i]);
    const meta = await cache.match(SCOPE.origin + APP_ROOT + id + '/' + META);
    if (meta) return { cache, meta: await meta.json() };
  }
  return null;
}

function idFromURL(href) {
  const u = new URL(href);
  if (u.origin !== SCOPE.origin || !u.pathname.startsWith(APP_ROOT)) return null;
  return decodeURIComponent(u.pathname.slice(APP_ROOT.length).split('/')[0]) || null;
}

async function fromApp(req, url) {
  const rest = url.pathname.slice(APP_ROOT.length);
  const cut = rest.indexOf('/');
  const id = decodeURIComponent(cut < 0 ? rest : rest.slice(0, cut));
  const found = await findApp(id);
  if (!found) {
    return new Response(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
      <body style="font:17px system-ui;padding:2em;text-align:center;color:#888;background:#000">
      This app isn't downloaded any more. Go back to Side Door and tap Get.</body>`,
      { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
  const target = found.meta.base + (cut < 0 ? '' : rest.slice(cut + 1)) + url.search;
  const hit = await found.cache.match(target, { ignoreVary: true }) ||
    await found.cache.match(target, { ignoreVary: true, ignoreSearch: true });
  if (hit) return hit;
  try {
    const res = await fetch(target, { credentials: 'same-origin' });
    if (res.ok && !res.redirected) found.cache.put(target, res.clone());
    return res;
  } catch {
    return new Response('', { status: 504, statusText: 'Offline and not downloaded' });
  }
}

async function forApp(e) {
  const req = e.request;
  const hit = await caches.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (e.clientId && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    e.waitUntil((async () => {
      const client = await self.clients.get(e.clientId);
      const id = client && idFromURL(client.url);
      const found = id && await findApp(id);
      if (found) await found.cache.put(req, copy);
    })().catch(() => {}));
  }
  return res;
}

/* ---------- The store itself ---------- */
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache', credentials: 'same-origin' });
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true }) ||
      (req.mode === 'navigate' ? await cache.match('./') : null);
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) {
    fetch(req).then(res => { if (res.ok) cache.put(req, res); }).catch(() => {});
    return hit;
  }
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}
