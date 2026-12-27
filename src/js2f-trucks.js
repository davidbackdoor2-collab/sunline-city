// ---------- buses and trucks: rounded shells with real window and wheel openings, cut from the measurements of everyday heavy vehicles ----------
const PALEWALL = tint(3, 0x8f9296), COACHWHITE = new THREE.Color(0xe6e6e1), AMBER = new THREE.Color(0xffa62e);
// one shell. hw: half width; z: [rear, front]; r: corner radius [front, rear] seen from above; bow: curve of the front
// rows: [height, inset of the sides, of the front, of the rear] from sill to roof; arch: [z, y, radius, true for a cut without liner]
// wins: [part, a, b, y0, y1, colour or 'glass', frame, side] rectangles laid over paint(part, y, z). part: s side (a, b along z), f front, b back (a, b = distance from the middle), c front corner
function coach(B, o) {
  const { G, GL, hi } = B, { hw, wins = [], arch = [] } = o, [z0, z1] = o.z, [rf, rr] = o.r, bow = o.bow || 0, df = o.df || 0.9, stops = { s: [z1 - rf, z0 + rr], f: [0, hw - rf], b: [0, hw - rr] }, ys = o.rows.map(r => r[0]);
  for (const [p, a, b, y0, y1, , fr = 0] of wins) { const f = hi ? fr : 0; if (stops[p]) stops[p].push(a, b, b - f, ...(a > 0 || p === 's' ? [a + f] : [])); ys.push(y0, y1, y0 + f, y1 - f); }
  for (const [z, , R] of arch) for (const c of steps(0, Math.PI, hi ? 16 : 6)) stops.s.push(z + Math.cos(c) * R, z + Math.sign(Math.cos(c)) * (R + 0.002) * +(Math.abs(Math.cos(c)) > 0.999));
  const uniq = (a, lo, hi2) => a.filter(v => v >= lo - 1e-6 && v <= hi2 + 1e-6).sort((p, q) => p - q).filter((v, i, q) => !i || v - q[i - 1] > 0.0015), n = hi ? 5 : 2;
  const cols = [], add = (x, z, nx, nz, p) => cols.push({ x, z, nx, nz, p }), Y = uniq(ys, o.rows[0][0], 99);
  for (const x of uniq(stops.f, 0, hw - rf)) add(x, z1 + bow * (1 - x * x / hw / hw), 0, 1, 'f');
  for (let k = 1; k < n; k++) { const a = k / n * Math.PI / 2, x = hw - rf + rf * Math.sin(a); add(x, z1 - rf + rf * Math.cos(a) + bow * (1 - x * x / hw / hw) * Math.cos(a), Math.sin(a), Math.cos(a), 'c'); }
  for (const z of uniq(stops.s, z0 + rr, z1 - rf).reverse()) add(hw, z, 1, 0, 's');
  for (let k = 1; k < n; k++) { const a = k / n * Math.PI / 2; add(hw - rr + rr * Math.cos(a), z0 + rr - rr * Math.sin(a), Math.cos(a), -Math.sin(a), 'd'); }
  for (const x of uniq(stops.b, 0, hw - rr).reverse()) add(x, z0, 0, -1, 'b');
  const ins = [1, 2, 3].map(k => y => { const R = o.rows; let i = 0; while (i + 2 < R.length && y > R[i + 1][0]) i++; return lerp(R[i][k], R[i + 1][k], clamp((y - R[i][0]) / (R[i + 1][0] - R[i][0]), 0, 1)); });
  const at = (c, y, d = 0) => { for (const [z, ya, R] of arch) if (Math.abs(c.z - z) <= R + 1e-4) y = Math.max(y, ya + Math.sqrt(Math.max(0, R * R - (c.z - z) * (c.z - z)))); return [Math.max(0, (c.x - c.nx * d) * (1 - ins[0](y) / hw)), y, c.z - c.nz * d - ins[1](y) * clamp((c.z - z1 + df) / df, 0, 1) + ins[2](y) * clamp((z0 + 0.7 - c.z) / 0.7, 0, 1)]; };
  const mid = [0, (Y[0] + Y[Y.length - 1]) / 2, (z0 + z1) / 2];
  for (const s of [1, -1]) {
    const look = (i, j) => {
      const a = cols[i], b = cols[i + 1], y = (Y[j] + Y[j + 1]) / 2, p = a.p === b.p ? a.p : a.p === 'f' || b.p === 'c' ? 'c' : a.p === 'c' ? 'c' : 'd', u = p === 's' ? (a.z + b.z) / 2 : (a.x + b.x) / 2; let col = o.paint(p, y, (a.z + b.z) / 2, s);
      for (const [q, a0, a1, y0, y1, c, fr = 0, side] of wins) { if (q !== p || (side && side !== s) || y < y0 || y > y1 || (q !== 'c' && (u < a0 || u > a1))) continue; const f = hi ? fr : 0, edge = f && (y < y0 + f || y > y1 - f || (q !== 'c' && ((u < a0 + f && (a0 > 0 || q === 's')) || u > a1 - f))); col = edge ? GLOSS : c; }
      return col;
    };
    const flipX = P => P.map(r => r.map(q => [q[0] * s, q[1], q[2]])), grid = d => flipX(cols.map(c => Y.map(y => at(c, y, d))));
    sheet(G, grid(0), (i, j) => { const c = look(i, j); return c === 'glass' ? hi ? null : SMOKED : c; }, { c: mid });
    if (!hi) continue;
    sheet(GL, grid(0.012), (i, j) => look(i, j) === 'glass' ? GLOSS : null, { c: mid });
    if (o.lined) sheet(G, grid(0.05), (i, j) => look(i, j) === 'glass' ? null : o.lined, { c: mid, flip: true });
  }
  for (const [z, y, R, bare] of arch) { if (bare) continue; const A = steps(-0.12, Math.PI + 0.12, hi ? 18 : 6).map(a => [y + Math.sin(a) * R, z + Math.cos(a) * R]); sheet(G, A.map(([q, w]) => [[hw - 0.004, q, w], [hw - 0.6, q, w]]), BLACK, { mirror: true, c: [0, y, z], flip: true }); if (hi) tube(G, A.map(([q, w]) => [hw - 0.002, q, w]), 0.02, 6, PLASTIC, { sub: 1, mirror: true, caps: false }); }
}
// shared fittings
function truckKit(B) {
  const { G, LT, hi } = B, sb = (x, y, z, sx, sy, sz, c, r = 0.02, n) => softbox(G, x, y, z, sx, sy, sz, c, r, n || (hi ? 2 : 1)), two = (x, ...a) => { sb(x, ...a); sb(-x, ...a); }, pipe = (p, r, c, o) => tube(G, p, r, hi ? 8 : 5, c, Object.assign({ sub: hi ? 4 : 1 }, o));
  return {
    sb, two, pipe,
    lamp: (x, y, z, sx, sy, sz, c) => { for (const s of [1, -1]) LT.softbox(s * x - sx / 2, y - sy / 2, z - sz / 2, s * x + sx / 2, y + sy / 2, z + sz / 2, c, Math.min(sx, sy) * 0.3, 2); },
    seam: (x, y0, y1, a, b) => { if (hi) for (const s of [1, -1]) G.box(s * x - 0.02, y0, a, s * x + 0.004, y1, b, GAP, { bottom: true }); },
    plate: (y, z, n) => { sb(0, y, z, 0.5, 0.15, 0.016, BLACK, 0.004, 1); sb(0, y, z + n * 0.006, 0.47, 0.12, 0.016, WHITE, 0.004, 1); if (hi) for (let k = 0; k < 6; k++) G.box(-0.19 + k * 0.066, y - 0.034, z + n * 0.014 - 0.001, -0.152 + k * 0.066, y + 0.034, z + n * 0.014 + 0.001, GAP, { bottom: true }); },
    // mirror head on an arm that leaves the body at `from`
    mirror: (from, x, y, z, h) => { pipe([from, [x - 0.02, y + h * 0.5 + 0.04, z], [x, y + h * 0.3, z]], 0.016, BLACK, { mirror: true }); two(x, y, z, 0.2, h, 0.09, BLACK, 0.035, 3); if (hi) two(x, y, z - 0.044, 0.165, h - 0.05, 0.008, CHROME, 0.004, 1); },
    wheelAt: (x, y, z) => placed(G, along([x, y, z], [0, 0.8, -0.6]), () => { tube(G, steps(0, TAU, hi ? 24 : 8).map(a => [Math.cos(a) * 0.21, 0, Math.sin(a) * 0.21]), 0.015, 6, BLACK, { sub: 1, caps: false }); softbox(G, 0, -0.02, 0, 0.4, 0.02, 0.05, GUNMETAL, 0.008, 1); G.cyl(0, -0.5, 0, 0.03, 0.03, 0.5, 8, BLACK); }),
    seat: (x, y, z, c, w = 0.46) => { sb(x, y - 0.06, z, w, 0.12, 0.44, c, 0.05); sb(x, y + 0.28, z - 0.2, w * 0.95, 0.62, 0.1, c, 0.045); },
    rivets: (x, pts) => { if (hi) for (const [y, z] of pts) for (const s of [1, -1]) dome(G, [s * x, y, z], [s, 0, 0], 0.013, 0.008, PAINT, 6); },
    star: (x, y, z, r, c) => { for (const s of [1, -1]) for (let k = 0; k < 5; k++) { const p = (a, q) => [s * x, y + Math.cos(a) * q, z + Math.sin(a) * q], a = k / 5 * TAU, e = [p(a, r), p(a + 0.628, r * 0.42), p(a - 0.628, r * 0.42)], m = p(0, 0); if (s > 0) { G.tri(e[0], e[1], m, c); G.tri(e[2], e[0], m, c); } else { G.tri(e[1], e[0], m, c); G.tri(e[0], e[2], m, c); } } }
  };
}
// amber dot-matrix signs
const DOTS = { 2: '111001111100111', 4: '101101111001001', P: '111101111100100', I: '111010010010111', E: '111100111100111', R: '110101110101101', ' ': '000000000000000' };
function dotSign(LT, text, x, y, z, d, n) { [...text].forEach((ch, i) => [...DOTS[ch]].forEach((b, k) => { if (b === '0') return; const px = n * ((i - text.length / 2) * 4 + k % 3 + 0.5) * d + x, py = y + (2 - (k / 3 | 0)) * d, e = d * 0.42; if (n > 0) LT.quad([px - e, py - e, z], [px + e, py - e, z], [px + e, py + e, z], [px - e, py + e, z], AMBER); else LT.quad([px + e, py - e, z], [px - e, py - e, z], [px - e, py + e, z], [px + e, py + e, z], AMBER); })); }

const TRUCKS = {
  bus: { wr: 0.48, ax: [2.75, -2.35], roof: 3.12, seat: [0.72, 1.12, 4.05], lamp: [0.82, 0.74, 5.3], make(B) {
    const { G, LT, hi } = B, K = truckKit(B), { sb, two, pipe } = K, g = 'glass', SEAT = tint(3, 0x27466e), POLE = new THREE.Color(0xd8a91e);
    const wins = [['s', -4.15, 4.68, 1.17, 2.5, GLOSS], ['c', 0, 0, 1.0, 2.5, GLOSS], ['f', 0, 1.02, 0.98, 2.5, g, 0.03], ['f', 0, 0.96, 2.56, 2.86, GLOSS], ['b', 0, 0.86, 1.72, 2.46, g, 0.05], ['b', 0, 0.92, 0.72, 1.52, BLACK], ['b', 0, 0.42, 2.56, 2.8, GLOSS]];
    for (const [a, b] of [[3.4, 4.6], [1.92, 3.3], [0.44, 1.82], [-1.04, 0.34], [-2.52, -1.14], [-4.05, -2.62]]) wins.push(['s', a, b, 1.22, 2.45, g, 0.022, 1]);
    for (const [a, b] of [[2.28, 3.5], [1.08, 2.18], [-1.66, -0.5], [-2.86, -1.76], [-4.05, -2.96]]) wins.push(['s', a, b, 1.22, 2.45, g, 0.022, -1]);
    for (const a of [3.62, -0.38]) for (const k of [0, 0.59]) wins.push(['s', a + k, a + k + 0.59, 0.42, 2.5, g, 0.045, -1]);
    coach(B, { hw: 1.3, z: [-5.25, 5.25], r: [0.28, 0.16], bow: 0.07, wins, lined: PALEWALL, arch: [[2.75, 0.48, 0.59], [-2.35, 0.48, 0.59]], paint: (p, y) => y < 0.46 ? BLACK : y > 1.05 && y < 1.11 ? COACHWHITE : y < 1.17 ? PAINT : COACHWHITE,
      rows: [[0.33, 0.05, 0.05, 0.03], [0.46, 0, 0, 0], [1.05, 0, 0, 0], [1.11, 0, 0, 0], [2.5, 0.02, 0.05, 0.01], [2.86, 0.05, 0.12, 0.04], [2.98, 0.11, 0.2, 0.1], [3.05, 0.24, 0.34, 0.24], [3.085, 0.6, 0.6, 0.6], [3.1, 1.3, 1, 1]] });
    dotSign(LT, '24 PIER', 0.02, 2.61, 5.278, 0.05, 1); dotSign(LT, '24', 0, 2.6, -5.265, 0.04, -1);
    for (const s of [1, -1]) LT.box(s * 0.62 - 0.05, 2.83, -4.6, s * 0.62 + 0.05, 2.85, 3.6, C(0xfff1d6), { bottom: true });
    // front: lamps, grille, bumper lip, wipers, plate
    two(0.82, 0.74, 5.27, 0.5, 0.2, 0.1, GLOSS, 0.05, 3); K.lamp(0.92, 0.75, 5.315, 0.19, 0.1, 0.03, LAMP_ON); K.lamp(0.71, 0.75, 5.32, 0.14, 0.05, 0.03, LAMP_ON); K.lamp(1.03, 0.62, 5.29, 0.1, 0.035, 0.03, AMBER);
    for (let k = 0; k < 4; k++) sb(0, 0.62 + k * 0.065, 5.315, 0.98, 0.028, 0.03, k % 2 ? GUNMETAL : BLACK, 0.01, 1); sb(0, 0.39, 5.26, 2.26, 0.11, 0.12, PLASTIC, 0.045); K.plate(0.5, 5.33, 1);
    if (hi) for (const s of [1, -1]) { pipe([[s * 0.12, 0.98, 5.35], [s * 0.5, 1.12, 5.35], [s * 0.98, 1.2, 5.31]], 0.011, BLACK); pipe([[s * 0.3, 1.02, 5.36], [s * 0.36, 1.7, 5.345]], 0.009, BLACK); }
    K.mirror([1.16, 2.62, 5.12], 1.47, 2.06, 5.46, 0.46);
    // roof: air conditioning, battery pods, hatches
    sb(0, 3.13, -2.3, 1.75, 0.2, 2.5, COACHWHITE, 0.09, 3); sb(0, 3.12, 1.3, 1.95, 0.15, 2.5, COACHWHITE, 0.07, 3); if (hi) { for (const z of [-3, -2.3, -1.6]) { G.lathe([[0.001, 3.235]], 3, BLACK); placed(G, along([0.42, 3.232, z], [0, 1, 0]), () => G.lathe([[0.25, 0], [0.24, 0.012], [0.05, 0.004], [0.001, 0.02]], 20, PLASTIC)); placed(G, along([-0.42, 3.232, z], [0, 1, 0]), () => G.lathe([[0.25, 0], [0.24, 0.012], [0.05, 0.004], [0.001, 0.02]], 20, PLASTIC)); } sb(0, 3.11, 3.5, 0.75, 0.07, 0.75, PALEWALL, 0.03); }
    // rear: engine louvres, lamp columns
    for (let k = 0; k < (hi ? 9 : 4); k++) sb(0, 0.8 + k * (hi ? 0.08 : 0.17), -5.262, 1.72, 0.032, 0.035, PLASTIC, 0.012, 1);
    two(1.09, 1.3, -5.25, 0.16, 0.66, 0.05, GLOSS, 0.03); K.lamp(1.09, 1.48, -5.28, 0.12, 0.2, 0.02, TAIL_ON); K.lamp(1.09, 1.27, -5.28, 0.12, 0.13, 0.02, AMBER); K.lamp(1.09, 1.1, -5.28, 0.12, 0.13, 0.02, TAIL_ON); sb(0, 0.46, -5.27, 2.4, 0.2, 0.12, PLASTIC, 0.05); K.plate(0.63, -5.265, -1);
    // skirt joints, flaps, door rubbers and handles, reflectors
    for (const z of [4.5, 1.9, 0.98, -0.42, -1.6, -3.1, -3.9, -4.6]) K.seam(1.3, 0.46, 1.04, z - 0.004, z + 0.004);
    if (hi) { for (const a of [4.21, 0.21]) { G.box(-1.312, 0.42, a - 0.014, -1.296, 2.5, a + 0.014, RUBBER, { bottom: true }); for (const e of [-0.08, 0.08]) pipe([[-1.33, 1.0, a + e], [-1.33, 1.6, a + e]], 0.012, POLE); } for (const z of [4.0, 1.4, -1.2, -3.6]) two(1.302, 0.6, z, 0.012, 0.045, 0.1, AMBER, 0.004, 1); }
    if (!hi) return;
    // inside: floor, wheel boxes, seats, poles, the driver's place
    sb(0, 0.42, 0, 2.44, 0.08, 10, CLOTH, 0.02, 1); for (const z of [2.75, -2.35]) { two(0.67, 0.76, z, 0.03, 0.68, 1.26, PALEWALL, 0.012); two(0.96, 1.095, z, 0.6, 0.03, 1.26, PALEWALL, 0.012); } sb(0, 0.75, -4.5, 2.4, 0.6, 1.2, PALEWALL, 0.05);
    for (const z of [1.55, 0.75, -0.05, -0.85, -1.65, -2.45, -3.25, -4.1]) for (const s of [1, -1]) { if (s < 0 && z < 1.2 && z > -0.6) continue; const y = z < -1.5 ? 1.08 : 0.86; for (const x of [0.98, 0.52]) K.seat(s * x, y, z, SEAT, 0.42); }
    for (const [x, z] of [[0.3, 1.1], [-0.3, 1.1], [0.3, -0.7], [-0.3, -0.7], [0.3, -2.8], [-0.3, -2.8], [-0.75, 3.5]]) pipe([[x, 0.45, z], [x, 2.85, z]], 0.018, POLE); pipe([[0.42, 2.3, 3], [0.42, 2.3, -4.4]], 0.016, POLE, { mirror: true });
    sb(0.72, 0.62, 4.1, 0.75, 0.36, 0.9, PLASTIC, 0.05); K.seat(0.72, 1.12, 4.05, CLOTH, 0.5); sb(0.5, 1.02, 4.86, 1.35, 0.28, 0.4, PLASTIC, 0.08); K.wheelAt(0.72, 1.4, 4.55); sb(0.2, 1.2, 3.55, 0.05, 1.5, 0.05, GUNMETAL, 0.01, 1); sb(0.72, 1.35, 3.55, 1.1, 1.8, 0.03, PALEWALL, 0.01, 1);
  } },
  box: { wr: 0.42, ax: [2.6, -1.95], roof: 3.12, seat: [0.48, 1.28, 2.2], lamp: [0.8, 0.95, 3.66], make(B) {
    const { G, LT, hi } = B, K = truckKit(B), { sb, two, pipe } = K, g = 'glass';
    coach(B, { hw: 1.08, z: [1.72, 3.6], r: [0.24, 0.05], bow: 0.07, df: 1.1, lined: PLASTIC, arch: [[2.6, 0.42, 0.52]], paint: (p, y) => y < 0.62 ? PLASTIC : PAINT,
      wins: [['f', 0, 0.83, 1.42, 2.13, g, 0.028], ['c', 0, 0, 1.42, 2.13, GLOSS], ['s', 1.98, 3.1, 1.4, 2.1, g, 0.03], ['f', 0, 0.78, 1.16, 1.3, GLOSS]],
      rows: [[0.5, 0.06, 0.04, 0], [0.62, 0, 0, 0], [1.38, 0, 0.03, 0], [2.13, 0.07, 0.38, 0], [2.27, 0.12, 0.47, 0.02], [2.35, 0.24, 0.6, 0.08], [2.385, 0.55, 0.8, 0.2], [2.4, 1.08, 1.05, 0.5]] });
    // cargo box: skin, corner posts, rails, ribs, roller door
    coach(B, { hw: 1.2, z: [-3.6, 1.58], r: [0.07, 0.03], paint: (p, y) => y > 3.02 || y < 1.06 ? STEEL : COACHWHITE, wins: [['s', -3.5, 1.42, 1.32, 1.7, PAINT], ['s', -3.5, 1.42, 1.76, 1.8, PAINT], ['b', 0, 1.06, 1.1, 2.92, PALEWALL]], rows: [[0.98, 0, 0, 0], [1.06, 0, 0, 0], [3.02, 0, 0, 0], [3.08, 0.02, 0.02, 0.02], [3.1, 0.06, 0.06, 0.06], [3.11, 1.2, 1, 1]] });
    if (hi) { for (let z = -3.0; z < 1.3; z += 0.6) two(1.2, 2.04, z, 0.03, 1.9, 0.055, PALEWALL, 0.005, 1); for (let k = 0; k < 11; k++) sb(0, 1.18 + k * 0.16, -3.605, 2.1, 0.14, 0.03, COACHWHITE, 0.014, 1); }
    two(1.12, 2.02, -3.6, 0.14, 1.9, 0.06, STEEL, 0.015); sb(0, 2.98, -3.6, 2.36, 0.12, 0.06, STEEL, 0.015); sb(0, 1.04, -3.61, 2.36, 0.12, 0.1, STEEL, 0.02); if (hi) { sb(0, 1.2, -3.64, 0.34, 0.07, 0.03, GUNMETAL, 0.01); pipe([[-0.06, 1.24, -3.67], [0.06, 1.24, -3.67]], 0.01, CHROME); }
    for (const x of [0, 0.35, 0.7]) K.lamp(x, 3.04, 1.6, 0.09, 0.03, 0.03, AMBER); for (const x of [0, 0.35]) K.lamp(x, 3.0, -3.64, 0.09, 0.03, 0.02, TAIL_ON);
    // wind deflector, front end
    if (hi) shell(G, [[[0, 2.38, 2.95], [0.6, 2.38, 2.9], [0.86, 2.36, 2.6]], [[0, 2.62, 2.7], [0.58, 2.6, 2.65], [0.88, 2.5, 2.35]], [[0, 2.92, 2.2], [0.6, 2.9, 2.18], [0.92, 2.75, 1.95]], [[0, 3.0, 1.75], [0.62, 2.98, 1.75], [0.95, 2.86, 1.72]]], PAINT, { c: [0, 2, 1.5] }); else sb(0, 2.62, 2.25, 1.7, 0.5, 0.9, PAINT, 0.2);
    for (let k = 0; k < 3; k++) sb(0, 0.86 + k * 0.09, 3.66, 1.12 - k * 0.04, 0.05, 0.035, k === 2 ? CHROME : BLACK, 0.012, 1); two(0.8, 0.94, 3.6, 0.42, 0.24, 0.1, GLOSS, 0.06, 3); K.lamp(0.76, 0.95, 3.65, 0.24, 0.14, 0.03, LAMP_ON); K.lamp(0.96, 0.95, 3.6, 0.08, 0.14, 0.05, AMBER);
    sb(0, 0.6, 3.64, 2.12, 0.28, 0.18, PLASTIC, 0.07, 3); K.lamp(0.72, 0.6, 3.735, 0.14, 0.07, 0.02, C(0xd8d2bd)); K.plate(0.62, 3.738, 1);
    if (hi) for (const s of [1, -1]) { pipe([[s * 0.1, 1.4, 3.66], [s * 0.42, 1.5, 3.62], [s * 0.72, 1.52, 3.57]], 0.01, BLACK); }
    K.mirror([1.08, 2.0, 3.0], 1.3, 1.72, 3.2, 0.42); K.seam(1.08, 0.66, 1.4, 1.93, 1.938); K.seam(1.08, 1.0, 1.4, 3.13, 3.138); if (hi) { two(1.09, 1.3, 2.06, 0.03, 0.035, 0.17, BLACK, 0.012); two(1.02, 0.5, 1.9, 0.2, 0.05, 0.34, GUNMETAL, 0.015); }
    // chassis: rails, tank, guards, flaps, rear bumper
    two(0.42, 0.82, -0.9, 0.09, 0.22, 5.3, BLACK, 0.02, 1); for (let z = -3.2; z < 1.4; z += 0.55) sb(0, 0.94, z, 2.3, 0.07, 0.07, BLACK, 0.01, 1); placed(G, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0.86, 0.68, -0.15), () => G.lathe([[0.001, 0], [0.22, 0], [0.24, 0.03], [0.24, 0.97], [0.22, 1], [0.001, 1]], hi ? 22 : 8, STEEL)); sb(-0.86, 0.7, 0.4, 0.42, 0.4, 0.62, BLACK, 0.04);
    for (const y of [0.55, 0.78]) two(1.14, y, -0.35, 0.03, 0.09, 2.0, STEEL, 0.01, 1); two(0.95, 0.52, -2.55, 0.46, 0.62, 0.02, RUBBER, 0.008, 1); two(0.95, 0.9, -1.95, 0.5, 0.03, 1.1, BLACK, 0.01, 1); sb(0, 0.56, -3.5, 2.2, 0.13, 0.1, STEEL, 0.02); two(0.7, 0.75, -3.5, 0.07, 0.34, 0.07, BLACK, 0.01, 1); two(0.95, 0.8, -3.55, 0.4, 0.13, 0.06, BLACK, 0.02); K.lamp(1.04, 0.8, -3.59, 0.18, 0.09, 0.02, TAIL_ON); K.lamp(0.85, 0.8, -3.59, 0.12, 0.09, 0.02, AMBER); K.plate(0.75, -3.56, -1); pipe([[0, 0.42, -1.95], [0.9, 0.42, -1.95]], 0.07, BLACK, { mirror: true }); placed(G, along([0, 0.42, -1.95], [0, 0, 1]), () => G.lathe([[0.001, -0.18], [0.16, -0.1], [0.2, 0], [0.16, 0.1], [0.001, 0.18]], hi ? 16 : 6, BLACK));
    if (hi) { K.seat(0.48, 1.28, 2.2, CLOTH); K.seat(-0.48, 1.28, 2.2, CLOTH); sb(0, 0.95, 2.4, 2.0, 0.1, 1.3, CLOTH, 0.02, 1); sb(0, 1.28, 3.12, 1.9, 0.24, 0.4, PLASTIC, 0.07); K.wheelAt(0.48, 1.52, 2.8); }
  } },
  army: { wr: 0.54, rim: 'drab', ax: [2.5, -1.3, -2.55], roof: 2.96, seat: [0.46, 1.42, 1.05], lamp: [0.9, 1.36, 3.24], make(B) {
    const { G, LT, hi } = B, K = truckKit(B), { sb, two, pipe } = K, g = 'glass', OL = tint(3, 0x43442f), OD = tint(3, 0x323324), CANVAS = tint(3, 0x5f5a45), WOOD = tint(3, 0x524a36);
    coach(B, { hw: 1.0, z: [0.55, 2.0], r: [0.06, 0.05], df: 0.6, lined: OD, paint: () => OL, wins: [['f', 0.03, 0.87, 1.76, 2.26, g, 0.035], ['s', 0.78, 1.74, 1.74, 2.26, g, 0.04], ['b', 0.12, 0.62, 1.8, 2.2, g, 0.035]], rows: [[0.98, 0, 0, 0], [1.7, 0, 0, 0], [2.32, 0.05, 0.07, 0.02], [2.4, 0.1, 0.12, 0.06], [2.45, 0.24, 0.24, 0.18], [2.48, 1, 0.6, 0.5]] });
    coach(B, { hw: 0.64, z: [1.95, 3.5], r: [0.1, 0.01], bow: 0.03, df: 0.7, paint: () => OL, wins: [], rows: [[1.0, 0, 0, 0], [1.56, 0.015, 0.02, 0], [1.68, 0.05, 0.05, 0], [1.75, 0.15, 0.12, 0], [1.785, 0.36, 0.3, 0], [1.79, 0.64, 0.6, 0]] });
    for (let k = -5; k <= 5; k++) G.box(k * 0.096 - 0.024, 1.06, 3.5, k * 0.096 + 0.024, 1.52, 3.535, GAP, { bottom: true }); // radiator slots
    if (hi) { for (let k = 0; k < 5; k++) two(0.655, 1.2 + k * 0.075, 2.6, 0.02, 0.03, 0.62, OD, 0.008, 1); two(0.66, 1.62, 3.1, 0.03, 0.09, 0.04, GUNMETAL, 0.01); for (const x of [-0.4, -0.13, 0.13, 0.4]) pipe([[x, 0.95, 3.72], [x, 1.62, 3.68]], 0.02, OD); pipe([[-0.62, 1.62, 3.68], [0.62, 1.62, 3.68]], 0.022, OD); }
    // wings, bumper, tow gear
    { const R = 0.68, A = steps(0.02, Math.PI * 0.92, hi ? 16 : 6).map(a => [[0.55, -0.02], [1.05, 0], [1.22, -0.03], [1.25, -0.09]].map(([x, d]) => [x, 0.58 + Math.sin(a) * (R + d) * 0.98, 2.5 + Math.cos(a) * (R + 0.06 + d)])); sheet(G, A, OL, { mirror: true, c: [0.9, 0.5, 2.5] }); sheet(G, A, BLACK, { mirror: true, c: [0.9, 0.5, 2.5], flip: true }); }
    sb(0, 0.86, 3.6, 2.44, 0.28, 0.12, OD, 0.03); sb(0, 0.86, 3.66, 2.3, 0.05, 0.04, OL, 0.01, 1); if (hi) { for (const s of [1, -1]) pipe([[s * 0.55, 0.8, 3.68], [s * 0.55, 0.82, 3.8], [s * 0.55, 0.9, 3.8], [s * 0.55, 0.92, 3.7]], 0.022, GUNMETAL); placed(G, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0.3, 0.98, 3.5), () => G.lathe([[0.09, 0], [0.09, 0.03], [0.055, 0.04], [0.055, 0.56], [0.09, 0.57], [0.09, 0.6]], 18, GUNMETAL)); }
    for (const s of [1, -1]) { placed(G, along([s * 0.9, 1.36, 3.06], [0, 0, 1]), () => G.lathe([[0.02, -0.1], [0.08, -0.06], [0.115, 0.06], [0.12, 0.14], [0.105, 0.14], [0.1, 0.12]], hi ? 24 : 8, OL)); dome(LT, [s * 0.9, 1.36, 3.17], [0, 0, 1], 0.102, 0.035, LAMP_ON, hi ? 20 : 8); if (hi) { pipe([[s * 0.9, 1.22, 3.06], [s * 0.9, 1.1, 3.0]], 0.025, OD); for (const e of [-0.05, 0.05]) pipe([[s * 0.9 + e, 1.24, 3.2], [s * 0.9 + e, 1.36, 3.26], [s * 0.9 + e, 1.48, 3.2]], 0.007, OD); } dome(LT, [s * 1.12, 1.33, 2.95], [0, 0, 1], 0.04, 0.02, AMBER, 10); }
    // doors, steps, tanks, exhaust stack
    K.seam(1.0, 1.04, 2.3, 0.72, 0.728); K.seam(1.0, 1.04, 1.72, 1.8, 1.808); K.star(1.004, 1.38, 1.24, 0.2, tint(3, 0xe6e4d8)); if (hi) two(1.012, 1.55, 0.86, 0.03, 0.03, 0.14, GUNMETAL, 0.01); two(1.02, 0.72, 1.25, 0.34, 0.05, 0.7, OD, 0.015); two(1.0, 0.86, 1.55, 0.05, 0.3, 0.05, OD, 0.01, 1); two(1.02, 0.86, 0.35, 0.36, 0.4, 0.8, OL, 0.07, 3);
    pipe([[-1.1, 1.0, 0.68], [-1.1, 2.55, 0.66], [-1.1, 2.72, 0.55]], 0.05, GUNMETAL); if (hi) { placed(G, new THREE.Matrix4().makeTranslation(-1.1, 1.35, 0.68), () => G.lathe([[0.075, 0], [0.075, 0.85]], 14, OD)); K.mirror([1.0, 2.1, 1.85], 1.24, 1.86, 2.02, 0.32); for (const x of [-0.42, 0.42]) pipe([[x, 1.74, 2.05], [x + 0.2, 2.05, 2.02]], 0.009, BLACK); }
    // load bed: floor, slatted sides, stakes, canvas over hoops
    sb(0, 1.2, -1.6, 2.5, 0.12, 4.15, OD, 0.02, 1); two(0.45, 0.98, -1.0, 0.1, 0.26, 5.1, BLACK, 0.02, 1); for (let k = 0; k < 3; k++) { two(1.225, 1.36 + k * 0.175, -1.6, 0.045, 0.15, 4.12, k === 1 ? WOOD : OL, 0.012, 1); sb(0, 1.36 + k * 0.175, -3.66, 2.44, 0.15, 0.045, OL, 0.012, 1); } for (let z = 0.35; z > -3.7; z -= 0.98) two(1.255, 1.52, z, 0.03, 0.62, 0.09, OD, 0.01, 1);
    { const n = hi ? 40 : 10, m = hi ? 14 : 5, za = 0.44, zb = -3.66, P = steps(za, zb, n).map((z, i) => steps(0, 1, m).map(v => { const f = (za - z) / 0.82 % 1, sag = 0.045 * Math.sin(f * Math.PI) * smooth(0, 0.25, v), a = v * Math.PI / 2, q = Math.pow(Math.cos(a), 0.42), e = Math.pow(Math.sin(a), 0.6); return [Math.max(0, 1.27 * q - sag * q), 1.78 + e * 1.17 - sag * e + (v === 0 ? -0.03 : 0), z]; }));
      sheet(G, P, CANVAS, { mirror: true, c: [0, 1.9, -1.6] });
      for (const [z, k] of [[za, 1], [zb, -1]]) sheet(G, [0, 1].map(w => steps(0, 1, m).map(v => { const a = v * Math.PI / 2, x = 1.27 * Math.pow(Math.cos(a), 0.42), y = 1.78 + Math.pow(Math.sin(a), 0.6) * 1.17; return [x, lerp(1.72, y, w), z + k * 0.012 * Math.sin(x * 14)]; })), k > 0 ? CANVAS : tint(3, 0x544f3c), { mirror: true, c: [0, 1.9, -1.6] });
      if (hi) { for (let z = za - 0.41; z > zb; z -= 0.41) pipe([[1.27, 1.82, z], [1.285, 1.6, z + 0.02], [1.25, 1.46, z]], 0.006, tint(3, 0x9a8f6a), { mirror: true }); for (const x of [0.35, 0.75]) two(x, 2.1, -3.69, 0.035, 0.75, 0.012, OD, 0.005, 1); } }
    two(1.05, 0.62, -3.2, 0.42, 0.62, 0.025, RUBBER, 0.008, 1); two(1.0, 1.05, -3.66, 0.3, 0.12, 0.05, OD, 0.02); K.lamp(1.06, 1.05, -3.695, 0.12, 0.07, 0.02, TAIL_ON); K.lamp(0.92, 1.05, -3.695, 0.07, 0.07, 0.02, AMBER); K.plate(0.95, 3.672, 1); for (const z of [2.5, -1.3, -2.55]) pipe([[0, 0.54, z], [1.0, 0.54, z]], 0.075, BLACK, { mirror: true });
    if (hi) { K.seat(0.46, 1.42, 1.05, WOOD); K.seat(-0.46, 1.42, 1.05, WOOD); sb(0, 1.02, 1.3, 1.9, 0.08, 1.3, OD, 0.01, 1); sb(0, 1.6, 1.86, 1.8, 0.24, 0.16, OD, 0.03); K.wheelAt(0.46, 1.66, 1.6); }
  } },
  armored: { wr: 0.46, ax: [2.15, -1.95], roof: 2.58, seat: [0.5, 1.22, 0.95], lamp: [0.8, 1.0, 3.12], make(B) {
    const { G, LT, hi } = B, K = truckKit(B), { sb, two, pipe } = K, g = 'glass', GILT = new THREE.Color(0xc79a35);
    coach(B, { hw: 1.17, z: [-3.05, 1.98], r: [0.08, 0.05], df: 0.95, lined: PLASTIC, arch: [[-1.95, 0.46, 0.56], [2.15, 0.46, 0.56, true]], paint: (p, y) => y < 0.66 ? BLACK : PAINT,
      wins: [['s', -3.0, 0.5, 1.2, 1.42, GILT], ['s', -3.0, 0.5, 1.46, 1.5, GILT], ['f', 0.04, 0.95, 1.52, 2.1, g, 0.055], ['s', 0.78, 1.42, 1.56, 2.08, g, 0.055], ['s', -0.62, -0.18, 1.76, 2.04, g, 0.05], ['b', 0.2, 0.62, 1.74, 2.04, g, 0.05]],
      rows: [[0.5, 0.05, 0, 0.02], [0.66, 0, 0, 0], [1.46, 0, 0.0, 0], [2.18, 0, 0.42, 0], [2.36, 0.04, 0.52, 0.02], [2.47, 0.09, 0.62, 0.07], [2.53, 0.24, 0.8, 0.22], [2.55, 1.17, 1.1, 0.7]] });
    coach(B, { hw: 1.12, z: [1.9, 3.05], r: [0.2, 0.01], bow: 0.05, df: 0.8, arch: [[2.15, 0.46, 0.56]], paint: (p, y) => y < 0.66 ? BLACK : PAINT, wins: [['f', 0, 0.56, 0.86, 1.2, BLACK]], rows: [[0.5, 0.05, 0.03, 0], [0.66, 0, 0, 0], [1.22, 0, 0.02, 0], [1.36, 0.05, 0.07, 0], [1.45, 0.18, 0.2, 0], [1.5, 0.45, 0.45, 0], [1.52, 1.12, 0.75, 0]] });
    // nose: bars, square lamps, ram bumper
    for (let k = 0; k < 5; k++) sb(0, 0.9 + k * 0.065, 3.1, 1.1, 0.03, 0.035, GUNMETAL, 0.01, 1); two(0.8, 1.02, 3.02, 0.36, 0.24, 0.12, GLOSS, 0.04); K.lamp(0.8, 1.04, 3.085, 0.24, 0.15, 0.03, LAMP_ON); K.lamp(1.0, 1.02, 3.04, 0.07, 0.15, 0.04, AMBER);
    sb(0, 0.6, 3.14, 2.28, 0.3, 0.2, GUNMETAL, 0.05, 3); for (const x of [0.42]) pipe([[x, 0.62, 3.24], [x, 1.1, 3.24], [x, 1.26, 3.16]], 0.03, BLACK, { mirror: true }); pipe([[-0.42, 1.12, 3.235], [0.42, 1.12, 3.235]], 0.028, BLACK); K.plate(0.62, 3.25, 1);
    // armour: seams with rivets, door hinges and handles, gun ports, steps
    for (const z of [0.62, 1.52, -1.1]) K.seam(1.17, 0.7, 2.14, z - 0.005, z + 0.005);
    const row = (y, a, b) => steps(a, b, Math.round(Math.abs(b - a) / 0.17)).map(z => [y, z]), col = (z, a, b) => steps(a, b, Math.round((b - a) / 0.17)).map(y => [y, z]);
    K.rivets(1.17, [...row(0.74, 0.5, -1.25), ...row(0.74, -2.6, -2.95), ...row(2.14, 0.5, -2.95), ...col(0.55, 0.85, 2.05), ...col(-2.98, 0.85, 2.05), ...col(-1.04, 1.6, 2.05), ...col(-1.16, 1.6, 2.05)]);
    if (hi) { two(1.185, 1.3, 0.78, 0.04, 0.05, 0.2, CHROME, 0.015); for (const z of [1.08, -0.4]) for (const s of [1, -1]) dome(G, [s * 1.17, 1.5, z], [s, 0, 0], 0.055, 0.02, GUNMETAL, 14); for (const y of [0.95, 1.95]) { two(1.18, y, 1.5, 0.03, 0.1, 0.06, GUNMETAL, 0.012); two(1.05, y, -3.06, 0.14, 0.09, 0.05, GUNMETAL, 0.015); } G.box(-0.004, 0.7, -3.056, 0.004, 2.2, -3.046, GAP, { bottom: true }); for (const s of [1, -1]) pipe([[s * 0.09, 1.1, -3.05], [s * 0.09, 1.12, -3.12], [s * 0.09, 1.5, -3.12], [s * 0.09, 1.52, -3.05]], 0.014, CHROME); for (const x of [-0.45, 0.35]) pipe([[x, 1.5, 1.99], [x + 0.32, 1.62, 1.93]], 0.01, BLACK); }
    two(1.12, 0.46, 1.05, 0.26, 0.05, 0.62, GUNMETAL, 0.015); sb(0, 0.52, -3.16, 2.2, 0.08, 0.3, GUNMETAL, 0.02); two(1.02, 0.78, -3.06, 0.22, 0.13, 0.04, BLACK, 0.015); K.lamp(1.07, 0.78, -3.085, 0.1, 0.09, 0.02, TAIL_ON); K.lamp(0.95, 0.78, -3.085, 0.08, 0.09, 0.02, AMBER); K.plate(0.72, -3.06, -1); K.lamp(0.95, 2.3, -3.06, 0.1, 0.06, 0.03, TAIL_ON);
    // roof: vents, beacons, aerial, hatch
    sb(0, 2.58, -1.9, 0.8, 0.12, 0.7, PAINT, 0.05); sb(0, 2.57, -0.4, 0.62, 0.05, 0.62, GUNMETAL, 0.02); for (const s of [1, -1]) dome(LT, [s * 0.78, 2.53, 0.72], [0, 1, 0], 0.075, 0.1, AMBER, hi ? 16 : 8); if (hi) pipe([[0.95, 2.45, -2.7], [0.96, 3.2, -2.85]], 0.006, BLACK);
    K.mirror([1.17, 1.95, 1.4], 1.34, 1.7, 1.66, 0.36); two(0.9, 0.42, -2.62, 0.44, 0.5, 0.022, RUBBER, 0.008, 1); two(0.42, 0.55, 0, 0.1, 0.2, 5.6, BLACK, 0.02, 1); for (const z of [2.15, -1.95]) pipe([[0, 0.46, z], [0.9, 0.46, z]], 0.07, BLACK, { mirror: true });
    if (hi) { K.seat(0.5, 1.22, 0.95, CLOTH); K.seat(-0.5, 1.22, 0.95, CLOTH); sb(0, 0.86, 0.9, 2.2, 0.08, 1.7, CLOTH, 0.01, 1); sb(0, 1.3, 1.66, 2.1, 0.24, 0.4, PLASTIC, 0.06); K.wheelAt(0.5, 1.52, 1.42); sb(0, 1.5, 0.4, 2.2, 1.9, 0.05, PALEWALL, 0.01, 1); }
  } }
};
function truckGeo(type) {
  const key = 'truck' + type; if (carGeos[key]) return carGeos[key];
  const t = TRUCKS[VT[type].body], make = hi => { const B = { G: new Geo(), GL: new Geo(), LT: new Geo(), hi }; t.make(B); return B; }, A = make(true), Z = make(false);
  return carGeos[key] = { hi: A.G.build(), lo: Z.G.build(), glass: A.GL.build(), lights: A.LT.build(), tips: [], front: [new THREE.Vector3(...t.lamp)], seat: new THREE.Vector3(...t.seat), ax: t.ax };
}
