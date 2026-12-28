// ---------- people: sculpted bodies on a skinned skeleton ----------
// Every part is a sheet of points over (u, v), measured in metres on a person standing at the origin, arms hanging, facing +z.
// Shapes are cached per outfit cut; colours come from a small palette on each person's own material.
const PEOPLE = (() => {
  const bell = (a, s) => Math.exp(-(a / s) * (a / s)), DEG = Math.PI / 180, spow = (s, e) => Math.sign(s) * Math.pow(Math.abs(s), e);
  const hash = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  // bones: right side listed, the left twin is one lower
  const HIPS = 0, BODY = 1, HEAD = 2, ARM = 4, ELBOW = 6, LEG = 8, KNEE = 10, FOOT = 12, CURL = 14, TIP = 16;
  // palette slots
  const SKINC = 0, SHIRTC = 1, COATC = 2, PANTSC = 3, SHOEC = 4, HAIRC = 5, HATC = 6, VESTC = 7, BANDC = 8, TIEC = 9, WHITEC = 10, BLACKC = 11, SOLEC = 12, METALC = 13, PACKC = 14, PRINTC = 15;
  // surface kinds, read by the shader
  const COTTON = 0, DENIM = 1, WOOL = 2, LEATHER = 3, STRANDS = 4, CURLS = 5, FLESH = 6, EYE = 7, METAL = 8, GLOSSY = 9;
  const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

  // a sheet of points f(u, v); loop: first and last column meet; flip: other side is the outside; mirror: add the left-hand twin
  function sheetOf(P, us, vs, f, o) {
    const nu = us.length, nv = vs.length, q = [], N = new Float32Array(nu * nv * 3), at = (i, j) => q[j * nu + i], ns = o.flip ? -1 : 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) q.push(f(us[i], vs[j]));
    const poles = [];
    for (let j = 0; j < nv; j++) {
      let bad = 0;
      for (let i = 0; i < nu; i++) {
        const a = at(i ? i - 1 : o.loop ? nu - 2 : 0, j), b = at(i < nu - 1 ? i + 1 : o.loop ? 1 : i, j), c = at(i, j ? j - 1 : 0), d = at(i, j < nv - 1 ? j + 1 : j);
        const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = d[0] - c[0], by = d[1] - c[1], bz = d[2] - c[2];
        const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z), k = (j * nu + i) * 3;
        if (l < 1e-11 || Math.hypot(ax, ay, az) < 2e-4) { bad++; continue; }
        N[k] = x / l * ns; N[k + 1] = y / l * ns; N[k + 2] = z / l * ns;
      }
      if (bad) poles.push(j);
    }
    for (const j of poles) { // where a row closes to a point, take the mean direction of the next row
      const j2 = j < nv / 2 ? j + 1 : j - 1, m = [0, 0, 0]; for (let i = 0; i < nu; i++) for (let k = 0; k < 3; k++) m[k] += N[(j2 * nu + i) * 3 + k];
      const l = Math.hypot(...m) || 1; for (let i = 0; i < nu; i++) { const k = (j * nu + i) * 3; if (!N[k] && !N[k + 1] && !N[k + 2]) for (let e = 0; e < 3; e++) N[k + e] = m[e] / l; }
    }
    for (const s of o.mirror ? [1, -1] : [1]) {
      const base = P.p.length / 3;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const p = at(i, j), k = (j * nu + i) * 3, u = us[i], v = vs[j], uv = o.uv ? o.uv(u, v, p) : [0, 0], b = typeof o.bone === 'number' ? [o.bone, 1] : o.bone(p, u, v);
        P.p.push(p[0] * s, p[1], p[2]); P.n.push(N[k] * s, N[k + 1], N[k + 2]); P.u.push(uv[0], uv[1]);
        P.c.push(typeof o.slot === 'function' ? o.slot(u, v, p) : o.slot, o.shade == null ? 1 : typeof o.shade === 'function' ? o.shade(u, v, p) : o.shade, o.kind || 0);
        for (let e = 0; e < 4; e++) { const id = b[e * 2]; P.i.push(id == null ? 0 : s < 0 && id > 2 ? id - 1 : id); P.w.push(b[e * 2 + 1] || 0); }
      }
      for (let j = 0; j + 1 < nv; j++) for (let i = 0; i + 1 < nu; i++) {
        const a = base + j * nu + i, b = a + 1, c = b + nu, d = a + nu; if (o.hole && o.hole((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) continue;
        if ((s < 0) !== !!o.flip) P.x.push(a, c, b, a, d, c); else P.x.push(a, b, c, a, c, d);
      }
    }
  }
  // a round cord along points [x, y, z, radius, radius2]; closes to a point where the radius is tiny
  function cord(P, pts, seg, o) {
    const n = pts.length, ref = o.ref || [0, 1, 0], F = pts.map((p, i) => {
      const a = pts[i ? i - 1 : o.ring ? n - 2 : 0], b = pts[i < n - 1 ? i + 1 : o.ring ? 1 : i], t = vnorm(vsub(b, a)), s = vnorm(vcross(t, ref)); return [s, vcross(s, t)];
    });
    sheetOf(P, span(0, TAU, seg), pts.map((_, i) => i), (u, i) => { const p = pts[i], [s, m] = F[i], r = p[3], r2 = p[4] == null ? r : p[4], c = Math.cos(u) * r, d = Math.sin(u) * r2; return [p[0] + s[0] * c + m[0] * d, p[1] + s[1] * c + m[1] * d, p[2] + s[2] * c + m[2] * d]; }, Object.assign({ loop: true, flip: true }, o));
  }
  // a rounded box or ball
  function blob(P, c, r, e, nu, nv, o) {
    sheetOf(P, span(-Math.PI, Math.PI, nu), span(-Math.PI / 2, Math.PI / 2, nv), (u, v) => [c[0] + r[0] * spow(Math.sin(u), e) * spow(Math.cos(v), e), c[1] + r[1] * spow(Math.sin(v), e), c[2] + r[2] * spow(Math.cos(u), e) * spow(Math.cos(v), e)], Object.assign({ loop: true }, o));
  }
  // a limb: rings round a path of [x, y, z, half width, half depth]
  function limb(path) {
    const n = path.length - 1, C = [0, 1, 2, 3, 4].map(k => curve(path.map((p, i) => [i / n, p[k] || 0])));
    const yAt = y => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (C[1](m) > y) a = m; else b = m; } return a; };
    return { at: (th, s, off = 0) => {
      const tx = C[0](Math.min(1, s + 0.01)) - C[0](Math.max(0, s - 0.01)), ty = C[1](Math.min(1, s + 0.01)) - C[1](Math.max(0, s - 0.01)), l = Math.hypot(tx, ty) || 1, a = Math.sin(th) * (C[3](s) + off);
      return [C[0](s) - ty / l * a, C[1](s) + tx / l * a, C[2](s) + Math.cos(th) * (C[4](s) + off)];
    }, yAt };
  }

  // ----- measurements (metres) -----
  const TR = [ // trunk: half width, front depth, back depth by height; [man, woman]
    { W: curve([[0.78, 0.15], [0.86, 0.169], [0.93, 0.167], [1, 0.156], [1.07, 0.149], [1.16, 0.154], [1.25, 0.163], [1.34, 0.171], [1.4, 0.178], [1.45, 0.174], [1.484, 0.157], [1.508, 0.13], [1.526, 0.101], [1.541, 0.079], [1.558, 0.0635], [1.6, 0.057]]),
      F: curve([[0.78, 0.07], [0.86, 0.092], [0.95, 0.098], [1.05, 0.095], [1.15, 0.098], [1.25, 0.106], [1.34, 0.108], [1.4, 0.097], [1.45, 0.077], [1.485, 0.063], [1.515, 0.052], [1.545, 0.046]]),
      B: curve([[0.78, 0.09], [0.86, 0.112], [0.95, 0.102], [1.05, 0.087], [1.15, 0.09], [1.25, 0.1], [1.34, 0.107], [1.4, 0.105], [1.45, 0.093], [1.485, 0.081], [1.515, 0.069], [1.545, 0.06]]) },
    { W: curve([[0.78, 0.155], [0.87, 0.175], [0.95, 0.165], [1.02, 0.14], [1.09, 0.123], [1.16, 0.127], [1.25, 0.138], [1.33, 0.148], [1.39, 0.157], [1.445, 0.152], [1.478, 0.134], [1.502, 0.106], [1.521, 0.079], [1.537, 0.0605], [1.555, 0.05], [1.6, 0.047]]),
      F: curve([[0.78, 0.07], [0.87, 0.092], [0.95, 0.094], [1.05, 0.083], [1.12, 0.08], [1.2, 0.084], [1.3, 0.09], [1.38, 0.084], [1.44, 0.068], [1.48, 0.056], [1.51, 0.046], [1.545, 0.039]]),
      B: curve([[0.78, 0.09], [0.87, 0.112], [0.95, 0.098], [1.05, 0.075], [1.12, 0.073], [1.2, 0.079], [1.3, 0.087], [1.38, 0.087], [1.44, 0.079], [1.48, 0.069], [1.51, 0.059], [1.545, 0.052]]) }
  ];
  function trunk(fem) {
    const T = TR[fem];
    return (th, y, off = 0) => { // th: 0 front, +90 degrees the +x side; off: cloth standing away from the body
      const s = Math.sin(th), c = Math.cos(th), e = lerp(0.87, 0.68, smooth(1.0, 0.87, y)), x = spow(s, e) * (T.W(y) + off), k = Math.max(0.25, 1 - off * 14); let z = c > 0 ? (T.F(y) + off) * Math.pow(c, e) : -(T.B(y) + off) * Math.pow(-c, e); const a = Math.abs(x);
      if (c > 0) z += fem ? 0.029 * bell(Math.max(0, a - 0.062), 0.045) * (0.86 + 0.14 * bell(a - 0.062, 0.03)) * bell(y - 1.285, y > 1.285 ? 0.075 : 0.05) * Math.max(0.7, k) : k * (0.0095 * bell(a - 0.066, 0.045) * bell(y - 1.325, 0.045) - 0.004 * bell(x, 0.013) * bell(y - 1.32, 0.07));
      else z += k * (0.006 * bell(x, 0.022) * bell(y - 1.17, 0.16) - 0.005 * bell(a - 0.075, 0.035) * bell(y - 1.33, 0.06)) - (fem ? 0.024 : 0.018) * bell(a - 0.07, 0.052) * bell(y - 0.872, 0.058) * Math.max(0.6, k);
      return [x, y, z];
    };
  }
  const ARMP = [[0.08, 1.447, -0.004, 0.032, 0.042], [0.12, 1.444, -0.006, 0.0415, 0.05], [0.152, 1.431, -0.006, 0.047, 0.055], [0.175, 1.4, -0.005, 0.051, 0.056], [0.187, 1.36, -0.004, 0.051, 0.055], [0.19, 1.31, -0.002, 0.049, 0.053], [0.19, 1.25, 0, 0.045, 0.048], [0.189, 1.19, -0.002, 0.041, 0.043], [0.188, 1.14, 0, 0.042, 0.044], [0.188, 1.085, 0.002, 0.041, 0.043], [0.187, 1.01, 0.003, 0.034, 0.036], [0.187, 0.945, 0.003, 0.025, 0.03], [0.187, 0.898, 0.003, 0.0205, 0.0285]];
  const LEGP = [[0.082, 0.95, -0.005, 0.055, 0.065], [0.089, 0.885, -0.004, 0.076, 0.087], [0.094, 0.82, 0, 0.079, 0.088], [0.096, 0.74, 0.002, 0.075, 0.083], [0.096, 0.64, 0.004, 0.066, 0.073], [0.095, 0.54, 0.004, 0.057, 0.062], [0.094, 0.46, 0.002, 0.053, 0.057], [0.093, 0.38, -0.008, 0.053, 0.059], [0.092, 0.29, -0.013, 0.049, 0.055], [0.091, 0.18, -0.014, 0.036, 0.04], [0.09, 0.1, -0.014, 0.03, 0.036], [0.09, 0.06, -0.012, 0.031, 0.038]];
  const slim = (path, dx, k) => path.map(([x, y, z, a, b]) => [x + dx, y, z, a * k, b * k]);
  const ARMS = [limb(ARMP), limb(slim(ARMP, -0.018, 0.82))], LEGS = [limb(LEGP), limb(LEGP.map(([x, y, z, a, b]) => { const k = y > 0.8 ? 1.02 : lerp(0.88, 0.96, smooth(0.45, 0.8, y)); return [x, y, z, a * k, b * k]; }))];
  const SHX = [0.18, 0.162]; // shoulder joints
  // how much each bone moves a point
  const armB = p => { const x = Math.abs(p[0]), b = 1 - smooth(0.085, 0.165, x + Math.max(0, 1.4 - p[1]) * 0.8), e = smooth(1.21, 1.12, p[1]); return b > 0 ? [BODY, b, ARM, 1 - b] : [ARM, 1 - e, ELBOW, e]; };
  const legB = p => { const h = smooth(0.84, 0.96, p[1]), k = smooth(0.515, 0.405, p[1]), f = smooth(0.125, 0.075, p[1]); return h > 0 ? [HIPS, h, LEG, 1 - h] : k < 1 ? [LEG, 1 - k, KNEE, k] : [KNEE, 1 - f, FOOT, f]; };
  const seatB = p => { const d = smooth(0.94, 0.8, p[1]) * 0.45, r = clamp(p[0] / 0.1 * 0.5 + 0.5, 0, 1); return [HIPS, 1 - d, LEG, d * r, LEG - 1, d * (1 - r)]; };
  const trunkB = p => { if (p[1] < 0.9) return seatB(p); const t = smooth(0.9, 1.1, p[1]), n = smooth(1.5, 1.57, p[1]), a = 0.55 * smooth(0.12, 0.18, Math.abs(p[0])) * smooth(1.28, 1.4, p[1]); return a > 0 ? [BODY, 1 - a, p[0] > 0 ? ARM : ARM - 1, a] : n > 0 ? [BODY, 1 - n, HEAD, n] : [HIPS, 1 - t, BODY, t]; };
  const skirtB = p => { const d = smooth(0.95, 0.62, p[1]) * 0.8, r = clamp(p[0] / 0.16 * 0.5 + 0.5, 0, 1); return [HIPS, 1 - d, LEG, d * r, LEG - 1, d * (1 - r)]; };

  // ----- head -----
  const CROWN = 1.838, EYEX = 0.0315, EYEY = 1.7205;
  const HY = { S: curve([[1.475, 1.505], [1.515, 1.535], [1.55, 1.565], [1.578, 1.595], [1.59, 1.618], [1.601, 1.643], [1.631, 1.667], [1.65, 1.68], [1.672, 1.695], [1.7205, 1.728], [1.765, 1.766], [1.79, 1.79], [1.838, 1.838]]),
    B: curve([[1.475, 1.525], [1.515, 1.55], [1.55, 1.58], [1.578, 1.61], [1.59, 1.635], [1.601, 1.668], [1.631, 1.7], [1.65, 1.712], [1.672, 1.722], [1.7205, 1.742], [1.765, 1.77], [1.79, 1.79], [1.838, 1.838]]),
    W: curve([[1.475, 0.046], [1.515, 0.0575], [1.55, 0.0595], [1.578, 0.0585], [1.59, 0.058], [1.601, 0.0575], [1.62, 0.0622], [1.65, 0.0672], [1.69, 0.0715], [1.7205, 0.0738], [1.765, 0.0768], [1.79, 0.0735], [1.81, 0.062], [1.825, 0.045], [1.834, 0.025], [1.838, 0.0006]]),
    F: curve([[1.475, 0.034], [1.515, 0.046], [1.55, 0.05], [1.578, 0.055], [1.59, 0.071], [1.5955, 0.084], [1.601, 0.0925], [1.609, 0.0955], [1.631, 0.092], [1.65, 0.0935], [1.672, 0.094], [1.69, 0.0925], [1.7205, 0.092], [1.74, 0.0975], [1.765, 0.0985], [1.79, 0.094], [1.81, 0.083], [1.825, 0.064], [1.834, 0.036], [1.838, 0.0006]]),
    K: curve([[1.475, 0.047], [1.515, 0.061], [1.55, 0.067], [1.578, 0.071], [1.601, 0.084], [1.65, 0.09], [1.672, 0.094], [1.7205, 0.099], [1.765, 0.1005], [1.79, 0.095], [1.81, 0.08], [1.825, 0.058], [1.834, 0.032], [1.838, 0.0006]]) };
  const NOSE = curve([[1.655, 0], [1.668, 0.001], [1.672, 0.0095], [1.677, 0.0195], [1.6825, 0.0228], [1.69, 0.0205], [1.705, 0.0142], [1.7205, 0.0082], [1.734, 0.0022], [1.745, 0]]), NOSEW = curve([[1.66, 0.0105], [1.684, 0.0108], [1.7, 0.0088], [1.7205, 0.0078], [1.74, 0.012]]);
  function headAt(fem, face) {
    const r = k => hash(face * 7 + fem * 3 + 1, k) * 2 - 1, jaw = (fem ? 0.945 : 1.01) + r(1) * 0.035, nl = (fem ? 0.94 : 1.14) + r(2) * 0.14, nw = (fem ? 0.92 : 1.02) + r(3) * 0.18, lip = (fem ? 1.12 : 0.92) + r(4) * 0.25, brow = fem ? 0.0008 : 0.0034 + r(5) * 0.001, cheek = (fem ? 0.0044 : 0.003) + r(6) * 0.0012, chin = (fem ? 0.0032 : 0.005) + r(7) * 0.0012, wide = (fem ? 0.985 : 1.01) + r(8) * 0.02;
    return (th, t, feat = 1) => { // th as on the trunk; t: height on the middle of the face (rows dip towards the jaw and rise at the nape)
      const s = Math.sin(th), c = Math.cos(th), y = lerp(HY.S(t), c > 0 ? t : HY.B(t), c * c), nk = smooth(1.6, 1.57, t);
      let w = HY.W(t) * lerp(lerp(jaw, wide, smooth(1.61, 1.71, t)), fem ? 0.82 : 1, nk), x = s * w, z = c > 0 ? c * HY.F(t) * lerp(fem ? 0.965 : 1, fem ? 0.85 : 1, nk) : c * HY.K(t) * lerp(fem ? 0.965 : 1, fem ? 0.84 : 1, nk);
      if (c > 0) { const q = bell(Math.abs(th) - 0.85, 0.42) * smooth(1.672, 1.615, t) * smooth(1.58, 1.6, t); x -= Math.sign(s) * 0.0065 * q; z -= 0.0085 * q; }
      if (feat && c > 0) {
        const a = Math.abs(x), k = smooth(0, 0.3, c); let d = 0;
        d += NOSE(y) * nl * Math.exp(-Math.pow(a / (NOSEW(y) * nw), 2.3)) + 0.0088 * bell(a - 0.0132 * nw, 0.0058) * bell(y - 1.6785, 0.0064);
        d -= lerp(0.0082, 0.0118, smooth(-0.004, 0.005, y - EYEY)) * bell(a - 0.031, 0.0165) * bell(y - EYEY, 0.0125) + 0.0025 * bell(a - 0.016, 0.006) * bell(y - 1.724, 0.01);
        d += brow * bell(a - 0.027, 0.022) * bell(y - 1.7415, 0.0075) + cheek * bell(a - 0.047, 0.016) * bell(y - 1.698, 0.014) - 0.0026 * bell(a - 0.047, 0.013) * bell(y - 1.659, 0.015);
        d -= 0.0013 * bell(a - lerp(0.031, 0.019, clamp((y - 1.65) / 0.026, 0, 1)), 0.0032) * smooth(1.64, 1.65, y) * smooth(1.684, 1.672, y);
        d += 0.0032 * bell(x, 0.026) * bell(y - 1.652, 0.016) + lip * (0.0046 * bell(y - 1.6552 + 0.0012 * bell(x, 0.004), 0.0042) * bell(x, 0.0172) + 0.006 * bell(y - 1.6434, 0.0044) * bell(x, 0.0158)) - 0.0042 * bell(y - 1.6495, 0.0019) * bell(x, 0.0205);
        d += chin * bell(y - 1.611, 0.0105) * bell(x, 0.0145) - 0.0028 * bell(y - 1.6325, 0.005) * bell(x, 0.016) - 0.0011 * bell(x, 0.0028) * bell(y - 1.6635, 0.0045);
        if (!fem) d += 0.0045 * bell(y - 1.553, 0.011) * bell(x, 0.009); // adam's apple
        z += d * k; x += Math.sign(s) * 0.002 * bell(a - 0.05, 0.02) * bell(y - 1.697, 0.014) * k;
      }
      return [x, y + (fem ? 0.0065 : 0.002) * (c > 0 ? c : 0) * smooth(1.64, 1.61, t) * smooth(1.53, 1.585, t), z];
    };
  }
  const HROWS = [1.475, 1.5, 1.525, 1.55, 1.566, 1.578, 1.586, 1.592, 1.5965, 1.6015, 1.607, 1.613, 1.6195, 1.626, 1.6315, 1.6365, 1.6405, 1.6435, 1.6462, 1.6482, 1.6495, 1.6509, 1.6529, 1.6552, 1.658, 1.6612, 1.6646, 1.668, 1.6708, 1.6735, 1.6765, 1.68, 1.684, 1.689, 1.695, 1.7015, 1.708, 1.714, 1.7205, 1.7265, 1.7325, 1.7385, 1.7445, 1.752, 1.762, 1.774, 1.786, 1.798, 1.809, 1.819, 1.827, 1.833, 1.8365, CROWN];
  const HCOLS = (() => { const h = [0, 1.7, 3.5, 5.5, 7.7, 10.1, 12.7, 15.5, 18.5, 21.7, 25.1, 29, 33.5, 38.5, 44, 50, 57, 65, 74, 84, 96, 112, 132, 156, 180]; return [...h.slice(1).reverse().map(a => -a), ...h].map(a => a * DEG); })();
  const headB = p => { const n = smooth(1.49, 1.585, p[1] + Math.max(0, -p[2]) * 0.3); return [BODY, 1 - n, HEAD, n]; };
  function headGeo(P, fem, face, hi) {
    const H = headAt(fem, face), rows = hi ? HROWS : [1.475, 1.54, 1.585, 1.6015, 1.626, 1.6435, 1.6495, 1.6552, 1.671, 1.6825, 1.7, 1.7205, 1.7415, 1.77, 1.8, 1.824, CROWN], cols = hi ? HCOLS : [-180, -140, -105, -75, -50, -31, -16, -7, 0, 7, 16, 31, 50, 75, 105, 140, 180].map(a => a * DEG);
    sheetOf(P, cols, rows, H, { slot: SKINC, kind: FLESH, loop: true, bone: headB, shade: (u, t, p) => 1 - 0.3 * smooth(1.6, 1.585, t) * smooth(1.5, 1.57, t) * (0.6 + 0.4 * Math.cos(u)) - 0.12 * (p[2] > 0.04 ? bell(Math.abs(p[0]) - 0.03, 0.015) * bell(p[1] - 1.722, 0.011) : 0) });
    // ears: rim, inner fold and bowl
    const EAR = [[0.62, -0.006], [0.94, 0.004], [1, 0.0085], [0.95, 0.012], [0.84, 0.0118], [0.75, 0.0075], [0.62, 0.007], [0.5, 0.0085], [0.4, 0.004], [0.2, 0.0005], [0.001, 0.0002]], wx = 0.073 * (fem ? 0.97 : 1);
    sheetOf(P, span(0, TAU, hi ? 18 : 8), hi ? span(0, 10, 10) : [0, 2, 4, 6, 9, 10], (u, i) => {
      const [k, o] = EAR[i], a = Math.cos(u), b = Math.sin(u), lobe = b < 0 ? 0.72 : 1, back = 0.5 - a * 0.5;
      return [wx + o * (0.35 + 0.65 * back) + 0.004 * back, 1.709 + b * 0.031 * k + a * 0.004 * k, -0.008 + a * 0.0165 * lobe * k - b * 0.006 * k];
    }, { slot: SKINC, kind: FLESH, loop: true, mirror: true, flip: true, bone: HEAD, shade: (u, i) => [0.8, 0.95, 1, 1, 0.96, 0.8, 0.88, 0.95, 0.72, 0.55, 0.5][i] });
    // eyeballs under curved lids
    const e0 = H(Math.asin(EYEX / (HY.W(EYEY) * (fem ? 0.955 : 1))), EYEY, 0), R = 0.0142, E = [EYEX, EYEY, e0[2] - R - 0.0012];
    sheetOf(P, span(-1.45, 1.45, hi ? 14 : 5), span(-1.2, 1.2, hi ? 10 : 4), (a, b) => [E[0] + R * Math.sin(a) * Math.cos(b), E[1] + R * Math.sin(b), E[2] + R * Math.cos(a) * Math.cos(b)], { slot: WHITEC, kind: EYE, mirror: true, bone: HEAD, uv: (a, b) => [a, b], shade: (a, b) => 1 - 0.45 * smooth(0.05, 0.55, b) - 0.25 * smooth(0.6, 1.1, Math.abs(a)) });
    const lid = (top, open, slot, shade) => (hi ? [[0, 0.0141], [0.02, 0.0152], [0.25, 0.0156], [0.6, 0.0155], [1, 0.0142]] : [[0, 0.0143], [0.3, 0.0157], [1, 0.0145]]).forEach((_, i, L) => { if (!i) sheetOf(P, span(-1, 1, hi ? 12 : 4), span(0, L.length - 1, L.length - 1), (a, j) => {
      const edge = top * open * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a), top > 0 ? 2.4 : 2)), top > 0 ? 0.62 : 0.8) + a * 0.05, el = lerp(edge, top * 1.35, L[j][0]), az = a * 1.2, r = L[j][1];
      return [E[0] + r * Math.sin(az) * Math.cos(el), E[1] + r * Math.sin(el), E[2] + r * Math.cos(az) * Math.cos(el)];
    }, { slot, kind: FLESH, mirror: true, flip: top < 0, bone: HEAD, shade }); });
    lid(1, fem ? 0.38 : 0.34, SKINC, (a, j) => j === 0 ? 0.42 : hi && j === 1 ? (fem ? 0.5 : 0.7) : 0.94); lid(-1, 0.34, SKINC, (a, j) => j === 0 ? 0.6 : 0.93);
    if (hi) sheetOf(P, span(-0.92, 1, 14), [0, 1], (a, v) => { // lashes
      const el = (fem ? 0.38 : 0.34) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a), 2.4)), 0.62) + a * 0.05, az = a * 1.2, r = 0.0151 + v * (fem ? 0.005 : 0.0018), l = el + v * (fem ? 0.2 : 0.08);
      return [E[0] + r * Math.sin(az * (1 + v * 0.12)) * Math.cos(l), E[1] + r * Math.sin(l), E[2] + r * Math.cos(az) * Math.cos(l)];
    }, { slot: BLACKC, kind: STRANDS, mirror: true, bone: HEAD, uv: (a, v) => [a * 0.07, 1.05 - v * 0.9] });
  }

  // ----- hair: shells over the scalp whose edges dissolve into strands -----
  const LINE = curve([[0, 1.789], [18, 1.791], [33, 1.787], [46, 1.773], [58, 1.758], [70, 1.735], [78, 1.704], [84, 1.704], [90, 1.73], [97, 1.746], [112, 1.742], [124, 1.71], [136, 1.655], [152, 1.606], [168, 1.597], [180, 1.596]]);
  const away = (p, d) => { const x = p[0], y = (p[1] - 1.735) * 1.1, z = p[2] * 0.8, l = Math.hypot(x, y, z) || 1; return [p[0] + x / l * d, p[1] + y / l * d, p[2] + z / l * d]; };
  function scalp(P, H, th, o) {
    const line = o.line || (a => LINE(a)), n = o.nu || 40, m = o.nv || 14;
    sheetOf(P, span(-Math.PI, Math.PI, n), span(0, 1, m), (u, v) => { const a = Math.abs(u) / DEG, t0 = line(a), t = lerp(t0, CROWN, Math.sin(v * Math.PI / 2)); return away(H(u, t, 0), th(u, v, a)); },
      Object.assign({ slot: HAIRC, kind: STRANDS, loop: true, bone: HEAD, uv: (u, v, p) => [o.comb ? o.comb(p, u) : u * 0.09, v * (o.fade || 7) * (1 + 1.4 * smooth(75, 40, Math.abs(u) / DEG))], shade: (u, v) => 0.72 + 0.28 * smooth(0, 0.35, v) }, o));
  }
  const swept = (p, u) => { const a = Math.abs(u) / DEG; return lerp(lerp(p[0] * 0.9 + (p[1] - 1.79) * 0.45, p[2], smooth(40, 80, a)), u * 0.09, smooth(115, 150, a)); };
  const parted = (p, u) => lerp(p[2], u * 0.09, smooth(115, 150, Math.abs(u) / DEG)), tied = p => Math.atan2(p[0], (p[1] - 1.735) * 0.72 + (p[2] + 0.004) * 0.69) * 0.07; // strands run out from the parting, or back into the bun
  // hair falling behind and beside the face down to height y1
  function curtain(P, H, y1, hi, w) {
    const A = 57 * DEG;
    for (const out of [1, 0]) sheetOf(P, span(A, TAU - A, hi ? 44 : 12), span(0, 1, hi ? 14 : 5), (u, v) => {
      const a = Math.min(u, TAU - u) / DEG, y = lerp(1.8, y1 + 0.02 * Math.sin(u * 5) + 0.03 * smooth(100, 57, a), v), top = H(u > Math.PI ? u - TAU : u, clamp(y, 1.7, 1.8), 0), s = Math.sin(u), c = Math.cos(u), k = smooth(1.74, 1.6, y), lk = 0.0035 * Math.sin(u * 21 + v * 3) * v + 0.002 * Math.sin(u * 47);
      const x = lerp(top[0], s * lerp(w, w * 1.12, smooth(1.6, 1.42, y)), k), z = lerp(top[2], c > 0 ? c * 0.095 : c * lerp(0.098, 0.115, smooth(1.62, 1.45, y)), k), d = (out ? 0.015 + 0.007 * bell(a - 98, 26) : 0.006) + lk;
      const l = Math.hypot(x, z) || 1, wv = 0.005 * smooth(1.68, 1.5, y); return [x + x / l * d + wv * Math.sin(y * 34 + u * 2), y, z + z / l * d + wv * Math.sin(y * 29 + u * 3 + 1)];
    }, { slot: HAIRC, kind: STRANDS, flip: !out, uv: (u, v) => [u * 0.1, (1 - v) * 5 + (out ? 0.03 : 0)], shade: (u, v) => (out ? 1 : 0.55) * (0.8 + 0.2 * Math.sin(u * 21 + v * 3)), bone: p => { const t = smooth(1.56, 1.46, p[1]); return [HEAD, 1 - t, BODY, t]; } });
  }
  function hairGeo(P, style, fem, hat, hi) {
    const H = headAt(fem, 0), q = hi ? {} : { nu: 14, nv: 5 }, flat = hat ? (v => lerp(1, 0.25, smooth(0.15, 0.45, v))) : (() => 1), cl = (u, v) => Math.sin(u * 9 + v * 7) * 0.5 + Math.sin(u * 17 - v * 11) * 0.3 + Math.sin(u * 31 + v * 23) * 0.2;
    if (style === 'buzz') return scalp(P, H, () => 0.0022, Object.assign({ fade: 9, kind: CURLS }, q));
    if (style === 'mohawk') {
      scalp(P, H, () => 0.0015, Object.assign({ fade: 2.2 }, q)); if (hat) return;
      sheetOf(P, [-1, -0.7, 0, 0.7, 1], span(0, 1, hi ? 26 : 8), (u, s) => { const f = s < 0.5, p = H(f ? 0 : Math.PI, f ? lerp(1.793, CROWN, Math.sin(s * Math.PI)) : lerp(CROWN, 1.62, 1 - Math.sin((1 - s) * Math.PI)), 0), h = (0.05 + 0.008 * Math.sin(s * 60)) * Math.pow(Math.sin(Math.PI * clamp(s * 0.94 + 0.04, 0, 1)), 0.5) * (1 - Math.pow(Math.abs(u), 2.5)), e = away([0, p[1], p[2]], h); return [u * 0.019, e[1], e[2]]; },
        { slot: HAIRC, kind: STRANDS, flip: true, bone: HEAD, uv: (u, s) => [s * 0.3, 1 - (1 - Math.abs(u)) * 0.6 + 0.3], shade: u => 0.7 + 0.3 * (1 - Math.abs(u)) }); return;
    }
    if (style === 'puff') return scalp(P, H, (u, v, a) => { const s = smooth(0, 0.3, v); return s * (hat ? 0.032 * smooth(0.7, 0.2, v) + 0.008 : 0.05 + 0.006 * cl(u * 1.5, v * 2)) * (0.72 + 0.28 * smooth(20, 70, a)) + 0.002; }, Object.assign({ kind: CURLS, nu: 56, nv: 20, fade: 8 }, q));
    if (style === 'bun') {
      scalp(P, H, (u, v) => 0.003 + 0.0055 * smooth(0, 0.3, v) + 0.0008 * Math.sin(u * 40), Object.assign({ fade: 12, comb: tied }, q)); if (hat) return;
      return blob(P, [0, 1.822, -0.092], [0.036, 0.034, 0.033], 1, hi ? 20 : 8, hi ? 12 : 5, { slot: HAIRC, kind: STRANDS, bone: HEAD, uv: (u, v) => [v * 0.1 + u * 0.02, 2], shade: (u, v) => 0.8 + 0.2 * Math.sin(v * 9 + u * 2) });
    }
    if (style === 'long' || fem) {
      scalp(P, H, (u, v, a) => (0.0012 + lerp(0.0085, 0.0155, smooth(25, 65, a)) * smooth(0, 0.5, v) + 0.0016 * cl(u, v) * smooth(0, 0.3, v) - 0.004 * bell(u - 0.25, 0.09) * smooth(0.95, 0.4, v) * smooth(0.12, 0.35, v)) * flat(v), Object.assign({ line: a => Math.max(LINE(a), a > 50 ? 1.745 : 0), fade: 7, comb: parted }, q));
      return curtain(P, H, style === 'long' ? 1.415 : 1.6, hi, fem ? 0.079 : 0.083);
    }
    // short back and sides, longer on top and swept over
    scalp(P, H, (u, v, a) => (0.0028 + lerp(0.0045, 0.0185, smooth(0.22, 0.62, v + 0.25 * smooth(70, 20, a))) + 0.009 * bell(u - 0.35, 0.6) * bell(v - 0.2, 0.22) + 0.0032 * cl(u, v) * smooth(0.1, 0.5, v)) * flat(v), Object.assign({ nu: 44, nv: 16, fade: 11, comb: swept }, q));
  }
  function beardGeo(P, fem, face, hi) {
    const H = headAt(fem, face), top = curve([[0, 1.6695], [14, 1.668], [26, 1.656], [45, 1.653], [64, 1.664], [80, 1.69], [96, 1.7]]);
    sheetOf(P, span(-94 * DEG, 94 * DEG, hi ? 40 : 14), hi ? span(0, 1, 18) : [0, 0.25, 0.5, 0.75, 1], (u, v) => { const t = lerp(1.588, top(Math.abs(u) / DEG), v), p = H(u, t), d = (0.0035 + 0.006 * bell(u, 0.5) * bell(v - 0.25, 0.3)) * smooth(0, 0.2, v); return [p[0] * (1 + d * 6), p[1] - d * 0.8 * (1 - v), p[2] + d]; },
      { slot: HAIRC, kind: STRANDS, bone: HEAD, uv: (u, v, p) => { const m = Math.hypot(p[0] / 0.0265, (p[1] - 1.6485) / 0.0125) - 1; return [u * 0.1, Math.min(v * 6, (1 - v) * 15, m * 5, (94 - Math.abs(u) / DEG) * 0.1) * 0.9]; }, shade: 0.9 });
  }

  // ----- hats and glasses -----
  function hatGeo(P, style, hi) {
    const H = headAt(0, 0), n = hi ? 32 : 12, dome = (line, th, up, o) => sheetOf(P, span(-Math.PI, Math.PI, n), hi ? [-0.06, 0, 0.08, 0.2, 0.34, 0.5, 0.66, 0.8, 0.91, 1] : [0, 0.25, 0.55, 0.8, 1], (u, v) => {
      const a = Math.abs(u) / DEG, t = lerp(line(a), CROWN, Math.sin(Math.max(0, v) * Math.PI / 2)), p = away(H(u, t, 0), v < 0 ? th - 0.006 : th); p[1] += up * smooth(0, 0.6, v); return p; }, Object.assign({ slot: HATC, loop: true, bone: HEAD }, o));
    const flatLine = (f, b) => a => lerp(f, b, smooth(0, 180, a));
    const bill = (dir, len, y, o) => { for (const lo of [0, 1]) sheetOf(P, span(-1, 1, hi ? 16 : 6), [0, 0.5, 0.92, 1], (u, v) => { const a = u * 66 * DEG; return [Math.sin(a) * (0.089 + v * 0.006), y - 0.014 * u * u * v - v * 0.013 - lo * 0.003 * (v < 1 ? 1 : 0.4), dir * (Math.cos(a) * 0.108 + v * len * Math.pow(Math.cos(a * 1.25), 0.7))]; }, Object.assign({ slot: HATC, bone: HEAD, flip: (dir > 0) !== !!lo, shade: lo ? 0.7 : 1 }, o)); };
    if (style === 'cap' || style === 'back') { const d = style === 'cap' ? 1 : -1; dome(flatLine(d > 0 ? 1.779 : 1.785, 1.755), 0.0105, 0.012, { shade: u => 1 - 0.18 * bell(((Math.abs(u) / DEG + 30) % 60) - 30, 1.5) }); bill(d, 0.068, d > 0 ? 1.7865 : 1.783); if (hi) blob(P, [0, 1.862, -0.003], [0.007, 0.004, 0.007], 1, 8, 4, { slot: HATC, bone: HEAD }); }
    else if (style === 'beanie') { dome(flatLine(1.782, 1.735), 0.012, 0.022, { kind: WOOL, shade: u => 0.93 + 0.07 * Math.sin(u * 48) }); sheetOf(P, span(-Math.PI, Math.PI, n), [0, 0.15, 0.85, 1], (u, v) => { const p = away(H(u, lerp(flatLine(1.778, 1.728)(Math.abs(u) / DEG), 1.803, v), 0), v === 0 || v === 1 ? 0.011 : 0.0175); return p; }, { slot: HATC, kind: WOOL, loop: true, bone: HEAD, shade: u => 0.8 + 0.08 * Math.sin(u * 60) }); }
    else if (style === 'helmet') dome(a => a < 60 ? 1.778 : a < 118 ? lerp(1.778, 1.735, smooth(60, 85, a)) : 1.7, 0.027, 0.004, { kind: LEATHER });
    else if (style === 'hard') { dome(flatLine(1.786, 1.772), 0.024, 0.012, { kind: GLOSSY }); bill(1, 0.04, 1.79, { kind: GLOSSY }); cord(P, span(-0.9, 0.9, 10).map(a => [0, 1.79 + Math.cos(a * 1.2) * 0.092, Math.sin(a * 1.2) * 0.125, 0.012, 0.007]), 8, { slot: HATC, kind: GLOSSY, bone: HEAD, ref: [1, 0, 0] }); sheetOf(P, span(-Math.PI, Math.PI, n), [0, 1], (u, v) => away(H(u, 1.785, 0), 0.022 + v * 0.012), { slot: HATC, kind: GLOSSY, loop: true, flip: true, bone: HEAD }); }
    else if (style === 'peak') { // police cap: band, flared crown, glossy visor, badge
      const L = flatLine(1.786, 1.764), R = [[0, 0.008, 0], [0.4, 0.01, 0.018], [0.41, 0.011, 0.019], [0.75, 0.034, 0.045], [0.82, 0.034, 0.052], [1, -0.075, 0.058]];
      sheetOf(P, span(-Math.PI, Math.PI, n), span(0, 5, 5), (u, i) => { const p = H(u, L(Math.abs(u) / DEG), 0), l = Math.hypot(p[0], p[2]), k = (l + R[i][1]) / l; return [p[0] * k, p[1] + R[i][2] + (Math.cos(u) + 1) * 0.008 * (i > 2 ? 1 : 0), p[2] * k]; }, { slot: HATC, loop: true, bone: HEAD, shade: (u, i) => i < 2 ? 0.55 : 1 });
      bill(1, 0.045, 1.788, { slot: BLACKC, kind: GLOSSY }); blob(P, [0, 1.822, 0.118], [0.014, 0.017, 0.006], 0.8, 10, 6, { slot: METALC, kind: METAL, bone: HEAD });
    } else if (style === 'brim') {
      const L = flatLine(1.782, 1.76), R = [[0, 0.007, 0], [0.3, 0.008, 0.03], [0.6, 0.004, 0.06], [0.8, -0.006, 0.076], [0.92, -0.03, 0.079], [1, -0.072, 0.07]], ring = (u, d, h) => { const p = H(u, L(Math.abs(u) / DEG), 0), l = Math.hypot(p[0], p[2]), k = (l + d) / l; return [p[0] * k, p[1] + h, p[2] * k]; };
      sheetOf(P, span(-Math.PI, Math.PI, n), span(0, 5, 5), (u, i) => ring(u, R[i][1], R[i][2] - (i > 3 ? 0.012 * bell(Math.sin(u), 0.5) : 0)), { slot: HATC, kind: WOOL, loop: true, bone: HEAD });
      sheetOf(P, span(-Math.PI, Math.PI, n), [0, 1], (u, v) => ring(u, 0.0098, 0.002 + v * 0.026), { slot: BANDC, loop: true, bone: HEAD });
      for (const lo of [0, 1]) sheetOf(P, span(-Math.PI, Math.PI, n), [0, 0.35, 0.7, 1], (u, v) => ring(u, 0.004 + v * 0.07, 0.002 - 0.016 * v * Math.cos(u) * Math.cos(u) + 0.012 * v * v * Math.abs(Math.sin(u)) - lo * 0.003 * (1 - v)), { slot: HATC, kind: WOOL, loop: true, flip: !lo, bone: HEAD, shade: lo ? 0.65 : 1 });
    }
  }
  function glassesGeo(P, sun, hi) {
    const C = [0.0325, 1.7185, 0.0985], w = sun ? 0.0265 : 0.0235, h = sun ? 0.0205 : 0.0175, edge = a => { const x = spow(Math.cos(a), 0.75) * w, y = spow(Math.sin(a), 0.8) * h * (a > Math.PI ? 1 : 0.92); return [C[0] + x, C[1] + y, C[2] - Math.pow(Math.max(0, C[0] + x - 0.006), 2) * 4.2]; }, n = hi ? 20 : 8;
    if (sun) sheetOf(P, span(0, TAU, n), [0.001, 0.6, 1], (a, r) => { const e = edge(a); return [lerp(C[0], e[0], r), lerp(C[1], e[1], r), lerp(C[2] - 0.0015, e[2], r)]; }, { slot: BLACKC, kind: GLOSSY, loop: true, mirror: true, bone: HEAD });
    cord(P, span(0, TAU, n).map(a => [...edge(a), sun ? 0.0016 : 0.0013]), 5, { slot: BLACKC, kind: GLOSSY, ring: true, mirror: true, bone: HEAD, ref: [0, 0, 1] });
    cord(P, [[-0.009, 1.723, 0.101, 0.0014], [0, 1.7255, 0.1035, 0.0014], [0.009, 1.723, 0.101, 0.0014]], 5, { slot: BLACKC, kind: GLOSSY, bone: HEAD });
    cord(P, [[C[0] + w - 0.001, 1.7235, 0.086, 0.0016], [0.071, 1.7245, 0.062, 0.0016], [0.0785, 1.7245, 0.002, 0.0016], [0.077, 1.714, -0.018, 0.0014]], 5, { slot: BLACKC, kind: GLOSSY, mirror: true, bone: HEAD });
  }

  // ----- clothes and body -----
  const TANKTOP = curve([[0, 1.437], [22, 1.448], [38, 1.492], [54, 1.495], [70, 1.42], [90, 1.37], [110, 1.41], [126, 1.495], [142, 1.495], [158, 1.466], [180, 1.46]]);
  function bodyGeo(P, o, fem, hi) {
    const st = o.style || 'tee', T = trunk(fem), A = ARMS[fem], L = LEGS[fem], nT = hi ? 36 : 12, nL = hi ? 18 : 7, rows = (n, m) => hi ? n : m;
    const suit = st === 'suit', hood = st === 'hoodie', coat = suit || st === 'jacket', dress = st === 'dress', tank = st === 'tank', cop = !!o.badge && !o.armor && !coat, tuck = cop || coat, sleeved = coat || hood || !!o.long || !!o.badge, coatK = suit ? WOOL : o.hide ? LEATHER : COTTON;
    const full = span(-Math.PI, Math.PI, nT), crew = u => lerp(1.503, 1.546, Math.pow((1 - Math.cos(u)) / 2, 0.7)), bare = tank || dress, waves = (u, y, k) => k * (Math.sin(u * 5 + y * 26) + Math.sin(u * 9 - y * 31) * 0.7) * 0.0016;
    // skin that shows: the neck and collar bones, or shoulders and arms under straps
    sheetOf(P, full, span(bare ? 1.24 : 1.43, 1.545, rows(bare ? 16 : 7, 4)), (u, y) => { const p = T(u, y, -0.012 * smooth(1.512, 1.545, y) - (bare ? 0.008 * smooth(1.45, 1.4, y) : 0.008 * smooth(1.53, 1.49, y))); if (p[2] > 0) p[2] -= 0.0025 * bell(Math.abs(p[0]) - 0.03, 0.02) * bell(y - 1.5, 0.012); return p; }, { slot: SKINC, kind: FLESH, loop: true, bone: trunkB });
    const top = (hem, neck, off, op) => sheetOf(P, op.us || full, [-0.03, ...(hi ? [0, 0.04, 0.1, 0.18, 0.27, 0.36, 0.45, 0.54, 0.62, 0.69, 0.75, 0.81, 0.86, 0.9, 0.935, 0.97, 1] : [0, 0.2, 0.42, 0.62, 0.78, 0.9, 1])], (u, v) => {
      const y1 = neck(u), y = lerp(hem, y1, Math.max(0, v)), k = 1 - smooth(0.88, 1, v), d = lerp(op.neckOff || 0.0035, off(y), k); return v < 0 ? T(u, hem + 0.014, d - 0.008) : T(u, y, d + waves(u, y, k) * (op.wave == null ? 1 : op.wave)); }, Object.assign({ loop: !op.us, bone: trunkB, shade: (u, v, p) => (v < 0 ? 0.5 : 1) * (1 - 0.22 * bell(Math.abs(p[0]) - 0.15, 0.03) * bell(p[1] - 1.33, 0.08)) }, op));
    const ringAt = (y0, y1, off, op) => sheetOf(P, full, [0, 0.12, 0.88, 1], (u, v) => T(u, lerp(typeof y0 === 'function' ? y0(u) : y0, typeof y1 === 'function' ? y1(u) : y1, v), v === 0 || v === 1 ? off - 0.005 : off), Object.assign({ loop: true, bone: trunkB }, op));
    // a raised panel lying on the chest or back
    const patch = (u0, u1, y0, y1, off, thick, op) => sheetOf(P, [u0, ...span(u0 + (u1 - u0) * 0.03, u1 - (u1 - u0) * 0.03, hi ? 8 : 2), u1], [0, 0.04, ...(hi ? [0.35, 0.65] : []), 0.96, 1], (u, v) => T(u, lerp(y0, y1, v), off + (u === u0 || u === u1 || v === 0 || v === 1 ? 0 : thick)), Object.assign({ bone: trunkB }, op));
    const sleeve = (y1, off, op) => { const s1 = A.yAt(y1); sheetOf(P, span(0, TAU, nL), [...span(0, 1, rows(18, 6)), 1.03], (u, v) => { const s = Math.min(1, v) * s1, p = A.at(u, v > 1 ? s1 - 0.02 : s, v > 1 ? off(1) - 0.008 : off(v) + 0.0012 * Math.sin(u * 3 + v * 40) * smooth(0.1, 0.4, v)); return p; }, Object.assign({ loop: true, flip: true, mirror: true, bone: armB, uv: () => [1, 0], shade: (u, v, p) => v > 1 ? 0.45 : 1 - 0.2 * bell(Math.sin(u) + 1, 0.5) * smooth(1.2, 1.32, p[1]) }, op)); };
    const collarFold = (slot, kind, y, h, off, gap, op) => sheetOf(P, span(gap, TAU - gap, hi ? 26 : 8), hi ? [0, 0.35, 0.5, 0.62, 1] : [0, 0.5, 1], (u, v) => { const f = Math.cos(u), lift = v < 0.5 ? v * 2 * h : h - (v - 0.5) * 2 * h * (1 + 0.5 * Math.max(0, f)); return T(u, crew(u) + y + lift * 0.9 - 0.004, off + (v > 0.5 ? 0.004 + (v - 0.5) * 0.012 : 0) + lift * 0.45); }, Object.assign({ slot, kind, bone: trunkB, shade: (u, v) => v < 0.4 ? 0.7 : 1 }, op));
    const loose = fem ? y => 0.0055 + 0.012 * smooth(1.1, 0.87, y) : y => 0.0075 + 0.014 * smooth(1.25, 0.95, y);
    // tops
    if (bare) {
      const y0 = dress ? 0.94 : 0.835; top(y0, u => TANKTOP(Math.abs(u) / DEG), y => loose(y) * (dress ? 0.7 : 0.8), { slot: SHIRTC, neckOff: 0.004 });
      for (const s of [1, -1]) sheetOf(P, span(-1, 1, 4), span(0, 1, hi ? 8 : 3), (a, v) => { const u = s * lerp(44, 135, v) * DEG, y = 1.488 + 0.027 * Math.sin(v * Math.PI), p = T(u, y, 0.005); return [p[0] + a * 0.016 * s, p[1] - Math.abs(a) * 0.002 - a * 0.012 * Math.sin(v * Math.PI), p[2]]; }, { slot: SHIRTC, flip: s > 0, bone: trunkB });
    } else {
      if (coat) { // shirt front under the open coat
        top(0.94, crew, () => 0.005, { slot: SHIRTC, us: span(-1.5, 1.5, rows(18, 8)), wave: 0.5 });
        if (suit) { collarFold(WHITEC, COTTON, 0, 0.026, 0.006, 0.12, { slot: SHIRTC }); if (o.tie) { sheetOf(P, [-1, -0.8, 0, 0.8, 1], hi ? [0, 0.03, 0.2, 0.4, 0.6, 0.8, 0.9, 0.93, 0.97, 1] : [0, 0.5, 0.92, 1], (a, v) => { const y = lerp(1.02, 1.507, v), w = v > 0.92 ? lerp(0.013, 0.018, (v - 0.92) / 0.08) : lerp(0.037, 0.013, v / 0.92), p = T(a * w / 0.13, y, 0.0125 + (v > 0.92 ? 0.006 : 0) - Math.abs(a) * 0.002); return [a * w * (v === 0 ? 0.2 : 1), p[1], p[2]]; }, { slot: TIEC, kind: WOOL, bone: trunkB, shade: (a, v) => v > 0.9 && v < 0.94 ? 0.6 : 1 }); } }
        const gap = suit ? curve([[0.8, 0.3], [0.95, 0.1], [1.06, 0.015], [1.12, 0.04], [1.3, 0.26], [1.44, 0.46], [1.53, 0.7]]) : curve([[0.85, 0.32], [1.2, 0.3], [1.44, 0.42], [1.53, 0.6]]), cOff = y => (suit ? 0.0125 : 0.017) + loose(y) * 0.55, hem = suit ? 0.79 : 0.87;
        sheetOf(P, span(0, 1, nT), [-0.03, ...(hi ? span(0, 1, 20) : span(0, 1, 7))], (w, v) => { const yb = lerp(hem, 1.53, Math.max(0, v)), g = gap(yb), u = lerp(g, TAU - g, w), y = lerp(hem, lerp(1.5, 1.536, (1 - Math.cos(u)) / 2), Math.max(0, v)), d = cOff(y) * (1 - 0.6 * smooth(0.92, 1, v)); return v < 0 ? T(u, hem + 0.014, d - 0.008) : T(u, y, d + waves(u, y, 0.8)); }, { slot: COATC, kind: coatK, bone: trunkB, shade: (w, v, p) => (v < 0 ? 0.45 : 1) * (1 - 0.25 * bell(Math.abs(p[0]) - 0.16, 0.03) * bell(p[1] - 1.33, 0.08)) });
        if (suit) for (const s of [1, -1]) sheetOf(P, [0, 0.12, 0.6, 1], hi ? span(0, 1, 12) : span(0, 1, 4), (a, v) => { const y = lerp(1.065, 1.488, v), g = gap(y), wd = (v < 0.78 ? lerp(0.02, 0.38, Math.pow(v / 0.78, 0.8)) : v < 0.84 ? 0.2 : lerp(0.36, 0.3, (v - 0.84) / 0.16)); return T(s * (g - 0.015 + a * wd), y, cOff(y) + 0.0035 + 0.002 * Math.sin(a * Math.PI)); }, { slot: COATC, kind: coatK, flip: s < 0, bone: trunkB, shade: (a, v) => (v > 0.76 && v < 0.86 ? 0.8 : 1) * (a > 0.9 ? 0.75 : 1.04) });
        collarFold(COATC, coatK, 0.002, suit ? 0.03 : 0.04, suit ? 0.009 : 0.014, suit ? 0.85 : 0.5);
        if (hi && suit) { for (const y of [0.985, 1.07]) blob(P, [0.004, y, T(0, y, cOff(y))[2] + 0.002], [0.0085, 0.0085, 0.003], 1, 8, 4, { slot: BLACKC, kind: LEATHER, bone: trunkB }); }
        for (const s of [1, -1]) patch(s > 0 ? 0.62 : -1.15, s > 0 ? 1.15 : -0.62, suit ? 0.95 : 0.98, suit ? 0.985 : 1.0, cOff(0.96), 0.0035, { slot: COATC, kind: coatK, shade: 0.85 });
        if (hi && !suit) for (const s of [1, -1]) cord(P, span(0.88, 1.5, 12).map(y => [...T(s * (gap(y) - 0.012), y, cOff(y) + 0.001), 0.0022]), 5, { slot: METALC, kind: METAL, bone: trunkB, ref: [0, 0, 1] }); // zip
      } else if (hood) {
        top(0.835, u => crew(u) + 0.004, y => 0.013 + 0.012 * smooth(1.2, 0.95, y) - 0.011 * smooth(0.89, 0.86, y), { slot: SHIRTC, neckOff: 0.012, wave: 1.7 });
        cord(P, span(8, 352, hi ? 26 : 9).map(a => { const u = a * DEG, k = (1 - Math.cos(u)) / 2, e = smooth(6, 40, Math.min(a, 360 - a)), p = T(u, crew(u) + 0.002 + 0.018 * k, 0.009 + 0.031 * k); return [...p, 0.0005 + (0.0125 + 0.02 * k) * e, 0.0005 + (0.0175 + 0.017 * k) * e]; }), hi ? 12 : 6, { slot: SHIRTC, shade: 0.92, bone: trunkB }); // hood lying on the back
        patch(-0.72, 0.72, 0.915, 1.075, 0.0215, 0.0045, { slot: SHIRTC, shade: 0.92 }); if (hi) for (const s of [1, -1]) cord(P, [[s * 0.028, 1.504, 0.087, 0.0024], [s * 0.034, 1.455, 0.114, 0.0024], [s * 0.036, 1.39, 0.133, 0.0024], [s * 0.035, 1.34, 0.141, 0.0024], [s * 0.035, 1.325, 0.142, 0.0034], [s * 0.035, 1.318, 0.142, 0.0005]], 6, { slot: WHITEC, bone: trunkB, ref: [0, 0, 1] });
      } else {
        top(tuck ? 0.95 : fem ? 0.85 : 0.83, crew, tuck ? y => 0.0075 : loose, { slot: SHIRTC, wave: tuck ? 0.6 : 1 });
        if (cop) { collarFold(SHIRTC, COTTON, 0, 0.026, 0.006, 0.16); for (const s of [1, -1]) patch(s > 0 ? 0.32 : -0.82, s > 0 ? 0.82 : -0.32, 1.235, 1.345, 0.008, 0.0025, { slot: SHIRTC, shade: 0.88 }); if (hi) for (const y of [1.05, 1.13, 1.21, 1.29, 1.37, 1.44]) blob(P, [0, y, T(0, y, 0.0085)[2]], [0.005, 0.005, 0.002], 1, 7, 3, { slot: WHITEC, bone: trunkB }); }
        else cord(P, full.map(u => [...T(u, crew(u), 0.0042), 0.0042, 0.0075]), hi ? 7 : 4, { slot: SHIRTC, ring: true, shade: 0.88, bone: trunkB }); // ribbed collar
        if (o.print) { patch(-0.5, 0.5, 1.2, 1.36, 0.008, 0.0014, { slot: PRINTC }); patch(-0.33, 0.33, 1.235, 1.325, 0.0092, 0.0014, { slot: SHIRTC }); patch(-0.2, 0.2, 1.262, 1.298, 0.0104, 0.0014, { slot: PRINTC }); }
      }
      const longC = coat ? COATC : SHIRTC, lk = coat ? coatK : COTTON;
      if (sleeved && !(cop && !o.long)) sleeve(0.922, v => (coat || hood ? 0.0115 : 0.007) + 0.004 * smooth(0.5, 0.85, v) - (hood ? 0.009 * smooth(0.93, 0.97, v) : 0), { slot: longC, kind: lk }); else sleeve(cop ? 1.21 : 1.235, v => 0.0042 + (fem ? 0.004 : 0.007) * smooth(0.3, 1, v), { slot: SHIRTC });
      if (suit) sheetOf(P, span(0, TAU, nL), [0, 1], (u, v) => A.at(u, A.yAt(lerp(0.935, 0.905, v)), 0.0075), { slot: SHIRTC, loop: true, flip: true, mirror: true, bone: ELBOW });
    }
    // arms and hands
    const s0 = bare ? 0 : A.yAt(sleeved && !(cop && !o.long) ? 0.97 : 1.29); sheetOf(P, span(0, TAU, nL), span(s0, 1, rows(bare ? 22 : 12, 5)), (u, s) => A.at(u, s), { slot: SKINC, kind: FLESH, loop: true, flip: true, mirror: true, bone: armB });
    hands(P, fem, hi);
    if (o.vest) {
      const vN = u => TANKTOP(Math.abs(u) / DEG) + (o.armor ? 0 : 0.012 * smooth(1, 0, Math.abs(u))); top(o.armor ? 1.0 : 0.9, vN, y => o.armor ? 0.03 : 0.026, { slot: VESTC, kind: o.armor ? DENIM : COTTON, neckOff: o.armor ? 0.022 : 0.017, wave: 0.6 });
      for (const s of [1, -1]) sheetOf(P, [-1, 1], span(0, 1, hi ? 8 : 3), (a, v) => { const p = T(s * lerp(46, 133, v) * DEG, 1.489 + 0.029 * Math.sin(v * Math.PI), o.armor ? 0.022 : 0.018); return [p[0] + a * 0.024 * s, p[1] - a * 0.011 * Math.sin(v * Math.PI), p[2]]; }, { slot: VESTC, flip: s > 0, bone: trunkB });
      if (o.hivis) for (const y of [1.0, 1.16]) { ringAt(y, y + 0.045, 0.029, { slot: WHITEC, kind: GLOSSY }); }
      if (o.armor) { for (const u of [-0.6, 0, 0.6]) patch(u - 0.26, u + 0.26, 1.045, 1.16, 0.03, 0.024, { slot: VESTC, kind: DENIM, shade: 0.85 }); patch(-0.62, 0.62, 1.2, 1.375, 0.03, 0.009, { slot: VESTC, kind: DENIM, shade: 1.15 }); patch(-0.4, 0.4, 1.3, 1.345, 0.039, 0.003, { slot: WHITEC }); patch(Math.PI - 0.7, Math.PI + 0.7, 1.12, 1.4, 0.03, 0.009, { slot: VESTC, kind: DENIM }); }
    }
    if (o.badge) { const p = T(0.52, 1.37, o.armor ? 0.032 : 0.011); blob(P, p, [0.019, 0.023, 0.005], 0.75, 10, 5, { slot: METALC, kind: METAL, bone: trunkB }); }
    if (o.backpack) {
      blob(P, [0, 1.235, -0.2], [0.145, 0.205, 0.08], 0.55, hi ? 24 : 10, hi ? 14 : 6, { slot: PACKC, bone: BODY }); blob(P, [0, 1.15, -0.275], [0.11, 0.09, 0.035], 0.5, hi ? 16 : 8, hi ? 8 : 4, { slot: PACKC, shade: 0.8, bone: BODY });
      for (const s of [1, -1]) sheetOf(P, [-1, 1], span(0, 1, hi ? 14 : 6), (a, v) => { const w = curve([[0, 152], [0.28, 100], [0.45, 48], [0.8, 58], [1, 118]])(v) * DEG, y = curve([[0, 1.46], [0.28, 1.508], [0.45, 1.46], [0.75, 1.2], [1, 1.1]])(v), p = T(s * w, y, 0.026); return [p[0] + a * 0.02 * s * (1 - 0.3 * bell(v - 0.28, 0.1)), p[1] - a * 0.012 * bell(v - 0.28, 0.15), p[2] + 0.001]; }, { slot: PACKC, shade: 0.75, flip: s > 0, bone: trunkB });
    }
    // below the waist
    const pk = suit ? WOOL : o.denim ? DENIM : COTTON, legsBare = dress || o.skirt;
    if (legsBare) {
      const hem = dress ? 0.5 : suit ? 0.53 : 0.56, w0 = 0.965, fl = suit ? 0.02 : dress ? 0.075 : 0.055, slot = o.skirt ? BANDC : SHIRTC, y0 = o.skirt ? 1.0 : w0;
      sheetOf(P, full, [-0.04, ...span(0, 1, rows(12, 4))], (u, v) => { const y = lerp(hem, y0, Math.max(0, v)), k = smooth(0.9, hem, y), p = T(u, Math.max(y, 0.87), 0.007 + fl * k + (suit ? 0 : 0.011 * k * Math.sin(u * 13)) - (v < 0 ? 0.01 : 0)); return [p[0], v < 0 ? hem + 0.02 : y, p[2]]; }, { slot, kind: suit ? WOOL : COTTON, loop: true, bone: skirtB, shade: (u, v) => v < 0 ? 0.4 : 1 - (suit ? 0 : 0.12 * smooth(0.6, 0, v) * (0.5 - 0.5 * Math.sin(u * 13))) });
      ringAt(y0 - 0.012, y0 + 0.018, 0.01, { slot, shade: 0.72 });
      sheetOf(P, span(0, TAU, nL), span(0, L.yAt(hem + 0.02), rows(12, 5)), (u, s) => L.at(u, s, 0.006), { slot, kind: suit ? WOOL : COTTON, loop: true, flip: true, mirror: true, bone: legB, shade: 0.9 }); // lining: a bent leg stays covered
    } else {
      const pOff = 0.0055; sheetOf(P, full, hi ? [0, 0.1, 0.2, 0.32, 0.45, 0.6, 0.75, 0.88, 1] : [0, 0.25, 0.6, 1], (u, v) => { const y = lerp(0.792, 0.995, v), k = Math.pow(smooth(-0.02, 0.3, v), 0.6), p = T(u, Math.max(0.84, y), pOff); return [p[0] * lerp(0.28, 1, k), y, p[2] * lerp(0.42, 1, k)]; }, { slot: PANTSC, kind: pk, loop: true, bone: seatB });
      const s1 = L.yAt(o.shorts ? 0.5 : o.boots ? 0.2 : 0.062), wide = fem && !suit ? 0.4 : 1;
      sheetOf(P, span(0, TAU, nL), [...span(0, 1, rows(24, 7)), 1.015], (u, v) => { const s = Math.min(1, v) * s1, y = L.at(0, s)[1], d = o.shorts ? 0.007 + 0.016 * smooth(0.8, 0.5, y) : 0.006 + wide * (0.012 * smooth(0.62, 0.42, y) + 0.012 * smooth(0.34, 0.16, y)) - (o.boots ? 0.012 * smooth(0.3, 0.22, y) : 0); const p = L.at(u, v > 1 ? s1 - 0.01 : s, v > 1 ? d - 0.008 : d + 0.0014 * Math.sin(y * 90 + u * 2) * (bell(y - 0.13, 0.07) + 0.6 * bell(y - 0.46, 0.05))); if (y < 0.12 && !o.shorts && !o.boots) p[2] += 0.004; return p; }, { slot: PANTSC, kind: pk, loop: true, flip: true, mirror: true, bone: legB, shade: (u, v, p) => (v > 1 ? 0.4 : 1) * (1 - 0.3 * bell(Math.sin(u) + 1, 0.6) * smooth(0.62, 0.82, p[1])) });
      if (tuck || tank) { ringAt(0.962, 0.998, 0.0105, { slot: BLACKC, kind: LEATHER }); blob(P, [0, 0.98, T(0, 0.98, 0.0115)[2]], [0.021, 0.0165, 0.004], 0.6, 10, 5, { slot: METALC, kind: METAL, bone: trunkB }); }
      if (cop) { blob(P, [0.182, 0.885, -0.005], [0.022, 0.085, 0.035], 0.6, 12, 8, { slot: BLACKC, kind: LEATHER, bone: HIPS }); blob(P, [0.183, 0.975, -0.012], [0.014, 0.03, 0.024], 0.6, 8, 5, { slot: BLACKC, kind: LEATHER, bone: HIPS }); for (const u of [-0.75, -1.25, 2.4]) blob(P, T(u, 0.968, 0.02), [0.024, 0.032, 0.018], 0.5, 8, 5, { slot: BLACKC, kind: LEATHER, bone: HIPS }); blob(P, T(-0.95, 1.44, 0.02), [0.017, 0.032, 0.014], 0.5, 8, 5, { slot: BLACKC, kind: LEATHER, bone: BODY }); }
    }
    if (legsBare || o.shorts) sheetOf(P, span(0, TAU, nL), span(L.yAt(legsBare ? 0.62 : 0.6), 1, rows(20, 7)), (u, s) => { const p = L.at(u, s), y = p[1]; p[2] += Math.cos(u) > 0 ? 0.004 * bell(y - 0.465, 0.03) * Math.cos(u) : 0.007 * bell(y - 0.33, 0.07) * Math.cos(u); return p; }, { slot: SKINC, kind: FLESH, loop: true, flip: true, mirror: true, bone: legB });
    shoes(P, o, fem, hi, legsBare || o.shorts);
  }
  function hands(P, fem, hi) { const n = P.p.length; handParts(P, fem, hi); for (let i = n + 1; i < P.p.length; i += 3) P.p[i] -= 0.02; }
  function handParts(P, fem, hi) {
    const dx = 0.187 - (fem ? 0.018 : 0), k = fem ? 0.88 : 1, o = { slot: SKINC, kind: FLESH, mirror: true }, wrist = p => { const t = smooth(0.846, 0.826, p[1]); return [ELBOW, 1 - t, CURL, t]; };
    if (!hi) { sheetOf(P, span(0, TAU, 7), [0, 0.3, 0.55, 0.8, 1], (u, v) => [dx - v * v * 0.014 + Math.sin(u) * [0.02, 0.016, 0.014, 0.011, 0.001][Math.round(v * 4)] * k, lerp(0.925, 0.755, v), 0.003 + Math.cos(u) * [0.028, 0.042, 0.042, 0.034, 0.001][Math.round(v * 4)] * k], Object.assign({ loop: true, flip: true, bone: wrist }, o)); cord(P, [[dx - 0.004, 0.9, 0.028, 0.012], [dx - 0.01, 0.862, 0.052, 0.011], [dx - 0.014, 0.825, 0.056, 0.001]], 5, Object.assign({ bone: ELBOW }, o)); return; }
    const TH = curve([[0, 0.0205], [0.3, 0.0165], [0.7, 0.0145], [1, 0.0085]]), WD = curve([[0, 0.0285], [0.25, 0.034], [0.6, 0.0425], [0.9, 0.0415], [1, 0.034]]);
    sheetOf(P, span(0, TAU, 14), [0, 0.12, 0.26, 0.42, 0.58, 0.74, 0.88, 0.96, 1], (u, v) => { const s = Math.sin(u), c = Math.cos(u), hollow = s < 0 ? 0.004 * bell(c, 0.6) * bell(v - 0.6, 0.3) : 0; return [dx - 0.002 * v + s * (TH(v) * k - hollow) - (s < 0 ? 0.004 * bell(c - 0.6, 0.35) * bell(v - 0.35, 0.25) : 0), lerp(0.93, 0.828 + 0.004 * c, v), 0.003 + spow(c, 0.85) * WD(v) * k]; }, Object.assign({ loop: true, flip: true, bone: p => [ELBOW, 1], shade: (u, v) => Math.sin(u) < -0.3 ? 1.06 : 1 }, o));
    [[0.0305, 0.07, 0.0088, 0.836], [0.0105, 0.079, 0.0092, 0.832], [-0.0095, 0.074, 0.0088, 0.833], [-0.0275, 0.058, 0.0078, 0.839]].forEach(([z, len, r, y0], i) => {
      const pts = []; let x = dx - 0.0025, y = y0 + 0.012, a = 0.06, zz = z * k + 0.003; const n = 10;
      for (let j = 0; j <= n; j++) { const t = j / n, joint = 1 + 0.09 * (bell(t - 0.13, 0.05) + bell(t - 0.52, 0.06) + bell(t - 0.77, 0.05)), rr = j === n ? 0.0006 : r * k * lerp(1, 0.8, t) * joint * (t > 0.93 ? 0.72 : 1); pts.push([x, y, zz, rr, rr * 0.95]); a = 0.08 + 0.42 * smooth(0.15, 0.85, t); const st = (len + 0.012) / n; x -= Math.sin(a) * st; y -= Math.cos(a) * st; zz += (z > 0 ? 0.0004 : -0.0006) * (i === 3 ? 1.5 : 1); }
      cord(P, pts, 8, Object.assign({ ref: [0, 0, 1], bone: p => { const t = smooth(0.846, 0.83, p[1]), q = smooth(0.806, 0.792, p[1]); return t < 1 ? [ELBOW, 1 - t, CURL, t] : [CURL, 1 - q, TIP, q]; }, shade: (u, j) => 1 - 0.12 * (bell(j - 5.2, 0.6) + bell(j - 7.7, 0.5)) }, o));
    });
    cord(P, [[dx - 0.002, 0.915, 0.018, 0.013], [dx - 0.007, 0.893, 0.034, 0.0155], [dx - 0.012, 0.868, 0.0475, 0.0125], [dx - 0.016, 0.852, 0.0535, 0.0105], [dx - 0.0185, 0.836, 0.0565, 0.0102], [dx - 0.021, 0.821, 0.0575, 0.009], [dx - 0.0225, 0.814, 0.0573, 0.0062], [dx - 0.023, 0.8115, 0.057, 0.0006]].map(p => [p[0], p[1], p[2] * k, p[3] * k]), 8, Object.assign({ ref: [1, 0, 0], bone: ELBOW }, o));
  }
  function shoes(P, o, fem, hi, sock) {
    const k = fem ? 0.89 : 1, zs = hi ? [-0.081, -0.078, -0.066, -0.045, -0.02, 0.005, 0.03, 0.055, 0.08, 0.105, 0.13, 0.152, 0.17, 0.182, 0.188] : [-0.081, -0.06, 0, 0.06, 0.12, 0.165, 0.188];
    const HW = curve([[-0.081, 0.012], [-0.078, 0.022], [-0.066, 0.031], [-0.03, 0.035], [0.02, 0.0365], [0.07, 0.042], [0.11, 0.0475], [0.14, 0.0455], [0.17, 0.034], [0.182, 0.022], [0.188, 0.008]]), TP = curve([[-0.081, 0.062], [-0.078, 0.09], [-0.06, 0.104], [-0.02, 0.108], [0.02, 0.106], [0.05, 0.094], [0.08, 0.08], [0.11, 0.069], [0.14, 0.06], [0.17, 0.05], [0.182, 0.043], [0.188, 0.034]]), CX = curve([[-0.08, 0.09], [0.06, 0.092], [0.13, 0.0945], [0.19, 0.088]]);
    const out = z => 0.09 + (CX(z) - 0.09) + (z + 0.01) * 0.1, turn = p => [p[0], p[1], p[2] * k - 0.004], ft = p => { const t = o.boots ? smooth(0.17, 0.1, p[1]) : 1; return [KNEE, 1 - t, FOOT, t]; }, dressy = o.style === 'suit' || (fem && o.style === 'dress'), sole = dressy ? 0.013 : 0.022, mat = dressy || o.boots ? LEATHER : COTTON;
    sheetOf(P, span(0, TAU, hi ? 16 : 7), zs, (u, z) => { const s = Math.sin(u), c = Math.cos(u), h = TP(z) - sole + 0.004, r = c > 0 ? 1 : 0; return turn([out(z) + spow(s, 0.8) * HW(z) * k * (1 - 0.3 * (r ? c * c : 0) * smooth(0.1, 0, z)), r ? sole - 0.004 + h * Math.pow(c, 0.75) : sole - 0.004, z]); }, { slot: SHOEC, kind: mat, loop: true, mirror: true, flip: true, bone: ft, shade: (u, z) => 1 - 0.15 * bell(z - 0.045, 0.02) * (Math.cos(u) > 0.3 ? 1 : 0) - (dressy ? 0 : 0.18 * bell(z - 0.135, 0.004) * (Math.cos(u) > 0.2 ? 1 : 0)) });
    sheetOf(P, span(0, TAU, hi ? 16 : 7), zs, (u, z) => { const s = Math.sin(u), c = Math.cos(u), lift = 0.012 * smooth(0.13, 0.19, z); return turn([out(z) + spow(s, 0.5) * (HW(z) * k + 0.0035), lift + (spow(c, 0.35) * 0.5 + 0.5) * (sole + (dressy ? 0.002 : 0.006)), z * 1.02]); }, { slot: dressy || o.boots ? BLACKC : SOLEC, kind: LEATHER, loop: true, mirror: true, flip: true, bone: ft, shade: u => Math.cos(u) < -0.3 ? 0.45 : 1 });
    if (hi && !dressy) for (let i = 0; i < 5; i++) { const z = 0.03 + i * 0.0165, y = TP(z) + 0.0015; cord(P, [[out(z) - 0.021, y - 0.011, z - 0.003, 0.0022], [out(z) - 0.009, y - 0.001, z, 0.0024], [out(z) + 0.009, y - 0.001, z + 0.003, 0.0024], [out(z) + 0.021, y - 0.011, z + 0.001, 0.0022]].map(p => [...turn(p), p[3]]), 5, { slot: o.boots ? BLACKC : WHITEC, mirror: true, bone: ft }); }
    if (o.boots) sheetOf(P, span(0, TAU, hi ? 14 : 7), [0.08, 0.12, 0.17, 0.215, 0.24, 0.243, 0.23], (u, y) => { const L = LEGS[fem], p = L.at(u, L.yAt(y), 0.013 + (y > 0.23 && y < 0.243 ? 0.002 : 0)); return p; }, { slot: SHOEC, kind: LEATHER, loop: true, mirror: true, bone: legB });
    else if (sock) sheetOf(P, span(0, TAU, hi ? 14 : 7), [0.06, 0.1, 0.132, 0.133], (u, y) => { const L = LEGS[fem]; return L.at(u, L.yAt(y), y > 0.1325 ? -0.002 : 0.003); }, { slot: WHITEC, loop: true, mirror: true, bone: legB });
  }

  // ----- material -----
  const VERT_HEAD = 'uniform vec3 pal[16];\nuniform float fat;\nvarying vec3 vOP;\nvarying float vKd;\nvarying vec2 vQ;\n';
  const FRAG_HEAD = `uniform vec3 iris;\nuniform vec3 pal[16];\nuniform vec4 look; // stubble, age, lip colour, brow weight\nvarying vec3 vOP;\nvarying float vKd;\nvarying vec2 vQ;
float ph(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float pn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(ph(i), ph(i + vec3(1,0,0)), f.x), mix(ph(i + vec3(0,1,0)), ph(i + vec3(1,1,0)), f.x), f.y), mix(mix(ph(i + vec3(0,0,1)), ph(i + vec3(1,0,1)), f.x), mix(ph(i + vec3(0,1,1)), ph(i + vec3(1,1,1)), f.x), f.y), f.z); }
float bl(float a, float s){ a /= s; return exp(-a * a); }
vec3 bumpBy(vec3 p, vec3 n, float h){ vec3 dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, n), r2 = cross(n, dx); float d = dot(dx, r1) * (gl_FrontFacing ? 1.0 : -1.0); return normalize(abs(d) * n - sign(d) * (dFdx(h) * r1 + dFdy(h) * r2)); }\n`;
  const FRAG_COLOR = `#include <color_fragment>
  float kd = floor(vKd + 0.5), px = abs(vOP.x), py = vOP.y, near = 1.0 - smoothstep(0.0006, 0.0022, length(fwidth(vOP))), mid = 1.0 - smoothstep(0.002, 0.007, length(fwidth(vOP))), fine = 1.0 - smoothstep(0.0003, 0.0009, length(fwidth(vOP))), pH = 0.0, pR = 0.85, pM = 0.0, skinK = 0.0;
  vec3 pc = diffuseColor.rgb;
  if (kd == 6.0) { // skin
    skinK = 1.0; pR = 0.52; float blot = pn(vOP * 70.0), grain = pn(vOP * 420.0), face = step(1.585, py) * smoothstep(0.03, 0.06, vOP.z), lum = dot(pc, vec3(0.333));
    pc *= 1.0 + 0.13 * (blot - 0.5) + 0.1 * near * (grain - 0.5);
    float flush = face * (0.5 * bl(px - 0.046, 0.02) * bl(py - 1.69, 0.018) + 0.55 * bl(px, 0.013) * bl(py - 1.682, 0.011)) + step(0.07, px) * step(1.66, py) * 0.5 + step(py, 0.86) * step(0.74, py) * step(0.12, px) * 0.35;
    pc = mix(pc, pc * vec3(1.14, 0.8, 0.76), flush * mix(0.35, 0.8, lum));
    pc *= 1.0 - face * 0.13 * bl(px - 0.03, 0.013) * bl(py - 1.7075, 0.0055);
    float lips = 0.0;
    if (face > 0.0) {
      float lw = max(0.0, 1.0 - pow(px / 0.0245, 2.0)), up = 1.6497 + 0.0086 * pow(lw, 0.62) - 0.0016 * bl(px, 0.0042), lo = 1.6497 - 0.0104 * pow(lw, 0.7), aa = max(fwidth(py) * 0.8, 0.0005);
      lips = face * step(0.001, lw) * smoothstep(-aa, aa, up - py) * smoothstep(-aa, aa, py - lo);
      vec3 lc = pc * vec3(0.94, 0.56, 0.55) + vec3(0.03, 0.0, 0.004); pc = mix(pc, lc, lips * look.z); pR = mix(pR, 0.36, lips); pH += lips * near * 0.00005 * sin(vOP.x * 2600.0 + blot * 9.0);
      pc *= 1.0 - 0.72 * face * bl(py - 1.6496 - px * px * 2.0, max(0.0009, aa)) * step(px, 0.0238) - 0.75 * face * smoothstep(1.25, 0.7, length(vec2((px - 0.0072) / 0.0038, (py - 1.6728) / 0.0021)));
      // brows, drawn as short hairs
      float bt = clamp((px - 0.0125) / 0.041, 0.0, 1.0), by = 1.7372 + 0.0062 * sin(bt * 2.35) - 0.0012 * bt, bw = mix(0.0042, 0.0016, bt * bt) * look.w, br = smoothstep(1.0, 0.45, abs(py - by) / bw) * smoothstep(0.0115, 0.016, px) * smoothstep(0.0545, 0.05, px) * step(0.05, vOP.z);
      float hairs = mix(0.75, smoothstep(0.25, 0.6, pn(vec3((px * 0.75 + py * 0.7) * 1500.0, (py - px * 0.4) * 260.0, 3.0))), near); pc = mix(pc, min(pal[5] * 0.6, pc * 0.5), br * (0.45 + 0.55 * hairs) * 0.92);
      // lines that come with age
      float ln = bl(fract((py - 1.7515) / 0.0105 + 0.05 * sin(vOP.x * 90.0)) - 0.5, 0.11) * step(1.7515, py) * smoothstep(1.785, 1.775, py) * smoothstep(0.05, 0.03, px), cr = bl(px - 0.052, 0.006) * bl(sin((py - 1.72) * 1100.0 + px * 120.0), 0.35) * bl(py - 1.72, 0.012), nl = bl(px - mix(0.032, 0.019, clamp((py - 1.645) / 0.032, 0.0, 1.0)), 0.0016) * smoothstep(1.638, 1.648, py) * smoothstep(1.682, 1.674, py);
      float ag = look.y * look.y; ln *= 0.4 + 0.9 * pn(vec3(vOP.x * 60.0, floor((py - 1.7515) / 0.0105) * 7.0, 1.0)); pH -= ag * (0.0009 * ln + 0.0007 * cr + 0.0012 * nl) + 0.0002 * nl; pc *= 1.0 - ag * (0.16 * ln + 0.14 * cr + 0.22 * nl) - 0.06 * nl; pR = mix(pR, 0.42, 0.7 * bl(px, 0.02) * step(1.67, py));
    }
    // shaved or growing beard, back to the corner of the jaw
    float bz = look.x * smoothstep(1.7, 1.672, py + 0.25 * max(0.0, 0.05 - px) - 0.35 * max(0.0, 0.05 - vOP.z)) * smoothstep(1.565, 1.6, py + 0.3 * max(0.0, 0.06 - vOP.z)) * (1.0 - lips) * smoothstep(-0.004, 0.03, vOP.z) * (1.0 - 0.6 * bl(px - 0.048, 0.014) * bl(py - 1.672, 0.014));
    pc = mix(pc, mix(pal[5], pc, 0.45) * 0.8, bz * mix(0.7, 0.35 + 0.9 * step(0.55, pn(vOP * 1500.0)), near));
    pH += near * 0.00005 * pn(vOP * 900.0) + mid * 0.0004 * blot; pc *= 1.0 - 0.09 * look.y * pn(vOP * 150.0);
  } else if (kd == 7.0) { // eye: white, iris, pupil
    float r = length(vQ) / 0.5, a = atan(vQ.y, vQ.x), fib = 0.7 + 0.6 * pn(vec3(a * 7.0, r * 3.0, 1.0)); vec3 ic = iris * fib * (1.25 - 0.75 * smoothstep(0.75, 1.0, r)) * (0.75 + 0.5 * smoothstep(0.35, 0.8, r));
    pc = mix(pc * vec3(0.93, 0.9, 0.87) * (1.0 - 0.1 * pn(vec3(vQ * 9.0, 2.0)) * vec3(0.3, 1.0, 1.0)), ic * vColor.r, smoothstep(1.03, 0.95, r)); pc *= 1.0 - 0.97 * smoothstep(0.43, 0.37, r); pR = 0.12;
  } else if (kd == 4.0 || kd == 5.0) { // hair
    float s1, s2; if (kd == 4.0) { s1 = pn(vec3(vQ.x * 1100.0, py * 14.0, vOP.z * 9.0)); s2 = pn(vec3(vQ.x * 260.0, py * 9.0, 4.0)); } else { s1 = pn(vOP * 330.0); s2 = pn(vOP * 95.0); }
    if (vQ.y < 1.0 && vQ.y < 0.04 + 0.94 * mix(s2, s1, 0.65)) discard;
    pc *= 0.88 * mix(1.0, 0.62 + 0.76 * s1, mid) * (0.9 + 0.2 * s2); pH = mid * (kd == 5.0 ? 0.0035 * s2 + 0.0012 * s1 : 0.0006 * s1 + 0.0016 * s2); pR = kd == 5.0 ? 0.8 : 0.42 + 0.2 * s1;
  } else if (kd == 8.0) { pM = 0.9; pR = 0.3; } else if (kd == 9.0) pR = 0.13;
  else { // cloth: folds gather at joints, waist and hems
    float arm = step(0.5, vQ.x), leg = step(py, 0.84);
    float gather = mix(0.75 * bl(py - 1.0, 0.09) + 0.8 * bl(length(vec2(px - 0.15, py - 1.36)), 0.07), bl(py - 1.165, 0.075) + 0.6 * bl(py - 0.945, 0.05), arm); gather = mix(gather, 0.8 * bl(py - 0.46, 0.075) + bl(py - 0.83, 0.05) + 0.9 * bl(py - 0.12, 0.07), leg);
    gather = clamp(gather, 0.0, 1.0); vec3 wp = vOP + 0.05 * vec3(pn(vOP * 8.0), pn(vOP * 8.0 + 5.0), pn(vOP * 8.0 + 11.0)); float f1 = abs(pn(wp * vec3(13.0, 7.0, 13.0)) - 0.5) * 2.0, f2 = abs(pn(wp * vec3(11.0, 34.0, 11.0) + 3.0) - 0.5) * 2.0, fd = mix(f1, f2, 0.15 + 0.7 * gather), st = kd == 3.0 ? 0.35 : kd == 2.0 ? 0.6 : 1.0;
    pH = mid * st * (0.0045 + 0.0035 * gather) * fd; pc *= mix(1.0, 0.8 + 0.32 * fd, mid * st * (0.35 + 0.5 * gather)); pc *= 0.95 + 0.1 * pn(vOP * 24.0);
    if (kd == 1.0) { float tw = sin((vOP.x + vOP.y + vOP.z) * 2300.0), sl = pn(vec3(vOP.x * 900.0, py * 60.0, vOP.z * 900.0)); pc *= 0.86 + 0.28 * sl * near + 0.05 * tw * fine; pc = mix(pc, pc * 1.45 + 0.03, leg * 0.55 * smoothstep(0.0, 0.08, vOP.z) * (bl(py - 0.66, 0.14) + 0.7 * bl(py - 0.45, 0.06))); pH += fine * 0.00018 * tw; float sm = bl(vOP.z + 0.004, 0.0016) * leg; pH -= 0.0006 * sm; pc *= 1.0 - 0.22 * sm; pR = 0.92; }
    else if (kd == 2.0) { pc *= 1.0 + near * 0.09 * (pn(vOP * 1500.0) - 0.5); pR = 0.88; }
    else if (kd == 3.0) { pH += mid * 0.0005 * pn(vOP * 240.0); pR = 0.42 + 0.15 * pn(vOP * 60.0); }
    else { pH += fine * 0.00014 * sin(vOP.x * 2100.0) * sin(py * 2100.0); pc *= 1.0 + fine * 0.05 * sin(vOP.x * 2100.0 + vOP.z * 2100.0) * sin(py * 2100.0); pR = 0.9; }
  }
  diffuseColor.rgb = pc;`;
  function dress(sh) { // shared by every person's material, so they all use one compiled program
    Object.assign(sh.uniforms, this.userData.u());
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <color_vertex>', 'vColor = pal[int(color.r + 0.5)] * color.g; vKd = color.b; vQ = uv;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vOP = position; { float b = fat * exp(-pow((position.y - 1.04) / 0.2, 2.0)), a = smoothstep(0.2, 0.14, abs(position.x)); transformed.x += b * clamp(position.x, -0.15, 0.15); transformed.z += b * position.z * a * (position.z > 0.0 ? 1.5 : 0.7); } // build: slim to heavy`);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader.replace('#include <color_fragment>', FRAG_COLOR).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = bumpBy(-vViewPosition, normal, pH);')
      // light bleeds a little through skin, so its shadows stay warm
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse += skinK * diffuseColor.rgb * vec3(0.1, 0.035, 0.02); reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.05, 0.985, 0.96), skinK);');
  }
  const pool = [], _grey = new THREE.Color();
  function newMat() {
    const m = envMat(new THREE.MeshStandardMaterial({ vertexColors: true, skinning: true, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), 0.4);
    const u = { pal: { value: Array.from({ length: 16 }, () => new THREE.Color()) }, iris: { value: new THREE.Color() }, look: { value: new THREE.Vector4() }, fat: { value: 0 } }; m.userData.u = () => u; m.onBeforeCompile = dress; return m;
  }
  const IRIS = [0x4a2c17, 0x3a2212, 0x5c3a1e, 0x6b7f4a, 0x5b86a8, 0x7a5a30, 0x2e1c10];
  function paint(m, o, fem) {
    const u = m.userData.u(), set = (i, c) => u.pal.value[i].set(c || 0), cloth = (i, c) => { const q = u.pal.value[i].set(c || 0), l = q.r * 0.3 + q.g * 0.59 + q.b * 0.11; q.lerp(_grey.setScalar(l), 0.28).multiplyScalar(0.86); }, // dyed cloth is duller than paint
      old = o.arch === 'elder', coat = o.jacket != null ? o.jacket : o.shirt, lum = u.pal.value[0].set(o.skin).getHSL({}).l;
    cloth(SHIRTC, o.style === 'suit' ? 0xe9e8e4 : o.shirt); cloth(COATC, coat); cloth(PANTSC, o.pants); cloth(SHOEC, o.shoes || 0x222222); cloth(HAIRC, o.hair); cloth(HATC, o.hat); set(VESTC, o.vest); cloth(BANDC, o.skirt || o.band || 0x1b1b1b); cloth(TIEC, o.tie); set(WHITEC, 0xe4e1da); set(BLACKC, 0x121214); set(SOLEC, o.shoes === 0xffffff || o.shoes === 0xfafafa ? 0xcfcac0 : 0xe4e0d6); set(METALC, 0xc9a44a); cloth(PACKC, o.backpack); cloth(PRINTC, o.print);
    u.iris.value.set(lum < 0.42 ? IRIS[(o.face || 0) % 2] : IRIS[(o.face * 5 + (o.hair & 7)) % IRIS.length]); u.look.value.set(fem ? 0 : o.stubble == null ? 0.3 : o.stubble, old ? 1 : o.age || 0.12, fem ? 0.85 : 0.42, fem ? 0.85 : 1.15); u.fat.value = o.fat || 0;
  }

  // ----- putting a person together -----
  const geos = {}, IDENT = new THREE.Matrix4(), SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7);
  function geo(key, fn) {
    if (geos[key]) return geos[key]; const P = { p: [], n: [], u: [], c: [], i: [], w: [], x: [] }; fn(P); const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    f('position', P.p, 3); f('normal', P.n, 3); f('uv', P.u, 2); f('color', P.c, 3); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(P.i, 4)); f('skinWeight', P.w, 4); g.setIndex(P.x); g.boundingSphere = SPHERE; return geos[key] = g;
  }
  function parts(o, fem, hi) {
    const st = o.style || 'tee', face = o.face || 0, q = fem + (hi ? 'h' : 'l'), hat = o.hatStyle || (o.hat ? 'cap' : ''), hs = o.hairStyle || (o.puff ? 'puff' : 'short'), L = [];
    const on = v => v ? 1 : 0; L.push(geo(['b', q, st, on(o.long), on(o.shorts), on(o.skirt), on(o.boots), on(o.vest), on(o.hivis), on(o.armor), on(o.backpack), on(o.badge), on(o.tie), on(o.print), on(o.denim), on(o.hide)].join('_'), P => bodyGeo(P, o, fem, hi)));
    L.push(geo('h' + q + (hi ? face : 0), P => headGeo(P, fem, hi ? face : 0, hi)));
    if (hs !== 'bald') L.push(geo('r' + q + hs + on(hat), P => hairGeo(P, hs, fem, !!hat, hi)));
    if (o.beard) L.push(geo('d' + q + (hi ? face : 0), P => beardGeo(P, fem, hi ? face : 0, hi)));
    if (hat) { const h = hat === 'cap' && o.badge && !o.armor ? 'peak' : hat; L.push(geo('t' + q[1] + h, P => hatGeo(P, h, hi))); }
    if (o.glasses) L.push(geo('g' + q[1] + o.glasses, P => glassesGeo(P, o.glasses === 'sun', hi)));
    return L;
  }
  let built = -1; // at most one detailed body is built per frame
  function make(o) {
    const fem = +(o.fem != null ? o.fem : o.style === 'dress' || !!o.skirt || !!o.puff || o.hairStyle === 'long' || o.hairStyle === 'bun');
    // rig: root (feet) > hips > [body (torso, head, arms with elbows), legs with knees and feet]
    const g = new THREE.Group(); g.rotation.order = 'YXZ'; const J = (par, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z || 0); par.add(j); return j; };
    const hips = J(g, 0, 0.92), body = J(hips, 0, 0), sx = SHX[fem], hx = 0.187 - (fem ? 0.018 : 0); body.rotation.order = 'YXZ'; const head = J(body, 0, 0.635, -0.012);
    const m = { g, hips, body, head }, BN = [hips, body, head], IV = [[0, 0.92, 0], [0, 0.92, 0], [0, 1.555, -0.012]];
    const two = (name, make1, at) => { for (const s of [-1, 1]) { const j = m[name + (s < 0 ? 'L' : 'R')] = make1(s, s < 0 ? 'L' : 'R'); BN.push(j); IV.push([at[0] * s, at[1], at[2] || 0]); } };
    two('arm', s => J(body, s * sx, 0.525), [sx, 1.445]); two('elbow', (s, k) => J(m['arm' + k], 0, -0.28), [sx, 1.165]);
    two('leg', s => J(hips, s * 0.09, 0), [0.09, 0.92]); two('knee', (s, k) => J(m['leg' + k], 0, -0.46), [0.09, 0.46]); two('foot', (s, k) => J(m['knee' + k], 0, -0.375, -0.012), [0.09, 0.085, -0.012]);
    two('curl', (s, k) => J(m['elbow' + k], s * (hx - sx), -0.349), [hx, 0.816]); two('tip', (s, k) => J(m['curl' + k], -s * 0.008, -0.037), [hx - 0.008, 0.779]);
    const skel = new THREE.Skeleton(BN, IV.map(p => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]))), mat = pool.pop() || newMat(); paint(mat, o, fem);
    const near = new THREE.Group(), far = new THREE.Group(), lod = new THREE.LOD(); near.visible = false; lod.add(near, far); g.add(lod);
    const fill = (grp, hi) => { for (const q of parts(o, fem, hi)) { const k = new THREE.SkinnedMesh(q, mat); k.castShadow = true; k.receiveShadow = true; k.bind(skel, IDENT); grp.add(k); } grp.updateMatrixWorld(true); };
    fill(far, false);
    lod.update = cam => { // detailed body close to the camera, a light one further away
      const a = lod.matrixWorld.elements, b = cam.matrixWorld.elements, d = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]), want = d < (GFX.level === 'low' ? 7 : near.visible ? 19 : 17);
      if (want && !near.children.length && (built !== renderer.info.render.frame || d < 6)) { built = renderer.info.render.frame; fill(near, true); }
      near.visible = want && near.children.length > 0; far.visible = !near.visible;
    };
    if (o.tall) g.scale.setScalar(o.tall);
    m.free = () => { if (m.freed) return; m.freed = true; skel.dispose(); pool.push(mat); };
    m.grip = (l, r) => { m.curlL.rotation.z = l; m.tipL.rotation.z = l * 1.2; m.curlR.rotation.z = -r; m.tipR.rotation.z = -r * 1.2; }; // close the fingers: 0 flat, 1.4 a fist
    m.palm = [sx + 0.026 - hx, -0.352, 0.006]; g.userData.rig = true; m.fem = !!fem; m.grip(0.3, 0.3); return m;
  }
  return { make, parts, geos };
})();
const charMesh = o => PEOPLE.make(o);
