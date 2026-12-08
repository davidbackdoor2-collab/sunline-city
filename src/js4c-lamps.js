// ---------- breakable street lamps ----------
// Every lamp is one instance in three instanced meshes (pole, glowing head, light pool), so a
// single lamp can be hidden when it snaps and a loose copy can topple over in its place.
const LAMP = { geo: null, ims: [], poleMat: null, dead: new THREE.MeshLambertMaterial({ color: 0x5a5a55 }), falling: [], broken: [], repairT: 0 };
const _lm4 = new THREE.Matrix4(), _lzero = new THREE.Matrix4().makeScale(0, 0, 0), _lqa = new THREE.Quaternion(), _lqb = new THREE.Quaternion(), _lup = new THREE.Vector3(0, 1, 0), _lq2 = [];
function buildLamps(lmat, pmat) {
  const pc = C(0x3b3f45), PG = new Geo(), HG = new Geo(), OG = new Geo(), r = 6.5;
  PG.box(-0.1, 0.18, -0.1, 0.1, 6.4, 0.1, pc); PG.box(-0.07, 6.3, -0.07, 1.87, 6.45, 0.07, pc);
  HG.box(1.48, 6.05, -0.32, 2.12, 6.3, 0.32, C(0xfff1c8), { bottom: true });
  OG.quad([1.8 - r, 0.21, r], [1.8 + r, 0.21, r], [1.8 + r, 0.21, -r], [1.8 - r, 0.21, -r], C(0xffffff));
  LAMP.geo = { pole: PG.build(), head: HG.build(), pool: OG.build() };
  LAMP.poleMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.45 });
  const n = lampList.length;
  const pole = new THREE.InstancedMesh(LAMP.geo.pole, LAMP.poleMat, n), head = new THREE.InstancedMesh(LAMP.geo.head, lmat, n), pool = new THREE.InstancedMesh(LAMP.geo.pool, pmat, n);
  pole.castShadow = true; pool.renderOrder = 2;
  const streak = new THREE.InstancedMesh(STREAK_GEO, STREAK_LAMP, n); streak.renderOrder = 3;
  LAMP.ims = [pole, head, pool, streak];
  for (const im of LAMP.ims) { im.frustumCulled = false; scene.add(im); }
  for (const L of lampList) setLampMatrix(L, true);
}
function setLampMatrix(L, on) {
  if (on) { _lm4.makeRotationY(Math.atan2(-L.dz, L.dx)); _lm4.setPosition(L.x, L.y || 0, L.z); } else _lm4.copy(_lzero);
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
