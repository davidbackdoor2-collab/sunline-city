// ---------- police: witnesses, a last known position, search patterns, escalation up to the army ----------
// Cops only know where you are when somebody can see you. Otherwise they work from the last report.
const police = { heat: 0, score: 0, unseen: 0, seen: false, losT: 0, spawnCD: 0, helis: [], bust: 0, last: {}, lkp: null, reports: [], recogVeh: undefined, blockCD: 18, tankCD: 0, trespassT: 0, warned: false, guardT: 0 };
Object.defineProperty(police, 'heli', { get() { return police.helis.find(h => !h.dead) || null; } });
const STAR_PTS = [0, 1, 35, 90, 170, 280];
// kind: [points, minimum stars, label, chance a bystander calls it in]
const CRIMES = {
  carjack: [12, 1, 'Carjacking', 0.35], theft: [8, 1, 'Vehicle theft', 0.08], assault: [6, 1, 'Assault', 0.3], ko: [18, 1, 'Assault', 0.5],
  shots: [9, 1, 'Shots fired', 0.5], hitrun: [8, 1, 'Hit and run', 0.25], ramcop: [10, 1, 'Ramming a patrol car', 1], copassault: [25, 2, 'Assaulting an officer', 1],
  copko: [60, 2, 'Officer down', 1], copcar: [55, 2, 'Patrol car destroyed', 1], alarm: [40, 2, 'Bank alarm', 1], tracker: [40, 2, 'Stolen vehicle tracker', 1],
  robbery: [45, 2, 'Armed robbery', 0.9], heli: [130, 4, 'Police helicopter down', 1], trespass: [175, 4, 'Trespassing on Fort Pelican', 1],
  milveh: [175, 4, 'Military vehicle stolen', 1], soldier: [80, 4, 'Soldier down', 1], fedko: [80, 4, 'Federal agent down', 1], tank: [220, 5, 'Bulwark destroyed', 1], heist: [180, 4, 'Heist in progress', 1]
};
const starsFor = pts => { let s = 0; for (let i = 1; i <= 5; i++) if (pts >= STAR_PTS[i]) s = i; return s; };
function addHeat(min, inc) {
  const old = police.heat;
  police.score = Math.max(police.score, STAR_PTS[clamp(min, 0, 5)]);
  police.heat = clamp(Math.max(police.heat + (inc || 0), min, starsFor(police.score)), 0, 5);
  if (police.heat > old) {
    police.score = Math.max(police.score, STAR_PTS[police.heat]);
    hud.heatFlash(); if (old === 0) sfx.sirenStart();
    if (!police.lkp) { const t = player.vehicle || player; police.lkp = { x: t.x, z: t.z }; }
    if (police.heat >= 4 && old < 4) notify(police.heat === 5 ? '<b>Five stars.</b> The army has joined the hunt.' : '<b>Federal agents</b> are taking over the case.');
  }
  return police.heat > old;
}
function copNear(x, z, r) {
  for (const v of vehicles) if ((v.cop || v.mil) && v.driver === 'cop' && d2(v.x, v.z, x, z) < r * r && losClear(v.x, v.y + 1.4, v.z, x, 1.4, z)) return true;
  for (const p of peds) if (p.kind === 'cop' && p.state !== 'down' && d2(p.x, p.z, x, z) < r * r && losClear(p.x, p.y + 1.6, p.z, x, 1.4, z)) return true;
  for (const h of police.helis) if (!h.dead && d2(h.x, h.z, x, z) < 50 * 50) return true;
  return false;
}
function crime(kind, x, z) {
  if (GAME.state !== 'play' || player.dead) return;
  const c = CRIMES[kind]; if (!c) return;
  if (kind === 'shots' && selfDefense()) return; // shooting back at someone shooting at you
  const now = GAME.time, last = police.last[kind] || -99;
  if (now - last < 2.5 && police.heat >= c[1]) return;
  police.last[kind] = now;
  if (c[3] >= 1 || copNear(x, z, 60)) { applyCrime(kind, x, z, true); return; }
  if (police.reports.some(r => r.kind === kind && Math.abs(r.x - x) + Math.abs(r.z - z) < 60)) return; // one call per incident
  if (Math.random() < c[3]) police.reports.push({ t: now + rand(3.5, 8), kind, x, z, w: witnessCall(x, z) });
}
function applyCrime(kind, x, z, direct) {
  const c = CRIMES[kind];
  police.score += c[0];
  const old = police.heat;
  const up = addHeat(c[1], 0);
  if (direct) { const t = player.vehicle || player; police.lkp = { x: t.x, z: t.z }; police.unseen = Math.min(police.unseen, 0.5); police.recogVeh = player.vehicle || null; }
  else if (!police.seen) { police.lkp = { x, z }; if (old === 0) police.unseen = 3; } // they only know where it happened
  if (up) notify((direct ? '<b>Crime reported:</b> ' : '<b>A witness called it in:</b> ') + c[2]);
  return old;
}
function knowsWhere() { return police.heat > 0 && police.unseen < 2.5; }
function computeSeen() {
  const t = player.vehicle || player, ty = (player.vehicle ? player.vehicle.y : player.y) + 1.2;
  // switch cars (or step out) where nobody saw and they need to get close to recognise you
  const changed = police.recogVeh !== undefined && police.recogVeh !== (player.vehicle || null);
  const carR = changed ? 20 : player.vehicle ? 80 : 60, footR = changed ? 14 : 46, heliR = changed ? 18 : 58;
  for (const v of vehicles) if ((v.cop || v.mil) && v.driver === 'cop' && d2(v.x, v.z, t.x, t.z) < carR * carR && losClear(v.x, v.y + 1.4, v.z, t.x, ty, t.z)) return true;
  for (const p of peds) if (p.kind === 'cop' && p.state !== 'down' && d2(p.x, p.z, t.x, t.z) < footR * footR && losClear(p.x, p.y + 1.6, p.z, t.x, ty, t.z)) return true;
  for (const h of police.helis) if (!h.dead && h.active && d2(h.sx, h.sz, t.x, t.z) < heliR * heliR * 0.25 + 20 && floorAt(t.x, t.z, 999) <= ty + 1) return true;
  return false;
}
// ---------- chasing and searching ----------
function searchPoint(a) {
  const L = police.lkp || player, r = Math.min(170, 35 + police.unseen * 3);
  const ang = Math.random() * TAU, d = Math.random() * r;
  const x = L.x + Math.sin(ang) * d, z = L.z + Math.cos(ang) * d;
  a.sx = clamp(Math.round(x / P), 0, N) * P; a.sz = clamp(Math.round(z / P), 0, NZ) * P;
  if (a.sx === 0 && L.x < -30) { a.sx = L.x; a.sz = L.z; } // off the grid (causeway, Pelican Key)
  a.path = null; a.repath = 0;
}
function copDrive(v, dt) {
  const a = v.ai, know = knowsWhere() || police.heat === 0;
  const real = player.vehicle || player;
  if (a.rev > 0) { a.rev -= dt; v.thr = 0; v.brk = 1; v.hold = false; v.hb = false; v.steerIn = a.revSteer; return; }
  let gx, gz, gvx = 0, gvz = 0;
  if (know) { gx = real.x; gz = real.z; gvx = real.vx || 0; gvz = real.vz || 0; }
  else { if (a.sx == null || d2(v.x, v.z, a.sx, a.sz) < 22 * 22 || (a.searchT = (a.searchT || 0) - dt) < 0) { searchPoint(a); a.searchT = rand(12, 20); } gx = a.sx; gz = a.sz; }
  const dReal = Math.hypot(real.x - v.x, real.z - v.z);
  a.losT -= dt; if (a.losT <= 0) { a.losT = 0.3; a.los = know && dReal < 70 && losClear(v.x, v.y + 1.2, v.z, real.x, (real.y || 0) + 1.2, real.z); }
  // Pelican Key is off the street grid: route over the causeway
  let direct = false;
  const tOff = gx < -24, vOff = v.x < -24;
  if (tOff && !vOff) {
    if (d2(v.x, v.z, 0, CAUSE.z) > 24 * 24) { gx = 0; gz = CAUSE.z; gvx = gvz = 0; }
    else { gx = CAUSE.x1 - 30; gz = CAUSE.z - LANE * 0.5; direct = true; }
  } else if (!tOff && vOff) {
    if (v.x < CAUSE.x1 - 2) { gx = CAUSE.x1 + 8; gz = CAUSE.z + LANE * 0.5; direct = true; }
  } else if (tOff && vOff) direct = true;
  const dx = gx - v.x, dz = gz - v.z, d = Math.hypot(dx, dz);
  let tx, tz;
  if (direct || (a.los && know) || d < 14) { const lead = know && !direct ? Math.min(1.1, d / 28) : 0; tx = gx + gvx * lead; tz = gz + gvz * lead; }
  else {
    a.repath -= dt;
    if (!a.path || a.repath <= 0 || a.pi >= a.path.length) { a.path = gridPath(v.x, v.z, v.h, gx, gz); a.pi = 0; a.repath = 2.2; }
    while (a.pi < a.path.length) { const n = a.path[a.pi]; if (d2(v.x, v.z, n[0] * P, n[1] * P) < 110) a.pi++; else break; }
    if (a.pi < a.path.length) { const n = a.path[a.pi]; tx = n[0] * P; tz = n[1] * P; } else { tx = gx; tz = gz; }
  }
  const err = angDiff(v.h, Math.atan2(tx - v.x, tz - v.z));
  v.steerIn = clamp(-err * 2.4, -1, 1);
  let sp = v.t.top * (know ? 0.93 : 0.6) * (1 - Math.min(Math.abs(err), 1.3) * 0.55);
  if (!direct && !a.los && a.path && a.pi < a.path.length) { const n = a.path[a.pi]; const dn = Math.hypot(n[0] * P - v.x, n[1] * P - v.z); if (a.pi + 1 < a.path.length) sp = Math.min(sp, 12 + dn * 0.9); }
  if (know && player.vehicle) { if (dReal < 14) sp = Math.min(sp, Math.hypot(gvx, gvz) + dReal * 0.7); }
  else if (know && dReal < 70) sp = Math.min(sp, Math.sqrt(Math.max(0, dReal - 9) * 36));
  if (v.t.tank && a.los && dReal < 60) sp = 0; // the Bulwark stops to shoot
  drive(v, sp);
  v.hb = Math.abs(err) > 0.9 && v.vf > 16;
  if (v.thr > 0.4 && Math.abs(v.vf) < 1) { a.stuck += dt; if (a.stuck > 1.1) { a.rev = 1.1; a.revSteer = err > 0 ? -1 : 1; a.stuck = 0; } } else a.stuck = Math.max(0, a.stuck - dt);
  if (know && !player.vehicle && !player.dead && !v.t.tank && ((dReal < 20 && Math.abs(v.vf) < 4) || (a.stuck > 0.6 && dReal < 45))) deployCops(v);
  else if (know && player.vehicle && v.mil && dReal < 30 && Math.abs(v.vf) < 3 && !v.t.tank) deployCops(v);
}
const FED_LOOK = { shirt: 0x15171c, pants: 0x15171c, hair: 0x1b1209, shoes: 0x0d0d0d, style: 'suit', tie: 0x1c2b4a, glasses: 'sun', badge: true };
const SOLDIER_LOOK = { shirt: 0x5a6438, pants: 0x4e5532, hair: 0x1b1209, shoes: 0x2a2418, hat: 0x4b5320, hatStyle: 'helmet', vest: 0x3d4428, armor: true };
function spawnUnitPed(x, z, kind2, h) {
  const look = kind2 === 'fed' ? Object.assign({}, FED_LOOK, { skin: pick(SKIN) }) : kind2 === 'soldier' ? Object.assign({}, SOLDIER_LOOK, { skin: pick(SKIN) }) : null;
  const p = spawnPed(x, z, 'cop', look);
  p.fed = kind2 === 'fed'; p.soldier = kind2 === 'soldier';
  p.hp = p.soldier ? 170 : p.fed ? 150 : 110;
  p.weapon = p.soldier || p.fed ? 'rifle' : police.heat >= 4 ? 'smg' : (Math.random() < 0.2 && police.heat >= 2 ? 'shotgun' : 'pistol');
  setCharWeapon(p.m, p.weapon);
  p.flank = rand(-1, 1); p.state = 'chase'; p.h = h || 0;
  return p;
}
function deployCops(v) {
  const fx = Math.sin(v.h), fz = Math.cos(v.h), k2 = v.type === 'fedsuv' ? 'fed' : v.mil ? 'soldier' : 'cop';
  const n = v.type === 'armytruck' ? 4 : 2;
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, back = Math.floor(i / 2) * 1.6;
    if (n === 2 && s === 1 && Math.random() < 0.3) continue;
    spawnUnitPed(v.x + fz * s * (v.t.W / 2 + 0.6) - fx * back, v.z - fx * s * (v.t.W / 2 + 0.6) - fz * back, k2, v.h);
  }
  v.driver = null; v.ai = null; v.thr = v.brk = 0; v.hold = true;
  sfx.door(v.x, v.z);
}
const COP_GUN = { pistol: [0.95, 1.6, 6, 10, 28], smg: [0.16, 0.36, 3, 5, 24], shotgun: [1.1, 1.6, 9, 16, 16], rifle: [0.22, 0.5, 6, 9, 42] };
function copFootAI(p, dt) {
  const t = player.vehicle || player;
  if (police.heat === 0 || player.dead) {
    if (p.guard) return guardPatrol(p, dt);
    if (!p.calmT) p.calmT = rand(1, 3);
    p.calmT -= dt; return [0, 0];
  }
  p.calmT = 0;
  const know = knowsWhere();
  p.losT = (p.losT || 0) - dt;
  const dx0 = t.x - p.x, dz0 = t.z - p.z, d = Math.hypot(dx0, dz0);
  if (p.losT <= 0) { p.losT = 0.35; p.los = know && d < 55 && losClear(p.x, p.y + 1.6, p.z, t.x, (t.y || 0) + 1.2, t.z); }
  if (!know) { // walk to the last report and look around
    if (p.sx == null || d2(p.x, p.z, p.sx, p.sz) < 9 || (p.searchT = (p.searchT || 0) - dt) < 0) {
      const L = police.lkp || t, r = Math.min(60, 10 + police.unseen * 1.5), a = Math.random() * TAU;
      p.sx = L.x + Math.sin(a) * r * Math.random(); p.sz = L.z + Math.cos(a) * r * Math.random(); p.searchT = rand(5, 9);
    }
    const ex = p.sx - p.x, ez = p.sz - p.z, e = Math.hypot(ex, ez) || 1;
    p.h = turnTo(p.h, Math.atan2(ex, ez), dt * 5);
    return [ex / e * 3.4, ez / e * 3.4];
  }
  p.sx = null;
  p.h = turnTo(p.h, Math.atan2(dx0, dz0), dt * 8);
  const g = COP_GUN[p.weapon] || COP_GUN.pistol;
  const armed = !curWeapon().melee || player.vehicle;
  const shoots = p.weapon && (police.heat >= 2 || (police.heat === 1 && armed && player.aimT > 0));
  // approach from the side rather than in a straight line
  const px = -dz0 / (d || 1), pz = dx0 / (d || 1), side = p.flank * Math.min(12, d * 0.4);
  let mv = [0, 0];
  const range = g[4], stopAt = shoots && p.los ? range * 0.6 : 1.0;
  if (d > stopAt) { const ax = dx0 + px * side, az = dz0 + pz * side, al = Math.hypot(ax, az) || 1; mv = [ax / al * 6.0, az / al * 6.0]; }
  else if (shoots && p.los) { const s = Math.sin(GAME.time * 0.9 + p.phase) * 2.2; mv = [px * s, pz * s]; } // strafe while shooting
  if (shoots && p.los && d < range) {
    p.aimT = 0.4;
    if (p.cd <= 0) { copShoot(p, d); p.cd = rand(g[0], g[1]); if (p.weapon === 'smg' || p.weapon === 'rifle') { p.burst = (p.burst || 0) + 1; if (p.burst > 5) { p.cd += rand(0.8, 1.6); p.burst = 0; } } }
  }
  else if (d < 1.5 && !player.vehicle && p.cd <= 0) { p.punchT = 0.3; p.cd = 1.2; damagePlayer(4, 'cop'); sfx.punch(p.x, p.z); }
  return mv;
}
function copShoot(p, d) {
  const t = player.vehicle || player, g = COP_GUN[p.weapon] || COP_GUN.pistol;
  const skill = p.soldier ? 0.12 : p.fed ? 0.08 : 0;
  const hit = Math.random() < clamp(0.48 + skill - d / 70, 0.1, 0.55) * (player.vehicle ? 1 : player.swim ? 0.5 : 1) * (Math.hypot(player.vx || 0, player.vz || 0) > 6 ? 0.7 : 1);
  const gx = p.x + Math.sin(p.h) * 0.5, gz = p.z + Math.cos(p.h) * 0.5, gy = p.y + 1.35;
  const ex = t.x + (hit ? 0 : rand(-2, 2)), ez = t.z + (hit ? 0 : rand(-2, 2)), ey = (t.y || 0) + (hit ? 1.1 : rand(0.3, 2.5));
  tracer(gx, gy, gz, ex, ey, ez); FX.flash(gx, gy, gz); sfx.shot(p.x, p.z, 0.6, p.weapon);
  if (!hit) return;
  const dmg = rand(g[2], g[3]);
  if (player.vehicle && !player.vehicle.t.bike) { vehicleDamage(player.vehicle, dmg * 3, 'bullet'); if (Math.random() < 0.3 && !player.vehicle.t.tank) damagePlayer(dmg * 0.6, 'shot'); FX.sparks(ex, ey, ez, 4); }
  else damagePlayer(dmg, 'shot');
}
function spawnUnitCar(type) {
  const L = knowsWhere() ? (player.vehicle || player) : (police.lkp || player.vehicle || player);
  if (L.x < -24) { // out on the causeway or Pelican Key: come in over the causeway
    const x = CAUSE.x1 + 8, z = CAUSE.z - LANE;
    if (vehicles.some(o => d2(o.x, o.z, x, z) < 64)) return null;
    return makeUnit(type, x, z, -Math.PI / 2, 0, 0, 0, 0);
  }
  for (let tries = 0; tries < 14; tries++) {
    const i = clamp(Math.round(L.x / P) + randi(-2, 2), 0, N), j = clamp(Math.round(L.z / P) + randi(-2, 2), 0, NZ);
    const nx = i * P, nz = j * P, dd = Math.hypot(nx - L.x, nz - L.z);
    if (dd < 95 || dd > 200 || inView(nx, nz, 140)) continue;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => i + a >= 0 && i + a <= N && j + b >= 0 && j + b <= NZ);
    dirs.sort((A, B) => Math.hypot((i + A[0]) * P - L.x, (j + A[1]) * P - L.z) - Math.hypot((i + B[0]) * P - L.x, (j + B[1]) * P - L.z));
    const [ddx, ddz] = dirs[0];
    const x = nx + ddx * (HR + 4) - ddz * LANE, z = nz + ddz * (HR + 4) + ddx * LANE;
    if (vehicles.some(o => d2(o.x, o.z, x, z) < 64)) continue;
    return makeUnit(type, x, z, Math.atan2(ddx, ddz), i, j, i + ddx, j + ddz);
  }
  return null;
}
function makeUnit(type, x, z, h, fi, fj, ti, tj) {
  const v = spawnVehicle(type, x, z, h);
  v.driver = 'cop'; v.siren = !!v.t.siren;
  v.ai = { mode: 'chase', fi, fj, ti, tj, stuck: 0, rev: 0, losT: 0, repath: 0, path: null, pi: 0 };
  const sp = v.t.tank ? 4 : 12; v.vx = Math.sin(h) * sp; v.vz = Math.cos(h) * sp;
  return v;
}
// ---------- roadblocks ----------
function tryRoadblock() {
  const v = player.vehicle; if (!v || v.t.heli || v.t.ski || !knowsWhere()) return false;
  const sp = Math.hypot(v.vx, v.vz); if (sp < 8) return false;
  const fx = v.vx / sp, fz = v.vz / sp;
  for (let k = 0; k < 6; k++) {
    const ahead = rand(150, 210), ax = v.x + fx * ahead, az = v.z + fz * ahead;
    const i = Math.round(ax / P), j = Math.round(az / P);
    if (i < 0 || j < 0 || i > N || j > NZ) continue;
    const nx = i * P, nz = j * P;
    if (Math.hypot(nx - v.x, nz - v.z) < 120 || vehicles.some(o => d2(o.x, o.z, nx, nz) < 15 * 15)) continue;
    // block the side of the junction we're approaching from
    const along = Math.abs(fx) > Math.abs(fz), sx = along ? -Math.sign(fx) : 0, sz = along ? 0 : -Math.sign(fz);
    const bx = nx + sx * (HR + 5), bz = nz + sz * (HR + 5), h = along ? 0 : Math.PI / 2;
    const type = police.heat >= 4 ? 'fedsuv' : 'police';
    for (const s of [-1, 1]) {
      const c = spawnVehicle(type, bx + (along ? 0 : s * 3.2), bz + (along ? s * 3.2 : 0), h + s * 0.35);
      c.siren = true; c.hold = true; c.block = true;
    }
    for (const s of [-1, 1]) spawnUnitPed(bx + sx * 3 + (along ? 0 : s * 5), bz + sz * 3 + (along ? s * 5 : 0), type === 'fedsuv' ? 'fed' : 'cop', Math.atan2(-sx, -sz));
    notify('<b>Roadblock</b> reported ahead.');
    return true;
  }
  return false;
}
// ---------- helicopters (police at 3 stars, a military one at 5): spotlights, gunners, and they can be shot down ----------
function heliMesh(mil) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const G = new Geo(), dk = C(mil ? 0x3e4a2a : 0x1d2b4a), wt = C(mil ? 0x55603a : 0xf2f2f2), gl = C(0x23384f);
  G.box(-1.2, -0.9, -2, 1.2, 1.1, 2.4, dk, { bottom: true }); G.box(-1.0, -0.2, 1.4, 1.0, 1.0, 3.0, gl, { bottom: true });
  G.box(-1.22, -0.5, -2, 1.22, -0.1, 2.4, wt, { bottom: true }); G.box(-0.3, 0.1, -7.5, 0.3, 0.7, -2, dk, { bottom: true });
  G.box(-0.1, 0.4, -7.8, 0.1, 2.0, -7, dk, { bottom: true }); G.box(-1.4, -1.5, -1.6, -1.25, -1.35, 2, C(0x333333), { bottom: true }); G.box(1.25, -1.5, -1.6, 1.4, -1.35, 2, C(0x333333), { bottom: true });
  if (mil) { G.box(-2.2, -0.4, -0.2, 2.2, -0.25, 0.4, dk, { bottom: true }); G.box(-2.3, -0.7, -0.6, -1.9, -0.3, 1.0, C(0x2a2c24), { bottom: true }); G.box(1.9, -0.7, -0.6, 2.3, -0.3, 1.0, C(0x2a2c24), { bottom: true }); }
  const b = new THREE.Mesh(G.build(), CARMAT); b.castShadow = true; g.add(b);
  const rotor = new THREE.Mesh(BOX, TIRE); rotor.scale.set(11, 0.08, 0.35); rotor.position.y = 1.35; g.add(rotor);
  const r2 = new THREE.Mesh(BOX, TIRE); r2.scale.set(0.35, 0.08, 11); rotor.add(r2); r2.scale.set(0.35 / 11, 1, 11 / 0.35);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  scene.add(beam); scene.add(g);
  return { g, b, rotor, beam };
}
function spawnHeli(mil) {
  const t = police.lkp || player, a = Math.random() * TAU;
  const hl = Object.assign(heliMesh(mil), { x: t.x + Math.sin(a) * 260, z: t.z + Math.cos(a) * 260, y: 80, h: 0, active: true, mil, hp: mil ? 1100 : 700, dead: false, orbit: Math.random() * TAU, sx: t.x, sz: t.z, gunCD: 3, vy: 0, spin: 0 });
  police.helis.push(hl); return hl;
}
function removeHeli(hl) { scene.remove(hl.g); scene.remove(hl.beam); const i = police.helis.indexOf(hl); if (i >= 0) police.helis.splice(i, 1); }
function heliDamage(hl, dmg, by) {
  if (hl.dead) return;
  hl.hp -= dmg; FX.sparks(hl.x, hl.y, hl.z, 4);
  if (by === 'player') hl.lastHitByPlayer = GAME.time;
  if (hl.hp <= 0) {
    hl.dead = true; hl.vy = 0; hl.spin = rand(2.5, 4) * (Math.random() < 0.5 ? -1 : 1); hl.beam.material.opacity = 0;
    FX.explosion(hl.x, hl.y, hl.z); sfx.boom(hl.x, hl.z);
    if (by === 'player') crime('heli', hl.x, hl.z);
    notify(hl.mil ? '<b>Military helicopter down!</b>' : '<b>Police helicopter down!</b>');
  }
}
function updateHelis(dt) {
  const want = police.heat >= 5 ? 2 : police.heat >= 3 ? 1 : 0;
  const alive = police.helis.filter(h => !h.dead && h.active);
  if (alive.length < want && (police.heliCD = (police.heliCD || 0) - dt) <= 0) { spawnHeli(alive.length === 1 && police.heat >= 5); police.heliCD = 25; }
  const t = player.vehicle || player, know = knowsWhere();
  for (let i = police.helis.length - 1; i >= 0; i--) {
    const hl = police.helis[i];
    if (hl.dead) { // spiral down and blow up
      hl.vy -= 9 * dt; hl.y += hl.vy * dt; hl.h += hl.spin * dt; hl.x += Math.sin(hl.h) * 8 * dt; hl.z += Math.cos(hl.h) * 8 * dt;
      if (Math.random() < 0.9) FX.smoke(hl.x, hl.y + 0.5, hl.z, 1.4);
      if (Math.random() < 0.4) FX.fire(hl.x, hl.y, hl.z);
      hl.g.position.set(hl.x, hl.y, hl.z); hl.g.rotation.set(0.3, hl.h, 0.25); hl.rotor.rotation.y += dt * 9;
      const gy = Math.max(floorAt(hl.x, hl.z, hl.y + 2), WATER_Y);
      if (hl.y <= gy + 1) { blast(hl.x, gy + 0.5, hl.z, 11, 1.2, hl.lastHitByPlayer ? 'player' : 'boom'); removeHeli(hl); }
      continue;
    }
    hl.active = police.heat >= (hl.mil ? 5 : 3);
    // where it looks: the player when known, otherwise sweeping around the last report
    let tx, tz;
    if (!hl.active) { tx = hl.x + Math.sin(hl.h) * 400; tz = hl.z + Math.cos(hl.h) * 400; }
    else if (know) { tx = t.x + (t.vx || 0) * 1.2; tz = t.z + (t.vz || 0) * 1.2; }
    else { const L = police.lkp || t; hl.orbit += dt * 0.25; const r = Math.min(110, 40 + police.unseen * 2); tx = L.x + Math.sin(hl.orbit) * r; tz = L.z + Math.cos(hl.orbit) * r; }
    const dx = tx - hl.x, dz = tz - hl.z, d = Math.hypot(dx, dz) || 1;
    const sp = hl.active ? Math.min(32, d * 0.7) : 35;
    hl.x += dx / d * sp * dt; hl.z += dz / d * sp * dt;
    hl.h = turnTo(hl.h, Math.atan2(dx, dz), dt * 1.4);
    hl.y = lerp(hl.y, hl.active ? 42 + (hl.mil ? 10 : 0) : 90, dt * 0.4);
    // spotlight sweeps ahead of it
    const sw = know ? 0 : Math.sin(GAME.time * 0.7 + hl.orbit) * 22;
    hl.sx = lerp(hl.sx, (know ? t.x : hl.x + Math.cos(hl.h) * sw), dt * 2); hl.sz = lerp(hl.sz, (know ? t.z : hl.z - Math.sin(hl.h) * sw), dt * 2);
    hl.g.position.set(hl.x, hl.y, hl.z); hl.g.rotation.set(sp / 30 * 0.18, hl.h, 0);
    hl.rotor.rotation.y += dt * 32;
    const bx = hl.sx - hl.x, bz = hl.sz - hl.z, by = -hl.y, bl = Math.hypot(bx, by, bz);
    hl.beam.position.set((hl.x + hl.sx) / 2, hl.y / 2, (hl.z + hl.sz) / 2); hl.beam.scale.set(1, bl, 1);
    hl.beam.quaternion.setFromUnitVectors(_up3, _v3b.set(-bx / bl, -by / bl, -bz / bl));
    hl.beam.material.opacity = hl.active ? 0.03 + world.night * 0.14 : 0;
    // the door gunner (4 stars and up)
    if (hl.active && know && police.heat >= 4 && !player.dead) {
      hl.gunCD -= dt;
      const dd = Math.hypot(t.x - hl.x, t.z - hl.z);
      if (hl.gunCD <= 0 && dd < 90) {
        hl.gunCD = rand(0.12, 0.25); hl.burst = (hl.burst || 0) + 1; if (hl.burst > 7) { hl.gunCD = rand(2, 4); hl.burst = 0; }
        const hit = Math.random() < 0.22, ex = t.x + (hit ? 0 : rand(-3, 3)), ez = t.z + (hit ? 0 : rand(-3, 3)), ey = (t.y || 0) + 1;
        tracer(hl.x, hl.y - 1, hl.z, ex, ey, ez); sfx.shot(hl.x, hl.z, 0.5, 'rifle');
        if (hit) { if (player.vehicle) vehicleDamage(player.vehicle, 18, 'bullet'); else damagePlayer(rand(4, 7), 'shot'); }
        else FX.dust(ex, Math.max(heightAt(ex, ez), 0.2), ez);
      }
    }
    if (!hl.active && Math.hypot(hl.x - t.x, hl.z - t.z) > 500) removeHeli(hl);
  }
}
const _up3 = new THREE.Vector3(0, 1, 0), _v3b = new THREE.Vector3();
// ---------- Fort Pelican: guards on patrol, and trespassers get the army ----------
const GUARD_POSTS = [[CAUSE.x0 - 30, CAUSE.z - 14], [CAUSE.x0 - 30, CAUSE.z + 14], [-420, 640], [-500, 760], [-560, 880], [-420, 900], [-600, 640], [-380, 760]];
function guardPatrol(p, dt) {
  if (p.idle > 0) { p.idle -= dt; return [0, 0]; }
  if (p.wx == null || d2(p.x, p.z, p.wx, p.wz) < 2) { const a = Math.random() * TAU; p.wx = p.guard[0] + Math.sin(a) * rand(4, 16); p.wz = p.guard[1] + Math.cos(a) * rand(4, 16); p.idle = rand(1, 4); }
  const dx = p.wx - p.x, dz = p.wz - p.z, d = Math.hypot(dx, dz) || 1;
  p.h = turnTo(p.h, Math.atan2(dx, dz), dt * 5);
  // spot trespassers
  if (inBase(player.x, player.z) && !player.dead && police.trespassT > 1.2 && d2(p.x, p.z, player.x, player.z) < 45 * 45 && (p.losT = (p.losT || 0) - dt) < 0) {
    p.losT = 0.5;
    if (losClear(p.x, p.y + 1.6, p.z, player.x, player.y + 1.2, player.z)) crime('trespass', player.x, player.z);
  }
  return [dx / d * 1.6, dz / d * 1.6];
}
function updateBase(dt) {
  const t = player.vehicle || player;
  const near = t.x < BASE.x1 + 200 && t.z > BASE.z0 - 200 && t.z < BASE.z1 + 200;
  police.guardT -= dt;
  if (near && police.guardT <= 0) {
    police.guardT = 2;
    const n = peds.filter(p => p.guard && p.state !== 'gone' && !p.ko).length;
    if (n < GUARD_POSTS.length) {
      const post = GUARD_POSTS.find(g => !peds.some(p => p.guard === g && !p.ko && p.state !== 'gone'));
      if (post && !inView(post[0], post[1], 90)) { const p = spawnUnitPed(post[0], post[1], 'soldier', rand(0, TAU)); p.guard = post; p.state = 'walk'; }
    }
  }
  const pass = MS.active && MS.data.basePass;
  if (!pass && !player.dead && inBase(t.x, t.z)) {
    police.trespassT += dt;
    if (!police.warned) { police.warned = true; hud.big('Restricted area', 'Fort Pelican is a military base. Leave now.', 'bad'); sfx.alarm(); }
    if (police.trespassT > 8 && police.heat < 4) crime('trespass', t.x, t.z);
  } else { police.trespassT = Math.max(0, police.trespassT - dt * 0.5); if (!inBase(t.x, t.z) && police.trespassT === 0) police.warned = false; }
}
// ---------- the main police tick ----------
function updatePolice(dt) {
  // delayed witness reports
  for (let i = police.reports.length - 1; i >= 0; i--) if (police.reports[i].t <= GAME.time) { const r = police.reports[i]; police.reports.splice(i, 1); if (!player.dead && !(r.w && (r.w.ko || r.w.state === 'down'))) applyCrime(r.kind, r.x, r.z, false); }
  police.losT -= dt;
  if (police.losT <= 0) {
    police.losT = 0.25;
    police.seen = police.heat > 0 && computeSeen();
    if (police.seen) { const t = player.vehicle || player; police.lkp = { x: t.x, z: t.z }; police.recogVeh = player.vehicle || null; }
  }
  if (police.heat > 0) {
    if (police.seen) police.unseen = 0; else police.unseen += dt;
    if (police.unseen >= 9 + police.heat * 5) { clearHeat(); notify('You lost them.'); }
    const want = [0, 2, 3, 4, 5, 6][police.heat];
    let chasing = 0, tanks = 0;
    for (const v of vehicles) if ((v.cop || v.mil) && v.driver === 'cop' && v.ai) {
      if (v.ai.mode === 'traffic' && police.lkp && d2(v.x, v.z, police.lkp.x, police.lkp.z) < 170 * 170) { v.ai.mode = 'chase'; v.siren = !!v.t.siren; Object.assign(v.ai, { losT: 0, repath: 0, stuck: 0, rev: 0, path: null, pi: 0 }); }
      if (v.ai.mode === 'chase') { chasing++; if (v.t.tank) tanks++; }
    }
    police.spawnCD -= dt; police.tankCD -= dt; police.blockCD -= dt;
    if (chasing < want && police.spawnCD <= 0) {
      let type = 'police';
      if (police.heat >= 4 && Math.random() < 0.5) type = 'fedsuv';
      if (police.heat >= 5 && Math.random() < 0.35) type = 'armytruck';
      if (police.heat >= 5 && tanks === 0 && police.tankCD <= 0) { type = 'tank'; police.tankCD = 45; }
      if (spawnUnitCar(type)) police.spawnCD = police.heat >= 4 ? 2.2 : 3;
    }
    if (police.heat >= 3 && police.blockCD <= 0) police.blockCD = tryRoadblock() ? rand(30, 45) : 4;
  }
  updateHelis(dt);
  updateBase(dt);
  updateTanks(dt);
  // arrest meter
  let busting = false;
  const t = player.vehicle || player;
  if (!player.dead && police.heat > 0 && !(player.vehicle && player.vehicle.t.tank)) {
    if (!player.vehicle) { for (const p of peds) if (p.kind === 'cop' && p.state !== 'down' && d2(p.x, p.z, t.x, t.z) < 2.2) { busting = true; break; } }
    else if (Math.abs(player.vehicle.vf) < 1.6) {
      for (const v of vehicles) if (v.cop && v.driver === 'cop' && d2(v.x, v.z, t.x, t.z) < 36) { busting = true; break; }
      if (!busting) for (const p of peds) if (p.kind === 'cop' && p.state !== 'down' && d2(p.x, p.z, t.x, t.z) < 9) { busting = true; break; }
    }
  }
  police.bust = clamp(police.bust + (busting ? dt / (police.heat <= 2 ? 2 : 3.2) : -dt * 0.8), 0, 1);
  if (police.bust >= 1) { police.bust = 0; playerCaught(); }
}
function clearHeat() {
  police.heat = 0; police.score = 0; police.unseen = 0; police.bust = 0; police.lkp = null; police.reports.length = 0; police.recogVeh = undefined; police.blockCD = 18;
  for (const v of vehicles) if ((v.cop || v.mil) && v.ai && v.ai.mode === 'chase') {
    v.siren = false;
    const i = clamp(Math.round(v.x / P), 0, N), j = clamp(Math.round(v.z / P), 0, NZ);
    v.ai = newTrafficAI(i, j, v.h);
  } else if (v.cop) v.siren = false;
}
