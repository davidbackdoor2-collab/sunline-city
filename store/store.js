/* Side Door: an unofficial app store for the web apps we build.
   Reads apps.json and lists the apps. Get downloads an app onto the device
   (every file it needs, kept in Cache Storage) so it runs full screen inside
   the store, offline too. Also walks you through giving an app its own
   Home Screen icon. */
(() => {
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
const sheet = $('#sheet');
const sheetBody = $('#sheet-body');
const player = $('#player');
const playerFrame = $('.player-frame');
const fab = $('#fab');
const pmenu = $('#pmenu');
const toastEl = $('#toast');

const CATALOG_URL = new URL('apps.json', location.href);
const STORE_URL = new URL('./', location.href).href;
const STATE_KEY = 'sidedoor:v1';
const CATALOG_KEY = 'sidedoor:catalog';
// Downloaded apps live in caches named "sidedoor-app:<id>:<stamp>"; sw.js serves them.
const APP_PREFIX = 'sidedoor-app:';
const META = '.sidedoor.json';

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const isStandalone = () => navigator.standalone === true ||
  matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
const isTouch = matchMedia('(pointer: coarse)').matches;
const canDownload = window.isSecureContext && 'caches' in window && 'serviceWorker' in navigator;

const ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5L12 3l4.5 4.5"/><path d="M8 10H6.5A2.5 2.5 0 0 0 4 12.5v6A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-6a2.5 2.5 0 0 0-2.5-2.5H16"/></svg>',
  add: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
  x: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>',
};

/* ---------- Saved state ---------- */
const state = (() => {
  const base = { installed: {}, fab: null, hideBanner: false };
  try { const s = Object.assign(base, JSON.parse(localStorage.getItem(STATE_KEY) || '{}')); delete s.seen; return s; }
  catch { return base; }
})();
const save = () => { try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch {} };

/* ---------- Catalog ---------- */
let catalog = null;
let catalogText = '';
let lastFetch = 0;

function useCatalog(text) {
  const data = JSON.parse(text);
  if (!data || !Array.isArray(data.apps)) throw new Error('apps.json has no "apps" list');
  data.store = Object.assign({ name: 'Side Door', tagline: '' }, data.store);
  data.apps = data.apps.filter(a => a && /^[a-z0-9][a-z0-9_-]*$/i.test(a.id || '') && a.name && a.url);
  catalog = data;
  catalogText = text;
}

async function fetchCatalog() {
  lastFetch = Date.now();
  const res = await fetch(CATALOG_URL, { cache: 'no-cache' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const text = await res.text();
  if (text === catalogText) return false;
  useCatalog(text);
  try { localStorage.setItem(CATALOG_KEY, text); } catch {}
  return true;
}

const byId = id => catalog && catalog.apps.find(a => a.id === id);
const abs = u => new URL(u, CATALOG_URL).href;
const latest = app => (app.versions && app.versions[0]) || null;
const versionOf = app => (latest(app) ? String(latest(app).version) : '0');
const listingURL = app => STORE_URL + '#/app/' + encodeURIComponent(app.id);

// Where an app lives online, and where its downloaded copy is served inside the store.
const entryURL = app => abs(app.url);
const origBase = app => new URL('./', entryURL(app)).href;
const localBase = app => STORE_URL + 'app/' + app.id + '/';
const localEntry = app => localBase(app) + entryURL(app).slice(origBase(app).length);

const installed = app => state.installed[app.id] || null;
const hasUpdate = app => !!installed(app) && installed(app).version !== versionOf(app);
const downloads = new Map(); // id -> { progress, ctrl }
function action(app) {
  if (!canDownload || app.embed === false) return 'open';
  if (!installed(app)) return 'get';
  return hasUpdate(app) ? 'update' : 'open';
}

/* ---------- Helpers ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T12:00:00');
  if (isNaN(d)) return esc(iso);
  const days = Math.round((Date.now() - d) / 864e5);
  if (days >= 0 && days < 7 && 'RelativeTimeFormat' in Intl) {
    return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(-days, 'day');
  }
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1e6) return Math.max(1, Math.round(bytes / 1e3)) + ' KB';
  return (bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0) + ' MB';
}

let toastTimer = 0;
function toast(msg, ms = 2600) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
}

/* ---------- Downloading ---------- */
const RING = 2 * Math.PI * 13;
function ring(p) {
  const spin = p < 0.02;
  return `<svg viewBox="0 0 32 32" class="ring-svg${spin ? ' spin' : ''}" aria-hidden="true">
    <circle cx="16" cy="16" r="13" class="track"/>
    <circle cx="16" cy="16" r="13" class="arc" transform="rotate(-90 16 16)" style="stroke-dasharray:${RING};stroke-dashoffset:${RING * (spin ? 0.75 : 1 - p)}"/>
    <rect x="11.5" y="11.5" width="9" height="9" rx="2" class="stop"/></svg>`;
}
function paintProgress(id) {
  const dl = downloads.get(id);
  if (!dl) return;
  document.querySelectorAll(`[data-cancel="${id}"]`).forEach(b => {
    const svg = b.querySelector('svg');
    const spin = dl.progress < 0.02;
    svg.classList.toggle('spin', spin);
    svg.querySelector('.arc').style.strokeDashoffset = RING * (spin ? 0.75 : 1 - dl.progress);
    b.setAttribute('aria-valuenow', Math.round(dl.progress * 100));
  });
}

async function download(app) {
  if (downloads.has(app.id)) return;
  const dl = { progress: 0, ctrl: new AbortController() };
  downloads.set(app.id, dl);
  render();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  const name = APP_PREFIX + app.id + ':' + Date.now();
  const wasUpdate = !!installed(app);
  try {
    const got = await fetchApp(app, name, dl.ctrl.signal, p => {
      dl.progress = Math.max(dl.progress, Math.min(p, 0.99));
      paintProgress(app.id);
    });
    for (const k of await caches.keys()) {
      if (k.startsWith(APP_PREFIX + app.id + ':') && k !== name) await caches.delete(k);
    }
    state.installed[app.id] = { version: versionOf(app), bytes: got.bytes, cache: name, at: Date.now() };
    save();
    toast(wasUpdate ? `${app.name} is up to date` : `${app.name} is ready to play`);
  } catch (err) {
    await caches.delete(name).catch(() => {});
    if (err.name !== 'AbortError') {
      toast(navigator.onLine === false ? "You're offline. Try again once you're connected."
        : `Couldn't download ${app.name}. Try again.`, 3600);
      console.warn('Side Door download failed', err);
    }
  } finally {
    downloads.delete(app.id);
    render();
  }
}

// Fetch an app's page and everything it points to (scripts, styles, fonts,
// images, icons, plus any "files" listed in the catalog) into one cache.
async function fetchApp(app, cacheName, signal, onProgress) {
  const cache = await caches.open(cacheName);
  const entry = entryURL(app);
  const queue = [];
  const done = new Map(); // url -> fraction downloaded
  let bytes = 0;
  const report = () => { let s = 0; done.forEach(v => { s += v; }); onProgress(queue.length ? s / queue.length : 0); };
  const add = (raw, base) => {
    if (!raw || /^(data|blob|javascript|mailto|about):/i.test(raw.trim())) return;
    let u;
    try { u = new URL(raw.trim(), base); } catch { return; }
    if (!/^https?:$/.test(u.protocol)) return;
    u.hash = '';
    if (done.has(u.href)) return;
    done.set(u.href, 0);
    queue.push(u.href);
  };
  add(entry, entry);
  (app.files || []).forEach(f => add(f, entry));

  const one = async href => {
    const got = await grab(href, cache, signal, f => { done.set(href, f); report(); });
    done.set(href, 1);
    report();
    if (!got) return;
    bytes += got.size;
    if (got.html != null) findInHTML(got.html, got.url, add);
    if (got.css != null) findInCSS(got.css, got.url, add);
  };

  await new Promise((resolve, reject) => {
    let next = 0, active = 0, failed = false;
    const pump = () => {
      if (failed) return;
      while (active < 4 && next < queue.length) {
        const href = queue[next++];
        active++;
        one(href).then(() => { active--; pump(); }, err => { failed = true; reject(err); });
      }
      if (active === 0 && next >= queue.length) resolve();
    };
    pump();
  });

  await cache.put(localBase(app) + META, new Response(JSON.stringify({
    id: app.id, version: versionOf(app), base: origBase(app), entry, bytes, at: Date.now(),
  }), { headers: { 'content-type': 'application/json' } }));
  return { bytes };
}

async function grab(href, cache, signal, onFrac) {
  const same = new URL(href).origin === location.origin;
  let res;
  try {
    res = await fetch(href, { mode: same ? 'same-origin' : 'cors', credentials: same ? 'same-origin' : 'omit', cache: 'no-cache', signal });
  } catch (err) {
    if (err.name === 'AbortError' || same) throw err;
    // No CORS headers: keep an opaque copy, which still works for scripts and images.
    res = await fetch(href, { mode: 'no-cors', cache: 'no-cache', signal });
    await cache.put(href, res);
    return { size: 0, url: href };
  }
  if (!res.ok) {
    if (res.status === 404 || res.status === 410) return null; // missing online too
    throw new Error(`HTTP ${res.status} for ${href}`);
  }
  const type = (res.headers.get('content-type') || '').toLowerCase();
  const kind = type.includes('html') ? 'html' : type.includes('css') ? 'css' : '';
  const total = +res.headers.get('content-length') || 0;
  const chunks = [];
  let size = 0;
  // Store while reading our own copy of the stream, which drives the progress ring.
  const putting = res.redirected ? null : cache.put(href, res.clone());
  if (res.body) {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (kind || res.redirected) chunks.push(value);
      if (total) onFrac(Math.min(size / total, 0.99));
    }
  }
  if (putting) await putting;
  else {
    // A redirected response can't stand in for a page load, so store a clean copy.
    await cache.put(href, new Response(new Blob(chunks), { headers: { 'content-type': type || 'application/octet-stream' } }));
  }
  const out = { size, url: res.url || href };
  if (kind) out[kind] = new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
  return out;
}

function findInHTML(text, base, add) {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const b = doc.querySelector('base[href]');
  if (b) base = new URL(b.getAttribute('href'), base).href;
  const rels = /(^|\s)(stylesheet|icon|apple-touch-icon|apple-touch-icon-precomposed|manifest|preload|modulepreload|prefetch)(\s|$)/i;
  doc.querySelectorAll('script[src]').forEach(el => add(el.getAttribute('src'), base));
  doc.querySelectorAll('link[href]').forEach(el => { if (rels.test(el.getAttribute('rel') || '')) add(el.getAttribute('href'), base); });
  doc.querySelectorAll('img[src],audio[src],video[src],source[src],track[src],video[poster]').forEach(el =>
    add(el.getAttribute('src') || el.getAttribute('poster'), base));
  doc.querySelectorAll('img[srcset],source[srcset]').forEach(el =>
    el.getAttribute('srcset').split(',').forEach(s => add(s.trim().split(/\s+/)[0], base)));
  doc.querySelectorAll('style').forEach(el => findInCSS(el.textContent, base, add));
}

function findInCSS(text, base, add) {
  for (const m of text.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) add(m[2], base);
  for (const m of text.matchAll(/@import\s+(['"])([^'"]+)\1/g)) add(m[2], base);
}

async function deleteApp(app) {
  if (!confirm(`Delete ${app.name}? Your saved progress stays.`)) return;
  for (const k of await caches.keys()) if (k.startsWith(APP_PREFIX + app.id + ':')) await caches.delete(k);
  delete state.installed[app.id];
  save();
  render();
  toast(`${app.name} deleted`);
}

// Drop records of apps whose files the system has cleared, and half-finished downloads.
async function tidy() {
  if (!canDownload) return;
  const keys = await caches.keys();
  let changed = false;
  for (const [id, rec] of Object.entries(state.installed)) {
    if (!keys.includes(rec.cache)) { delete state.installed[id]; changed = true; }
  }
  for (const k of keys) {
    if (!k.startsWith(APP_PREFIX)) continue;
    const id = k.slice(APP_PREFIX.length).split(':')[0];
    const rec = state.installed[id];
    if (!downloads.has(id) && (!rec || rec.cache !== k)) await caches.delete(k);
  }
  if (changed) { save(); render(); }
}

/* ---------- Views ---------- */
let homeScroll = 0;
let cameFromHome = false;
let currentRoute = '';

function route() {
  const m = location.hash.match(/^#\/app\/([^/?#]+)/);
  return m ? { name: 'app', id: decodeURIComponent(m[1]) } : { name: 'home' };
}

function render() {
  const r = route();
  const key = r.name + ':' + (r.id || '');
  const same = key === currentRoute;
  const y = scrollY;
  if (!catalog) {
    view.innerHTML = '';
  } else if (r.name === 'app') {
    view.innerHTML = appView(r.id);
    document.title = (byId(r.id) ? byId(r.id).name + ' · ' : '') + catalog.store.name;
  } else {
    view.innerHTML = homeView();
    document.title = catalog.store.name;
  }
  currentRoute = key;
  if (same) scrollTo(0, y);
  else scrollTo(0, r.name === 'home' ? homeScroll : 0);
  onScroll();
}

function getButton(app, cls = 'get') {
  const dl = downloads.get(app.id);
  if (dl) {
    return `<button type="button" class="${cls} ring" data-cancel="${app.id}" role="progressbar" aria-valuemin="0" aria-valuemax="100"
      aria-valuenow="${Math.round(dl.progress * 100)}" aria-label="Downloading ${esc(app.name)}. Tap to stop.">${ring(dl.progress)}</button>`;
  }
  const label = { get: 'Get', update: 'Update', open: 'Open' }[action(app)];
  return `<button type="button" class="${cls}" data-open="${app.id}" aria-label="${esc(label + ' ' + app.name)}">${label}</button>`;
}

function row(app, line) {
  return `<div class="row">
    <a class="row-main" href="#/app/${app.id}" data-go>
      <img class="icon" src="${esc(abs(app.icon))}" alt="" width="64" height="64">
      <span class="meta"><b>${esc(app.name)}</b>${line}</span>
    </a>
    ${getButton(app)}
  </div>`;
}

function homeView() {
  const { store, apps } = catalog;
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const featured = apps.find(a => a.featured) || apps[0];
  const updates = apps.filter(hasUpdate);
  const mine = apps.filter(installed);
  let html = `<div class="page">
    <header class="home-top">
      <div><div class="eyebrow">${esc(today)}</div><h1 class="large-title">${esc(store.name)}</h1></div>
      <img src="icons/icon-180.png" alt="" width="40" height="40">
    </header>`;

  if (!isStandalone() && !state.hideBanner) {
    html += `<div class="banner">
      <img src="icons/icon-180.png" alt="" width="52" height="52">
      <div class="txt"><b>${isIOS ? 'Put ' + esc(store.name) + ' on your Home Screen' : 'Get ' + esc(store.name) + ' on your iPhone'}</b>
        <p>${isIOS ? 'It opens full screen, like any other app.' : 'Open this page in Safari on your phone, then add it to the Home Screen.'}</p>
        <button type="button" class="get" data-install-store>Show me how</button></div>
      <button type="button" class="x" data-hide-banner aria-label="Dismiss">${ICON.x}</button>
    </div>`;
  }

  if (!apps.length) {
    html += `<div class="error"><b>No apps yet</b><p>Projects show up here once they're added to the catalog.</p></div>`;
  }

  if (featured) {
    const art = featured.hero || (featured.screenshots || [])[0];
    const v = latest(featured);
    html += `<div class="feature" style="--app:${esc(featured.color || '#333')}">
      <a class="feature-link" href="#/app/${featured.id}" data-go aria-label="${esc(featured.name)}"></a>
      <div class="art">${art ? `<img src="${esc(abs(art))}" alt="">` : ''}</div>
      <div class="copy"><div class="eyebrow">${hasUpdate(featured) ? 'Update available' : 'Featured ' + esc((featured.category || 'app').toLowerCase())}</div>
        <h2>${esc(featured.name)}</h2></div>
      <div class="strip">
        <img src="${esc(abs(featured.icon))}" alt="" width="44" height="44">
        <span class="meta"><b>${esc(featured.name)}</b><small>${esc(featured.subtitle || '')}${v ? ' · v' + esc(v.version) : ''}</small></span>
        ${getButton(featured)}
      </div>
    </div>`;
  }

  if (updates.length) {
    html += `<section class="section"><div class="section-head"><h2>Updates</h2><span>${updates.length} available</span></div>
      <div class="list">${updates.map(a => {
        const v = latest(a);
        const note = v && v.notes && v.notes[0] ? ': ' + esc(v.notes[0]) : '';
        return row(a, `<small class="upd"><span class="dot"></span>New in ${esc(v.version)}${note}</small>`);
      }).join('')}</div></section>`;
  }

  if (apps.length) {
    html += `<section class="section"><div class="section-head"><h2>All apps</h2><span>${apps.length}</span></div>
      ${apps.length > 4 ? `<label class="search">${ICON.search}<input type="search" id="q" placeholder="Search apps" autocomplete="off"></label>` : ''}
      <div class="list" id="all">${apps.map(a => row(a, `<small>${esc(a.subtitle || a.category || '')}</small>`)).join('')}</div>
      <div class="empty" id="none" hidden>No apps match that.</div>
    </section>`;
  }

  const used = mine.reduce((n, a) => n + (installed(a).bytes || 0), 0);
  html += `<p class="foot">${mine.length ? `${mine.length} app${mine.length > 1 ? 's' : ''} downloaded · ${fmtSize(used)} · they work offline<br>` : ''}
    New projects show up here as soon as they're added.<br>
    ${esc(store.name)} is unofficial: apps come from the web, so nothing goes through Apple.</p></div>`;
  return html;
}

function appView(id) {
  const app = byId(id);
  const nav = (title, share) => `<nav class="nav" id="nav">
    <button type="button" class="nav-btn" data-back>${ICON.back}<span>${esc(catalog.store.name)}</span></button>
    <span class="nav-title">${esc(title)}</span>
    ${share ? `<button type="button" class="nav-btn" data-share="${app.id}" aria-label="Share">${ICON.share}</button>` : '<span></span>'}
  </nav>`;
  if (!app) {
    return nav('', false) + `<div class="page app-page"><div class="error"><b>This app isn't here any more</b>
      <p>It may have been renamed or taken down.</p><button type="button" class="btn" data-back>See all apps</button></div></div>`;
  }
  const v = latest(app);
  const own = installed(app);
  const older = (app.versions || []).slice(1);
  const facts = [];
  if (v) facts.push({ label: 'Version', value: v.version });
  if (own && own.bytes) facts.push({ label: 'Size', value: fmtSize(own.bytes) });
  (app.facts || []).forEach(f => facts.push(f));
  const shots = app.screenshots || [];
  const paras = Array.isArray(app.description) ? app.description : (app.description ? [app.description] : []);

  let html = nav(app.name, true) + `<div class="page app-page">
    <header class="app-head">
      <img class="icon" src="${esc(abs(app.icon))}" alt="" width="118" height="118">
      <div class="meta">
        <h1>${esc(app.name)}</h1>
        <p class="sub">${esc(app.subtitle || '')}</p>
        <div class="actions">
          ${getButton(app, 'btn')}
          <button type="button" class="round" data-install="${app.id}" aria-label="Add ${esc(app.name)} to Home Screen">${ICON.add}</button>
        </div>
      </div>
    </header>`;

  if (facts.length) {
    html += `<div class="facts">${facts.map(f => `<div class="fact"><small>${esc(f.label)}</small><b>${esc(f.value)}</b></div>`).join('')}</div>`;
  }

  if (v) {
    html += `<section class="block">
      <div class="block-head"><h2>What's New</h2>${older.length ? '<button type="button" data-history>Version History</button>' : ''}</div>
      <div class="muted">${hasUpdate(app) ? '<span class="dot"></span>' : ''}Version ${esc(v.version)}${v.date ? ' · ' + fmtDate(v.date) : ''}</div>
      <ul class="notes">${(v.notes || []).map(n => `<li>${esc(n)}</li>`).join('')}</ul>
      <div class="history" id="history" hidden>${older.map(o => `<div class="ver">
        <div class="ver-head">Version ${esc(o.version)}<span>${o.date ? fmtDate(o.date) : ''}</span></div>
        <ul class="notes">${(o.notes || []).map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>`).join('')}</div>
    </section>`;
  }

  if (shots.length) {
    html += `<section class="block"><h2>Preview</h2><div class="shots">${shots.map((s, i) =>
      `<img src="${esc(abs(s))}" alt="${esc(app.name)} screenshot ${i + 1}" loading="${i ? 'lazy' : 'eager'}">`).join('')}</div></section>`;
  }

  if (paras.length) {
    html += `<section class="block prose">${paras.map(p => `<p>${esc(p)}</p>`).join('')}</section>`;
  }

  html += `<section class="block"><div class="install-card">
      <div class="glyph">${ICON.add}</div>
      <div class="txt"><b>Give it its own icon</b><p>Add ${esc(app.name)} to your Home Screen to open it straight from there.</p></div>
      <button type="button" class="get" data-install="${app.id}">How</button>
    </div></section>`;

  const url = new URL(entryURL(app));
  const info = [];
  if (app.category) info.push(['Category', esc(app.category)]);
  if (v) info.push(['Version', esc(v.version)]);
  if (v && v.date) info.push(['Updated', fmtDate(v.date)]);
  if (own) info.push(['On this device', `${own.bytes ? fmtSize(own.bytes) + ' · ' : ''}version ${esc(own.version)}`]);
  info.push(['Web address', `<a href="${esc(url.href)}" target="_blank" rel="noopener">${esc(url.host + url.pathname)}</a>`]);
  if (app.source) info.push(['Source code', `<a href="${esc(app.source)}" target="_blank" rel="noopener">View on GitHub</a>`]);
  html += `<section class="block"><h2>Information</h2><div class="info">${info.map(([k, val]) =>
    `<div class="info-row"><span>${k}</span><b>${val}</b></div>`).join('')}</div>
    ${own && !downloads.has(app.id) ? `<button type="button" class="danger" data-delete="${app.id}">Delete App</button>` : ''}
    </section></div>`;
  return html;
}

function errorView(err) {
  view.innerHTML = `<div class="page"><header class="home-top"><h1 class="large-title">Side Door</h1></header>
    <div class="error"><b>Can't reach the store</b><p>Check your connection and try again.<br><small>${esc(err && err.message)}</small></p>
    <button type="button" class="btn" data-retry>Try again</button></div></div>`;
}

/* ---------- Bottom sheet ---------- */
let sheetReturnFocus = null;
function openSheet(html) {
  sheetReturnFocus = document.activeElement;
  sheetBody.innerHTML = html;
  sheet.hidden = false;
  document.documentElement.classList.add('locked');
  const first = sheet.querySelector('.btn, button, a');
  if (first) first.focus({ preventScroll: true });
}
function closeSheet() {
  if (sheet.hidden) return;
  sheet.hidden = true;
  if (player.hidden) document.documentElement.classList.remove('locked');
  if (sheetReturnFocus && sheetReturnFocus.focus) sheetReturnFocus.focus({ preventScroll: true });
}

const shareKey = `<span class="kbd">${ICON.share}Share</span>`;
const addKey = `<span class="kbd">${ICON.add}Add to Home Screen</span>`;

function installSheet(app) {
  const name = app ? app.name : catalog.store.name;
  const icon = app ? abs(app.icon) : 'icons/icon-180.png';
  const url = app ? entryURL(app) : STORE_URL;
  const head = `<div class="who"><img class="icon" src="${esc(icon)}" alt="" width="60" height="60"><h2 id="sheet-title">Add ${esc(name)} to your Home Screen</h2></div>`;
  const copyBtn = `<button type="button" class="btn big soft" data-copy="${esc(url)}">Copy link</button>`;
  let body;

  if (isIOS) {
    const shareStep = `<li><span class="n">%N</span><span class="t">Tap ${shareKey}
      <small>Bottom of the screen in Safari. On newer iPhones, tap <b>•••</b> first.</small></span></li>`;
    const addStep = `<li><span class="n">%N</span><span class="t">Scroll down and tap ${addKey}</span></li>`;
    const doneStep = `<li><span class="n">%N</span><span class="t">Tap <b>Add</b>. ${esc(name)} gets its own icon.</span></li>`;
    const number = list => list.map((s, i) => s.replace('%N', i + 1)).join('');
    if (!app && !isStandalone()) {
      body = `<p class="lead">Three taps, right here in Safari.</p>
        <ol class="steps">${number([shareStep, addStep, doneStep])}</ol>`;
    } else {
      const openStep = `<li><span class="n">%N</span><span class="t">Open ${esc(name)} in Safari
        <small>${isStandalone() ? 'If it opens in a pop-up browser, tap its Safari button to move it over.' : 'It opens in a new tab.'}</small></span>
        <a class="get" href="${esc(url)}" target="_blank" rel="noopener">Open</a></li>`;
      body = `<p class="lead">You can already play it here in ${esc(catalog.store.name)}. This gives it an icon of its own.</p>
        <ol class="steps">${number([openStep, shareStep, addStep, doneStep])}</ol>
        <div class="btns">${copyBtn}</div>`;
    }
  } else if (isAndroid) {
    body = `<p class="lead">Chrome can install it like an app.</p>
      <ol class="steps">
        <li><span class="n">1</span><span class="t">Open ${esc(name)} in Chrome</span></li>
        <li><span class="n">2</span><span class="t">Tap the <b>⋮</b> menu</span></li>
        <li><span class="n">3</span><span class="t">Tap <b>Add to Home screen</b> or <b>Install app</b></span></li>
      </ol>
      <div class="btns">${app ? `<a class="btn big" href="${esc(url)}" target="_blank" rel="noopener">Open ${esc(name)}</a>` : ''}${copyBtn}</div>`;
  } else {
    body = `<p class="lead">This is easiest from your iPhone.</p>
      <ol class="steps">
        <li><span class="n">1</span><span class="t">Open this link in Safari on your iPhone<small>${esc(url)}</small></span></li>
        <li><span class="n">2</span><span class="t">Tap ${shareKey}, then ${addKey}</span></li>
      </ol>
      <div class="btns">${copyBtn}</div>
      <p class="fine">On a computer, Chrome and Edge can install it too: look for the install button in the address bar.</p>`;
  }
  const fine = app
    ? `Your iPhone keeps saved progress separately for each Home Screen app, so progress in ${esc(catalog.store.name)} doesn't carry over to the new icon.`
    : `Apps here come from the web, so there's no App Store download and nothing to sign or renew.`;
  openSheet(head + body + `<p class="fine">${fine}</p>`);
}

/* ---------- Player ---------- */
let current = null;
let frame = null;

async function openApp(id) {
  const app = byId(id);
  if (!app) return;
  closeSheet();
  if (app.embed === false) { window.open(entryURL(app), '_blank', 'noopener'); return; }
  const what = action(app);
  if (what === 'get' || what === 'update') { download(app); return; }
  let src = entryURL(app);
  if (canDownload && installed(app)) {
    // The downloaded copy is served by sw.js; give it a moment to be ready.
    const ready = await Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(r, 4000, false))]);
    if (ready) src = localEntry(app);
  }
  play(app, src);
}

function play(app, src) {
  current = app;
  // A fresh iframe each time keeps the store's back history clean.
  if (frame) frame.remove();
  frame = document.createElement('iframe');
  frame.title = app.name;
  frame.setAttribute('allow', 'fullscreen; autoplay; gamepad; accelerometer; gyroscope; clipboard-write; screen-wake-lock');
  frame.src = src;
  playerFrame.appendChild(frame);
  $('#pmenu-icon').src = abs(app.icon);
  $('#pmenu-title').textContent = app.name;
  pmenu.hidden = true;
  player.hidden = false;
  document.documentElement.classList.add('locked');
  placeFab(false);
  frame.addEventListener('load', () => { try { frame.contentWindow.focus(); } catch {} }, { once: true });
  if (app.orientation === 'landscape' && isTouch && matchMedia('(orientation: portrait)').matches) {
    toast('Turn your phone sideways for the best view', 3600);
  } else if (!localStorage.getItem('sidedoor:fabtip')) {
    toast('Tap the floating button to get back here', 3600);
    try { localStorage.setItem('sidedoor:fabtip', '1'); } catch {}
  }
}

function closeApp() {
  pmenu.hidden = true;
  player.hidden = true;
  if (frame) { frame.remove(); frame = null; }
  current = null;
  document.documentElement.classList.remove('locked');
  toastEl.hidden = true;
  render();
}

function openMenu() {
  pmenu.hidden = false;
  $('#pm-close').focus({ preventScroll: true });
}

/* Floating button: drag it anywhere, it snaps to the nearest side. */
const FAB = 46, EDGE = 8;
let fabPos = state.fab || { side: 'left', y: 0.36 };
function bounds() { return playerFrame.getBoundingClientRect(); }
function placeFab(animate) {
  const b = bounds();
  fab.classList.toggle('snap', !!animate);
  const x = fabPos.side === 'left' ? b.left + EDGE : b.right - FAB - EDGE;
  const y = Math.min(Math.max(b.top + fabPos.y * b.height - FAB / 2, b.top + EDGE), b.bottom - FAB - EDGE);
  fab.style.left = x + 'px';
  fab.style.top = y + 'px';
}
let drag = null;
fab.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  fab.setPointerCapture(e.pointerId);
  const r = fab.getBoundingClientRect();
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
  fab.classList.add('held');
  fab.classList.remove('snap');
});
fab.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
  drag.moved = true;
  fab.style.left = Math.min(Math.max(e.clientX - drag.dx, 0), innerWidth - FAB) + 'px';
  fab.style.top = Math.min(Math.max(e.clientY - drag.dy, 0), innerHeight - FAB) + 'px';
});
function endDrag(e, cancelled) {
  if (!drag || e.pointerId !== drag.id) return;
  fab.classList.remove('held');
  if (drag.moved) {
    const r = fab.getBoundingClientRect();
    const b = bounds();
    fabPos = { side: r.left + FAB / 2 < b.left + b.width / 2 ? 'left' : 'right', y: (r.top + FAB / 2 - b.top) / b.height };
    state.fab = fabPos;
    save();
    placeFab(true);
  } else if (!cancelled) {
    openMenu();
  }
  drag = null;
}
fab.addEventListener('pointerup', e => endDrag(e, false));
fab.addEventListener('pointercancel', e => endDrag(e, true));
fab.addEventListener('click', e => { if (e.detail === 0) openMenu(); }); // keyboard / screen reader activation
addEventListener('resize', () => { if (!player.hidden) placeFab(false); });

$('#pm-close').addEventListener('click', closeApp);
$('#pm-reload').addEventListener('click', () => {
  pmenu.hidden = true;
  try { frame.contentWindow.location.reload(); } catch { if (current) openApp(current.id); }
});
$('#pm-install').addEventListener('click', () => { pmenu.hidden = true; if (current) installSheet(current); });
pmenu.addEventListener('click', e => { if (e.target.closest('[data-pclose]')) pmenu.hidden = true; });

/* ---------- Events ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-open],[data-cancel],[data-delete],[data-install],[data-install-store],[data-hide-banner],[data-back],[data-share],[data-history],[data-copy],[data-retry],[data-close],[data-go]');
  if (!t) return;
  const d = t.dataset;
  if (d.open) { e.preventDefault(); openApp(d.open); }
  else if (d.cancel) { const dl = downloads.get(d.cancel); if (dl) dl.ctrl.abort(); }
  else if (d.delete) { const app = byId(d.delete); if (app) deleteApp(app); }
  else if (d.install) { installSheet(byId(d.install)); }
  else if ('installStore' in d) { installSheet(null); }
  else if ('hideBanner' in d) { state.hideBanner = true; save(); render(); }
  else if ('go' in d) { homeScroll = scrollY; cameFromHome = true; }
  else if ('back' in d) {
    if (cameFromHome) { cameFromHome = false; history.back(); }
    else location.hash = '';
  }
  else if (d.share) {
    const app = byId(d.share);
    const data = { title: app.name, text: app.subtitle || app.name, url: listingURL(app) };
    if (navigator.share) { try { await navigator.share(data); } catch {} }
    else copy(data.url);
  }
  else if ('history' in d) {
    const h = $('#history');
    h.hidden = !h.hidden;
    t.textContent = h.hidden ? 'Version History' : 'Hide';
  }
  else if (d.copy) { copy(d.copy); }
  else if ('retry' in d) { boot(); }
  else if ('close' in d) { closeSheet(); }
});

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Link copied'); }
  catch { prompt('Copy this link', text); }
}

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!sheet.hidden) closeSheet();
  else if (!pmenu.hidden) pmenu.hidden = true;
});

document.addEventListener('input', e => {
  if (e.target.id !== 'q') return;
  const q = e.target.value.trim().toLowerCase();
  let shown = 0;
  document.querySelectorAll('#all .row').forEach((r, i) => {
    const a = catalog.apps[i];
    const hit = !q || [a.name, a.subtitle, a.category].join(' ').toLowerCase().includes(q);
    r.hidden = !hit;
    if (hit) shown++;
  });
  $('#none').hidden = shown > 0;
});

function onScroll() {
  const nav = $('#nav');
  if (nav) nav.classList.toggle('scrolled', scrollY > 120);
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('hashchange', () => { if (route().name === 'home') cameFromHome = false; closeSheet(); render(); });
document.addEventListener('touchstart', () => {}, { passive: true }); // lets :active styles work on iOS

// Pick up catalog changes when the store comes back to the foreground.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && catalog && Date.now() - lastFetch > 30000) {
    fetchCatalog().then(changed => { if (changed && player.hidden) render(); }).catch(() => {});
  }
});

async function boot() {
  history.scrollRestoration = 'manual';
  const cached = (() => { try { return localStorage.getItem(CATALOG_KEY); } catch { return null; } })();
  if (cached && !catalog) { try { useCatalog(cached); render(); } catch { catalog = null; } }
  try {
    const changed = await fetchCatalog();
    if (changed || !view.firstChild) render();
  } catch (err) {
    if (!catalog) errorView(err);
  }
  tidy().catch(() => {});
}

if (canDownload) {
  navigator.serviceWorker.register('sw.js').catch(err => console.warn('Side Door offline support unavailable', err));
}

boot();
})();
