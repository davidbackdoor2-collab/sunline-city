// ---------- jetski, helicopters and tank, built like the cars: a detailed and a light version, see-through glass and lamps ----------
function craftGeo(key, make) {
  key = 'craft' + key; if (carGeos[key]) return carGeos[key];
  const run = hi => { const B = { G: new Geo(), GL: new Geo(), LT: new Geo(), hi }; make(B); return B; }, A = run(true), Z = run(false);
  return carGeos[key] = { hi: A.G.build(), lo: Z.G.build(), glass: A.GL.p.length ? A.GL.build() : null, lights: A.LT.build() };
}
function craftMesh(A, mat, M) {
  const g = M.g = new THREE.Group(), on = o => { o.castShadow = o.receiveShadow = true; g.add(o); return o; }; g.rotation.order = 'YXZ';
  M.bm = on(new THREE.Mesh(A.hi, mat)); M.lm = new THREE.Mesh(A.lights, LIGHTMAT); g.add(M.lm);
  if (A.glass) { M.glass = new THREE.Mesh(A.glass, GLASSMAT); M.glass.renderOrder = 1; g.add(M.glass); }
  return Object.assign(M, { sirens: null, wheels: [], lod: [A.hi, A.lo] });
}
// cut [a, b] at every stop and wherever a gap is wider than `step`
const cuts = (stops, step) => { const s = [...new Set(stops)].sort((a, b) => a - b), out = [s[0]]; for (let i = 1; i < s.length; i++) { const n = Math.max(1, Math.ceil((s[i] - s[i - 1]) / step - 1e-6)); for (let k = 1; k <= n; k++) out.push(lerp(s[i - 1], s[i], k / n)); } return out; };

// ---------- jetski: a three-seat runabout with a deep V hull
function skiMake(B) {
  const { G, GL, LT, hi } = B, K = truckKit(B), { sb, two, pipe } = K, n = hi ? 3 : 1, VINYL = tint(3, 0x24272b);
  const half = curve([[-1.42, 0.47], [-1.3, 0.53], [-0.9, 0.565], [0, 0.575], [0.5, 0.55], [0.95, 0.44], [1.25, 0.3], [1.45, 0.15], [1.55, 0.03]]), keel = curve([[-1.42, -0.26], [0.5, -0.28], [1, -0.2], [1.3, -0.04], [1.5, 0.2], [1.55, 0.27]]), rail = curve([[-1.42, 0.17], [-0.8, 0.2], [0.2, 0.25], [0.8, 0.31], [1.3, 0.34], [1.55, 0.33]]);
  const hull = z => { const w = half(z), k = keel(z), r = rail(z); return [[0, k, z], [w * 0.45, lerp(k, r, 0.2), z], [w * 0.88, lerp(k, r, 0.44), z], [w * 0.985, lerp(k, r, 0.72), z], [w, r, z]]; };
  shell(G, [-1.42, -1, -0.4, 0.3, 0.8, 1.15, 1.38, 1.5, 1.55].map(hull), (i, j) => j < 1.9 ? COACHWHITE : j > 2.6 && j < 3 ? GLOSS : PAINT, { nu: hi ? 4 : 1, nv: hi ? 5 : 1, c: [0, 0.2, 0] });
  sheet(G, hull(-1.42).map(p => [p, [0, p[1], p[2]]]), COACHWHITE, { mirror: true, c: [0, 0, 0] });
  const Z = steps(-1.42, 1.55, hi ? 30 : 8); tube(G, Z.map(z => [half(z) + 0.006, rail(z) + 0.008, z]), 0.024, hi ? 8 : 4, BLACK, { mirror: true, sub: 1 }); pipe([[0.47, 0.178, -1.42], [0, 0.178, -1.425]], 0.024, BLACK, { mirror: true });
  if (hi) for (const s of [1, -1]) for (const q of [0.3, 0.62]) tube(G, steps(-1.38, 0.9, 12).map(z => { const w = half(z), k = keel(z), r = rail(z); return [s * w * q, lerp(k, r, q * 0.45) - 0.004, z]; }), 0.011, 4, COACHWHITE, { sub: 1 }); // lifting strakes
  // footwells either side of the seat
  const strip = (za, zb, f0, f1, col) => sheet(G, steps(za, zb, hi ? 12 : 3).map(z => [[...f0(z), z], [...f1(z), z]]), col, { mirror: true, flip: true }), a = -1.16, b = 0.4;
  strip(a, b, z => [half(z), rail(z) + 0.02], z => [half(z) - 0.08, rail(z) + 0.05], PAINT); strip(a, b, z => [half(z) - 0.08, rail(z) + 0.05], z => [half(z) - 0.12, 0.045], PLASTIC); strip(a, b, z => [half(z) - 0.12, 0.045], () => [0.19, 0.045], RUBBER); strip(a, b, () => [0.19, 0.045], () => [0.225, 0.44], PAINT);
  if (hi) for (let z = -1.1; z < 0.34; z += 0.055) two((half(z) + 0.07) / 2, 0.05, z, half(z) - 0.36, 0.008, 0.02, BLACK, 0.003, 1);
  strip(-1.42, a, z => [half(z), rail(z) + 0.02], z => [0, rail(z) + 0.035], PAINT); two(0.35, 0.125, a - 0.01, 0.26, 0.2, 0.04, PAINT, 0.012, 1); sb(0, 0.3, a + 0.02, 0.44, 0.3, 0.05, PLASTIC, 0.015); sb(0, 0.214, -1.29, 0.8, 0.016, 0.2, RUBBER, 0.006, 1); if (hi) for (let k = 0; k < 7; k++) sb(0, 0.224, -1.37 + k * 0.026, 0.76, 0.006, 0.01, BLACK, 0.002, 1);
  // bow and bonnet
  const top = curve([[0.3, 0.83], [0.5, 0.8], [0.8, 0.7], [1.1, 0.56], [1.35, 0.44], [1.55, 0.35]]), bow = z => { const w = half(z), r = rail(z) + 0.02, t = top(z); return [[0, t, z], [w * 0.34, t - 0.012, z], [w * 0.6, lerp(r, t, 0.74), z], [w * 0.8, lerp(r, t, 0.3), z], [w * 0.99, r, z]]; };
  shell(G, [0.3, 0.5, 0.75, 1, 1.22, 1.4, 1.5, 1.548].map(bow), (i, j) => j < 0.9 ? (i > 0.7 && i < 3 && j < 0.55 ? GLOSS : PAINT) : j > 1.95 && j < 2.6 ? COACHWHITE : j > 2.6 && j < 2.8 ? GLOSS : PAINT, { nu: hi ? 5 : 1, nv: hi ? 5 : 1, c: [0, 0.1, 0.8] });
  sheet(G, bow(0.3).map(p => [p, [Math.max(0.02, p[0] * 0.9), 0.045, 0.32]]), PLASTIC, { mirror: true, c: [0, 0.3, 1] }); if (hi) for (const s of [1, -1]) for (let k = 0; k < 4; k++) placed(G, along([s * 0.3, 0.575 - k * 0.022, 0.86 + k * 0.05], [s * 0.7, 0.65, 0.25]), () => softbox(G, 0, 0, 0, 0.1, 0.012, 0.022, GAP, 0.004, 1));
  sb(0, 0.32, 1.535, 0.17, 0.06, 0.07, BLACK, 0.025, n);
  for (const s of [1, -1]) { placed(G, along([s * 0.13, 0.452, 1.29], [s * 0.45, 0.8, 0.5]), () => softbox(G, 0, 0, 0, 0.13, 0.012, 0.07, GLOSS, 0.005, 1)); placed(LT, along([s * 0.13, 0.458, 1.293], [s * 0.45, 0.8, 0.5]), () => softbox(LT, 0, 0, 0, 0.1, 0.012, 0.03, LAMP_ON, 0.004, 1)); }
  // seat: narrow at the knees, a step up for the passenger
  const seat = [[0.22, 0.05, 0.76], [0.1, 0.115, 0.735], [-0.1, 0.165, 0.69], [-0.32, 0.19, 0.685], [-0.47, 0.187, 0.75], [-0.74, 0.18, 0.78], [-1.02, 0.165, 0.775], [-1.13, 0.12, 0.73]].map(([z, w, t]) => [[0, t, z], [w * 0.62, t - 0.004, z], [w, t - 0.045, z], [w * 1.1, t - 0.17, z], [0.205, 0.43, z]]);
  shell(G, seat, (i, j) => j < 1.65 ? VINYL : j < 1.9 ? PAINT : BLACK, { nu: hi ? 5 : 1, nv: hi ? 5 : 1, c: [0, 0.3, -0.4] }); sheet(G, seat[7].map(p => [p, [0, p[1] - 0.02, p[2] - 0.02]]), BLACK, { mirror: true, c: [0, 0.5, 0] });
  if (hi) for (const z of [-0.2, -0.28, -0.62, -0.72, -0.82]) { const t = z > -0.4 ? 0.688 : 0.774; tube(G, [[0.15, t - 0.02, z], [0.08, t, z], [0, t + 0.002, z]], 0.006, 5, BLACK, { mirror: true }); }
  // console, bars, screen, mirrors
  sb(0, 0.76, 0.33, 0.2, 0.22, 0.3, PLASTIC, 0.07, n); placed(G, new THREE.Matrix4().makeRotationX(-0.45).setPosition(0, 0.93, 0.36), () => { softbox(G, 0, 0, 0, 0.27, 0.075, 0.19, PLASTIC, 0.032, n); softbox(G, 0, 0.036, 0.0, 0.19, 0.012, 0.1, GLOSS, 0.005, 1); });
  placed(LT, new THREE.Matrix4().makeRotationX(-0.45).setPosition(0, 0.93, 0.36), () => { softbox(LT, 0, 0.0425, 0, 0.16, 0.003, 0.075, new THREE.Color(0x0c2a38), 0.001, 1); if (hi) for (let k = 0; k < 6; k++) softbox(LT, -0.06 + k * 0.024, 0.0445, 0.012 - k * 0.002, 0.014, 0.002, 0.014 + k * 0.006, new THREE.Color(k < 4 ? 0x3fd0ff : 0xffa02e), 0.0008, 1); });
  pipe([[0.4, 0.975, 0.23], [0.24, 0.975, 0.31], [0.1, 0.95, 0.37], [0, 0.945, 0.37]], 0.0135, GUNMETAL, { mirror: true }); pipe([[0.4, 0.975, 0.23], [0.27, 0.975, 0.295]], 0.021, RUBBER, { mirror: true }); if (hi) pipe([[0.24, 0.972, 0.335], [0.32, 0.972, 0.315], [0.38, 0.968, 0.275]], 0.006, STEEL, { mirror: true });
  if (hi) sheet(GL, steps(-1, 1, 10).map(x => steps(0, 1, 4).map(t => [x * (0.27 - 0.05 * t), 0.79 + t * 0.2, 0.62 - x * x * 0.13 - t * 0.13])), GLOSS, { c: [0, 0.8, 0] });
  for (const s of [1, -1]) { pipe([[s * 0.24, 0.72, 0.66], [s * 0.34, 0.8, 0.64], [s * 0.4, 0.83, 0.62]], 0.018, GLOSS); sb(s * 0.44, 0.84, 0.62, 0.17, 0.09, 0.07, GLOSS, 0.03, n); sb(s * 0.44, 0.84, 0.582, 0.14, 0.066, 0.008, CHROME, 0.003, 1); }
  // stern: grab rail, step, lamps, jet nozzle
  pipe([[0.15, 0.6, -1.08], [0.15, 0.62, -1.22], [0.08, 0.63, -1.27], [0, 0.63, -1.275]], 0.014, STEEL, { mirror: true }); pipe([[0.2, 0.05, -1.45], [0.2, -0.16, -1.5], [0, -0.17, -1.5]], 0.013, STEEL, { mirror: true }); pipe([[0.03, 0.12, -1.43], [0.03, 0.12, -1.48], [0, 0.12, -1.49]], 0.009, STEEL, { mirror: true });
  placed(G, along([0, -0.1, -1.4], [0, 0, -1]), () => { G.lathe([[0.105, 0], [0.105, 0.06], [0.085, 0.1], [0.07, 0.2], [0.066, 0.205], [0.056, 0.2], [0.06, 0.06], [0.0005, 0.05]], hi ? 24 : 8, GUNMETAL); G.lathe([[0.112, 0.01], [0.118, 0.014], [0.118, 0.035], [0.112, 0.04]], hi ? 24 : 8, STEEL); }); sb(0, -0.245, -1.36, 0.42, 0.016, 0.28, GUNMETAL, 0.005, 1);
  K.lamp(0.36, 0.125, -1.432, 0.1, 0.032, 0.02, TAIL_ON); if (hi) { two(0.36, 0.125, -1.424, 0.13, 0.055, 0.02, GLOSS, 0.008, 1); for (const s of [1, -1]) decal(G, (z, t, d) => { const w = half(z); return [w * (0.965 + 0.03 * t) + d, lerp(keel(z), rail(z), 0.55 + t * 0.3), z]; }, 'JX', -0.55, 0.3, 0.035, 0.18, COACHWHITE, s); }
}
const FONT = { A: '010101111101101', B: '110101110101110', C: '111100100100111', E: '111100110100111', G: '111100101101111', H: '101101111101101', I: '111010010010111', J: '001001001101111', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '111101101101111', P: '111101111100100', R: '110101110101101', S: '111100111001111', T: '111010010010010', U: '101101101101111', X: '101101010101101', Y: '101101010010010', 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111', 4: '101101111001001', 5: '111100111001111', 7: '111001010010010', '-': '000000111000000', ' ': '000000000000000' };
// lettering that follows a surface at(z, t, off): z runs along the side, t up it; s: which side
function decal(G, at, text, z0, t0, dz, dt, col, s) {
  const W = text.length * 4 - 1;
  for (let r = 0; r < 5; r++) { let run = -1; for (let k = 0; k <= W; k++) { const on = k < W && k % 4 < 3 && FONT[text[k >> 2]][r * 3 + k % 4] === '1'; if (on && run < 0) run = k; if (!on && run >= 0) { const e = [run, k].map(q => z0 - s * (q - W / 2) * dz), y = [t0 + (2.5 - r) * dt, t0 + (1.5 - r) * dt], P = e.map(z => y.map(t => { const p = at(z, t, 0.004); return [p[0] * s, p[1], p[2]]; })); sheet(G, P, col, { N: P.map(q => q.map(() => [s, 0, 0])) }); run = -1; } } }
}
function skiMesh(type, color) {
  return craftMesh(craftGeo('ski', skiMake), carPaint(color), { roofY: 0.95, seatY: 0.72, fit: { lean: 0.34, hand: [0.335, 0.995, 0.255], foot: [0.33, 0.13, 0.12] } });
}

// ---------- helicopters: one light turbine airframe as a private, a police and an army machine
// stations: [z, middle, half width, height above, depth below]; a runs from -90 (belly) over 0 (side) to 90 (roof)
function loft(st, e = 0.84) {
  const f = [1, 2, 3, 4].map(k => curve(st.map(s => [s[0], s[k]])));
  return (z, a, d = 0) => { const q = a * Math.PI / 180, c = Math.cos(q), s = Math.sin(q); return [(f[1](z) + d) * Math.pow(Math.max(0, c), e), f[0](z) + Math.sign(s) * (f[s > 0 ? 2 : 3](z) + d) * Math.pow(Math.abs(s), e), z]; };
}
const HELI_OZ = 1.8; // the drawing is centred on the physics box
const CABIN = loft([[4.47, 1.0, 0.03, 0.03, 0.03], [4.43, 1.02, 0.24, 0.24, 0.13], [4.32, 1.07, 0.45, 0.43, 0.26], [4.1, 1.14, 0.66, 0.63, 0.42], [3.7, 1.22, 0.87, 0.9, 0.56], [3.1, 1.3, 1.02, 1.13, 0.68], [2.4, 1.35, 1.09, 1.19, 0.76], [1.6, 1.38, 1.08, 1.17, 0.79], [0.9, 1.43, 0.98, 1.1, 0.76], [0.3, 1.56, 0.78, 0.9, 0.66], [-0.3, 1.73, 0.52, 0.6, 0.48], [-0.8, 1.86, 0.33, 0.37, 0.33], [-1.2, 1.92, 0.25, 0.26, 0.25], [-4.42, 2.06, 0.13, 0.14, 0.13]]);
const COWL = loft([[2.82, 2.42, 0.04, 0.03, 0.05], [2.6, 2.46, 0.36, 0.16, 0.3], [2.1, 2.5, 0.5, 0.29, 0.4], [1.2, 2.5, 0.5, 0.31, 0.5], [0.5, 2.4, 0.42, 0.32, 0.5], [-0.1, 2.26, 0.28, 0.24, 0.4], [-0.62, 2.12, 0.06, 0.05, 0.1]]);
function heliMake(kind) {
  return B => {
    const { G, GL, LT, hi } = B, K = truckKit(B), { sb, two, pipe } = K, mil = kind === 'mil', pol = kind === 'pol', n = hi ? 3 : 1, IN = tint(3, 0x34363a), LEATHER = mil ? tint(3, 0x34352a) : tint(3, 0x4a3a2c);
    // windows: [rear, front, lower, upper]; the two halves of the windscreen meet at a post
    const W = [[3.06, 4.45, -16, 86.5], [3.56, 4.08, -62, -33], [2.04, 2.92, -12, 50], [0.98, 1.88, -8, 46]], F = 0.028, D = 2.2, doors = [0.9, 1.96, 2.98];
    const zs = cuts([4.47, 4.46, 4.43, 4.38, 4.32, 4.2, ...W.flatMap(([a, b]) => [a, b, a - F, b + F]), ...doors.flatMap(z => [z - 0.007, z + 0.007]), 0.3, -0.3, -0.8, -1.2, -1.9, -2.1, -4.42], hi ? 0.13 : 0.75), as = cuts([-90, ...W.flatMap(([, , a, b]) => [a, b, a - D, b + D]).filter(a => a < 90), -24, -18, -50, -49, 57, 58, 90], hi ? 7 : 30);
    const HULL = mil ? tint(3, 0x2b2c1c) : pol ? new THREE.Color(0x101c36) : PAINT, LOW = mil ? tint(3, 0x26271a) : COACHWHITE;
    const look = (i, j) => {
      const z = (zs[i] + zs[i + 1]) / 2, a = (as[j] + as[j + 1]) / 2; for (const [z0, z1, a0, a1] of W) { if (z > z0 && z < z1 && a > a0 && a < a1) return 'glass'; if (z > z0 - F && z < z1 + F && a > a0 - D && a < a1 + D) return mil ? BLACK : GLOSS; }
      if (hi && z > 0.88 && z < 3 && a > -50 && a < 58 && (doors.some(d => Math.abs(z - d) < 0.007) || a < -49 || a > 57)) return GAP;
      if (pol) return (z > 0.9 && z < 2.98 && a > -50 && a < 58) || (z < -1.9 && z > -2.1) ? COACHWHITE : HULL;
      return a < -24 ? LOW : a < -18 && !mil ? GLOSS : z < -1.9 && z > -2.1 && !mil ? LOW : HULL;
    };
    const grid = (d, f = 1) => zs.map(z => as.map(a => { const p = CABIN(z, a, d); return p; }));
    // c only decides which way a surface looks, so the boom gets its own middle through the station heights
    const skin = (T, d, col, flip) => sheet(T, grid(d), col, { mirror: true, N: grid(d).map((r, i) => r.map((p, j) => { const e = 0.01, q = CABIN(zs[i], Math.min(90, as[j] + 0.5), d), o = CABIN(zs[i], Math.max(-90, as[j] - 0.5), d), u = CABIN(Math.min(4.468, zs[i] + e), as[j], d), v = CABIN(Math.max(-4.42, zs[i] - e), as[j], d), m = vnorm(vcross(vsub(q, o), vsub(u, v))), s = (as[j] === 90 || as[j] === -90) ? vnorm([0, m[1], m[2]]) : m; const k = (s[0] * Math.cos(as[j] * Math.PI / 180) + s[1] * Math.sin(as[j] * Math.PI / 180) < 0) !== !!flip ? -1 : 1; return [s[0] * k, s[1] * k, s[2] * k]; })) });
    skin(G, 0, (i, j) => { const c = look(i, j); return c === 'glass' ? hi ? null : SMOKED : c; }); dome(G, [0, 1.0, 4.462], [0, 0, 1], 0.036, 0.01, GLOSS, 10);
    if (hi) { skin(GL, -0.01, (i, j) => look(i, j) === 'glass' ? GLOSS : null); skin(G, -0.045, (i, j) => zs[i] < 0.5 || look(i, j) === 'glass' ? null : IN, true); }
    // cabin
    if (hi) {
      sb(0, 0.82, 2.2, 1.7, 0.05, 2.9, IN, 0.02, 1); for (const x of [0.42, -0.42]) { K.seat(x, 1.06, 2.42, LEATHER, 0.46); sb(x, 1.76, 2.2, 0.26, 0.2, 0.08, LEATHER, 0.035); pipe([[x, 0.85, 2.92], [x, 1.1, 2.9], [x, 1.32, 2.82]], 0.014, BLACK); } for (const x of [0.58, 0, -0.58]) K.seat(x, 1.06, 1.36, LEATHER, 0.52); sb(0, 1.5, 0.98, 1.7, 1.1, 0.04, IN, 0.015, 1);
      sb(0, 1.12, 3.4, 0.36, 0.62, 0.34, BLACK, 0.05); placed(G, new THREE.Matrix4().makeRotationX(-0.25).setPosition(0, 1.5, 3.46), () => softbox(G, 0, 0, 0, 0.98, 0.3, 0.16, BLACK, 0.06, 3)); placed(LT, new THREE.Matrix4().makeRotationX(-0.25).setPosition(0, 1.5, 3.46), () => { for (const x of [-0.3, 0, 0.3]) { softbox(LT, x, 0.01, -0.082, 0.24, 0.19, 0.006, new THREE.Color(0x0b2233), 0.002, 1); LT.quad([x + 0.09, -0.02, -0.0865], [x - 0.09, -0.02, -0.0865], [x - 0.09, 0.03, -0.0865], [x + 0.09, 0.045, -0.0865], new THREE.Color(x ? 0x2f8f5a : 0x2f7fb8)); } });
    }
    // engine housing with intakes, exhausts and the mast
    const cz = cuts([2.82, 2.78, 2.6, 2.1, 1.2, 0.5, -0.1, -0.5, -0.62], hi ? 0.14 : 0.8); sheet(G, cz.map(z => steps(-30, 90, hi ? 14 : 4).map(a => COWL(z, a))), (i, j) => hi && cz[i] < 1.0 && cz[i] > 0.96 ? GAP : HULL, { mirror: true, c: [0, 2.2, 1.2] });
    for (const s of [1, -1]) {
      placed(G, along([s * 0.45, 2.6, 2.05], [s * 0.93, 0.32, 0.12]), () => { softbox(G, 0, 0.012, 0, 0.26, 0.03, 0.5, BLACK, 0.012, n); if (hi) for (let k = 0; k < 7; k++) softbox(G, 0, 0.03, -0.2 + k * 0.066, 0.22, 0.012, 0.018, GUNMETAL, 0.004, 1); });
      tube(G, [[s * 0.2, 2.42, 0.45], [s * 0.3, 2.6, 0.16], [s * 0.38, 2.68, -0.1]], t => 0.09 + t * 0.02, hi ? 18 : 6, TITAN, { caps: false }); placed(G, along([s * 0.365, 2.666, -0.06], [s * 0.3, 0.28, -0.9]), () => G.lathe([[0.108, 0], [0.0005, -0.01]].reverse(), hi ? 18 : 6, GAP));
    }
    placed(G, new THREE.Matrix4().makeTranslation(0, 0, 0.2 + HELI_OZ), () => G.lathe([[0.1, 2.74], [0.1, 2.8], [0.17, 2.81], [0.17, 2.85], [0.06, 2.86], [0.05, 2.98]], hi ? 24 : 7, STEEL));
    // skids
    pipe([[1.08, 0.36, 4.08], [1.08, 0.13, 3.86], [1.08, 0.05, 3.5], [1.08, 0.05, 1], [1.08, 0.05, 0.3], [1.08, 0.08, 0.12]], 0.045, mil ? HULL : GUNMETAL, { mirror: true }); for (const z of [2.95, 1.05]) pipe([[0, 0.6, z], [0.5, 0.56, z], [0.94, 0.3, z], [1.08, 0.06, z]], 0.042, mil ? HULL : GUNMETAL, { mirror: true });
    two(1.0, 0.36, 2.45, 0.2, 0.03, 0.5, BLACK, 0.01, 1); pipe([[1.0, 0.36, 2.62], [0.78, 0.68, 2.62]], 0.014, BLACK, { mirror: true }); pipe([[1.0, 0.36, 2.28], [0.78, 0.68, 2.28]], 0.014, BLACK, { mirror: true });
    // tail: fin, tailplane, guard, gearbox
    const fin = { b: 0.03, k: hi ? 2 : 1, n: hi ? 5 : 1 }; plate(G, [[-3.62, 2.1, 0.1], [-4.2, 3.16, 0.1], [-4.56, 3.2, 0.08], [-4.52, 2.12, 0.1], [-4.8, 1.42, 0.08], [-4.52, 1.38, 0.08], [-4.05, 1.98, 0.1]], 0.05, HULL, fin); sb(0, 2.02, -3.24, 2.1, 0.045, 0.4, HULL, [0.02, 0.018, 0.08], n); two(1.05, 2.05, -3.28, 0.035, 0.46, 0.5, pol ? COACHWHITE : HULL, [0.012, 0.06, 0.1], n); pipe([[0, 1.45, -4.6], [0, 1.2, -4.72], [0, 1.16, -4.9]], 0.018, STEEL);
    placed(G, along([0.02, 2.5, -5.9 + HELI_OZ], [1, 0, 0]), () => G.lathe([[0.11, 0], [0.1, 0.08], [0.05, 0.1], [0.035, 0.18]], hi ? 18 : 6, GUNMETAL));
    // lamps: red on the left, green on the right, a beacon on the fin, a landing light
    for (const [s, c] of [[1, 0xff2a2a], [-1, 0x2aff6a]]) softbox(LT, s * 1.085, 2.05, -3.2, 0.03, 0.05, 0.1, new THREE.Color(c), 0.012, 2); placed(LT, along([0, 3.19, -4.38], [0, 1, 0]), () => LT.lathe([[0.035, 0], [0.035, 0.04], [0.0005, 0.07]], 10, new THREE.Color(0xff3a2a))); placed(LT, along([0, 0.7, 3.72], [0, -0.5, 0.85]), () => LT.lathe([[0.075, 0.02], [0.05, 0.035], [0.0005, 0.04]], 14, LAMP_ON)); placed(G, along([0, 0.7, 3.72], [0, -0.5, 0.85]), () => G.lathe([[0.08, -0.08], [0.095, 0], [0.095, 0.022], [0.075, 0.022]], hi ? 18 : 6, GUNMETAL));
    if (hi) { // handles, aerials, wipers, filler, pitot tubes, boom rivets
      for (const s of [1, -1]) { for (const z of [2.12, 1.06]) { const p = CABIN(z, -20, 0.012); sb(s * p[0], p[1], z, 0.02, 0.03, 0.14, mil ? BLACK : CHROME, 0.008, 1); } pipe([[s * 0.28, 0.9, 4.28], [s * 0.3, 0.88, 4.44], [s * 0.3, 0.88, 4.62]], 0.01, STEEL); const P = [24, 45, 66].map(a => { const p = CABIN(4.02 - (a - 24) * 0.011, a, 0.016); return [s * p[0], p[1], p[2]]; }); pipe(P, 0.008, BLACK); }
      plate(G, [[-0.6, 2.2], [-1.0, 2.2], [-1.0, 2.44, 0.03], [-0.86, 2.44, 0.05]], 0.008, BLACK, { b: 0.002 }); pipe([[0, 2.18, -1.9], [0, 2.7, -2.2]], 0.006, BLACK); plate(G, [[2.3, 0.62], [2.06, 0.62], [2.12, 0.42, 0.03], [2.22, 0.42, 0.03]], 0.008, BLACK, { b: 0.002 }); const f = CABIN(0.55, 4, 0.002); placed(G, along(f, [0.9, 0.1, -0.42]), () => G.lathe([[0.07, 0], [0.066, 0.008], [0.0005, 0.01]], 18, GUNMETAL));
      for (let z = -1.3; z > -4.3; z -= 0.1) for (const a of [62, -38]) for (const s of [1, -1]) { const p = CABIN(z, a); dome(G, [s * p[0], p[1], z], [s * Math.cos(a / 57.3), Math.sin(a / 57.3), 0], 0.007, 0.004, HULL, 5); }
    }
    const text = pol ? 'POLICE' : mil ? 'ARMY' : 'H2-714'; for (const s of [1, -1]) decal(G, (z, t, d) => CABIN(z, t, d), text, -2.62, 10, 0.044, 15, mil ? tint(3, 0x15170f) : COACHWHITE, s);
    if (pol) { // searchlight and camera ball
      placed(G, along([0.62, 0.5, 3.35], [0, -0.35, 1]), () => G.lathe([[0.0005, -0.16], [0.09, -0.15], [0.13, -0.05], [0.14, 0.12], [0.125, 0.12]], hi ? 24 : 7, BLACK)); placed(LT, along([0.62, 0.5, 3.35], [0, -0.35, 1]), () => LT.lathe([[0.125, 0.112], [0.0005, 0.118]], 18, new THREE.Color(0xfff6dc))); pipe([[0.62, 0.55, 3.3], [0.55, 0.78, 3.25]], 0.03, BLACK);
      placed(G, new THREE.Matrix4().makeTranslation(-0.3, 0.5, 3.62), () => { G.lathe(steps(0, Math.PI, hi ? 12 : 5).map(q => [Math.max(0.0005, Math.sin(q) * 0.16), -Math.cos(q) * 0.16]), hi ? 24 : 7, GLOSS); dome(G, [0.03, 0.02, 0.146], [0.1, 0, 1], 0.07, 0.02, tint(2, 0x35406a), 16); }); sb(-0.3, 0.69, 3.6, 0.2, 0.12, 0.24, BLACK, 0.03);
    }
    if (mil) { // stub wings with rocket pods, chin gun, matt boxes for the sensors
      sb(0, 1.12, 1.45, 4.5, 0.09, 0.6, HULL, [0.03, 0.035, 0.12], n); two(1.72, 0.98, 1.45, 0.08, 0.2, 0.5, HULL, 0.02);
      for (const s of [1, -1]) placed(G, along([s * 1.72, 0.76, 0.85], [0, 0, 1]), () => { G.lathe([[0.0005, 0], [0.13, 0.01], [0.18, 0.06], [0.18, 1.2], [0.165, 1.24], [0.0005, 1.235]], hi ? 26 : 8, tint(3, 0x24251a)); if (hi) for (let k = 0; k < 7; k++) { const a = k / 6 * TAU, r = k < 6 ? 0.105 : 0; dome(G, [Math.cos(a) * r, 1.238, Math.sin(a) * r], [0, 1, 0], 0.036, 0.003, GAP, 12); } });
      placed(G, new THREE.Matrix4().makeTranslation(0, 0.5, 3.45), () => { G.lathe(steps(0, Math.PI, hi ? 10 : 4).map(q => [Math.max(0.0005, Math.sin(q) * 0.2), -Math.cos(q) * 0.15]), hi ? 22 : 7, GUNMETAL); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; tube(G, [[Math.cos(a) * 0.035, Math.sin(a) * 0.035 - 0.05, 0.1], [Math.cos(a) * 0.035, Math.sin(a) * 0.035 - 0.05, 0.95]], 0.016, hi ? 8 : 4, GUNMETAL); } }); sb(0, 1.02, 4.42, 0.26, 0.2, 0.2, BLACK, 0.06, n);
    }
  };
}
const rotorGeo = (R, blades, hi) => cgeo('rotor' + R + hi, G => { // four thin blades with a little twist and droop, on a hub with pitch links; or the two of a tail rotor
  const main = R > 2, ch = main ? 0.29 : 0.17, nr = hi ? (main ? 14 : 6) : 3, BLADE = tint(3, 0x26282b), TIP = tint(3, 0xc9a227);
  for (let b = 0; b < blades; b++) placed(G, new THREE.Matrix4().makeRotationY(b / blades * TAU), () => {
    const r0 = main ? 0.62 : 0.14, S = steps(0, 1, nr), sec = [[-0.3, 0], [-0.22, 0.045], [0, 0.06], [0.35, 0.035], [0.7, 0.004], [0.7, -0.004], [0.35, -0.022], [0, -0.035], [-0.22, -0.03]];
    const row = r => { const w = 0.16 * (1 - r / R), c = main && r < 0.95 ? lerp(0.45, 1, (r - r0) / 0.33) : r > R * 0.985 ? 0.72 : 1; return sec.map(([u, v]) => { const z = u * ch * c, y = v * ch * 1.6; return [r, y * Math.cos(w) - z * Math.sin(w) - (main ? 0.1 * (r / R) * (r / R) : 0), -(z * Math.cos(w) + y * Math.sin(w))]; }); };
    const rs = [...S.map(t => lerp(r0, R * 0.94, t)), R * 0.985, R]; sheet(G, rs.map(row), (i, j) => i >= nr ? TIP : BLADE, { loop: true, c: [R * 0.6, main ? -0.03 : 0, 0] }); sheet(G, [row(R), row(R).map(() => [R, -(main ? 0.1 : 0), 0])], TIP, { loop: true });
    if (main) { softbox(G, 0.42, 0, 0, 0.56, 0.055, 0.13, GUNMETAL, 0.02, hi ? 2 : 1); if (hi) { for (const x of [0.52, 0.62]) dome(G, [x, 0.028, 0], [0, 1, 0], 0.022, 0.018, STEEL, 10); tube(G, [[0.24, 0.0, 0.1], [0.15, -0.12, 0.08]], 0.011, 6, STEEL); tube(G, [[0.2, 0.01, -0.09], [0.5, 0.01, -0.09]], 0.018, 8, STEEL); } } else tube(G, [[0, 0, 0], [0.16, 0, 0]], 0.022, 6, STEEL);
  });
  G.lathe(main ? [[0.0005, 0.12], [0.06, 0.11], [0.09, 0.07], [0.15, 0.045], [0.16, -0.03], [0.09, -0.06], [0.0005, -0.065]].reverse() : [[0.0005, -0.05], [0.04, -0.04], [0.045, 0.04], [0.0005, 0.06]], hi ? 22 : 7, main ? GUNMETAL : STEEL);
});
const ROTOR_BLUR = new THREE.MeshBasicMaterial({ color: 0x1b1d20, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }), blurGeos = {};
// the airframe with turning rotors; the spinning ones get a faint disc
function heliBuild(kind, color) {
  const M = craftMesh(craftGeo('heli' + kind, heliMake(kind)), carPaint(color), { roofY: 2.9 }), spin = (R, blades) => { const o = new THREE.Group(), m = new THREE.Mesh(rotorGeo(R, blades, true), CARMAT), d = new THREE.Mesh(blurGeos[R] = blurGeos[R] || new THREE.RingGeometry(R * 0.12, R, 56).rotateX(-Math.PI / 2), ROTOR_BLUR); m.castShadow = true; d.visible = false; o.add(m, d); M.discs = [...(M.discs || []), d]; M.parts = [...(M.parts || []), [m, rotorGeo(R, blades, true), rotorGeo(R, blades, false)]]; return o; };
  M.driver = new THREE.Mesh(driverGeo(0), CARMAT); M.driver.position.set(-0.42, 1.06, 2.42); M.driver.visible = false; M.g.add(M.driver);
  M.rotor = spin(5.5, 4); M.rotor.position.set(0, 2.98, 0.2 + HELI_OZ); M.g.add(M.rotor);
  M.trotor = new THREE.Group(); const t = spin(0.9, 2); t.rotation.z = -Math.PI / 2; M.trotor.add(t); M.trotor.position.set(0.22, 2.5, -5.9 + HELI_OZ); M.g.add(M.trotor);
  M.extra = M.parts.map(p => p[0]); return M;
}
const heliVMesh = (type, color) => heliBuild('civ', color);
// police and army machines hang from their middle and carry a searchlight beam
function heliMesh(mil) {
  const m = heliBuild(mil ? 'mil' : 'pol', 0xffffff), g = new THREE.Group(); g.rotation.order = 'YXZ'; m.g.position.set(0, -1.55, -0.2 - HELI_OZ); g.add(m.g); for (const d of m.discs) d.visible = true;
  const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.at = g; scene.add(beam); scene.add(g); return { g, m, rotor: m.rotor, trotor: m.trotor, beam };
}

// ---------- the Bulwark: sloped hull, welded turret, seven road wheels a side and tracks that really run
const TRACK = (() => { // the loop the track follows, seen from the side: the outline of the end wheels, idler and sprocket
  const C0 = [[2.5, 0.4, 0.36], [3.2, 0.7, 0.34], [-3.2, 0.7, 0.34], [-2.5, 0.4, 0.36]], P = [];
  for (let k = 0; k < 720; k++) { const a = k / 720 * TAU, u = Math.cos(a), v = Math.sin(a); let best = -9, q = null; for (const [z, y, r] of C0) { const h = z * u + y * v + r; if (h > best) { best = h; q = [z + u * r, y + v * r]; } } P.push(q); }
  const S = [0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = S[P.length], N = 96; return { N, len, at: s => { s = ((s % len) + len) % len; let lo = 0, hi = P.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; } const a = P[lo], b = P[(lo + 1) % P.length], t = (s - S[lo]) / (S[lo + 1] - S[lo] || 1); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.atan2(b[1] - a[1], b[0] - a[0])]; } };
})();
const linkGeo = hi => cgeo('link' + hi, G => { // y points out of the loop
  const p = TRACK.len / TRACK.N, T = tint(2, 0x3a3835), R = tint(3, 0x1a1917); if (!hi) { G.box(-0.29, -0.045, -p / 2, 0.29, 0.025, p / 2, R, { bottom: true }); return; }
  G.box(-0.29, -0.03, -p * 0.42, 0.29, 0.0, p * 0.42, T, { bottom: true }); for (const s of [1, -1]) { softbox(G, s * 0.15, 0.012, 0, 0.24, 0.036, p * 0.72, R, 0.01, 1); G.box(s * 0.3 - 0.02, -0.035, -p * 0.52, s * 0.3 + 0.02, 0.005, p * 0.52, T, { bottom: true }); } G.box(-0.025, -0.1, -0.025, 0.025, -0.02, 0.025, T, { bottom: true });
});
const roadWheelGeo = hi => cgeo('roadwheel' + hi, G => placed(G, new THREE.Matrix4().makeRotationZ(-Math.PI / 2), () => { // two dishes side by side, rubber tyred
  const D = tint(3, 0x3a402a), n = hi ? 32 : 10; for (const s of [1, -1]) { const y = s * 0.14, L = [[0.29, y - 0.075], [0.335, y - 0.07], [0.345, y - 0.05], [0.345, y + 0.05], [0.335, y + 0.07], [0.29, y + 0.075]]; G.lathe(L, n, RUBBER); }
  for (const s of [1, -1]) placed(G, s > 0 ? new THREE.Matrix4() : new THREE.Matrix4().makeRotationX(Math.PI), () => { G.lathe([[0.292, 0.21], [0.27, 0.2], [0.245, 0.15], [0.14, 0.15], [0.12, 0.2], [0.1, 0.24], [0.06, 0.255], [0.0005, 0.255]], n, D); if (hi) for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; dome(G, [Math.cos(a) * 0.19, 0.15, Math.sin(a) * 0.19], [0, 1, 0], 0.016, 0.014, STEEL, 6); } });
}));
function tankMake(col) {
  col = new THREE.Color(col).multiply(new THREE.Color(0.8, 0.68, 0.6)).getHex(); // matt paint reads brighter and greener than gloss under the sky
  const O = tint(3, col), Q = tint(3, new THREE.Color(col).multiplyScalar(0.84).getHex()), CANVAS = tint(3, 0x5a5038), GLASSY = tint(2, 0x1a2438);
  return {
    hull(B) {
      const { G, LT, hi } = B, K = truckKit(B), { sb, two, pipe } = K, n = hi ? 2 : 1, P = (o, w, c = O, x = 0, b = 0.018) => plate(G, o, w, c, { x, b, k: n });
      P([[3.02, 0.46], [3.64, 0.88, 0.03], [3.36, 1.05], [-3.45, 1.05], [-3.64, 0.9, 0.03], [-3.3, 0.46]], 1.08, Q); P([[3.44, 1.03], [1.95, 1.43, 0.05], [-3.58, 1.43, 0.03], [-3.74, 1.32, 0.02], [-3.68, 1.03]], 1.7);
      // guards, mud flaps, skirts with bolts and grab loops
      for (const s of [1, -1]) { placed(G, new THREE.Matrix4().makeRotationX(0.42).setPosition(s * 1.39, 0.98, 3.52), () => softbox(G, 0, 0, 0, 0.64, 0.025, 0.42, O, 0.008, 1)); sb(s * 1.39, 0.74, 3.7, 0.6, 0.34, 0.018, RUBBER, 0.006, 1); sb(s * 1.39, 0.82, -3.76, 0.6, 0.42, 0.018, RUBBER, 0.006, 1); }
      for (let k = 0; k < 7; k++) { const z = 2.78 - k * 0.935, heavy = k < 2; two(heavy ? 1.75 : 1.735, 0.86, z, heavy ? 0.085 : 0.045, 0.5, 0.91, k % 2 ? O : Q, 0.012, n); if (hi) for (const s of [1, -1]) { for (const a of [-0.36, 0.36]) for (const y of [0.7, 1.02]) dome(G, [s * (heavy ? 1.792 : 1.757), y, z + a], [s, 0, 0], 0.02, 0.014, GUNMETAL, 6); pipe([[s * 1.76, 0.93, z - 0.12], [s * 1.815, 0.93, z - 0.1], [s * 1.815, 0.93, z + 0.1], [s * 1.76, 0.93, z + 0.12]], 0.009, Q); } }
      // sloped front: armour blocks, driver's hatch with periscopes, spare links, tow hooks
      const onSlope = (x, z, d, fn) => placed(G, new THREE.Matrix4().makeRotationX(Math.atan2(0.4, 1.49)).setPosition(x, 1.03 + (3.44 - z) * 0.4 / 1.49 + d, z), fn);
      for (const x of [-1.38, -0.92, 0.92, 1.38]) for (const z of [2.18, 2.6, 3.02]) onSlope(x, z, 0.035, () => { softbox(G, 0, 0, 0, 0.42, 0.075, 0.38, z === 2.6 ? Q : O, 0.014, n); if (hi) for (const a of [-1, 1]) for (const c of [-1, 1]) dome(G, [a * 0.17, 0.037, c * 0.15], [0, 1, 0], 0.013, 0.01, GUNMETAL, 6); });
      onSlope(0, 2.2, 0.02, () => { softbox(G, 0, 0, 0, 0.86, 0.06, 0.62, Q, 0.03, n); if (hi) { for (const x of [-0.24, 0, 0.24]) { softbox(G, x, 0.05, 0.36, 0.17, 0.08, 0.09, GUNMETAL, 0.012, 1); softbox(G, x, 0.055, 0.408, 0.14, 0.045, 0.008, GLASSY, 0.002, 1); } pipe([[-0.32, 0.04, -0.1], [-0.32, 0.09, -0.08], [-0.32, 0.09, 0.1], [-0.32, 0.04, 0.12]], 0.012, GUNMETAL); } });
      if (hi) for (let k = 0; k < 5; k++) onSlope(-0.36 + k * 0.18, 2.98, 0.03, () => { G.box(-0.08, -0.03, -0.26, 0.08, 0.01, 0.26, tint(2, 0x3a3835), { bottom: true }); softbox(G, 0, 0.015, 0.13, 0.14, 0.03, 0.2, RUBBER, 0.008, 1); softbox(G, 0, 0.015, -0.13, 0.14, 0.03, 0.2, RUBBER, 0.008, 1); });
      for (const s of [1, -1]) for (const z of [3.5, -3.68]) pipe([[s * 0.72, 0.8, z], [s * 0.72, 0.8, z + Math.sign(z) * 0.14], [s * 0.72, 0.68, z + Math.sign(z) * 0.15], [s * 0.72, 0.66, z]], 0.03, GUNMETAL);
      // lamps in cages
      for (const s of [1, -1]) { placed(G, along([s * 1.42, 1.2, 3.18], [0, 0, 1]), () => G.lathe([[0.0005, -0.12], [0.07, -0.1], [0.095, 0], [0.095, 0.05], [0.08, 0.05]], hi ? 20 : 7, GUNMETAL)); placed(LT, along([s * 1.42, 1.2, 3.18], [0, 0, 1]), () => LT.lathe([[0.082, 0.04], [0.05, 0.052], [0.0005, 0.056]], 16, LAMP_ON)); if (hi) for (const x of [-0.13, 0.13]) pipe([[s * 1.42 + x, 1.12, 3.06], [s * 1.42 + x, 1.24, 3.3], [s * 1.42 + x, 1.38, 3.16], [s * 1.42 + x, 1.3, 2.9]], 0.011, Q); }
      K.lamp(1.42, 1.2, -3.75, 0.14, 0.08, 0.03, TAIL_ON); two(1.42, 1.2, -3.735, 0.2, 0.13, 0.03, GUNMETAL, 0.012, 1);
      // engine deck: louvres, filler caps, exhaust grille, tow cable, tools, jerrycans
      sb(0, 1.44, -2.72, 3.1, 0.03, 1.6, Q, 0.01, 1); for (const x of [0.78, -0.78]) { sb(x, 1.455, -2.72, 1.34, 0.02, 1.32, GAP, 0.005, 1); for (let k = 0; k < (hi ? 15 : 5); k++) placed(G, new THREE.Matrix4().makeRotationX(0.5).setPosition(x, 1.475, -3.32 + k * (hi ? 0.086 : 0.28)), () => softbox(G, 0, 0, 0, 1.3, 0.014, hi ? 0.06 : 0.2, GUNMETAL, 0.004, 1)); }
      sb(0, 1.14, -3.72, 2.1, 0.32, 0.06, GAP, 0.01, 1); for (let k = 0; k < (hi ? 6 : 3); k++) sb(0, 1.02 + k * (hi ? 0.05 : 0.11), -3.755, 2.06, 0.022, 0.05, GUNMETAL, 0.006, 1); sb(0, 0.72, -3.74, 0.3, 0.2, 0.16, GUNMETAL, 0.03);
      if (hi) {
        for (const x of [1.45, -1.45]) placed(G, along([x, 1.43, -1.55], [0, 1, 0]), () => G.lathe([[0.1, 0], [0.1, 0.03], [0.09, 0.04], [0.0005, 0.042]], 18, Q)); pipe([[1.28, 1.47, 1.55], [1.5, 1.47, 1.2], [1.52, 1.47, 0], [1.5, 1.47, -1.2], [1.3, 1.47, -1.7]], 0.017, STEEL); pipe([[-1.52, 1.46, 1.3], [-1.52, 1.46, 0.1]], 0.016, tint(3, 0x6b4a2a)); sb(-1.52, 1.465, 1.42, 0.2, 0.02, 0.28, GUNMETAL, 0.008, 1);
        for (const z of [-0.45, -0.2]) { sb(-1.5, 1.62, z, 0.34, 0.38, 0.17, Q, 0.03); pipe([[-1.6, 1.8, z], [-1.6, 1.86, z], [-1.4, 1.86, z], [-1.4, 1.8, z]], 0.012, Q); } pipe([[-1.5, 1.62, -0.58], [-1.68, 1.62, -0.56], [-1.68, 1.62, -0.08], [-1.5, 1.62, -0.06]], 0.01, BLACK);
        for (const s of [1, -1]) tube(G, [[s * 1.69, 1.425, 1.95], [s * 1.69, 1.425, -3.56]], 0.012, 5, Q);
      }
      placed(G, new THREE.Matrix4().makeTranslation(0, 0, -0.3), () => G.lathe([[1.24, 1.42], [1.24, 1.5], [1.12, 1.53]], hi ? 40 : 12, Q)); // turret ring
      for (const s of [1, -1]) K.star(1.762, 0.85, -0.96, 0.2, tint(3, 0xb9b8ac)); if (hi) for (const s of [1, -1]) decal(G, (z, t, d) => [1.758 + d, 0.85 + t, z], '07', 0.0, 0, 0.055, 0.055, tint(3, 0xb9b8ac), s);
    },
    turret(B) {
      const { G, hi } = B, K = truckKit(B), { sb, pipe } = K, n = hi ? 2 : 1, ring = (h, y) => [...h.map(([x, z]) => [x, y, z]), ...h.slice().reverse().map(([x, z]) => [-x, y, z])];
      // welded from flat plates: narrow foot, wide belt, sloped cheeks up to the roof
      const R = [ring([[0.4, 1.3], [1.08, 0.55], [1.2, -0.85], [0.98, -1.7]], -0.02), ring([[0.46, 1.6], [1.32, 0.72], [1.43, -0.9], [1.14, -1.86]], 0.2), ring([[0.42, 1.24], [1.06, 0.52], [1.13, -0.88], [0.98, -1.74]], 0.76)];
      for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; G.quad(R[r][i], R[r][j], R[r + 1][j], R[r + 1][i], (i + r) % 2 ? O : O); }
      const q = R[2].map(p => new THREE.Vector2(p[0], p[2])); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(q, [])) { const u = R[2][a], v = R[2][b], w = R[2][c]; if ((v[2] - u[2]) * (w[0] - u[0]) - (v[0] - u[0]) * (w[2] - u[2]) > 0) G.tri(u, v, w, O); else G.tri(u, w, v, O); }
      if (hi) { for (const L of [R[1], R[2]]) for (let i = 0; i < 8; i++) tube(G, [L[i], L[(i + 1) % 8]], 0.013, 6, Q); for (let i = 0; i < 8; i++) tube(G, [R[1][i], R[2][i]], 0.013, 6, Q); }
      // bolt-on blocks over the cheeks and sides
      for (const s of [1, -1]) {
        for (let k = 0; k < 3; k++) placed(G, new THREE.Matrix4().makeRotationY(s * 0.77).setPosition(s * (0.55 + k * 0.29), 0.47, 1.4 - k * 0.3).multiply(new THREE.Matrix4().makeRotationX(-0.5)), () => { softbox(G, 0, 0, 0.02, 0.38, 0.48, 0.12, k % 2 ? O : Q, 0.02, n); if (hi) for (const a of [-0.13, 0.13]) for (const b of [-0.18, 0.18]) dome(G, [a, b, 0.08], [0, 0, 1], 0.014, 0.01, GUNMETAL, 6); });
        for (let k = 0; k < 3; k++) placed(G, new THREE.Matrix4().makeRotationZ(-s * -0.48).setPosition(s * 1.3, 0.48, 0.28 - k * 0.42), () => softbox(G, 0, 0, 0, 0.07, 0.46, 0.38, k % 2 ? Q : O, 0.015, n));
        for (let k = 0; k < 6; k++) placed(G, along([s * (1.3 + (k % 3) * 0.02), 0.3 + (k / 3 | 0) * 0.15, -1.02 - (k % 3) * 0.14], [s * 0.75, 0.42, 0.5]), () => { G.lathe([[0.045, 0], [0.048, 0.02], [0.048, 0.22], [0.036, 0.22], [0.034, 0.05]], hi ? 14 : 6, GUNMETAL); G.lathe([[0.036, 0.2], [0.0005, 0.205]], hi ? 12 : 5, GAP); });
      }
      // commander's cupola with vision blocks and a machine gun, second hatch, sights
      placed(G, new THREE.Matrix4().makeTranslation(-0.52, 0.76, -0.42), () => { G.lathe([[0.42, 0], [0.42, 0.05], [0.37, 0.09], [0.36, 0.2], [0.33, 0.23], [0.0005, 0.25]], hi ? 32 : 10, Q); if (hi) for (let k = 0; k < 9; k++) placed(G, new THREE.Matrix4().makeRotationY(k / 9 * TAU).multiply(new THREE.Matrix4().makeTranslation(0, 0.14, 0.375)), () => { softbox(G, 0, 0, 0, 0.15, 0.1, 0.07, GUNMETAL, 0.012, 1); softbox(G, 0, 0.006, 0.034, 0.12, 0.05, 0.008, GLASSY, 0.002, 1); }); pipe([[-0.12, 0.24, -0.08], [-0.12, 0.31, -0.06], [0.12, 0.31, -0.06], [0.12, 0.24, -0.08]], 0.012, GUNMETAL); pipe([[0, 0.18, 0.34], [0, 0.42, 0.42]], 0.028, GUNMETAL); placed(G, new THREE.Matrix4().makeTranslation(0, 0.4, 0.4).scale(new THREE.Vector3(1.35, 1.35, 1.35)), () => GEAR.lmg.draw(G, gunKit(G, false), false)); });
      placed(G, new THREE.Matrix4().makeTranslation(0.55, 0.76, -0.5), () => { G.lathe([[0.34, 0], [0.34, 0.04], [0.3, 0.07], [0.0005, 0.085]], hi ? 28 : 9, Q); pipe([[-0.1, 0.07, 0.12], [-0.1, 0.13, 0.12], [0.1, 0.13, 0.12], [0.1, 0.07, 0.12]], 0.011, GUNMETAL); });
      sb(-0.6, 0.9, 0.36, 0.36, 0.3, 0.42, Q, 0.04, n); sb(-0.6, 0.92, 0.575, 0.26, 0.17, 0.02, GLASSY, 0.006, 1); placed(G, new THREE.Matrix4().makeTranslation(0.35, 0.76, 0.35), () => { G.lathe([[0.13, 0], [0.13, 0.12], [0.16, 0.14], [0.16, 0.36], [0.12, 0.4], [0.0005, 0.41]], hi ? 22 : 7, Q); softbox(G, 0, 0.25, 0.14, 0.18, 0.15, 0.06, GLASSY, 0.01, 1); });
      // bustle rack with rolled canvas, bags and boxes; aerials
      const rack = y => [[1.02, y, -1.75], [1.02, y, -2.42], [0, y, -2.46]]; for (const y of [0.16, 0.4, 0.62]) pipe(rack(y), 0.016, Q, { mirror: true, sub: 1 }); for (const x of [0.2, 0.6, 1.02]) pipe([[x, 0.62, -2.44], [x, 0.16, -2.44], [x, 0.16, -1.76]], 0.014, Q, { mirror: true, sub: 1 });
      placed(G, along([-0.95, 0.68, -2.12], [1, 0, 0]), () => G.lathe([[0.0005, 0], [0.13, 0.01], [0.145, 0.05], [0.14, 0.5], [0.147, 1.0], [0.13, 1.17], [0.0005, 1.18]], hi ? 18 : 6, CANVAS)); if (hi) for (const x of [-0.7, 0.0]) placed(G, along([x, 0.68, -2.12], [1, 0, 0]), () => G.lathe([[0.149, 0], [0.152, 0.005], [0.152, 0.035], [0.149, 0.04]], 18, BLACK));
      sb(0.62, 0.46, -2.12, 0.5, 0.5, 0.42, tint(3, 0x4a4a33), 0.09, n); sb(-0.55, 0.33, -2.1, 0.6, 0.28, 0.44, Q, 0.02, n); sb(0.06, 0.33, -2.12, 0.34, 0.3, 0.4, CANVAS, 0.1, n);
      for (const x of [0.88, -0.88]) { pipe([[x, 0.76, -1.5], [x, 0.9, -1.5]], 0.03, BLACK); tube(G, [[x, 0.88, -1.5], [x, 1.7, -1.56], [x, 2.5, -1.75]], t => 0.011 - t * 0.007, 5, BLACK); }
    },
    gun(B) {
      const { G, hi } = B, n = hi ? 30 : 10, sb = (...a) => softbox(G, ...a); sb(0, 0, -0.02, 0.86, 0.56, 0.5, O, 0.09, hi ? 3 : 1); sb(0, 0, 0.24, 0.52, 0.44, 0.22, Q, 0.1, hi ? 3 : 1); placed(G, along([0.33, 0.05, 0.22], [0, 0, 1]), () => G.lathe([[0.05, 0], [0.05, 0.05], [0.022, 0.055], [0.02, 0.2], [0.0005, 0.2]], hi ? 14 : 6, GUNMETAL));
      placed(G, along([0, 0, 0], [0, 0, 1]), () => { G.lathe([[0.19, 0.3], [0.185, 0.44], [0.135, 0.5], [0.128, 1.4], [0.12, 1.86], [0.165, 1.92], [0.17, 1.98], [0.17, 2.5], [0.16, 2.56], [0.115, 2.62], [0.106, 3.4], [0.1, 4.18]], n, O); G.lathe([[0.1, 4.16], [0.125, 4.2], [0.13, 4.24], [0.13, 4.56], [0.122, 4.6], [0.066, 4.6], [0.064, 4.3]], n, GUNMETAL); G.lathe([[0.065, 4.32], [0.0005, 4.31]].reverse(), n, GAP); if (hi) for (const y of [0.95, 1.4, 2.95, 3.4, 3.85]) G.lathe([[0.112, y - 0.03], [0.134 - (y > 2 ? 0.012 : 0), y - 0.026], [0.134 - (y > 2 ? 0.012 : 0), y + 0.026], [0.112, y + 0.03]], n, Q); });
      sb(0, 0.13, 4.36, 0.05, 0.04, 0.09, GUNMETAL, 0.01, 1);
    }
  };
}
const _tl = new THREE.Matrix4(), _tr = new THREE.Matrix4();
function tankMesh(type, color) {
  const T = tankMake(color), g3 = (k, fn) => craftGeo('tank' + k + color, fn), H = g3('hull', T.hull), U = g3('turret', T.turret), N = g3('gun', T.gun), M = craftMesh(H, CARMAT, { roofY: 2.6, wr: 0.345 }), g = M.g, part = (to, h, l) => { const o = new THREE.Mesh(h, CARMAT); o.castShadow = o.receiveShadow = true; to.add(o); M.parts.push([o, h, l]); M.extra.push(o); return o; };
  M.parts = []; M.extra = []; M.turret = new THREE.Group(); M.turret.position.set(0, 1.52, -0.3); M.barrel = new THREE.Group(); M.barrel.position.set(0, 0.45, 1.5); M.turret.add(M.barrel); g.add(M.turret); part(M.turret, U.hi, U.lo); part(M.barrel, N.hi, N.lo);
  M.beamG = new THREE.Group(); M.lm.add(M.beamG);
  const many = (geo, n) => { const o = new THREE.InstancedMesh(geo(true), CARMAT, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); M.parts.push([o, geo(true), geo(false)]); M.extra.push(o); return o; }, links = many(linkGeo, TRACK.N * 2), wheels = many(roadWheelGeo, 18); let was = null;
  // run the tracks to a distance; when the hull turns, one side runs ahead of the other
  M.tracks = (d, h) => {
    const key = d + h * 7; if (key === was) return; was = key;
    [1, -1].forEach((s, a) => {
      const run = d - s * h * 1.4; for (let i = 0; i < TRACK.N; i++) { const [z, y, q] = TRACK.at(i / TRACK.N * TRACK.len - run); links.setMatrixAt(a * TRACK.N + i, _tl.makeRotationX(Math.PI - q).setPosition(s * 1.41, y, z)); }
      for (let k = 0; k < 9; k++) { const end = k > 6, z = end ? (k === 7 ? 3.2 : -3.2) : -2.5 + k * 2.5 / 3; wheels.setMatrixAt(a * 9 + k, _tl.makeRotationX(run / 0.345 + k).multiply(_tr.makeScale(1, end ? 0.86 : 1, end ? 0.86 : 1)).setPosition(s * 1.41, end ? 0.7 : 0.4, z)); }
    });
    links.instanceMatrix.needsUpdate = wheels.instanceMatrix.needsUpdate = true;
  };
  M.tracks(0, 0); return M;
}
