// ---------- ragdolls: someone knocked down falls as a chain of linked points ----------
// 15 points held at fixed distances, pushed by gravity, the ground, walls and cars (position-based dynamics).
// While a person is down their rig is posed from the points; when they get up the pose blends back to animation.
// points: 0 pelvis 1 chest 2 head 3 hipL 4 hipR 5 kneeL 6 kneeR 7 footL 8 footR 9 shoulderL 10 shoulderR 11 elbowL 12 elbowR 13 handL 14 handR
const RD_LINKS = [[0, 1], [0, 3], [0, 4], [3, 4], [1, 9], [1, 10], [9, 10], [3, 9], [4, 10], [3, 10], [4, 9], [0, 9], [0, 10], [1, 3], [1, 4], [1, 2],
  [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14]];
// soft joint limits: knees and elbows can't fold flat, legs can't swing up into the chest
const RD_MIN = [[3, 7, 0.55], [4, 8, 0.55], [9, 13, 0.3], [10, 14, 0.3], [5, 1, 0.5], [6, 1, 0.5], [7, 1, 0.6], [8, 1, 0.6]];
// the head hangs loose on the neck: it can come this close to the shoulders and hips (share of the upright distance)
const RD_NECK = [[2, 9, 0.74], [2, 10, 0.74], [2, 0, 0.88]];
// knees fold back and elbows fold forward: [joint, ends of the limb, side]
const RD_HINGE = [[5, 3, 7, 1], [6, 4, 8, 1], [11, 9, 13, -1], [12, 10, 14, -1]];
const RD_R = 0.07, RD_HEAD = 0.11, RD_G = 18, RD_SLIDE = 17, _rq = [], _rDown = new THREE.Vector3(0, -1, 0);
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3(), _rc = new THREE.Vector3(), _rm = new THREE.Matrix4(), _rQ = new THREE.Quaternion(), _rQ2 = new THREE.Quaternion(), _rf = new THREE.Vector3(), _rs = new THREE.Vector3(), _rUp = new THREE.Vector3(0, 1, 0);

function rdStart(c) {
  const m = c.m; if (!m || !m.hips) return;
  m.g.position.set(c.x, c.y, c.z); m.g.updateMatrixWorld(true);
  const p = [], at = (o, y) => p.push(o.localToWorld(new THREE.Vector3(0, y, 0)));
  at(m.hips, 0); at(m.body, 0.62); at(m.head, 0.14); at(m.legL, 0); at(m.legR, 0); at(m.kneeL, 0); at(m.kneeR, 0); at(m.kneeL, -0.42); at(m.kneeR, -0.42);
  at(m.armL, 0); at(m.armR, 0); at(m.elbowL, 0); at(m.elbowR, 0); at(m.elbowL, -0.33); at(m.elbowR, -0.33);
  if (p.some(v => !isFinite(v.x + v.y + v.z))) return;
  const len = RD_LINKS.map(([a, b]) => p[a].distanceTo(p[b]));
  // hit by something: the push takes the legs harder than the head, so people fold over whatever hit them
  let v = p.map(q => new THREE.Vector3(c.vx * (1.1 - (q.y - c.y) * 0.2) + rand(-0.4, 0.4), (c.vy || 0) + rand(-0.2, 0.4), c.vz * (1.1 - (q.y - c.y) * 0.2) + rand(-0.4, 0.4)));
  // thrown: the whole body leaves together, already turning
  if (c.spin) v = p.map(q => new THREE.Vector3(c.vx, c.vy, c.vz).add(_ra.subVectors(q, p[0]).cross(c.spin).negate()));
  c.rd = { p, v, o: p.map(q => q.clone()), len, fl: new Float32Array(15), vy0: new Float32Array(15), still: 0, sleep: false, t: 0, off: c.offBike, thrown: !!c.spin, hitT: 0,
    neck: RD_NECK.map(([a, b, k]) => p[a].distanceTo(p[b]) * k) };
  c.spin = c.offBike = null;
}
// launch a rider: they keep the speed the bike had, go up over the bars and turn over forward
function throwRider(c, v, vx, vz) {
  const sp = Math.hypot(vx, vz), go = Math.min(sp, 30) + Math.max(0, sp - 30) * 0.4, k = sp > 0.1 ? go / sp : 0, roll = 2 + sp * 0.13;
  c.x = v.x; c.z = v.z; c.y = v.y + 0.3; c.h = v.h; c.m.g.rotation.set(0, v.h, 0); c.rd = c.rdQ = null; c.getUp = 0;
  poseRider(c.m, v.m); c.m.g.rotation.set(0, v.h, 0); // rdStart reads this pose
  c.offBike = v; c.spin = new THREE.Vector3(vz * k, 0, -vx * k).normalize().multiplyScalar(Math.min(7.5, roll)).add(_ra.set(rand(-1.2, 1.2), rand(-1.8, 1.8), rand(-1.2, 1.2)));
  return [vx * k, Math.min(10.5, 3.8 + sp * 0.18), vz * k];
}
function rdKick(c, vx, vy, vz) {
  const r = c.rd; if (!r) return;
  for (const v of r.v) { v.x += vx * rand(0.6, 1); v.y += vy * rand(0.6, 1); v.z += vz * rand(0.6, 1); }
  r.sleep = false; r.still = 0;
}
function rdStep(c, dt) {
  const r = c.rd, P = r.p, V = r.v, F = r.fl;
  dt = Math.min(dt, 1 / 30); r.t += dt; r.hitT -= dt;
  if (!r.sleep) { // a fast body takes smaller steps, so it can't skip through a wall
    const n = clamp(Math.ceil(V[0].length() * dt / 0.3), 1, 4);
    for (let k = 0; k < n; k++) rdSub(c, dt / n);
    r.sleep = r.still > 0.6;
  }
  c.x = P[0].x; c.z = P[0].z; c.y = F[0] - RD_R; c.vx = V[0].x; c.vz = V[0].z; c.vy = 0;
  const sp = Math.hypot(c.vx, c.vz), low = P[0].y < F[0] + 0.35;
  r.slide = low && !r.sleep ? sp : 0;
  if (r.slide > 5 && F[0] > WATER_Y && Math.random() < dt * 30) FX.emit(P[0].x, F[0], P[0].z, rand(-0.5, 0.5), rand(0.2, 0.7), rand(-0.5, 0.5), rand(0.4, 0.8), 0.16, 0.9, 0.62, 0.6, 0.56);
  if ((!low || sp > 1.6) && c.downT < 0.45 && r.t < 9) c.downT = 0.45; // don't get up in mid-air or while still sliding
}
function rdSub(c, dt) {
  const r = c.rd, P = r.p, V = r.v, O = r.o, F = r.fl, alive = c.hp > 0 && !c.dead;
  const fly = P[0].y > F[0] + 0.7 && alive ? 1 : 0;
  for (let i = 0; i < 15; i++) {
    O[i].copy(P[i]); V[i].y -= RD_G * dt; r.vy0[i] = V[i].y;
    if (fly && (i > 12 || i === 7 || i === 8)) { // arms and legs flail while they are in the air
      const q = r.t * 11 + i * 1.9, A = (i > 12 ? 30 : 16) * dt; V[i].x += Math.sin(q) * A; V[i].y += Math.cos(q * 1.1) * A; V[i].z += Math.sin(q * 0.9 + 2) * A;
    }
    P[i].addScaledVector(V[i], dt);
    let f = floorAt(P[i].x, P[i].z, P[i].y + 0.45);
    if (f < -0.9) f = WATER_Y - 0.25; // bodies float
    F[i] = f + (i === 2 ? RD_HEAD : RD_R);
  }
  for (let it = 0; it < 8; it++) {
    for (let k = 0; k < RD_LINKS.length; k++) {
      const a = P[RD_LINKS[k][0]], b = P[RD_LINKS[k][1]];
      _ra.subVectors(b, a); const d = _ra.length() || 1e-4, e = (d - r.len[k]) / d * 0.5;
      a.addScaledVector(_ra, e); b.addScaledVector(_ra, -e);
    }
    for (const [i, j, mn] of RD_MIN) {
      const a = P[i], b = P[j]; _ra.subVectors(b, a); const d = _ra.length() || 1e-4;
      if (d < mn) { const e = (d - mn) / d * 0.5; a.addScaledVector(_ra, e); b.addScaledVector(_ra, -e); }
    }
    for (let k = 0; k < 3; k++) {
      const a = P[RD_NECK[k][0]], b = P[RD_NECK[k][1]], mn = r.neck[k]; _ra.subVectors(b, a); const d = _ra.length() || 1e-4;
      if (d < mn) { const e = (d - mn) / d * 0.5; a.addScaledVector(_ra, e); b.addScaledVector(_ra, -e); }
    }
    if (it % 3 === 0) {
      _rf.subVectors(P[10], P[9]).cross(_rs.subVectors(P[1], P[0])).normalize(); // the way the chest faces
      for (const [j, a, b, s] of RD_HINGE) {
        const d = (_ra.addVectors(P[a], P[b]).multiplyScalar(-0.5).add(P[j])).dot(_rf) * s;
        if (d < 0) { const e = -d * s * 0.5; P[j].addScaledVector(_rf, e); P[a].addScaledVector(_rf, -e * 0.4); P[b].addScaledVector(_rf, -e * 0.6); }
      }
    }
    for (let i = 0; i < 15; i++) if (P[i].y < F[i]) P[i].y = F[i];
  }
  // walls and cars push points out sideways
  for (let i = 0; i < 15; i++) {
    const q = P[i];
    queryRect(q.x - RD_R, q.z - RD_R, q.x + RD_R, q.z + RD_R, _rq);
    for (const b of _rq) {
      if (b.h < q.y || q.x <= b.x0 - RD_R || q.x >= b.x1 + RD_R || q.z <= b.z0 - RD_R || q.z >= b.z1 + RD_R) continue;
      const l = q.x - b.x0 + RD_R, rr = b.x1 + RD_R - q.x, t = q.z - b.z0 + RD_R, bb = b.z1 + RD_R - q.z, mn = Math.min(l, rr, t, bb);
      const sp = mn === l || mn === rr ? Math.abs(V[i].x) : Math.abs(V[i].z), back = sp * dt * 0.3; // bounces off a little
      if (mn === l) { q.x -= l + back; } else if (mn === rr) { q.x += rr + back; } else if (mn === t) { q.z -= t + back; } else q.z += bb + back;
      if (sp > 3) rdHit(c, sp, q);
    }
  }
  for (const v of vehicles) {
    if (Math.abs(v.x - P[0].x) > 7 || Math.abs(v.z - P[0].z) > 7 || v.t.heli || r.t < 0.25 && r.thrown || v === r.off && r.t < 1.5) continue; // clear of the crash before they can hit anything
    const fx = Math.sin(v.h), fz = Math.cos(v.h), hl = v.t.L / 2, hw = v.t.W / 2, top = v.y + v.t.H * 0.85;
    for (let i = 0; i < 15; i++) {
      const q = P[i]; if (q.y > top || q.y < v.y - 0.3) continue;
      const ox = q.x - v.x, oz = q.z - v.z, al = ox * fx + oz * fz, lat = ox * -fz + oz * fx;
      const pa = hl - Math.abs(al), pl = hw - Math.abs(lat), pt = top - q.y;
      if (pa <= 0 || pl <= 0) continue;
      if (pt < pa && pt < pl) q.y = top; // onto the bonnet or roof
      else if (pa < pl) { const s = Math.sign(al) || 1; q.x += fx * pa * s; q.z += fz * pa * s; }
      else { const s = Math.sign(lat) || 1; q.x += -fz * pl * s; q.z += fx * pl * s; }
      O[i].x -= v.vx * dt * 0.8; O[i].z -= v.vz * dt * 0.8; // carried along by the car
    }
  }
  // new velocities, with friction where points touch the ground
  let mx = 0;
  const damp = Math.exp(-0.25 * dt);
  for (let i = 0; i < 15; i++) {
    V[i].subVectors(P[i], O[i]).multiplyScalar(1 / dt * damp);
    if (P[i].y <= F[i] + 0.01) { // skids: the road takes off a steady amount of speed, and hard landings bounce
      const down = r.vy0[i], sp = Math.hypot(V[i].x, V[i].z), k = F[i] < WATER_Y ? Math.exp(-3 * dt) : Math.max(0, 1 - RD_SLIDE * dt / (sp || 1)); V[i].x *= k; V[i].z *= k;
      if (down < -2.5) { V[i].y = -down * 0.3; if (i < 5 || down < -5) rdHit(c, -down, P[i]); } else if (V[i].y < 0) V[i].y = 0;
    }
    mx = Math.max(mx, V[i].lengthSq());
  }
  r.still = mx < 0.04 ? r.still + dt : 0;
}
function rdHit(c, sp, q) { // the sound and dust of a body landing
  if (c.rd.hitT > 0) return;
  c.rd.hitT = 0.14; const wet = heightAt(q.x, q.z) < -0.9;
  if (wet) sfx.splash(q.x, q.z, sp / 10); else { sfx.body(q.x, q.z, sp / 12); if (sp > 5) for (let k = 0; k < 3; k++) FX.dust(q.x, q.y, q.z); }
  if (c.isPlayer && sp > 5) cam.shake = Math.min(0.8, cam.shake + sp * 0.03);
}
// pose the rig from the points
function rdPose(c) {
  const m = c.m, P = c.rd.p;
  const ex = _ra.subVectors(P[10], P[9]).add(_rb.subVectors(P[4], P[3])).normalize();
  const ey = _rb.subVectors(P[1], P[0]); ey.addScaledVector(ex, -ex.dot(ey)).normalize();
  const ez = _rc.crossVectors(ex, ey);
  _rm.makeBasis(ex, ey, ez); m.g.quaternion.setFromRotationMatrix(_rm);
  m.g.position.copy(P[0]).addScaledVector(ey, -0.92 * m.g.scale.y);
  m.hips.position.y = 0.92; m.body.rotation.set(0, 0, 0); m.footL.rotation.x = m.footR.rotation.x = 0.45; m.grip(0.5, 0.4);
  _rQ.copy(m.g.quaternion).invert();
  m.head.quaternion.setFromUnitVectors(_rUp, _ra.subVectors(P[2], P[1]).normalize().applyQuaternion(_rQ));
  const limb = (a, b, d, piv, kid) => {
    _ra.subVectors(P[b], P[a]).normalize().applyQuaternion(_rQ); piv.quaternion.setFromUnitVectors(_rDown, _ra);
    _rQ2.copy(piv.quaternion).invert();
    _ra.subVectors(P[d], P[b]).normalize().applyQuaternion(_rQ).applyQuaternion(_rQ2); kid.quaternion.setFromUnitVectors(_rDown, _ra);
  };
  limb(3, 5, 7, m.legL, m.kneeL); limb(4, 6, 8, m.legR, m.kneeR);
  limb(9, 11, 13, m.armL, m.elbowL); limb(10, 12, 14, m.armR, m.elbowR);
}
// back on their feet: stand up from where the body ended, blending out of the ragdoll pose
function rdEnd(c) {
  const P = c.rd.p;
  let ux = P[1].x - P[0].x, uz = P[1].z - P[0].z; const l = Math.hypot(ux, uz);
  if (l < 0.05) { ux = Math.sin(c.h); uz = Math.cos(c.h); } else { ux /= l; uz /= l; }
  c.h = Math.atan2(-ux, -uz);
  c.x = P[0].x - ux * 0.92; c.z = P[0].z - uz * 0.92; c.y = floorAt(c.x, c.z, P[0].y + 0.5);
  c.rdQ = c.m.g.quaternion.clone(); c.rd = null;
}
