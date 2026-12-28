// ---------- motorcycles & helicopters (original designs) ----------
Object.assign(VT, {
  sportbike: { name: 'Rakeline 600', L: 2.1, W: 0.8, H: 1.25, acc: 20, top: 54, grip: 13, steer: 0.45, mass: 0.45, hp: 480, body: 'bike', bike: true, colors: [0xff3b1f, 0x151515, 0x2a6cff, 0xffd400, 0x19d3a2, 0xf4f4f4] },
  dirtbike: { name: 'Dune Scrambler', L: 2.05, W: 0.8, H: 1.3, acc: 21, top: 45, grip: 11, steer: 0.5, mass: 0.4, hp: 420, body: 'dirt', bike: true, colors: [0xff8c1a, 0x3cc43c, 0x2a6cff, 0xe02e4a] },
  jetski: { name: 'Skimmer JX', L: 3.0, W: 1.15, H: 1.0, acc: 15, top: 30, grip: 2.4, steer: 1.9, mass: 0.5, hp: 600, body: 'ski', ski: true, colors: [0xff5b3a, 0x19d3a2, 0xffd23f, 0x2f7bff, 0xf4f4f4] },
  skycar: { name: 'Cirrus Hover', L: 4.5, W: 2.0, H: 1.2, acc: 24, top: 60, grip: 11, steer: 0.58, mass: 1.0, hp: 650, body: 'sports', fly: true, colors: [0x19d3a2, 0xf4f4f4, 0x8a5cff, 0x101418] },
  heli: { name: 'Kittiwake H2', L: 10.6, W: 2.6, H: 3.2, acc: 0, top: 52, grip: 0, steer: 0, mass: 2.6, hp: 1100, body: 'heli', heli: true, colors: [0xff5b3a, 0x2f7bff, 0x19d3a2, 0xf4f4f4] }
});
TRAFFIC_MIX.push('sportbike', 'dirtbike');
for (const k in VT) VT[k].hp *= 5; // five times the original toughness
// riders on motorcycles
// bend a two-part limb (a upper, b lower) so that its end reaches a point given in the bike's space; out: how far the joint splays sideways
const _lx = new THREE.Vector3(), _ld = new THREE.Vector3(), _le = new THREE.Vector3(), _lz = new THREE.Vector3(), _lm = new THREE.Matrix4(), _ln = new THREE.Matrix4();
function reach(joint, mid, a, b, to, back, out) {
  _lm.identity(); for (let o = joint.parent, end = false; o && !end; o = o.parent) { o.updateMatrix(); _lm.premultiply(o.matrix); end = o.userData.rig; }
  _ld.set(...to).applyMatrix4(_lm.invert()).sub(joint.position); const D = clamp(_ld.length(), Math.abs(a - b) + 0.02, a + b - 0.004), f = back * Math.acos((D * D - a * a - b * b) / (2 * a * b));
  mid.rotation.set(f, 0, 0); _le.set(0, -a - b * Math.cos(f), -b * Math.sin(f)).normalize(); _ld.normalize(); _lx.set(1, out, 0); _lx.addScaledVector(_ld, -_lx.dot(_ld)).normalize();
  _ln.makeBasis(_lx, _ld, _lz.crossVectors(_lx, _ld)); _lm.makeBasis(_lz.set(1, 0, 0), _le, new THREE.Vector3().crossVectors(_lz, _le)).transpose(); joint.quaternion.setFromRotationMatrix(_ln.multiply(_lm));
}
function poseRider(m, vm) {
  const seatY = vm.seatY; m.g.scale.setScalar(1);
  m.g.position.set(0, seatY - 0.92, -0.2); m.g.rotation.set(0.12, 0, 0);
  m.hips.position.y = 0.92; m.body.rotation.set(0.28, 0, 0);
  m.legL.rotation.set(-1.25, 0, -0.16); m.legR.rotation.set(-1.25, 0, 0.16);
  m.kneeL.rotation.set(1.4, 0, 0); m.kneeR.rotation.set(1.4, 0, 0);
  m.armL.rotation.set(-1.2, 0, 0.14); m.armR.rotation.set(-1.2, 0, -0.14);
  m.elbowL.rotation.set(-0.45, 0, 0); m.elbowR.rotation.set(-0.45, 0, 0);
  m.head.rotation.set(-0.3, 0, 0); m.footL.rotation.set(0.15, 0, 0); m.footR.rotation.set(0.15, 0, 0); m.grip(1.25, 1.25);
  if (m.wmesh) m.wmesh.visible = false;
  if (vm.fit) { // hands on the grips, feet on the pegs
    const { lean, hand: [hx, hy, hz], foot: [fx, fy, fz] } = vm.fit; m.body.rotation.x = lean; m.head.rotation.x = -0.12 - lean * 0.75;
    reach(m.armL, m.elbowL, 0.28, 0.33, [-hx, hy, hz], -1, 0.5); reach(m.armR, m.elbowR, 0.28, 0.33, [hx, hy, hz], -1, -0.5);
    reach(m.legL, m.kneeL, 0.46, 0.46, [-fx, fy, fz], 1, 0.25); reach(m.legR, m.kneeR, 0.46, 0.46, [fx, fy, fz], 1, -0.25);
  }
}
function setRider(v, look) {
  if (!(v.t.bike || v.t.ski) || v.rider) return;
  const m = charMesh(look || randomLook()); poseRider(m, v.m); v.m.g.add(m.g); v.rider = m;
}
function clearRider(v) { if (v.rider) { v.m.g.remove(v.rider.g); v.rider.free(); v.rider = null; } }
function mountPlayer(v) { v.m.g.add(player.m.g); poseRider(player.m, v.m); player.m.g.visible = true; }
function dismountPlayer() {
  const m = player.m; scene.add(m.g);
  m.g.rotation.set(0, player.h, 0); m.hips.position.y = 0.92;
  for (const j of [m.legL, m.legR, m.kneeL, m.kneeR, m.armL, m.armR, m.elbowL, m.elbowR, m.body, m.head, m.footL, m.footR]) j.rotation.set(0, 0, 0);
  setCharWeapon(m, curWeapon().id);
}
function ejectRider(v) {
  // the crash has already bounced the bike, so use the speed from just before it; or the speed it was knocked to, if that is more
  const was = Math.hypot(v.lvx || 0, v.lvz || 0) > Math.hypot(v.vx, v.vz), vx = was ? v.lvx : v.vx, vz = was ? v.lvz : v.vz, sp = Math.hypot(vx, vz);
  v.y += 0.35; v.vy = 1.5 + sp * 0.07; v.av = (v.av || 0) + (Math.random() < 0.5 ? -1 : 1) * rand(2, 3 + sp * 0.12); // the bike hops and spins off on its own
  if (v.driver === 'player') {
    exitVehicle(true); knockPlayer(...throwRider(player, v, vx, vz)); if (sp > 14) sfx.yell(player);
    damagePlayer(Math.min(35, 6 + sp * 0.85), 'crash');
    if (!player.dead) notify('Thrown off the bike.');
  } else if (v.driver === 'ai' || v.driver === 'cop') {
    const p = bailOut(v, true); if (p) { knockDown(p, ...throwRider(p, v, vx, vz), 20, 'car'); if (sp > 14 && Math.random() < 0.6) sfx.yell(p); }
  }
  v.fallen = true; v.thr = v.brk = 0; v.steerIn = 0;
}

// helicopter flight
function heliFloor(x, z, y) { const g = heightAt(x, z), f = floorAt(x, z, y); return g < -0.9 && f === g ? WATER_Y : f; }
function stepHeli(v, dt) {
  const t = v.t, pilot = v.driver === 'player' && !v.wreck && !(v.fire > 0) && !v.sink;
  v.rotor = t.fly ? (pilot ? 1 : 0) : clamp((v.rotor || 0) + (pilot ? dt / 2.2 : -dt / 5), 0, 1);
  v.rotorAng = (v.rotorAng || 0) + v.rotor * 38 * dt;
  const fl0 = heliFloor(v.x, v.z, v.y + 0.6), onGround = v.y <= fl0 + 0.05;
  const power = pilot && v.rotor > 0.8;
  if (power) v.vy += ((v.lift || 0) * ((v.lift || 0) > 0 ? 10 : 6.5) - v.vy) * Math.min(1, dt * 2.2);
  else if (v.rotor > 0.35 && !v.wreck && !(v.fire > 0)) v.vy += (-3 - v.vy) * Math.min(1, dt * 1.5);
  else v.vy -= 16 * dt;
  if (v.y > 260 && v.vy > 0) v.vy = 0;
  let fx = Math.sin(v.h), fz = Math.cos(v.h), vf = v.vx * fx + v.vz * fz, vl = v.vx * -fz + v.vz * fx;
  if (power && !onGround) {
    vf += ((v.fwd || 0) * t.top - vf) * Math.min(1, dt * 0.8);
    vl *= Math.exp(-1.5 * dt);
    v.yawRate = lerp(v.yawRate || 0, -(v.steerIn || 0) * 1.5, Math.min(1, dt * 4));
  } else if (onGround) { vf *= Math.exp(-5 * dt); vl *= Math.exp(-5 * dt); v.yawRate = 0; }
  else { vf *= Math.exp(-0.25 * dt); v.yawRate = (v.yawRate || 0) * Math.exp(-dt) + ((v.fire > 0 || v.wreck) ? dt * 2.5 : 0); }
  v.h += (v.yawRate || 0) * dt;
  fx = Math.sin(v.h); fz = Math.cos(v.h);
  v.vx = fx * vf - fz * vl; v.vz = fz * vf + fx * vl; v.vf = vf;
  v.x = clamp(v.x + v.vx * dt, -700, CITY + 1000); v.z = clamp(v.z + v.vz * dt, -700, CITYZ + 700); v.y += v.vy * dt;
  const fl = heliFloor(v.x, v.z, v.y + 0.6);
  if (v.y < fl) {
    const imp = -v.vy;
    if (imp > 7.5) {
      vehicleDamage(v, (imp - 7.5) * 85); sfx.crash(v.x, v.z, Math.min(1, imp / 20));
      if (v === player.vehicle) { cam.shake = Math.min(1, cam.shake + 0.4); damagePlayer((imp - 7.5) * 2, 'crash'); }
    }
    v.y = fl; if (v.vy < 0) v.vy = 0;
  }
  const air = v.y > fl + 0.1;
  // a flying car that touches down on the street (not a roof or the sea) is a car again
  if (t.fly && !air && fl - heightAt(v.x, v.z) < 0.3 && (!pilot || (v.lift || 0) <= 0)) { v.flying = false; v.vy = 0; }
  const tp = air && power ? clamp((v.fwd || 0) * 0.26 + (((v.fwd || 0) * t.top - vf) / t.top) * 0.15, -0.3, 0.35) : 0;
  v.pitch = lerp(v.pitch, tp, Math.min(1, dt * 3));
  v.roll = lerp(v.roll, air ? clamp(-(v.yawRate || 0) * 0.2 * Math.min(1, Math.abs(vf) / 15 + 0.3), -0.4, 0.4) : 0, Math.min(1, dt * 3));
  if (heightAt(v.x, v.z) < -0.9 && v.y <= WATER_Y + 0.05) {
    v.sink += dt; v.vx *= Math.exp(-2 * dt); v.vz *= Math.exp(-2 * dt); v.y = WATER_Y - Math.min(2.5, v.sink * 0.6);
    if (v.sink > 3 && !v.wreck) { v.wreck = true; v.m.lm.visible = false; if (player.vehicle === v) { exitVehicle(true); notify((t.fly ? 'The car' : 'The helicopter') + ' went into the sea. Swim for it.'); } }
  }
  if (v.fire > 0) { v.fire -= dt; if (Math.random() < 0.7) FX.fire(v.x, v.y + 2, v.z); if (v.fire <= 0) explodeVehicle(v); }
  else if (!v.wreck && v.hp < t.hp * 0.3 && Math.random() < 0.3) FX.smoke(v.x, v.y + 2.6, v.z, 0.7);
  if (v.wreck && Math.random() < 0.06) FX.smoke(v.x, v.y + 1.5, v.z, 0.9);
  if (v.rotor > 0.6 && v.y - fl < 9 && Math.random() < 0.5) FX.dust(v.x + rand(-5, 5), fl + 0.25, v.z + rand(-5, 5));
  collideStatic(v);
  syncVehicle(v, dt);
}

// parachute for jumping out of a helicopter high up
const chute = (() => {
  const G = new Geo(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < 6; k++) { const x = (k - 2.5) * 0.62, y = 3.3 - Math.abs(k - 2.5) * 0.14; G.box(x - 0.32, y - 0.1, -1.1, x + 0.32, y + 0.1, 1.1, C(k % 2 ? 0xfff7ec : 0xff5b3a), { bottom: true }); }
  for (const s of [-1, 1]) for (const zz of [-0.95, 0.95]) {
    const a = new THREE.Vector3(s * 0.25, 1.5, 0), b = new THREE.Vector3(s * 1.55, 3.0, zz), d = b.clone().sub(a), L = d.length();
    q.setFromUnitVectors(up, d.normalize()); m4.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    G.boxM(m4, 0.025, L, 0.025, C(0xdddddd));
  }
  const m = new THREE.Mesh(G.build(), CHARMAT); m.visible = false; m.rotation.order = 'YXZ'; scene.add(m);
  return m;
})();
function startPara() { player.para = true; chute.visible = true; notify('Parachute open. Steer with the move controls.'); }
function endPara() { player.para = false; chute.visible = false; }
function updateChute() { if (player.para) { chute.position.set(player.x, player.y, player.z); chute.rotation.set(0, player.h, 0); } }

// jetskis: they only run on water and bounce off the shore, docks and seawalls
function stepJetski(v, dt) {
  const t = v.t;
  let fx = Math.sin(v.h), fz = Math.cos(v.h);
  let vf = v.vx * fx + v.vz * fz, vl = v.vx * -fz + v.vz * fx;
  const afloat = heightAt(v.x, v.z) < -0.75, dead = v.wreck || v.fire > 0;
  if (afloat) {
    const thr = dead ? 0 : v.thr, brk = dead ? 0 : v.brk;
    if (thr > 0) vf += t.acc * thr * dt * (1 - Math.max(0, vf) / t.top);
    if (brk > 0) vf = Math.max(-6, vf - (vf > 0.5 ? 14 : 6) * brk * dt);
    vf *= Math.exp(-(thr > 0 ? 0.25 : 0.7) * dt);
    vl *= Math.exp(-t.grip * dt);
    const turn = (dead ? 0 : v.steerIn) * t.steer * clamp(Math.abs(vf) / 7, 0.3, 1) * (vf < -0.5 ? -1 : 1);
    v.h -= turn * dt;
    v.roll = lerp(v.roll, clamp(turn * Math.abs(vf) * 0.025, -0.5, 0.5), Math.min(1, dt * 4));
    const bob = Math.sin(GAME.time * 2.1 + v.x * 0.15) * 0.06 + Math.sin(GAME.time * 3.3 + v.z * 0.2) * 0.04;
    v.y = WATER_Y - 0.02 + bob;
    v.pitch = lerp(v.pitch, -0.06 * thr - Math.min(0.1, Math.abs(vf) * 0.003) + bob * 0.8, Math.min(1, dt * 3));
    if (Math.abs(vf) > 4 && Math.random() < 0.8) {
      const s = Math.random() < 0.5 ? 1 : -1;
      FX.emit(v.x - fx * 1.4 + fz * s * 0.4, WATER_Y + 0.15, v.z - fz * 1.4 - fx * s * 0.4, -fx * 2 + fz * s * rand(1, 2.5), rand(1.2, 2.6), -fz * 2 - fx * s * rand(1, 2.5), rand(0.4, 0.7), 0.3, 0.9, 0.95, 0.98, 1);
    }
  } else { vf *= Math.exp(-6 * dt); vl *= Math.exp(-6 * dt); v.y = lerp(v.y, Math.max(heightAt(v.x, v.z), WATER_Y), Math.min(1, dt * 6)); v.roll = lerp(v.roll, 0, Math.min(1, dt * 3)); }
  fx = Math.sin(v.h); fz = Math.cos(v.h);
  v.vx = fx * vf - fz * vl; v.vz = fz * vf + fx * vl; v.vf = vf;
  const nx = v.x + v.vx * dt, nz = v.z + v.vz * dt;
  if (afloat && heightAt(nx, nz) > -0.75) {
    const imp = Math.hypot(v.vx, v.vz); v.vx *= -0.3; v.vz *= -0.3;
    if (imp > 8) { vehicleDamage(v, imp * imp * 0.5); sfx.crash(v.x, v.z, Math.min(1, imp / 25)); }
  } else { v.x = nx; v.z = nz; }
  v.x = clamp(v.x, -700, CITY + 1200); v.z = clamp(v.z, -700, CITYZ + 700);
  if (v.fire > 0) { v.fire -= dt; if (Math.random() < 0.6) FX.fire(v.x, v.y + 0.8, v.z); if (v.fire <= 0) explodeVehicle(v); }
  if (v.wreck) { v.sink += dt; v.y = WATER_Y - Math.min(2, v.sink * 0.4); }
  collideStatic(v);
  syncVehicle(v, dt);
}
