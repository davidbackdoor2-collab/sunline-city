// ---------- more world: Pelican Key causeway, Fort Pelican, strip malls, jeweler, breakable trees ----------
const GUNSHOPS = [];
const JEWEL = { cases: [], glass: null, gems: null, repairT: 0 };
const WIND = { t: { value: 0 }, amt: { value: 1 } };

function buildCauseway() {
  const z = CAUSE.z, w = CAUSE.w, conc = C(0xc9c3b8), dark = C(0x8f8a82), asph = C(0x4a494d);
  const x0 = CAUSE.x0, x1 = -22, seg = 6;
  for (let x = x1; x > x0; x -= seg) {
    const xa = x, xb = Math.max(x0, x - seg), ya = heightAt(xa - 0.01, z), yb = heightAt(xb + 0.01, z);
    sg.quad([xb, yb, z + w], [xa, ya, z + w], [xa, ya, z - w], [xb, yb, z - w], asph); // deck
    sg.quad([xa, ya, z - w], [xa, ya - 1.3, z - w], [xb, yb - 1.3, z - w], [xb, yb, z - w], dark); // fascia
    sg.quad([xb, yb, z + w], [xb, yb - 1.3, z + w], [xa, ya - 1.3, z + w], [xa, ya, z + w], dark);
    for (const s of [-1, 1]) { // jersey barriers
      const zz = z + s * (w - 0.35);
      sg.quad([xb, yb + 0.9, zz - 0.35], [xb, yb + 0.9, zz + 0.35], [xa, ya + 0.9, zz + 0.35], [xa, ya + 0.9, zz - 0.35], conc);
      sg.quad([xa, ya, zz - s * 0.35], [xa, ya + 0.9, zz - s * 0.35], [xb, yb + 0.9, zz - s * 0.35], [xb, yb, zz - s * 0.35], conc);
      sg.quad([xb, yb, zz - s * 0.35], [xb, yb + 0.9, zz - s * 0.35], [xa, ya + 0.9, zz - s * 0.35], [xa, ya, zz - s * 0.35], conc);
      addCollider(xb, s < 0 ? z - w : z + w - 0.7, xa, s < 0 ? z - w + 0.7 : z + w, Math.max(ya, yb) + 0.9, 'w');
    }
    for (let t = 2; t < seg; t += 6) mg.quad([xb + t - 3, lerp(yb, ya, (t - 3) / seg) + 0.04, z + 0.12], [xb + t, lerp(yb, ya, t / seg) + 0.04, z + 0.12], [xb + t, lerp(yb, ya, t / seg) + 0.04, z - 0.12], [xb + t - 3, lerp(yb, ya, (t - 3) / seg) + 0.04, z - 0.12], C(0xf2c230));
  }
  for (let x = x1 - 20; x > x0 + 10; x -= 34) { const y = heightAt(x, z); sg.box(x - 1.2, -3, z - 5, x + 1.2, y - 1.2, z + 5, C(0xb8b2a6)); } // piers into the sea
  for (let x = x1 - 14; x > x0 + 8; x -= 42) for (const s of [-1, 1]) lamp(x, z + s * (w - 1.1), 0, s, heightAt(x, z));
  mapRects.push([x0, z - w, x1, z + w, 'road']);
  sign('PELICAN KEY CAUSEWAY', -30, 7.5, z + w + 0.5, -Math.PI / 2, 12, 1.6, '#1d3d2a', '#fff7ec');
  sg.box(-30.2, 0.18, z + w + 0.3, -29.8, 6.8, z + w + 0.7, C(0x3b3f45));
}

function buildBase() {
  const B = BASE, F = FENCE, sand = C(0xe3c98f), dry = C(0x8f9a62), asph = C(0x4b4c50), lot = C(0x55575c), conc = C(0xb9b4aa), olive = C(0x5b6236), tan = C(0xc9b48a);
  // island: sandy shore sloping into the sea, scrub inside
  sg.box(B.x0, -2, B.z0, B.x1, 0.18, B.z1, sand);
  const wet = C(0x9c7f52), E = 40;
  sg.quad([B.x0, 0.18, B.z0], [B.x1, 0.18, B.z0], [B.x1 + E, -1.72, B.z0 - E], [B.x0 - E, -1.72, B.z0 - E], sand, null, [sand, sand, wet, wet]);
  sg.quad([B.x1, 0.18, B.z1], [B.x0, 0.18, B.z1], [B.x0 - E, -1.72, B.z1 + E], [B.x1 + E, -1.72, B.z1 + E], sand, null, [sand, sand, wet, wet]);
  sg.quad([B.x0, 0.18, B.z1], [B.x0, 0.18, B.z0], [B.x0 - E, -1.72, B.z0 - E], [B.x0 - E, -1.72, B.z1 + E], sand, null, [sand, sand, wet, wet]);
  sg.quad([B.x1, 0.18, B.z0], [B.x1, 0.18, B.z1], [B.x1 + E, -1.72, B.z1 + E], [B.x1 + E, -1.72, B.z0 - E], sand, null, [sand, sand, wet, wet]);
  mapRects.push([B.x0 - 12, B.z0 - 12, B.x1 + 12, B.z1 + 12, 'sand']);
  sg.flat(F.x0, F.z0, F.x1, F.z1, 0.19, dry); mapRects.push([F.x0, F.z0, F.x1, F.z1, 'scrub']);
  const road = (x0, z0, x1, z1) => { sg.flat(x0, z0, x1, z1, 0.2, asph); mapRects.push([x0, z0, x1, z1, 'road']); };
  road(F.x0 + 40, CAUSE.z - 7, B.x1, CAUSE.z + 7); // main road from the gate
  road(-487, F.z0 + 12, -473, F.z1 - 12);         // north-south road
  for (let x = F.x0 + 44; x < B.x1 - 6; x += 7) mg.flat(x, CAUSE.z - 0.12, x + 3.5, CAUSE.z + 0.12, 0.215, C(0xf2c230));
  // runway
  sg.flat(F.x0 + 8, F.z0 + 14, F.x0 + 34, F.z1 - 14, 0.2, C(0x3f4044)); mapRects.push([F.x0 + 8, F.z0 + 14, F.x0 + 34, F.z1 - 14, 'road']);
  for (let z = F.z0 + 40; z < F.z1 - 40; z += 18) mg.flat(F.x0 + 20.6, z, F.x0 + 21.4, z + 9, 0.215, C(0xf4f1ea));
  for (const zz of [F.z0 + 18, F.z1 - 30]) for (let k = 0; k < 8; k++) mg.flat(F.x0 + 10 + k * 3, zz, F.x0 + 11.6 + k * 3, zz + 12, 0.215, C(0xf4f1ea));
  // hangars
  for (const hz of [F.z0 + 22, F.z0 + 84]) {
    const hx0 = F.x0 + 48, hx1 = F.x0 + 102;
    metalBox(hx0, 0.18, hz, hx1, 15, hz + 52, C(0x7d8577), { top: C(0x5d625a), ao: 0.6 }); addCollider(hx0, hz, hx1, hz + 52, 15, 'b'); mapRects.push([hx0, hz, hx1, hz + 52, 'b']);
    sg.box(hx1 - 0.05, 0.18, hz + 6, hx1 + 0.1, 12, hz + 46, C(0x3a3d42));
    for (let k = 1; k < 6; k++) sg.box(hx1 + 0.1, 0.18, hz + 6 + k * 6.7 - 0.15, hx1 + 0.2, 12, hz + 6 + k * 6.7 + 0.15, C(0x55595f));
  }
  // control tower
  { const tx = F.x0 + 46, tz = CAUSE.z + 44; sg.box(tx, 0.18, tz, tx + 9, 20, tz + 9, C(0xd8d4cb), { ao: 0.6 }); sg.box(tx - 1.5, 20, tz - 1.5, tx + 10.5, 24, tz + 10.5, C(0x2b4157)); sg.box(tx - 2, 24, tz - 2, tx + 11, 24.6, tz + 11, C(0x6d6a66)); addCollider(tx, tz, tx + 9, tz + 9, 24.6, 'b'); mapRects.push([tx, tz, tx + 9, tz + 9, 'b']); }
  // helipads with olive helicopters
  for (const hz of [CAUSE.z + 80, CAUSE.z + 120]) { helipad(F.x0 + 96, hz, 0.21); parkSpots.push({ x: F.x0 + 96, z: hz, h: Math.PI / 2, type: 'heli', color: 0x4b5320, base: true }); }
  // barracks
  for (let k = 0; k < 3; k++) { const bz = F.z0 + 26 + k * 30; addBuilding(-466, bz, -398, bz + 18, 7, CV(0xc9b48a, 0.06), C(0x5b6236), { plain: true }); }
  // headquarters and a flag
  addBuilding(-462, CAUSE.z + 32, -408, CAUSE.z + 72, 12, C(0xd8cfc0), C(0x6d6a66), { style: FAC.concrete, plain: true });
  sign('FORT PELICAN HQ', -435, 9.5, CAUSE.z + 31.9, Math.PI, 16, 2.2, '#2f3a1f', '#ffd23f');
  sg.box(-435.15, 0.18, CAUSE.z + 24, -434.85, 13, CAUSE.z + 24.3, C(0xdddddd)); sg.box(-434.85, 10.6, CAUSE.z + 24.1, -434.75, 12.8, CAUSE.z + 27.6, C(0x2f5a2a));
  // motor pool: tanks and trucks
  const mx0 = -462, mz0 = F.z1 - 92, mx1 = F.x1 - 14, mz1 = F.z1 - 8;
  sg.flat(mx0, mz0, mx1, mz1, 0.2, lot); mapRects.push([mx0, mz0, mx1, mz1, 'lot']);
  for (let k = 0; k < 6; k++) mg.flat(mx0 + 8 + k * 14, mz0 + 4, mx0 + 8.2 + k * 14, mz0 + 26, 0.215, C(0xf4f1ea));
  parkSpots.push({ x: mx0 + 15, z: mz0 + 15, h: 0, type: 'tank', base: true }, { x: mx0 + 43, z: mz0 + 15, h: 0, type: 'tank', base: true });
  for (let k = 0; k < 3; k++) parkSpots.push({ x: mx0 + 12 + k * 16, z: mz1 - 18, h: Math.PI, type: 'armytruck', base: true });
  metalBox(mx1 - 34, 0.18, mz1 - 34, mx1 - 4, 9, mz1 - 4, C(0x7d8577), { top: C(0x5d625a), ao: 0.6 }); addCollider(mx1 - 34, mz1 - 34, mx1 - 4, mz1 - 4, 9, 'b'); mapRects.push([mx1 - 34, mz1 - 34, mx1 - 4, mz1 - 4, 'b']);
  // fuel tanks and crates
  for (let k = 0; k < 3; k++) { const fx = F.x1 - 52 + k * 12; sg.box(fx, 0.18, F.z0 + 14, fx + 8, 7, F.z0 + 22, C(0xeeeeea), { ao: 0.7 }); addCollider(fx, F.z0 + 14, fx + 8, F.z0 + 22, 7, 'b'); mapRects.push([fx, F.z0 + 14, fx + 8, F.z0 + 22, 'b']); }
  for (let k = 0; k < 8; k++) { const cx = -520 + (k % 4) * 7, cz = F.z0 + 148 + Math.floor(k / 4) * 6, h = 1.2 + (k % 3) * 0.6; sg.box(cx, 0.18, cz, cx + 2.4, 0.18 + h, cz + 2.4, C(0x6e6a3a)); addCollider(cx, cz, cx + 2.4, cz + 2.4, 0.18 + h, 'b'); }
  // sandbags by the gate (low enough to vault)
  for (const [sx, sz] of [[F.x1 - 18, CAUSE.z - 16], [F.x1 - 18, CAUSE.z + 13], [F.x1 - 40, CAUSE.z - 24], [F.x1 - 40, CAUSE.z + 21]]) { sg.box(sx, 0.18, sz, sx + 6, 1.15, sz + 2.4, C(0xb5a27a)); addCollider(sx, sz, sx + 6, sz + 2.4, 1.15, 'h'); }
  // guard booth and gate
  sg.box(F.x1 + 3, 0.18, CAUSE.z - 14, F.x1 + 9, 3.2, CAUSE.z - 9, C(0xe8e2d6), { top: C(0x5b6236) }); addCollider(F.x1 + 3, CAUSE.z - 14, F.x1 + 9, CAUSE.z - 9, 3.2, 'b');
  sg.box(F.x1 + 2.6, 0.18, CAUSE.z - 9, F.x1 + 3.2, 1.2, CAUSE.z - 8.4, C(0xdddddd)); sg.box(F.x1 + 2.7, 1.1, CAUSE.z - 8.8, F.x1 + 3.1, 9, CAUSE.z - 8.5, C(0xe23b3b));
  sign('FORT PELICAN', F.x1 + 1, 6.5, CAUSE.z + 14, -Math.PI / 2, 10, 1.8, '#2f3a1f', '#fff7ec');
  sign('RESTRICTED AREA · NO ENTRY', F.x1 + 1, 4.2, CAUSE.z + 14, -Math.PI / 2, 10, 1.1, '#e23b3b', '#ffffff');
  // watchtowers
  for (const [wx, wz] of [[F.x0 + 6, F.z0 + 6], [F.x1 - 6, F.z0 + 6], [F.x0 + 6, F.z1 - 6], [F.x1 - 6, F.z1 - 6]]) {
    for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { sg.box(wx + ox - 0.18, 0.18, wz + oz - 0.18, wx + ox + 0.18, 7, wz + oz + 0.18, C(0x6a5a44)); addCollider(wx + ox - 0.2, wz + oz - 0.2, wx + ox + 0.2, wz + oz + 0.2, 7, 'p2'); }
    sg.box(wx - 2.2, 7, wz - 2.2, wx + 2.2, 7.3, wz + 2.2, C(0x6a5a44)); sg.box(wx - 2.2, 7.3, wz - 2.2, wx + 2.2, 8.4, wz + 2.2, C(0x8a7a5a)); sg.box(wx - 2.5, 10, wz - 2.5, wx + 2.5, 10.4, wz + 2.5, C(0x4a4a3a));
  }
  for (let x = F.x0 + 50; x < F.x1; x += 34) for (const s of [-1, 1]) lamp(x, CAUSE.z + s * 8.5, 0, s);
  for (let z = F.z0 + 24; z < F.z1 - 20; z += 40) lamp(-489, z, -1, 0);
  // shore palms outside the fence
  for (let x = B.x0 + 14; x < B.x1 - 10; x += 26) { palm(x + srand() * 6, B.z0 + 8, 0.95); palm(x + srand() * 6, B.z1 - 8, 0.95); }
  for (let z = B.z0 + 30; z < B.z1 - 20; z += 30) if (Math.abs(z - CAUSE.z) > 20) palm(B.x1 - 6, z + srand() * 5, 0.9);
  // the fence itself is drawn by buildFence(); colliders here (a gap for the gate on the east side)
  const fw = (x0, z0, x1, z1) => addCollider(x0, z0, x1, z1, 3.2, 'w');
  fw(F.x0 - 0.2, F.z0 - 0.2, F.x1 + 0.2, F.z0 + 0.2); fw(F.x0 - 0.2, F.z1 - 0.2, F.x1 + 0.2, F.z1 + 0.2);
  fw(F.x0 - 0.2, F.z0, F.x0 + 0.2, F.z1);
  fw(F.x1 - 0.2, F.z0, F.x1 + 0.2, CAUSE.z - 9); fw(F.x1 - 0.2, CAUSE.z + 9, F.x1 + 0.2, F.z1);
  TOKEN_EXTRA.push([F.x0 + 46 + 4.5, CAUSE.z + 48.5, 24.6 + 1.3], [B.x0 + 20, B.z1 - 20, 1.2]);
}
function buildFence() {
  const F = FENCE, cv2 = document.createElement('canvas'); cv2.width = cv2.height = 64;
  const g = cv2.getContext('2d'); g.strokeStyle = 'rgba(200,205,210,1)'; g.lineWidth = 2.2;
  for (let k = -64; k < 128; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); }
  const tex = new THREE.CanvasTexture(cv2); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const G = new Geo(), H = 3.2, run = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az); G.quad([ax, 0.18, az], [bx, 0.18, bz], [bx, H, bz], [ax, H, az], C(0xffffff), [0, 0, L / 2.4, 0, L / 2.4, 1.3, 0, 1.3]); for (let t = 0; t <= L; t += 4) { const x = lerp(ax, bx, t / L), z = lerp(az, bz, t / L); sg.box(x - 0.06, 0.18, z - 0.06, x + 0.06, H + 0.3, z + 0.06, C(0x8d9196)); } };
  run(F.x0, F.z0, F.x1, F.z0); run(F.x1, F.z1, F.x0, F.z1); run(F.x0, F.z1, F.x0, F.z0);
  run(F.x1, F.z0, F.x1, CAUSE.z - 9); run(F.x1, CAUSE.z + 9, F.x1, F.z1);
  const m = new THREE.Mesh(G.build(), new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5 }));
  m.castShadow = true; scene.add(m);
}
const inBase = (x, z) => x > FENCE.x0 && x < FENCE.x1 && z > FENCE.z0 && z < FENCE.z1;

// a strip mall: parking up front, three storefronts, the middle one sometimes a gun store
function buildStripMall(i, j, ix0, iz0, ix1, iz1, cx) {
  sg.flat(ix0, iz0, ix1, iz0 + 22, 0.2, C(0x4a4c52)); mapRects.push([ix0, iz0, ix1, iz0 + 22, 'lot']);
  for (let k = 0; k < 9; k++) { const sx = ix0 + 4 + k * 6.2; mg.flat(sx - 0.08, iz0 + 3, sx + 0.08, iz0 + 11, 0.23, C(0xf4f1ea)); if (k < 8 && srand() < 0.6) parkSpots.push({ x: sx + 3.1, z: iz0 + 7, h: 0, lot: true }); }
  const bz0 = iz0 + 22, bz1 = iz0 + 38;
  addBuilding(ix0 + 1, bz0, ix1 - 1, bz1, 6.5, CV(0xe9dcc6, 0.08), C(0x6d6a66), { plain: true, front: KIND.shop });
  const units = [['BRASS & BARREL', '#1b1b1b', '#ffd23f', 0x1b1b1b], ['QUIK MART', '#2f7bff', '#ffffff', 0x2f7bff], ['SUNNY SUDS', '#19d3a2', '#1b0d12', 0x19d3a2]];
  units.forEach(([name, bgc, fg, aw], k) => {
    const ux0 = ix0 + 1 + k * 19.3, ux1 = ux0 + 19.3, ucx = (ux0 + ux1) / 2;
    sg.box(ux0 + 0.6, 3.4, bz0 - 2.2, ux1 - 0.6, 3.7, bz0, C(aw));
    sign(name, ucx, 4.9, bz0 - 0.1, Math.PI, 12, 1.5, bgc, fg, true);
    if (k === 0) GUNSHOPS.push({ x: ucx, z: bz0 - 2.6, name: 'Brass & Barrel', face: Math.PI });
  });
  for (let k = 0; k < 3; k++) roundTree(ix0 + 10 + k * 20, bz1 + 9 + srand() * 6, 0.9 + srand() * 0.3);
}

// Corinne Fine Jewelry: an open-air pavilion of display cases in front of the store
function buildJeweler(i, j, ix0, iz0, ix1, iz1, cx) {
  sg.box(ix0, 0.18, iz0, ix1, 0.24, iz0 + 26, C(0xe8e1d4)); mapRects.push([ix0, iz0, ix1, iz0 + 26, 'walk']);
  tower(ix0 + 2, iz0 + 26, ix1 - 2, iz1 - 2, 34, C(0xd8cfc0), { style: FAC.stone, plain: true });
  sign('CORINNE FINE JEWELRY', cx, 6.2, iz0 + 25.85, Math.PI, 22, 2.4, '#1b1b1b', '#f2d27a', true);
  const ax0 = ix0 + 7, ax1 = ix1 - 7, az0 = iz0 + 3, az1 = iz0 + 23;
  sg.box(ax0, 4.4, az0, ax1, 4.8, az1, C(0xf7f1e4)); sg.box(ax0 - 0.3, 4.1, az0 - 0.3, ax1 + 0.3, 4.4, az1 + 0.3, C(0xc9a24a));
  for (const [px, pz] of [[ax0, az0], [ax1, az0], [ax0, az1], [ax1, az1]]) { sg.box(px - 0.2, 0.24, pz - 0.2, px + 0.2, 4.4, pz + 0.2, C(0xc9a24a)); addCollider(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2, 4.4, 'p'); }
  const gm = new THREE.Matrix4();
  for (const z of [iz0 + 9, iz0 + 17]) for (const x of [ix0 + 16, ix0 + 30, ix0 + 44]) {
    sg.box(x - 0.9, 0.24, z - 0.55, x + 0.9, 1.0, z + 0.55, C(0x2a2a2e)); sg.box(x - 0.95, 1.0, z - 0.6, x + 0.95, 1.05, z + 0.6, C(0xc9a24a));
    const c = addCollider(x - 0.95, z - 0.6, x + 0.95, z + 0.6, 1.62, 'b');
    const K = { x, z, c, broken: false, t: 0, i: JEWEL.cases.length }; c.jewel = K; JEWEL.cases.push(K);
  }
  // glass and gems are instanced so each case can be smashed on its own
  const n = JEWEL.cases.length;
  const glass = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.56, 1.1), envMat(new THREE.MeshStandardMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.3, roughness: 0.04, metalness: 0.1, depthWrite: false }), 1.6), n);
  const GG = new Geo(); for (let k = 0; k < 7; k++) { const gx = -0.6 + k * 0.2, col = C([0xff3b5c, 0x2fd8ff, 0x3dff8b, 0xfff4b0, 0xc77dff, 0xffffff, 0xff9f1c][k]); GG.box(gx - 0.05, 0, -0.05, gx + 0.05, 0.12, 0.05, col); }
  const gems = new THREE.InstancedMesh(GG.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.3, emissive: 0x332244 }), n);
  for (const K of JEWEL.cases) { gm.makeTranslation(K.x, 1.33, K.z); glass.setMatrixAt(K.i, gm); gm.makeTranslation(K.x, 1.06, K.z); gems.setMatrixAt(K.i, gm); }
  glass.renderOrder = 4; scene.add(glass, gems); JEWEL.glass = glass; JEWEL.gems = gems;
  JEWEL.at = [cx, iz0 + 13];
}
function smashCase(K, by) {
  if (!K || K.broken) return false;
  K.broken = true; K.t = GAME.time; K.c.h = 1.05;
  const z0 = new THREE.Matrix4().makeScale(0, 0, 0);
  JEWEL.glass.setMatrixAt(K.i, z0); JEWEL.glass.instanceMatrix.needsUpdate = true;
  JEWEL.gems.setMatrixAt(K.i, z0); JEWEL.gems.instanceMatrix.needsUpdate = true;
  for (let k = 0; k < 26; k++) FX.emit(K.x + rand(-0.9, 0.9), 1.3, K.z + rand(-0.5, 0.5), rand(-3, 3), rand(1, 4), rand(-3, 3), rand(0.4, 0.9), 0.12, -0.01, 0.8, 0.95, 1);
  sfx.glass(K.x, K.z);
  if (by === 'player') {
    if (MS.active && MS.data.jewel) MS.data.jewel.loot++;
    else { addMoney(randi(250, 600)); notify('<b>Smash and grab.</b> Somebody is calling it in.'); crime('robbery', K.x, K.z); }
  }
  return true;
}
function caseNear(x, z, r) { for (const K of JEWEL.cases) if (!K.broken && Math.abs(K.x - x) < r + 0.9 && Math.abs(K.z - z) < r + 0.6) return K; return null; }
function updateJewels(dt) {
  JEWEL.repairT -= dt; if (JEWEL.repairT > 0) return; JEWEL.repairT = 3;
  if (MS.active && MS.data.jewel) return;
  const t = player.vehicle || player, gm = new THREE.Matrix4();
  for (const K of JEWEL.cases) if (K.broken && GAME.time - K.t > 90 && d2(K.x, K.z, t.x, t.z) > 150 * 150) {
    K.broken = false; K.c.h = 1.62;
    gm.makeTranslation(K.x, 1.33, K.z); JEWEL.glass.setMatrixAt(K.i, gm); gm.makeTranslation(K.x, 1.06, K.z); JEWEL.gems.setMatrixAt(K.i, gm);
    JEWEL.glass.instanceMatrix.needsUpdate = JEWEL.gems.instanceMatrix.needsUpdate = true;
  }
}
function resetJewels() { for (const K of JEWEL.cases) { K.t = -999; } JEWEL.repairT = 0; const keep = GAME.time; GAME.time = 1e9; for (const K of JEWEL.cases) if (K.broken) { K.broken = false; K.c.h = 1.62; const gm = new THREE.Matrix4(); gm.makeTranslation(K.x, 1.33, K.z); JEWEL.glass.setMatrixAt(K.i, gm); gm.makeTranslation(K.x, 1.06, K.z); JEWEL.gems.setMatrixAt(K.i, gm); } GAME.time = keep; JEWEL.glass.instanceMatrix.needsUpdate = JEWEL.gems.instanceMatrix.needsUpdate = true; }

// ---------- breakable trees: instanced, swaying in the wind, knocked flat by cars ----------
const TREES = { meshes: {}, falling: [], broken: [], repairT: 0 };
function swayMat(mat, leaves) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.windT = WIND.t; sh.uniforms.windAmt = WIND.amt;
    sh.vertexShader = 'uniform float windT;\nuniform float windAmt;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
    float swPh = instanceMatrix[3].x * 0.071 + instanceMatrix[3].z * 0.053;
  #else
    float swPh = 0.0;
  #endif
  float swH = max(position.y - 1.0, 0.0);
  float sw = (sin(windT * 1.3 + swPh) * 0.6 + sin(windT * 2.7 + swPh * 1.7) * 0.3) * windAmt * 0.0065 * swH * swH;
  ${leaves ? 'sw += sin(windT * 7.0 + position.x * 3.0 + position.z * 2.0 + swPh) * 0.025 * windAmt * swH * 0.3;' : ''}
  transformed.x += sw; transformed.z += sw * 0.55;${leaves ? '\n  vLP = position * 5.5 + swPh * 9.0; vLk = uv.x;' : ''}`);
    if (!leaves) return;
    sh.vertexShader = 'varying vec3 vLP;\nvarying float vLk;\n' + sh.vertexShader;
    sh.fragmentShader = `varying vec3 vLP;
varying float vLk;
float lH(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float lN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lH(i), lH(i + vec3(1,0,0)), f.x), mix(lH(i + vec3(0,1,0)), lH(i + vec3(1,1,0)), f.x), f.y), mix(mix(lH(i + vec3(0,0,1)), lH(i + vec3(1,0,1)), f.x), mix(lH(i + vec3(0,1,1)), lH(i + vec3(1,1,1)), f.x), f.y), f.z); }
` + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (vLk > 0.9) { // round crowns: clumps of leaves with gaps, and a ragged edge where the crown turns away
    float a = lN(vLP), b = lN(vLP * 2.7 + 5.0), k = a * 0.6 + b * 0.4;
    if (abs(dot(normal, normalize(vViewPosition))) < (b - 0.32) * 0.95) discard;
    diffuseColor.rgb *= 0.55 + 0.9 * k;
    normal = normalize(normal + (vec3(lN(vLP * 1.6 + 11.0), lN(vLP * 1.6 + 23.0), lN(vLP * 1.6 + 37.0)) - 0.5) * 1.5);
  }`);
  };
  mat.customProgramCacheKey = () => 'sway' + (leaves ? 1 : 0);
  return mat;
}
function treeTemplates(hi) {
  const PT = new Geo(), PF = new Geo(), RT = new Geo(), RF = new Geo();
  let px = 0, py = 0.0; const sl = 1.35;
  // palm: ringed trunk that leans as it rises, drooping fronds cut into leaflets
  const lr = bdRand(11, 7), rings = hi ? 12 : 4; // same dice for both qualities
  for (let k = 0; k < rings; k++) { const h = sl * 6 / rings, t = k / rings, r = lerp(0.24, 0.15, t); px = 1.32 * t * t; PT.cyl(px, py, 0, r, r * (hi ? 1.14 : 0.95), h + 0.03, hi ? 9 : 4, k % 2 ? C(0x8a6a4a) : C(0x7a5c3e)); py += h; }
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * TAU + lr() * 0.4, up = 0.75 - (k % 3) * 0.42, len = 3.1 + lr() * 0.5, F = hi ? 8 : 3, cs = Math.cos(a), sn = Math.sin(a), rib = [];
    for (let i = 0; i <= F; i++) { const t = i / F; rib.push([px + cs * len * t * (1 - 0.12 * t), py + (up * t - (1.15 + up * 0.5) * t * t) * 1.5, sn * len * t * (1 - 0.12 * t)]); }
    const col = new THREE.Color(0x3f9b46).multiplyScalar(0.8 + lr() * 0.35), tip = col.clone().multiplyScalar(1.25), sx = -sn, sz = cs;
    for (let i = 0; i < F; i++) for (const s of [-1, 1]) {
      const p = rib[i], n = rib[i + 1], w = 0.95 * Math.sin(Math.PI * (0.12 + 0.8 * (i + 0.5) / F)), mx = lerp(p[0], n[0], 0.72), mz = lerp(p[2], n[2], 0.72), my = lerp(p[1], n[1], 0.72);
      const o1 = [n[0] + s * sx * w + cs * 0.3, n[1] - w * 0.42, n[2] + s * sz * w + sn * 0.3], i1 = PF.p.length / 3;
      PF.quad(p, [mx, my, mz], o1, [lerp(p[0], o1[0], 0.6), lerp(p[1], o1[1], 0.6) + 0.06, lerp(p[2], o1[2], 0.6)], col, null, [col, col, tip, tip]);
      for (let v = i1; v < i1 + 4; v++) { PF.n[v * 3] = s * sx * 0.35; PF.n[v * 3 + 1] = 0.93; PF.n[v * 3 + 2] = s * sz * 0.35; } // lit from above, whichever way the leaflet winds
    }
  }
  if (hi) for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; PF.rbox(px + Math.cos(a) * 0.22 - 0.13, py - 0.34, Math.sin(a) * 0.22 - 0.13, px + Math.cos(a) * 0.22 + 0.13, py - 0.06, Math.sin(a) * 0.22 + 0.13, C(0x6f5a2c), 0.09, true); } // coconuts
  PF.cyl(px, py - 0.25, 0, 0.17, 0.05, 0.5, 8, C(0x5a7a32));
  // broadleaf: tapered trunk, two boughs, a crown of lumpy leaf masses darker on their undersides
  RT.cyl(0, 0, 0, 0.3, 0.2, 0.5, hi ? 9 : 4, C(0x6b4e35)); RT.cyl(0, 0.5, 0, 0.2, 0.15, 2.1, hi ? 9 : 4, C(0x6b4e35));
  if (hi) for (const [ax, az] of [[0.55, 0.25], [-0.5, -0.3]]) for (let k = 0; k < 4; k++) RT.cyl(ax * k / 3, 2.1 + k * 0.32, az * k / 3, 0.11, 0.09, 0.4, 6, C(0x6b4e35));
  for (const [x, y, z, r] of [[0, 3.7, 0, 1.5], [1.05, 3.3, 0.35, 1.05], [-1.0, 3.4, -0.4, 1.1], [0.2, 3.25, -1.1, 1.0], [-0.25, 3.3, 1.1, 1.05], [0.15, 4.85, 0.1, 1.05]]) {
    const g = new THREE.IcosahedronGeometry(1, hi ? 2 : 0), A = g.attributes.position;
    const pt = i => { const v = [A.getX(i), A.getY(i), A.getZ(i)], k = r * (1 + 0.1 * Math.sin(v[0] * 7.3 + x * 9) * Math.sin(v[1] * 6.1 + y) + 0.09 * Math.sin(v[2] * 8.7 + z * 5) * Math.sin(v[0] * 11.0)); return [v, [x + v[0] * k, y + v[1] * k * 0.88, z + v[2] * k]]; };
    for (let i = 0; i < A.count; i += 3) for (const q2 of [pt(i), pt(i + 1), pt(i + 2)]) { const [n, p] = q2, s = (0.72 + 0.4 * smooth(-0.6, 0.8, n[1])) * (0.92 + 0.16 * Math.sin(p[0] * 9 + p[1] * 7) * Math.sin(p[2] * 8)); RF.idx.push(RF.p.length / 3); RF.p.push(...p); RF.n.push(...n); RF.c.push(s, s, s); RF.uv.push(1, 0); }
  }
  return { palm: [PT.build(), PF.build()], round: [RT.build(), RF.build()] };
}
const _tm = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _te = new THREE.Euler(), _tv = new THREE.Vector3(), _ts = new THREE.Vector3(), _tc = new THREE.Color();
function treeMatrix(T) {
  _te.set(T.lean * 0.12, T.la, 0, 'YXZ'); _tq.setFromEuler(_te);
  _tv.set(T.x, T.y || heightAt(T.x, T.z), T.z); _ts.setScalar(T.s);
  return _tm.compose(_tv, _tq, _ts);
}
function buildTrees() {
  const tpl = treeTemplates(true), far = treeTemplates(false);
  TREES.tpl = tpl;
  TREES.trunkMat = swayMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), false);
  TREES.leafMat = swayMat(envMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), 0.5), true);
  for (const kind of ['palm', 'round']) {
    const list = treeList.filter(t => t.kind === kind);
    list.forEach((t, i) => { t.i = i; t.y = heightAt(t.x, t.z); });
    const trunk = new LodInstances(tpl[kind][0], far[kind][0], TREES.trunkMat, list.length, 95), leaves = new LodInstances(tpl[kind][1], far[kind][1], TREES.leafMat, list.length, 95);
    for (const t of list) {
      treeMatrix(t); trunk.set(t.i, _tm); leaves.set(t.i, _tm);
      if (kind === 'palm') _tc.setRGB(0.9 * t.tint, t.tint, 0.9 * t.tint); else _tc.copy(t.col);
      leaves.color(t.i, _tc);
    }
    TREES.meshes[kind] = [trunk, leaves];
  }
}
function setTreeVisible(T, on) {
  const [trunk, leaves] = TREES.meshes[T.kind];
  if (on) treeMatrix(T); else _tm.makeScale(0, 0, 0);
  trunk.set(T.i, _tm); leaves.set(T.i, _tm);
}
function breakTree(T, ix, iz, spd) {
  if (!T || T.broken) return;
  T.broken = true; T.t = GAME.time; T.c.h = -1;
  setTreeVisible(T, false); TREES.broken.push(T);
  const [tg, lg] = TREES.tpl[T.kind];
  const lc = lg.clone(), col = lc.attributes.color, tint = T.kind === 'palm' ? new THREE.Color(0.9 * T.tint, T.tint, 0.9 * T.tint) : T.col;
  for (let k = 0; k < col.count; k++) col.setXYZ(k, col.getX(k) * tint.r, col.getY(k) * tint.g, col.getZ(k) * tint.b);
  const g = new THREE.Group(), a = new THREE.Mesh(tg, TREES.trunkMat), b = new THREE.Mesh(lc, TREES.leafMat);
  a.castShadow = b.castShadow = true; g.add(a, b); g.scale.setScalar(T.s); scene.add(g);
  const l = Math.hypot(ix, iz) || 1; ix /= l; iz /= l;
  TREES.falling.push({ g, T, lc, yaw: T.la, axis: new THREE.Vector3(iz, 0, -ix), ang: 0.05, av: 0.4 + Math.min(spd, 40) * 0.04, x: T.x, z: T.z, t: 0, landed: false });
  const top = T.kind === 'palm' ? 8 : 4.5;
  for (let k = 0; k < 30; k++) FX.emit(T.x + rand(-2, 2), top * T.s + rand(-1, 1), T.z + rand(-2, 2), rand(-3, 3) + ix * 3, rand(-1, 2), rand(-3, 3) + iz * 3, rand(0.8, 1.6), rand(0.15, 0.3), -0.01, 0.25 * tint.r + 0.1, 0.5 * tint.g + 0.15, 0.2 * tint.b);
  for (let k = 0; k < 8; k++) FX.emit(T.x, 0.6, T.z, rand(-2, 2), rand(1, 4), rand(-2, 2), rand(0.4, 0.8), 0.12, -0.01, 0.55, 0.4, 0.25);
  sfx.crack(T.x, T.z);
}
function breakTreesNear(x, z, R) {
  queryRect(x - R, z - R, x + R, z + R, _lq2);
  for (const c of _lq2) if (c.tree && !c.tree.broken && Math.hypot(c.tree.x - x, c.tree.z - z) < R) breakTree(c.tree, c.tree.x - x, c.tree.z - z, 18);
}
const _tqa = new THREE.Quaternion(), _tqb = new THREE.Quaternion();
function updateTrees(dt) {
  for (let i = TREES.falling.length - 1; i >= 0; i--) {
    const f = TREES.falling[i]; f.t += dt;
    const lim = Math.PI / 2 - 0.08;
    if (f.ang < lim) {
      f.av += 5.5 * Math.sin(f.ang + 0.1) * dt; f.ang = Math.min(lim, f.ang + f.av * dt);
      if (f.ang >= lim && !f.landed) { f.landed = true; sfx.thud(f.x, f.z); for (let k = 0; k < 10; k++) FX.dust(f.x + f.axis.z * k * 0.7 * f.T.s, heightAt(f.x, f.z) + 0.3, f.z - f.axis.x * k * 0.7 * f.T.s); }
    }
    _tqa.setFromAxisAngle(f.axis, f.ang); _tqb.setFromAxisAngle(_lup, f.yaw);
    f.g.quaternion.multiplyQuaternions(_tqa, _tqb);
    f.g.position.set(f.x, f.T.y, f.z);
    if (f.t > 40 && !inView(f.x, f.z, 220)) { scene.remove(f.g); f.lc.dispose(); TREES.falling.splice(i, 1); }
  }
  TREES.repairT -= dt; if (TREES.repairT > 0) return; TREES.repairT = 2.5;
  const t = player.vehicle || player;
  for (let i = TREES.broken.length - 1; i >= 0; i--) {
    const T = TREES.broken[i];
    if (GAME.time - T.t < 90 || d2(T.x, T.z, t.x, t.z) < 180 * 180 || inView(T.x, T.z, 400)) continue;
    const k = TREES.falling.findIndex(f => f.T === T); if (k >= 0) { scene.remove(TREES.falling[k].g); TREES.falling[k].lc.dispose(); TREES.falling.splice(k, 1); }
    T.broken = false; T.c.h = T.h; setTreeVisible(T, true); TREES.broken.splice(i, 1);
  }
}
function resetTrees() {
  for (const f of TREES.falling) { scene.remove(f.g); f.lc.dispose(); }
  TREES.falling.length = 0;
  for (const T of TREES.broken) { T.broken = false; T.c.h = T.h; setTreeVisible(T, true); }
  TREES.broken.length = 0;
}
// a car hitting a tree: slow ones stop, fast or heavy ones flatten it
function treeHit(v, T) {
  const sp = Math.hypot(v.vx, v.vz);
  const need = v.t.tank ? 1.2 : T.kind === 'palm' ? (v.t.mass >= 1.8 ? 4 : 7) : (v.t.mass >= 1.8 ? 4.5 : 8);
  if (sp < need || v.t.bike) return false;
  breakTree(T, v.vx, v.vz, sp);
  const keep = v.t.tank ? 0.97 : 0.72; v.vx *= keep; v.vz *= keep;
  if (!v.t.tank) vehicleDamage(v, 25 + sp * 2);
  if (v === player.vehicle) cam.shake = Math.min(1, cam.shake + 0.25);
  return true;
}

// bushes and flower beds in the parks (decoration only)
function buildBushes() {
  const spots = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < NZ; j++) {
    const dk = districtOf(i, j); if (dk !== 'park') continue;
    const ix0 = i * P + HR + SWK, iz0 = j * P + HR + SWK, ix1 = (i + 1) * P - HR - SWK, iz1 = (j + 1) * P - HR - SWK, cx = (ix0 + ix1) / 2, cz = (iz0 + iz1) / 2;
    for (let k = 0; k < 26; k++) {
      const x = lerp(ix0 + 2, ix1 - 2, Math.random()), z = lerp(iz0 + 2, iz1 - 2, Math.random());
      if (Math.abs(x - cx) < 3 || Math.abs(z - cz) < 3 || (z > cz + 6 && z < cz + 24 && Math.abs(x - cx) < 11)) continue;
      spots.push([x, z, rand(0.5, 1.1), pick([0x4a8a3a, 0x3f7f3a, 0x5a9a45, 0x6aa84f, 0xd9486f, 0xf2c230, 0xf4f1ea])]);
    }
  }
  for (let z = BASE.z0 + 16; z < BASE.z1 - 16; z += 9) for (const x of [BASE.x0 + 10, BASE.x1 - 12]) if (Math.abs(z - CAUSE.z) > 14) spots.push([x + rand(-4, 4), z, rand(0.6, 1.2), 0x6b7a3a]);
  const bg0 = new THREE.IcosahedronGeometry(0.9, 1); { const a = bg0.attributes, v = a.position; for (let i = 0; i < v.count; i++) { const x = v.getX(i), y = v.getY(i), z = v.getZ(i), k = 1 + 0.14 * Math.sin(x * 7 + z * 3) * Math.sin(y * 6 + x * 2); v.setXYZ(i, x * k, y * k, z * k); a.uv.setXY(i, 1, 0); } } // lumpy, leafy
  const im = new THREE.InstancedMesh(bg0, swayMat(envMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), 0.4), true), spots.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  spots.forEach(([x, z, s, col], i) => { m.makeScale(s * 1.3, s * 0.85, s * 1.3); m.setPosition(x, heightAt(x, z) + s * 0.45, z); im.setMatrixAt(i, m); c.set(col); im.setColorAt(i, c); });
  im.castShadow = true; im.receiveShadow = true; scene.add(im);
}
