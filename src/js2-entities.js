// ---------- vehicles ----------
const VT = {
  compact: { name: 'Brio Hatch', L: 3.9, W: 1.8, H: 1.5, acc: 15, top: 37, grip: 9, steer: 0.62, mass: 0.9, hp: 700, body: 'hatch', colors: [0xe74c3c, 0xf1c40f, 0x2ecc71, 0x3498db, 0xecf0f1, 0x9b59b6, 0xff8c69] },
  sedan: { name: 'Calloway Sedan', L: 4.7, W: 1.95, H: 1.5, acc: 16, top: 43, grip: 9, steer: 0.56, mass: 1.1, hp: 850, body: 'sedan', colors: [0x2c3e50, 0xbdc3c7, 0x7f8c8d, 0x8e2b2b, 0x1e5d8c, 0xf5f5f0, 0x355e3b] },
  sports: { name: 'Kestrel R', L: 4.5, W: 2.0, H: 1.2, acc: 27, top: 66, grip: 11, steer: 0.58, mass: 1.0, hp: 650, body: 'sports', colors: [0xff3b1f, 0xffd400, 0x0fbf8f, 0x151515, 0xff5ec4, 0x2a6cff] },
  van: { name: 'Mule Van', L: 5.4, W: 2.15, H: 2.4, acc: 11, top: 32, grip: 8, steer: 0.5, mass: 1.8, hp: 1200, body: 'van', colors: [0xf2f2f2, 0xc9c9c9, 0x2d6a4f, 0x9c6644] },
  pickup: { name: 'Ridgeback', L: 5.0, W: 2.05, H: 1.75, acc: 15, top: 40, grip: 8.5, steer: 0.52, mass: 1.4, hp: 1000, body: 'pickup', colors: [0x8b2e2e, 0x2f4f4f, 0xd2b48c, 0x1c1c1c, 0x4a6fa5] },
  taxi: { name: 'Sunline Cab', L: 4.7, W: 1.95, H: 1.5, acc: 16, top: 43, grip: 9, steer: 0.56, mass: 1.1, hp: 850, body: 'taxi', colors: [0xffc928] },
  police: { name: 'Patrol Interceptor', L: 4.9, W: 2.0, H: 1.5, acc: 23, top: 58, grip: 10.5, steer: 0.57, mass: 1.3, hp: 1100, body: 'police', colors: [0x1a1d24] },
};
const TRAFFIC_MIX = ['compact', 'compact', 'compact', 'sedan', 'sedan', 'sedan', 'sedan', 'pickup', 'pickup', 'van', 'taxi', 'taxi', 'sports'];
const BOX = new THREE.BoxGeometry(1, 1, 1);
// wheel (axis = y): turned tyre with a tread groove, polished lip, brake disc, five twin spokes, hub and nuts
const WHEEL = (() => {
  const G = new Geo(), rub = C(0x17171a), groove = C(0x0a0a0b), lip = C(0xd4d8dc), dark = C(0x1d1f22), spoke = C(0xbcc1c7);
  G.lathe([[0.238, -0.12], [0.3, -0.134], [0.342, -0.118], [0.36, -0.075], [0.36, -0.018, groove], [0.348, -0.012, groove], [0.348, 0.012, groove], [0.36, 0.018], [0.36, 0.075], [0.342, 0.118], [0.3, 0.134], [0.238, 0.12]], 22, rub);
  for (const s of [-1, 1]) {
    G.lathe([[0.24, s * 0.122], [0.236, s * 0.13], [0.222, s * 0.128], [0.212, s * 0.1], [0.205, s * 0.03, dark]], 22, lip);
    G.lathe([[0.17, s * 0.045], [0.165, s * 0.05], [0.06, s * 0.05]], 18, C(0x7d8288)); // brake disc
    G.lathe([[0.062, s * 0.09], [0.055, s * 0.122], [0.03, s * 0.13], [0.001, s * 0.13]], 10, spoke); // hub cap
    for (let k = 0; k < 5; k++) {
      const a = k * TAU / 5, c = Math.cos(a), d = Math.sin(a), P = (r, o, y) => [c * r - d * o, y, d * r + c * o], n = [0, s, 0];
      for (const o of [-0.03, 0.03]) { // spokes dish inwards
        const q = [P(0.045, o * 0.7 - 0.014, s * 0.118), P(0.045, o * 0.7 + 0.014, s * 0.118), P(0.224, o * 1.7 + 0.017, s * 0.1), P(0.224, o * 1.7 - 0.017, s * 0.1)], w = q.map(v => [v[0], v[1] - s * 0.03, v[2]]);
        G.quadN(...q, spoke, n, n, n, n); for (const [u, v] of [[0, 3], [1, 2]]) { const m = [(u ? -d : d), 0, (u ? c : -c)]; G.quadN(q[u], q[v], w[v], w[u], spoke, m, m, m, m); }
      }
      G.cyl(P(0.075, 0.045, 0)[0], s > 0 ? 0.1 : -0.124, P(0.075, 0.045, 0)[2], 0.011, 0.011, 0.024, 6, lip, lip); // wheel nut
    }
  }
  G.lathe([[0.206, -0.03], [0.206, 0.03]], 18, dark);
  return G.build();
})();
const WHEELMAT = envMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.4 }), 0.8);
// side profiles of the cars built as shells: heights above the wheel centre, z as a fraction of the length
// nose = bonnet front edge, hood/deck = [z, y] where the windscreen / rear window meet the body, roof = [front z, rear z, height]
const SED = { nose: 0.42, hood: [0.18, 0.6], deck: [-0.3, 0.62], tail: 0.6, roof: [0.0, -0.2, 1.12], doors: 4 };
const SHELLS = {
  sedan: SED, taxi: SED, police: SED,
  hatch: { nose: 0.45, hood: [0.22, 0.62], deck: [-0.47, 0.66], tail: 0.66, roof: [0.02, -0.4, 1.15], doors: 2 },
  sports: { nose: 0.3, hood: [0.1, 0.45], deck: [-0.36, 0.5], tail: 0.5, roof: [-0.06, -0.2, 0.84], doors: 2, bot: -0.1, tumble: 0.24 },
  muscle: { nose: 0.49, hood: [0.08, 0.5], deck: [-0.3, 0.5], tail: 0.5, roof: [-0.07, -0.2, 0.94], doors: 2 },
  suv: { nose: 0.78, hood: [0.27, 0.86], deck: [-0.47, 0.86], tail: 0.86, roof: [0.12, -0.45, 1.48], doors: 4, bot: 0.02, tumble: 0.16 },
  pickup: { nose: 0.62, hood: [0.22, 0.7], deck: [-0.02, 0.68], tail: 0.66, roof: [0.13, 0.0, 1.3], doors: 2 },
};
SHELLS.fed = SHELLS.suv;
function carShell(G, S, t, pc, gl, dk, part) {
  const W = t.W, L = t.L, wr = 0.36, f = L / 2, Y = v => wr + v, bot = Y(S.bot != null ? S.bot : -0.06);
  const hz = S.hood[0] * L, dz = Math.max(S.deck[0] * L, -f + 0.16), yr = Y(S.roof[2]);
  G.loft([[-f + 0.12, bot, W / 2, dk], [f - 0.14, bot, W / 2], [f, bot + 0.22, W / 2], [f - 0.03, Y(S.nose), W / 2], [f - 0.32, Y(S.nose + (S.hood[1] - S.nose) * 0.45), W / 2],
    [hz, Y(S.hood[1]), W / 2], [dz, Y(S.deck[1]), W / 2], [-f + 0.1, Y(S.tail), W / 2], [-f, Y(S.tail - 0.1), W / 2], [-f + 0.03, bot + 0.2, W / 2]], 0.1, pc, pc);
  const hb = W / 2 - 0.08, hr = W / 2 - (S.tumble || 0.2), yb = Y(Math.min(S.hood[1], S.deck[1]));
  G.loft([[dz + 0.04, Y(S.deck[1] - 0.05), hb, gl], [hz - 0.04, Y(S.hood[1] - 0.05), hb, gl], [S.roof[0] * L, yr, hr, pc], [S.roof[1] * L, yr, hr, gl]], 0.07, pc, gl);
  const belt = yb - 0.08, zm = (S.roof[0] + S.roof[1]) / 2 * L + 0.05, zs = S.doors === 4 ? [hz - 0.06, zm, dz + 0.12] : [hz - 0.06, Math.min(zm, dz + 0.45)];
  const hdl = C(0x9a9ea3);
  for (const s of [-1, 1]) {
    for (const z of zs) part(dk, 0.01, belt - bot - 0.16, 0.012, s * (W / 2 + 0.003), (belt + bot + 0.16) / 2, z); // door shut lines
    for (let k = 1; k < zs.length; k++) part(hdl, 0.014, 0.035, 0.13, s * (W / 2 + 0.006), belt - 0.07, zs[k] + 0.16); // handles
    part(pc, 0.16, 0.09, 0.1, s * (W / 2 + 0.06), Y(S.hood[1]) + 0.08, hz - 0.1); // mirror
    if (S.doors === 4) { // blacked-out B-pillar on the side glass
      const xa = y => hb + (hr - hb) * (y - yb) / (yr - yb) + 0.006, y0 = yb + 0.02, y1 = yr - 0.08;
      G.quadN([s * xa(y0), y0, zm - 0.05], [s * xa(y0), y0, zm + 0.05], [s * xa(y1), y1, zm + 0.05], [s * xa(y1), y1, zm - 0.05], dk, [s, 0, 0], [s, 0, 0], [s, 0, 0], [s, 0, 0]);
    }
    for (const wz of [f - 0.82, -f + 0.82]) { // dark wheel arches
      const x = s * (W / 2 + 0.004); let prev = null;
      for (let k = 0; k <= 10; k++) { const a = -0.12 + k * (Math.PI + 0.24) / 10, p = [x, wr + Math.sin(a) * 0.47, wz + Math.cos(a) * 0.47]; if (prev) G.triO([x, wr, wz], prev, p, dk, [s, 0, 0]); prev = p; }
    }
  }
  part(dk, W * 0.42, 0.13, 0.05, 0, Y(S.nose) - 0.17, f); for (let k = 0; k < 3; k++) part(hdl, W * 0.41, 0.012, 0.06, 0, Y(S.nose) - 0.21 + k * 0.04, f + 0.004); // grille with bars
  for (const s of [-1, 1]) {
    part(C(0xb9bec4), 0.075, 0.075, 0.16, s * W * 0.3, bot + 0.03, -f + 0.02); part(C(0x0c0c0d), 0.05, 0.05, 0.02, s * W * 0.3, bot + 0.03, -f - 0.062); // exhaust tips
    part(dk, 0.2, 0.09, 0.05, s * W * 0.36, bot + 0.2, f - 0.02); part(C(0xe9e4d4), 0.09, 0.05, 0.05, s * W * 0.36, bot + 0.2, f - 0.008); // fog lamps
    G.quadN([s * 0.06, Y(S.hood[1]) + 0.02, hz - 0.02], [s * 0.6, Y(S.hood[1]) + 0.045, hz - 0.03], [s * 0.6, Y(S.hood[1]) + 0.06, hz - 0.055], [s * 0.06, Y(S.hood[1]) + 0.035, hz - 0.045], dk, [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]); // wipers
    part(dk, 0.03, 0.09, L - 2.75, s * (W / 2 + 0.004), bot + 0.05, 0); // sill
  }
  part(pc, 0.035, 0.09, 0.17, 0, yr + 0.035, S.roof[1] * L + 0.12); // aerial fin
  part(dk, W * 0.9, 0.1, 0.1, 0, bot + 0.07, f - 0.04); part(dk, W * 0.9, 0.1, 0.1, 0, bot + 0.07, -f + 0.05); // lower lips
  const pl = C(0xeeeeea); part(pl, 0.4, 0.1, 0.02, 0, bot + 0.18, f + 0.01); part(pl, 0.4, 0.1, 0.02, 0, Y(S.tail) - 0.3, -f - 0.01); // plates
}
const lightYOf = (t, wr) => SHELLS[t.body] ? [wr + SHELLS[t.body].nose - 0.08, wr + SHELLS[t.body].tail - 0.17] : [t.lightY || (t.body === 'van' ? wr + 0.7 : wr + 0.4), t.lightY || (t.body === 'van' ? wr + 0.7 : wr + 0.4)];
// car paint in two layers: metallic flakes glitter in the base coat, under a smooth clear coat with a hint of orange peel. Black trim gets neither
const CARMAT = envMat(new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04 }), 1.0);
CARMAT.onBeforeCompile = sh => {
  sh.vertexShader = 'varying vec3 vOP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vOP = position;');
  sh.fragmentShader = `varying vec3 vOP;
vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx) * 2.0 - 1.0; }
float carTrim;
` + sh.fragmentShader
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  { float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); carTrim = step(0.15, hi) * step(hi, 0.19) * step(hi - lo, 0.03); }
  roughnessFactor = mix(roughnessFactor, 0.62, carTrim);`)
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor *= 1.0 - carTrim;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  float flk = 1.0 - smoothstep(0.002, 0.007, length(fwidth(vOP))); // flakes are only resolved close up
  normal = normalize(normal + h33(floor(vOP * 260.0)) * 0.13 * flk * (1.0 - carTrim) * step(0.2, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));`)
    .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n  clearcoatNormal = normalize(clearcoatNormal + vec3(sin(vOP.y * 31.0 + vOP.z * 17.0), sin(vOP.z * 27.0 + vOP.x * 13.0), 0.0) * 0.004);')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.clearcoat *= 1.0 - 0.85 * carTrim;');
};
const WRECKMAT = new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 1, metalness: 0.2 });
const LIGHTMAT = new THREE.MeshBasicMaterial({ vertexColors: true });
const TIRE = new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.88, metalness: 0 });
const SIREN_R = new THREE.MeshBasicMaterial({ color: 0x550000 }), SIREN_B = new THREE.MeshBasicMaterial({ color: 0x000055 });
const geoCache = {};
function cgeo(key, fn) { if (!geoCache[key]) { const g = new Geo(); fn(g); geoCache[key] = g.build(); } return geoCache[key]; }
function carMesh(type, color) {
  if (VT[type].bike) return bikeMesh(type, color);
  if (VT[type].heli) return heliVMesh(type, color);
  if (VT[type].ski) return skiMesh(type, color);
  if (VT[type].tank) return tankMesh(type, color);
  const t = VT[type], W = t.W, L = t.L, wr = 0.36;
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  let roofY = wr + 1.12;
  const body = cgeo('car' + type + color, G => {
    const pc = C(color), gl = C(0x1a2633), dk = C(0x2a2a2e);
    const part = (col, sx, sy, sz, x, y, z) => G.box(x - sx / 2, y - sy / 2, z - sz / 2, x + sx / 2, y + sy / 2, z + sz / 2, col, { bottom: true, soft: Math.min(sx, sy, sz) >= 0.3 ? 0.09 : Math.min(sx, sy, sz) >= 0.075 ? 0.03 : 0 });
    const S = SHELLS[t.body];
    if (S) carShell(G, S, t, pc, t.body === 'fed' ? C(0x0b0d10) : gl, dk, part);
    switch (t.body) {
      case 'sports': // rear wing
        part(pc, W * 0.92, 0.06, 0.42, 0, wr + 0.82, -L / 2 + 0.25);
        part(dk, 0.08, 0.3, 0.1, -W * 0.3, wr + 0.66, -L / 2 + 0.25); part(dk, 0.08, 0.3, 0.1, W * 0.3, wr + 0.66, -L / 2 + 0.25); break;
      case 'muscle': {
        const st = (color === 0xe8e8e8 || color === 0xffc400) ? C(0x111111) : C(0xf4f4f4);
        part(dk, W * 0.34, 0.12, L * 0.22, 0, wr + 0.55, L * 0.24); // hood scoop
        part(st, 0.2, 0.02, L * 0.98, -0.2, wr + 0.505, 0); part(st, 0.2, 0.02, L * 0.98, 0.2, wr + 0.505, 0);
        part(dk, W * 0.9, 0.06, 0.32, 0, wr + 0.53, -L / 2 + 0.22); break; // ducktail
      }
      case 'suv': case 'fed':
        part(dk, 0.06, 0.07, L * 0.5, -W * 0.36, wr + 1.52, -L * 0.1); part(dk, 0.06, 0.07, L * 0.5, W * 0.36, wr + 1.52, -L * 0.1); // roof rails
        part(t.body === 'fed' ? C(0x9aa0a8) : dk, W * 0.66, 0.3, 0.08, 0, wr + 0.56, L / 2 + 0.02);
        part(dk, W + 0.04, 0.2, L * 0.98, 0, wr + 0.12, 0); break; // cladding
      case 'van':
        part(pc, W, 1.85, L * 0.74, 0, wr + 1.05, -L * 0.13); part(pc, W, 1.0, L * 0.27, 0, wr + 0.62, L * 0.365);
        part(gl, W * 0.94, 0.66, L * 0.2, 0, wr + 1.36, L * 0.33);
        part(C(0x2f7bff), W + 0.02, 0.22, L * 0.6, 0, wr + 1.2, -L * 0.16); break;
      case 'pickup': // bed walls and tailgate
        part(pc, 0.1, 0.42, L * 0.42, -W / 2 + 0.05, wr + 0.84, -L * 0.27); part(pc, 0.1, 0.42, L * 0.42, W / 2 - 0.05, wr + 0.84, -L * 0.27);
        part(pc, W, 0.42, 0.1, 0, wr + 0.84, -L / 2 + 0.05); break;
      default:
        if (!S) extraBody(t, part, pc, gl, dk, W, L, wr, color);
    }
    if (t.body === 'police') { part(C(0xf4f4f4), W + 0.02, 0.34, L * 0.42, 0, wr + 0.34, 0); part(C(0x2a2a2e), 0.9, 0.08, 0.36, 0, wr + 1.17, -L * 0.05); }
    if (t.body === 'taxi') { part(C(0xfff2b0), 0.8, 0.24, 0.34, 0, wr + 1.25, -L * 0.06); for (let k = 0; k < 8; k++) part(k % 2 ? C(0x111111) : C(0xffffff), W + 0.03, 0.1, L * 0.06, 0, wr + 0.5, -L * 0.24 + k * L * 0.06); }
    if (!S) { part(dk, W, 0.18, 0.14, 0, wr + 0.05, L / 2 + 0.02); part(dk, W, 0.18, 0.14, 0, wr + 0.05, -L / 2 - 0.02); }
    else for (let i = 0; i < G.p.length; i += 3) { const e = smooth(0.8, 1.02, Math.abs(G.p[i + 2]) / (L / 2)); G.p[i] *= 1 - 0.075 * e; if (Math.abs(G.n[i]) > 0.6) { G.n[i + 2] += Math.sign(G.p[i + 2]) * 0.3 * e; } } // seen from above, nose and tail draw in
  });
  const lights = cgeo('lt' + type, G => {
    const hc = C(0xfff3c4), tc = C(0xd4202a);
    const [yy, yt] = lightYOf(t, wr);
    for (const s of [-1, 1]) {
      G.box(s * W * 0.31 - 0.21, yy - 0.06, L / 2 - 0.04, s * W * 0.31 + 0.21, yy + 0.06, L / 2 + 0.03, hc);
      G.box(s * W * 0.32 - 0.2, yt - 0.06, -L / 2 - 0.03, s * W * 0.32 + 0.2, yt + 0.06, -L / 2 + 0.04, tc);
    }
  });
  if (t.body === 'sports') roofY = wr + 0.82; else if (t.body === 'van') roofY = wr + 1.98; else if (t.body === 'pickup') roofY = wr + 1.3;
  const xr = extraRoofY(t, wr); if (xr) roofY = xr;
  const bm = new THREE.Mesh(body, CARMAT); bm.castShadow = true; bm.receiveShadow = true; g.add(bm);
  const lm = new THREE.Mesh(lights, LIGHTMAT); g.add(lm);
  const beamG = new THREE.Group(); lm.add(beamG); // beams hide with the lights when a car is wrecked
  for (const s of [-1, 1]) { const b = new THREE.Mesh(BEAM_GEO, BEAM_MAT); b.position.set(s * W * 0.31, lightYOf(t, wr)[0], L / 2 + 0.05); b.rotation.x = 0.07; b.renderOrder = 3; beamG.add(b); }
  let sirens = null;
  if (t.siren) {
    const r = new THREE.Mesh(BOX, SIREN_R), b = new THREE.Mesh(BOX, SIREN_B);
    r.scale.set(0.46, 0.14, 0.3); b.scale.set(0.46, 0.14, 0.3);
    r.position.set(-0.26, wr + 1.27, -L * 0.05); b.position.set(0.26, wr + 1.27, -L * 0.05);
    if (t.body === 'fed') { r.scale.set(0.3, 0.1, 0.06); b.scale.set(0.3, 0.1, 0.06); r.position.set(-0.32, wr + 0.56, L / 2 + 0.07); b.position.set(0.32, wr + 0.56, L / 2 + 0.07); }
    g.add(r, b); sirens = [r, b];
  }
  const wheels = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const piv = new THREE.Group(); piv.position.set(sx * (W / 2 - 0.11), wr, sz * (L / 2 - 0.82));
    const w = new THREE.Mesh(WHEEL, WHEELMAT); w.rotation.z = Math.PI / 2; w.castShadow = true;
    piv.add(w); g.add(piv); wheels.push({ piv, w });
  }
  const M = { g, bm, lm, sirens, wheels, roofY, beamG };
  addCarStreaks(M, t);
  return M;
}

const vehicles = [];
function spawnVehicle(type, x, z, h, color, opts) {
  opts = opts || {};
  const t = VT[type]; if (color == null) color = pick(t.colors);
  const m = carMesh(type, color);
  const v = {
    type, t, m, x, z, y: heightAt(x, z), vy: 0, h, vx: 0, vz: 0, vf: 0, steerA: 0, steerIn: 0, thr: 0, brk: 0, hb: false, hold: false,
    hp: t.hp, wreck: false, fire: 0, driver: null, ai: null, air: 0, pitch: 0, roll: 0, spin: 0, persist: !!opts.persist,
    siren: false, stuck: 0, lastCrime: 0, sink: 0, color, cop: !!t.siren, mil: !!t.mil, av: 0, dent: 0, frozen: false, used: false, spot: null, alarm: 0
  };
  scene.add(m.g); vehicles.push(v); syncVehicle(v, 0);
  return v;
}
function removeVehicle(v) {
  const i = vehicles.indexOf(v); if (i < 0) return;
  vehicles.splice(i, 1); scene.remove(v.m.g);
  if (v.spot) v.spot.v = null;
}
function syncVehicle(v, dt) {
  const g = v.m.g;
  if (v.m.beamG) v.m.beamG.visible = !!v.driver;
  g.position.set(v.x, v.y, v.z);
  g.rotation.set(v.pitch, v.h, v.roll);
  v.spin += v.vf * dt / 0.36;
  const nw = v.m.wheels.length, front = v.t.bike ? 1 : 2;
  for (let k = 0; k < nw; k++) {
    const wh = v.m.wheels[k];
    if (k < front) wh.piv.rotation.y = -v.steerA * 0.5;
    if (v.flying) wh.w.rotation.set(0, 0, 0); else wh.w.rotation.set(v.spin, 0, Math.PI / 2); // wheels fold flat into hover pads
  }
  if (v.m.rotor) { v.m.rotor.rotation.y = v.rotorAng || 0; v.m.trotor.rotation.x = (v.rotorAng || 0) * 1.4; }
}
function vehicleDamage(v, amt, cause) {
  if (v.wreck || amt <= 0) return;
  if (v === (player && player.vehicle) && settings.hero === 'dani') amt *= 0.65;
  if (v.missionTag) amt *= 0.5;
  if (v.t.tank) amt *= cause === 'bullet' ? 0.03 : 0.5; else if (v.type === 'armored') amt *= cause === 'bullet' ? 0.3 : 0.8;
  v.hp -= amt;
  if (v === (player && player.vehicle) && amt > 60) { cam.shake = Math.min(1, cam.shake + amt / 500); }
  if (v.hp <= 0 && !v.fire) { v.fire = 4.2; v.hp = 0; if (v.driver === 'ai' || v.driver === 'cop') bailOut(v, true); }
}
function explodeVehicle(v) {
  v.wreck = true; v.fire = 0; v.m.bm.material = WRECKMAT; v.m.lm.visible = false; if (v.m.extra) v.m.extra.forEach(m => { m.material = WRECKMAT; });
  if (v.m.sirens) v.m.sirens.forEach(s => s.visible = false);
  v.vy = 7; v.y += 0.3; v.vx *= 0.3; v.vz *= 0.3; v.persist = false;
  const inside = player.vehicle === v;
  if (inside) { exitVehicle(true); damagePlayer(70, 'boom'); }
  blast(v.x, v.y + 0.6, v.z, 9, 0.5, inside ? 'player' : 'boom', v, inside);
  if (v.cop && v.lastHitByPlayer > performance.now() - 8000) crime('copcar', v.x, v.z);
  if (v.mil && v.lastHitByPlayer > performance.now() - 8000) crime(v.t.tank ? 'tank' : 'milveh', v.x, v.z);
  if (v.missionTag) missionEvent('wrecked', v);
}

const _q = [];
function stepVehicle(v, dt) {
  const t = v.t;
  if (v.frozen) { v.vx = v.vz = v.vf = 0; syncVehicle(v, 0); return; }
  if (t.heli || v.flying) { stepHeli(v, dt); return; }
  if (t.ski) { stepJetski(v, dt); return; }
  let fx = Math.sin(v.h), fz = Math.cos(v.h);
  let vf = v.vx * fx + v.vz * fz, vl = v.vx * -fz + v.vz * fx;
  const g0 = heightAt(v.x, v.z);
  const grounded = v.y <= g0 + 0.08;
  const deep = g0 < -0.9 && v.y < WATER_Y - 0.2;
  const dead = v.wreck || deep || v.fire > 0 && v.fire < 1.2;
  if (grounded) {
    const thr = dead ? 0 : v.thr, brk = dead ? 0.25 : v.brk;
    if (thr > 0) { if (vf < -0.6) vf += 30 * thr * dt; else if (vf < t.top) vf += t.acc * thr * dt * (1 - Math.max(0, vf) / t.top * 0.55); }
    if (brk > 0) { if (vf > 0.6) vf -= 30 * brk * dt; else if (!v.hold && vf > -t.top * 0.32) vf -= t.acc * 0.65 * brk * dt; }
    const coast = (thr === 0 && brk === 0) ? 2.6 : 0.5;
    vf -= vf * 0.1 * dt + Math.sign(vf) * Math.min(Math.abs(vf), coast * dt);
    if (v.hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 7 * dt);
    if (v.hold) vf *= Math.exp(-6 * dt);
    if (g0 < 0 && v.y < WATER_Y + 0.2) { vf *= Math.exp(-2.2 * dt); vl *= Math.exp(-2 * dt); }
    const grip = (v.hb ? 1.4 : t.grip * 1.35) * (t.tank ? 1 : 1 - 0.28 * WEATHER.wet); // more planted: less sideways slide; wet roads take some grip away
    vl *= Math.exp(-grip * dt);
    // steering eases in (and snaps back faster), and the turn rate is capped by speed
    // so a tap of the key at 60 mph is a lane change, not a spin
    const want = dead ? 0 : clamp(v.steerIn, -1, 1);
    const growing = Math.abs(want) > Math.abs(v.steerA) && Math.sign(want) === Math.sign(v.steerA || want);
    v.steerA += (want - v.steerA) * Math.min(1, dt * (v.driver === 'player' ? (growing ? 4 : 9) : 7));
    const spd = Math.abs(vf), u = Math.min(1, spd / 35);
    const cap = t.bike ? lerp(2.5, 1.05, u) : t.mass >= 1.4 ? lerp(1.7, 0.68, u) : lerp(2.0, 0.85, u);
    let yaw = Math.sign(vf) * v.steerA * Math.min(spd / (t.L * 1.15), cap);
    if (v.hb) yaw *= 1.45;
    if (t.tank) yaw = dead ? 0 : v.steerA * 0.8 * (vf < -0.5 ? -1 : 1); // tracks turn on the spot
    v.h -= yaw * dt;
    if (v.driver === 'player') vf -= Math.abs(v.steerA) * vf * 0.06 * dt; // tyres scrub a little speed in hard turns
    v.roll = lerp(v.roll, t.bike ? clamp(yaw * vf * 0.045, -0.75, 0.75) : clamp(yaw * vf * 0.004, -0.07, 0.07), Math.min(1, dt * 6));
    if (v.hb && Math.abs(vl) > 4 && Math.random() < 0.5) fx2.skid(v);
  }
  if (v.av) { v.h += v.av * dt; v.av *= Math.exp(-(grounded ? 2.6 : 0.4) * dt); if (Math.abs(v.av) < 0.02) v.av = 0; }
  if (grounded) tyreSpray(v, vf);
  if (t.bike && !v.driver) { if (v.fallen) { v.roll = lerp(v.roll, 1.4, Math.min(1, dt * 5)); vf *= Math.exp(-3 * dt); } else if (Math.abs(vf) < 1) v.roll = lerp(v.roll, 0.1, Math.min(1, dt * 3)); }
  fx = Math.sin(v.h); fz = Math.cos(v.h);
  v.vx = fx * vf - fz * vl; v.vz = fz * vf + fx * vl; v.vf = vf;
  v.x += v.vx * dt; v.z += v.vz * dt;
  // vertical
  const g1 = heightAt(v.x, v.z);
  if (v.y > g1 + 0.3 || (v.vy > 0.2 && v.y > g1 + 0.02)) {
    v.vy -= 22 * dt; v.y += v.vy * dt; v.air += dt;
    v.pitch = lerp(v.pitch, clamp(-Math.atan2(v.vy, Math.max(4, Math.abs(vf))) * 0.8, -0.5, 0.5), Math.min(1, dt * 3));
    if (v.y <= g1) {
      if (v.vy < -10) { vehicleDamage(v, (-v.vy - 10) * 12); sfx.crash(v.x, v.z, 0.5); if (v === player.vehicle) cam.shake = Math.min(1, cam.shake + 0.35); }
      v.y = g1; v.vy = 0;
      if (v === player.vehicle && v.air > 0.75) stuntLanded(v.air);
      v.air = 0;
    }
  } else {
    const climb = (g1 - v.y) / dt;
    v.vy = (climb > 0 && rampAt(v.x, v.z) > -9) ? climb : 0;
    v.y = g1; v.air = 0;
    v.pitch = lerp(v.pitch, v.vy > 0 ? -Math.atan2(v.vy, Math.max(1, Math.abs(vf))) : 0, Math.min(1, dt * 10));
  }
  // sinking
  if (g1 < -0.9 && v.y < WATER_Y) {
    v.sink += dt; v.y = Math.max(g1, WATER_Y - 0.4 - v.sink * 0.5);
    if (v.sink > 4 && !v.wreck) { v.wreck = true; v.m.lm.visible = false; if (player.vehicle === v) { exitVehicle(true); notify('Your ride sank. Swim for it.'); } if (v.missionTag) missionEvent('wrecked', v); }
  }
  // fire
  if (v.fire > 0) {
    v.fire -= dt;
    if (Math.random() < 0.6) FX.fire(v.x + (Math.random() - 0.5) * 1.2, v.y + 1.1, v.z + (Math.random() - 0.5) * 1.2);
    if (v.fire <= 0) explodeVehicle(v);
  } else if (!v.wreck && v.hp < t.hp * 0.3 && Math.random() < 0.25) FX.smoke(v.x + fx * t.L * 0.38, v.y + 1.0, v.z + fz * t.L * 0.38, 0.5);
  if (v.wreck && Math.random() < 0.08) FX.smoke(v.x, v.y + 1.2, v.z, 0.8);
  collideStatic(v);
  syncVehicle(v, dt);
}
function collideStatic(v) {
  const t = v.t, fx = Math.sin(v.h), fz = Math.cos(v.h), off = t.L / 2 - t.W / 2, r = t.W / 2 + 0.05;
  for (let k = -1; k <= 1; k++) {
    let cx = v.x + fx * off * k, cz = v.z + fz * off * k;
    queryRect(cx - r, cz - r, cx + r, cz + r, _q);
    for (const c of _q) {
      if (c.h < v.y + 0.35) continue;
      const px = clamp(cx, c.x0, c.x1), pz = clamp(cz, c.z0, c.z1);
      const dx = cx - px, dz = cz - pz, dd = dx * dx + dz * dz;
      if (dd >= r * r) continue;
      if (c.tree && !c.tree.broken && treeHit(v, c.tree)) continue;
      if (c.jewel && !c.jewel.broken && v === player.vehicle && Math.hypot(v.vx, v.vz) > 3) smashCase(c.jewel, 'player');
      if (c.lamp) {
        const sp = Math.hypot(v.vx, v.vz);
        if (sp > 3.5 || (v.t.mass >= 1.8 && sp > 1.5)) {
          breakLamp(c.lamp, v.vx, v.vz, sp); v.vx *= 0.86; v.vz *= 0.86; vehicleDamage(v, 10);
          if (v === player.vehicle) cam.shake = Math.min(1, cam.shake + 0.12);
          continue;
        }
      }
      let nx, nz, pen;
      if (dd < 1e-6) {
        const l = cx - c.x0, rr = c.x1 - cx, tt = cz - c.z0, b = c.z1 - cz, m = Math.min(l, rr, tt, b);
        if (m === l) { nx = -1; nz = 0; pen = l + r; } else if (m === rr) { nx = 1; nz = 0; pen = rr + r; } else if (m === tt) { nx = 0; nz = -1; pen = tt + r; } else { nx = 0; nz = 1; pen = b + r; }
      } else { const d = Math.sqrt(dd); nx = dx / d; nz = dz / d; pen = r - d; }
      v.x += nx * pen; v.z += nz * pen; cx += nx * pen; cz += nz * pen;
      const vn = v.vx * nx + v.vz * nz;
      if (vn < 0) {
        v.vx -= 1.2 * vn * nx; v.vz -= 1.2 * vn * nz;
        v.vx *= 0.9; v.vz *= 0.9;
        const imp = -vn;
        if (imp > 2) crashSpin(v, px, pz, -1.2 * vn * nx * t.mass * 0.6, -1.2 * vn * nz * t.mass * 0.6);
        else if (k !== 0) v.h += clamp((fx * nz - fz * nx) * k * imp * 0.005, -0.1, 0.1);
        if (imp > 5) {
          vehicleDamage(v, imp * imp * 0.55, 'wall');
          if (imp > 8) { crashDebris(v, px, v.y, pz, imp * 0.7); dentVehicle(v, px, pz, Math.min(0.5, (imp - 7) * 0.03)); crashJolt(v, imp * 0.6); }
          sfx.crash(cx, cz, Math.min(1, imp / 25));
          FX.sparks(px, v.y + 0.6, pz, Math.min(14, imp | 0));
          if (v === player.vehicle && imp > 16) damagePlayer((imp - 16) * 1.2, 'crash');
          if (t.bike && imp > 9 && v.driver) { ejectRider(v); return; }
        }
      }
    }
  }
}
function collideVehicles() {
  const n = vehicles.length;
  for (let i = 0; i < n; i++) {
    const a = vehicles[i];
    for (let j = i + 1; j < n; j++) {
      const b = vehicles[j];
      const lim = (a.t.L + b.t.L) / 2 + 0.5;
      if (Math.abs(a.x - b.x) > lim || Math.abs(a.z - b.z) > lim) continue;
      if (Math.abs(a.y - b.y) > 1.6) continue;
      const afx = Math.sin(a.h), afz = Math.cos(a.h), bfx = Math.sin(b.h), bfz = Math.cos(b.h);
      const ao = a.t.L / 2 - a.t.W / 2, bo = b.t.L / 2 - b.t.W / 2, ra = a.t.W / 2, rb = b.t.W / 2;
      for (let ka = -1; ka <= 1; ka++) for (let kb = -1; kb <= 1; kb++) {
        const ax = a.x + afx * ao * ka, az = a.z + afz * ao * ka, bx = b.x + bfx * bo * kb, bz = b.z + bfz * bo * kb;
        let dx = bx - ax, dz = bz - az; const dd = dx * dx + dz * dz, R = ra + rb;
        if (dd >= R * R || dd < 1e-6) continue;
        const d = Math.sqrt(dd); dx /= d; dz /= d;
        const pen = R - d, ma = a.t.mass * (a.wreck ? 2 : 1), mb = b.t.mass * (b.wreck ? 2 : 1), tot = ma + mb;
        a.x -= dx * pen * mb / tot; a.z -= dz * pen * mb / tot; b.x += dx * pen * ma / tot; b.z += dz * pen * ma / tot;
        const rel = (b.vx - a.vx) * dx + (b.vz - a.vz) * dz;
        if (rel < 0) {
          const jimp = -1.2 * rel / (1 / ma + 1 / mb);
          a.vx -= jimp / ma * dx; a.vz -= jimp / ma * dz; b.vx += jimp / mb * dx; b.vz += jimp / mb * dz;
          const imp = -rel, cxp = (ax + bx) / 2, czp = (az + bz) / 2;
          crashSpin(a, cxp, czp, -jimp * dx, -jimp * dz); crashSpin(b, cxp, czp, jimp * dx, jimp * dz);
          if (a.t.tank !== b.t.tank && imp > 1.5) { const o = a.t.tank ? b : a; vehicleDamage(o, imp * 90); dentVehicle(o, cxp, czp, Math.min(0.6, imp * 0.06)); }
          if (imp > 7) { crashDebris(a, cxp, a.y, czp, imp * 0.6); dentVehicle(a, cxp, czp, Math.min(0.45, (imp - 6) * 0.05 * mb / tot)); dentVehicle(b, cxp, czp, Math.min(0.45, (imp - 6) * 0.05 * ma / tot)); crashJolt(a, imp * mb / tot); crashJolt(b, imp * ma / tot); }
          if (imp > 4) {
            vehicleDamage(a, imp * imp * 0.4 * mb / tot * 2); vehicleDamage(b, imp * imp * 0.4 * ma / tot * 2);
            sfx.crash((ax + bx) / 2, (az + bz) / 2, Math.min(1, imp / 22));
            if (imp > 8) FX.sparks((ax + bx) / 2, a.y + 0.7, (az + bz) / 2, 8);
            if (imp > 7) { if (a.t.bike && a.driver) ejectRider(a); if (b.t.bike && b.driver) ejectRider(b); }
            const pv = player.vehicle;
            if (pv === a || pv === b) {
              const o = pv === a ? b : a;
              if (o.cop && Math.hypot(pv.vx, pv.vz) > Math.hypot(o.vx, o.vz) + 1) { o.lastHitByPlayer = performance.now(); if (imp > 6) crime('ramcop', o.x, o.z); } // only when you did the ramming
              else if (o.driver === 'ai' && o.ai && imp > 6 && Math.random() < 0.6) { o.ai.angry = 8; }
              if (o.ai) o.ai.honk = 1.2;
            }
          }
        }
      }
    }
  }
}

// ---------- characters ----------
// uv.x says what a part is made of: 0 cloth, 0.25 hard (guns, shoes), 0.5 hair, 1 skin. Each gets its own roughness and fine normal pattern
const CHARMAT = envMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 }), 0.4);
CHARMAT.onBeforeCompile = sh => {
  sh.vertexShader = 'varying vec3 vOP;\nvarying float vMk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vOP = position; vMk = uv.x;');
  sh.fragmentShader = 'varying vec3 vOP;\nvarying float vMk;\nfloat hN(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\n' + sh.fragmentShader
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  float isSkin = step(0.9, vMk), isHair = step(0.4, vMk) * step(vMk, 0.6), isHard = step(0.2, vMk) * step(vMk, 0.3), isCloth = step(vMk, 0.1), near = 1.0 - smoothstep(0.0008, 0.0025, length(fwidth(vOP)));
  roughnessFactor = isSkin * 0.5 + isHair * 0.42 + isHard * 0.4 + isCloth * 0.88;
  diffuseColor.rgb *= 1.0 + near * (isCloth * 0.05 * sin(vOP.x * 520.0) * sin(vOP.y * 520.0) + isHair * 0.22 * sin(vOP.x * 330.0 + sin(vOP.y * 40.0) * 2.0) * sin(vOP.z * 290.0));
  diffuseColor.rgb *= 1.0 + isCloth * 0.09 * (sin(vOP.y * 23.0 + vOP.x * 9.0) * sin(vOP.x * 17.0 - vOP.z * 21.0)); // soft folds`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(normal + near * vec3(isCloth * 0.08 * cos(vOP.x * 520.0) + isHair * 0.35 * cos(vOP.x * 330.0 + sin(vOP.y * 40.0) * 2.0) + isSkin * 0.07 * (hN(floor(vOP * 420.0)) - 0.5), isCloth * 0.08 * cos(vOP.y * 520.0) + isSkin * 0.07 * (hN(floor(vOP * 420.0) + 9.0) - 0.5), 0.0)
    + isCloth * vec3(cos(vOP.y * 23.0 + vOP.x * 9.0), sin(vOP.x * 17.0 - vOP.z * 21.0), 0.0) * 0.07);`)
    // light bleeds a little through skin, so its shadows stay warm
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse += isSkin * diffuseColor.rgb * vec3(0.1, 0.035, 0.02);');
};
const SKIN = [0xf1c8a6, 0xd9a47c, 0xb57b52, 0x8d5a3b, 0x5f3b28, 0xe8b98f];
const SHIRT = [0xe74c3c, 0x3498db, 0xf1c40f, 0x2ecc71, 0xffffff, 0x9b59b6, 0xff8fab, 0x1abc9c, 0xff9f43, 0x34495e, 0xf8f1e5, 0x6c5ce7];
const PANTS = [0x2d3436, 0x34495e, 0x1e3a5f, 0x6b5b4b, 0xc8b89a, 0x4a4a4a, 0x2f4f4f, 0xdfe6e9];
const HAIR = [0x1b1209, 0x3b2314, 0x6b4423, 0xc9a25a, 0x111111, 0x8a8a8a, 0xa0522d];
const dimC = (c, f) => new THREE.Color(c).multiplyScalar(f || 0.8).getHex();
function lookKey(o) {
  return [o.skin, o.shirt, o.hair, o.hat || 0, o.pants, o.shoes || 0, o.puff ? 1 : 0, o.style || '', o.jacket || 0, o.tie || 0, o.vest || 0, o.armor ? 1 : 0, o.hivis ? 1 : 0,
    o.hairStyle || '', o.beard || 0, o.glasses || '', o.hatStyle || '', o.backpack || 0, o.shorts ? 1 : 0, o.skirt || 0, o.print || 0, o.badge ? 1 : 0, o.long ? 1 : 0, o.band || 0, o.boots ? 1 : 0].join('_');
}
const RB = { soft: [0.092, 0.04, 0.095] }; // limbs: round in section, flatter at the joints
// reshape a part: scale x/z (and normals to match) by f(y) -> [sx, sz] or null
function squash(G, f) {
  for (let i = 0; i < G.p.length; i += 3) {
    const s = f(G.p[i + 1]); if (!s) continue;
    G.p[i] *= s[0]; G.p[i + 2] *= s[1];
    const nx = G.n[i] / s[0], ny = G.n[i + 1], nz = G.n[i + 2] / s[1], l = Math.hypot(nx, ny, nz) || 1;
    G.n[i] = nx / l; G.n[i + 1] = ny / l; G.n[i + 2] = nz / l;
  }
}
function charMesh(o) {
  // rig: root (feet) > hips > [body (upper half: torso, head, arms with elbows), legs with knees]
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const k = lookKey(o), st = o.style || 'tee';
  const coat = (st === 'jacket' || st === 'suit' || st === 'hoodie') ? (o.jacket != null ? o.jacket : o.shirt) : o.shirt;
  const sleeveC = st === 'tank' || (st === 'dress' && !o.jacket) ? o.skin : coat;
  const longSl = st === 'jacket' || st === 'suit' || st === 'hoodie' || !!o.long;
  const bare = st === 'dress' || !!o.skirt; // legs show below the hem
  const hs = o.hairStyle || (o.puff ? 'puff' : 'short'), hat = o.hatStyle || (o.hat ? 'cap' : '');
  const hips = new THREE.Group(); hips.position.y = 0.92; g.add(hips);
  const body = new THREE.Group(); body.rotation.order = 'YXZ'; hips.add(body);
  const torso = new THREE.Mesh(cgeo('ct' + k, G => {
    const B = (x0, y0, z0, x1, y1, z1, c, bot, r) => {
      const i = G.uv.length, up = y0 >= 1.5; G.box(x0, y0, z0, x1, y1, z1, C(c), { bottom: !!bot, soft: Math.min(x1 - x0, z1 - z0) < 0.04 ? 0 : r || (up ? 0.085 : 0.1) });
      const mk = c === o.skin ? 1 : c === o.hair && up ? 0.5 : 0; if (mk) for (let k = i; k < G.uv.length; k += 2) G.uv[k] = mk;
    };
    // clothes on the body
    if (st === 'tank') {
      B(-0.25, 0.84, -0.15, 0.25, 1.52, 0.15, o.skin, 1);
      B(-0.255, 0.82, -0.157, 0.255, 1.44, 0.157, o.shirt, 1);
      B(-0.2, 1.44, -0.157, -0.11, 1.525, 0.157, o.shirt); B(0.11, 1.44, -0.157, 0.2, 1.525, 0.157, o.shirt);
    } else if (st === 'jacket' || st === 'suit') {
      B(-0.25, 0.8, -0.15, 0.25, 1.52, 0.15, coat, 1);
      B(-0.07, 1.14, 0.15, 0.07, 1.52, 0.156, st === 'suit' ? 0xf2f0ea : o.shirt);
      if (o.tie) B(-0.026, 1.1, 0.156, 0.026, 1.5, 0.163, o.tie);
      for (const y of [0.96, 1.06, 1.16]) B(-0.012, y, 0.15, 0.012, y + 0.022, 0.156, dimC(coat, 0.6)); // buttons
    } else if (st === 'hoodie') {
      B(-0.26, 0.8, -0.16, 0.26, 1.52, 0.16, o.shirt, 1);
      B(-0.17, 1.42, -0.235, 0.17, 1.63, -0.12, dimC(o.shirt, 0.9));
      B(-0.14, 0.97, 0.16, 0.14, 1.12, 0.168, dimC(o.shirt, 0.82));
      B(-0.045, 1.3, 0.16, -0.025, 1.48, 0.167, 0xeeeeee); B(0.025, 1.3, 0.16, 0.045, 1.48, 0.167, 0xeeeeee);
    } else if (st === 'dress') {
      B(-0.24, 0.8, -0.15, 0.24, 1.52, 0.15, o.shirt, 1);
      B(-0.27, 0.46, -0.185, 0.27, 0.99, 0.185, o.shirt, 1, [0.1, 0.05, 0.1]);
      B(-0.25, 0.95, -0.162, 0.25, 1.0, 0.162, dimC(o.shirt, 0.75));
    } else {
      B(-0.25, 0.84, -0.15, 0.25, 1.52, 0.15, o.shirt, 1);
      if (o.print) { B(-0.11, 1.17, 0.15, 0.11, 1.37, 0.156, o.print); B(-0.06, 1.22, 0.156, 0.06, 1.32, 0.159, o.shirt); }
    }
    if (o.skirt) B(-0.28, 0.5, -0.19, 0.28, 0.95, 0.19, o.skirt, 1);
    if (o.vest) {
      B(-0.262, 0.93, -0.164, 0.262, 1.47, 0.164, o.vest);
      if (o.hivis) { B(-0.266, 1.06, -0.168, 0.266, 1.1, 0.168, 0xe8e8e8); B(-0.266, 1.25, -0.168, 0.266, 1.29, 0.168, 0xe8e8e8); }
    }
    if (o.armor) {
      B(-0.2, 1.02, 0.164, 0.2, 1.42, 0.215, 0x2b2f25); B(-0.2, 1.02, -0.215, 0.2, 1.42, -0.164, 0x2b2f25);
      B(-0.15, 1.04, 0.215, -0.03, 1.16, 0.245, 0x3a3f30); B(0.03, 1.04, 0.215, 0.15, 1.16, 0.245, 0x3a3f30);
    }
    if (o.backpack) { B(-0.18, 1.0, -0.31, 0.18, 1.45, -0.15, o.backpack); B(-0.14, 1.03, -0.345, 0.14, 1.2, -0.31, dimC(o.backpack, 0.8)); }
    // neck, head, nose
    B(-0.08, 1.44, -0.07, 0.08, 1.67, 0.07, o.skin);
    B(-0.15, 1.6, -0.15, 0.15, 1.9, 0.15, o.skin);
    B(-0.024, 1.69, 0.15, 0.024, 1.76, 0.18, dimC(o.skin, 0.92));
    B(-0.1, 1.795, 0.15, -0.03, 1.812, 0.157, o.hair); B(0.03, 1.795, 0.15, 0.1, 1.812, 0.157, o.hair); // brows
    B(-0.045, 1.652, 0.15, 0.045, 1.664, 0.154, dimC(o.skin, 0.72)); // mouth
    B(-0.168, 1.69, -0.035, -0.15, 1.78, 0.035, dimC(o.skin, 0.93)); B(0.15, 1.69, -0.035, 0.168, 1.78, 0.035, dimC(o.skin, 0.93)); // ears
    // hair
    if (hs === 'puff') { B(-0.2, 1.78, -0.21, 0.2, 2.16, 0.15, o.hair, 0, 0.19); B(-0.17, 1.7, -0.19, 0.17, 1.84, -0.12, o.hair); }
    else if (hs === 'long') { B(-0.16, 1.77, -0.17, 0.16, 1.96, 0.115, o.hair); B(-0.15, 1.845, -0.05, 0.15, 1.95, 0.165, o.hair, 0, [0.09, 0.05, 0.09]); B(-0.17, 1.38, -0.2, 0.17, 1.88, -0.1, o.hair); B(-0.17, 1.56, -0.13, -0.15, 1.88, 0.09, o.hair); B(0.15, 1.56, -0.13, 0.17, 1.88, 0.09, o.hair); }
    else if (hs === 'bun') { B(-0.16, 1.77, -0.17, 0.16, 1.95, 0.115, o.hair); B(-0.15, 1.845, -0.05, 0.15, 1.94, 0.162, o.hair, 0, [0.09, 0.05, 0.09]); B(-0.16, 1.62, -0.17, 0.16, 1.86, -0.12, o.hair); B(-0.08, 1.9, -0.21, 0.08, 2.06, -0.06, o.hair, 0, 0.08); }
    else if (hs === 'mohawk') { B(-0.045, 1.86, -0.17, 0.045, 2.07, 0.12, o.hair); B(-0.152, 1.62, -0.16, 0.152, 1.8, -0.13, dimC(o.skin, 0.8)); }
    else if (hs === 'buzz') { B(-0.154, 1.76, -0.158, 0.154, 1.915, 0.13, o.hair); }
    else if (hs !== 'bald') { B(-0.16, 1.77, -0.17, 0.16, 1.96, 0.115, o.hair); B(-0.15, 1.845, -0.05, 0.15, 1.95, 0.165, o.hair, 0, [0.09, 0.05, 0.09]); B(-0.16, 1.6, -0.17, 0.16, 1.86, -0.12, o.hair); }
    if (o.beard) { const bc = o.beard === true ? o.hair : o.beard; B(-0.155, 1.6, 0.03, 0.155, 1.67, 0.163, bc); B(-0.155, 1.66, 0.03, -0.12, 1.76, 0.155, bc); B(0.12, 1.66, 0.03, 0.155, 1.76, 0.155, bc); }
    // eyes or glasses
    if (o.glasses === 'sun') B(-0.135, 1.72, 0.15, 0.135, 1.795, 0.168, 0x0b0b0e);
    else {
      B(-0.095, 1.733, 0.15, -0.035, 1.783, 0.153, 0xf2efe8); B(0.035, 1.733, 0.15, 0.095, 1.783, 0.153, 0xf2efe8); // eye whites
      B(-0.074, 1.736, 0.153, -0.046, 1.78, 0.157, 0x2b1d14); B(0.046, 1.736, 0.153, 0.074, 1.78, 0.157, 0x2b1d14);
      if (o.glasses) { B(-0.13, 1.785, 0.15, 0.13, 1.8, 0.166, 0x2a2a2a); B(-0.11, 1.725, 0.156, -0.02, 1.735, 0.164, 0x2a2a2a); B(0.02, 1.725, 0.156, 0.11, 1.735, 0.164, 0x2a2a2a); }
    }
    const cr = 0.14; // hats
    if (hat === 'cap') { B(-0.17, 1.83, -0.18, 0.17, 2.0, 0.17, o.hat, 0, cr); B(-0.15, 1.875, 0.02, 0.15, 1.905, 0.31, o.hat); }
    else if (hat === 'back') { B(-0.17, 1.86, -0.17, 0.17, 2.0, 0.17, o.hat, 0, cr); B(-0.16, 1.875, -0.32, 0.16, 1.905, -0.02, o.hat); }
    else if (hat === 'beanie') { B(-0.168, 1.8, -0.172, 0.168, 2.05, 0.165, o.hat, 0, cr); B(-0.172, 1.83, -0.176, 0.172, 1.88, 0.169, dimC(o.hat, 0.78)); }
    else if (hat === 'helmet') { B(-0.185, 1.76, -0.2, 0.185, 2.06, 0.19, o.hat, 0, cr); B(-0.19, 1.78, -0.205, 0.19, 1.83, 0.195, dimC(o.hat, 0.85)); }
    else if (hat === 'hard') { B(-0.18, 1.82, -0.18, 0.18, 2.06, 0.18, o.hat, 0, cr); B(-0.2, 1.87, -0.2, 0.2, 1.9, 0.27, o.hat); B(-0.025, 2.05, -0.17, 0.025, 2.08, 0.17, dimC(o.hat, 0.85)); }
    else if (hat === 'brim') { B(-0.165, 1.88, -0.165, 0.165, 2.07, 0.165, o.hat); B(-0.3, 1.88, -0.3, 0.3, 1.91, 0.3, o.hat); B(-0.17, 1.92, -0.17, 0.17, 1.96, 0.17, o.band || 0x1b1b1b); }
    if (o.badge) B(0.08, 1.36, 0.15, 0.17, 1.44, 0.163, 0xffd23f);
    if (st === 'tee' || st === 'tank') { B(-0.248, 0.8, -0.152, 0.248, 0.93, 0.152, o.pants, 0, [0.1, 0.03, 0.1]); B(-0.254, 0.9, -0.158, 0.254, 0.94, 0.158, dimC(o.pants, 0.55), 0, [0.1, 0.012, 0.1]); } // hips and belt
    else if (st !== 'dress') B(-0.245, 0.82, -0.145, 0.245, 0.88, 0.145, o.pants);
    // shape: narrower waist, broader shoulders (skirts flare out below the waist)
    squash(G, y => y > 0.84 && y < 1.54 ? [0.9 + 0.2 * smooth(0.95, 1.45, y), 1] : null);
    // a smaller, more natural head (hair, hats and glasses follow it)
    for (let i = 0; i < G.p.length; i += 3) if (G.p[i + 1] >= 1.585) G.p[i + 1] = 1.585 + (G.p[i + 1] - 1.585) * 0.9;
    squash(G, y => y >= 1.585 ? [0.76 * (0.86 + 0.14 * smooth(1.585, 1.69, y)), 0.86] : null); // and a jaw
  }), CHARMAT);
  torso.position.y = -0.92; torso.castShadow = true; body.add(torso);
  const legC = bare ? o.skin : o.pants, shinC = (bare || o.shorts) ? o.skin : o.pants;
  const thighG = cgeo('cth' + legC + '_' + (o.shorts && !bare ? o.skin : 0) + (bare ? 'b' : ''), G => {
    if (o.shorts && !bare) { G.box(-0.108, -0.24, -0.118, 0.108, 0.03, 0.118, C(o.pants), RB); G.box(-0.088, -0.47, -0.098, 0.088, -0.23, 0.098, C(o.skin), RB); }
    else if (bare) G.box(-0.088, -0.47, -0.098, 0.088, 0.03, 0.098, C(o.skin), RB);
    else G.box(-0.1, -0.47, -0.11, 0.1, 0.03, 0.11, C(o.pants), RB);
    squash(G, () => [0.86, 0.88]);
  });
  const shoe = o.shoes || 0x222222;
  const shinG = cgeo('csh' + shinC + '_' + shoe + (o.boots ? 'b' : ''), G => {
    const w = shinC === o.skin ? 0.085 : 0.095;
    G.box(-w, -0.36, -w - 0.005, w, 0.02, w + 0.005, C(shinC), RB);
    G.box(-0.11, -0.46, -0.12, 0.11, -0.34, 0.17, C(shoe), RB);
    G.box(-0.113, -0.46, -0.123, 0.113, -0.43, 0.175, C(o.boots ? 0x1a1a1a : shoe === 0xffffff ? 0x3a3a3a : 0xe9e5dc), RB); // sole
    if (o.boots) G.box(-0.104, -0.36, -0.114, 0.104, -0.17, 0.114, C(shoe), RB);
    squash(G, y => y > -0.345 ? [0.86, 0.86] : [0.94, 1]);
  });
  const uarmG = cgeo('cua' + sleeveC, G => { G.box(-0.08, -0.3, -0.08, 0.08, 0.05, 0.08, C(sleeveC), RB); squash(G, () => [0.8, 0.84]); });
  const farmG = cgeo('cfa' + o.skin + '_' + (longSl ? coat : 's'), G => {
    G.box(-0.066, -0.29, -0.066, 0.066, 0.03, 0.066, C(longSl ? coat : o.skin), RB);
    if (longSl) G.box(-0.072, -0.28, -0.072, 0.072, -0.24, 0.072, C(dimC(coat, 0.85)), { bottom: true });
    G.box(-0.07, -0.37, -0.07, 0.07, -0.27, 0.07, C(o.skin), RB); G.box(-0.06, -0.345, 0.055, 0.02, -0.28, 0.095, C(o.skin), RB); // hand and thumb
    squash(G, y => y < -0.265 ? [0.6, 0.95] : [0.84, 0.84]); // flat hands
  });
  const tagSkin = geo => { if (geo.userData.tag) return; geo.userData.tag = 1; const c = C(o.skin), a = geo.attributes, q = a.color.array; for (let i = 0; i < a.uv.count; i++) if (Math.abs(q[i * 3] - c.r) + Math.abs(q[i * 3 + 1] - c.g) + Math.abs(q[i * 3 + 2] - c.b) < 1e-4) a.uv.array[i * 2] = 1; };
  for (const q of [thighG, shinG, uarmG, farmG]) tagSkin(q);
  const mk = (parent, geo, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); const m = new THREE.Mesh(geo, CHARMAT); m.castShadow = true; p.add(m); parent.add(p); return p; };
  const legL = mk(hips, thighG, -0.12, 0), legR = mk(hips, thighG, 0.12, 0);
  const kneeL = mk(legL, shinG, 0, -0.46), kneeR = mk(legR, shinG, 0, -0.46);
  const armL = mk(body, uarmG, -0.33, 0.55), armR = mk(body, uarmG, 0.33, 0.55);
  const elbowL = mk(armL, farmG, 0, -0.28), elbowR = mk(armR, farmG, 0, -0.28);
  return { g, hips, body, legL, legR, kneeL, kneeR, armL, armR, elbowL, elbowR };
}

// ---------- outfits: who walks the streets ----------
const BRIGHT = [0xff5b3a, 0x19d3a2, 0xffd23f, 0xff8fab, 0x2f7bff, 0xc6ff2e, 0x9b59b6, 0xff9f43];
const SUITS = [0x1c1f26, 0x2c3440, 0x3b3b3b, 0x4a3b2c, 0x23304a, 0x5b5f66];
const TIES = [0x8b1e2d, 0x1c2b4a, 0x2e5e3a, 0x6a4c93, 0xb8860b, 0xc0392b];
const JEANS = [0x1e3a5f, 0x2b4a6f, 0x34495e, 0x2d3436, 0x4a6b8a];
const KHAKI = [0xc8b89a, 0x8a7b60, 0xd8c3a0, 0x6b5b4b, 0xe9e1d0];
const JACKETS = [0x2d3436, 0x5c3b28, 0x1e3a5f, 0x6b4423, 0x3d5a40, 0x7a1f2b, 0x1b1b1b];
const GANGS = [{ id: 'kings', name: 'Cypress Kings', col: 0x6a2c91, col2: 0x2a1238 }, { id: 'dock', name: 'Dockside Crew', col: 0x168a64, col2: 0x0c3b2b }];
const HS_M = ['short', 'short', 'short', 'buzz', 'buzz', 'bald', 'mohawk', 'long'], HS_F = ['long', 'long', 'bun', 'bun', 'puff', 'short'];
function pickArch(x, z) {
  if (x == null) return 'casual';
  let dk = '';
  if (x > CITY + HR) dk = 'beach';
  else { const bi = clamp(Math.floor(x / P), 0, N - 1), bj = clamp(Math.floor(z / P), 0, NZ - 1); dk = districtOf(bi, bj); }
  const night = world.night > 0.5, r = Math.random();
  const W = { casual: 40, elder: 8, jogger: 6, business: 6, tourist: 4, gang: night ? 7 : 3, worker: 5, beach: 0 };
  if (dk === 'downtown' || dk === 'bank' || dk === 'lot') { W.business = 34; W.tourist = 8; }
  else if (dk === 'beach' || dk === 'diner') { W.beach = 34; W.tourist = 18; W.jogger = 14; W.business = 1; }
  else if (dk === 'docks' || dk === 'port' || dk === 'garage' || dk === 'fish' || dk === 'heliport') { W.worker = 30; W.gang = night ? 16 : 8; W.business = 2; }
  else if (dk === 'park') { W.jogger = 20; W.elder = 14; }
  else if (dk === 'police' || dk === '') { W.gang += 4; }
  let sum = 0; for (const k in W) sum += W[k];
  let q = r * sum; for (const k in W) { q -= W[k]; if (q <= 0) return k; }
  return 'casual';
}
function randomLook(arch) {
  arch = arch || 'casual';
  const fem = Math.random() < 0.5;
  const o = { arch, skin: pick(SKIN), hair: pick(HAIR), shirt: pick(SHIRT), pants: pick(PANTS), shoes: pick([0x222222, 0xffffff, 0x8b5a2b, 0xd63031]), hairStyle: pick(fem ? HS_F : HS_M), style: 'tee' };
  if (!fem && Math.random() < 0.28) o.beard = true;
  switch (arch) {
    case 'business':
      Object.assign(o, { style: 'suit', jacket: pick(SUITS), tie: fem ? 0 : pick(TIES), shoes: 0x161616 });
      o.pants = o.jacket; if (fem && Math.random() < 0.5) o.skirt = o.jacket;
      if (Math.random() < 0.3) o.glasses = 'specs'; o.carry = Math.random() < 0.55 ? 'brief' : 0;
      if (o.hairStyle === 'mohawk') o.hairStyle = 'short';
      break;
    case 'tourist':
      o.shirt = pick(BRIGHT); o.print = Math.random() < 0.6 ? pick([0xffffff, 0xffd23f, 0x19d3a2, 0xff5b3a]) : 0; o.shorts = true; o.pants = pick(KHAKI);
      o.hatStyle = Math.random() < 0.6 ? 'brim' : 'cap'; o.hat = pick([0xf4e3c1, 0xffffff, 0x2f7bff, 0xff5b3a]);
      o.glasses = Math.random() < 0.6 ? 'sun' : 0; o.backpack = Math.random() < 0.5 ? pick([0x2f7bff, 0x27364f, 0xff5b3a, 0x2d3436]) : 0; o.shoes = 0xffffff;
      break;
    case 'beach':
      if (fem && Math.random() < 0.55) { o.style = 'dress'; o.shirt = pick(BRIGHT.concat([0xffffff, 0xf8f1e5])); }
      else { o.style = Math.random() < 0.6 ? 'tank' : 'tee'; o.shirt = pick(BRIGHT.concat([0xffffff])); o.shorts = true; o.pants = pick([0x2f7bff, 0xff5b3a, 0x19d3a2, 0xffd23f, 0x27364f]); }
      o.glasses = Math.random() < 0.7 ? 'sun' : 0; o.shoes = pick([0xf4e3c1, 0x2f7bff, 0xff8fab]);
      if (Math.random() < 0.3) { o.hatStyle = Math.random() < 0.5 ? 'brim' : 'cap'; o.hat = pick([0xf4e3c1, 0xffffff, 0xff5b3a]); }
      break;
    case 'jogger':
      o.style = Math.random() < 0.5 ? 'tank' : 'tee'; o.shirt = pick(BRIGHT); o.shorts = true; o.pants = pick([0x1b1b1b, 0x2d3436, 0x27364f]);
      o.shoes = pick([0xff5b3a, 0x19d3a2, 0xffffff, 0xc6ff2e]); if (fem) o.hairStyle = 'bun';
      if (Math.random() < 0.3) { o.hatStyle = 'cap'; o.hat = pick([0xffffff, 0x1b1b1b, 0xff5b3a]); }
      break;
    case 'worker':
      o.style = Math.random() < 0.5 ? 'tee' : 'hoodie'; o.shirt = pick([0x5b6b7a, 0x3b3b3b, 0x7a5c3a, 0x2c3e50, 0x8a2b2b]);
      o.vest = pick([0xff8c1a, 0xd6ff2e]); o.hivis = true; o.hatStyle = 'hard'; o.hat = pick([0xffd23f, 0xf4f4f4, 0xff8c1a]);
      o.pants = pick(JEANS.concat([0x6b5b4b])); o.shoes = 0x5a3a1e; o.boots = true;
      break;
    case 'gang': {
      const gg = pick(GANGS); o.gang = gg.id;
      o.style = pick(['hoodie', 'hoodie', 'tank', 'tee', 'jacket']); o.shirt = gg.col; if (o.style === 'jacket') o.jacket = 0x161616;
      o.pants = pick([0x1b1b1b, 0x2d3436, 0x1e3a5f]); o.shoes = pick([0xffffff, 0x1b1b1b]);
      if (Math.random() < 0.55) { o.hatStyle = pick(['back', 'beanie', 'cap']); o.hat = gg.col2; }
      o.glasses = Math.random() < 0.25 ? 'sun' : 0; if (o.hairStyle === 'long' && !fem) o.hairStyle = 'buzz';
      break;
    }
    case 'elder':
      o.hair = pick([0xd9d9d9, 0xbfbfbf, 0xf2f2f2, 0x8a8a8a]); o.style = Math.random() < 0.6 ? 'jacket' : 'tee';
      o.jacket = pick([0x8a7b60, 0x6b4f3a, 0x5b6b7a, 0x9c8f7a, 0x7a2f3a]); o.shirt = pick([0xf8f1e5, 0xdfe6e9, 0xc8b89a, 0x9bc4e2]);
      o.pants = pick(KHAKI.concat([0x4a4a4a])); o.glasses = Math.random() < 0.6 ? 'specs' : 0; o.shoes = pick([0x5a3a1e, 0x222222, 0xf4f4f4]);
      if (!fem && Math.random() < 0.45) o.hairStyle = 'bald'; else if (o.hairStyle === 'mohawk' || o.hairStyle === 'puff') o.hairStyle = 'short';
      if (fem && Math.random() < 0.35) { o.skirt = pick(KHAKI.concat([0x5b6b7a])); }
      if (Math.random() < 0.3) { o.hatStyle = 'brim'; o.hat = pick([0xe8dcc0, 0xf4f4f4, 0x6b5b4b]); }
      break;
    default: {
      const r = Math.random();
      o.style = r < 0.45 ? 'tee' : r < 0.62 ? 'hoodie' : r < 0.8 ? 'jacket' : 'tank';
      if (o.style === 'jacket') o.jacket = pick(JACKETS);
      if (fem && Math.random() < 0.2) { o.style = 'dress'; o.shirt = pick(SHIRT.concat(BRIGHT)); }
      else if (fem && Math.random() < 0.15) o.skirt = pick([0x1b1b1b, 0x34495e, 0x8b1e2d, 0xc8b89a]);
      else if (Math.random() < 0.22) o.shorts = true;
      if (!o.shorts && Math.random() < 0.5) o.pants = pick(JEANS);
      if (Math.random() < 0.12) o.print = pick([0xffffff, 0x1b1b1b, 0xffd23f]);
      if (Math.random() < 0.16) { o.hatStyle = pick(['cap', 'cap', 'beanie', 'back']); o.hat = pick([0xff5b3a, 0x1b1b1b, 0xffffff, 0x2f7bff, 0x3d5a40]); }
      if (Math.random() < 0.15) o.glasses = Math.random() < 0.6 ? 'sun' : 'specs';
      if (Math.random() < 0.1) o.backpack = pick([0x2d3436, 0x2f7bff, 0x8b1e2d]);
      if (Math.random() < 0.1) o.carry = 'sbag';
    }
  }
  return o;
}
const COP_LOOK = { skin: 0, shirt: 0x2b4a7a, pants: 0x1a2438, hair: 0x1b1209, hat: 0x111a2c, shoes: 0x111111, badge: true };

const peds = [];
function spawnPed(x, z, kind, look) {
  kind = kind || 'civ';
  look = look || (kind === 'cop' ? Object.assign({}, COP_LOOK, { skin: pick(SKIN) }) : randomLook());
  const m = charMesh(look);
  const p = {
    kind, m, x, z, y: heightAt(x, z), vx: 0, vz: 0, vy: 0, h: Math.random() * TAU, hp: kind === 'cop' ? 110 : 100, state: 'walk',
    tx: x, tz: z, speed: 0, phase: Math.random() * 6, fleeT: 0, downT: 0, ko: false, punchT: 0, cd: 0, bi: 0, bj: 0, k: 0, dir: 1,
    crossing: null, persist: false, fromX: 0, fromZ: 0, gotUp: 0, idle: 0, walkSp: rand(1.2, 1.75)
  };
  if (kind === 'civ') initCiv(p, look);
  scene.add(m.g); peds.push(p); return p;
}
function removePed(p) { const i = peds.indexOf(p); if (i >= 0) peds.splice(i, 1); scene.remove(p.m.g); p.state = 'gone'; }

function charPhysics(c, dt, mvx, mvz, isPlayer) {
  if (c.state === 'down') { if (!c.rd) rdStart(c); if (c.rd) { rdStep(c, dt); return; } }
  // mvx/mvz: desired horizontal velocity
  const g = floorAt(c.x, c.z, c.y), air = c.y > g + 0.05 || c.vy > 0;
  const k = air ? 2.5 : (c.state === 'down' ? 4 : 14);
  c.vx += (mvx - c.vx) * Math.min(1, k * dt); c.vz += (mvz - c.vz) * Math.min(1, k * dt);
  const ox = c.x, oz = c.z;
  c.x += c.vx * dt; c.z += c.vz * dt;
  let ng = floorAt(c.x, c.z, c.y + 0.3);
  // a step taller than a curb is a wall: you need to vault or climb it
  if (ng - c.y > 0.55 && !(c.swim && ng < 0.3)) { c.x = ox; c.z = oz; c.vx *= 0.3; c.vz *= 0.3; ng = floorAt(c.x, c.z, c.y + 0.3); }
  const swim = ng < -0.9;
  if (swim) { c.y = WATER_Y - 1.45; c.vy = 0; c.swim = true; if (isPlayer && player.para) endPara(); }
  else {
    c.swim = false;
    if (c.y > ng + 0.05 || c.vy > 0) {
      c.vy -= 18 * dt; if (isPlayer && player.para) c.vy = Math.max(c.vy, -4.2);
      c.y += c.vy * dt;
      if (c.y <= ng) {
        c.y = ng; if (isPlayer && player.para) endPara();
        if (c.vy < -12 && isPlayer) damagePlayer((-c.vy - 12) * 4, 'fall');
        if (c.vy < -4) c.landT = Math.min(0.3, 0.12 + -c.vy * 0.012);
        c.vy = 0;
      }
    } else c.y = ng;
  }
  // static collisions
  const r = 0.35;
  queryRect(c.x - r, c.z - r, c.x + r, c.z + r, _q);
  for (const b of _q) {
    if (b.h < c.y + 0.4) continue;
    const px = clamp(c.x, b.x0, b.x1), pz = clamp(c.z, b.z0, b.z1);
    let dx = c.x - px, dz = c.z - pz; const dd = dx * dx + dz * dz;
    if (dd >= r * r) continue;
    if (dd < 1e-6) { const l = c.x - b.x0, rr = b.x1 - c.x, t = c.z - b.z0, bb = b.z1 - c.z, m = Math.min(l, rr, t, bb); if (m === l) c.x = b.x0 - r; else if (m === rr) c.x = b.x1 + r; else if (m === t) c.z = b.z0 - r; else c.z = b.z1 + r; continue; }
    const d = Math.sqrt(dd); c.x += dx / d * (r - d); c.z += dz / d * (r - d);
    const vn = c.vx * dx / d + c.vz * dz / d; if (vn < 0) { c.vx -= vn * dx / d; c.vz -= vn * dz / d; }
  }
  // vehicles
  for (const v of vehicles) {
    if (v === c.vehicle) continue;
    const lim = v.t.L / 2 + 1; const ox2 = c.x - v.x, oz2 = c.z - v.z;
    if (Math.abs(ox2) > lim || Math.abs(oz2) > lim || c.y > v.y + v.t.H + 0.2 || c.y < v.y - 1.5) continue;
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    const al = ox2 * fx + oz2 * fz, lat = ox2 * -fz + oz2 * fx;
    const hl = v.t.L / 2 + 0.3, hw = v.t.W / 2 + 0.3;
    if (Math.abs(al) >= hl || Math.abs(lat) >= hw) continue;
    const sp = Math.hypot(v.vx, v.vz);
    if (sp > 3.5 && c.state !== 'down') {
      const hitter = v === player.vehicle ? 'player' : (v.lastDriver === 'player' && sp > 5 ? 'player' : 'car');
      if (isPlayer) { damagePlayer(sp * 2.2, 'car'); knockPlayer(v.vx * 0.9, 3 + sp * 0.15, v.vz * 0.9); }
      else knockDown(c, v.vx * 0.85, 3 + sp * 0.18, v.vz * 0.85, sp * 4.5, hitter);
      v.vx *= 0.94; v.vz *= 0.94;
      if (v === player.vehicle) sfx.thud(c.x, c.z);
      continue;
    }
    const pa = hl - Math.abs(al), pl = hw - Math.abs(lat);
    if (pa < pl) { const s = Math.sign(al) || 1; c.x += fx * pa * s; c.z += fz * pa * s; }
    else { const s = Math.sign(lat) || 1; c.x += -fz * pl * s; c.z += fx * pl * s; }
  }
}

// ---------- character animation ----------
// Each frame picks a target angle for every joint, then eases toward it so poses blend instead of popping.
const TWO_HANDED = { smg: 1, shotgun: 1, rifle: 1 };
function animChar(c, dt) {
  const m = c.m, sp = Math.hypot(c.vx, c.vz), t = GAME.time;
  m.g.position.set(c.x, c.y, c.z);
  if (c.rd && c.state !== 'down') rdEnd(c);
  if (c.rd) { rdPose(c); c.getUp = 0.65; return; }
  // defaults: relaxed standing
  let lx = 0, rx = 0, lk = 0.06, rk = 0.06, ax = 0.06, bx = 0.06, az = -0.07, bz = 0.07, el = -0.18, er = -0.18;
  let bodyX = 0.03, bodyY = 0, hipY = 0.92, rootX = 0, rootZ = 0, yOff = 0, rate = 16, direct = false;
  const pk = c.pk;
  if (c.state === 'down') {
    c.fall = Math.min(1, (c.fall || 0) + dt * 5);
    rootX = -Math.PI / 2 * c.fall; yOff = 0.16;
    lx = 0.2; rx = -0.15; lk = 0.35; rk = 0.1; ax = -0.5; bx = 0.4; az = -0.7; bz = 0.6; el = -0.4; er = -0.2;
    c.getUp = 0.65; rate = 10;
  } else if (c.getUp > 0 && !c.swim) {
    c.getUp -= dt; c.fall = 0;
    const f = Math.max(0, c.getUp / 0.65);
    rootX = -Math.PI / 2 * f * f; yOff = 0.16 * f;
    lx = -1.3 * f; rx = -0.6 * f; lk = 1.6 * f; rk = 1.0 * f; ax = -0.6 * f; bx = 0.3; az = -0.3; bz = 0.3; el = -0.9 * f; er = -0.4;
    bodyX = 0.45 * f; rate = 18;
  } else if (pk && pk.type === 'ladder') {
    c.phase += dt * 7; const s = Math.sin(c.phase);
    ax = -2.6 + s * 0.45; bx = -2.6 - s * 0.45; el = -0.7 - s * 0.3; er = -0.7 + s * 0.3; az = -0.15; bz = 0.15;
    lx = -0.8 - s * 0.45; rx = -0.8 + s * 0.45; lk = 1.2 + s * 0.3; rk = 1.2 - s * 0.3; bodyX = -0.05; rate = 20;
  } else if (pk && pk.type === 'vault') {
    const u = pk.t / pk.dur, up = Math.sin(Math.min(1, u) * Math.PI);
    bodyX = 0.55 * up; lx = -1.5 * up; rx = -1.1 * up; lk = 1.8 * up; rk = 1.4 * up;
    ax = -0.25; az = -0.25; el = -0.1; bx = -1.4 * up; bz = 0.4; er = -0.5; rate = 24;
  } else if (pk && pk.type === 'climb') {
    const u = pk.t / pk.dur;
    if (u < 0.55) { const q = u / 0.55; ax = bx = -2.9; el = er = -0.2 - 1.6 * q; az = -0.15; bz = 0.15; lx = 0.2 - 0.5 * q; rx = 0.4 - 1.2 * q; lk = 0.4 + 0.8 * q; rk = 0.3 + 1.4 * q; bodyX = -0.1 + 0.3 * q; }
    else { const q = (u - 0.55) / 0.45; ax = bx = -1.2 + 0.9 * q; el = er = -1.6 + 1.2 * q; lx = -1.5 * (1 - q); rx = -0.9 * (1 - q); lk = 1.9 * (1 - q) + 0.1; rk = 1.2 * (1 - q) + 0.1; bodyX = 0.6 * (1 - q); }
    rate = 22;
  } else if (c.swim) {
    direct = true; c.phase += dt * 5.5; const p = c.phase;
    rootX = 1.25; yOff = 0.25;
    ax = -((p % TAU)) ; bx = -(((p + Math.PI) % TAU)); el = er = -0.35; az = -0.2; bz = 0.2;
    lx = Math.sin(p * 2.2) * 0.3; rx = -lx; lk = 0.25 + Math.max(0, Math.sin(p * 2.2)) * 0.3; rk = 0.25 + Math.max(0, -Math.sin(p * 2.2)) * 0.3;
    bodyX = 0; bodyY = Math.sin(p) * 0.18;
  } else if (c.y > floorAt(c.x, c.z, c.y) + 0.12) { // airborne
    if (c.isPlayer && player.para) { ax = bx = -2.7; el = er = -0.5; az = -0.35; bz = 0.35; lx = 0.1; rx = -0.15; lk = 0.3; rk = 0.4; bodyX = 0; }
    else { const rising = c.vy > 0; lx = rising ? -0.9 : -0.5; rx = rising ? 0.35 : 0.15; lk = rising ? 1.3 : 0.7; rk = rising ? 0.6 : 0.5; ax = -0.5; bx = 0.35; az = -0.45; bz = 0.45; el = er = -0.7; bodyX = 0.12; }
    rate = 12;
  } else if (sp > 0.25) { // walking and running
    const run = smooth(2.6, 5.4, sp), sprint = smooth(6.2, 7.8, sp);
    const cadence = lerp(5.6 + sp * 0.9, 4.6 + sp * 1.05, run);
    c.phase += dt * cadence; const p = c.phase, s = Math.sin(p), cs = Math.cos(p);
    const stride = lerp(0.24 + sp * 0.07, 0.62 + sprint * 0.3, run);
    lx = s * stride; rx = -s * stride;
    const kSwing = lerp(0.55, 1.55 + sprint * 0.25, run), kBase = lerp(0.08, 0.2, run);
    lk = kBase + kSwing * Math.max(0, -cs); rk = kBase + kSwing * Math.max(0, cs);
    const arm = lerp(0.28, 0.75 + sprint * 0.3, run);
    ax = -s * arm; bx = s * arm; az = -0.08; bz = 0.08;
    el = er = -lerp(0.2, 1.25 + sprint * 0.2, run);
    el -= Math.max(0, s) * 0.25 * run; er -= Math.max(0, -s) * 0.25 * run;
    bodyX = lerp(0.04, 0.16 + sprint * 0.1, run); bodyY = s * lerp(0.06, 0.16, run);
    hipY = 0.92 - lerp(0.0, 0.05, run) + Math.abs(cs) * lerp(0.02, 0.06, run);
    // lean into turns
    const turn = angDiff(c.lastH === undefined ? c.h : c.lastH, c.h) / Math.max(dt, 1e-3);
    c.turnLean = lerp(c.turnLean || 0, clamp(-turn * sp * 0.018, -0.28, 0.28), Math.min(1, dt * 6));
    rootZ = c.turnLean;
  } else { // idle: breathe and shift weight
    const b = Math.sin(t * 1.7 + (c.phase || 0));
    bodyX = 0.03 + b * 0.012; ax = 0.07 + b * 0.025; bx = 0.07 + b * 0.025; hipY = 0.92 - 0.006 + b * 0.004;
    lk = 0.08; rk = 0.04; rootZ = Math.sin(t * 0.4 + (c.phase || 0)) * 0.015;
  }
  c.lastH = c.h;
  // landing squash
  if (c.landT > 0 && !c.swim && c.state !== 'down') { c.landT -= dt; const f = Math.max(0, c.landT) / 0.25; hipY -= 0.22 * f; lk += 0.9 * f; rk += 0.9 * f; lx -= 0.5 * f; rx -= 0.5 * f; bodyX += 0.25 * f; }
  // upper-body overlays
  if (c.state !== 'down' && !c.swim && !(pk && pk.type !== 'vault')) {
    const wid = m.wid || 'fists';
    if (c.aimT > 0) {
      const pitch = c.isPlayer ? clamp(cam.pitch * 0.9, -0.6, 0.9) : 0;
      bx = -Math.PI / 2 + pitch; er = -0.06; bz = 0.05; bodyY = 0;
      if (TWO_HANDED[wid]) { ax = -Math.PI / 2 + 0.2 + pitch; az = 0.62; el = -0.75; }
      else { ax = -0.3; el = -0.4; }
      rate = 22;
    } else if (c.punchT > 0) {
      const u = 1 - c.punchT / 0.3;
      if (wid === 'bat') { const q = smooth(0, 0.55, u); bx = lerp(-2.7, -0.7, q); bz = lerp(0.9, -0.7, q); er = -0.3; ax = lerp(-2.3, -0.9, q); az = lerp(0.5, -0.2, q); el = -0.9; bodyY = lerp(0.6, -0.7, q); }
      else if (wid === 'grenade') { const q = smooth(0, 0.5, u); bx = lerp(-2.9, -0.8, q); er = lerp(-1.4, -0.1, q); bodyY = lerp(0.4, -0.4, q); }
      else { const q = u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65; bx = -0.5 - 1.1 * q; er = -1.7 + 1.6 * q; bodyY = -0.35 * q; ax = -0.6; el = -1.6; }
      rate = 30;
    }
    if (c.wave) { ax = -2.9; az = -0.4 + Math.sin(t * 8) * 0.35; el = -0.3; }
    else if (c.pose && !(c.aimT > 0) && !(c.punchT > 0)) {
      const P2 = c.pose;
      if (P2 === 'phone') { bx = -1.2; bz = 0.3; er = -2.4; }
      else if (P2 === 'umbrella') { bx = -0.7; bz = 0.14; er = -2.3; }
      else if (P2 === 'talk') { const q = Math.sin(t * 3.1 + c.phase * 2); ax = -0.55 + q * 0.25; az = -0.25; el = -1.1 + q * 0.3; if (q > 0.5) { bx = -0.5; er = -1.0; } bodyY = Math.sin(t * 0.7 + c.phase) * 0.12; }
      else if (P2 === 'hands') { ax = bx = -2.85; az = -0.35; bz = 0.35; el = er = -0.45; bodyX = -0.05; }
      else if (P2 === 'cower') { hipY = 0.5; lx = rx = -1.5; lk = rk = 2.2; bodyX = 0.55; ax = bx = -2.4; az = -0.3; bz = 0.3; el = er = -2.1; }
      else if (P2 === 'dance') { const q = t * 5 + c.phase; bodyY = Math.sin(q) * 0.5; ax = -2.4 + Math.sin(q * 2) * 0.6; bx = -2.4 - Math.sin(q * 2) * 0.6; az = -0.5; bz = 0.5; el = er = -0.6; hipY = 0.88 + Math.abs(Math.sin(q)) * 0.05; lk = 0.2 + Math.max(0, Math.sin(q)) * 0.5; rk = 0.2 + Math.max(0, -Math.sin(q)) * 0.5; }
      else if (P2 === 'cheer') { ax = bx = -2.7 + Math.sin(t * 9 + c.phase) * 0.2; az = -0.5; bz = 0.5; el = er = -0.3; }
      else if (P2 === 'point') { bx = -1.5; er = -0.1; bz = 0.05; }
      rate = 14;
    }
  }
  // apply: ease toward targets
  const e = direct ? 1 : Math.min(1, rate * dt);
  const J = (o, k, v) => { o[k] += (v - o[k]) * e; };
  J(m.legL.rotation, 'x', lx); J(m.legR.rotation, 'x', rx);
  J(m.kneeL.rotation, 'x', lk); J(m.kneeR.rotation, 'x', rk);
  J(m.armL.rotation, 'x', ax); J(m.armR.rotation, 'x', bx);
  J(m.armL.rotation, 'z', az); J(m.armR.rotation, 'z', bz);
  J(m.elbowL.rotation, 'x', el); J(m.elbowR.rotation, 'x', er);
  J(m.body.rotation, 'x', bodyX); J(m.body.rotation, 'y', bodyY);
  J(m.hips.position, 'y', hipY);
  m.legL.rotation.z = m.legR.rotation.z = 0;
  for (const o of [m.legL, m.legR, m.kneeL, m.kneeR, m.armL, m.armR, m.elbowL, m.elbowR]) J(o.rotation, 'y', 0);
  for (const o of [m.kneeL, m.kneeR, m.elbowL, m.elbowR]) J(o.rotation, 'z', 0);
  m.g.rotation.set(rootX, c.h, rootZ);
  if (c.rdQ) { if (c.getUp > 0) { _rQ2.copy(m.g.quaternion); m.g.quaternion.copy(c.rdQ).slerp(_rQ2, smooth(0.65, 0.25, c.getUp)); } else c.rdQ = null; }
  m.g.position.y = c.y + yOff;
}

// ---------- particles ----------
const FX = (() => {
  const MAX = 900;
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX), alpha = new Float32Array(MAX);
  const life = new Float32Array(MAX), maxl = new Float32Array(MAX), vel = new Float32Array(MAX * 3), grow = new Float32Array(MAX), base = new Float32Array(MAX * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('pcol', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('psize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('palpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { scale: { value: innerHeight / 2 }, hdr: { value: 1 } },
    vertexShader: 'attribute vec3 pcol; attribute float psize; attribute float palpha; varying vec3 vC; varying float vA; uniform float scale; void main(){ vC = pcol; vA = palpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = psize * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float hdr; varying vec3 vC; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q); if (d > 0.5) discard; vec3 c = hdr > 0.5 ? vC : vC / max(1.0, max(vC.r, max(vC.g, vC.b))); gl_FragColor = vec4(c, vA * smoothstep(0.5, 0.15, d)); }'
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  let head = 0;
  addEventListener('resize', () => { mat.uniforms.scale.value = innerHeight / 2; });
  const light = new THREE.PointLight(0xffa04a, 0, 32, 2); scene.add(light); // explosions and muzzle flashes light up their surroundings
  const glow = (x, y, z, k) => { if (k >= light.intensity) { light.position.set(x, y + 0.6, z); light.intensity = k; } };
  function emit(x, y, z, vx, vy, vz, l, s, g, r, gg, b) {
    const i = head; head = (head + 1) % MAX;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    life[i] = l; maxl[i] = l; size[i] = s; grow[i] = g; base[i * 3] = r; base[i * 3 + 1] = gg; base[i * 3 + 2] = b;
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b; alpha[i] = 1;
  }
  return {
    emit,
    update(dt) {
      mat.uniforms.hdr.value = GFX.post ? 1 : 0;
      light.intensity = light.intensity > 0.03 ? light.intensity * Math.exp(-dt * 9) : 0;
      for (let i = 0; i < MAX; i++) {
        if (life[i] <= 0) { if (alpha[i] !== 0) { alpha[i] = 0; } continue; }
        life[i] -= dt;
        const t = 1 - life[i] / maxl[i];
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        vel[i * 3 + 1] += (grow[i] < 0 ? -12 : 0.6) * dt;
        size[i] += Math.abs(grow[i]) * dt;
        alpha[i] = life[i] <= 0 ? 0 : (1 - t) * (t < 0.1 ? t * 10 : 1);
        if (grow[i] > 3) { col[i * 3] = base[i * 3] * (1 - t * 0.7); col[i * 3 + 1] = base[i * 3 + 1] * (1 - t * 0.85); col[i * 3 + 2] = base[i * 3 + 2] * (1 - t * 0.9); }
      }
      geo.attributes.position.needsUpdate = geo.attributes.pcol.needsUpdate = geo.attributes.psize.needsUpdate = geo.attributes.palpha.needsUpdate = true;
    },
    smoke(x, y, z, s) { emit(x, y, z, rand(-0.4, 0.4), rand(1, 2), rand(-0.4, 0.4), rand(1.5, 2.5), s || 0.6, 1.4, 0.35, 0.35, 0.36); },
    fire(x, y, z) { emit(x, y, z, rand(-0.5, 0.5), rand(2, 4), rand(-0.5, 0.5), rand(0.4, 0.8), rand(0.6, 1.1), 4, 3.2, rand(1.4, 2.2), 0.45); },
    dust(x, y, z) { emit(x, y, z, rand(-0.6, 0.6), rand(0.3, 1), rand(-0.6, 0.6), rand(0.6, 1.1), 0.5, 1.6, 0.82, 0.78, 0.7); },
    sparks(x, y, z, n) { for (let k = 0; k < n; k++) emit(x, y, z, rand(-5, 5), rand(1, 6), rand(-5, 5), rand(0.2, 0.5), 0.12, -0.01, 5, 4, 1.6); },
    puff(x, y, z) { for (let k = 0; k < 6; k++) emit(x, y, z, rand(-1.5, 1.5), rand(0.5, 2), rand(-1.5, 1.5), 0.35, 0.18, 0.4, 1, 1, 0.95); },
    flash(x, y, z) { emit(x, y, z, 0, 0, 0, 0.06, 0.6, 0.1, 6, 5, 2.6); glow(x, y - 0.6, z, 1.8); },
    explosion(x, y, z) {
      glow(x, y + 0.5, z, 9);
      for (let k = 0; k < 40; k++) emit(x + rand(-1, 1), y + rand(-0.5, 1), z + rand(-1, 1), rand(-6, 6), rand(2, 9), rand(-6, 6), rand(0.5, 1.1), rand(1.2, 2.4), 5, 3.4, rand(1.7, 2.6), 0.6);
      for (let k = 0; k < 24; k++) emit(x + rand(-1.5, 1.5), y + rand(0, 2), z + rand(-1.5, 1.5), rand(-2, 2), rand(1, 4), rand(-2, 2), rand(2, 3.5), rand(1.5, 2.5), 2.2, 0.22, 0.2, 0.2);
      this.sparks(x, y, z, 24);
    }
  };
})();
const fx2 = { skid(v) { FX.emit(v.x - Math.sin(v.h) * v.t.L * 0.4, v.y + 0.25, v.z - Math.cos(v.h) * v.t.L * 0.4, rand(-0.6, 0.6), rand(0.3, 1), rand(-0.6, 0.6), rand(1.2, 2.2), 0.6, 2.4, 0.84, 0.84, 0.86); } }; // tyre smoke

// tracers
const tracers = [];
const TRMAT = new THREE.LineBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.9 });
function tracer(ax, ay, az, bx, by, bz) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(ax, ay, az), new THREE.Vector3(bx, by, bz)]);
  const l = new THREE.Line(g, TRMAT); scene.add(l); tracers.push({ l, t: 0.07 });
}
function updateTracers(dt) { for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.t -= dt; if (t.t <= 0) { scene.remove(t.l); t.l.geometry.dispose(); tracers.splice(i, 1); } } }
