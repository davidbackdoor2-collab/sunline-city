// ---------- car bodies: sculpted surfaces with real wheel openings, see-through cabins, lamps and wheels, built from the measurements of everyday car classes ----------
// vertex colours carry a surface kind for CARMAT in the red channel: +2 car paint (times the car's own colour), +4 bare metal, +6 matt (rubber, cloth, plastic)
const tint = (kind, hex) => { const c = new THREE.Color(hex); c.r += kind * 2; return c; };
const PAINT = tint(1, 0xffffff), CHROME = tint(2, 0xd9dde2), STEEL = tint(2, 0x8d9299), GUNMETAL = tint(2, 0x3c4046), BLACK = tint(3, 0x121110), PLASTIC = tint(3, 0x1f1d1b), RUBBER = tint(3, 0x171614), GAP = tint(3, 0x050506), GLOSS = new THREE.Color(0x08090b), CLOTH = tint(3, 0x2b2a2d);
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vadd = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vnorm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, vmix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// smooth sheet through a grid of points P[i][j]. col: a colour, or (i, j) => colour (null leaves a hole).
// N: known outward normals; c: a point behind the sheet, which decides its front (flip: a point before it); mirror: draw the x < 0 half too; loop: j closes on itself
function sheet(G, P, col, { N, c, mirror, loop, flip } = {}) {
  const nu = P.length, nv = P[0].length, last = loop ? nv : nv - 1;
  if (!N) {
    N = P.map(r => r.map(() => [0, 0, 0]));
    for (let i = 0; i + 1 < nu; i++) for (let j = 0; j < last; j++) {
      const k = (j + 1) % nv, n = vcross(vsub(P[i + 1][k], P[i][j]), vsub(P[i][k], P[i + 1][j]));
      for (const v of [N[i][j], N[i + 1][j], N[i][k], N[i + 1][k]]) { v[0] += n[0]; v[1] += n[1]; v[2] += n[2]; }
    }
    let s = 0;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { if (mirror && Math.abs(P[i][j][0]) < 1e-4) N[i][j][0] = 0; if (c) s += vdot(N[i][j], vsub(P[i][j], c)); N[i][j] = vnorm(N[i][j]); }
    if (c ? (s < 0) !== !!flip : flip) N = N.map(r => r.map(n => [-n[0], -n[1], -n[2]]));
  }
  for (const m of mirror ? [1, -1] : [1]) {
    const seen = new Map();
    const at = (i, j, k) => {
      let ids = seen.get(k); if (!ids) seen.set(k, ids = new Int32Array(nu * nv).fill(-1));
      if (ids[i * nv + j] < 0) { ids[i * nv + j] = G.p.length / 3; const p = P[i][j], n = N[i][j]; G.p.push(p[0] * m, p[1], p[2]); G.n.push(n[0] * m, n[1], n[2]); G.c.push(k.r, k.g, k.b); G.uv.push(0, 0); }
      return ids[i * nv + j];
    };
    for (let i = 0; i + 1 < nu; i++) for (let j = 0; j < last; j++) {
      const k = (j + 1) % nv, cc = typeof col === 'function' ? col(i, j) : col; if (!cc) continue;
      const A = P[i][j], B = P[i + 1][j], D = P[i + 1][k], E = P[i][k], x = vcross(vsub(D, A), vsub(E, B)); if (Math.hypot(x[0], x[1], x[2]) < 1e-8) continue;
      const s = vdot(x, N[i][j]) + vdot(x, N[i + 1][k]) + vdot(x, N[i + 1][j]) + vdot(x, N[i][k]), a = at(i, j, cc), b = at(i + 1, j, cc), d = at(i + 1, k, cc), e = at(i, k, cc);
      if (s * m > 0) G.idx.push(a, b, d, a, d, e); else G.idx.push(a, d, b, a, e, d);
    }
  }
}
// round pipe along a smoothed path; r: radius or t => radius
function tube(G, path, r, n, col, { sub = 4, caps = true, mirror } = {}) {
  const pts = [], R = typeof r === 'function' ? r : () => r;
  if (path.length > 2) { const c = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)), false, 'centripetal'); for (const v of c.getPoints((path.length - 1) * sub)) pts.push([v.x, v.y, v.z]); } else pts.push(...path);
  let u = null; const rows = [], m = pts.length - 1;
  pts.forEach((p, i) => {
    const t = vnorm(vsub(pts[Math.min(m, i + 1)], pts[Math.max(0, i - 1)]));
    if (!u) u = vnorm(vcross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); else u = vnorm(vadd(u, t, -vdot(u, t)));
    const w = vcross(t, u), q = R(i / m), ring = k => Array.from({ length: n }, (_, j) => { const a = j / n * TAU; return vadd(vadd(p, u, Math.cos(a) * k), w, Math.sin(a) * k); });
    if (i === 0 && caps) rows.push(ring(0)); rows.push(ring(q)); if (i === m && caps) rows.push(ring(0));
  });
  sheet(G, rows, col, { loop: true, mirror, flip: true });
}
// flat band of width w along points {p, n} lying on a surface
function ribbon(G, pts, w, col, { off = 0.0025, mirror } = {}) {
  const m = pts.length - 1, P = pts.map((q, i) => { const t = vsub(pts[Math.min(m, i + 1)].p, pts[Math.max(0, i - 1)].p), s = vnorm(vcross(t, q.n)), o = vadd(q.p, q.n, off); return [vadd(o, s, -w / 2), vadd(o, s, w / 2)]; });
  sheet(G, P, col, { N: pts.map(q => [q.n, q.n]), mirror });
}
// draw with `fn`, then move what it drew by a matrix
const _mv = new THREE.Vector3(), _mn = new THREE.Matrix3();
function placed(G, m, fn) {
  const i0 = G.p.length; fn(); _mn.getNormalMatrix(m);
  for (let i = i0; i < G.p.length; i += 3) { _mv.set(G.p[i], G.p[i + 1], G.p[i + 2]).applyMatrix4(m); G.p[i] = _mv.x; G.p[i + 1] = _mv.y; G.p[i + 2] = _mv.z; _mv.set(G.n[i], G.n[i + 1], G.n[i + 2]).applyMatrix3(_mn).normalize(); G.n[i] = _mv.x; G.n[i + 1] = _mv.y; G.n[i + 2] = _mv.z; }
}
// a matrix that puts the y axis along n at p
const _yup = new THREE.Vector3(0, 1, 0), along = (p, n) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromUnitVectors(_yup, new THREE.Vector3(...n).normalize()), new THREE.Vector3(1, 1, 1));
// lens or button facing n: a shallow dome of radius r
const dome = (G, p, n, r, h, col, seg = 16) => placed(G, along(p, n), () => G.lathe([[r, 0], [r * 0.92, h * 0.5], [r * 0.6, h * 0.86], [0.0005, h]], seg, col));
const softbox = (G, x, y, z, sx, sy, sz, col, r, n = 2) => G.softbox(x - sx / 2, y - sy / 2, z - sz / 2, x + sx / 2, y + sy / 2, z + sz / 2, col, r, n);
// the same on both sides of the car
const pair = (G, x, y, z, sx, sy, sz, col, r, n) => { softbox(G, x, y, z, sx, sy, sz, col, r, n); softbox(G, -x, y, z, sx, sy, sz, col, r, n); };

// monotone cubic through [t, value] points, constant outside them
function curve(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0]), n = p.length, d = [], m = [];
  for (let i = 0; i + 1 < n; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return t => {
    if (t <= p[0][0]) return p[0][1]; if (t >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (t > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], q = (t - p[i][0]) / h, q2 = q * q, q3 = q2 * q;
    return (2 * q3 - 3 * q2 + 1) * p[i][1] + (q3 - 2 * q2 + q) * h * m[i] + (3 * q2 - 2 * q3) * p[i + 1][1] + (q3 - q2) * h * m[i + 1];
  };
}
// half outline of the car seen from above: [x, z] points from the middle of the nose round one side to the middle of the tail
function outline(pts) {
  const n = pts.length, q = [[-pts[1][0], pts[1][1]], ...pts, [-pts[n - 2][0], pts[n - 2][1]]], h = [], s = [0], T = [];
  for (let i = 0; i <= n; i++) h.push(Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]));
  for (let i = 0; i + 1 < n; i++) s.push(s[i] + h[i + 1]);
  for (let i = 0; i < n; i++) T.push([0, 1].map(k => ((q[i + 2][k] - q[i + 1][k]) / h[i + 1] * h[i] + (q[i + 1][k] - q[i][k]) / h[i] * h[i + 1]) / (h[i] + h[i + 1])));
  const at = v => {
    v = clamp(v, 0, s[n - 1]); let i = 0; while (i < n - 2 && v > s[i + 1]) i++;
    const H = s[i + 1] - s[i], t = (v - s[i]) / H, t2 = t * t, t3 = t2 * t;
    return [0, 1].map(k => (2 * t3 - 3 * t2 + 1) * pts[i][k] + (t3 - 2 * t2 + t) * H * T[i][k] + (3 * t2 - 2 * t3) * pts[i + 1][k] + (t3 - t2) * H * T[i + 1][k]);
  };
  return { at, len: s[n - 1] };
}
const solve = (f, lo, hi) => { for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (f(m)) lo = m; else hi = m; } return (lo + hi) / 2; }; // f is true below the answer
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// measurements in metres: x sideways, y up from the road, z forward from the middle of the car.
// plan: outline from above. bot/top: sill and shoulder height along z. crown: how much higher the middle of the bonnet and boot is than the shoulder.
// side/nose/tail: how far the surface is pulled in at each height (0 = sill, 1 = shoulder). ax: axles.
// cab: glasshouse. b = foot of the glass, t = edge of the roof, each [front middle, front corner, rear corner, rear middle] as [x, z]; cuts split the side: A/B/C pillars, S glass
const BODY = {
  sedan: {
    W: 1.95, ax: [1.5, -1.36], r: 0.055, clad: 0.1, lip: 0.012,
    plan: [[0, 2.35], [0.45, 2.325], [0.76, 2.22], [0.905, 2.0], [0.952, 1.74], [0.968, 1.5], [0.957, 1], [0.952, 0], [0.962, -0.8], [0.972, -1.36], [0.945, -1.76], [0.875, -2.08], [0.72, -2.27], [0.45, -2.33], [0, -2.35]],
    bot: [[2.35, 0.23], [1.9, 0.19], [-1.8, 0.19], [-2.35, 0.27]], top: [[2.35, 0.715], [2.15, 0.785], [1.5, 0.88], [0.9, 0.92], [0, 0.95], [-1.2, 0.985], [-2, 0.99], [-2.35, 0.955]],
    crown: [[2.35, 0], [2.1, 0.035], [1.3, 0.085], [0.7, 0.07], [-1.5, 0.05], [-2.1, 0.035], [-2.35, 0]],
    side: [[0, 0.075], [0.1, 0.03], [0.2, 0.012], [0.33, 0.012], [0.51, 0.006], [0.68, 0], [0.74, 0.012], [0.85, 0.024], [1, 0.05]], nose: [[0, 0.07], [0.1, 0.01], [0.33, 0], [0.6, 0.015], [0.85, 0.05], [1, 0.09]], tail: [[0, 0.12], [0.2, 0.03], [0.42, 0], [0.74, 0.02], [0.9, 0], [1, 0.03]],
    cab: { b: [[0, 1.04], [0.8, 0.72], [0.77, -1.66], [0, -1.82]], t: [[0, 0.16], [0.6, 0.03], [0.585, -0.95], [0, -1.06]], y: 1.405, crown: 0.05, r: 0.045, cuts: [[0, 0.016, 'A'], [0.016, 0.455, 'S'], [0.455, 0.495, 'B'], [0.495, 0.83, 'S'], [0.83, 1, 'C']] },
    doors: [0.86, -0.3, -1.02], hood: [0.78, 2.12, 1.08], boot: [0.72, -1.9], seats: 2, rim: 'twin',
    grille: [{ w: 0.36, wt: 0.42, y0: 0.5, y1: 0.655, bars: 6, bar: CHROME, frame: CHROME }, { w: 0.5, wt: 0.58, y0: 0.275, y1: 0.4, bars: 3, bar: GUNMETAL }],
    lamp: { x: 0.47, z: 1.8, y: [[0, 0.605, 0.68], [0.5, 0.62, 0.72], [1, 0.715, 0.77]] }, rear: { x: 0.36, z: -1.9, y: [[0, 0.77, 0.84], [0.5, 0.75, 0.86], [1, 0.79, 0.88]] },
    plate: [0.44, 0.6], ex: [[0.56, 0.335]]
  },
  hatch: {
    W: 1.8, ax: [1.24, -1.24], r: 0.055, clad: 0.1, lip: 0.012,
    plan: [[0, 1.95], [0.4, 1.915], [0.65, 1.8], [0.8, 1.6], [0.868, 1.38], [0.888, 1.14], [0.872, 0.6], [0.87, -0.4], [0.884, -0.95], [0.896, -1.24], [0.872, -1.6], [0.79, -1.84], [0.6, -1.925], [0.35, -1.945], [0, -1.95]],
    bot: [[1.95, 0.23], [1.6, 0.19], [-1.5, 0.19], [-1.95, 0.27]], top: [[1.95, 0.72], [1.78, 0.79], [1.24, 0.9], [0.8, 0.945], [0, 0.965], [-1, 0.995], [-1.6, 1.01], [-1.95, 0.99]],
    crown: [[1.95, 0], [1.75, 0.04], [1.2, 0.1], [0.9, 0.09], [-1.5, 0.03], [-1.95, 0]],
    side: [[0, 0.07], [0.1, 0.028], [0.2, 0.01], [0.42, 0.008], [0.6, 0], [0.68, 0.002], [0.74, 0.016], [1, 0.05]], nose: [[0, 0.07], [0.1, 0.01], [0.33, 0], [0.68, 0.02], [1, 0.1]], tail: [[0, 0.1], [0.2, 0.02], [0.42, 0], [0.6, 0.035], [1, 0.05]],
    cab: { b: [[0, 1.14], [0.735, 0.82], [0.725, -1.62], [0, -1.82]], t: [[0, 0.28], [0.565, 0.14], [0.55, -1.4], [0, -1.58]], y: 1.425, crown: 0.045, r: 0.045, cuts: [[0, 0.016, 'A'], [0.016, 0.42, 'S'], [0.42, 0.455, 'B'], [0.455, 0.76, 'S'], [0.76, 1, 'C']] },
    doors: [0.86, -0.2, -0.84], hood: [0.7, 1.72, 1.16], seats: 2, rim: 'multi',
    grille: [{ w: 0.42, wt: 0.44, y0: 0.58, y1: 0.655, bars: 2, bar: GLOSS, frame: null }, { w: 0.5, wt: 0.42, y0: 0.27, y1: 0.42, bars: 4, bar: GUNMETAL }],
    lamp: { x: 0.44, z: 1.36, y: [[0, 0.58, 0.68], [0.5, 0.6, 0.745], [1, 0.72, 0.8]] }, rear: { x: 0.44, z: -1.52, y: [[0, 0.74, 0.88], [0.5, 0.72, 0.9], [1, 0.78, 0.9]] },
    plate: [0.44, 0.6], ex: [[0.5, 0.335]], spoiler: 0.13
  },
  sports: {
    W: 2, ax: [1.42, -1.24], r: 0.06, clad: 0.16, lip: 0.016, R: 0.395,
    plan: [[0, 2.25], [0.35, 2.22], [0.66, 2.11], [0.87, 1.9], [0.962, 1.64], [0.985, 1.42], [0.955, 0.95], [0.93, 0.35], [0.945, -0.3], [0.985, -0.85], [1, -1.24], [0.98, -1.65], [0.91, -1.98], [0.72, -2.17], [0.4, -2.235], [0, -2.25]],
    bot: [[2.25, 0.15], [1.9, 0.115], [-1.5, 0.12], [-1.95, 0.18], [-2.25, 0.3]], top: [[2.25, 0.46], [2.08, 0.54], [1.8, 0.73], [1.42, 0.85], [1, 0.83], [0.5, 0.82], [0, 0.835], [-0.5, 0.87], [-1.2, 0.92], [-1.7, 0.895], [-2.05, 0.85], [-2.25, 0.82]],
    crown: [[2.25, 0], [2.05, 0.01], [1.7, -0.03], [1.4, -0.06], [1.1, 0.0], [0.8, 0.045], [0.2, 0.05], [-1, 0.04], [-1.9, 0.01], [-2.25, 0]],
    side: [[0, 0.055], [0.1, 0.012], [0.16, 0], [0.3, 0.03], [0.5, 0.045], [0.6, 0.034], [0.68, 0.008], [0.74, 0], [0.85, 0.018], [1, 0.05]], nose: [[0, 0.02], [0.1, 0], [0.24, 0.045], [0.6, 0.09], [1, 0.16]], tail: [[0, 0.2], [0.24, 0.12], [0.42, 0.05], [0.68, 0], [0.85, 0.02], [1, 0]],
    cab: { b: [[0, 1.22], [0.76, 0.7], [0.66, -1.42], [0, -1.62]], t: [[0, 0.2], [0.51, 0.02], [0.49, -0.46], [0, -0.55]], y: 1.12, crown: 0.045, r: 0.05, cuts: [[0, 0.016, 'A'], [0.016, 0.46, 'S'], [0.46, 0.5, 'B'], [0.5, 0.62, 'S'], [0.62, 1, 'C']] },
    doors: [0.86, -0.5], hood: [0.66, 2.02, 1.26], seats: 1, rim: 'split', cal: 0xc8141c,
    grille: [{ w: 0.3, wt: 0.24, y0: 0.2, y1: 0.33, bars: 3, bar: GUNMETAL }, { x: 0.38, xt: 0.46, w: 0.84, wt: 0.8, y0: 0.2, y1: 0.4, bars: 3, bar: GUNMETAL }, { back: true, w: 0.78, wt: 0.84, y0: 0.47, y1: 0.68, bars: 5, bar: GUNMETAL }],
    lamp: { x: 0.52, z: 1.66, y: [[0, 0.44, 0.475], [0.45, 0.485, 0.55], [1, 0.62, 0.72]] }, rear: { x: 0.36, z: -1.96, y: [[0, 0.715, 0.75], [0.6, 0.71, 0.765], [1, 0.725, 0.785]] },
    plate: [null, 0.4], ex: [[0.14, 0.57], [0.27, 0.57]], split: 0.05
  },
  muscle: {
    W: 2, ax: [1.5, -1.42], r: 0.05, clad: 0.1, lip: 0.016, R: 0.41,
    plan: [[0, 2.4], [0.5, 2.39], [0.8, 2.34], [0.925, 2.2], [0.965, 1.92], [0.977, 1.5], [0.955, 1], [0.93, 0.3], [0.94, -0.4], [0.985, -1], [1, -1.42], [0.985, -1.88], [0.93, -2.23], [0.8, -2.36], [0.5, -2.395], [0, -2.4]],
    bot: [[2.4, 0.26], [2.05, 0.19], [-1.8, 0.2], [-2.4, 0.3]], top: [[2.4, 0.81], [2.25, 0.87], [1.5, 0.925], [0.6, 0.93], [0, 0.91], [-0.5, 0.935], [-1.15, 1.005], [-2, 1.01], [-2.4, 0.99]],
    crown: [[2.4, 0], [2.2, 0.025], [1.3, 0.065], [0.6, 0.06], [-1.7, 0.035], [-2.15, 0.025], [-2.4, 0]],
    side: [[0, 0.06], [0.1, 0.016], [0.24, 0], [0.42, 0.012], [0.6, 0.012], [0.68, 0], [0.74, 0.02], [0.85, 0.034], [1, 0.055]], nose: [[0, 0.1], [0.1, 0.02], [0.33, 0], [0.51, 0.03], [0.85, 0.03], [1, 0]], tail: [[0, 0.12], [0.2, 0.03], [0.42, 0], [0.6, 0.03], [0.9, 0.02], [1, 0]],
    cab: { b: [[0, 0.8], [0.79, 0.5], [0.76, -1.56], [0, -1.74]], t: [[0, 0.08], [0.6, -0.05], [0.575, -0.94], [0, -1.08]], y: 1.295, crown: 0.05, r: 0.045, cuts: [[0, 0.016, 'A'], [0.016, 0.52, 'S'], [0.52, 0.555, 'B'], [0.555, 0.75, 'S'], [0.75, 1, 'C']] },
    doors: [0.62, -0.62], hood: [0.8, 2.25, 0.84], boot: [0.74, -1.84], seats: 2, rim: 'five', cal: 0xd8a018,
    grille: [{ w: 0.86, wt: 0.86, y0: 0.56, y1: 0.745, bars: 5, bar: GUNMETAL, frame: CHROME }, { w: 0.62, wt: 0.68, y0: 0.29, y1: 0.4, bars: 2, bar: GUNMETAL }, { back: true, w: 0.84, wt: 0.84, y0: 0.71, y1: 0.87, bars: 0, frame: CHROME }],
    round: [[0.72, 0.652, 0.078], [0.52, 0.652, 0.066]], rearBars: true, rear: { x: 0.14, z: -2.27, y: [[0, 0.73, 0.85], [1, 0.735, 0.86]] }, plate: [0.46, 0.55], ex: [[0.55, 0.36], [0.68, 0.36]], split: 0.045, spoiler: 0
  },
  suv: {
    W: 2.05, ax: [1.5, -1.42], wr: 0.4, r: 0.055, clad: 0.24, lip: 0.016,
    plan: [[0, 2.45], [0.5, 2.425], [0.8, 2.33], [0.93, 2.13], [0.985, 1.84], [1, 1.5], [0.985, 1], [0.98, 0], [0.985, -0.9], [1, -1.42], [0.985, -1.9], [0.93, -2.25], [0.8, -2.4], [0.5, -2.445], [0, -2.45]],
    bot: [[2.45, 0.35], [2.1, 0.27], [-1.8, 0.28], [-2.45, 0.38]], top: [[2.45, 0.98], [2.28, 1.06], [1.5, 1.14], [0.9, 1.16], [0, 1.17], [-1.5, 1.19], [-2.2, 1.2], [-2.45, 1.17]],
    crown: [[2.45, 0], [2.2, 0.035], [1.4, 0.07], [1, 0.06], [-2.2, 0.01], [-2.45, 0]],
    side: [[0, 0.05], [0.1, 0.005], [0.24, 0], [0.33, 0.012], [0.6, 0.006], [0.68, 0], [0.74, 0.014], [1, 0.045]], nose: [[0, 0.08], [0.1, 0.01], [0.24, 0], [0.6, 0.012], [0.85, 0.03], [1, 0.08]], tail: [[0, 0.1], [0.2, 0], [0.42, 0.01], [0.6, 0.04], [1, 0.05]],
    cab: { b: [[0, 1.26], [0.87, 0.96], [0.86, -2.14], [0, -2.32]], t: [[0, 0.56], [0.7, 0.4], [0.69, -1.98], [0, -2.12]], y: 1.785, crown: 0.05, r: 0.05, cuts: [[0, 0.02, 'A'], [0.02, 0.325, 'S'], [0.325, 0.36, 'B'], [0.36, 0.63, 'S'], [0.63, 0.665, 'B'], [0.665, 0.92, 'S'], [0.92, 1, 'C']] },
    doors: [0.92, -0.14, -1.02], hood: [0.8, 2.22, 1.28], seats: 2, rim: 'six',
    grille: [{ w: 0.44, wt: 0.5, y0: 0.7, y1: 0.94, bars: 5, bar: CHROME, frame: CHROME }, { w: 0.6, wt: 0.66, y0: 0.43, y1: 0.55, bars: 2, bar: GUNMETAL }],
    lamp: { x: 0.56, z: 1.98, y: [[0, 0.82, 0.945], [0.5, 0.83, 0.97], [1, 0.9, 1.0]] }, rear: { x: 0.62, z: -2.0, y: [[0, 0.86, 1.0], [0.5, 0.78, 1.08], [1, 0.84, 1.09]] },
    plate: [0.62, 0.74], ex: [[0.62, 0.455]], rails: true, spoiler: 0.12
  },
  pickup: {
    W: 2.05, ax: [1.6, -1.5], wr: 0.39, r: 0.045, clad: 0.16, lip: 0.02,
    plan: [[0, 2.5], [0.55, 2.485], [0.86, 2.41], [0.965, 2.2], [0.995, 1.9], [1, 1.6], [0.985, 1], [0.985, -1], [1, -1.5], [0.99, -2.15], [0.965, -2.4], [0.86, -2.485], [0.5, -2.5], [0, -2.5]],
    bot: [[2.5, 0.38], [2.2, 0.31], [-2, 0.33], [-2.5, 0.44]], top: [[2.5, 1.03], [2.32, 1.09], [1.6, 1.13], [0.9, 1.13], [-0.7, 1.14], [-2.5, 1.15]],
    crown: [[2.5, 0], [2.25, 0.04], [1.5, 0.07], [1, 0.05], [-0.5, 0.01], [-2.5, 0]],
    side: [[0, 0.05], [0.1, 0.01], [0.2, 0], [0.42, 0.01], [0.6, 0.01], [0.68, 0], [0.74, 0.014], [1, 0.035]], nose: [[0, 0.03], [0.1, 0], [0.33, 0], [0.42, 0.05], [0.9, 0.05], [1, 0.08]], tail: [[0, 0.02], [0.1, 0], [0.24, 0.04], [1, 0.05]],
    cab: { b: [[0, 1.2], [0.86, 0.92], [0.86, -0.56], [0, -0.63]], t: [[0, 0.6], [0.69, 0.46], [0.685, -0.4], [0, -0.47]], y: 1.715, crown: 0.045, r: 0.05, cuts: [[0, 0.022, 'A'], [0.022, 0.62, 'S'], [0.62, 0.68, 'B'], [0.68, 0.9, 'S'], [0.9, 1, 'C']] },
    doors: [0.88, -0.16, -0.62], hood: [0.82, 2.26, 1.24], seats: 1, rim: 'six',
    grille: [{ w: 0.52, wt: 0.56, y0: 0.72, y1: 0.98, bars: 4, bar: CHROME, frame: CHROME }, { w: 0.62, wt: 0.62, y0: 0.44, y1: 0.54, bars: 1, bar: GUNMETAL }],
    lamp: { x: 0.62, z: 2.1, y: [[0, 0.78, 0.98], [0.5, 0.78, 1.0], [1, 0.82, 1.02]] }, rear: { x: 0.8, z: -2.36, y: [[0, 0.74, 1.05], [1, 0.74, 1.05]] },
    plate: [0.62, 0.6], ex: [[0.66, 0.42]], bumpers: true, bed: { x: 0.82, z: [-0.74, -2.4], y: 0.7 }
  },
  van: {
    W: 2.15, ax: [1.74, -1.62], wr: 0.37, r: 0.02, clad: 0.16, lip: 0.014,
    plan: [[0, 2.7], [0.5, 2.66], [0.82, 2.52], [0.97, 2.24], [1.02, 1.9], [1.032, 1.5], [1.032, 0], [1.032, -2.2], [1.01, -2.56], [0.9, -2.68], [0.5, -2.7], [0, -2.7]],
    bot: [[2.7, 0.32], [2.3, 0.26], [-2.2, 0.28], [-2.7, 0.36]], top: [[2.7, 0.94], [2.45, 1.06], [2.1, 1.17], [1.6, 1.25], [0, 1.27], [-2.7, 1.27]],
    crown: [[2.7, 0], [2.4, 0.07], [2.05, 0.07], [1.5, 0], [-2.7, 0]],
    side: [[0, 0.04], [0.1, 0.004], [0.2, 0], [0.6, 0.004], [0.68, 0.012], [0.74, 0.012], [1, 0.02]], nose: [[0, 0.05], [0.1, 0], [0.33, 0.01], [0.6, 0.04], [1, 0.13]], tail: [[0, 0.02], [0.1, 0], [0.24, 0.02], [1, 0.03]],
    cab: { b: [[0, 2.16], [0.92, 1.78], [0.982, -2.56], [0, -2.63]], t: [[0, 1.42], [0.82, 1.22], [0.87, -2.48], [0, -2.55]], y: 2.3, crown: 0.06, r: 0.07, cuts: [[0, 0.015, 'A'], [0.015, 0.235, 'S'], [0.235, 1, 'C']] },
    doors: [1.72, 0.72], slide: [0.62, -0.62], hood: [0.72, 2.46, 2.2], seats: 1, rim: 'steel', backDoors: true,
    grille: [{ w: 0.5, wt: 0.56, y0: 0.62, y1: 0.78, bars: 3, bar: GUNMETAL, frame: null }, { w: 0.6, wt: 0.6, y0: 0.38, y1: 0.5, bars: 2, bar: GUNMETAL }],
    lamp: { x: 0.6, z: 2.12, y: [[0, 0.64, 0.8], [0.5, 0.68, 0.9], [1, 0.84, 1.02]] }, rear: { x: 0.9, z: -2.4, y: [[0, 0.7, 1.16], [1, 0.7, 1.16]] },
    plate: [0.44, 0.58], ex: [[0.6, 0.34]]
  }
};
Object.assign(BODY, { taxi: BODY.sedan, police: { ...BODY.sedan, rim: 'steel', cuts: [0.84, -1.0], livery: (z, v) => z < 0.84 && z > -1.0 && v > 0.16 && WHITE }, fed: { ...BODY.suv, rim: 'steel', rails: false } });
const WHITE = new THREE.Color(0xf4f4f4), RED_LENS = new THREE.Color(0x6a070c), LAMP_ON = new THREE.Color(0xfff3c4), TAIL_ON = new THREE.Color(0xd4202a), SMOKED = new THREE.Color(0x0c1014);
const ROWS = [0, 0.05, 0.1, 0.16, 0.24, 0.33, 0.42, 0.51, 0.6, 0.68, 0.71, 0.74, 0.79, 0.85, 0.92, 1];

// hi: the car up close, with glass, cabin and small parts. Otherwise the same shapes on a coarse grid
function carBody(S, hi, fit) {
  const G = new Geo(), LT = new Geo(), GL = hi ? new Geo() : G, hw = S.W / 2, wr = S.wr || 0.36, R = S.R || wr + 0.045, r = S.r, [wf, wb] = S.ax;
  const plan = outline(S.plan), f = S.plan[0][1], b = S.plan[S.plan.length - 1][1], bot = curve(S.bot), top = curve(S.top), crown = curve(S.crown), side = curve(S.side), nose = curve(S.nose), tail = curve(S.tail);
  const edge = z => top(z) - r, sz = z => solve(s => plan.at(s)[1] > z, 0, plan.len), smid = sz(0);
  const skin = (s, y) => {
    const [x0, z0] = plan.at(s), lo = bot(z0), v = clamp((y - lo) / (edge(z0) - lo), 0, 1);
    let x = x0 * (1 - side(v) / hw); for (const wz of S.ax) { const q = Math.hypot(z0 - wz, y - wr) - R; x += x0 / hw * S.lip * Math.exp(-q * q / 0.0025); } // the rolled lip round each wheel opening
    return [x, y, z0 - nose(v) * smooth(wf + R, f, z0) + tail(v) * smooth(R - wb, -b, -z0)];
  };
  const out2 = s => { const a = plan.at(s - 0.01), c = plan.at(s + 0.01), l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return s < 0.001 ? [0, 1] : s > plan.len - 0.001 ? [0, -1] : [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; };
  const band = (s, y) => { // point and normal on the flank or a bumper
    const o = out2(s), n = vnorm(vcross(vsub(skin(s, y + 0.012), skin(s, y - 0.012)), vsub(skin(Math.min(plan.len, s + 0.012), y), skin(Math.max(0, s - 0.012), y)))), k = n[0] * o[0] + n[2] * o[1] < 0 ? -1 : 1;
    if (s < 0.001 || s > plan.len - 0.001) n[0] = 0;
    return { p: skin(s, y), n: [n[0] * k, n[1] * k, n[2] * k] };
  };
  const onSide = (z, y) => band(sz(z), y), sxf = x => solve(s => plan.at(s)[0] < x, 0, smid), sxr = x => solve(s => plan.at(s)[0] > x, smid, plan.len);

  // ---- glasshouse outline: columns from the middle of the windscreen round to the middle of the rear window
  const K = S.cab, col = [], swing = (q, k, e) => [q[1 + k][0] * e, q[k ? 3 : 0][1] + (q[1 + k][1] - q[k ? 3 : 0][1]) * e * e];
  const addCol = (tag, fn, o) => col.push({ tag, b: fn(K.b), t: fn(K.t), o });
  for (const e of steps(0, 0.955, hi ? 8 : 2)) addCol(e > 0.95 ? 'A' : 'W', q => swing(q, 0, e), [0, 1]);
  for (const [g0, g1, tag] of K.cuts) { const n = Math.max(1, Math.round((g1 - g0) * (hi ? 14 : 3))); for (let i = 0; i < n; i++) { const g = g0 + (g1 - g0) * i / n; addCol(tag, q => [lerp(q[1][0], q[2][0], g) + 0.07 * g * (1 - g), lerp(q[1][1], q[2][1], g)], [1, 0]); } }
  addCol('C', q => swing(q, 1, 1), [1, 0]); for (const e of steps(0.93, 0, hi ? 8 : 2)) addCol('Q', q => swing(q, 1, e), [0, -1]);
  const foot = z => { for (let i = 0; i + 1 < col.length; i++) { const p = col[i].b, q = col[i + 1].b; if (z <= p[1] && z >= q[1]) return Math.max(0, lerp(p[0], q[0], (p[1] - z) / (p[1] - q[1] || 1)) - 0.03); } return 0; };

  // ---- lower body: one sheet per side, from the sill up the flank, over the shoulder and in to the middle (or to the foot of the glass)
  const st = [], arch = wz => steps(0, Math.PI, hi ? 22 : 7).forEach(a => st.push({ s: sz(wz + R * Math.cos(a)), y: wr + R * Math.sin(a) })), inArch = z => { for (const wz of S.ax) if (Math.abs(z - wz) < R) return wr + Math.sqrt(R * R - (z - wz) * (z - wz)); };
  steps(0, sz(wf + R), hi ? 16 : 8).forEach(s => st.push({ s })); arch(wf); steps(sz(wf - R), sz(wb + R), hi ? 18 : 4).forEach(s => st.push({ s })); arch(wb); steps(sz(wb - R), plan.len, hi ? 16 : 8).forEach(s => st.push({ s }));
  const extra = (z, h) => { const s = sz(z); if (h != null || !st.some(q => Math.abs(q.s - s) < 0.008)) st.push({ s, y: inArch(z), h }); };
  for (const c of col) if (c.o[0] === 0 && (hi || c.b[0] < 0.3)) extra(c.b[1]); (S.cuts || []).forEach(z => extra(z));
  if (S.bed) { const [z0, z1] = S.bed.z; extra(z0 + 0.001, 0); extra(z0, S.bed.x); extra(z1, S.bed.x); extra(z1 - 0.001, 0); }
  st.sort((a, c) => a.s - c.s);
  const vs = hi ? ROWS : [0, S.clad, 0.33, 0.51, 0.68, 0.85, 1], nf = hi ? 4 : 1, nl = hi ? 9 : 3, P = [], N = [], rim = [];
  for (const q of st) {
    const z0 = plan.at(q.s)[1], lo = bot(z0), e = edge(z0), row = [], nr = [];
    for (const v of vs) { const g = band(q.s, Math.max(lo + v * (e - lo), q.y || 0)); row.push(g.p); nr.push(g.n); }
    const T = row[row.length - 1], o = out2(q.s); let E = T;
    for (let k = 1; k <= nf; k++) { const a = k / nf * Math.PI / 2, d = r * (1 - Math.cos(a)); E = [Math.max(0, T[0] - o[0] * d), T[1] + r * Math.sin(a), T[2] - o[1] * d]; row.push(E); }
    const cz = crown(E[2]), inBed = S.bed && E[2] <= S.bed.z[0] + 0.0005 && E[2] >= S.bed.z[1] - 0.0005, xi = q.h != null ? q.h : inBed ? S.bed.x : foot(E[2]);
    q.e = E; q.z = z0; rim.push(E);
    for (let k = 1; k <= nl; k++) { const x = lerp(E[0], Math.min(xi, E[0]), k / nl); row.push([x, E[1] + cz * (1 - Math.pow(x / (E[0] || 1), 2.2)), E[2]]); }
    P.push(row); N.push(nr);
  }
  const deckAt = (x, z) => { x = Math.abs(x); let i = 0; while (i < rim.length - 2 && rim[i + 1][2] > z) i++; const a = rim[i], c = rim[i + 1], t = clamp((a[2] - z) / (a[2] - c[2] || 1), 0, 1), xe = lerp(a[0], c[0], t) || 1; return lerp(a[1], c[1], t) + crown(z) * (1 - Math.pow(Math.min(1, x / xe), 2.2)); };
  const onDeck = (x, z) => { const e = 0.02, n = vnorm([-(deckAt(x + e, z) - deckAt(x - e, z)) / (2 * e), 1, -(deckAt(x, z + e) - deckAt(x, z - e)) / (2 * e)]); return { p: [x, deckAt(x, z), z], n }; };
  { // normals of the whole sheet, then the exact ones for the flank (the wheel openings would bend them)
    const nv = P[0].length, A = P.map(p => p.map(() => [0, 0, 0]));
    for (let i = 0; i + 1 < P.length; i++) for (let j = vs.length - 1; j + 1 < nv; j++) { const n = vcross(vsub(P[i + 1][j + 1], P[i][j]), vsub(P[i][j + 1], P[i + 1][j])), k = n[1] < 0 ? -1 : 1; for (const v of [A[i][j], A[i + 1][j], A[i][j + 1], A[i + 1][j + 1]]) { v[0] += n[0] * k; v[1] += n[1] * k; v[2] += n[2] * k; } }
    A.forEach((p, i) => { for (let j = 0; j < nv; j++) { if (P[i][j][0] < 1e-4) p[j][0] = 0; p[j] = j < vs.length ? N[i][j] : vnorm(p[j]); } });
    const clad = S.cladCol || PLASTIC;
    sheet(G, P, (i, j) => { if (j >= vs.length - 1) return PAINT; const v = (vs[j] + vs[j + 1]) / 2; return v < S.clad ? clad : (S.livery && S.livery((st[i].z + st[i + 1].z) / 2, v)) || PAINT; }, { N: A, mirror: true });
  }
  // wheel wells: a turned-in lip, a black liner and an inner wall
  for (const wz of S.ax) {
    const path = [[wz + R, bot(wz)], ...steps(0, Math.PI, hi ? 22 : 7).map(a => [wz + R * Math.cos(a), wr + R * Math.sin(a)]), [wz - R, bot(wz)]], xi = hw - 0.42;
    const W = path.map(([z, y]) => { const x = skin(sz(z), y)[0]; return [[x, y, z], [x - 0.018, y, z], [xi, y, z], [xi, wr, wz]]; });
    sheet(G, W, (i, j) => j === 0 && S.clad < 0.2 ? PAINT : BLACK, { mirror: true, N: W.map(q => q.map((p, j) => j === 3 ? [1, 0, 0] : vnorm([0, wr - p[1], wz - p[2]]))) });
  }
  // floor
  const y0 = bot(0); for (const [x, za, zb] of [[hw - 0.44, f - 0.2, b + 0.2], [hw - 0.1, wf - R, wb + R]]) softbox(G, 0, y0 + 0.06, (za + zb) / 2, x * 2, 0.1, za - zb, BLACK, 0.03, 1);

  // ---- glasshouse: pillars and roof in the body, panes in their own see-through mesh
  const lowV = 0.07, upV = K.up || 0.93, rv = hi ? [0, lowV, 0.24, 0.42, 0.6, 0.78, upV, 1] : [0, lowV, upV, 1], rf = hi ? 4 : 1, rl = hi ? 6 : 2, bulge = K.bulge || 0.03, H = [];
  const roofAt = z => K.y - 0.05 * Math.pow(Math.abs((z - lerp(K.t[1][1], K.t[2][1], 0.35)) / (K.t[0][1] - K.t[3][1])), 2); // the roof arcs gently front to back
  col.forEach((c, i) => {
    const row = [], yb = deckAt(c.b[0], c.b[1]) - 0.015, yt = roofAt(c.t[1]);
    for (const v of rv) { const q = bulge * 4 * v * (1 - v); row.push([lerp(c.b[0], c.t[0], v) + c.o[0] * q, lerp(yb, yt, v), lerp(c.b[1], c.t[1], v) + c.o[1] * q]); }
    const p = col[Math.max(0, i - 1)].t, q = col[Math.min(col.length - 1, i + 1)].t, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, o = i === 0 ? [0, 1] : i === col.length - 1 ? [0, -1] : [-(q[1] - p[1]) / l, (q[0] - p[0]) / l], T = row[row.length - 1]; let E = T;
    for (let k = 1; k <= rf; k++) { const a = k / rf * Math.PI / 2, d = K.r * (1 - Math.cos(a)); E = [Math.max(0, T[0] - o[0] * d), T[1] + K.r * 0.7 * Math.sin(a), T[2] - o[1] * d]; row.push(E); }
    for (let k = 1; k <= rl; k++) { const x = E[0] * (1 - k / rl); row.push([x, E[1] + K.crown * (1 - Math.pow(x / (E[0] || 1), 2)) * Math.min(1, smooth(-0.02, 0.4, K.t[0][1] - E[2]), smooth(-0.02, 0.4, E[2] - K.t[3][1])), E[2]]); }
    H.push(row);
  });
  const glassRow = j => rv[j] >= lowV && rv[j + 1] <= upV && j + 1 < rv.length, pane = (i, j) => glassRow(j) && 'WSQ'.includes(col[i].tag) && !(S.backDoors && col[i].tag === 'Q' && rv[j] < 0.4 && hi), cc = [0, K.y - 0.35, (K.t[0][1] + K.t[3][1]) / 2];
  const frame = (i, j) => j >= rv.length - 1 ? (S.roofCol || PAINT) : col[i].tag === 'B' ? GLOSS : col[i].tag === 'S' && j === 0 ? (S.trim || GLOSS) : col[i].tag === 'W' || (col[i].tag === 'Q' && !S.backDoors) ? GLOSS : PAINT;
  sheet(G, H, (i, j) => pane(i, j) ? (hi ? null : SMOKED) : frame(i, j), { mirror: true, c: cc });
  if (hi) {
    sheet(GL, H.map(q => q.slice(0, rv.length)), (i, j) => pane(i, j) ? WHITE : null, { mirror: true, c: cc });
    const inner = H.map(q => q.map(p => vadd(cc, vsub(p, cc), 0.985))); // lining, seen through the glass
    sheet(G, inner, (i, j) => pane(i, j) ? null : CLOTH, { mirror: true, c: cc, flip: true });
  }
  return { G, GL, LT, H, col, band, onSide, onDeck, deckAt, roofAt, sz, sxf, sxr, plan, skin, bot, top, edge, foot, hw, wr, R, f, b, S, hi, rv };
}

// lamps, grilles, shut lines, handles, mirrors, lips and trim
function carTrim(B, t) {
  const { G, LT, S, hi, band, onSide, onDeck, deckAt, sz, sxf, sxr, plan, bot, edge, hw, wr, R, f, b, col } = B, K = S.cab, [wf, wb] = S.ax;
  // a patch lying on the flank or a bumper: s and height as functions of (u, v) in 0..1
  const patch = (g, sf, yf, nu, nv, c, off) => { const P = [], N = []; for (let i = 0; i <= nu; i++) { const p = [], n = []; for (let j = 0; j <= nv; j++) { const q = band(sf(i / nu, j / nv), yf(i / nu, j / nv)); p.push(vadd(q.p, q.n, hi ? off : off + 0.014)); n.push(q.n); } P.push(p); N.push(n); } sheet(g, P, c, { N, mirror: true }); };
  const line = (pts, w, c, off, at) => { const q = []; for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < 6; k++) q.push(at(...vmix(pts[i], pts[i + 1], k / 6))); q.push(at(...pts[pts.length - 1])); ribbon(G, q, w, c, { off, mirror: true }); };
  // grilles and intakes
  for (const g of S.grille) {
    const sx = g.back ? sxr : sxf, x0 = v => lerp(g.x || 0, g.xt || 0, v), x1 = v => lerp(g.w, g.wt, v), sf = (u, v) => sx(lerp(x0(v), x1(v), u)), nu = hi ? 12 : 4;
    patch(G, sf, (u, v) => lerp(g.y0, g.y1, v), nu, hi ? 4 : 2, g.back ? GLOSS : BLACK, 0.003);
    if (!hi) continue;
    for (let k = 1; k <= (g.bars || 0); k++) { const v = k / (g.bars + 1), y = lerp(g.y0, g.y1, v); ribbon(G, steps(0.01, 0.99, 14).map(u => band(sf(u, v), y)), 0.011, g.bar, { off: 0.011, mirror: true }); }
    if (g.frame) for (const [fn] of [[u => band(sf(u, 1), g.y1)], [u => band(sf(1, 1 - u), lerp(g.y1, g.y0, u))], [u => band(sf(1 - u, 0), g.y0)]]) ribbon(G, steps(0, 1, 14).map(fn), 0.016, g.frame, { off: 0.009, mirror: true });
  }
  // lamps: smoked lens, bright signature strip and two projectors in front; deep red lens with a light bar behind
  const lampAt = (L, sx) => { const s0 = sx(L.x), s1 = sz(L.z), lo = curve(L.y.map(q => [q[0], q[1]])), up = curve(L.y.map(q => [q[0], q[2]])); return { s: u => lerp(s0, s1, u), y: (u, v) => lerp(lo(u), up(u), v) }; };
  const sub = (g, L, u0, u1, v0, v1, c, off, nu = hi ? 12 : 3) => patch(g, u => L.s(lerp(u0, u1, u)), (u, v) => L.y(lerp(u0, u1, u), lerp(v0, v1, v)), nu, hi ? 3 : 1, c, off);
  const front = [], T = lampAt(S.rear, sxr);
  if (S.lamp) {
    const L = lampAt(S.lamp, sxf); sub(G, L, 0, 1, 0, 1, SMOKED, 0.003);
    sub(LT, L, 0.03, 0.97, 0.03, 0.12, LAMP_ON, 0.007);
    if (hi) sub(G, L, 0.08, 0.86, 0.3, 0.9, GUNMETAL, 0.005);
    for (const u of [0.26, 0.56]) { const h = L.y(u, 1) - L.y(u, 0), q = band(L.s(u), L.y(u, 0.6)), rr = Math.min(0.036, h * 0.25); front.push(q.p); for (const m of [1, -1]) { const p = [q.p[0] * m, q.p[1], q.p[2]], n = [q.n[0] * m, q.n[1], q.n[2]]; if (hi) dome(G, vadd(p, n, 0.004), n, rr * 1.35, 0.012, CHROME); dome(LT, vadd(p, n, 0.008), n, rr, 0.016, LAMP_ON, hi ? 16 : 6); } }
  }
  for (const [x, y, rr] of S.round || []) { const q = band(sxf(x), y); front.push(q.p); for (const m of [1, -1]) { const p = [x * m, y, q.p[2]], n = [0, 0, 1]; dome(G, vadd(p, n, 0.004), n, rr * 1.16, 0.02, CHROME, hi ? 24 : 8); dome(LT, vadd(p, n, 0.014), n, rr * 0.86, 0.03, LAMP_ON, hi ? 20 : 6); } }
  sub(G, T, 0, 1, 0, 1, RED_LENS, 0.004);
  if (S.rearBars) for (const u of [0.02, 0.28, 0.54]) sub(LT, T, u, u + 0.2, 0.1, 0.9, TAIL_ON, 0.008);
  else { sub(LT, T, 0.03, 0.97, 0.7, 0.9, TAIL_ON, 0.008); sub(LT, T, 0.55, 0.95, 0.14, 0.36, TAIL_ON, 0.008); if (hi) sub(G, T, 0.06, 0.4, 0.14, 0.42, CHROME, 0.007); }
  // number plates
  const plate = (y, back) => { if (y == null) return; const q = band(back ? plan.len : 0, y), n = back ? -1 : 1, z = q.p[2] + n * 0.012; softbox(G, 0, y, z, 0.43, 0.125, 0.014, BLACK, 0.004, 1); softbox(G, 0, y, z + n * 0.004, 0.405, 0.1, 0.014, WHITE, 0.003, 1); if (hi) for (let k = 0; k < 6; k++) softbox(G, -0.14 + k * 0.056, y - 0.004, z + n * 0.011, 0.032, 0.056, 0.002, GAP, 0.001, 1); };
  plate(S.plate[0], false); plate(S.plate[1], true);
  if (!S.bed) patch(G, u => sxr(u * hw * 0.8), (u, v) => lerp(bot(b) + 0.01, S.plate[1] - 0.165 - 0.05 * u * u, v), hi ? 10 : 3, 3, BLACK, 0.005);
  if (hi) patch(LT, u => sxr(hw * lerp(0.62, 0.8, u)), (u, v) => S.plate[1] - 0.115 + v * 0.028, 4, 1, RED_LENS, 0.006);
  // exhaust tips
  const tips = [];
  for (const [x, y] of S.ex) { const z = band(sxr(x), Math.max(y, bot(b) + 0.02)).p[2]; for (const m of [1, -1]) { tips.push([x * m, y, z - 0.05]); const n = hi ? 20 : 8; placed(G, along([x * m, y, z + 0.09], [0, 0, -1]), () => { G.lathe([[0.046, 0], [0.049, 0.13], [0.047, 0.142], [0.041, 0.142], [0.038, 0.12]], n, CHROME); G.lathe([[0.038, 0.13], [0.036, 0.04], [0.0005, 0.04]], n, GAP); }); } }
  // the edge that carries a splitter in front, sills at the sides and a diffuser behind
  const lip = (s0, s1, y, out, th, c) => { const P = steps(s0, s1, hi ? 18 : 6).map(s => { const q = band(s, y(plan.at(s)[1])), o = vnorm([q.n[0], 0, q.n[2]]), a = vadd(q.p, o, -0.03), e = vadd(q.p, o, out); return [a, [e[0], e[1], e[2]], [e[0], e[1] - th, e[2]], [a[0], a[1] - th, a[2]]]; }); sheet(G, P, c, { mirror: true, c: [0, y(0) - 0.01, 0] }); };
  lip(0, sz(wf + R) - 0.02, z => bot(z) + 0.02, S.split || 0.018, 0.022, BLACK); lip(sz(wf - R) + 0.03, sz(wb + R) - 0.03, z => bot(z) + 0.035, 0.012, 0.03, BLACK);
  for (const x of hi ? [0.12, 0.3, 0.46] : []) pair(G, x, bot(b) + 0.07, b + 0.13, 0.014, 0.1, 0.2, BLACK, 0.004, 1);
  if (S.spoiler != null) { const z = S.spoiler ? K.t[3][1] : b + 0.11, x = S.spoiler ? K.t[2][0] + 0.02 : hw * 0.86, y = S.spoiler ? B.roofAt(K.t[2][1]) + K.crown * 0.6 : edge(b) + S.r, d = S.spoiler || 0.12; // roof spoiler or ducktail
    const P = steps(0, x, 8).map(q => { const e = q / x, u = S.spoiler ? K.crown * 0.7 * (1 - e * e) - 0.012 : 0, w = z - d * (1 - 0.3 * e * e); return [[q, y + u - 0.004, z + 0.14], [q, y + u + (S.spoiler ? 0.006 : 0.055), w], [q, y + u - 0.012, w], [q, y + u - 0.04, z + 0.02]]; }); sheet(G, P, PAINT, { mirror: true, c: [0, y, z] }); }
  // mirrors
  const ya = deckAt(K.b[1][0], K.b[1][1]), mz = K.b[1][1] - 0.16, mx = Math.max(K.b[1][0] + 0.06, hw - 0.1);
  pair(G, mx + 0.13, ya + 0.1, mz, 0.21, 0.13, 0.11, PAINT, [0.07, 0.06, 0.05], hi ? 3 : 1); pair(G, mx + 0.13, ya + 0.1, mz - 0.05, 0.15, 0.085, 0.012, CHROME, 0.005, 1); pair(G, mx + 0.0, ya + 0.045, mz, 0.12, 0.03, 0.06, GLOSS, 0.01, 1);
  if (!hi) return { tips, front };
  // shut lines
  const D = S.doors, sill = z => bot(z) + 0.1, belt = z => edge(z) - 0.004, seam = (pts, at = onSide) => line(pts, 0.0085, GAP, 0.0012, at), rear = D[D.length - 1];
  seam([[D[0], belt(D[0])], [D[0] + 0.02, sill(0) + 0.3], [D[0] - 0.03, sill(0) + 0.06], [D[0] - 0.09, sill(0)]]);
  for (let k = 1; k < D.length - 1; k++) seam([[D[k], belt(D[k])], [D[k], sill(0)]]);
  if (rear - wb < R + 0.12) seam([[rear, belt(rear)], [rear + 0.02, wr + 0.44], [wb + R + 0.1, wr + 0.26], [wb + R + 0.13, sill(0) + 0.03], [wb + R + 0.18, sill(0)]]); else seam([[rear, belt(rear)], [rear + 0.01, sill(0) + 0.06], [rear + 0.05, sill(0)]]);
  seam([[D[0] - 0.09, sill(0)], [rear - wb < R + 0.12 ? wb + R + 0.18 : rear + 0.05, sill(0)]]);
  if (S.slide) seam([[S.slide[0], belt(0)], [S.slide[0], sill(0)], [S.slide[1], sill(0)], [S.slide[1], belt(0)]]);
  if (S.hood) { const [x, z0, z1] = S.hood; line([[x * 0.94, z1 - 0.12], [x, z1 + 0.05], [x * 0.99, lerp(z1, z0, 0.6)], [x * 0.9, z0 - 0.1], [x * 0.74, z0], [0, z0 + 0.02]], 0.009, GAP, 0.0015, onDeck); }
  if (S.boot) { const [x, z] = S.boot; line([[x, z + 0.22], [x, b + 0.13], [x * 0.98, b + 0.075]], 0.0085, GAP, 0.0015, onDeck); }
  if (S.boot || S.backDoors || !S.bed) line([[Math.min(0.62, hw * 0.66), 0], [Math.min(0.64, hw * 0.68), 1]], 0.0085, GAP, 0.0012, (x, v) => band(sxr(x), lerp(S.plate[1] - 0.13, edge(b), v)));
  // handles, side markers, filler cap
  const hy = S.wr > 0.38 || S.slide ? 0.13 : 0.1;
  for (let k = 1; k < D.length; k++) { const z = D[k] + 0.15, q = onSide(z, belt(z) - hy); pair(G, q.p[0] + 0.012, q.p[1], z, 0.026, 0.03, 0.19, S.handle || PAINT, 0.012, 2); ribbon(G, [z + 0.085, z, z - 0.085].map(e => onSide(e, q.p[1] - 0.004)), 0.052, GAP, { off: 0.0015, mirror: true }); }
  { const z = wf - R - 0.13, y = lerp(bot(z), edge(z), 0.66); ribbon(G, [z + 0.05, z - 0.05].map(e => onSide(e, y)), 0.022, new THREE.Color(0xd9861c), { off: 0.004, mirror: true }); }
  { const z = wb - 0.02, y = wr + R + 0.13; if (edge(z) - y > 0.12) ribbon(G, steps(0, TAU, 20).map(a => onSide(z + Math.cos(a) * 0.075, y + 0.02 + Math.sin(a) * 0.065)), 0.005, GAP, { off: 0.0012 }); }
  // wipers, washer cowl, fog lamps, tow-eye covers, aerial
  const cz = e => { const c = col[0].b[1]; return c + (K.b[1][1] - c) * e * e; }, xA = K.b[1][0];
  ribbon(G, steps(0, 0.96, 12).map(e => onDeck(e * xA, cz(e) + 0.045)), 0.1, PLASTIC, { off: 0.004, mirror: true });
  const glass = (e, v) => { const bx = e * xA, bz = cz(e), tx = e * K.t[1][0], tz = K.t[0][1] + (K.t[1][1] - K.t[0][1]) * e * e, y = deckAt(bx, bz); return [lerp(bx, tx, v), lerp(y, K.y, v) + 0.012, lerp(bz, tz, v) + 0.045 * 4 * v * (1 - v) * 0.7 + 0.02]; };
  tube(G, [glass(0.1, 0), glass(0.4, 0.055), glass(0.86, 0.09)], 0.007, 6, BLACK); tube(G, [glass(-0.62, 0), glass(-0.35, 0.055), glass(0.06, 0.09)].map(p => [p[0], p[1], p[2]]), 0.007, 6, BLACK);
  softbox(G, 0, B.roofAt(K.t[2][1]) + K.r * 0.7 + K.crown + 0.008, K.t[3][1] + 0.2, 0.028, 0.05, 0.13, S.bed ? BLACK : PAINT, [0.013, 0.03, 0.06], 3);
  // bumper joints, a dark valance with reflectors behind
  { const y = S.plate[1] - 0.14, z = wb - R; if (!S.bed && !S.slide) line([[0, 0], [1, 0]], 0.0085, GAP, 0.0012, u => band(lerp(plan.len, sz(z), u), lerp(y, y + 0.1, smooth(0.45, 1, u)))); }
  carCabin(B);
  return { tips, front };
}
// seats, dashboard, wheel, door cards
function carCabin(B) {
  const { G, S, col, deckAt, foot, hw, bot } = B, K = S.cab, fl = bot(0) + 0.12, sit = Math.min(fl + 0.32, K.y - 0.79), za = K.b[1][1], zd = za - 0.12, yb = deckAt(0.6, za), w = K.b[1][0] - 0.05, rake = S.r && K.y < 1.2 ? 0.24 : 0.14;
  const wall = []; for (const c of col) { const x = Math.max(0, c.b[0] - 0.035), y = deckAt(c.b[0], c.b[1]) - 0.02, z = c.b[1] - c.o[1] * 0.035; wall.push([[x, y, z], [Math.max(0, x - 0.05), y - 0.05, z - c.o[1] * 0.05], [Math.max(0, x - 0.05), fl, z - c.o[1] * 0.05]]); }
  sheet(G, wall, CLOTH, { mirror: true, c: [0, 0.8, (K.b[0][1] + K.b[3][1]) / 2], flip: true });
  softbox(G, 0, yb - 0.02, zd - 0.02, w * 1.9, 0.2, 0.42, PLASTIC, 0.07, 3); softbox(G, 0, yb - 0.2, zd - 0.36, 0.22, 0.24, 0.9, PLASTIC, 0.04, 2); // dashboard and tunnel
  softbox(G, 0, yb + 0.05, zd - 0.17, 0.24, 0.13, 0.02, GLOSS, 0.01, 1); // screen
  const seat = (x, z, sw) => { const y = sit - 0.08, h = Math.min(0.62, K.y - y - 0.3); softbox(G, x, y, z, sw, 0.16, 0.5, CLOTH, 0.06, 3); placed(G, new THREE.Matrix4().makeRotationX(-rake).setPosition(x, y + 0.02, z - 0.25), () => { softbox(G, 0, h / 2, 0, sw * 0.94, h, 0.13, CLOTH, 0.06, 3); if (sw < 0.6) softbox(G, 0, h + 0.1, 0, sw * 0.5, 0.17, 0.1, CLOTH, 0.05, 3); }); };
  const sz = zd - (K.y < 1.2 ? 0.86 : 0.92), sx = Math.min(0.4, w * 0.48); B.seat = [sx, sit, sz]; seat(sx, sz, 0.48); seat(-sx, sz, 0.48);
  if (S.seats > 1 && sz - 0.82 > K.b[2][1] + 0.05) seat(0, sz - 0.86, w * 1.55);
  placed(G, along([sx, yb + 0.03, zd - 0.32], [0, 0.42, -1]), () => { const ring = steps(0, TAU, 24).map(a => [Math.cos(a) * 0.175, 0, Math.sin(a) * 0.175]); tube(G, ring, 0.014, 8, BLACK, { sub: 1, caps: false }); softbox(G, 0, -0.02, 0, 0.13, 0.03, 0.09, BLACK, 0.012, 2); softbox(G, 0, -0.01, 0, 0.33, 0.012, 0.03, GUNMETAL, 0.005, 1); });
  if (B.S.bed || S.backDoors) return;
  softbox(G, 0, B.roofAt(za) - 0.0, K.t[0][1] - 0.18, 0.22, 0.06, 0.02, BLACK, 0.01, 1); // rear-view mirror
}

// ---------- wheels: turned tyre with grooves, forged rim, drilled-look disc. The good face looks along +y
const RIMS = { twin: { n: 5, a: [0.19], w: [0.017, 0.023], c: 0xb4b9bf }, multi: { n: 9, a: [0], w: [0.018, 0.024], c: 0xb4b9c0 }, split: { n: 5, a: [0.26], w: [0.019, 0.019], c: 0x2a2c30, lip: 0xb9bec4 }, five: { n: 5, a: [0], w: [0.042, 0.066], c: 0xa9aeb5 }, six: { n: 6, a: [0.13], w: [0.02, 0.026], c: 0x9ea4ab }, steel: { n: 0, c: 0x1f2124 }, heavy: { n: 0, nuts: 10, c: 0x93979b, lip: 0x7e8286 }, drab: { n: 0, nuts: 6, matte: true, c: 0x464a31, lip: 0x3c4029 } };
const wheelGeos = {};
function wheelGeo(style, hi) {
  const key = style + hi; if (wheelGeos[key]) return wheelGeos[key];
  const G = new Geo(), o = RIMS[style], m = hi ? 44 : 16, M = tint(o.matte ? 3 : 2, o.c), lipC = tint(o.matte ? 3 : 2, o.lip || 0xd4d8dc), grv = GAP;
  G.lathe(hi ? [[0.236, -0.1], [0.248, -0.118], [0.285, -0.13], [0.322, -0.125], [0.345, -0.11], [0.356, -0.09], [0.36, -0.062, grv], [0.352, -0.059, grv], [0.352, -0.047, grv], [0.36, -0.044], [0.36, -0.01, grv], [0.352, -0.007, grv], [0.352, 0.007, grv], [0.36, 0.01], [0.36, 0.044, grv], [0.352, 0.047, grv], [0.352, 0.059, grv], [0.36, 0.062], [0.356, 0.09], [0.345, 0.11], [0.322, 0.125], [0.306, 0.1285], [0.302, 0.131], [0.296, 0.1312], [0.285, 0.13], [0.262, 0.124], [0.25, 0.114]]
    : [[0.236, -0.1], [0.285, -0.13], [0.345, -0.11], [0.36, -0.062], [0.36, 0.062], [0.345, 0.11], [0.285, 0.13], [0.25, 0.114]], m, RUBBER);
  G.lathe(hi ? [[0.253, 0.106], [0.254, 0.117], [0.249, 0.121], [0.24, 0.118], [0.236, 0.106], [0.232, 0.085, GUNMETAL], [0.222, 0.03, GUNMETAL], [0.216, -0.06, GUNMETAL], [0.236, -0.105]] : [[0.253, 0.11], [0.24, 0.118, GUNMETAL], [0.216, 0]], m, lipC);
  if (o.n) G.lathe([[0.17, 0.012], [0.17, 0.034], [0.085, 0.034], [0.08, 0.06], [0.001, 0.06]], hi ? 32 : 10, tint(2, 0x5b6066)); // brake disc and hat
  if (o.n) for (let k = 0; k < o.n; k++) for (const da of o.a) for (const s of da ? [1, -1] : [1]) {
    const mid = k * TAU / o.n, rows = [];
    for (const [r, q] of hi ? [[0.045, 0], [0.085, 0.2], [0.13, 0.45], [0.175, 0.68], [0.215, 0.88], [0.243, 1]] : [[0.045, 0], [0.243, 1]]) { // every spoke dishes in from the lip to the hub
      const a = mid + s * da * (style === 'split' ? Math.pow(q, 0.8) + 0.05 * (1 - q) : 0.55 + 0.45 * q), w = lerp(o.w[0], o.w[1], q), y = 0.078 + 0.03 * q * q, c = Math.cos(a), d = Math.sin(a), at = (e, yy) => [c * r - d * e, yy, d * r + c * e];
      rows.push(hi ? [at(-w, y - 0.034), at(-w * 0.92, y - 0.004), at(-w * 0.55, y + 0.004), at(w * 0.55, y + 0.004), at(w * 0.92, y - 0.004), at(w, y - 0.034)] : [at(-w, y - 0.02), at(-w * 0.6, y + 0.004), at(w * 0.6, y + 0.004), at(w, y - 0.02)]);
    }
    sheet(G, rows, M, { c: [Math.cos(mid) * 0.15, 0.03, Math.sin(mid) * 0.15] });
  } else if (o.nuts) { // truck wheel: deep dish, hand holes, a ring of nuts round a stub hub
    G.lathe([[0.24, 0.1], [0.226, 0.062], [0.2, 0.034], [0.158, 0.036], [0.138, 0.056], [0.1, 0.058], [0.09, 0.05], [0.078, 0.062], [0.07, 0.112], [0.055, 0.122], [0.001, 0.124]], m, M);
    if (hi) { for (let k = 0; k < 8; k++) { const a = k * TAU / 8; dome(G, [Math.cos(a) * 0.182, 0.0355, Math.sin(a) * 0.182], [0, 1, 0], 0.021, 0.001, GAP, 12); } for (let k = 0; k < o.nuts; k++) { const a = k * TAU / o.nuts; G.cyl(Math.cos(a) * 0.117, 0.054, Math.sin(a) * 0.117, 0.0095, 0.008, 0.022, 6, o.matte ? GUNMETAL : STEEL, o.matte ? GUNMETAL : STEEL); } }
  } else { // pressed steel with a ring of cooling holes and a bright centre cap
    G.lathe([[0.24, 0.085], [0.215, 0.05], [0.19, 0.045], [0.15, 0.07], [0.11, 0.078], [0.001, 0.078]], hi ? 32 : 12, M);
    for (let k = 0; k < 12 && hi; k++) { const a = k * TAU / 12; dome(G, [Math.cos(a) * 0.17, 0.0605, Math.sin(a) * 0.17], [0.5 * Math.cos(a), 1, 0.5 * Math.sin(a)], 0.018, 0.001, GAP, 10); }
  }
  if (o.n) G.lathe([[0.066, 0.06], [0.064, 0.082], [0.056, 0.086]], hi ? 24 : 8, M); if (!o.nuts) G.lathe([[0.058, 0.082], [0.055, 0.092], [0.035, 0.098], [0.001, 0.099]], hi ? 20 : 8, o.n ? GUNMETAL : CHROME);
  if (hi && !o.nuts) for (let k = 0; k < 5; k++) { const a = (k + 0.5) * TAU / 5; G.cyl(Math.cos(a) * 0.047 * (o.n ? 1 : 1.6), 0.08, Math.sin(a) * 0.047 * (o.n ? 1 : 1.6), 0.0085, 0.0075, 0.018, 6, STEEL, STEEL); }
  return wheelGeos[key] = G.build();
}
// a seated driver, seen as a shape behind the glass
function driverGeo(k) {
  return cgeo('driver' + k, G => {
    const skin = tint(3, [0xc98f6b, 0x6b4630, 0xe0ac87][k]), shirt = tint(3, [0x35506b, 0x8b3a34, 0xb9b3a4][k]), hair = tint(3, [0x17120f, 0x0d0b0a, 0x5b3b22][k]);
    placed(G, new THREE.Matrix4().makeRotationX(-0.16), () => { softbox(G, 0, 0.27, 0, 0.4, 0.52, 0.22, shirt, [0.13, 0.12, 0.1], 3); tube(G, [[0, 0.5, 0], [0, 0.6, 0.02]], 0.055, 10, skin); });
    const E = steps(-1, 1, 10).map(v => [Math.sqrt(Math.max(0, 1 - v * v)) * 0.092 + 0.0005, 0.52 + 0.17 + v * 0.125]); placed(G, new THREE.Matrix4().makeTranslation(0, 0, -0.06), () => { G.lathe(E, 14, skin); G.lathe(E.slice(5).map(([r, y]) => [r * 1.08, y * 1.0 + 0.008]), 14, hair); softbox(G, 0, 0.72, -0.055, 0.17, 0.16, 0.09, hair, 0.05, 2); });
    for (const s of [-1, 1]) tube(G, [[s * 0.2, 0.44, -0.04], [s * 0.25, 0.24, 0.12], [s * 0.15, 0.27, 0.4]], q => 0.055 - q * 0.018, 8, shirt), softbox(G, s * 0.15, 0.275, 0.42, 0.07, 0.08, 0.08, skin, 0.03, 2);
  });
}
const GLASSMAT = envMat(new THREE.MeshPhysicalMaterial({ color: 0x0a1014, metalness: 0, roughness: 0.03, reflectivity: 0.9, transparent: true, opacity: 0.58, depthWrite: false, premultipliedAlpha: true }), 1.5);
GLASSMAT.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <premultiplied_alpha_fragment>', ''); }; // tint darkens what is behind, reflections stay at full strength

const POLICE_BAR = -0.42;
// what only some types carry
function carExtras(B, t, stripe) {
  const { G, S, hi, band, onSide, onDeck, deckAt, sz, sxf, sxr, bot, edge, hw, wr, R, f, b, col } = B, K = S.cab, [wf, wb] = S.ax, top = K.y + K.r * 0.7 + K.crown, n = hi ? 3 : 1;
  const quilt = (P, N, c, off, mirror) => sheet(G, P.map((r, i) => r.map((p, j) => vadd(p, N[i][j], off))), c, { N, mirror });
  const flank = (zs, ys, c, off = 0.004) => { const q = zs.map((z, i) => ys(i / (zs.length - 1)).map(y => onSide(z, y))); quilt(q.map(r => r.map(e => e.p)), q.map(r => r.map(e => e.n)), c, off, true); };
  if (t.body === 'sports') {
    flank(steps(-0.5, wb + R + 0.05, hi ? 8 : 2), u => steps(lerp(0.52, 0.36, u), lerp(0.66, 0.8, u), 3), BLACK); // intakes ahead of the rear wheels
    if (hi) for (const e of [0.35, 0.65]) ribbon(G, steps(-0.52, wb + R + 0.06, 8).map((z, i) => onSide(z, lerp(lerp(0.52, 0.36, i / 8), lerp(0.66, 0.8, i / 8), e))), 0.012, GUNMETAL, { off: 0.012, mirror: true });
    const c = hi ? 5 : 2; for (let k = 0; k < c; k++) { const v = 0.2 + k * 0.65 / c, z = lerp(K.t[3][1], K.b[3][1], v), y = lerp(K.y, deckAt(0, K.b[3][1]), v) + 0.05; softbox(G, 0, y, z, 0.86, 0.018, 0.12, GLOSS, 0.008, 1); } // louvres over the engine
    const y = 0.985, z = b + 0.17, P = steps(0, 0.88, hi ? 14 : 4).map(x => [[x, y - 0.012 - 0.03 * (x / 0.88) ** 2, z + 0.17], [x, y + 0.02 - 0.03 * (x / 0.88) ** 2, z + 0.1], [x, y + 0.03 - 0.03 * (x / 0.88) ** 2, z - 0.02], [x, y + 0.075 - 0.03 * (x / 0.88) ** 2, z - 0.16], [x, y + 0.055 - 0.03 * (x / 0.88) ** 2, z - 0.155], [x, y - 0.005 - 0.03 * (x / 0.88) ** 2, z]]); // wing
    sheet(G, P, PAINT, { loop: true, mirror: true, c: [0, y + 0.02, z] }); pair(G, 0.885, y - 0.02, z, 0.014, 0.11, 0.34, GLOSS, 0.007, n); pair(G, 0.5, y - 0.07, z + 0.04, 0.022, 0.16, 0.13, GLOSS, 0.01, n);
    if (hi) for (const s of [-1, 1]) { const e = onDeck(s * 0.42, 1.55); placed(G, along(e.p, e.n), () => { for (let k = 0; k < 4; k++) softbox(G, 0, 0.004, -0.12 + k * 0.07, 0.24, 0.012, 0.035, GAP, 0.005, 1); }); } // vents over the front brakes
  }
  if (t.body === 'muscle') {
    const st = stripe === 'd' ? GLOSS : WHITE, zs = steps(f - 0.09, col[0].b[1] + 0.12, hi ? 24 : 6), zb = steps(K.b[3][1] - 0.02, b + 0.09, hi ? 8 : 2);
    for (const Z of [zs, zb]) { const q = Z.map(z => steps(0.09, 0.31, 3).map(x => onDeck(x, z))); quilt(q.map(r => r.map(e => e.p)), q.map(r => r.map(e => e.n)), st, 0.0035, true); }
    { const P = steps(K.t[0][1] - 0.05, K.t[3][1] + 0.05, 8).map(z => steps(0.09, 0.31, 3).map(x => [x, B.roofAt(z) + K.r * 0.7 + K.crown * (1 - Math.pow(x / K.t[1][0], 2)) + 0.006, z])); sheet(G, P, st, { mirror: true, c: [0, 0.5, 0] }); }
    const y = deckAt(0, 1.35); G.loft([[1.0, y - 0.03, 0.34], [1.72, y - 0.05, 0.3], [1.68, y + 0.075, 0.3, GAP], [1.62, y + 0.1, 0.31], [1.1, y + 0.06, 0.34]], 0.03, PAINT, PAINT); // bonnet scoop
  }
  if (S.rails) for (const s of [-1, 1]) { const x = s * (K.t[1][0] - 0.06), Y = z => B.roofAt(z) + K.r * 0.7 + 0.055; tube(G, [[x, Y(0.1) - 0.05, 0.16], [x, Y(0), 0.02], [x, Y(-0.8), -0.8], [x, Y(-1.7), -1.72], [x, Y(-1.8) - 0.05, -1.86]], 0.017, hi ? 10 : 5, CHROME, { sub: hi ? 4 : 1 }); }
  if (S.bed) {
    const { x, z: [z0, z1], y } = S.bed, e = 0.0, P = [[x, deckAt(x, z0) - 0.003, 0], [x, y, 0], [0, y, 0]];
    sheet(G, steps(z0, z1, hi ? 14 : 1).map(z => [[x, deckAt(x, z), z], [x, y + 0.03, z], [x - 0.03, y, z], [0, y, z]]), PLASTIC, { mirror: true, c: [0, 1.4, (z0 + z1) / 2], flip: true });
    for (const z of [z0, z1]) sheet(G, [[0, y, z], [x, y, z]].map(p => [p, [p[0], deckAt(p[0], z), z]]), PLASTIC, { mirror: true, N: [0, 1].map(() => [0, 1].map(() => [0, 0, z === z0 ? -1 : 1])) });
    for (let k = 0; k < (hi ? 9 : 0); k++) softbox(G, -0.64 + k * 0.16, y + 0.008, (z0 + z1) / 2, 0.06, 0.016, z0 - z1 - 0.06, PLASTIC, 0.007, 1); // ribbed floor
    for (const s of [-1, 1]) tube(G, [[s * (x + 0.07), edge(-1) + S.r + 0.03, z0 - 0.05], [s * (x + 0.07), edge(-1.6) + S.r + 0.035, z1 + 0.05]], 0.02, hi ? 10 : 5, BLACK);
    softbox(G, 0, 0.56, b - 0.03, 1.86, 0.17, 0.16, CHROME, 0.04, n); softbox(G, 0, 0.655, b - 0.05, 1.3, 0.02, 0.1, BLACK, 0.008, 1); softbox(G, 0, 0.98, b - 0.004, 0.3, 0.06, 0.03, BLACK, 0.012, n);
  }
  if (S.bumpers) { const P = steps(0, sz(wf + R + 0.24), hi ? 18 : 6).map(s => { const q = band(s, 0.6), o = vnorm([q.n[0], 0, q.n[2]]); return [[-0.02, 0.13], [0.035, 0.115], [0.05, 0.06], [0.05, -0.04], [0.03, -0.1], [-0.02, -0.12]].map(([d, y]) => { const p = vadd(q.p, o, d); return [p[0], 0.58 + y, p[2]]; }); }); sheet(G, P, CHROME, { mirror: true, c: [0, 0.6, 1.9] }); }
  if (t.body === 'taxi') {
    softbox(G, 0, top + 0.02, -0.4, 0.86, 0.05, 0.2, BLACK, 0.02, 1); G.loft([[-0.32, top + 0.04, 0.38], [-0.48, top + 0.04, 0.38], [-0.45, top + 0.2, 0.33], [-0.35, top + 0.2, 0.33]], 0.02, new THREE.Color(0xfff2b0), new THREE.Color(0xfff2b0));
    for (let k = 0; k < 18; k++) { const z0 = 0.78 - k * 0.1; if (z0 > S.doors[0] || z0 - 0.1 < S.doors[2] + 0.03) continue; for (const h of [0, 1]) { const y = 0.615 + h * 0.05; flank([z0, z0 - 0.1], () => [y, y + 0.05], (k + h) % 2 ? GLOSS : WHITE, 0.003); } }
  }
  if (t.body === 'police') { // light bar feet, push bar and a spotlight
    softbox(G, 0, top + 0.004, POLICE_BAR, 1.16, 0.035, 0.28, BLACK, 0.012, n); softbox(G, 0, top + 0.06, POLICE_BAR, 0.1, 0.09, 0.25, GLOSS, 0.02, n);
    for (const s of [-1, 1]) tube(G, [[s * 0.3, 0.3, f - 0.02], [s * 0.3, 0.34, f + 0.09], [s * 0.3, 0.7, f + 0.1], [s * 0.26, 0.76, f + 0.05]], 0.024, hi ? 10 : 5, BLACK); for (const y of [0.42, 0.62]) tube(G, [[-0.52, y, f + 0.04], [0, y, f + 0.11], [0.52, y, f + 0.04]], 0.02, hi ? 10 : 5, BLACK);
    const x = K.b[1][0] + 0.03, y = deckAt(x, K.b[1][1]) + 0.12; for (const s of [-1, 1]) placed(G, along([s * x, y, K.b[1][1] + 0.04], [0, 0, 1]), () => G.lathe([[0.02, -0.08], [0.05, -0.05], [0.062, 0.01], [0.058, 0.02], [0.05, 0.012], [0.001, 0.0]], hi ? 18 : 8, CHROME));
  }
  if (t.body === 'fed') { for (const s of [-1, 1]) tube(G, [[s * 0.34, 0.5, f - 0.02], [s * 0.34, 0.52, f + 0.1], [s * 0.34, 0.98, f + 0.09], [s * 0.3, 1.04, f + 0.02]], 0.026, hi ? 10 : 5, BLACK); for (const y of [0.6, 0.78]) tube(G, [[-0.6, y, f], [0, y, f + 0.1], [0.6, y, f]], 0.022, hi ? 10 : 5, BLACK); }
  if (S.slide) { flank(steps(1.6, -2.45, hi ? 20 : 4), () => [0.66, 0.74], GLOSS, 0.004); if (hi) line2(G, [[0, 1.33], [0, 2.26]].map(([x, y]) => ({ p: [x, y, lerp(K.b[3][1], K.t[3][1], (y - 1.25) / 1.05) - 0.034], n: [0, 0, -1] }))); }
}
const line2 = (G, q) => ribbon(G, q, 0.008, GAP, { off: 0.002 });

// ---------- motorcycles: a faired supersport and a motocross bike
// smooth half shell through rows of [x, y, z] control points (mirrored), nu/nv cells per span
function shell(G, rows, col, { nu = 4, nv = 3, c, flip } = {}) {
  const V = p => new THREE.Vector3(...p), fine = (pts, n) => new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal').getPoints((pts.length - 1) * n).map(v => [Math.max(0, v.x), v.y, v.z]);
  const R = rows.map(r => fine(r, nv)), P = R[0].map((_, j) => fine(R.map(r => r[j]), nu)), Q = P[0].map((_, i) => P.map(q => q[i]));
  sheet(G, Q, typeof col === 'function' ? (i, j) => col((i + 0.5) / nu, (j + 0.5) / nv) : col, { mirror: true, c, flip });
}
const TITAN = tint(2, 0x8f8a96), GOLD = tint(2, 0xc99a3c), ALLOY = tint(2, 0xa4a9af), REDPAINT = new THREE.Color(0xb3141b);
// wheels turn about y: `front` has two discs, the rear one disc and a sprocket
function bikeWheelGeo(dirt, front, hi) {
  return cgeo('bw' + dirt + front + hi, G => {
    const m = hi ? 44 : 16, r = dirt ? 0.345 : 0.315, w = dirt ? (front ? 0.045 : 0.06) : front ? 0.06 : 0.092, ri = dirt ? 0.262 : 0.222, n = hi ? 12 : 5;
    G.lathe(steps(0, 1, n).map(t => { const a = (t - 0.5) * Math.PI * 1.12; return [Math.max(ri, lerp(ri, r, Math.pow(Math.cos(a / 1.12), dirt ? 0.45 : 0.75))), Math.sin(a) / Math.sin(Math.PI * 0.56) * w]; }), m, RUBBER);
    G.lathe([[ri + 0.012, -w * 0.82], [ri - 0.004, -w * 0.74], [ri - 0.02, -w * 0.3], [ri - 0.02, w * 0.3], [ri - 0.004, w * 0.74], [ri + 0.012, w * 0.82]], m, dirt ? tint(2, 0x2a2c30) : GUNMETAL);
    G.lathe([[0.001, -w * 0.95], [0.03, -w * 0.95], [0.034, -w * 0.4], [0.034, w * 0.4], [0.03, w * 0.95], [0.001, w * 0.95]], hi ? 18 : 6, ALLOY);
    if (dirt) {
      for (let k = 0; k < (hi ? 32 : 8); k++) { const a = k / (hi ? 32 : 8) * TAU, b = a + (k % 2 ? 0.32 : -0.32), y = k % 4 < 2 ? 1 : -1; tube(G, [[Math.cos(a) * 0.032, y * w * 0.5, Math.sin(a) * 0.032], [Math.cos(b) * (ri - 0.015), 0, Math.sin(b) * (ri - 0.015)]], 0.0026, 4, STEEL, { caps: false }); }
      if (hi) for (let k = 0; k < 40; k++) for (const o of [-1, 0, 1]) { if ((k + (o ? 1 : 0)) % 2) continue; placed(G, new THREE.Matrix4().makeRotationY(k / 40 * TAU).multiply(new THREE.Matrix4().makeTranslation(r - (o ? 0.016 : 0.002), o * w * 0.66, 0)).multiply(new THREE.Matrix4().makeRotationZ(o * 0.5)), () => G.box(-0.012, -w * 0.24, -0.016, 0.012, w * 0.24, 0.016, RUBBER, { bottom: true })); } // knobs
    } else for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { // five split spokes
      const a = k * TAU / 5, rows = [[0.03, a], [0.09, a + s * 0.05], [0.16, a + s * 0.12], [0.206, a + s * 0.17]].map(([q, b]) => { const c = Math.cos(b), d = Math.sin(b); return [[-0.013, -0.02], [-0.013, 0.02], [0.013, 0.02], [0.013, -0.02]].map(([e, y]) => [c * q - d * e, y * (1.3 - q * 2), d * q + c * e]); });
      sheet(G, rows, GUNMETAL, { loop: true, c: [Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12] });
    }
    const disc = (y, R0) => { G.lathe([[R0 * 0.72, y - 0.0025], [R0, y - 0.0025], [R0, y + 0.0025], [R0 * 0.72, y + 0.0025]], hi ? 36 : 12, STEEL); if (hi) for (let k = 0; k < 18; k++) for (const s of [-1, 1]) { const a = k / 18 * TAU + (k % 2) * 0.1, q = R0 * (0.8 + 0.12 * (k % 2)); dome(G, [Math.cos(a) * q, y + s * 0.0028, Math.sin(a) * q], [0, s, 0], 0.0055, 0.0004, GAP, 6); } for (let k = 0; k < 5; k++) { const a = k * TAU / 5; tube(G, [[Math.cos(a) * 0.03, y * 0.8, Math.sin(a) * 0.03], [Math.cos(a) * R0 * 0.76, y, Math.sin(a) * R0 * 0.76]], 0.006, 5, dirt ? STEEL : GOLD, { caps: false }); } };
    if (front) { disc(w + 0.012, dirt ? 0.13 : 0.155); if (!dirt) disc(-w - 0.012, 0.155); } else { disc(w + 0.008, 0.11); G.lathe([[0.03, -w - 0.012], [0.098, -w - 0.012], [0.102, -w - 0.008], [0.098, -w - 0.004], [0.03, -w - 0.004]], hi ? 40 : 12, dirt ? tint(2, 0x3a3c40) : GOLD); }
  });
}
// arc of bodywork over a wheel: from angle a0 to a1 (0 = forwards, π/2 = up)
const mudguard = (G, z, y, r, w, a0, a1, col, hi) => { const P = steps(a0, a1, hi ? 14 : 5).map(a => [[0, 0], [0.55, -0.004], [0.9, -0.022], [1, -0.05]].map(([e, d]) => [w * e, y + Math.sin(a) * (r + d), z + Math.cos(a) * (r + d)])); sheet(G, P, col, { mirror: true, c: [0, y, z] }); sheet(G, P.map(q => q.map(p => [p[0] * 0.97, y + (p[1] - y) * 0.985, z + (p[2] - z) * 0.985])), BLACK, { mirror: true, c: [0, y, z], flip: true }); };
const bothSides = fn => { fn(1); fn(-1); };
function bikeGeo(dirt, hi) {
  const key = 'bike' + dirt + hi; if (carGeos[key]) return carGeos[key];
  const G = new Geo(), LT = new Geo(), GL = new Geo(), n = hi ? 12 : 5, sg = hi ? {} : { nu: 1, nv: 1 }, T = (path, r, col, o) => tube(G, path, r, hi ? 10 : 5, col, hi ? o : { ...o, sub: 1 }), sb = (x, y, z, sx, sy, sz, col, r) => softbox(G, x, y, z, sx, sy, sz, col, r, hi ? 3 : 1);
  let tip;
  const can = (a, b, r, col) => { const d = vnorm(vsub(b, a)), l = Math.hypot(...vsub(b, a)); placed(G, along(a, d), () => { G.lathe([[0.024, 0], [r * 0.72, 0.03], [r, 0.075], [r, l - 0.07], [r * 0.9, l - 0.03], [r * 0.62, l], [r * 0.5, l], [r * 0.46, l - 0.05], [0.0005, l - 0.05, GAP]], hi ? 24 : 8, col); G.lathe([[r * 1.03, l * 0.3], [r * 1.03, l * 0.3 + 0.02]], hi ? 24 : 8, STEEL); }); tip = vadd(b, d, -0.03); };
  const coil = (a, b, col) => { if (hi) tube(G, steps(0, 1, 56).map(t => { const p = vmix(a, b, t), q = t * 7 * TAU; return [p[0] + Math.cos(q) * 0.04, p[1], p[2] + Math.sin(q) * 0.04]; }), 0.006, 5, col, { sub: 1 }); };
  const chain = (z0, y0, r0, z1, y1, r1, x) => { for (const s of [1, -1]) T([[x, y0 + s * r0, z0], [x, y1 + s * r1, z1]], 0.007, BLACK, { caps: false }); };
  if (dirt) {
    // cradle frame, alloy swingarm, long-travel forks
    bothSides(s => { T([[0, 1.0, 0.43], [s * 0.1, 0.92, 0.24], [s * 0.13, 0.74, -0.06], [s * 0.12, 0.5, -0.2]], 0.024, PAINT); T([[0, 0.92, 0.44], [s * 0.06, 0.66, 0.34], [s * 0.1, 0.36, 0.2], [s * 0.11, 0.33, -0.1], [s * 0.12, 0.5, -0.2]], 0.017, PAINT); T([[s * 0.12, 0.8, -0.1], [s * 0.1, 0.86, -0.5]], 0.011, ALLOY); T([[s * 0.12, 0.5, -0.24], [s * 0.1, 0.84, -0.46]], 0.01, ALLOY);
      T([[s * 0.09, 0.49, -0.2], [s * 0.105, 0.46, -0.42], [s * 0.095, 0.35, -0.74]], q => 0.032 - q * 0.01, ALLOY);
      T([[s * 0.1, 0.345, 0.755], [s * 0.1, 0.62, 0.655]], 0.021, CHROME); T([[s * 0.1, 0.6, 0.662], [s * 0.1, 1.07, 0.49]], 0.029, GOLD); sb(s * 0.115, 0.5, 0.715, 0.03, 0.34, 0.075, tint(3, 0xe9e7e2), 0.014); // fork guards
      sb(s * 0.19, 0.42, -0.14, 0.12, 0.02, 0.05, STEEL, 0.008); T([[s * 0.09, 0.345, -0.72], [s * 0.12, 0.345, -0.76]], 0.016, STEEL); });
    sb(0, 0.98, 0.52, 0.27, 0.035, 0.085, ALLOY, 0.014); sb(0, 0.82, 0.58, 0.27, 0.035, 0.085, ALLOY, 0.014);
    T([[0, 0.55, -0.24], [0, 0.82, -0.16]], 0.022, tint(2, 0xd8d8d8)); coil([0, 0.57, -0.234], [0, 0.8, -0.166], REDPAINT);
    // single-cylinder engine with cooling fins and a skid plate
    sb(0, 0.46, 0.0, 0.25, 0.24, 0.36, GUNMETAL, 0.07); placed(G, along([0.125, 0.45, 0.02], [1, 0, 0]), () => G.lathe([[0.1, 0], [0.095, 0.02], [0.06, 0.028], [0.001, 0.03]], n * 2, ALLOY)); placed(G, along([-0.125, 0.45, -0.02], [-1, 0, 0]), () => G.lathe([[0.115, 0], [0.108, 0.024], [0.07, 0.034], [0.001, 0.036]], n * 2, ALLOY));
    placed(G, new THREE.Matrix4().makeRotationX(0.12).setPosition(0, 0.57, 0.07), () => { for (let k = 0; k < (hi ? 8 : 2); k++) softbox(G, 0, 0.02 + k * (hi ? 0.022 : 0.08), 0, 0.19 - k * 0.002, hi ? 0.01 : 0.06, 0.17, ALLOY, 0.004, 1); softbox(G, 0, 0.11, 0, 0.14, 0.2, 0.13, GUNMETAL, 0.02, 1); softbox(G, 0, 0.23, 0, 0.16, 0.07, 0.17, ALLOY, 0.025, 2); });
    sheet(G, steps(0.24, -0.14, 4).map((z, i) => [[0, 0.325 + (i === 0 ? 0.08 : 0), z], [0.09, 0.33 + (i === 0 ? 0.08 : 0), z], [0.13, 0.38 + (i === 0 ? 0.06 : 0), z]]), ALLOY, { mirror: true, c: [0, 0.6, 0] });
    // plastics: seat, tank shrouds, side panels, high front guard, tail
    const S1 = (rows, col, o = {}) => shell(G, rows, col, { ...sg, ...o });
    S1([[[0, 0.99, 0.3], [0.05, 0.985, 0.3], [0.075, 0.95, 0.29]], [[0, 0.985, 0.1], [0.075, 0.975, 0.1], [0.1, 0.92, 0.1]], [[0, 0.95, -0.2], [0.09, 0.94, -0.2], [0.115, 0.88, -0.2]], [[0, 0.965, -0.5], [0.08, 0.955, -0.5], [0.105, 0.9, -0.5]], [[0, 0.985, -0.68], [0.05, 0.975, -0.68], [0.07, 0.94, -0.68]]], CLOTH, { c: [0, 0.8, -0.2] });
    S1([[[0.075, 0.96, 0.32], [0.15, 0.93, 0.34], [0.2, 0.84, 0.37], [0.21, 0.72, 0.38], [0.16, 0.62, 0.34]], [[0.09, 0.95, 0.2], [0.16, 0.91, 0.2], [0.205, 0.82, 0.21], [0.2, 0.72, 0.22], [0.15, 0.64, 0.22]], [[0.095, 0.92, 0.04], [0.14, 0.88, 0.04], [0.16, 0.8, 0.05], [0.15, 0.74, 0.07], [0.13, 0.7, 0.09]], [[0.1, 0.9, -0.08], [0.115, 0.87, -0.08], [0.12, 0.83, -0.08], [0.12, 0.8, -0.07], [0.115, 0.78, -0.06]]], (u, v) => v > 2.6 && u < 2 ? BLACK : PAINT, { c: [0, 0.8, 0.1] });
    S1([[[0.115, 0.9, -0.14], [0.13, 0.82, -0.16], [0.12, 0.72, -0.2]], [[0.115, 0.9, -0.4], [0.145, 0.8, -0.4], [0.13, 0.68, -0.38]], [[0.1, 0.92, -0.62], [0.12, 0.86, -0.6], [0.11, 0.78, -0.56]]], u => u < 1 ? PAINT : WHITE, { c: [0, 0.8, -0.35] });
    S1([[[0, 1.0, -0.6], [0.08, 0.985, -0.6], [0.11, 0.94, -0.6]], [[0, 1.02, -0.8], [0.085, 1.0, -0.8], [0.105, 0.965, -0.8]], [[0, 1.05, -1.0], [0.06, 1.04, -1.0], [0.075, 1.015, -1.0]]], PAINT, { c: [0, 0.7, -0.8] }); S1([[[0, 0.985, -0.6], [0.108, 0.935, -0.6]], [[0, 1.0, -0.8], [0.103, 0.96, -0.8]], [[0, 1.04, -0.99], [0.073, 1.01, -0.99]]], BLACK, { c: [0, 1.4, -0.8] });
    S1([[[0, 0.955, 0.34], [0.05, 0.945, 0.34], [0.07, 0.92, 0.34]], [[0, 0.975, 0.6], [0.075, 0.955, 0.6], [0.095, 0.92, 0.6]], [[0, 0.955, 0.86], [0.08, 0.935, 0.86], [0.095, 0.905, 0.86]], [[0, 0.87, 1.12], [0.05, 0.86, 1.11], [0.06, 0.845, 1.1]]], PAINT, { c: [0, 0.5, 0.7] }); S1([[[0, 0.94, 0.34], [0.068, 0.915, 0.34]], [[0, 0.955, 0.6], [0.093, 0.915, 0.6]], [[0, 0.935, 0.86], [0.093, 0.9, 0.86]], [[0, 0.86, 1.1], [0.058, 0.84, 1.09]]], BLACK, { c: [0, 1.5, 0.7] });
    S1([[[0, 1.17, 0.52], [0.07, 1.165, 0.51], [0.1, 1.13, 0.49]], [[0, 1.08, 0.6], [0.1, 1.07, 0.58], [0.125, 1.05, 0.55]], [[0, 0.98, 0.63], [0.07, 0.975, 0.61], [0.09, 0.97, 0.58]]], WHITE, { c: [0, 1.05, 0.3] }); // number board
    sb(0, 0.7, 0.3, 0.3, 0.26, 0.035, BLACK, 0.01);
    // bars, crossbar pad, grips, levers
    T([[-0.4, 1.17, 0.3], [-0.24, 1.17, 0.36], [-0.09, 1.09, 0.45], [0.09, 1.09, 0.45], [0.24, 1.17, 0.36], [0.4, 1.17, 0.3]], 0.0125, ALLOY); T([[-0.18, 1.145, 0.39], [0.18, 1.145, 0.39]], 0.024, REDPAINT); bothSides(s => { T([[s * 0.28, 1.17, 0.345], [s * 0.41, 1.17, 0.295]], 0.018, BLACK); T([[s * 0.24, 1.165, 0.375], [s * 0.38, 1.16, 0.36]], 0.006, STEEL); });
    // header pipe loops out of the head, down the right side and up to the can
    T([[-0.02, 0.77, 0.16], [-0.05, 0.72, 0.29], [-0.13, 0.55, 0.29], [-0.155, 0.52, 0.12], [-0.16, 0.66, -0.12], [-0.155, 0.76, -0.3]], 0.021, TITAN, { sub: 5 }); can([-0.155, 0.75, -0.28], [-0.165, 0.9, -0.82], 0.05, ALLOY);
    chain(-0.16, 0.46, 0.035, -0.74, 0.345, 0.1, 0.072); sb(0.12, 0.35, 0.79, 0.04, 0.09, 0.06, BLACK, 0.012);
    softbox(LT, 0, 1.06, 0.612, 0.1, 0.05, 0.012, LAMP_ON, 0.005, 1); softbox(LT, 0, 1.03, -1.0, 0.07, 0.025, 0.014, TAIL_ON, 0.005, 1);
  } else {
    const S1 = (rows, col, o = {}) => shell(G, rows, col, { ...sg, ...o }), mid = [0, 0.62, 0.1];
    // nose cowl with slit headlamps, windscreen, side fairings down to the belly pan
    const N1 = [[[0, 0.865, 0.95], [0.02, 0.86, 0.95], [0.03, 0.845, 0.948], [0.025, 0.83, 0.945], [0, 0.825, 0.945]], [[0, 0.935, 0.86], [0.09, 0.92, 0.85], [0.14, 0.875, 0.83], [0.13, 0.81, 0.83], [0, 0.77, 0.85]], [[0, 0.985, 0.74], [0.12, 0.965, 0.72], [0.19, 0.9, 0.68], [0.195, 0.8, 0.66], [0.12, 0.72, 0.7]], [[0.08, 1.0, 0.58], [0.155, 0.975, 0.56], [0.215, 0.9, 0.53], [0.225, 0.8, 0.5], [0.19, 0.7, 0.52]], [[0.135, 0.985, 0.44], [0.17, 0.96, 0.43], [0.21, 0.89, 0.41], [0.22, 0.8, 0.4], [0.2, 0.72, 0.4]]], grow = N1.map(r => r.map(p => [p[0] * 1.012, p[1], p[2] + 0.005]));
    S1(N1, (u, v) => u > 1 && v > 3 ? BLACK : u > 0.25 && u < 1.8 && v > (hi ? 1.66 : 2) && v < 2.67 ? SMOKED : PAINT, { c: [0, 0.8, 0.5] });
    if (hi) shell(LT, grow, (u, v) => u > 0.5 && u < 1.75 && v > 2.33 && v < 2.67 ? LAMP_ON : null, { c: [0, 0.8, 0.5] });
    shell(GL, [[[0, 0.975, 0.77], [0.09, 0.965, 0.755], [0.15, 0.935, 0.7]], [[0, 1.085, 0.64], [0.095, 1.07, 0.62], [0.15, 1.02, 0.57]], [[0, 1.165, 0.47], [0.085, 1.15, 0.455], [0.135, 1.1, 0.42]]], WHITE, { ...sg, c: [0, 0.8, 0.4] });
    S1([[[0.215, 0.86, 0.5], [0.235, 0.76, 0.54], [0.22, 0.64, 0.56], [0.18, 0.52, 0.53], [0.14, 0.43, 0.48], [0.11, 0.4, 0.45]], [[0.21, 0.86, 0.36], [0.245, 0.75, 0.36], [0.24, 0.6, 0.36], [0.205, 0.45, 0.35], [0.15, 0.34, 0.33], [0.06, 0.3, 0.31]], [[0.19, 0.8, 0.16], [0.235, 0.71, 0.15], [0.235, 0.55, 0.14], [0.205, 0.39, 0.13], [0.14, 0.28, 0.12], [0, 0.255, 0.12]], [[0.18, 0.64, -0.02], [0.215, 0.58, -0.05], [0.215, 0.47, -0.08], [0.19, 0.35, -0.1], [0.13, 0.265, -0.11], [0, 0.24, -0.12]], [[0.17, 0.44, -0.16], [0.185, 0.42, -0.2], [0.185, 0.38, -0.24], [0.165, 0.32, -0.27], [0.11, 0.27, -0.29], [0, 0.25, -0.3]]],
      (u, v) => v > 3 ? BLACK : u > 1.0 + v * 0.12 && u < 1.9 && v > 0.9 && v < 2 && (v < 1.34 || v > 1.67) ? GAP : v > 2.3 ? WHITE : PAINT, { c: mid });
    if (hi) S1([[[0.2, 0.84, 0.48], [0.21, 0.62, 0.5], [0.13, 0.44, 0.45]], [[0.18, 0.76, 0.16], [0.215, 0.5, 0.14], [0.12, 0.29, 0.12]], [[0.16, 0.44, -0.16], [0.17, 0.37, -0.22], [0.1, 0.28, -0.28]]], BLACK, { c: mid, flip: true });
    // tank, seat, tail
    S1([[[0, 0.9, 0.38], [0.07, 0.89, 0.37], [0.105, 0.86, 0.36], [0.115, 0.81, 0.35], [0.1, 0.76, 0.34]], [[0, 0.985, 0.25], [0.11, 0.97, 0.25], [0.17, 0.92, 0.24], [0.18, 0.84, 0.23], [0.15, 0.75, 0.22]], [[0, 1.0, 0.06], [0.12, 0.985, 0.06], [0.19, 0.925, 0.05], [0.185, 0.83, 0.04], [0.14, 0.74, 0.04]], [[0, 0.94, -0.1], [0.09, 0.925, -0.1], [0.135, 0.88, -0.1], [0.13, 0.81, -0.09], [0.11, 0.74, -0.08]], [[0, 0.85, -0.18], [0.07, 0.84, -0.18], [0.1, 0.82, -0.18], [0.1, 0.78, -0.17], [0.09, 0.74, -0.16]]], PAINT, { c: [0, 0.8, 0.1] });
    placed(G, along([0, 0.995, 0.14], [0, 1, 0.08]), () => G.lathe([[0.04, 0], [0.038, 0.008], [0.026, 0.01], [0.001, 0.01]], n * 2, CHROME));
    S1([[[0, 0.845, -0.15], [0.09, 0.835, -0.15], [0.12, 0.8, -0.15]], [[0, 0.83, -0.32], [0.115, 0.82, -0.32], [0.14, 0.785, -0.32]], [[0, 0.86, -0.47], [0.1, 0.85, -0.47], [0.125, 0.82, -0.47]]], CLOTH, { c: [0, 0.6, -0.3] });
    S1([[[0.12, 0.8, -0.12], [0.14, 0.76, -0.12], [0.12, 0.7, -0.12], [0, 0.68, -0.12]], [[0.14, 0.785, -0.32], [0.155, 0.76, -0.32], [0.13, 0.71, -0.33], [0, 0.69, -0.34]], [[0.125, 0.825, -0.47], [0.145, 0.81, -0.49], [0.12, 0.76, -0.5], [0, 0.735, -0.5]], [[0.07, 0.93, -0.66], [0.09, 0.915, -0.68], [0.08, 0.875, -0.69], [0, 0.855, -0.69]], [[0.03, 0.985, -0.86], [0.04, 0.975, -0.87], [0.035, 0.955, -0.87], [0, 0.95, -0.87]]], PAINT, { c: [0, 0.8, -0.45] });
    S1([[[0, 0.875, -0.46], [0.08, 0.868, -0.46], [0.125, 0.825, -0.47]], [[0, 0.955, -0.62], [0.055, 0.95, -0.63], [0.075, 0.925, -0.65]], [[0, 0.992, -0.86], [0.02, 0.99, -0.86], [0.03, 0.985, -0.86]]], PAINT, { c: [0, 0.7, -0.6] });
    // twin-spar frame, swingarm, upside-down forks with radial calipers
    bothSides(s => {
      T([[s * 0.04, 0.84, 0.45], [s * 0.13, 0.78, 0.26], [s * 0.15, 0.64, -0.02], [s * 0.125, 0.45, -0.2]], q => 0.03 + 0.008 * Math.sin(q * Math.PI), ALLOY); T([[s * 0.12, 0.42, -0.2], [s * 0.125, 0.4, -0.42], [s * 0.115, 0.315, -0.7]], q => 0.04 - q * 0.014, ALLOY); T([[s * 0.13, 0.62, -0.08], [s * 0.1, 0.74, -0.4]], 0.012, BLACK);
      T([[s * 0.1, 0.315, 0.71], [s * 0.1, 0.56, 0.61]], 0.021, CHROME); T([[s * 0.1, 0.52, 0.625], [s * 0.1, 0.9, 0.465]], 0.028, GOLD); sb(s * 0.1, 0.315, 0.71, 0.04, 0.07, 0.07, BLACK, 0.015); sb(s * 0.092, 0.42, 0.59, 0.05, 0.12, 0.05, REDPAINT, 0.016);
      T([[s * 0.09, 0.9, 0.47], [s * 0.15, 0.905, 0.46], [s * 0.33, 0.885, 0.36]], 0.012, BLACK); T([[s * 0.2, 0.898, 0.43], [s * 0.335, 0.884, 0.357]], 0.017, BLACK); T([[s * 0.17, 0.9, 0.475], [s * 0.31, 0.88, 0.42]], 0.006, STEEL); // clip-ons, grips, levers
      T([[s * 0.17, 0.98, 0.62], [s * 0.26, 1.06, 0.56]], 0.007, BLACK); sb(s * 0.29, 1.075, 0.55, 0.13, 0.065, 0.035, PAINT, [0.05, 0.03, 0.015]); sb(s * 0.29, 1.075, 0.532, 0.115, 0.052, 0.008, CHROME, 0.003);
      T([[s * 0.14, 0.44, -0.16], [s * 0.26, 0.44, -0.17]], 0.011, STEEL); sb(s * 0.135, 0.5, -0.18, 0.01, 0.15, 0.09, GUNMETAL, 0.004); T([[s * 0.11, 0.315, -0.7], [s * 0.135, 0.315, -0.7]], 0.02, STEEL);
    });
    sb(0, 0.88, 0.475, 0.26, 0.03, 0.08, GUNMETAL, 0.012); sb(0, 0.965, 0.52, 0.15, 0.09, 0.02, GLOSS, 0.008); sb(0, 0.62, 0.42, 0.3, 0.26, 0.04, BLACK, 0.01); if (hi) for (let k = 0; k < 8; k++) softbox(G, 0, 0.52 + k * 0.028, 0.444, 0.28, 0.006, 0.004, STEEL, 0.001, 1);
    sb(0, 0.46, 0.04, 0.32, 0.28, 0.42, GUNMETAL, 0.08); sb(0, 0.64, 0.16, 0.34, 0.2, 0.2, GUNMETAL, 0.05); T([[0, 0.5, -0.24], [0, 0.72, -0.18]], 0.02, CHROME); coil([0, 0.52, -0.235], [0, 0.7, -0.185], REDPAINT);
    placed(G, along([-0.16, 0.45, -0.02], [-1, 0, 0]), () => G.lathe([[0.1, 0], [0.094, 0.03], [0.06, 0.042], [0.001, 0.044]], n * 2, ALLOY));
    mudguard(G, 0.7, 0.315, 0.338, 0.078, 0.25, 2.35, PAINT, hi); mudguard(G, -0.7, 0.315, 0.345, 0.098, 0.9, 2.3, BLACK, hi);
    // four headers gather under the engine and run to a titanium can on the right
    for (const x of hi ? [-0.12, -0.04, 0.04, 0.12] : [0]) T([[x, 0.6, 0.27], [x, 0.5, 0.37], [x * 0.9, 0.34, 0.34], [x * 0.5 - 0.02, 0.265, 0.1], [-0.05, 0.27, -0.14]], 0.018, TITAN);
    T([[-0.05, 0.27, -0.12], [-0.12, 0.28, -0.26], [-0.18, 0.36, -0.4]], 0.026, TITAN); can([-0.178, 0.35, -0.38], [-0.215, 0.53, -0.82], 0.056, TITAN);
    chain(-0.2, 0.44, 0.04, -0.7, 0.315, 0.1, 0.1); sb(0.105, 0.44, -0.44, 0.02, 0.05, 0.4, BLACK, 0.008);
    T([[0, 0.86, -0.7], [0, 0.72, -0.86]], 0.012, BLACK); placed(G, new THREE.Matrix4().makeRotationX(0.35).setPosition(0, 0.68, -0.9), () => { softbox(G, 0, 0, 0, 0.18, 0.13, 0.008, WHITE, 0.003, 1); });
    bothSides(s => { T([[s * 0.03, 0.8, -0.8], [s * 0.12, 0.8, -0.82]], 0.006, BLACK); softbox(LT, s * 0.13, 0.8, -0.83, 0.05, 0.022, 0.03, new THREE.Color(0xd9861c), 0.008, 1); });
    // ram-air mouth, light bar in the tail
    sheet(G, [[[0, 0.835, 0.955], [0, 0.79, 0.89]], [[0.07, 0.832, 0.9], [0.07, 0.785, 0.86]]], GAP, { mirror: true, c: [0, 0.82, 0.5] });
    softbox(LT, 0, 0.967, -0.876, 0.066, 0.018, 0.014, TAIL_ON, 0.005, 1);
  }
  return carGeos[key] = { g: G.build(), lights: LT.build(), glass: dirt ? null : GL.build(), tip: new THREE.Vector3(...tip) };
}
function bikeMesh(type, color) {
  const dirt = VT[type].body === 'dirt', A = bikeGeo(dirt, true), Z = bikeGeo(dirt, false), wr = dirt ? 0.345 : 0.315, g = new THREE.Group(); g.rotation.order = 'YXZ';
  const M = { g, sirens: null, wheels: [], roofY: 1.2, seatY: dirt ? 1.03 : 0.91, fit: dirt ? { lean: 0.22, hand: [0.34, 1.19, 0.31], foot: [0.21, 0.45, -0.08] } : { lean: 0.58, hand: [0.285, 0.915, 0.385], foot: [0.22, 0.46, -0.1] }, lod: [A.g, Z.g], tips: [A.tip] };
  M.bm = new THREE.Mesh(A.g, carPaint(color)); M.bm.castShadow = M.bm.receiveShadow = true; g.add(M.bm); M.lm = new THREE.Mesh(A.lights, LIGHTMAT); g.add(M.lm);
  if (A.glass) { M.glass = new THREE.Mesh(A.glass, GLASSMAT); M.glass.renderOrder = 1; g.add(M.glass); }
  for (const front of [true, false]) {
    const piv = new THREE.Group(), rims = [bikeWheelGeo(dirt, front, true), bikeWheelGeo(dirt, front, false)], w = new THREE.Mesh(rims[0], CARMAT); piv.position.set(0, wr, (front ? 1 : -1) * (dirt ? 0.755 : 0.71)); w.rotation.z = Math.PI / 2; w.castShadow = true;
    piv.add(w); g.add(piv); M.wheels.push({ piv, w, rims });
  }
  addFlames(M); return M;
}
