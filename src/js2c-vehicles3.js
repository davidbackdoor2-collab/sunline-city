// ---------- more vehicles: SUVs, muscle cars, buses, box trucks, Federal SUVs, army trucks, armoured vans, the Bulwark ----------
Object.assign(VT, {
  suv: { name: 'Ranger XL', L: 4.9, W: 2.05, H: 1.85, acc: 15, top: 42, grip: 9, steer: 0.52, mass: 1.5, hp: 1150, body: 'suv', colors: [0x1c1c1c, 0xf2f2f2, 0x7a1f1f, 0x2c4a6e, 0x8a8f94, 0x3d5a3d, 0xc9b28f] },
  muscle: { name: 'Vandal 8', L: 4.8, W: 2.0, H: 1.3, acc: 25, top: 62, grip: 9.5, steer: 0.56, mass: 1.2, hp: 900, body: 'muscle', colors: [0xff6a00, 0x101010, 0x1a4dbf, 0xd11f2f, 0xe8e8e8, 0x2b7a3d, 0xffc400] },
  bus: { name: 'Metro Liner', L: 10.5, W: 2.6, H: 3.2, acc: 8, top: 27, grip: 8, steer: 0.42, mass: 4, hp: 2400, body: 'bus', lightY: 1.0, colors: [0x2f7bff, 0xff5b3a, 0x19a974] },
  boxtruck: { name: 'Haulmark Box', L: 7.2, W: 2.4, H: 3.1, acc: 9, top: 30, grip: 8, steer: 0.45, mass: 3, hp: 1900, body: 'box', lightY: 0.95, colors: [0xf2f2f2, 0xd94f2a, 0xf4b400, 0x2f7bff] },
  fedsuv: { name: 'Federal Pursuit', L: 5.0, W: 2.1, H: 1.85, acc: 22, top: 56, grip: 10.5, steer: 0.55, mass: 1.7, hp: 1700, body: 'fed', siren: true, colors: [0x15171c] },
  armytruck: { name: 'Mule 6x6', L: 7.4, W: 2.5, H: 3.0, acc: 11, top: 36, grip: 9, steer: 0.45, mass: 3.4, hp: 2600, body: 'army', mil: true, lightY: 1.05, colors: [0x4b5320] },
  armored: { name: 'Vaultline Armored', L: 6.2, W: 2.35, H: 2.6, acc: 10, top: 34, grip: 8.5, steer: 0.47, mass: 3.2, hp: 4200, body: 'armored', lightY: 0.95, colors: [0x6f7a73] },
  tank: { name: 'Bulwark', L: 7.6, W: 3.5, H: 2.7, acc: 8, top: 20, grip: 14, steer: 0.9, mass: 14, hp: 3200, body: 'tank', tank: true, mil: true, colors: [0x464d30] }
});
VT.police.siren = true;
TRAFFIC_MIX.push('suv', 'suv', 'suv', 'suv', 'muscle', 'muscle', 'boxtruck', 'bus');

// bodies for the new types (called from carMesh's switch)
function extraBody(t, part, pc, gl, dk, W, L, wr, color) {
  switch (t.body) {
    case 'bus': {
      const wt = C(0xf4f4f4);
      part(pc, W, 0.92, L, 0, wr + 0.62, 0);
      part(wt, W, 1.5, L, 0, wr + 1.83, 0);
      part(gl, W + 0.02, 0.86, L * 0.8, 0, wr + 1.86, -L * 0.06);
      part(gl, W * 0.9, 1.16, 0.06, 0, wr + 1.72, L / 2 + 0.01);
      part(dk, W * 0.84, 0.18, L * 0.3, 0, wr + 2.66, -L * 0.15); // roof unit
      part(C(0xffd23f), W * 0.5, 0.2, 0.06, 0, wr + 2.42, L / 2 + 0.02); // destination sign
      part(dk, 0.04, 1.6, 1.0, W / 2 + 0.01, wr + 1.2, L * 0.36); // door
      return true;
    }
    case 'box': {
      part(dk, W * 0.92, 0.3, L, 0, wr + 0.12, 0);
      part(pc, W * 0.98, 1.5, L * 0.26, 0, wr + 0.95, L * 0.37);
      part(gl, W * 0.88, 0.6, 0.06, 0, wr + 1.32, L / 2);
      part(C(0xeeeeea), W, 2.5, L * 0.7, 0, wr + 1.5, -L * 0.14);
      part(pc, W + 0.02, 0.36, L * 0.66, 0, wr + 1.05, -L * 0.14);
      return true;
    }
    case 'army': {
      const cv = C(0x666a3c);
      part(dk, W * 0.9, 0.36, L, 0, wr + 0.18, 0);
      part(pc, W, 1.4, L * 0.27, 0, wr + 1.02, L * 0.35);
      part(gl, W * 0.86, 0.5, 0.06, 0, wr + 1.38, L * 0.485);
      part(pc, W, 0.55, L * 0.68, 0, wr + 0.65, -L * 0.15);
      part(cv, W * 1.0, 1.35, L * 0.64, 0, wr + 1.6, -L * 0.15);
      part(C(0xfafafa), 0.5, 0.5, 0.02, W / 2 + 0.01, wr + 0.9, L * 0.35); // white star on the doors
      part(C(0xfafafa), 0.5, 0.5, 0.02, -W / 2 - 0.01, wr + 0.9, L * 0.35);
      return true;
    }
    case 'armored': {
      part(pc, W, 2.2, L * 0.72, 0, wr + 1.2, -L * 0.13);
      part(pc, W * 0.96, 1.4, L * 0.27, 0, wr + 0.85, L * 0.36);
      part(gl, W * 0.84, 0.42, 0.06, 0, wr + 1.25, L * 0.495);
      part(C(0xd4af37), W + 0.02, 0.24, L * 0.62, 0, wr + 1.55, -L * 0.13);
      part(dk, W + 0.03, 0.2, L, 0, wr + 0.1, 0);
      return true;
    }
  }
  return false;
}
function extraRoofY(t, wr) {
  return { bus: wr + 2.6, box: wr + 2.76, army: wr + 2.28, armored: wr + 2.32 }[t.body];
}

// the Bulwark: tracks, a hull, and a turret that turns on its own
const TRACK_MAT = new THREE.MeshStandardMaterial({ color: 0x24251f, roughness: 0.95, metalness: 0.1 });
function tankMesh(type, color) {
  const t = VT[type], W = t.W, L = t.L;
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const pc = C(color), dk = C(0x2a2c24), lt = C(0x6f7a52);
  const hull = cgeo('tank_hull' + color, G => {
    const part = (col, sx, sy, sz, x, y, z) => G.box(x - sx / 2, y - sy / 2, z - sz / 2, x + sx / 2, y + sy / 2, z + sz / 2, col, { bottom: true });
    for (const s of [-1, 1]) {
      part(dk, 0.86, 0.95, L, s * (W / 2 - 0.43), 0.5, 0);
      for (let k = 0; k < 6; k++) part(C(0x3a3c33), 0.9, 0.5, 0.5, s * (W / 2 - 0.43), 0.32, -L / 2 + 0.75 + k * (L - 1.5) / 5);
      part(pc, 1.0, 0.1, L * 0.98, s * (W / 2 - 0.45), 1.02, 0); // track guard
    }
    part(pc, W - 1.7, 0.95, L * 0.92, 0, 0.82, 0);
    part(pc, W - 1.0, 0.45, L * 0.7, 0, 1.3, -L * 0.06);
    part(lt, W - 1.2, 0.35, 0.8, 0, 1.15, L * 0.38); // glacis
    part(dk, 0.6, 0.3, 1.2, -0.7, 1.6, -L * 0.36); part(dk, 0.6, 0.3, 1.2, 0.7, 1.6, -L * 0.36); // engine deck
    part(C(0xfafafa), 0.55, 0.55, 0.02, W / 2 - 0.86 + 0.012, 0.95, -L * 0.15);
    part(C(0xfafafa), 0.55, 0.55, 0.02, -W / 2 + 0.86 - 0.012, 0.95, -L * 0.15);
  });
  const bm = new THREE.Mesh(hull, CARMAT); bm.castShadow = true; bm.receiveShadow = true; g.add(bm);
  const turret = new THREE.Group(); turret.position.set(0, 1.52, -0.3); g.add(turret);
  const tg = cgeo('tank_tur' + color, G => {
    const part = (col, sx, sy, sz, x, y, z) => G.box(x - sx / 2, y - sy / 2, z - sz / 2, x + sx / 2, y + sy / 2, z + sz / 2, col, { bottom: true });
    part(pc, 2.3, 0.8, 3.0, 0, 0.4, 0); part(lt, 1.9, 0.3, 0.6, 0, 0.55, 1.62);
    part(dk, 0.66, 0.18, 0.66, 0.55, 0.88, -0.45); part(dk, 0.5, 0.14, 0.5, -0.55, 0.86, -0.3);
    part(dk, 0.06, 0.8, 0.06, -0.8, 1.2, -1.2); // antenna
    part(C(0x3a3c33), 2.4, 0.55, 0.6, 0, 0.4, -1.75); // bustle
  });
  const tm = new THREE.Mesh(tg, CARMAT); tm.castShadow = true; turret.add(tm);
  const barrel = new THREE.Group(); barrel.position.set(0, 0.45, 1.5); turret.add(barrel);
  const bg = cgeo('tank_bar', G => { G.box(-0.12, -0.12, 0, 0.12, 0.12, 4.4, C(0x3d4430), { bottom: true }); G.box(-0.2, -0.2, 3.9, 0.2, 0.2, 4.5, C(0x2a2c24), { bottom: true }); G.box(-0.25, -0.25, -0.1, 0.25, 0.25, 0.5, C(0x3d4430), { bottom: true }); });
  const bmesh = new THREE.Mesh(bg, CARMAT); bmesh.castShadow = true; barrel.add(bmesh);
  const lights = cgeo('lt' + type, G => { for (const s of [-1, 1]) { G.box(s * 1.0 - 0.14, 1.1, L / 2 - 0.05, s * 1.0 + 0.14, 1.28, L / 2 + 0.04, C(0xfff3c4)); G.box(s * 1.1 - 0.12, 1.0, -L / 2 - 0.04, s * 1.1 + 0.12, 1.14, -L / 2 + 0.04, C(0xd4202a)); } });
  const lm = new THREE.Mesh(lights, LIGHTMAT); g.add(lm);
  const beamG = new THREE.Group(); lm.add(beamG);
  return { g, bm, lm, sirens: null, wheels: [], roofY: 2.6, beamG, turret, barrel, extra: [tm, bmesh] };
}

// ---------- crash physics: spin from off-centre hits, dents, debris ----------
function crashSpin(v, px, pz, Jx, Jz) {
  if (v.t.bike || v.t.heli || v.t.ski) return;
  const rx = px - v.x, rz = pz - v.z, I = v.t.mass * (v.t.L * v.t.L + v.t.W * v.t.W) / 12;
  v.av = clamp((v.av || 0) + (rz * Jx - rx * Jz) / I * 0.55, -4.5, 4.5);
}
function dentVehicle(v, wx, wz, amt) {
  if (v.t.bike || v.t.heli || v.t.ski || v.t.tank || v.wreck || amt < 0.03 || GFX.level === 'low') return;
  if ((v.dent || 0) > 1.4) return;
  v.dent = (v.dent || 0) + amt;
  const s = Math.sin(v.h), c = Math.cos(v.h), dx = wx - v.x, dz = wz - v.z;
  let lx = dx * c - dz * s, lz = dx * s + dz * c;
  // snap the hit point onto the body outline
  const hx = v.t.W / 2, hz = v.t.L / 2;
  if (Math.abs(lx) / hx > Math.abs(lz) / hz) lx = Math.sign(lx) * hx; else lz = Math.sign(lz) * hz;
  const nl = Math.hypot(lx, lz) || 1, nx = -lx / nl, nz = -lz / nl;
  const R = 1.25 + amt, a = amt * 0.55;
  for (const m of [v.m.bm, v.m.lm, v.m.glass]) if (m) { // lamps and glass go in with the metal
  if (!m.userData.own) { m.geometry = (m === v.m.bm && v.m.lod ? v.m.lod[0] : m.geometry).clone(); m.userData.own = true; }
  const pos = m.geometry.attributes.position, nor = m.geometry.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ex = x - lx, ez = z - lz, d = Math.hypot(ex, ez) || 1e-4; if (d > R || y < 0.2) continue;
    // push the metal in with a crumple that depends only on the spot, so touching panels stay joined; tilt the normals by the same slope to keep the paint smooth
    const q = 1 - d / R, u1 = x * 9 + y * 14 + z * 5, u2 = z * 11 - y * 8 + x * 17, w = 1 + 0.3 * Math.sin(u1) * Math.sin(u2), f = q * q * a * w, k = -2 * q / R * a / d, g1 = 0.3 * q * q * a * Math.cos(u1) * Math.sin(u2), g2 = 0.3 * q * q * a * Math.sin(u1) * Math.cos(u2);
    pos.setXYZ(i, x + nx * f, y - f * 0.25, z + nz * f);
    const n0 = nor.getX(i), n1 = nor.getY(i), n2 = nor.getZ(i), dn = nx * n0 - 0.25 * n1 + nz * n2, gx = k * ex + g1 * 9 + g2 * 17, gy = g1 * 14 - g2 * 8, gz = k * ez + g1 * 5 + g2 * 11;
    const a0 = n0 - gx * dn, a1 = n1 - gy * dn, a2 = n2 - gz * dn, l = Math.hypot(a0, a1, a2) || 1; nor.setXYZ(i, a0 / l, a1 / l, a2 / l);
  }
  pos.needsUpdate = nor.needsUpdate = true;
  }
}
function crashDebris(v, x, y, z, imp) {
  if (GFX.level === 'low' || d2(x, z, camera.position.x, camera.position.z) > 120 * 120) return;
  const n = Math.min(16, imp | 0), col = new THREE.Color(v.color || 0x888888);
  for (let k = 0; k < n; k++) {
    const glass = k % 3 === 0;
    FX.emit(x + rand(-0.4, 0.4), y + rand(0.3, 1.1), z + rand(-0.4, 0.4), rand(-4, 4) + v.vx * 0.2, rand(1.5, 5), rand(-4, 4) + v.vz * 0.2, rand(0.6, 1.3), glass ? 0.1 : 0.16, -0.01,
      glass ? 0.75 : col.r, glass ? 0.88 : col.g, glass ? 0.95 : col.b);
  }
  if (imp > 18) FX.smoke(x, y + 0.8, z, 0.9);
}
function crashJolt(v, imp) {
  if (v.t.bike || v.t.heli || v.t.ski) return;
  v.roll += clamp((Math.random() - 0.5) * imp * 0.012, -0.18, 0.18);
  v.pitch -= clamp(imp * 0.004, 0, 0.12);
  if (imp > 15 && !v.t.tank) { v.vy = Math.max(v.vy, Math.min(4, imp * 0.09)); v.y += 0.04; }
}

// ---------- projectiles: rockets, tank shells ----------
const shells = [];
const SHELL_GEO = new THREE.BoxGeometry(0.16, 0.16, 0.9);
const SHELL_MAT = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
function fireProjectile(x, y, z, dx, dy, dz, speed, by, o) {
  o = o || {};
  const m = new THREE.Mesh(SHELL_GEO, SHELL_MAT); m.position.set(x, y, z); m.lookAt(x + dx, y + dy, z + dz); scene.add(m);
  shells.push({ x, y, z, vx: dx * speed, vy: dy * speed, vz: dz * speed, by, t: o.life || 3, R: o.R || 7.5, power: o.power || 1, m, smoke: !!o.smoke, skip: o.skip || null, g: o.g == null ? 3 : o.g });
}
function updateShells(dt) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i];
    s.vy -= s.g * dt;
    const sp = Math.hypot(s.vx, s.vy, s.vz), step = sp * dt, dx = s.vx / sp, dy = s.vy / sp, dz = s.vz / sp;
    let hit = rayStatic(s.x, s.y, s.z, dx, dy, dz, step), hx = 0, hy = 0, hz = 0, boom = hit < step;
    if (!boom) for (const v of vehicles) {
      if (v === s.skip || v.wreck) continue;
      const t = rayVeh(s.x, s.y, s.z, dx, dy, dz, v); if (t >= 0 && t < step) { boom = true; hit = t; break; }
    }
    if (!boom) for (const p of peds) {
      if (p.state === 'gone' || p.kind === 'npc') continue;
      const t = rayChar(s.x, s.y, s.z, dx, dy, dz, p); if (t >= 0 && t < step) { boom = true; hit = t; break; }
    }
    if (!boom && s.by !== 'player' && !player.dead && !player.vehicle) { const t = rayChar(s.x, s.y, s.z, dx, dy, dz, player); if (t >= 0 && t < step) { boom = true; hit = t; } }
    if (!boom) for (const hl of police.helis) { if (hl.dead) continue; const t = raySphere(s.x, s.y, s.z, dx, dy, dz, hl.x, hl.y, hl.z, 3); if (t >= 0 && t < step) { boom = true; hit = t; heliDamage(hl, 900, s.by); break; } }
    if (!boom) for (const g of (typeof ghosts !== 'undefined' ? ghosts.list : [])) { if (s.by !== 'player') continue; const t = raySphere(s.x, s.y, s.z, dx, dy, dz, g.x, g.y + 1, g.z, 1.4); if (t >= 0 && t < step) { boom = true; hit = t; break; } }
    const nx = s.x + dx * Math.min(hit, step), ny = s.y + dy * Math.min(hit, step), nz = s.z + dz * Math.min(hit, step);
    const gy = Math.max(heightAt(nx, nz), WATER_Y - 0.5);
    s.t -= dt;
    if (boom || ny <= gy || s.t <= 0) {
      scene.remove(s.m); shells.splice(i, 1);
      if (ny <= WATER_Y && heightAt(nx, nz) < -0.9) { for (let k = 0; k < 30; k++) FX.emit(nx, WATER_Y, nz, rand(-2, 2), rand(4, 10), rand(-2, 2), rand(0.6, 1.2), rand(0.4, 0.9), 1, 0.85, 0.92, 1); sfx.boom(nx, nz); continue; }
      blast(nx, Math.max(ny, gy), nz, s.R, s.power, s.by);
      continue;
    }
    s.x = nx; s.y = ny; s.z = nz; s.m.position.set(nx, ny, nz); s.m.lookAt(nx + s.vx, ny + s.vy, nz + s.vz);
    if (s.smoke && Math.random() < 0.8) FX.emit(nx, ny, nz, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), rand(0.6, 1.0), 0.35, 1.2, 0.8, 0.8, 0.82);
  }
}
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const qx = ox - cx, qy = oy - cy, qz = oz - cz, b = qx * dx + qy * dy + qz * dz, c = qx * qx + qy * qy + qz * qz - r * r, h = b * b - c;
  if (h < 0) return -1; const t = -b - Math.sqrt(h); return t >= 0 ? t : (c < 0 ? 0 : -1);
}

// ---------- tanks: the turret follows your view (or its target) and the cannon fires shells ----------
function fireCannon(v, by) {
  const a = v.h + v.m.turret.rotation.y, p = -v.m.barrel.rotation.x;
  const dx = Math.sin(a) * Math.cos(p), dy = Math.sin(p), dz = Math.cos(a) * Math.cos(p);
  const ox = v.x - 0.3 * Math.sin(v.h), oz = v.z - 0.3 * Math.cos(v.h), oy = v.y + 1.52 + 0.45; // turret pivot
  const L = 6.1, sx = ox + dx * L, sy = oy + dy * L, sz = oz + dz * L;
  fireProjectile(sx, sy, sz, dx, dy, dz, by === 'player' ? 120 : 85, by, { R: 7, power: by === 'player' ? 1.3 : 0.9, skip: v, g: 2 });
  v.cannonCD = by === 'player' ? 1.6 : rand(4.5, 7);
  for (let k = 0; k < 8; k++) FX.emit(sx, sy, sz, dx * 6 + rand(-1, 1), dy * 6 + rand(0, 1), dz * 6 + rand(-1, 1), rand(0.2, 0.4), rand(0.8, 1.4), 4, 1, 0.75, 0.3);
  for (let k = 0; k < 10; k++) FX.smoke(sx + rand(-0.5, 0.5), sy, sz + rand(-0.5, 0.5), 1.2);
  sfx.cannon(sx, sz);
  v.vx -= dx * 0.6; v.vz -= dz * 0.6; v.pitch += 0.03;
  if (v === player.vehicle) cam.shake = Math.min(1, cam.shake + 0.4);
  scare(sx, sz, 60);
  if (by === 'player') crime('shots', v.x, v.z);
}
function updateTanks(dt) {
  for (const v of vehicles) {
    if (!v.t.tank || v.wreck) continue;
    v.cannonCD = (v.cannonCD || 0) - dt;
    let wantYaw, wantPitch = 0.02;
    if (v === player.vehicle) {
      wantYaw = angDiff(v.h, cam.yaw); wantPitch = clamp(-cam.pitch + 0.25, -0.12, 0.4);
    } else if (v.driver === 'cop' && police.heat > 0 && !player.dead) {
      const tg = player.vehicle || player, dx = tg.x - v.x, dz = tg.z - v.z, d = Math.hypot(dx, dz);
      wantYaw = angDiff(v.h, Math.atan2(dx, dz));
      wantPitch = clamp(Math.atan2((tg.y || 0) + 0.8 - v.y - 2, d) + d * 0.0012, -0.12, 0.3);
      const aimed = Math.abs(angDiff(v.h + v.m.turret.rotation.y, Math.atan2(dx, dz))) < 0.08;
      if (aimed && v.cannonCD <= 0 && d < 130 && police.unseen < 2 && v.ai && v.ai.los) fireCannon(v, 'tank');
    } else wantYaw = 0;
    const cur = v.m.turret.rotation.y;
    v.m.turret.rotation.y = cur + clamp(angDiff(cur, wantYaw), -1.1 * dt, 1.1 * dt);
    v.m.barrel.rotation.x += clamp(-wantPitch - v.m.barrel.rotation.x, -0.6 * dt, 0.6 * dt);
  }
}

// ---------- wet roads: tyre spray, less grip, light smears ----------
function tyreSpray(v, vf) {
  if (WEATHER.wet < 0.3 || Math.abs(vf) < 9 || v.t.heli || v.t.ski || GFX.level === 'low') return;
  if (Math.random() > WEATHER.wet * 0.55 || d2(v.x, v.z, camera.position.x, camera.position.z) > 70 * 70) return;
  const fx = Math.sin(v.h), fz = Math.cos(v.h), s = Math.random() < 0.5 ? -1 : 1;
  FX.emit(v.x - fx * v.t.L * 0.42 + fz * s * v.t.W * 0.4, v.y + 0.3, v.z - fz * v.t.L * 0.42 - fx * s * v.t.W * 0.4, -v.vx * 0.12 + rand(-0.8, 0.8), rand(0.6, 1.6), -v.vz * 0.12 + rand(-0.8, 0.8), rand(0.4, 0.7), 0.5, 1.6, 0.78, 0.8, 0.84);
}
function addCarStreaks(m, t) {
  if (t.bike || t.heli || t.ski) return;
  const h = new THREE.Mesh(STREAK_GEO, STREAK_HEAD); h.position.set(0, 0, t.L / 2 + 0.4); h.frustumCulled = false; h.renderOrder = 4; m.beamG.add(h);
  const r = new THREE.Mesh(STREAK_GEO, STREAK_TAIL); r.position.set(0, 0, -t.L / 2 - 0.3); r.frustumCulled = false; r.renderOrder = 4; m.beamG.add(r);
}

// ---------- exhaust flames: every bike, and the sports and muscle cars. The colours run far above 1, so the bloom pass picks them up
const FLAME_GEO = (() => { // an outer tongue and a hot core, one unit long, pointing backwards; uv = [distance from the pipe, core]
  const p = [], n = [], uv = [], idx = [], tongue = (R, len, core) => { const S = 14, i0 = p.length / 3, K = R.length - 1; R.forEach((r, i) => { for (let k = 0; k <= S; k++) { const a = k / S * TAU, c = Math.cos(a), d = Math.sin(a); p.push(c * r, d * r, -i / K * len); n.push(c, d, 0); uv.push(i / K, core); if (i && k) { const q = i0 + i * (S + 1) + k; idx.push(q, q - 1, q - S - 2, q, q - S - 2, q - S - 1); } } }); };
  tongue([0.03, 0.045, 0.053, 0.054, 0.051, 0.046, 0.04, 0.033, 0.026, 0.018, 0.004], 1, 0); tongue([0.021, 0.032, 0.034, 0.03, 0.023, 0.014, 0.002], 0.55, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
})();
const FLAMEMAT = new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 }, hdr: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  vertexShader: `uniform float time; varying vec2 vU; varying float vF, vS; varying vec3 vP;
void main(){ vU = uv; vP = vec3(normal.xy, uv.x); float s = time * 34.0 + modelMatrix[3].x * 3.1 + modelMatrix[3].z * 2.3; vS = s; vec3 p = position;
  p.xy *= 1.0 + 0.28 * sin(s * 1.7 - uv.x * 9.0) * uv.x; p.xy += uv.x * uv.x * vec2(sin(s - uv.x * 7.0), cos(s * 1.3 - uv.x * 6.0)) * 0.035; p.y += uv.x * uv.x * 0.09; // hot gas rises
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vec3 e = normalize(-mv.xyz); vF = pow(abs(dot(normalize(normalMatrix * normal), e)), 1.6); float along = dot(normalize(normalMatrix * vec3(0.0, 0.0, 1.0)), e); vF = mix(vF, 0.36, along * along); /* seen from behind, look down into the fire */ gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float hdr; varying vec2 vU; varying float vF, vS; varying vec3 vP;
void main(){ float t = vU.x, q = vS * 1.9 - t * 17.0, tear = sin(q + vP.x * 3.1) * sin(q * 0.61 + vP.y * 4.3 + 1.7) * sin(t * 31.0 - vS * 2.7 + vP.x * 2.0); // licks run back along the flame
  vec3 c = mix(vec3(0.5, 1.1, 5.0), vec3(4.6, 1.35, 0.1), smoothstep(0.02, 0.22, t)); c = mix(c, vec3(3.8, 0.42, 0.03), smoothstep(0.35, 0.95, t));
  if (vU.y > 0.5) c = mix(vec3(2.4, 3.2, 5.5), vec3(5.0, 2.3, 0.4), smoothstep(0.0, 0.35, t));
  float a = vF * (1.0 - smoothstep(0.45, 1.0, t + 0.45 * t * tear)) * (1.0 + 0.7 * tear * smoothstep(0.1, 0.5, t)); if (hdr < 0.5) c /= max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * a * 0.8, 1.0); }`
});
function addFlames(m) { if (m.tips) m.flames = m.tips.map(p => { const f = new THREE.Mesh(FLAME_GEO, FLAMEMAT); f.position.copy(p); f.visible = false; f.renderOrder = 5; m.g.add(f); return f; }); }
// heat 0..1.6 sets how long the flames are; they answer quickly but never jump
function setFlames(m, heat, dt) {
  if (!m.flames) return;
  m.heat = (m.heat || 0) + (heat - (m.heat || 0)) * (1 - Math.exp(-dt * (heat > (m.heat || 0) ? 26 : 9)));
  for (const f of m.flames) { const k = m.heat * (0.86 + Math.random() * 0.28); f.visible = m.heat > 0.06; f.scale.set(0.85 + k * 0.95, 0.85 + k * 0.95, 0.14 + k * 0.95); }
}
const GEARS = [9, 18, 28, 40, 54, 999], _tip = new THREE.Vector3();
function vehicleFlames(v, dt) {
  const m = v.m; if (!m.flames || !dt) return;
  const sp = Math.abs(v.vf), on = v.driver && !v.wreck && !(v.sink > 0), thr = on ? v.thr : 0, gear = GEARS.findIndex(q => sp < q);
  v.popT = Math.max(0, (v.popT || 0) - dt); v.pop = Math.max(0, (v.pop || 0) - dt);
  if (on && v.popT <= 0 && ((v.hot > 0 && thr < 0.35 && sp > 11) || (gear > (v.gear || 0) && gear > 1 && thr > 0.6))) { // lifting off or shifting up: unburnt fuel goes bang
    v.pop = thr < 0.35 ? 0.26 : 0.14; v.hot = 0; v.popT = thr < 0.35 ? 0.8 : 0.3; m.g.updateMatrixWorld(); _tip.copy(m.tips[0]).applyMatrix4(m.g.matrixWorld);
    if (d2(v.x, v.z, camera.position.x, camera.position.z) < 70 * 70) { sfx.backfire(v.x, v.z); for (let k = 0; k < 5; k++) FX.emit(_tip.x, _tip.y, _tip.z, v.vx * 0.75 - Math.sin(v.h) * 3 + rand(-0.6, 0.6), rand(-0.2, 0.9), v.vz * 0.75 - Math.cos(v.h) * 3 + rand(-0.6, 0.6), rand(0.1, 0.24), rand(0.12, 0.26), 3.2, 4.5, rand(1.8, 2.8), 0.5); }
  }
  v.hot = thr > 0.6 ? 0.4 : Math.max(0, (v.hot || 0) - dt); v.gear = gear;
  const push = thr * (0.55 + 0.45 * Math.min(1, sp / 22));
  setFlames(m, !on ? 0 : v.pop > 0 ? 1.5 : v.t.bike ? 0.24 + 0.6 * push : thr > 0.7 ? 0.7 * push : 0, dt);
  if (m.heat > 0.3 && v.driver === 'player') { _tip.copy(m.tips[0]).applyMatrix4(m.g.matrixWorld); FX.heat(_tip.x, _tip.y, _tip.z, m.heat * rand(0.5, 0.8)); }
}
