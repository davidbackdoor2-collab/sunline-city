/* Side Door: an unofficial app store for the web apps we build.
   Reads apps.json, lists the apps, runs them full screen inside the store,
   and walks you through putting any of them on the Home Screen. */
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

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const isStandalone = () => navigator.standalone === true ||
  matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
const isTouch = matchMedia('(pointer: coarse)').matches;

const ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5L12 3l4.5 4.5"/><path d="M8 10H6.5A2.5 2.5 0 0 0 4 12.5v6A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-6a2.5 2.5 0 0 0-2.5-2.5H16"/></svg>',
  add: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
  x: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>',
};

/* ---------- Saved state ---------- */
const state = (() => {
  const base = { seen: {}, fab: null, hideBanner: false };
  try { return Object.assign(base, JSON.parse(localStorage.getItem(STATE_KEY) || '{}')); }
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
  data.apps = data.apps.filter(a => a && a.id && a.name && a.url);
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
const versionOf = app => (latest(app) ? String(latest(app).version) : '');
const hasUpdate = app => state.seen[app.id] != null && state.seen[app.id] !== versionOf(app);
const listingURL = app => STORE_URL + '#/app/' + encodeURIComponent(app.id);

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

let toastTimer = 0;
function toast(msg, ms = 2600) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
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

function getButton(app, label = 'Open') {
  return `<button type="button" class="get" data-open="${esc(app.id)}" aria-label="${esc(label + ' ' + app.name)}">${esc(label)}</button>`;
}

function row(app, line) {
  return `<div class="row">
    <a class="row-main" href="#/app/${encodeURIComponent(app.id)}" data-go>
      <img class="icon" src="${esc(abs(app.icon))}" alt="" width="64" height="64">
      <span class="meta"><b>${esc(app.name)}</b>${line}</span>
    </a>
    ${getButton(app, hasUpdate(app) ? 'Update' : 'Open')}
  </div>`;
}

function homeView() {
  const { store, apps } = catalog;
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const featured = apps.find(a => a.featured) || apps[0];
  const updates = apps.filter(hasUpdate);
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
      <a class="feature-link" href="#/app/${encodeURIComponent(featured.id)}" data-go aria-label="${esc(featured.name)}"></a>
      <div class="art">${art ? `<img src="${esc(abs(art))}" alt="">` : ''}</div>
      <div class="copy"><div class="eyebrow">${hasUpdate(featured) ? 'Just updated' : 'Featured ' + esc((featured.category || 'app').toLowerCase())}</div>
        <h2>${esc(featured.name)}</h2></div>
      <div class="strip">
        <img src="${esc(abs(featured.icon))}" alt="" width="44" height="44">
        <span class="meta"><b>${esc(featured.name)}</b><small>${esc(featured.subtitle || '')}${v ? ' · v' + esc(v.version) : ''}</small></span>
        ${getButton(featured)}
      </div>
    </div>`;
  }

  if (updates.length) {
    html += `<section class="section"><div class="section-head"><h2>Updated</h2><span>since you last played</span></div>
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

  html += `<p class="foot">New projects show up here as soon as they're added.<br>
    ${esc(store.name)} is unofficial: apps run from the web, so nothing goes through Apple.</p></div>`;
  return html;
}

function appView(id) {
  const app = byId(id);
  const nav = (title, share) => `<nav class="nav" id="nav">
    <button type="button" class="nav-btn" data-back>${ICON.back}<span>${esc(catalog.store.name)}</span></button>
    <span class="nav-title">${esc(title)}</span>
    ${share ? `<button type="button" class="nav-btn" data-share="${esc(id)}" aria-label="Share">${ICON.share}</button>` : '<span></span>'}
  </nav>`;
  if (!app) {
    return nav('', false) + `<div class="page app-page"><div class="error"><b>This app isn't here any more</b>
      <p>It may have been renamed or taken down.</p><button type="button" class="btn" data-back>See all apps</button></div></div>`;
  }
  const v = latest(app);
  const older = (app.versions || []).slice(1);
  const facts = [];
  if (v) facts.push({ label: 'Version', value: v.version });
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
          <button type="button" class="btn" data-open="${esc(app.id)}">${hasUpdate(app) ? 'Update' : 'Open'}</button>
          <button type="button" class="round" data-install="${esc(app.id)}" aria-label="Add ${esc(app.name)} to Home Screen">${ICON.add}</button>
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
      <button type="button" class="get" data-install="${esc(app.id)}">How</button>
    </div></section>`;

  const info = [];
  if (app.category) info.push(['Category', esc(app.category)]);
  if (v) info.push(['Version', esc(v.version)]);
  if (v && v.date) info.push(['Updated', fmtDate(v.date)]);
  info.push(['Address', `<a href="${esc(abs(app.url))}" target="_blank" rel="noopener">${esc(new URL(abs(app.url)).host + new URL(abs(app.url)).pathname)}</a>`]);
  if (app.source) info.push(['Source code', `<a href="${esc(app.source)}" target="_blank" rel="noopener">View on GitHub</a>`]);
  html += `<section class="block"><h2>Information</h2><div class="info">${info.map(([k, val]) =>
    `<div class="info-row"><span>${k}</span><b>${val}</b></div>`).join('')}</div></section></div>`;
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
  const url = app ? abs(app.url) : STORE_URL;
  const head = `<div class="who"><img class="icon" src="${esc(icon)}" alt="" width="72" height="72"><h2 id="sheet-title">Add ${esc(name)} to your Home Screen</h2></div>`;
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
      body = `<p class="lead">You can already play it from here. This gives it an icon of its own.</p>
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
  openSheet(head + body + `<p class="fine">Apps here are websites, so there's no App Store download and nothing to sign or renew.</p>`);
}

/* ---------- Player ---------- */
let current = null;
let frame = null;

function openApp(id) {
  const app = byId(id);
  if (!app) return;
  closeSheet();
  if (app.embed === false) { // sites that refuse to run inside another page
    window.open(abs(app.url), '_blank', 'noopener');
    state.seen[app.id] = versionOf(app); save(); render();
    return;
  }
  current = app;
  state.seen[app.id] = versionOf(app);
  save();
  // A fresh iframe each time keeps the store's back history clean.
  if (frame) frame.remove();
  frame = document.createElement('iframe');
  frame.title = app.name;
  frame.setAttribute('allow', 'fullscreen; autoplay; gamepad; accelerometer; gyroscope; clipboard-write; web-share; screen-wake-lock');
  frame.src = abs(app.url);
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
  render();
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
  const t = e.target.closest('[data-open],[data-install],[data-install-store],[data-hide-banner],[data-back],[data-share],[data-history],[data-copy],[data-retry],[data-close],[data-go]');
  if (!t) return;
  const d = t.dataset;
  if (d.open) { e.preventDefault(); openApp(d.open); }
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

// Pick up catalog changes when the store comes back to the foreground.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && catalog && Date.now() - lastFetch > 30000) {
    fetchCatalog().then(changed => { if (changed && player.hidden) render(); }).catch(() => {});
  }
});

async function boot() {
  history.scrollRestoration = 'manual';
  const cached = (() => { try { return localStorage.getItem(CATALOG_KEY); } catch { return null; } })();
  document.addEventListener('touchstart', () => {}, { passive: true }); // lets :active styles work on iOS
  if (cached && !catalog) { try { useCatalog(cached); render(); } catch { catalog = null; } }
  try {
    const changed = await fetchCatalog();
    if (changed || !view.firstChild) render();
  } catch (err) {
    if (!catalog) errorView(err);
  }
}

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

boot();
})();
