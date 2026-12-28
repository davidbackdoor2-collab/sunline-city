// ---------- player ----------
const player = { isPlayer: true, pk: null, getUp: 0, landT: 0, x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, h: 0, hp: 100, money: 200, vehicle: null, dead: false, weapon: 0, ammo: { pistol: 48 }, owned: new Set(['fists', 'pistol']), punchT: 0, cd: 0, aimT: 0, downT: 0, state: 'walk', m: null, swim: false, phase: 0, hornT: 0, aimHeld: false };
const stats = { fares: 0, stunts: 0, best: 0, tokens: new Set(), story: 0, farePay: 0, side: new Set() };

function addMoney(n, why) {
  player.money = Math.max(0, Math.round(player.money + n));
  hud.money(n > 0);
}
function damagePlayer(n, cause) {
  if (player.dead || GAME.state !== 'play' || n <= 0) return;
  if (MS.active) n *= 0.5; // jobs are forgiving
  n = absorbArmor(n);
  player.hp -= n; hud.hurt();
  if (player.hp <= 0) { player.hp = 0; playerDown(cause); }
}
function knockPlayer(vx, vy, vz) {
  if (player.vehicle || player.dead) return;
  player.vx = vx; player.vz = vz; player.vy = vy; player.y += 0.05; player.downT = 1.3; player.state = 'down'; if (player.rd) rdKick(player, vx, vy, vz);
}
const _qb = [];
function blockedAt(x, z, y) {
  if (heightAt(x, z) < -0.9) return true;
  queryRect(x - 0.4, z - 0.4, x + 0.4, z + 0.4, _qb);
  for (const c of _qb) if (c.h > (y || 0) + 0.6 && x > c.x0 - 0.4 && x < c.x1 + 0.4 && z > c.z0 - 0.4 && z < c.z1 + 0.4) return true;
  for (const v of vehicles) if (v !== player.vehicle && d2(v.x, v.z, x, z) < 4) return true;
  return false;
}
function nearestVehicle(maxGap) {
  let best = null, bd = maxGap;
  for (const v of vehicles) {
    if (v.wreck || v.fire > 0 || Math.abs(v.y - player.y) > 2) continue;
    const ox = player.x - v.x, oz = player.z - v.z, fx = Math.sin(v.h), fz = Math.cos(v.h);
    const al = Math.abs(ox * fx + oz * fz) - v.t.L / 2, lat = Math.abs(ox * -fz + oz * fx) - v.t.W / 2;
    const g = Math.hypot(Math.max(0, al), Math.max(0, lat));
    if (g < bd) { bd = g; best = v; }
  }
  return best;
}
function enterVehicle(v) {
  if (v.driver === 'ai' || v.driver === 'cop') {
    const cop = v.driver === 'cop';
    bailOut(v, false, true);
    crime(cop ? 'copassault' : 'carjack', v.x, v.z);
  } else if (!v.used && !v.missionTag) {
    if (v.cop) crime('theft', v.x, v.z);
    else if (v.mil && !(MS.active && MS.data.basePass)) crime('milveh', v.x, v.z);
    else if (Math.random() < 0.2) { v.alarm = 5; crime('theft', v.x, v.z); }
  }
  if (v.spot) { v.spot.v = null; v.spot = null; }
  v.driver = 'player'; v.ai = null; v.used = true; v.hold = false; v.persist = !!v.missionTag;
  player.vehicle = v; player.m.g.visible = false; player.aimT = 0; endPara();
  v.fallen = false;
  player.pk = null;
  if (v.t.bike || v.t.ski) mountPlayer(v);
  if (v.t.fly && !GAME.flyHint) { GAME.flyHint = true; notify(TOUCH_UI ? 'This car flies. Hold FLY to lift off, then UP/DOWN and the pad. Land to drive again.' : 'This car flies. Hold <kbd>Space</kbd> to lift off, <kbd>W</kbd>/<kbd>S</kbd> fly, <kbd>Shift</kbd> descends. Land to drive again.', 8); }
  if (v.t.heli && !GAME.heliHint) { GAME.heliHint = true; notify(TOUCH_UI ? 'Hold UP to take off. The pad flies and turns; DOWN descends.' : 'Hold <kbd>Space</kbd> to take off. <kbd>W</kbd>/<kbd>S</kbd> fly, <kbd>A</kbd>/<kbd>D</kbd> turn, <kbd>Shift</kbd> descends.', 8); }
  cam.ly = angDiff(v.h, cam.yaw); cam.lp = 0; cam.idle = 0.6;
  sfx.door(v.x, v.z, v);
  hud.vehicle(v);
  radio.enterCar(v);
  missionEvent('enter', v);
}
function bailOut(v, panic, jacked) {
  const fx = Math.sin(v.h), fz = Math.cos(v.h);
  const bx = v.x + fz * (v.t.W / 2 + 0.6), bz = v.z - fx * (v.t.W / 2 + 0.6);
  const p = v.driver === 'cop' ? spawnUnitPed(bx, bz, v.type === 'fedsuv' ? 'fed' : v.mil ? 'soldier' : 'cop', v.h) : spawnPed(bx, bz, 'civ', v.riderLook);
  p.h = v.h + Math.PI / 2;
  if (p.kind === 'cop') { p.state = 'chase'; }
  else if (jacked) { knockDown(p, fz * 3, 2, -fx * 3, 0, 'car'); p.downT = 1.1; }
  else { p.state = 'flee'; p.fleeT = 8; p.fromX = v.x; p.fromZ = v.z; }
  if (v.cop && v.ai) v.siren = police.heat > 0;
  v.driver = null; v.ai = null; v.thr = v.brk = 0; v.steerIn = 0;
  clearRider(v); if (v.t.bike && jacked) v.fallen = true;
  return p;
}
function exitVehicle(force) {
  const v = player.vehicle; if (!v) return;
  const fx = Math.sin(v.h), fz = Math.cos(v.h), off = v.t.W / 2 + 0.7;
  let ex = v.x + fz * off, ez = v.z - fx * off;
  if (blockedAt(ex, ez, v.y)) { ex = v.x - fz * off; ez = v.z + fx * off; }
  if (blockedAt(ex, ez, v.y)) { ex = v.x - fx * (v.t.L / 2 + 0.8); ez = v.z - fz * (v.t.L / 2 + 0.8); }
  if (v.t.ski) { // step off onto a dock or the beach if one is right there
    outer: for (const o of [2.2, 3.4, 4.6]) for (const s of [1, -1]) { const qx = v.x + fz * o * s, qz = v.z - fx * o * s, qy = heightAt(qx, qz); if (qy > -0.6 && clearAt(qx, qz, qy)) { ex = qx; ez = qz; break outer; } }
  }
  player.x = ex; player.z = ez; player.y = Math.max(heightAt(ex, ez), v.y + 0.1); player.vy = 0;
  player.vx = v.vx * 0.5; player.vz = v.vz * 0.5; player.h = v.h;
  const sp = Math.hypot(v.vx, v.vz);
  v.driver = null; v.lastDriver = 'player'; v.thr = v.brk = 0; v.hb = false; v.steerIn = 0; v.hold = sp < 2;
  if (v.cop) v.siren = false;
  player.vehicle = null; player.m.g.visible = true;
  if (v.t.bike || v.t.ski) { dismountPlayer(); if (v.t.bike && sp > 3) v.fallen = true; }
  if ((v.t.heli || v.flying) && player.y - floorAt(player.x, player.z, player.y) > 10) startPara();
  cam.yaw = v.h + cam.ly; cam.pitch = 0.2;
  if (sp > 10 && !force && !v.t.heli && !v.t.ski) { damagePlayer(Math.min(25, sp * 0.8), 'bail'); knockPlayer(v.vx * 0.9, 2.4, v.vz * 0.9); }
  sfx.door(v.x, v.z, v);
  hud.vehicle(null);
  radio.exitCar();
  missionEvent('exit', v);
}
function driveInput(v, inp, dt) {
  if (v.t.fly && !v.flying && !v.wreck && (keys.Space || touch.jump || PAD.jump)) { v.flying = true; v.vy = Math.max(v.vy || 0, 3); }
  if (v.t.heli || v.flying) {
    const up = keys.Space || touch.gas || touch.jump || PAD.rt > 0.3 || PAD.jump, dn = keys.ShiftLeft || keys.ShiftRight || keys.ControlLeft || touch.brake || PAD.lt > 0.3;
    v.lift = (up ? 1 : 0) - (dn ? 1 : 0);
    v.fwd = clamp(((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0) + touch.my + (PAD.sy || 0), -1, 1);
    v.steerIn = inp.ix;
    return;
  }
  v.steerIn = inp.ix;
  v.thr = Math.max(0, inp.iz); v.brk = Math.max(0, -inp.iz);
  v.hb = inp.jump; v.hold = false;
  if (v.t.tank && inp.attack && (v.cannonCD || 0) <= 0 && !v.wreck) fireCannon(v, 'player');
  player.hornT -= dt;
  if (inp.horn && player.hornT <= 0) {
    player.hornT = 0.5;
    if (v.cop) { v.siren = !v.siren; player.hornT = 0.4; } else { sfx.horn(v.x, v.z, true); scare(v.x + Math.sin(v.h) * 6, v.z + Math.cos(v.h) * 6, 6); }
  }
  if (v.alarm > 0) { v.alarm -= dt; if (Math.random() < dt * 4) sfx.horn(v.x, v.z); }
}
function updatePlayer(dt, inp) {
  if (player.dead) { if (player.state === 'down' && !player.vehicle) { charPhysics(player, dt, 0, 0, true); animChar(player, dt); } return; } // knocked out: the body still falls
  if (player.vehicle) {
    const v = player.vehicle;
    driveInput(v, inp, dt);
    player.x = v.x; player.z = v.z; player.y = v.y; player.vx = v.vx; player.vz = v.vz;
    return;
  }
  player.cd -= dt; player.punchT -= dt; if (player.aimT > 0) player.aimT -= dt;
  if (player.pk) { updateParkour(dt); animChar(player, dt); return; }
  if (player.downT > 0) {
    player.downT -= dt;
    charPhysics(player, dt, 0, 0, true); animChar(player, dt);
    if (player.downT <= 0) player.state = 'walk';
    return;
  }
  if (player.getUp > 0) { charPhysics(player, dt, 0, 0, true); animChar(player, dt); return; }
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  let mx = fx * inp.iz - fz * inp.ix, mz = fz * inp.iz + fx * inp.ix;
  const len = Math.hypot(mx, mz); if (len > 1) { mx /= len; mz /= len; }
  const w = curWeapon(), ranged = !w.melee;
  const aiming = ranged && (inp.aim || inp.attack) && !player.swim;
  player.aimHeld = ranged && inp.aim;
  const speed = player.para ? 6 : player.swim ? 2.6 : (inp.sprint && !aiming ? 7.8 : 4.6) * (aiming ? 0.55 : 1) * (w.heavy ? 0.82 : 1) * (w.scope && player.aimHeld ? 0.5 : 1);
  if (aiming) { player.h = turnTo(player.h, cam.yaw, dt * 16); player.aimT = 0.25; }
  else if (len > 0.1) player.h = turnTo(player.h, Math.atan2(mx, mz), dt * 11);
  const g = floorAt(player.x, player.z, player.y), grounded = player.y <= g + 0.03 && player.vy <= 0;
  parkourHint(dt, inp);
  if (player.swim) {
    const L = ladderNear();
    if (L && (inp.jump || mx * -L.nx + mz * -L.nz > 0.5)) { startLadder(L); animChar(player, dt); return; }
    if (inp.jump) { const k = pkProbe(true); if (k) { startParkour(k); animChar(player, dt); return; } }
  } else if (grounded && !aiming && (inp.jump || (inp.sprint && len > 0.5))) {
    const k = pkProbe(false);
    if (k && (inp.jump || k.type === 'vault')) { startParkour(k); animChar(player, dt); return; }
  }
  if (inp.jump && !player.swim && grounded) player.vy = 5.8;
  charPhysics(player, dt, mx * speed, mz * speed, true);
  const spun = spinTick(dt, inp);
  if (inp.attack && player.cd <= 0 && !player.swim && spun) useWeapon();
  if (player.m.wmesh) player.m.wmesh.visible = !player.swim && curWeapon().id !== 'fists';
  animChar(player, dt);
  updateChute();
}
const _dir = new THREE.Vector3();
function rayChar(ox, oy, oz, dx, dy, dz, p) {
  const r = 0.42, qx = ox - p.x, qz = oz - p.z, a = dx * dx + dz * dz;
  if (a < 1e-6) return -1;
  const b = 2 * (qx * dx + qz * dz), c = qx * qx + qz * qz - r * r, disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / (2 * a); if (t < 0) return -1;
  const y = oy + dy * t, top = p.state === 'down' ? 0.55 : 1.95;
  return (y < p.y - 0.1 || y > p.y + top) ? -1 : t;
}
function rayVeh(ox, oy, oz, dx, dy, dz, v) {
  const s = Math.sin(v.h), c = Math.cos(v.h), qx = ox - v.x, qz = oz - v.z;
  return rayAABB(qx * c - qz * s, oy - v.y, qx * s + qz * c, dx * c - dz * s, dy, dx * s + dz * c, { x0: -v.t.W / 2, x1: v.t.W / 2, z0: -v.t.L / 2, z1: v.t.L / 2, h: v.t.H }, 300);
}
function raycastAll(ox, oy, oz, dx, dy, dz, maxT, minT, assist) {
  let best = rayStatic(ox, oy, oz, dx, dy, dz, maxT), kind = best < maxT ? 'wall' : null, obj = null;
  for (const p of peds) {
    if (p.state === 'gone' || p.kind === 'npc') continue;
    const t = rayChar(ox, oy, oz, dx, dy, dz, p); if (t > minT && t < best) { best = t; kind = 'ped'; obj = p; }
  }
  for (const v of vehicles) { if (v === player.vehicle) continue; const t = rayVeh(ox, oy, oz, dx, dy, dz, v); if (t > minT && t < best) { best = t; kind = 'veh'; obj = v; } }
  for (const hl of police.helis) { if (hl.dead) continue; const t = raySphere(ox, oy, oz, dx, dy, dz, hl.x, hl.y, hl.z, 2.6); if (t > minT && t < best) { best = t; kind = 'heli'; obj = hl; } }
  for (const g of ghosts.list) { if (!g.pvp || g.dead) continue; const t = rayChar(ox, oy, oz, dx, dy, dz, g); if (t > minT && t < best) { best = t; kind = 'ghost'; obj = g; } }
  if (kind !== 'ped') { // gentle aim assist
    let ba = assist || 0.04, cand = null, ct = 0;
    for (const p of peds) {
      if (p.state === 'gone' || p.state === 'down' || p.kind === 'npc') continue;
      const qx = p.x - ox, qy = p.y + 1.2 - oy, qz = p.z - oz, t = qx * dx + qy * dy + qz * dz;
      if (t < minT || t > best || t > 60) continue;
      const px = qx - dx * t, py = qy - dy * t, pz = qz - dz * t, ang = Math.hypot(px, py, pz) / t;
      if (ang < ba) { ba = ang; cand = p; ct = t; }
    }
    if (cand) { best = ct; kind = 'ped'; obj = cand; }
  }
  return { t: best, kind, obj, x: ox + dx * best, y: oy + dy * best, z: oz + dz * best };
}
function stuntLanded(air) {
  const bonus = (Math.round(air * air * 12) * 10 + 50) * (settings.hero === 'dani' ? 2 : 1);
  stats.stunts++; stats.best = Math.max(stats.best, air);
  addMoney(bonus);
  notify(`<b>Stunt jump</b> ${air.toFixed(1)}s of air. +$${bonus}`);
  sfx.chime(2);
}
function playerDown(cause) {
  if (player.dead) return;
  player.dead = true;
  if (player.vehicle) exitVehicle(true);
  player.state = 'down'; player.downT = 99;
  const fee = Math.min(player.money, Math.max(100, Math.round(player.money * 0.08)));
  hud.big('Knocked out', `Patched up at St. Anselm General. Bill: $${fee}`, 'bad');
  if (MS.active) failMission('You were knocked out.', true);
  if (taxi.on) taxi.stop(true);
  GAME.after(3.2, () => fadeTo(1));
  GAME.after(4, () => { addMoney(-fee); respawnAt(6.5 * P, 1 * P + 4.5, Math.PI); fadeTo(0); });
}
function playerCaught() {
  if (player.dead) return;
  player.dead = true;
  const fee = Math.min(player.money, Math.max(150, Math.round(player.money * 0.1)));
  if (player.vehicle) exitVehicle(true);
  player.state = 'walk';
  hud.big('Caught', `Released from Sunline PD. Fine: $${fee}. You kept your gear.`, 'bad');
  if (MS.active) failMission('You were arrested.', true);
  if (taxi.on) taxi.stop(true);
  GAME.after(3.2, () => fadeTo(1));
  GAME.after(4, () => {
    addMoney(-fee);
    respawnAt(2.5 * P, 4 * P + 4.5, Math.PI); fadeTo(0);
  });
}
function respawnAt(x, z, h) {
  if (player.vehicle) exitVehicle(true);
  endPara();
  clearHeat();
  for (let i = peds.length - 1; i >= 0; i--) if (peds[i].kind === 'cop') removePed(peds[i]);
  for (let i = vehicles.length - 1; i >= 0; i--) if ((vehicles[i].cop || vehicles[i].mil) && vehicles[i].driver !== 'player' && !vehicles[i].spot && d2(vehicles[i].x, vehicles[i].z, x, z) > 40 * 40) removeVehicle(vehicles[i]);
  player.x = x; player.z = z; player.y = heightAt(x, z); player.vx = player.vz = player.vy = 0; player.h = h;
  player.hp = 100; player.dead = false; player.downT = 0; player.state = 'walk'; player.m.g.visible = true; player.rd = player.rdQ = null;
  cam.yaw = h; cam.pitch = 0.2; police.bust = 0;
  hud.weapon(); saveGame();
}
function fadeTo(a) { $('fade').style.opacity = a; }

// ---------- camera ----------
const cam = { yaw: 0, pitch: 0.22, curDist: 5, ly: 0, lp: 0, shake: 0, fov: 62, zoom: 1 };
function updateCamera(dt) {
  const scoped = !player.vehicle && player.aimHeld && curWeapon().scope && !player.dead;
  const sens = 0.0024 * (settings.sens || 1) * (scoped ? 0.3 : 1);
  const mdx = mouse.dx + PAD.lx * 1100 * dt, mdy = (mouse.dy + PAD.ly * 700 * dt) * (settings.invert ? -1 : 1); mouse.dx = mouse.dy = 0;
  if (mouse.wheel) { cam.zoom = clamp(cam.zoom + mouse.wheel * 0.1, 0.6, 1.9); mouse.wheel = 0; }
  if (pressed.has('camera')) { cam.zoom = cam.zoom > 1.3 ? 0.8 : cam.zoom + 0.5; }
  let tx, ty, tz, dist, pitch, lx, lz;
  if (player.vehicle) {
    const v = player.vehicle;
    cam.ly -= mdx * sens; cam.lp = clamp(cam.lp + mdy * sens, -0.2, 0.7);
    cam.idle = (mdx || mdy) ? 0 : (cam.idle || 0) + dt;
    if (cam.idle > 1.2) { cam.ly *= Math.exp(-2.4 * dt); cam.lp *= Math.exp(-2.4 * dt); }
    cam.yaw += angDiff(cam.yaw, v.h + cam.ly) * Math.min(1, dt * (3.5 + Math.abs(v.vf) * 0.06));
    tx = v.x; ty = v.y + v.t.H * 0.75 + 0.8; tz = v.z;
    dist = (5 + v.t.L * 0.6) * cam.zoom; pitch = 0.17 + cam.lp + (v.t.heli || v.flying ? 0.1 : 0);
    cam.fov = lerp(cam.fov, 62 + Math.min(Math.abs(v.vf) / 55, 1) * 15, Math.min(1, dt * 2));
    lx = Math.sin(v.h) * 2; lz = Math.cos(v.h) * 2;
  } else {
    cam.yaw -= mdx * sens; cam.pitch = clamp(cam.pitch + mdy * sens, -0.65, 1.25);
    const aiming = player.aimT > 0 && !curWeapon().melee;
    tx = player.x; ty = player.y + (player.swim ? 0.6 : 1.6); tz = player.z;
    if (player.rd) { ty = player.rd.p[0].y + 0.7; cam.soft = 0.8; } // follow the body through the air
    if (cam.soft > 0) { cam.soft -= dt; ty = lerp(cam.ty, ty, Math.min(1, dt * 9)); }
    if (aiming) { tx += -Math.cos(cam.yaw) * 0.75; tz += Math.sin(cam.yaw) * 0.75; }
    if (scoped) { tx = player.x + Math.sin(cam.yaw) * 0.3; tz = player.z + Math.cos(cam.yaw) * 0.3; ty = player.y + 1.62; }
    dist = scoped ? 0.05 : aiming ? 2.7 : (player.rd ? 5.8 : 4.6) * cam.zoom; pitch = cam.pitch;
    cam.fov = lerp(cam.fov, scoped ? 13 : aiming ? 50 : 62, Math.min(1, dt * (scoped ? 14 : 8)));
    lx = lz = 0;
  }
  cam.ty = ty;
  const cp = Math.cos(pitch), dx = Math.sin(cam.yaw) * cp, dy = -Math.sin(pitch), dz = Math.cos(cam.yaw) * cp;
  const hit = rayStatic(tx, ty, tz, -dx, -dy, -dz, dist + 0.4);
  const want = Math.max(0.7, Math.min(dist, hit - 0.4));
  cam.curDist = want < cam.curDist ? want : lerp(cam.curDist, want, Math.min(1, dt * 3));
  let cx = tx - dx * cam.curDist, cy = ty - dy * cam.curDist, cz = tz - dz * cam.curDist;
  const gh = Math.max(heightAt(cx, cz), WATER_Y); if (cy < gh + 0.45) cy = gh + 0.45;
  if (cam.shake > 0) { cx += rand(-1, 1) * cam.shake * 0.3; cy += rand(-1, 1) * cam.shake * 0.3; cz += rand(-1, 1) * cam.shake * 0.3; cam.shake = Math.max(0, cam.shake - dt * 2.5); }
  camera.position.set(cx, cy, cz);
  camera.lookAt(tx + lx, ty, tz + lz);
  camera.updateMatrixWorld();
  const nearW = player.vehicle && (player.vehicle.t.heli || player.vehicle.flying) ? clamp((cy - gh - 8) * 0.012, 0.25, 1.2) : 0.25;
  if (Math.abs(camera.fov - cam.fov) > 0.05 || Math.abs(camera.near - nearW) > 0.02) { camera.fov = cam.fov; camera.near = nearW; camera.updateProjectionMatrix(); }
}

// ---------- pickups ----------
const pickups = [];
const PKMAT = { cash: new THREE.MeshLambertMaterial({ color: 0x2ecc71, emissive: 0x0b4a26 }), token: new THREE.MeshBasicMaterial({ color: 0xff9f1c }), ring: new THREE.MeshBasicMaterial({ color: 0xffd23f }) };
const COIN = new THREE.CylinderGeometry(0.62, 0.62, 0.14, 24);
const RING = new THREE.TorusGeometry(0.72, 0.07, 6, 28);
function spawnPickup(kind, x, z, value, opts) {
  opts = opts || {};
  let mesh;
  if (kind === 'cash') { mesh = new THREE.Mesh(BOX, PKMAT.cash); mesh.scale.set(0.55, 0.08, 0.3); }
  else if (kind === 'token') { mesh = new THREE.Group(); const c = new THREE.Mesh(COIN, PKMAT.token); c.rotation.x = Math.PI / 2; mesh.add(c); const r = new THREE.Mesh(RING, PKMAT.ring); mesh.add(r); }
  else {
    mesh = new THREE.Mesh(cgeo('pk' + kind, G => {
      if (kind === 'health') { G.box(-0.35, -0.35, -0.35, 0.35, 0.35, 0.35, C(0xffffff), { bottom: true }); G.box(-0.1, -0.26, -0.37, 0.1, 0.26, 0.37, C(0x1aa864)); G.box(-0.26, -0.1, -0.37, 0.26, 0.1, 0.37, C(0x1aa864)); G.box(-0.37, -0.1, -0.1, 0.37, 0.1, 0.1, C(0x1aa864)); G.box(-0.37, -0.26, -0.1, 0.37, 0.26, 0.1, C(0x1aa864)); }
      else { G.box(-0.4, -0.22, -0.26, 0.4, 0.22, 0.26, C(0x5b6b3a), { bottom: true }); G.box(-0.41, -0.05, -0.27, 0.41, 0.05, 0.27, C(0xffd23f)); }
    }), CHARMAT);
  }
  const y = opts.y != null ? opts.y : heightAt(x, z) + 0.8;
  mesh.position.set(x, y, z); scene.add(mesh);
  const pk = { kind, x, y, z, value, mesh, t: 0, respawn: opts.respawn || 0, off: 0, id: opts.id, life: kind === 'cash' ? 40 : 0 };
  pickups.push(pk); return pk;
}
function updatePickups(dt) {
  const t = player.vehicle || player, ty = (player.vehicle ? player.vehicle.y + 0.8 : player.y + 0.9);
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    if (p.off > 0) { p.off -= dt; if (p.off <= 0) p.mesh.visible = true; continue; }
    p.t += dt;
    p.mesh.rotation.y += dt * 2.2;
    p.mesh.position.y = p.y + Math.sin(p.t * 2.5) * 0.15;
    if (p.life) { p.life -= dt; if (p.life <= 0) { scene.remove(p.mesh); pickups.splice(i, 1); continue; } }
    if (player.dead) continue;
    const r = player.vehicle ? 2.8 : 1.4;
    if (d2(t.x, t.z, p.x, p.z) > r * r || Math.abs(ty - p.y) > (player.vehicle ? 2.2 : 1.6)) continue;
    if (p.kind === 'health' && player.hp >= 100) continue;
    if (p.kind === 'cash') { addMoney(p.value); sfx.chime(0); if (p.onTake) p.onTake(p); }
    else if (p.kind === 'health') { player.hp = 100; sfx.chime(1); notify('Health restored.'); }
    else if (p.kind === 'ammo') {
      const got = [];
      for (const w of WEAPONS) if (w.gun && player.owned.has(w.id) && (!p.give || p.give === w.id)) {
        const n = p.give ? 40 : Math.max(1, Math.round(w.box * (p.value || 24) / 24));
        player.ammo[w.id] = Math.min(w.max, (player.ammo[w.id] || 0) + n); got.push(`${n} ${w.name.toLowerCase()}`);
      }
      notify(got.length ? 'Ammo: ' + got.join(', ') : 'Ammo box, but you have no guns to load.');
      sfx.chime(1); hud.weapon();
    }
    else if (p.kind === 'weapon') { const fresh = !player.owned.has(p.wid); giveWeapon(p.wid, p.value); sfx.chime(1); if (fresh && curWeapon().id === 'fists') selectWeapon(WID[p.wid], true); }
    else if (p.kind === 'token') {
      stats.tokens.add(p.id); addMoney(250); sfx.chime(2);
      notify(`<b>Sun Token</b> ${stats.tokens.size} of ${TOKENS.length}. +$250`);
      if (stats.tokens.size === TOKENS.length) { addMoney(5000); hud.big('All Sun Tokens', '+$5,000 from the Sunline tourism board', 'good'); }
      saveGame();
    }
    if (p.respawn) { p.off = p.respawn; p.mesh.visible = false; }
    else { scene.remove(p.mesh); pickups.splice(i, 1); }
  }
}
const TOKENS = [
  [PIER1 - 8, PIERZ, 1.8], [CITY + 40, 2.4 * P - 27, 3.6], [CITY + 40, 7.3 * P + 27, 3.6], [470, 7.5 * P, 3.4], [229, CITYZ + 14, 3.4],
  [26, 695, 1.2], [126, 141, 1.0], [SHORE - 8, -12, 1.2], [SHORE - 8, CITYZ + 12, 1.2], [-14, 4.5 * P, 1.2],
  [5.5 * P, -14, 1.2], [434, 294, 1.2], [378, 358, 1.2], [728, 534.5, 1.2], [8.5 * P, 9.5 * P, 1.2]];
function placePickups() {
  TOKENS.forEach((t, i) => { if (!stats.tokens.has(i)) spawnPickup('token', t[0], t[1], 250, { y: heightAt(t[0], t[1]) + t[2], id: i }); });
  for (const [x, z] of [[560, 100], [CITY + 30, 300], [5.5 * P - 10, 7.5 * P - 18], [140, 700], [380, 262], [PIER0 + 24, PIERZ - 3]]) spawnPickup('health', x, z, 0, { respawn: 60 });
  for (const [x, z] of [[198, 350], [306, 770], [478, 290], [CITY + 22, 650], [62, 62], [-14, CITY - 40]]) spawnPickup('ammo', x, z, 24, { respawn: 60 });
}
