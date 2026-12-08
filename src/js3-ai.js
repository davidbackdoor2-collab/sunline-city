// ---------- helpers ----------
const turnTo = (h, want, k) => h + clamp(angDiff(h, want), -k, k);
const pedBlockSet = new Set();
function ringCorner(bi, bj, k) {
  const sx = (k === 1 || k === 2) ? 1 : 0, sz = k >= 2 ? 1 : 0;
  return [sx ? (bi + 1) * P - HR - 2 : bi * P + HR + 2, sz ? (bj + 1) * P - HR - 2 : bj * P + HR + 2];
}
const cornerIdx = (sx, sz) => sz ? (sx ? 2 : 3) : (sx ? 1 : 0);
function inView(x, z, dist) {
  const dx = x - camera.position.x, dz = z - camera.position.z, d = Math.hypot(dx, dz) || 1;
  if (d > dist) return false;
  camera.getWorldDirection(_v3);
  return (dx * _v3.x + dz * _v3.z) / d / Math.hypot(_v3.x, _v3.z) > 0.45;
}
const _v3 = new THREE.Vector3();

// ---------- pedestrians ----------
function pedNext(p) {
  if (p.crossing) { [p.bi, p.bj, p.k] = p.crossing; p.crossing = null; }
  if (Math.random() < 0.32) {
    const sx = (p.k === 1 || p.k === 2) ? 1 : 0, sz = p.k >= 2 ? 1 : 0;
    if (Math.random() < 0.5) {
      const ni = p.bi + (sx ? 1 : -1);
      if (pedBlockSet.has(ni + ',' + p.bj)) { const nk = cornerIdx(1 - sx, sz); p.crossing = [ni, p.bj, nk]; [p.tx, p.tz] = ringCorner(ni, p.bj, nk); return; }
    } else {
      const nj = p.bj + (sz ? 1 : -1);
      if (pedBlockSet.has(p.bi + ',' + nj)) { const nk = cornerIdx(sx, 1 - sz); p.crossing = [p.bi, nj, nk]; [p.tx, p.tz] = ringCorner(p.bi, nj, nk); return; }
    }
  }
  p.k = (p.k + p.dir + 4) % 4;
  [p.tx, p.tz] = ringCorner(p.bi, p.bj, p.k);
  if (Math.random() < 0.12) p.idle = rand(1.5, 4);
}
function resumeWalk(p) {
  p.bi = clamp(Math.floor(p.x / P), 0, N - 1); p.bj = clamp(Math.floor(p.z / P), 0, NZ - 1);
  let best = 0, bd = 1e9;
  for (let k = 0; k < 4; k++) { const [cx, cz] = ringCorner(p.bi, p.bj, k), dd = d2(cx, cz, p.x, p.z); if (dd < bd) { bd = dd; best = k; } }
  p.k = best; [p.tx, p.tz] = ringCorner(p.bi, p.bj, best); p.crossing = null; p.state = 'walk'; p.dir = Math.random() < 0.5 ? 1 : -1;
}
function scare(x, z, r, src) {
  for (const p of peds) {
    if (p.kind !== 'civ' || p.state === 'down' || p.state === 'fight') continue;
    if (d2(p.x, p.z, x, z) < r * r) scareOne(p, x, z, src);
  }
}
function knockDown(p, vx, vy, vz, dmg, by) {
  if (p.state === 'gone' || p.kind === 'npc') return;
  const wasUp = p.state !== 'down', fair = fairGame(p);
  p.downBy = by;
  p.vx = vx; p.vz = vz; p.vy = vy; p.y += 0.05; if (p.rd) rdKick(p, vx, vy, vz);
  p.hp -= dmg; p.state = 'down'; p.downT = p.hp > 0 ? rand(2.5, 4) : 1e9; p.fall = 0;
  if (p.hp <= 0 && !p.ko) {
    p.ko = true; p.koAt = GAME.time;
    if (p.kind === 'civ' && Math.random() < 0.7) spawnPickup('cash', p.x, p.z, randi(5, 40));
    if (by === 'player' && !fair) crime(p.kind === 'cop' ? (p.soldier ? 'soldier' : p.fed ? 'fedko' : 'copko') : (player.vehicle ? 'hitrun' : 'ko'), p.x, p.z);
    if (p.kind === 'cop' && Math.random() < 0.6) spawnPickup('ammo', p.x + 0.5, p.z, 12);
    if (p.kind === 'cop' && (p.weapon === 'smg' || p.weapon === 'rifle' || p.weapon === 'shotgun') && Math.random() < 0.5) { const pk = spawnPickup('ammo', p.x - 0.5, p.z, 0); pk.give = p.weapon; }
  } else if (wasUp && by === 'player' && !fair) crime(p.kind === 'cop' ? 'copassault' : (player.vehicle ? 'hitrun' : 'assault'), p.x, p.z);
  scare(p.x, p.z, 22);
}
function hurtPed(p, dmg, fromX, fromZ, by, kb) {
  if (p.state === 'gone' || p.kind === 'npc') return;
  const dx = p.x - fromX, dz = p.z - fromZ, d = Math.hypot(dx, dz) || 1;
  p.hp -= dmg;
  if (p.hp <= 0 || kb > 4) { knockDown(p, dx / d * kb, 2, dz / d * kb, 0, by); return; }
  p.vx += dx / d * kb; p.vz += dz / d * kb;
  if (by === 'player') {
    if (!fairGame(p)) crime(p.kind === 'cop' ? 'copassault' : 'assault', p.x, p.z);
    if (p.kind === 'civ') civReact(p, fromX, fromZ);
  }
}
function pedAI(p, dt) {
  if (!isFinite(p.x) || !isFinite(p.z) || !isFinite(p.y)) { if (p.persist) { p.x = p.tx || 0; p.z = p.tz || 0; p.y = 0; p.vx = p.vz = p.vy = 0; } else { removePed(p); return; } }
  let mvx = 0, mvz = 0;
  if (p.cd > 0) p.cd -= dt; if (p.punchT > 0) p.punchT -= dt; if (p.aimT > 0) p.aimT -= dt;
  if (p.state === 'down') {
    p.downT -= dt;
    if (p.downT <= 0) { if (p.kind === 'cop') p.state = 'chase'; else civGetUp(p); }
  } else if (p.kind === 'cop') {
    const r = copFootAI(p, dt); mvx = r[0]; mvz = r[1];
  } else if (p.kind === 'npc') {
    if (p.walkTo) {
      const dx = p.walkTo[0] - p.x, dz = p.walkTo[1] - p.z, d = Math.hypot(dx, dz);
      if (d > 0.6) {
        p.stuckT = (p.lastD != null && p.lastD - d < 0.02) ? (p.stuckT || 0) + dt : 0; p.lastD = d;
        const side = p.stuckT > 0.3 ? 2.5 : 0;
        mvx = dx / d * 3.6 - dz / d * side; mvz = dz / d * 3.6 + dx / d * side; p.h = turnTo(p.h, Math.atan2(dx, dz), dt * 8);
      } else { p.walkTo = null; p.lastD = null; if (p.onArrive) p.onArrive(p); }
    } else if (p.face) p.h = turnTo(p.h, Math.atan2(player.x - p.x, player.z - p.z), dt * 3);
  } else if (p.kind === 'civ' && LIFE_ST[p.state]) {
    const r = civExtra(p, dt); mvx = r[0]; mvz = r[1];
  } else if (p.state === 'walk') {
    if (p.kind === 'civ') lifeTick(p, dt);
    const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
    if (p.idle > 0) p.idle -= dt;
    else if (d < 0.7) pedNext(p);
    else {
      let sp = p.walkSp * (p.rush || 1);
      if (p.crossing) { // wait at the curb if a car is coming
        for (const v of vehicles) if (!v.wreck && Math.abs(v.vf) > 3 && d2(v.x, v.z, p.x, p.z) < 400 && !inBlock(p.x + dx / d * 2, p.z + dz / d * 2) && inBlock(p.x, p.z)) { sp = 0; break; }
      }
      mvx = dx / d * sp; mvz = dz / d * sp; if (sp) p.h = turnTo(p.h, Math.atan2(dx, dz), dt * 6);
    }
  } else if (p.state === 'flee') {
    p.fleeT -= dt;
    let dx = p.x - p.fromX, dz = p.z - p.fromZ; const d = Math.hypot(dx, dz) || 1;
    const w = Math.sin(GAME.time * 2 + p.phase) * 0.4;
    dx /= d; dz /= d; const rx = dx * Math.cos(w) - dz * Math.sin(w), rz = dx * Math.sin(w) + dz * Math.cos(w);
    mvx = rx * 6.3; mvz = rz * 6.3; p.h = turnTo(p.h, Math.atan2(mvx, mvz), dt * 9);
    if (p.fleeT <= 0) resumeWalk(p);
  } else if (p.state === 'fight') {
    p.fleeT -= dt;
    const dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz);
    if (player.vehicle || p.fleeT <= 0 || d > 30) { resumeWalk(p); }
    else {
      p.h = turnTo(p.h, Math.atan2(dx, dz), dt * 9);
      if (d > 1.1) { mvx = dx / d * 5.2; mvz = dz / d * 5.2; }
      else if (p.cd <= 0) { p.punchT = 0.3; p.cd = 1.0; damagePlayer(6, 'punch'); sfx.punch(p.x, p.z); }
    }
  }
  if (p.pose && !POSE_OK[p.state]) setPose(p, null);
  if (p.getUp > 0 && p.state !== 'down') { mvx = 0; mvz = 0; }
  charPhysics(p, dt, mvx, mvz, false);
  animChar(p, dt);
}

function gridPath(ax, az, h, bx, bz) {
  // start from the corner of the current cell that lies ahead
  const ci = Math.floor(ax / P), cj = Math.floor(az / P), fx = Math.sin(h), fz = Math.cos(h);
  let si = clamp(Math.round(ax / P), 0, N), sj = clamp(Math.round(az / P), 0, NZ), bd = 1e9;
  for (const [i, j] of [[ci, cj], [ci + 1, cj], [ci, cj + 1], [ci + 1, cj + 1]]) {
    if (i < 0 || j < 0 || i > N || j > NZ) continue;
    const dx = i * P - ax, dz = j * P - az, dist = Math.hypot(dx, dz), ahead = (dx * fx + dz * fz) / (dist || 1);
    const score = dist + (ahead < -0.2 ? 90 : 0) + Math.hypot(i * P - bx, j * P - bz) * 0.5;
    if (score < bd) { bd = score; si = i; sj = j; }
  }
  const ti = clamp(Math.round(bx / P), 0, N), tj = clamp(Math.round(bz / P), 0, NZ);
  const path = [[si, sj]]; let i = si, j = sj; const xFirst = Math.random() < 0.5;
  while (i !== ti || j !== tj) {
    if ((xFirst && i !== ti) || j === tj) i += Math.sign(ti - i); else j += Math.sign(tj - j);
    path.push([i, j]);
  }
  return path;
}
function drive(v, target) {
  const e = target - v.vf; v.hold = false;
  if (target < 0.3 && v.vf < 1.2) { v.thr = 0; v.brk = 0; v.hold = true; return; }
  if (e > 0.2) { v.thr = clamp(e * 0.35 + 0.15, 0, 1); v.brk = 0; }
  else if (e < -1) { v.thr = 0; v.brk = clamp(-e * 0.15, 0, 1); }
  else { v.thr = 0.12; v.brk = 0; }
}
function obstacleAhead(v, range) {
  const fx = Math.sin(v.h), fz = Math.cos(v.h); let best = 99, who = null; const hw = v.t.W / 2 + 0.7;
  const test = (x, z, w, half, o) => {
    const ox = x - v.x, oz = z - v.z, al = ox * fx + oz * fz;
    if (al <= 0 || al > range + half) return;
    const lat = ox * -fz + oz * fx;
    if (Math.abs(lat) < hw + w) { const g = al - half; if (g < best) { best = g; who = o; } }
  };
  for (const o of vehicles) if (o !== v && Math.abs(o.x - v.x) < range + 4 && Math.abs(o.z - v.z) < range + 4) test(o.x, o.z, o.t.W / 2, o.t.L / 2, o);
  for (const p of peds) if (p.state !== 'gone' && Math.abs(p.x - v.x) < range && Math.abs(p.z - v.z) < range) test(p.x, p.z, 0.3, 0.3, p);
  if (!player.vehicle && !player.dead) test(player.x, player.z, 0.3, 0.3, player);
  obstacleAhead.who = who;
  return best - v.t.L / 2;
}
function chooseNext(a) {
  const dx = a.ti - a.fi, dz = a.tj - a.fj, opts = [];
  for (const [ex, ez, w] of [[dx, dz, 3], [-dz, dx, 1], [dz, -dx, 1]]) {
    const ni = a.ti + ex, nj = a.tj + ez;
    if (ni >= 0 && nj >= 0 && ni <= N && nj <= NZ) for (let k = 0; k < w; k++) opts.push([ni, nj]);
  }
  if (!opts.length) opts.push([a.fi, a.fj]);
  if (a.goal) { const g = a.goal; let best = opts[0], bd = 1e18; for (const o of opts) { const dd = d2(o[0] * P, o[1] * P, g.x, g.z); if (dd < bd) { bd = dd; best = o; } } return best; }
  return pick(opts);
}
function nextSeg(a) {
  const n = a.next || chooseNext(a);
  a.fi = a.ti; a.fj = a.tj; a.ti = n[0]; a.tj = n[1];
  a.next = chooseNext(a);
  a.turnNext = (a.next[0] - a.ti) !== (a.ti - a.fi) || (a.next[1] - a.tj) !== (a.tj - a.fj);
}
function trafficAI(v, dt) {
  const a = v.ai;
  if (a.honk > 0) a.honk -= dt;
  if (a.rev > 0) { a.rev -= dt; v.thr = 0; v.brk = 0.8; v.hold = false; v.steerIn = a.revSteer; return; }
  let dx = a.ti - a.fi, dz = a.tj - a.fj;
  let s = (v.x - a.fi * P) * dx + (v.z - a.fj * P) * dz;
  if (s > P - HR - 3) { nextSeg(a); dx = a.ti - a.fi; dz = a.tj - a.fj; s = (v.x - a.fi * P) * dx + (v.z - a.fj * P) * dz; }
  const look = 6 + Math.abs(v.vf) * 0.45, ts = clamp(s + look, HR + 2, P - HR - 1);
  const tx = a.fi * P + dx * ts - dz * LANE, tz = a.fj * P + dz * ts + dx * LANE;
  const err = angDiff(v.h, Math.atan2(tx - v.x, tz - v.z));
  v.steerIn = clamp(-err * 2.2 + (a.drunk ? Math.sin(GAME.time * 1.6 + a.cruise) * 0.5 + Math.sin(GAME.time * 0.47) * 0.35 : 0), -1, 1);
  let target = a.cruise * (1 - Math.min(Math.abs(err), 1) * 0.65);
  const toEnd = (P - HR) - s;
  if (toEnd < 16 && a.turnNext) target = Math.min(target, 6.5);
  if (toEnd < 9 && toEnd > -1 && !a.reckless) {
    const nx = a.ti * P, nz = a.tj * P;
    for (const o of vehicles) {
      if (o === v || o.wreck || Math.abs(o.x - nx) > HR || Math.abs(o.z - nz) > HR) continue;
      if (Math.abs(Math.sin(o.h) * dx + Math.cos(o.h) * dz) < 0.6 && Math.hypot(o.vx, o.vz) > 1) { if (a.wait < 3.5) { target = 0; a.wait += dt; } break; }
    }
  }
  if (target > 0.5) a.wait = Math.max(0, a.wait - dt * 0.3);
  const gap = obstacleAhead(v, 6 + Math.abs(v.vf) * 1.4);
  if (gap < 99) {
    target = Math.min(target, Math.max(0, (gap - 1.6) * 0.9));
    if (obstacleAhead.who === player || (obstacleAhead.who && obstacleAhead.who === player.vehicle)) { a.blocked += dt; if (a.blocked > 1.6 && a.honk <= 0) { sfx.horn(v.x, v.z); a.honk = 2.5; } } else a.blocked = 0;
  } else a.blocked = 0;
  drive(v, target);
  if (target > 3 && Math.abs(v.vf) < 0.6) { a.stuck += dt; if (a.stuck > 2.4) { a.rev = 1.3; a.revSteer = -v.steerIn || 1; a.stuck = 0; } } else a.stuck = Math.max(0, a.stuck - dt);
}
function newTrafficAI(i, j, h) {
  const fx = Math.sin(h), fz = Math.cos(h);
  let ddx = Math.abs(fx) > Math.abs(fz) ? Math.sign(fx) : 0, ddz = ddx ? 0 : Math.sign(fz) || 1;
  let ti = i + ddx, tj = j + ddz;
  if (ti < 0 || ti > N || tj < 0 || tj > NZ) { ti = i - ddx; tj = j - ddz; }
  const a = { mode: 'traffic', fi: i, fj: j, ti, tj, cruise: rand(10, 14), stuck: 0, rev: 0, wait: 0, honk: 0, blocked: 0, next: null };
  a.next = chooseNext(a); a.turnNext = false;
  return a;
}

// ---------- spawning ----------
const PARKED_MIX = ['compact', 'compact', 'sedan', 'sedan', 'sedan', 'pickup', 'van', 'sports', 'taxi', 'sportbike', 'dirtbike', 'suv', 'suv', 'muscle', 'skycar'];
const spawnState = { t: 0 };
function trySpawnTraffic(px, pz) {
  const i = clamp(Math.round(px / P) + randi(-2, 2), 0, N), j = clamp(Math.round(pz / P) + randi(-2, 2), 0, NZ);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => i + a >= 0 && i + a <= N && j + b >= 0 && j + b <= NZ);
  const [dx, dz] = pick(dirs);
  const s = rand(HR + 6, P - HR - 6);
  const x = i * P + dx * s - dz * LANE, z = j * P + dz * s + dx * LANE;
  const dd = Math.hypot(x - px, z - pz);
  if (dd < 60 || dd > 230 || inView(x, z, 120)) return;
  if (vehicles.some(o => d2(o.x, o.z, x, z) < 100)) return;
  const type = Math.random() < 0.07 ? 'police' : pick(TRAFFIC_MIX);
  const v = spawnVehicle(type, x, z, Math.atan2(dx, dz));
  v.driver = type === 'police' ? 'cop' : 'ai';
  if (v.t.bike) setRider(v);
  v.ai = { mode: 'traffic', fi: i, fj: j, ti: i + dx, tj: j + dz, cruise: rand(9.5, 14), stuck: 0, rev: 0, wait: 0, honk: 0, blocked: 0, next: null };
  v.ai.next = chooseNext(v.ai); v.ai.turnNext = false;
  const sp = v.ai.cruise * 0.8; v.vx = Math.sin(v.h) * sp; v.vz = Math.cos(v.h) * sp;
  if (type === 'police' && police.heat > 0) { v.ai.mode = 'chase'; v.siren = true; Object.assign(v.ai, { losT: 0, repath: 0, path: null, pi: 0 }); }
}
function trySpawnPed(px, pz) {
  const bi = clamp(Math.floor(px / P) + randi(-2, 2), 0, N - 1), bj = clamp(Math.floor(pz / P) + randi(-2, 2), 0, NZ - 1);
  if (!pedBlockSet.has(bi + ',' + bj)) return;
  const k = randi(0, 3), dir = Math.random() < 0.5 ? 1 : -1;
  const [ax, az] = ringCorner(bi, bj, k), [bx, bz] = ringCorner(bi, bj, (k + dir + 4) % 4);
  const t = Math.random(), x = lerp(ax, bx, t), z = lerp(az, bz, t);
  const dd = Math.hypot(x - px, z - pz);
  if (dd < 35 || dd > 150 || inView(x, z, 70)) return;
  const p = spawnPed(x, z, 'civ', randomLook(pickArch(x, z)));
  p.bi = bi; p.bj = bj; p.k = (k + dir + 4) % 4; p.dir = dir; [p.tx, p.tz] = [bx, bz];
  p.walkSp = p.arch === 'jogger' ? rand(3.1, 3.7) : p.arch === 'elder' ? rand(0.85, 1.15) : rand(1.2, 1.75); p.h = Math.atan2(bx - x, bz - z);
}
function spawner(dt) {
  spawnState.t -= dt; if (spawnState.t > 0) return; spawnState.t = 0.2;
  const f = player.vehicle || player, px = f.x, pz = f.z;
  for (let i = vehicles.length - 1; i >= 0; i--) {
    const v = vehicles[i];
    if (v === player.vehicle || v.persist) continue;
    const dd = d2(v.x, v.z, px, pz);
    if (dd > 280 * 280 || (v.wreck && dd > 140 * 140 && !inView(v.x, v.z, 300))) removeVehicle(v);
  }
  for (let i = peds.length - 1; i >= 0; i--) {
    const p = peds[i]; if (p.persist) continue;
    const dd = d2(p.x, p.z, px, pz);
    if (dd > 175 * 175 || (p.kind === 'cop' && !p.guard && police.heat === 0 && dd > 60 * 60 && !inView(p.x, p.z, 200)) || (p.ko && GAME.time - p.koAt > 30 && !inView(p.x, p.z, 120))) removePed(p);
  }
  let nt = 0, np = 0;
  for (const v of vehicles) if (v.ai && v.ai.mode === 'traffic') nt++;
  for (const p of peds) if (p.kind === 'civ') np++;
  const T = IS_TOUCH ? 16 : 26, PP = IS_TOUCH ? 26 : 40;
  if (nt < T) trySpawnTraffic(px, pz);
  if (nt < T) trySpawnTraffic(px, pz);
  if (np < PP) { trySpawnPed(px, pz); trySpawnPed(px, pz); }
  for (const s of parkSpots) {
    const dd = d2(s.x, s.z, px, pz);
    if (!s.v && !s.tried && dd < 140 * 140 && !inView(s.x, s.z, 60)) {
      s.tried = true;
      if (Math.random() < (s.type ? 1 : s.lot ? 0.8 : 0.5) && !vehicles.some(o => d2(o.x, o.z, s.x, s.z) < (s.type === 'heli' ? 49 : 16))) {
        s.v = spawnVehicle(s.type || pick(PARKED_MIX), s.x, s.z, s.h, s.color); s.v.spot = s; s.v.hold = true;
        if (s.roof) s.v.y = floorAt(s.x, s.z, 200);
      }
    } else if (dd > 210 * 210) s.tried = false;
  }
}
