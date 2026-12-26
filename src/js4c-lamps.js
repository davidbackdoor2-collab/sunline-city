// ---------- breakable street lamps ----------
// Every lamp is one instance in three instanced meshes (pole, glowing head, light pool), so a
// single lamp can be hidden when it snaps and a loose copy can topple over in its place.
const LAMP = { geo: null, ims: [], poleMat: null, dead: new THREE.MeshLambertMaterial({ color: 0x5a5a55 }), falling: [], broken: [], repairT: 0 };
const _lm4 = new THREE.Matrix4(), _lzero = new THREE.Matrix4().makeScale(0, 0, 0), _lqa = new THREE.Quaternion(), _lqb = new THREE.Quaternion(), _lup = new THREE.Vector3(0, 1, 0), _lq2 = [];
// volumetric cone of light under each lamp head: faint on a clear night, thick in rain
const CONE_GEO = (() => { const g = new THREE.ConeGeometry(2.7, 5.85, 20, 1, true); g.translate(1.8, 6.05 - 5.85 / 2, 0); return g; })();
const CONE_MAT = new THREE.ShaderMaterial({
  uniforms: { op: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  vertexShader: 'varying float vH; varying float vE; void main(){ vH = clamp((position.y - 0.2) / 5.85, 0.0, 1.0); vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal); vE = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform float op; varying float vH; varying float vE; void main(){ float a = mix(0.12, 1.0, vH * vH) * pow(vE, 1.6) * op; gl_FragColor = vec4(vec3(1.0, 0.84, 0.58) * a, 1.0); }'
});
CONE_MAT.visible = false;
function buildLamps(lmat, pmat) {
  const pc = C(0x3b3f45), PG = new Geo(), HG = new Geo(), OG = new Geo(), r = 6.5;
  PG.cyl(0, 0.18, 0, 0.2, 0.17, 0.35, 12, pc, pc); PG.cyl(0, 0.53, 0, 0.17, 0.1, 0.12, 12, pc); PG.cyl(0, 0.65, 0, 0.1, 0.065, 5.3, 12, pc); // base and tapered pole
  { let a = [0, 5.9]; for (let k = 1; k <= 8; k++) { const t = k / 8, b = [1.75 * Math.sin(t * Math.PI / 2), 5.9 + 0.48 * Math.sin(t * Math.PI / 2 * 1.15)]; // curved arm
    for (const [y0, y1, z0, z1] of [[-0.05, 0.05, -0.05, 0.05]]) { const A = [a[0], a[1] + y0, z0], B = [b[0], b[1] + y0, z0]; PG.quadN([a[0], a[1] + y1, z0], [b[0], b[1] + y1, z0], [b[0], b[1] + y1, z1], [a[0], a[1] + y1, z1], pc, [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]); PG.quadN(A, B, [b[0], b[1] + y0, z1], [a[0], a[1] + y0, z1], pc, [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
      for (const [z, s] of [[z0, -1], [z1, 1]]) PG.quadN([a[0], a[1] + y0, z], [b[0], b[1] + y0, z], [b[0], b[1] + y1, z], [a[0], a[1] + y1, z], pc, [0, 0, s], [0, 0, s], [0, 0, s], [0, 0, s]); } a = b; } }
  PG.rbox(1.42, 6.26, -0.36, 2.2, 6.44, 0.36, pc, 0.06, true); // lantern housing
  const PL = new Geo(); PL.cyl(0, 0.18, 0, 0.12, 0.07, 5.9, 4, pc); PL.box(0, 6.2, -0.05, 1.8, 6.32, 0.05, pc, { bottom: true }); PL.box(1.42, 6.28, -0.36, 2.2, 6.44, 0.36, pc);
  HG.box(1.48, 6.05, -0.32, 2.12, 6.3, 0.32, C(0xfff1c8), { bottom: true });
  OG.quad([1.8 - r, 0.21, r], [1.8 + r, 0.21, r], [1.8 + r, 0.21, -r], [1.8 - r, 0.21, -r], C(0xffffff));
  LAMP.geo = { pole: PG.build(), head: HG.build(), pool: OG.build() };
  LAMP.poleMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.45 });
  const n = lampList.length;
  LAMP.poles = new LodInstances(LAMP.geo.pole, PL.build(), LAMP.poleMat, n, 110);
  const head = new THREE.InstancedMesh(LAMP.geo.head, lmat, n), pool = new THREE.InstancedMesh(LAMP.geo.pool, pmat, n);
  pool.renderOrder = 2;
  const streak = new THREE.InstancedMesh(STREAK_GEO, STREAK_LAMP, n); streak.renderOrder = 3;
  const cone = new THREE.InstancedMesh(CONE_GEO, CONE_MAT, n); cone.renderOrder = 3;
  LAMP.ims = [head, pool, streak, cone];
  for (const im of LAMP.ims) { im.frustumCulled = false; scene.add(im); }
  for (const L of lampList) setLampMatrix(L, true);
}
function setLampMatrix(L, on) {
  if (on) { _lm4.makeRotationY(Math.atan2(-L.dz, L.dx)); _lm4.setPosition(L.x, L.y || 0, L.z); } else _lm4.copy(_lzero);
  LAMP.poles.set(L.i, _lm4);
  for (const im of LAMP.ims) { im.setMatrixAt(L.i, _lm4); im.instanceMatrix.needsUpdate = true; }
}
function breakLamp(L, ix, iz, spd) {
  if (!L || L.broken) return;
  L.broken = true; L.t = GAME.time; L.c.h = -1; // a collider below the ground blocks nothing
  setLampMatrix(L, false); LAMP.broken.push(L);
  const g = new THREE.Group(), pole = new THREE.Mesh(LAMP.geo.pole, LAMP.poleMat), head = new THREE.Mesh(LAMP.geo.head, LAMP.dead);
  pole.position.y = head.position.y = -0.18; pole.castShadow = true; g.add(pole, head); scene.add(g);
  const l = Math.hypot(ix, iz) || 1; ix /= l; iz /= l;
  LAMP.falling.push({ g, L, yaw: Math.atan2(-L.dz, L.dx), axis: new THREE.Vector3(iz, 0, -ix), ang: 0.04, av: 0.5 + Math.min(spd, 40) * 0.05, x: L.x, z: L.z, vx: ix * spd * 0.3, vz: iz * spd * 0.3, t: 0, landed: false });
  FX.sparks(L.x, 1.2, L.z, 12); sfx.clang(L.x, L.z);
}
function breakLampsNear(x, z, R) {
  queryRect(x - R, z - R, x + R, z + R, _lq2);
  for (const c of _lq2) if (c.lamp && !c.lamp.broken && Math.hypot(c.lamp.x - x, c.lamp.z - z) < R) breakLamp(c.lamp, c.lamp.x - x, c.lamp.z - z, 16);
}
function updateLamps(dt) {
  for (let i = LAMP.falling.length - 1; i >= 0; i--) {
    const f = LAMP.falling[i]; f.t += dt;
    const lim = Math.PI / 2 - 0.03;
    if (f.ang < lim) {
      f.av += 7.5 * Math.sin(f.ang + 0.12) * dt; f.ang = Math.min(lim, f.ang + f.av * dt);
      if (f.ang >= lim && !f.landed) { f.landed = true; sfx.clang(f.x, f.z, 0.6); const ex = f.x + f.axis.z * 6, ez = f.z - f.axis.x * 6; for (let k = 0; k < 6; k++) FX.dust(lerp(f.x, ex, k / 5), heightAt(f.x, f.z) + 0.2, lerp(f.z, ez, k / 5)); }
    }
    f.vx *= Math.exp(-3 * dt); f.vz *= Math.exp(-3 * dt); f.x += f.vx * dt; f.z += f.vz * dt;
    _lqa.setFromAxisAngle(f.axis, f.ang); _lqb.setFromAxisAngle(_lup, f.yaw);
    f.g.quaternion.multiplyQuaternions(_lqa, _lqb);
    f.g.position.set(f.x, heightAt(f.x, f.z), f.z);
    if (f.t > 30 && !inView(f.x, f.z, 220)) { scene.remove(f.g); LAMP.falling.splice(i, 1); }
  }
  // the city fixes lamps once you are well away from them
  LAMP.repairT -= dt;
  if (LAMP.repairT > 0) return;
  LAMP.repairT = 2;
  const t = player.vehicle || player;
  for (let i = LAMP.broken.length - 1; i >= 0; i--) {
    const L = LAMP.broken[i];
    if (GAME.time - L.t < 45 || d2(L.x, L.z, t.x, t.z) < 170 * 170 || inView(L.x, L.z, 400)) continue;
    const k = LAMP.falling.findIndex(f => f.L === L); if (k >= 0) { scene.remove(LAMP.falling[k].g); LAMP.falling.splice(k, 1); }
    L.broken = false; L.c.h = (L.y || 0) + 6.4; setLampMatrix(L, true); LAMP.broken.splice(i, 1);
  }
}
function resetLamps() {
  for (const f of LAMP.falling) scene.remove(f.g);
  LAMP.falling.length = 0;
  for (const L of LAMP.broken) { L.broken = false; L.c.h = (L.y || 0) + 6.4; setLampMatrix(L, true); }
  LAMP.broken.length = 0;
}
