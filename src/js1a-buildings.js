// ---------- detailed buildings ----------
// Walls stay flat quads. The wall shader (WALL_GLSL) draws every window from the `fac` attribute
// [style + 10 * kind, seed, bay width, floor height] and uv = (bays, floors) / 8: recess, frame, glass and the room behind it.
// Whatever sticks out of a wall or stands on a roof is real geometry, merged per 2 x 2 blocks so distant chunks can be hidden.
const FAC = { plaster: 0, brick: 1, concrete: 2, glass: 3, stone: 4, metal: 5 };
const KIND = { upper: 0, shop: 1, lobby: 2, home: 3, blank: 4, upperBack: 5 }; // upperBack: no balconies, some bays bricked up
const BAY = [3.6, 3.2, 4.2, 1.7, 3.4, 4], FLOOR = [3.4, 3.4, 3.6, 3.6, 3.7, 4];
const BRICKS = [0xa8573f, 0x97503f, 0xb5694f, 0x8a4a3a, 0xbf8262, 0x7d5c50], AWN = [0xc8452f, 0x1f7a5c, 0x2a5fa8, 0xd9942b, 0x7a2f5a, 0x2f3b46];
// two layers: 'big' (cornices, parapets, slabs, roof gear) shapes the skyline, 'fine' (rails, pipes, awnings...) only matters close up
const BD = { chunks: new Map(), signG: new Geo(), size: { big: 2 * P, fine: P, rail: P } };
const bdGeo = (B, layer) => { const s = BD.size[layer], k = [layer, Math.floor((B.x0 + B.x1) / 2 / s), Math.floor((B.z0 + B.z1) / 2 / s)].join(); let g = BD.chunks.get(k); if (!g) BD.chunks.set(k, g = new Geo()); return g; };
// its own random stream, so the detail never disturbs srand(): missions and multiplayer rely on that layout
const bdRand = (x, z) => { let s = Math.abs(Math.round(x * 131 + z * 977)) % 2147483645 + 1; const r = () => (s = s * 16807 % 2147483647) / 2147483647; r(); r(); return r; };

// a point on side k of footprint B (0 +x, 1 -x, 2 +z, 3 -z): u runs along the wall from its left end seen from outside, o outwards
const wallPt = (B, k, u, y, o) => k === 0 ? [B.x1 + o, y, B.z1 - u] : k === 1 ? [B.x0 - o, y, B.z0 + u] : k === 2 ? [B.x0 + u, y, B.z1 + o] : [B.x1 - u, y, B.z0 - o];
const wallLen = (B, k) => k < 2 ? B.z1 - B.z0 : B.x1 - B.x0;
function wbox(G, B, k, u0, u1, y0, y1, o0, o1, col, bottom) { // the face against the wall is left out
  const q = (...v) => G.quad(...v.map(([u, y, o]) => wallPt(B, k, u, y, o)), col);
  q([u0, y0, o1], [u1, y0, o1], [u1, y1, o1], [u0, y1, o1]); q([u0, y0, o0], [u0, y0, o1], [u0, y1, o1], [u0, y1, o0]); q([u1, y0, o1], [u1, y0, o0], [u1, y1, o0], [u1, y1, o1]); q([u0, y1, o1], [u1, y1, o1], [u1, y1, o0], [u0, y1, o0]);
  if (bottom) q([u0, y0, o0], [u1, y0, o0], [u1, y0, o1], [u0, y0, o1]);
  if (o0 < 0 || o0 > 0.3) q([u1, y0, o0], [u0, y0, o0], [u0, y1, o0], [u1, y1, o0]);
}
// a railing round three sides of a slab: cut-out texture on single quads
function rail(B, k, u0, u1, y, o) {
  const G = bdGeo(B, 'rail'), h = 1.02, seg = (a, b, w) => G.quad(wallPt(B, k, a[0], y, a[1]), wallPt(B, k, b[0], y, b[1]), wallPt(B, k, b[0], y + h, b[1]), wallPt(B, k, a[0], y + h, a[1]), C(0xffffff), [0, 0, w, 0, w, 1, 0, 1]);
  seg([u0, o], [u1, o], (u1 - u0) / 0.96); seg([u0, 0], [u0, o], o / 0.96); seg([u1, o], [u1, 0], o / 0.96);
}
// does side k look onto a street (rather than into the block)?
function onStreet(B, k) {
  if (B.x0 < 0) return false;
  const v = [B.x1, B.x0, B.z1, B.z0][k], m = ((v % P) + P) % P, e = HR + SWK + 5;
  return k % 2 === 0 ? m > P - e : m < e;
}

// the four walls of one storey stack. kinds: ground-floor kind per side, or null when it stands on another tier
function facade(B, y0, y1, col, style, seed, kinds, gh, ao) {
  const ou = (seed % 8) / 8, ov = ((seed >> 3) % 8) / 8, yb = y0 + gh, rest = y1 - yb, nf = Math.max(1, Math.round(rest / FLOOR[style]));
  const dk = col.clone().multiplyScalar(ao), hi = col.clone().multiplyScalar(y1 > 20 ? 1.08 : 1);
  const wall = (k, a, b, kind, bay, rows, c0, c1) => {
    const w = wallLen(B, k), n = Math.max(1, Math.round(w / bay));
    bg.fv = [style + 10 * kind, seed, w / n, (b - a) / rows];
    bg.quad(wallPt(B, k, 0, a, 0), wallPt(B, k, w, a, 0), wallPt(B, k, w, b, 0), wallPt(B, k, 0, b, 0), col, [ou, ov, ou + n / 8, ov, ou + n / 8, ov + rows / 8, ou, ov + rows / 8], [c0, c0, c1, c1]);
  };
  for (let k = 0; k < 4; k++) {
    if (gh) wall(k, y0, yb, kinds[k], kinds[k] === KIND.shop ? 4 : kinds[k] === KIND.lobby ? 3.4 : BAY[style], 1, dk, col);
    if (rest > 0.05) wall(k, yb, y1, rest < 2.2 ? KIND.blank : onStreet(B, k) ? KIND.upper : KIND.upperBack, BAY[style], nf, gh ? col : dk, hi);
  }
  return { nf, fh: rest / nf, yb };
}
function roofQuad(B, y, col, style, seed) { bg.fv = [style + 10 * KIND.blank, seed, 4, 4]; bg.quad([B.x0, y, B.z1], [B.x1, y, B.z1], [B.x1, y, B.z0], [B.x0, y, B.z0], col, ROOFUV); }
// corrugated steel: warehouses, hangars, containers
function metalBox(x0, y0, z0, x1, y1, z1, col, o) { bg.fv = [FAC.metal + 10 * KIND.blank, 0, 4, 4]; bg.box(x0, y0, z0, x1, y1, z1, col, o); }

const SHOP_NAMES = [['PALMETTO RECORDS', '#1d3557', '#ffd23f'], ['DOS GATOS CANTINA', '#b5331f', '#fff1d6'], ['LUNA LAUNDRY', '#7ec8e3', '#12324a'], ['TIDEWATER BOOKS', '#2f4538', '#f3e6c4'],
  ['KIKO RAMEN', '#161616', '#ff5b3a'], ['SOL BARBER CO.', '#f4ecd8', '#a3281c'], ['MANGO ST. DELI', '#f2a93b', '#3a1f0e'], ['NEPTUNE PAWN', '#26215c', '#c6ff2e'],
  ['CASA VERDE FLORIST', '#3f8f5b', '#fff7ec'], ['THE WAX ROOM', '#0f0f14', '#ff7eb6'], ['BODEGA AZUL', '#1766c2', '#ffffff'], ['PELICAN PHARMACY', '#ffffff', '#138a52'],
  ['CORAL CYCLE WORKS', '#ff6f59', '#1b0d12'], ['MARLIN HARDWARE', '#5a3a22', '#ffd98a'], ['SUNSET OPTICAL', '#3b2a4a', '#ffb38a'], ['HALF MOON CAFE', '#5b2a1c', '#ffe9c9']];
function shopSignTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  SHOP_NAMES.forEach(([t, bgc, fg], i) => {
    g.fillStyle = bgc; g.fillRect(0, i * 64, 1024, 64); g.strokeStyle = fg; g.globalAlpha = 0.5; g.lineWidth = 2; g.strokeRect(8, i * 64 + 6, 1008, 52); g.globalAlpha = 1;
    g.save(); g.translate(512, i * 64 + 34); g.scale(1.35, 1); g.fillStyle = fg; g.font = '40px Bungee, Impact, sans-serif'; g.fillText(t, 0, 0, 700); g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

// everything that is not the flat wall: street front, balconies, fire escapes, cornices
function dressWalls(B, h, col, style, seed, F, kinds, gh, R, plain) {
  const G = bdGeo(B, 'big'), H = bdGeo(B, 'fine'), slick = style === FAC.glass;
  const trim = slick ? C(0x59626b) : col.clone().lerp(C(0xf3eee4), style === FAC.brick ? 0.75 : 0.45), dark = C(0x2b2e33), steel = C(0x3a3f45), tall = h > 25;
  const bp = (seed >> 6) % 4, balc = (style === FAC.plaster || style === FAC.concrete) && bp >= 2 && !plain && !tall, awc = C(AWN[seed % AWN.length]), cream = C(0xf4ead6);
  let escape = style === FAC.brick && F.nf >= 2 && !plain && R() < 0.6;
  for (let k = 0; k < 4; k++) {
    const w = wallLen(B, k), n = Math.max(1, Math.round(w / BAY[style])), cw = w / n, street = onStreet(B, k), wb = (...a) => wbox(G, B, k, ...a), wf = (...a) => wbox(H, B, k, ...a);
    if (!slick) {
      wb(-0.22, w + 0.22, h - 0.5, h - 0.24, 0, 0.22, trim); wb(-0.4, w + 0.4, h - 0.24, h, 0, 0.4, trim, true); // cornice
      if (gh && h - gh > 2.2) wb(-0.12, w + 0.12, F.yb - 0.14, F.yb + 0.1, 0, 0.13, trim); // band over the ground floor
      if (street && !tall && (style === FAC.brick || style === FAC.stone)) for (let u = 0.3; u < w - 0.3; u += 0.9) wf(u, u + 0.34, h - 0.78, h - 0.5, 0, 0.17, trim); // brackets under the cornice
    } else for (let r = 0; r <= F.nf; r += 4) wb(-0.12, w + 0.12, F.yb + r * F.fh - 0.12, F.yb + r * F.fh + 0.12, 0, 0.16, trim);
    if (tall && !slick && !plain) { const st = style === FAC.concrete ? 2 : 1; for (let c = 0; c <= n; c += st) wb(clamp(c * cw - 0.2, 0, w - 0.4), clamp(c * cw + 0.2, 0.4, w), F.yb, h - 0.5, 0, 0.24, col); } // ribs
    if (slick) for (const u of [-0.14, w - 0.14]) wb(u, u + 0.28, F.yb, h, -0.14, 0.14, trim); // corner posts
    if (balc && street) for (let r = 0; r < F.nf; r++) for (let c = 0; c < n; c += bp) { // balconies, in step with the shader's french doors
      const u0 = c * cw + 0.2, u1 = (c + 1) * cw - 0.2, y = F.yb + r * F.fh, solid = seed & 256;
      wb(u0, u1, y - 0.14, y + 0.03, 0, 1.2, trim, true);
      if (solid) { wb(u0, u1, y, y + 0.95, 1.1, 1.2, trim); wb(u0, u0 + 0.1, y, y + 0.95, 0, 1.1, trim); wb(u1 - 0.1, u1, y, y + 0.95, 0, 1.1, trim); } else rail(B, k, u0 + 0.03, u1 - 0.03, y + 0.03, 1.16);
      if (R() < 0.4) { wf(u0 + 0.2, u0 + 0.75, y + 0.03, y + 0.33, 0.7, 1.0, C(0xb5653f)); wf(u0 + 0.15, u0 + 0.8, y + 0.33, y + 0.75, 0.65, 1.05, C(0x4f8f3a)); } // planter
    }
    if (kinds[k] === KIND.shop && !plain) {
      const m = Math.max(1, Math.round(w / 4)), sw = w / m, striped = seed & 128;
      for (let c = 0; c < m; c++) if (R() < 0.8) { // awnings
        const u0 = c * sw + 0.12, u1 = (c + 1) * sw - 0.12, q = striped ? Math.max(3, Math.round((u1 - u0) / 0.45)) : 1;
        for (let i = 0; i < q; i++) {
          const a = lerp(u0, u1, i / q), b = lerp(u0, u1, (i + 1) / q), cc = i % 2 ? cream : awc, A = wallPt(B, k, a, 3.12, 0.03), D = wallPt(B, k, b, 3.12, 0.03), E = wallPt(B, k, b, 2.62, 1.3), L = wallPt(B, k, a, 2.62, 1.3);
          H.quad(L, E, D, A, cc); H.quad(A, D, E, L, cc.clone().multiplyScalar(0.6));
          const E2 = wallPt(B, k, b, 2.4, 1.31), L2 = wallPt(B, k, a, 2.4, 1.31); H.quad(L2, E2, E, L, cc); H.quad(L, E, E2, L2, cc);
        }
        for (const u of [u0, u1]) { const A = wallPt(B, k, u, 3.12, 0.03), E = wallPt(B, k, u, 2.62, 1.3), Z = wallPt(B, k, u, 2.62, 0.03); H.tri(A, E, Z, awc); H.tri(A, Z, E, awc); }
      }
      const bw = Math.min(w - 1, 8.5), bh = 0.58, u0 = (w - bw) / 2, id = Math.floor(R() * SHOP_NAMES.length), v1 = 1 - id / 16, v0 = v1 - 1 / 16; // name board
      wf(u0 - 0.06, u0 + bw + 0.06, 3.2, 3.2 + bh + 0.08, 0, 0.14, dark, true);
      BD.signG.quad(wallPt(B, k, u0, 3.24, 0.15), wallPt(B, k, u0 + bw, 3.24, 0.15), wallPt(B, k, u0 + bw, 3.24 + bh, 0.15), wallPt(B, k, u0, 3.24 + bh, 0.15), C(0xffffff), [0, v0, 1, v0, 1, v1, 0, v1]);
    }
    if (kinds[k] === KIND.lobby && street && !plain) { wb(w / 2 - 3, w / 2 + 3, 3.35, 3.6, 0, 2.4, steel, true); wb(w / 2 - 2.9, w / 2 + 2.9, 3.31, 3.35, 0.2, 2.3, C(0xfff1c8), true); } // entrance canopy
    if (!plain && !slick && !tall) {
      for (let q = Math.floor(R() * 5); q > 0; q--) { // window air conditioners
        const c = Math.floor(R() * n), r = Math.floor(R() * F.nf); if ((balc && street && c % bp === 0) || h - gh < 2.2) continue;
        const u = (c + 0.5) * cw, y = F.yb + (r + 0.25) * F.fh - 0.5; wf(u - 0.42, u + 0.42, y, y + 0.46, 0, 0.42, C(0xd2d3cd)); wf(u - 0.36, u + 0.2, y + 0.07, y + 0.39, 0.42, 0.435, dark);
      }
      if (R() < 0.6) { const pc = trim.clone().multiplyScalar(0.72); wf(0.28, 0.4, 0.2, h - 0.5, 0.03, 0.15, pc); for (let y = 2; y < h - 1; y += 3) wf(0.24, 0.44, y, y + 0.08, 0, 0.17, pc); } // drainpipe
    }
    if (escape && (street || k === 3) && w > 9) { // fire escape: a platform per floor joined by stairs
      escape = false;
      const u0 = Math.max(0.8, Math.floor(n / 2) * cw - 2.3), u1 = u0 + 4.6;
      for (let r = 1; r < F.nf; r++) {
        const y = F.yb + r * F.fh;
        wb(u0, u1, y - 0.06, y, 0, 1.15, steel, true);
        rail(B, k, u0 + 0.02, u1 - 0.02, y, 1.13);
        const from = r === 1 ? null : y - F.fh; // steps down to the platform below, or a drop ladder
        if (from != null) for (let q = 1; q < 11; q++) { const t = q / 11, u = r % 2 ? lerp(u1 - 1, u0 + 0.6, t) : lerp(u0 + 0.6, u1 - 1, t); wf(u, u + 0.34, lerp(from, y, t), lerp(from, y, t) + 0.035, 0.55, 1.05, steel, true); }
        else { for (const u of [u0 + 0.2, u0 + 0.62]) wf(u, u + 0.04, y - 2.4, y, 1.02, 1.06, steel); for (let q = 0; q < 7; q++) wf(u0 + 0.2, u0 + 0.66, y - 2.3 + q * 0.33, y - 2.27 + q * 0.33, 1.02, 1.05, steel, true); }
      }
    }
  }
}
// parapet and roof equipment
function dressRoof(B, h, col, style, R, gear) {
  const G = bdGeo(B, 'big'), H = bdGeo(B, 'fine'), ph = h > 12 ? 0.85 : 0.45, cap = col.clone().lerp(C(0xf3eee4), 0.4), grey = C(0xb9bdbd), dark = C(0x2b2e33);
  for (let k = 0; k < 4; k++) { const w = wallLen(B, k); wbox(G, B, k, 0, w, h, h + ph, -0.28, 0, col); wbox(G, B, k, -0.06, w + 0.06, h + ph, h + ph + 0.1, -0.36, 0.07, cap, true); }
  const W = B.x1 - B.x0 - 5, D = B.z1 - B.z0 - 5; if (!gear || W < 3 || D < 3) return;
  const at = () => [B.x0 + 2.5 + R() * W, B.z0 + 2.5 + R() * D];
  for (let q = 1 + Math.floor(R() * Math.min(5, W * D / 60 + 1)); q > 0; q--) { // air handlers with fans
    const [x, z] = at(); G.box(x - 1.1, h + 0.2, z - 0.8, x + 1.1, h + 1.5, z + 0.8, grey); G.box(x - 1, h, z - 0.7, x + 1, h + 0.2, z + 0.7, dark);
    for (const s of [-0.5, 0.5]) { H.cyl(x + s, h + 1.5, z, 0.42, 0.42, 0.12, 12, grey, dark); }
    G.box(x - 1.12, h + 0.45, z - 0.6, x - 1.1, h + 1.3, z + 0.6, dark); G.box(x + 1.1, h + 0.35, z - 0.25, x + 1.1 + R() * 2.5, h + 0.8, z + 0.25, C(0x9aa1a6));
  }
  for (let q = 2 + Math.floor(R() * 4); q > 0; q--) { const [x, z] = at(), t = 0.6 + R() * 0.8; H.cyl(x, h, z, 0.13, 0.13, t, 8, C(0x8d9399), dark); H.cyl(x, h + t + 0.05, z, 0.24, 0.05, 0.16, 8, C(0x8d9399)); } // vent pipes
  if (h > 9 && R() < 0.8) { const [x, z] = at(); G.box(x - 1.6, h, z - 1.3, x + 1.6, h + 2.6, z + 1.3, col); G.box(x - 1.75, h + 2.6, z - 1.45, x + 1.75, h + 2.75, z + 1.45, cap, { bottom: true }); G.box(x - 0.45, h, z + 1.3, x + 0.45, h + 2.05, z + 1.33, C(0x5a6670)); } // stair head
  if (h > 13 && style !== FAC.glass && R() < 0.5) { // timber water tank
    const [x, z] = at(), wd = C(0x7d5a3c); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) G.box(x + a - 0.09, h, z + b - 0.09, x + a + 0.09, h + 2.2, z + b + 0.09, dark);
    G.box(x - 1.25, h + 2.1, z - 1.25, x + 1.25, h + 2.25, z + 1.25, dark, { bottom: true }); G.cyl(x, h + 2.25, z, 1.45, 1.4, 2.5, 18, wd); for (const y of [0.4, 1.2, 2.0]) H.cyl(x, h + 2.25 + y, z, 1.48, 1.48, 0.06, 18, dark); G.cyl(x, h + 4.75, z, 1.62, 0.05, 0.95, 18, C(0x5d4634));
  }
  if (style === FAC.plaster && R() < 0.4) for (let q = 0; q < 4; q++) { const x = B.x0 + 3 + q * 2.1, z = (B.z0 + B.z1) / 2; if (x + 1.9 > B.x1 - 2) break; G.quad([x, h + 0.25, z + 1.5], [x + 1.9, h + 0.25, z + 1.5], [x + 1.9, h + 1.2, z - 0.8], [x, h + 1.2, z - 0.8], C(0x1c2f52)); G.quad([x, h + 1.2, z - 0.8], [x + 1.9, h + 1.2, z - 0.8], [x + 1.9, h + 0.25, z + 1.5], [x, h + 0.25, z + 1.5], grey); } // solar panels
  if (R() < 0.5) { const [x, z] = at(); H.cyl(x, h, z, 0.05, 0.03, 3.4, 6, dark); for (let q = 0; q < 4; q++) H.box(x - 0.7 + q * 0.12, h + 2.3 + q * 0.3, z - 0.02, x + 0.7 - q * 0.12, h + 2.34 + q * 0.3, z + 0.02, dark, { bottom: true }); } // aerial
}
// one building tier: walls, trim and roof
function raise(B, y0, y1, col, roofCol, style, R, o) {
  const seed = Math.floor(R() * 512), ground = y0 === 0, gh = !ground ? 0 : Math.min(y1, style === FAC.glass || y1 > 25 ? 4.6 : y1 < 7.5 ? 3.5 : 4);
  const shops = ground && o.shops != null ? o.shops : false;
  const kinds = [0, 1, 2, 3].map(k => y1 > 25 && ground ? KIND.lobby : k === 3 && o.front ? o.front : shops && onStreet(B, k) ? KIND.shop : KIND.home);
  const F = facade(B, y0, y1, col, style, seed, kinds, gh, ground ? 0.6 : 0.8);
  roofQuad(B, y1, roofCol, style, seed);
  dressWalls(B, y1, col, style, seed, F, kinds, gh, R, o.plain);
  dressRoof(B, y1, col, style, R, o.gear);
}

function buildBuildingMeshes(bmat) {
  const bm = new THREE.Mesh(bg.build(), bmat); bm.castShadow = bm.receiveShadow = true; scene.add(bm);
  const dmat = envMat(addDetail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }), 0.5, 'trim'), 0.35);
  const rc = document.createElement('canvas'); rc.width = rc.height = 128; const g2 = rc.getContext('2d'); g2.fillStyle = '#fff'; // 6 bars, top and bottom rail
  for (let q = 0; q < 6; q++) g2.fillRect(q * 21.33 + 8, 0, 5, 128); g2.fillRect(0, 0, 128, 9); g2.fillRect(0, 112, 128, 6);
  const rt = new THREE.CanvasTexture(rc); rt.wrapS = THREE.RepeatWrapping; rt.anisotropy = 8;
  const rmat = new THREE.MeshStandardMaterial({ alphaMap: rt, color: 0x3a3f45, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.5 });
  BD.list = [...BD.chunks].map(([k, g]) => { const [layer, i, j] = k.split(','), s = BD.size[layer], m = new THREE.Mesh(g.build(layer !== 'rail'), layer === 'rail' ? rmat : dmat); m.castShadow = m.receiveShadow = true; scene.add(m); return { m, layer, x: (+i + 0.5) * s, z: (+j + 0.5) * s }; });
  const tex = shopSignTex(); // drawn before the web font arrives: redraw once it is there
  BD.signMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.5 });
  if (document.fonts && document.fonts.load) document.fonts.load('40px Bungee').then(() => { const t = shopSignTex(); BD.signMat.map = BD.signMat.emissiveMap = t; tex.dispose(); }).catch(() => {});
  scene.add(new THREE.Mesh(BD.signG.build(), BD.signMat));
  BD.chunks.clear();
}
// hide far detail (the shader-drawn windows stay)
function cullBuildings() {
  const q = { ultra: 1, high: 0.8, medium: 0.6, low: 0.4 }[GFX.level] || 0.8, R = { big: 440 * q + 118, fine: 130 * q + 59, rail: 170 * q + 59 };
  for (const c of BD.list) c.m.visible = d2(c.x, c.z, camera.position.x, camera.position.z) < R[c.layer] * R[c.layer];
  for (const L of LODS) L.update();
}
// many copies of one thing: detailed geometry near the camera, a simple one beyond `near` metres (no shadow out there)
const LODS = [];
class LodInstances {
  constructor(hi, lo, mat, n, near) {
    this.n = n; this.near = near; this.m = new Float32Array(n * 16); this.c = null; this.dirty = true; this.x = this.z = 1e9;
    this.ims = [hi, lo].map((g, i) => { const im = new THREE.InstancedMesh(g, mat, n); im.castShadow = i === 0; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; });
    LODS.push(this);
  }
  set(i, m4) { m4.toArray(this.m, i * 16); this.dirty = true; }
  color(i, c) { if (!this.c) { this.c = new Float32Array(this.n * 3); for (const im of this.ims) im.setColorAt(0, c); } c.toArray(this.c, i * 3); }
  update() { // repack both lists when something changed or the camera has moved on
    const p = camera.position; if (!this.dirty && Math.abs(p.x - this.x) + Math.abs(p.z - this.z) < 12) return;
    this.dirty = false; this.x = p.x; this.z = p.z; const k = [0, 0], r = this.near * this.near;
    for (let i = 0; i < this.n; i++) {
      const o = i * 16; if (this.m[o + 15] === 0 || this.m[o] === 0 && this.m[o + 5] === 0) continue; // hidden: knocked down
      const l = d2(this.m[o + 12], this.m[o + 14], p.x, p.z) < r ? 0 : 1, im = this.ims[l], q = k[l]++;
      for (let j = 0; j < 16; j++) im.instanceMatrix.array[q * 16 + j] = this.m[o + j];
      if (this.c) for (let j = 0; j < 3; j++) im.instanceColor.array[q * 3 + j] = this.c[i * 3 + j];
    }
    this.ims.forEach((im, l) => { im.count = k[l]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });
  }
}

// ---------- wall shader ----------
const WALL_FN = `
varying vec4 vFac; uniform vec3 facSun; uniform sampler2D tBrick; uniform sampler2D tConc; uniform sampler2D tAshl;
float h21(vec2 p){ p = fract(p * vec2(0.1234, 0.3621)); p += dot(p, p + 45.32); return fract(p.x * p.y * 95.4307); }
// share of a pixel (footprint f) that falls inside [a, b] of a repeating unit cell: exact anti-aliasing at any distance
float pulse(float x, float a, float b, float f){ vec2 e = vec2(x + 0.5 * f, x - 0.5 * f), F = floor(e) * (b - a) + clamp(fract(e) - a, 0.0, b - a); return clamp((F.x - F.y) / f, 0.0, 1.0); }
float line(float d, float w, float f){ return clamp((w - d) / f + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / f); }
`;
// sets pbrS, pbrK (surface texture), pbrN (normal) and facR, facM, facE, facS (roughness, metalness, glow, sun reaching a recessed pane)
const WALL_GLSL = `
    float st = mod(floor(vFac.x + 0.5), 10.0), kd = floor((vFac.x + 0.5) * 0.1), sd = floor(vFac.y + 0.5);
    vec2 uvc = vUv * 8.0, fw = max(fwidth(uvc), vec2(1e-5)), fpp = fwidth(pbrP);
    float fm = max(max(fpp.x, fpp.y), 1e-4); // metres per pixel
    facK = 1.0; pbrK = 1.0; facR = 0.88;
    if (pbrUp > 0.5) pbrS = texture2D(tAsph, pbrP / 3.0);
    else {
      vec3 T = vec3(vWN.z, 0.0, -vWN.x);
      float along = dot(vWP, T), nk = 1.0 - smoothstep(0.05, 0.2, fm);
      // the wall itself: stucco, brick, cast concrete, metal panel, ashlar or corrugated steel
      if (st < 0.5) pbrS = texture2D(tWall, pbrP / 2.5);
      else if (st < 1.5) { pbrS = texture2D(tBrick, pbrP / 2.4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.5))) + 0.08, smoothstep(0.72, 0.9, pbrS.b) * 0.75); }
      else if (st < 2.5) pbrS = texture2D(tConc, pbrP / 4.0);
      else if (st < 3.5) { pbrS = vec4(0.5); facR = 0.35; facM = 0.5; }
      else if (st < 4.5) pbrS = texture2D(tAshl, pbrP / 3.2);
      else {
        float wv = along * 28.56, wk = 1.0 - smoothstep(0.03, 0.09, fm), rust = smoothstep(0.6, 0.78, texture2D(detailMap, vec2(along * 0.09, vWP.y * 0.05)).r);
        pbrS = vec4(0.5); pbrN += T * sin(wv) * 0.6 * wk; facR = mix(0.5, 0.85, rust); facM = 0.35 * (1.0 - rust);
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.22 * (0.5 - 0.5 * cos(wv)) * wk), vec3(0.32, 0.18, 0.1), rust * 0.45);
      }
      // weathering: noise stretched into vertical runs, and splash-back dirt at the foot of the wall
      float run = texture2D(detailMap, vec2(along * 0.13, vWP.y * 0.011)).r, fog = texture2D(detailMap, vec2(along, vWP.y) * 0.05).r;
      if (st < 2.5 || st > 3.5) diffuseColor.rgb *= (0.95 + 0.17 * smoothstep(0.25, 0.75, run)) * mix(0.78, 1.0, smoothstep(0.1, 1.0 + fog, vWP.y));
      if (kd < 3.5 || kd > 4.5) {
        vec2 cell = floor(uvc), f = uvc - cell, sz = vFac.zw, p = f * sz, c0 = cell - vec2(mod(sd, 8.0), mod(floor(sd / 8.0), 8.0));
        float s1 = h21(vec2(sd, 3.7)), s2 = h21(vec2(sd, 9.1)), hc = h21(cell + sd * 0.37), hd = h21(cell.yx + sd * 0.53 + 17.0), he = h21(cell * 1.7 + sd * 0.11 + 5.0);
        // window opening inside the bay (share of bay width / floor height), its depth and its glazing bars
        vec4 R = vec4(0.25, 0.27, 0.75, 0.76); float dep = 0.18, nV = 2.0, tq = 9.0, door = 0.0;
        if (st > 0.5) { R = vec4(0.28, 0.22, 0.72, 0.77); dep = 0.2; tq = 0.5; }
        if (st > 1.5) { R = vec4(0.09, 0.28, 0.91, 0.78); dep = 0.28; nV = 3.0; tq = 9.0; }
        if (st > 2.5) { R = vec4(0.025, 0.2, 0.975, 0.985); dep = 0.05; nV = 1.0; }
        if (st > 3.5) { R = vec4(0.27, 0.18, 0.73, 0.8); dep = 0.34; nV = 2.0; tq = 0.7; }
        if (kd > 0.5 && kd < 1.5) { R = vec4(0.05, 0.1, 0.95, 0.74); dep = 0.22; nV = 2.0; tq = 0.84; if (mod(c0.x, 3.0) > 0.5 && mod(c0.x, 3.0) < 1.5) { R = vec4(0.24, 0.01, 0.76, 0.72); door = 1.0; } }
        else if (kd > 1.5 && kd < 2.5) { R = vec4(0.03, 0.01, 0.97, 0.7); dep = 0.35; nV = 2.0; tq = 0.78; }
        else if (kd > 2.5 && kd < 3.5) { float dc = mod(c0.x + floor(s1 * 4.0), 4.0); if (dc > 0.5 && dc < 1.5) { R = vec4(0.36, 0.0, 0.66, 0.6); door = 2.0; } }
        float bp = mod(floor(sd / 64.0), 4.0);
        if (kd < 0.5 && bp > 1.5 && (st < 0.5 || (st > 1.5 && st < 2.5)) && mod(c0.x + 0.01, bp) < 0.5) R.y = 0.02; // french doors onto the balconies
        float has = kd > 4.5 && st < 2.5 && hc < 0.14 ? 0.0 : 1.0;
        float mask = has * pulse(uvc.x, R.x, R.z, fw.x) * pulse(uvc.y, R.y, R.w, fw.y);
        vec4 M = R * sz.xyxy; vec2 od = max(M.xy - p, p - M.zw); float out1 = max(od.x, od.y);
        // around the opening: surround, sill with its shadow, rain streaks below it, panel joints
        if (nk > 0.01 && has > 0.5 && (st < 2.5 || st > 3.5)) {
          float inX = 1.0 - smoothstep(0.02, 0.06, od.x), below = M.y - p.y;
          if (st < 0.5 || st > 3.5 || kd > 0.5 && kd < 2.5) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.5 + 0.42, line(out1 - 0.06, 0.06, fm) * step(0.0, out1) * nk * 0.75);
          if (st > 0.5 && st < 1.5) { float so = line(abs(p.y - M.w - 0.12), 0.12, fm) * (1.0 - smoothstep(0.1, 0.14, od.x)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.68, 0.6), so * 0.7 * nk); }
          if (R.y > 0.05 && door < 0.5) {
            float sill = line(abs(below - 0.06), 0.06, fm) * (1.0 - smoothstep(0.1, 0.12, od.x));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.77, 0.71), sill * 0.7 * nk); pbrN.y += sill * 0.5 * nk;
            diffuseColor.rgb *= 1.0 - inX * nk * (0.35 * smoothstep(0.32, 0.12, below) * step(0.12, below) + 0.3 * smoothstep(0.42, 0.66, texture2D(detailMap, vec2(along * 0.9, vWP.y * 0.03)).r) * exp(-max(below, 0.0) * 1.6) * step(0.12, below));
          }
        }
        if (st > 1.5 && st < 2.5) { vec2 j = min(f, 1.0 - f) * sz; diffuseColor.rgb *= 1.0 - 0.45 * line(min(j.x, j.y), 0.012, fm); }
        if (st > 2.5 && st < 3.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.25, 0.3), 0.45);
        if (mask > 0.003) {
          dep *= nk;
          vec3 V = normalize(vWP - cameraPosition), r = vec3(dot(V, T), V.y, max(-dot(V, vWN), 0.05)), wA, wN = vWN, wE = vec3(0.0); // view ray: along, up, into the wall
          r.x = abs(r.x) < 1e-4 ? 1e-4 : r.x; r.y = abs(r.y) < 1e-4 ? 1e-4 : r.y;
          vec2 hit = (vec2(r.x > 0.0 ? M.z : M.x, r.y > 0.0 ? M.w : M.y) - p) / r.xy * r.z; float wR = 0.85, wM = 0.0;
          if (min(hit.x, hit.y) < dep && min(hit.x, hit.y) >= 0.0) { // the side of the recess
            float hz = min(hit.x, hit.y); wN = hit.x < hit.y ? -sign(r.x) * T : vec3(0.0, -sign(r.y), 0.0); wA = (diffuseColor.rgb * 0.6 + 0.2) * (1.0 - 0.45 * hz / max(dep, 1e-3));
          } else {
            vec2 q = p + r.xy / r.z * dep, e = min(q - M.xy, M.zw - q), ws = M.zw - M.xy, wq = (q - M.xy) / ws; float ed = min(e.x, e.y);
            if (door > 1.5) { // timber door: two panels, a light above, a handle
              vec2 pn = abs(fract(vec2(wq.x, wq.y * 2.0)) - 0.5); float groove = line(abs(max(pn.x - 0.32, pn.y - 0.38)) * 0.6, 0.02, fm);
              wA = (s2 < 0.33 ? vec3(0.42, 0.16, 0.12) : s2 < 0.66 ? vec3(0.14, 0.28, 0.32) : vec3(0.4, 0.27, 0.16)) * (1.0 - 0.5 * groove); wR = 0.45;
              float hn = 1.0 - smoothstep(0.03, 0.03 + fm, length(q - vec2(M.z - 0.12, M.y + 1.05))); wA = mix(wA, vec3(0.8, 0.65, 0.3), hn); wM = hn;
            } else {
              float gl = st > 2.5 && st < 3.5 && kd < 0.5 || st > 2.5 && st < 3.5 && kd > 4.5 ? 1.0 : 0.0;
              float bar = max(line(ed, mix(0.07, 0.03, gl), fm), nV > 1.5 ? line(abs(fract(wq.x * nV + 0.5) - 0.5) / nV * ws.x, 0.028, fm) : 0.0); if (tq < 1.0) bar = max(bar, line(abs(wq.y - tq) * ws.y, 0.03, fm));
              vec3 fc = kd > 0.5 && kd < 2.5 || gl > 0.5 ? vec3(0.13, 0.14, 0.16) : s2 < 0.45 ? vec3(0.84, 0.83, 0.8) : s2 < 0.75 ? vec3(0.16, 0.17, 0.19) : vec3(0.32, 0.23, 0.17);
              // the room behind the glass: follow the ray to the wall, floor or ceiling it meets
              float D = kd > 0.5 && kd < 2.5 ? 5.0 : 3.4, shop = kd > 0.5 && kd < 1.5 ? 1.0 : 0.0, sg = gl > 0.5 ? floor(cell.x / 4.0) : cell.x;
              vec3 ic = vec3(0.46, 0.42, 0.37);
              if (nk > 0.01) {
                vec3 tt = vec3(((r.x > 0.0 ? sz.x : 0.0) - q.x) / r.x, ((r.y > 0.0 ? sz.y : 0.0) - q.y) / r.y, D / r.z); float t = min(tt.x, min(tt.y, tt.z)); vec3 hp = vec3(q + r.xy * t, r.z * t);
                vec3 rw = mix(vec3(0.78, 0.7, 0.58), vec3(0.5, 0.6, 0.66), hd), rc;
                if (t == tt.z) { // back wall: shelves of goods in shops, a picture and furniture elsewhere
                  vec2 gc = floor(hp.xy * vec2(5.0, 2.2)); rc = rw;
                  if (shop > 0.5) rc = mix(vec3(0.3, 0.26, 0.22), 0.35 + 0.6 * vec3(h21(gc), h21(gc + 7.0), h21(gc + 13.0)), step(0.25, fract(hp.y * 2.2)) * step(0.12, fract(hp.x * 5.0)));
                  else { rc = mix(rc, vec3(0.3, 0.4, 0.45) + 0.3 * he, step(abs(hp.x - sz.x * (0.3 + 0.4 * hc)), 0.45) * step(abs(hp.y - 1.75), 0.3)); rc = mix(rc, mix(vec3(0.35, 0.22, 0.14), vec3(0.3, 0.32, 0.4), he), step(hp.y, 0.85) * step(abs(hp.x - sz.x * hd), 0.95)); }
                } else if (t == tt.y) rc = r.y > 0.0 ? vec3(0.86) + 0.5 * step(length(hp.xz - vec2(sz.x * 0.5, D * 0.5)), 0.3) : vec3(0.4, 0.29, 0.2) * (0.85 + 0.15 * step(0.5, fract(hp.x * 2.0)));
                else rc = rw * 0.8;
                rc *= mix(1.0, 0.45, hp.z / D);
                if (shop < 0.5 && kd < 1.5 || kd > 2.5) { // blinds or curtains
                  if (he < 0.3) { float by = M.w - ws.y * (0.2 + 0.7 * hd); if (q.y > by) rc = vec3(0.8, 0.77, 0.7) * (0.86 + 0.14 * sin(q.y * 90.0) * (1.0 - smoothstep(0.012, 0.035, fm))); }
                  else if (he < 0.62 && gl < 0.5 && e.x < ws.x * (0.12 + 0.18 * hd)) rc = mix(vec3(0.82, 0.76, 0.66), vec3(0.62, 0.32, 0.26), step(0.7, hc)) * (0.72 + 0.28 * sin(q.x * 55.0));
                }
                ic = mix(ic, rc, nk);
              }
              float lp = shop > 0.5 ? 0.8 : kd > 1.5 && kd < 2.5 ? 0.95 : gl > 0.5 ? 0.4 : 0.42, lit = mix(step(h21(vec2(sg, cell.y) * 1.31 + sd * 0.71), lp), lp, smoothstep(1.0, 3.0, fm));
              vec3 lamp = hd < 0.1 ? vec3(0.45, 0.65, 1.0) : mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.9, 0.74), he);
              wE = ic * lamp * lit * (0.4 + 0.55 * hc) * (1.0 - bar);
              vec3 tint = gl > 0.5 ? (s1 < 0.35 ? vec3(0.34, 0.5, 0.66) : s1 < 0.6 ? vec3(0.34, 0.55, 0.54) : s1 < 0.8 ? vec3(0.62, 0.5, 0.38) : vec3(0.6, 0.66, 0.72)) : vec3(0.5, 0.58, 0.66);
              wA = mix(mix(ic * 0.45, tint * 1.9, mix(0.55, 0.85, gl)), fc, bar); wM = mix(mix(0.6, 0.92, gl), 0.1, bar); wR = mix(0.05 + 0.05 * hc, 0.5, bar);
              wN = normalize(vWN + (T * (hc - 0.5) + vec3(0.0, hd - 0.5, 0.0)) * 0.03 * (1.0 - bar)); // no two panes hang quite true
            }
            wA *= 1.0 - 0.4 * exp(-ed * 9.0) * nk; // ambient occlusion in the corners of the recess
            vec3 rs = vec3(dot(facSun, T), facSun.y, dot(facSun, vWN));
            if (rs.z > 0.02) { vec2 ps = q + rs.xy / rs.z * dep, o2 = max(M.xy - ps, ps - M.zw); facS = mix(1.0, 1.0 - smoothstep(-0.03, 0.03, max(o2.x, o2.y)), nk); }
          }
          facE = wE * mask; facR = mix(facR, wR, mask); facM = mix(facM, wM, mask); pbrK = 1.0 - mask; diffuseColor.rgb = mix(diffuseColor.rgb, wA, mask); if (mask > 0.5) pbrN = wN;
        }
      }
    }`;
