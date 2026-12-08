// ---------- the big map in the pause menu ----------
// Always drawn at the canvas's real size (a ResizeObserver repaints when the panel changes), never stretched.
// Drag to move, pinch or scroll to zoom, +/- buttons, centre on me; a tap (not a drag) sets or clears a waypoint.
const BM = { zoom: 1, cx: MAPX0 + MAPW / 2, cz: MAPZ0 + MAPH / 2, ptrs: new Map(), moved: 0, raf: 0, pinch: null, ready: false };
const MAP_ORDER = ['road', 'sand', 'walk', 'pier', 'lot', 'park', 'b'];
const bmDpr = () => Math.min(2, devicePixelRatio || 1);

function bmView(c) {
  const fit = Math.min(c.width / MAPW, c.height / MAPH) * 0.96, s = fit * BM.zoom;
  const hw = c.width / 2 / s, hh = c.height / 2 / s;
  // never pan the island off the screen
  BM.cx = hw >= MAPW / 2 ? MAPX0 + MAPW / 2 : clamp(BM.cx, MAPX0 + hw, MAPX0 + MAPW - hw);
  BM.cz = hh >= MAPH / 2 ? MAPZ0 + MAPH / 2 : clamp(BM.cz, MAPZ0 + hh, MAPZ0 + MAPH - hh);
  return { fit, s, ox: c.width / 2 - (BM.cx - MAPX0) * s, oz: c.height / 2 - (BM.cz - MAPZ0) * s };
}
function bmPaintSoon() { if (!BM.raf) BM.raf = requestAnimationFrame(paintBigMap); }

// the side panel (stats, jobs, players) and then the map
function drawBigMap() {
  const f = player.vehicle || player;
  const st = [['Money', '$' + player.money.toLocaleString()], ['Story', `${Math.min(stats.story, STORY.length)} of ${STORY.length} jobs`], ['Sun Tokens', `${stats.tokens.size} of ${TOKENS.length}`], ['Taxi fares', String(stats.fares)], ['Stunt jumps', String(stats.stunts)], ['Best airtime', stats.best ? stats.best.toFixed(1) + 's' : '–'], ['Location', placeName(f.x, f.z)]];
  $('stats').innerHTML = st.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('');
  renderJobs(); renderOnlineList();
  initBigMap();
  bmPaintSoon(); // after the panel has laid out
}

function paintBigMap() {
  BM.raf = 0;
  const c = $('bigmap'); if (!c || $('pause').hidden) return;
  const r = c.getBoundingClientRect(), dpr = bmDpr();
  const W = Math.max(10, Math.round(r.width * dpr)), H = Math.max(10, Math.round(r.height * dpr));
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d'), { s, ox, oz } = bmView(c);
  const tm = (x, z) => [ox + (x - MAPX0) * s, oz + (z - MAPZ0) * s];
  g.fillStyle = '#1d6f9e'; g.fillRect(0, 0, W, H);
  if (s <= MSC * 1.05) { g.imageSmoothingEnabled = true; g.drawImage(mapCanvas, ox, oz, MAPW * s, MAPH * s); }
  else { // zoomed in: draw the blocks as shapes so they stay sharp
    const x0 = MAPX0 - ox / s, z0 = MAPZ0 - oz / s, x1 = x0 + W / s, z1 = z0 + H / s;
    for (const k of MAP_ORDER) {
      g.fillStyle = MAPCOL[k];
      for (const q of mapRects) if (q[4] === k && q[2] > x0 && q[0] < x1 && q[3] > z0 && q[1] < z1) {
        const a = tm(q[0], q[1]), b = tm(q[2], q[3]);
        g.fillRect(Math.floor(a[0]), Math.floor(a[1]), Math.ceil(b[0] - a[0]) + 1, Math.ceil(b[1] - a[1]) + 1);
      }
    }
    g.fillStyle = '#e9e0cc'; { const a = tm(-22, -22), b = tm(-20, CITYZ + 22); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
  }
  const label = (t, x, y, size, fill, rot) => { g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.font = size; g.lineJoin = 'round'; g.lineWidth = 3 * dpr; g.strokeStyle = 'rgba(27,13,18,.85)'; g.strokeText(t, 0, 0); g.fillStyle = fill; g.fillText(t, 0, 0); g.restore(); };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const zl = clamp(0.85 + BM.zoom * 0.15, 1, 1.5);
  const sf = `600 ${Math.round(9 * dpr * zl)}px Barlow, sans-serif`;
  // street names: a few when zoomed out, all of them when zoomed in
  const xs = BM.zoom >= 2 ? [...Array(N + 1).keys()] : [2, 5, 8, N], zs = BM.zoom >= 2 ? [...Array(NZ + 1).keys()] : [3, 5, 8, 11, 13, 16];
  for (const i of xs) if (XROADS[i]) for (const j of (BM.zoom >= 2 ? [2.5, 6.5, 10.5, 14.5] : [i === N ? 8.5 : 6.5])) { const [x, y] = tm(i * P, j * P); label(XROADS[i], x, y, sf, '#fff', -Math.PI / 2); }
  for (const j of zs) if (ZROADS[j]) for (const i of (BM.zoom >= 2 ? [1.5, 4.5, 7.5] : [6.5])) { const [x, y] = tm(i * P, j * P); label(ZROADS[j], x, y, sf, '#fff'); }
  const bf = `800 ${Math.round(13 * dpr * zl)}px "Barlow Semi Condensed", sans-serif`;
  for (const [t, x, z] of [['DOWNTOWN', 4.5 * P, 2.5 * P], ['THE DOCKS', 3.3 * P, 7.5 * P], ['SUNLINE BEACH', CITY + 46, 2.5 * P], ['MAGNOLIA HEIGHTS', 1.5 * P, 0.5 * P], ['CYPRESS FLATS', 7.5 * P, 9.5 * P], ['SUNLINE PIER', CITY + 150, PIERZ - 14], ['PALM HOLLOW', 3 * P, 10.5 * P], ['PORT SUNLINE', 3 * P, 16.5 * P], ['MARINA', SHORE + 70, MARINA.z0 - 34]]) { const [x2, y2] = tm(x, z); label(t, x2, y2, bf, '#fff7ec'); }
  { const [x, y] = tm((BASE.x0 + BASE.x1) / 2, BASE.z0 + 70); label('FORT PELICAN', x, y, bf, '#ffd9d0'); const [x2, y2] = tm((BASE.x0 + BASE.x1) / 2, BASE.z0 + 92); label('restricted', x2, y2, sf, '#ffd9d0'); }
  const bs = dpr * clamp(0.9 + BM.zoom * 0.1, 1, 1.4);
  TOKENS.forEach((t, i) => { if (!stats.tokens.has(i)) { const [x, y] = tm(t[0], t[1]); drawBlip(g, x, y, 4 * bs, '#ff9f1c'); } });
  for (const p of parkSpots) if (p.type === 'heli') { const [x, y] = tm(p.x, p.z); drawBlip(g, x, y, 7 * bs, '#ffffff', 'H'); }
  for (const p of parkSpots) if (p.type === 'jetski') { const [x, y] = tm(p.x, p.z); drawBlip(g, x, y, 5 * bs, '#19d3a2'); }
  for (const p of GUNSHOPS) { const [x, y] = tm(p.x, p.z); drawGunIcon(g, x, y, 9 * bs); }
  for (const gh of ghosts.list) if (gh.have) { const [x, y] = tm(gh.x, gh.z); drawBlip(g, x, y, 6 * bs, '#8be9c8'); }
  eventBlips(b => { const [x, y] = tm(b.x, b.z); drawBlip(g, x, y, 5 * bs, '#ffb020'); });
  for (const t of currentTargets()) { const [x, y] = tm(t.x, t.z); drawBlip(g, x, y, (t.kind === 'contact' ? 10 : 8) * bs, t.kind === 'obj' ? '#ffd23f' : t.kind === 'way' ? '#c77dff' : '#ff5b3a', t.letter); }
  const f = player.vehicle || player, [px, py] = tm(f.x, f.z), h = player.vehicle ? player.vehicle.h : player.h, a = 11 * bs, b2 = 8 * bs;
  g.beginPath(); g.moveTo(px + Math.sin(h) * a, py + Math.cos(h) * a); g.lineTo(px - Math.sin(h + 0.6) * b2, py - Math.cos(h + 0.6) * b2); g.lineTo(px - Math.sin(h - 0.6) * b2, py - Math.cos(h - 0.6) * b2); g.closePath();
  g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5 * dpr; g.strokeStyle = '#1b0d12'; g.stroke();
  $('bm-out').disabled = BM.zoom <= 1.001; $('bm-in').disabled = BM.zoom >= 9.99;
}

// zoom by k keeping the map point under (clientX, clientY) where it is
function bmZoomAt(clientX, clientY, k) {
  const c = $('bigmap'), r = c.getBoundingClientRect(), dpr = bmDpr();
  const px = (clientX - r.left) * dpr, py = (clientY - r.top) * dpr, v = bmView(c);
  const wx = MAPX0 + (px - v.ox) / v.s, wz = MAPZ0 + (py - v.oz) / v.s;
  BM.zoom = clamp(BM.zoom * k, 1, 10);
  const s2 = v.fit * BM.zoom;
  BM.cx = wx - (px - c.width / 2) / s2; BM.cz = wz - (py - c.height / 2) / s2;
  bmPaintSoon();
}
function bmCentre(k) { const r = $('bigmap').getBoundingClientRect(); bmZoomAt(r.left + r.width / 2, r.top + r.height / 2, k); }
function bmTap(clientX, clientY) {
  const c = $('bigmap'), r = c.getBoundingClientRect(), dpr = bmDpr(), v = bmView(c);
  const x = MAPX0 + ((clientX - r.left) * dpr - v.ox) / v.s, z = MAPZ0 + ((clientY - r.top) * dpr - v.oz) / v.s;
  const near = 24 * dpr / v.s;
  if (GAME.waypoint && Math.hypot(GAME.waypoint[0] - x, GAME.waypoint[1] - z) < Math.max(near, 12)) GAME.waypoint = null; else GAME.waypoint = [x, z];
  bmPaintSoon();
}

function initBigMap() {
  if (BM.ready) return; BM.ready = true;
  const c = $('bigmap');
  if (window.ResizeObserver) new ResizeObserver(() => bmPaintSoon()).observe(c);
  addEventListener('resize', bmPaintSoon);
  const pts = () => [...BM.ptrs.values()];
  c.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { c.setPointerCapture(e.pointerId); } catch (er) { }
    BM.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (BM.ptrs.size === 1) BM.moved = 0;
    if (BM.ptrs.size === 2) { const [a, b] = pts(); BM.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; BM.moved = 99; }
  });
  c.addEventListener('pointermove', e => {
    const p = BM.ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (BM.ptrs.size === 1) {
      BM.moved += Math.abs(dx) + Math.abs(dy);
      if (BM.moved > 6) { const v = bmView(c), dpr = bmDpr(); BM.cx -= dx * dpr / v.s; BM.cz -= dy * dpr / v.s; bmPaintSoon(); }
    } else if (BM.ptrs.size === 2 && BM.pinch) {
      const [a, b] = pts(), d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      bmZoomAt(mx, my, d / BM.pinch.d);
      const v = bmView(c), dpr = bmDpr(); BM.cx -= (mx - BM.pinch.mx) * dpr / v.s; BM.cz -= (my - BM.pinch.my) * dpr / v.s;
      BM.pinch = { d, mx, my }; bmPaintSoon();
    }
  });
  const up = e => {
    if (!BM.ptrs.has(e.pointerId)) return;
    BM.ptrs.delete(e.pointerId);
    if (BM.ptrs.size < 2) BM.pinch = null;
    if (BM.ptrs.size === 0 && BM.moved <= 6 && e.type === 'pointerup') bmTap(e.clientX, e.clientY);
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => { e.preventDefault(); bmZoomAt(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -120, 120) * 0.0025)); }, { passive: false });
  c.addEventListener('dblclick', e => e.preventDefault());
  $('bm-in').onclick = () => bmCentre(1.6);
  $('bm-out').onclick = () => bmCentre(1 / 1.6);
  $('bm-me').onclick = () => { const f = player.vehicle || player; BM.zoom = Math.max(BM.zoom, 3); BM.cx = f.x; BM.cz = f.z; bmPaintSoon(); };
}
