// ---------- heroes (both original characters) ----------
const HEROES = {
  ray: { name: 'Ray', look: { skin: 0xbd8c68, shirt: 0xc8452c, pants: 0x27364f, denim: true, hair: 0x1b1209, shoes: 0xfafafa, fem: false, face: 1, stubble: 0.7, age: 0.25 }, perk: 'Brawler', perkText: 'Fists and bat hit 30% harder.', bio: "Rosa's grandkid, ex-boxer" },
  dani: { name: 'Dani', look: { skin: 0x74503a, shirt: 0x2f7bff, pants: 0xd8c3a0, hair: 0xa06a30, shoes: 0xff5b3a, puff: true, fem: true, face: 2 }, perk: 'Stunt rider', perkText: 'Double stunt payouts and 35% less crash damage.', bio: "Rosa's other grandkid, ex-stunt rider" }
};
function hero() { return HEROES[settings.hero] || HEROES.ray; }
function setHero(id) {
  if (!HEROES[id]) id = 'ray';
  settings.hero = id;
  if (!player.m) return;
  const vis = player.m.g.visible;
  scene.remove(player.m.g); player.m.free();
  player.m = charMesh(HEROES[id].look); player.m.heroId = id;
  scene.add(player.m.g); player.m.g.visible = vis;
  setCharWeapon(player.m, curWeapon().id);
  if (GAME.state === 'play') animChar(player, 0);
}

// ---------- weapons ----------
const WEAPONS = [
  { id: 'fists', name: 'Fists', melee: true, dmg: 26, cd: 0.42, reach: 1.9, kb: 2.2 },
  { id: 'bat', name: 'Bat', melee: true, dmg: 48, cd: 0.62, reach: 2.4, kb: 5.5 },
  { id: 'pistol', name: 'Pistol', gun: true, dmg: 36, cd: 0.27, spread: 0.006, range: 140, kick: 0.012, snd: 1, max: 240, box: 24 },
  { id: 'smg', name: 'Compact SMG', gun: true, dmg: 17, cd: 0.085, spread: 0.035, range: 90, kick: 0.006, snd: 0.7, max: 480, box: 60 },
  { id: 'shotgun', name: 'Pump Shotgun', gun: true, dmg: 15, pellets: 8, cd: 0.85, spread: 0.075, range: 45, kick: 0.045, snd: 1.6, max: 80, box: 8 },
  { id: 'rifle', name: 'Carbine', gun: true, dmg: 31, cd: 0.13, spread: 0.01, range: 170, kick: 0.01, snd: 1.25, max: 360, box: 30 },
  { id: 'grenade', name: 'Grenades', thrown: true, cd: 0.9, max: 12, box: 0 }
];
const WID = {}; WEAPONS.forEach((w, i) => { WID[w.id] = i; });
const curWeapon = () => WEAPONS[player.weapon] || WEAPONS[0];
const hasAmmo = w => w.melee || (player.ammo[w.id] || 0) > 0;
const canUse = i => { const w = WEAPONS[i]; return !!w && player.owned.has(w.id) && hasAmmo(w); };
const keyHint = i => TOUCH_UI ? 'tap SWAP' : `press <kbd>${i + 1}</kbd> or <kbd>Q</kbd>`;
function setCharWeapon(m, id) {
  if (!m) return;
  if (!m.wmesh) { const L = m.wmesh = new THREE.LOD(); for (const d of [0, 9]) { const o = new THREE.Mesh(BOX, GEARMAT); o.castShadow = true; o.receiveShadow = !d; L.addLevel(o, d); } m.elbowL.add(L); }
  const on = !!id && id !== 'fists';
  m.wmesh.visible = on;
  if (m.wid === (on ? id : null)) return;
  m.wid = on ? id : null; m.fore = null; if (!on) return;
  const [px, py, pz] = m.palm, f = GEAR[id].fore;
  m.wmesh.children.forEach((o, i) => { o.geometry = gearGeo(id, !i); }); m.wmesh.position.set(px, py, pz);
  if (f) m.fore = [0, -f[0], f[1] - 0.02];
}
function selectWeapon(i, quiet) {
  if (!canUse(i)) {
    const w = WEAPONS[i];
    if (!quiet && w) notify(player.owned.has(w.id) ? `No ammo for the ${w.name.toLowerCase()}.` : `You don't have the ${w.name.toLowerCase()} yet. Weapon crates are marked on the pause map.`);
    return false;
  }
  if (player.weapon !== i) sfx.tick();
  player.weapon = i; setCharWeapon(player.m, WEAPONS[i].id); hud.weapon();
  return true;
}
function cycleWeapon(dir) {
  for (let k = 1; k <= WEAPONS.length; k++) {
    const i = ((player.weapon + dir * k) % WEAPONS.length + WEAPONS.length) % WEAPONS.length;
    if (canUse(i)) { selectWeapon(i, true); return; }
  }
}
function giveWeapon(id, ammo, quiet) {
  const w = WEAPONS[WID[id]], had = player.owned.has(id);
  player.owned.add(id);
  if (!w.melee) player.ammo[id] = Math.min(w.max, (player.ammo[id] || 0) + ammo);
  if (!quiet) notify(had ? `+${ammo} ${w.name.toLowerCase()} ammo` : `<b>${w.name}</b> added. ${keyHint(WID[id])} to equip.`);
  hud.weapon();
}
function useWeapon() {
  const w = curWeapon();
  if (!hasAmmo(w)) { notify(`Out of ${w.name.toLowerCase()} ammo.`); cycleWeapon(-1); return; }
  if (w.melee) melee(w); else if (w.thrown) throwGrenade(w); else if (w.rocket) fireRocket(w); else fireGun(w);
}
function melee(w) {
  player.punchT = 0.3; player.cd = w.cd; sfx.whoosh();
  const fx = Math.sin(player.h), fz = Math.cos(player.h), dmg = w.dmg * (settings.hero === 'ray' ? 1.3 : 1);
  let best = null, bd = w.reach;
  for (const p of peds) {
    if (p.state === 'gone' || p.kind === 'npc') continue;
    const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz);
    if (d < bd && (dx * fx + dz * fz) / (d || 1) > 0.35 && Math.abs(p.y - player.y) < 1.2) { best = p; bd = d; }
  }
  if (best) {
    const finisher = best.hp <= dmg + 4;
    hurtPed(best, dmg, player.x, player.z, 'player', finisher ? Math.max(5, w.kb) : w.kb * 0.8);
    if (w.id === 'bat') sfx.thud(best.x, best.z); else if (w.id === 'knife') { sfx.whoosh(); sfx.punch(best.x, best.z); } else sfx.punch(best.x, best.z);
    FX.puff(best.x, best.y + 1.4, best.z);
    return;
  }
  const K = caseNear(player.x + fx * 0.9, player.z + fz * 0.9, 0.5);
  if (K && player.y < 1) { smashCase(K, 'player'); return; }
  const v = nearestVehicle(w.id === 'bat' ? 1.3 : 0.9);
  if (v) { vehicleDamage(v, w.id === 'bat' ? 30 : 6); sfx.thud(v.x, v.z); if (w.id === 'bat' && v.driver === 'ai') crime('assault', v.x, v.z); }
}
function fireGun(w) {
  player.ammo[w.id]--; player.cd = w.cd; player.aimT = 0.45;
  camera.getWorldDirection(_dir);
  const o = camera.position, [gx, gy, gz] = muzzleOf(player, w.id, clamp(cam.pitch * 0.9, -0.6, 0.9));
  const n = w.pellets || 1, assist = (TOUCH_UI || PAD.on) ? 0.12 : 0.04, sp = (w.scope && !player.aimHeld) ? w.hip : w.spread * (player.aimHeld ? 0.6 : 1) * (w.heavy && Math.hypot(player.vx, player.vz) > 1 ? 1.6 : 1);
  let hitAny = false;
  for (let k = 0; k < n; k++) {
    let dx = _dir.x + rand(-sp, sp), dy = _dir.y + rand(-sp, sp), dz = _dir.z + rand(-sp, sp);
    const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    const hit = raycastAll(o.x, o.y, o.z, dx, dy, dz, w.range, cam.curDist * 0.95, n > 1 ? assist * 0.5 : assist);
    if (k < 3) tracer(gx, gy, gz, hit.x, hit.y, hit.z);
    if (k === 0) noteShot(hit.x, hit.y, hit.z);
    if (hit.kind === 'ped') { hurtPed(hit.obj, w.dmg, player.x, player.z, 'player', n > 1 ? 1.4 : 3); FX.puff(hit.x, hit.y, hit.z); hitAny = true; }
    else if (hit.kind === 'veh') {
      const v = hit.obj; vehicleDamage(v, w.dmg * 1.1, 'bullet'); if (k < 3) FX.sparks(hit.x, hit.y, hit.z, 3);
      if (v.cop || v.mil) { v.lastHitByPlayer = performance.now(); crime('copassault', v.x, v.z); }
      else if (v.driver === 'ai' && Math.random() < 0.25) bailOut(v, true);
    } else if (hit.kind === 'heli') { heliDamage(hit.obj, w.dmg, 'player'); hitAny = true; }
    else if (hit.kind === 'ghost') { pvpHit(hit.obj, w.dmg); hitAny = true; FX.puff(hit.x, hit.y, hit.z); }
    else if (hit.kind === 'wall') { const K = hit.y < 1.8 ? caseNear(hit.x, hit.z, 0.25) : null; if (K) smashCase(K, 'player'); else if (k < 3) FX.dust(hit.x, hit.y, hit.z); }
  }
  if (hitAny) hud.hitmark();
  FX.flash(gx, gy, gz); sfx.shot(player.x, player.z, w.snd, w.id);
  cam.pitch = clamp(cam.pitch - w.kick, -0.65, 1.25); cam.shake = Math.min(0.25, cam.shake + w.kick * 1.5);
  crime('shots', player.x, player.z);
  scare(player.x, player.z, 45);
  hud.weapon();
  if (!hasAmmo(w)) { notify(`Out of ${w.name.toLowerCase()} ammo.`); cycleWeapon(-1); }
}
// grenades & explosions
const grenades = [], _qg = [];
function throwGrenade(w) {
  player.ammo.grenade--; player.cd = w.cd; player.punchT = 0.3; player.h = cam.yaw;
  camera.getWorldDirection(_dir);
  const fx = Math.sin(player.h), fz = Math.cos(player.h), m = new THREE.Mesh(gearGeo('grenade'), GEARMAT);
  m.scale.setScalar(1.5); m.castShadow = true; scene.add(m);
  grenades.push({ x: player.x + fx * 0.6, y: player.y + 1.7, z: player.z + fz * 0.6, vx: _dir.x * 19 + player.vx * 0.5, vy: Math.max(_dir.y, -0.15) * 19 + 6.5, vz: _dir.z * 19 + player.vz * 0.5, t: 2.2, m });
  sfx.whoosh(); hud.weapon();
  if (!hasAmmo(w)) cycleWeapon(-1);
}
function updateGrenades(dt) {
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.vy -= 18 * dt;
    const nx = g.x + g.vx * dt, nz = g.z + g.vz * dt;
    let wall = false;
    queryRect(nx - 0.1, nz - 0.1, nx + 0.1, nz + 0.1, _qg);
    for (const c of _qg) if (c.h > g.y && nx > c.x0 && nx < c.x1 && nz > c.z0 && nz < c.z1) { if (g.x > c.x0 && g.x < c.x1) g.vz *= -0.45; else g.vx *= -0.45; wall = true; break; }
    if (!wall) for (const v of vehicles) {
      if (Math.abs(v.x - nx) > 4 || Math.abs(v.z - nz) > 4 || g.y > v.y + v.t.H) continue;
      const s = Math.sin(v.h), c = Math.cos(v.h), ox = nx - v.x, oz = nz - v.z, al = ox * s + oz * c, lat = ox * c - oz * s;
      const pa = v.t.L / 2 + 0.1 - Math.abs(al), pl = v.t.W / 2 + 0.1 - Math.abs(lat);
      if (pa <= 0 || pl <= 0) continue;
      // bounce off the face it went through: reflect the velocity along that face's normal
      const nxv = pa < pl ? s * Math.sign(al) : c * Math.sign(lat), nzv = pa < pl ? c * Math.sign(al) : -s * Math.sign(lat);
      const vn = g.vx * nxv + g.vz * nzv;
      if (vn < 0) { g.vx -= 1.4 * vn * nxv; g.vz -= 1.4 * vn * nzv; }
      g.vx *= 0.6; g.vz *= 0.6; wall = true; break;
    }
    if (!wall) { g.x = nx; g.z = nz; }
    g.y += g.vy * dt;
    const h = heightAt(g.x, g.z);
    if (g.y < h + 0.1) { g.y = h + 0.1; if (g.vy < -2.5) { g.vy *= -0.38; g.vx *= 0.7; g.vz *= 0.7; sfx.tick(g.x, g.z); } else { g.vy = 0; const k = Math.exp(-3 * dt); g.vx *= k; g.vz *= k; } }
    g.m.position.set(g.x, g.y, g.z); g.m.rotation.x += dt * 9;
    g.t -= dt;
    if (g.t <= 0) { scene.remove(g.m); grenades.splice(i, 1); blast(g.x, g.y, g.z, 8.5, 1, 'player'); }
  }
}
function blast(x, y, z, R, power, by, skipV, skipPlayer) {
  FX.explosion(x, y + 0.5, z); sfx.boom(x, z); breakLampsNear(x, z, R * 0.75); breakTreesNear(x, z, R * 0.6);
  for (const K of JEWEL.cases) if (!K.broken && Math.hypot(K.x - x, K.z - z) < R * 0.6) smashCase(K, by);
  cam.shake = Math.min(1, cam.shake + Math.max(0, 1 - Math.hypot(camera.position.x - x, camera.position.z - z) / 70));
  for (const o of vehicles) {
    if (o === skipV || o.wreck) continue;
    const d = Math.hypot(o.x - x, o.z - z); if (d >= R) continue;
    const f = 1 - d / R;
    if (by === 'player' && (o.cop || o.mil)) o.lastHitByPlayer = performance.now();
    vehicleDamage(o, 650 * f * power);
    o.vx += (o.x - x) / (d || 1) * 9 * f; o.vz += (o.z - z) / (d || 1) * 9 * f; o.vy = 4 * f + 1; o.y += 0.05;
  }
  for (const p of peds) {
    if (p.state === 'gone' || p.kind === 'npc') continue;
    const d = Math.hypot(p.x - x, p.z - z); if (d >= R) continue;
    const f = 1 - d / R;
    knockDown(p, (p.x - x) / (d || 1) * 11 * f, 6 * f + 2, (p.z - z) / (d || 1) * 11 * f, 150 * f * power, by);
  }
  if (!player.dead && !skipPlayer && !player.vehicle) {
    const d = Math.hypot(player.x - x, player.z - z);
    if (d < R) { const f = 1 - d / R; damagePlayer(80 * f * power, 'boom'); knockPlayer((player.x - x) / (d || 1) * 9 * f, 4 * f + 1, (player.z - z) / (d || 1) * 9 * f); }
  }
  if (by === 'player') { crime('shots', x, z); scare(x, z, 60); pvpBlast(x, z, R, power); }
}

// weapon crates on the map
const WEAPON_SPOTS = [['bat', 1.5 * P - 7, 1.5 * P - 7], ['smg', 40, 695], ['shotgun', PIER1 - 26, PIERZ + 1.5], ['rifle', 2.5 * P + 8, 4 * P + HR + SWK + 8], ['grenade', CITY + 54, 240], ['bat', 8.5 * P, 0.5 * P + 34], ['smg', 6.5 * P, 8 * P + HR + 2]];
const CRATE_AMMO = { bat: 0, pistol: 24, smg: 90, shotgun: 16, rifle: 60, grenade: 4 };
function placeWeaponCrates() {
  for (const [id, x, z] of WEAPON_SPOTS) {
    const holder = new THREE.Group(); holder.add(gearShow(id, 1.3));
    const ring = new THREE.Mesh(RING, PKMAT.ring); ring.rotation.x = Math.PI / 2; ring.position.y = -0.7; ring.scale.setScalar(1.2); holder.add(ring);
    const y = heightAt(x, z) + 1;
    holder.position.set(x, y, z); scene.add(holder);
    pickups.push({ kind: 'weapon', wid: id, x, y, z, value: CRATE_AMMO[id], mesh: holder, t: Math.random() * 3, respawn: 90, off: 0, life: 0 });
  }
}
