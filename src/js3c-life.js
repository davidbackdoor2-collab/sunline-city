// ---------- street life: habits, fighting back, road rage, jetskis and random events ----------
CRIMES.mug = [20, 1, 'Mugging', 0.55];
const LIFE = { evT: 22, ev: [], speech: [], skiT: 0, hinted: {} };
const LIFE_ST = { chat: 1, hands: 1, cower: 1, shoot: 1, snatch: 1, rage: 1, mugger: 1, busk: 1, victim: 1, watch: 1, call: 1 };
const POSE_OK = { walk: 1, chat: 1, hands: 1, cower: 1, busk: 1, victim: 1, watch: 1, call: 1 };
const NPC_GUN = { pistol: [0.85, 1.5, 5, 9, 0.6], smg: [0.11, 0.26, 3, 5, 0.7], rifle: [0.2, 0.45, 5, 8, 0.8] };
const BRAVE = { gang: 0.85, worker: 0.45, casual: 0.3, jogger: 0.25, business: 0.12, tourist: 0.1, beach: 0.2, elder: 0.03 };
const Z0 = [0, 0];
const LINES = {
  fight: ['You want some?!', 'Big mistake, pal.', "Oh, it's ON.", 'Come here!', 'Wrong person, buddy!'],
  help: ['Help!', 'Somebody help!', 'Leave me alone!', 'Police! Police!', 'Are you crazy?!'],
  threat: ['Wrong block, fool!', "You're done!", 'Get them!', 'Light them up!', 'Nobody disrespects the crew!'],
  rage: ['Hey! You hit my car!', 'Get out here, idiot!', 'Learn to drive!', 'That was brand new!', 'You got insurance?!'],
  hands: ["Don't shoot!", 'Whoa, whoa! Easy!', 'Okay, okay!', 'Please, no!', "I don't want trouble!"],
  call: ['Police? Someone just—', 'Yes, I want to report a crime!', "Hello, 911? There's a maniac here!", "I'm calling the cops!"],
  chat: ['No way!', 'Did you see the game?', 'Ha! Classic.', 'So then she says…', 'Totally.', 'Rosa makes the best pie.', 'Is it gonna rain?']
};

// ---------- poses and props ----------
function propFor(p) {
  if (p.pose === 'phone' || p.state === 'call') return 'phone';
  if (p.pose === 'umbrella') return 'umb' + (p.umbC || 0);
  if (p.gun) return p.gun;
  return p.carry || null;
}
function setPose(p, pose) {
  if (p.pose === pose) return;
  p.pose = pose; setCharWeapon(p.m, propFor(p));
}
function initCiv(p, look) {
  p.arch = look.arch || 'casual'; p.gang = look.gang || null;
  p.umb = Math.random() < (p.arch === 'business' ? 0.8 : (p.arch === 'gang' || p.arch === 'jogger') ? 0.05 : 0.5); p.umbC = randi(0, 3);
  p.carry = look.carry || null;
  if (p.arch === 'gang' && Math.random() < (world.night > 0.5 ? 0.7 : 0.45)) p.gun = Math.random() < 0.2 ? 'smg' : 'pistol';
  else if ((p.arch === 'casual' || p.arch === 'worker') && Math.random() < 0.03) p.gun = 'pistol';
  if (p.gun) p.hp = 90;
  if (p.arch === 'elder') p.hp = 70;
  p.lifeT = rand(3, 14); p.pose = null;
  p.walkSp = p.arch === 'jogger' ? rand(3.1, 3.7) : p.arch === 'elder' ? rand(0.85, 1.15) : rand(1.2, 1.75);
  setCharWeapon(p.m, propFor(p));
}
function flee(p, x, z) { p.state = 'flee'; p.fleeT = rand(6, 10); p.fromX = x; p.fromZ = z; p.mate = null; setPose(p, null); }
function endLife(p) { p.mate = null; p.foe = null; p.mugged = false; setPose(p, null); resumeWalk(p); }

// a stroll: phones, umbrellas, a chat with someone passing
function lifeTick(p, dt) {
  const wet = WEATHER.rain > 0.25;
  p.rush = wet && !p.umb ? 2.1 : 1;
  if (wet && p.umb) { if (p.pose !== 'umbrella' && p.pose !== 'phone') setPose(p, 'umbrella'); }
  else if (p.pose === 'umbrella') setPose(p, null);
  if (p.pose === 'talk') setPose(p, null);
  p.lifeT -= dt;
  if (p.lifeT > 0) return;
  p.lifeT = rand(7, 18);
  if (p.pose === 'phone') { setPose(p, wet && p.umb ? 'umbrella' : null); return; }
  const r = Math.random();
  if (r < 0.22 && p.pose !== 'umbrella' && p.arch !== 'jogger') { setPose(p, 'phone'); p.lifeT = rand(5, 14); if (Math.random() < 0.45) p.idle = p.lifeT * 0.8; }
  else if (r < 0.45 && !wet && p.arch !== 'jogger') {
    for (const q of peds) if (q !== p && q.kind === 'civ' && q.state === 'walk' && q.arch !== 'jogger' && d2(q.x, q.z, p.x, p.z) < 12) { startChat(p, q); break; }
  }
}
function startChat(p, q) {
  const T = rand(7, 15);
  for (const [a, b] of [[p, q], [q, p]]) { a.state = 'chat'; a.mate = b; a.chatT = T; a.sayCD = rand(0.5, 3); setPose(a, 'talk'); }
}

// state machine for everything beyond walking, fleeing and fist fights
function civExtra(p, dt) {
  switch (p.state) {
    case 'chat': {
      const q = p.mate; p.chatT -= dt;
      if (!q || q.state !== 'chat' || p.chatT <= 0 || WEATHER.rain > 0.4) { endLife(p); return Z0; }
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1;
      p.h = turnTo(p.h, Math.atan2(dx, dz), dt * 5);
      setPose(p, 'talk');
      p.sayCD -= dt; if (p.sayCD <= 0) { p.sayCD = rand(4, 9); if (Math.random() < 0.35) pedSay(p, pick(LINES.chat), 2.2); }
      return d > 1.4 ? [dx / d * 1.3, dz / d * 1.3] : Z0;
    }
    case 'hands': {
      p.handT -= dt; setPose(p, 'hands');
      const f = p.mugged && p.handBy && p.handBy.state !== 'gone' ? p.handBy : player;
      p.h = turnTo(p.h, Math.atan2(f.x - p.x, f.z - p.z), dt * 6);
      if (p.handT <= 0) flee(p, player.x, player.z);
      return Z0;
    }
    case 'cower': { p.handT -= dt; setPose(p, 'cower'); if (p.handT <= 0) flee(p, p.fromX, p.fromZ); return Z0; }
    case 'call': {
      p.handT -= dt; setPose(p, 'phone');
      p.h = turnTo(p.h, Math.atan2(p.fromX - p.x, p.fromZ - p.z), dt * 5);
      if (p.handT <= 0) flee(p, p.fromX, p.fromZ);
      return Z0;
    }
    case 'victim': {
      p.handT -= dt; const th = p.watchP;
      setPose(p, p.handT > 2 ? 'point' : null);
      if (th && th.state !== 'gone') p.h = turnTo(p.h, Math.atan2(th.x - p.x, th.z - p.z), dt * 6);
      if (p.handT <= 0) endLife(p);
      return Z0;
    }
    case 'watch': {
      const b = p.watchP;
      if (!b || b.state !== 'busk') { endLife(p); return Z0; }
      p.h = turnTo(p.h, Math.atan2(b.x - p.x, b.z - p.z), dt * 4);
      setPose(p, Math.sin(GAME.time * 0.9 + p.phase * 4) > 0.55 ? 'cheer' : null);
      return Z0;
    }
    case 'busk': setPose(p, 'dance'); return Z0;
    case 'shoot': return civCombat(p, dt);
    case 'rage': return rageAI(p, dt);
    case 'mugger': return muggerAI(p, dt);
    case 'snatch': {
      let dx, dz;
      const pd = Math.hypot(p.x - player.x, p.z - player.z);
      if (pd < 30) { dx = p.x - player.x; dz = p.z - player.z; } else { dx = p.x - p.fromX; dz = p.z - p.fromZ; }
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const w = Math.sin(GAME.time * 1.4 + p.phase) * 0.55, rx = dx * Math.cos(w) - dz * Math.sin(w), rz = dx * Math.sin(w) + dz * Math.cos(w);
      p.h = turnTo(p.h, Math.atan2(rx, rz), dt * 9);
      if (p.gun && pd < 14 && !player.dead && Math.random() < dt * 0.8) { combat(p, null); return Z0; }
      return [rx * 6.8, rz * 6.8];
    }
  }
  return Z0;
}

// ---------- fighting back ----------
function combat(p, foe) {
  p.state = 'shoot'; p.foe = foe || null; p.fleeT = foe ? 45 : 24; p.cd = Math.max(p.cd, rand(0.35, 0.9)); p.mate = null;
  p.pose = null; setCharWeapon(p.m, p.gun || null);
  if (!foe && Math.random() < 0.5) pedSay(p, pick(LINES.threat), 2.2);
}
function findFoe(p) {
  let best = null, bd = 55 * 55;
  for (const q of peds) {
    if (q === p || !q.gang || q.gang === p.gang || q.ko || q.state === 'down' || q.state === 'gone') continue;
    const dd = d2(q.x, q.z, p.x, p.z); if (dd < bd) { bd = dd; best = q; }
  }
  return best;
}
function civCombat(p, dt) {
  let foe = p.foe, tx, ty, tz;
  if (foe && (foe.state === 'gone' || foe.ko || foe.state === 'down')) {
    foe = p.foe = findFoe(p);
    if (!foe) { endLife(p); return Z0; }
  }
  if (foe) { tx = foe.x; ty = foe.y; tz = foe.z; }
  else {
    if (player.dead || GAME.state !== 'play') { endLife(p); return Z0; }
    const t = player.vehicle || player; tx = t.x; tz = t.z; ty = player.vehicle ? t.y : player.y;
  }
  p.fleeT -= dt;
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1;
  if (p.fleeT <= 0 || d > 80) { endLife(p); return Z0; }
  p.h = turnTo(p.h, Math.atan2(dx, dz), dt * 10);
  if (!p.gun) {
    if (d > 1.2) return [dx / d * 5.4, dz / d * 5.4];
    if (p.cd <= 0) {
      p.punchT = 0.3; p.cd = 0.9; sfx.punch(p.x, p.z);
      if (foe) hurtPed(foe, rand(10, 18), p.x, p.z, 'npc', 2); else if (!player.vehicle) damagePlayer(7, 'punch');
    }
    return Z0;
  }
  p.aimT = 0.3;
  p.losT = (p.losT || 0) - dt;
  if (p.losT <= 0) { p.losT = 0.4; p.los = losClear(p.x, p.y + 1.5, p.z, tx, ty + 1.2, tz); }
  const g = NPC_GUN[p.gun] || NPC_GUN.pistol;
  if (p.cd <= 0 && p.los && d < 50) { p.cd = rand(g[0], g[1]); npcFire(p, foe, tx, ty, tz, d, g); }
  const nx = dx / d, nz = dz / d, s = Math.sin(GAME.time * 0.7 + p.phase * 3) > 0 ? 1 : -1;
  if (!p.los || d > 24) return [nx * 4.8, nz * 4.8];
  if (d < 7) return [-nx * 3.2, -nz * 3.2];
  return [-nz * s * 2, nx * s * 2];
}
function npcFire(p, foe, tx, ty, tz, d, g) {
  const gx = p.x + Math.sin(p.h) * 0.5, gz = p.z + Math.cos(p.h) * 0.5, gy = p.y + 1.35;
  const moving = !foe && Math.hypot(player.vx || 0, player.vz || 0) > 5;
  const hit = Math.random() < clamp(0.42 - d / 90, 0.08, 0.42) * (moving ? 0.6 : 1) * (!foe && player.swim ? 0.5 : 1);
  const ex = tx + (hit ? 0 : rand(-2, 2)), ez = tz + (hit ? 0 : rand(-2, 2)), ey = ty + (hit ? 1.1 : rand(0.3, 2.4));
  tracer(gx, gy, gz, ex, ey, ez); FX.flash(gx, gy, gz); sfx.shot(p.x, p.z, g[4], p.gun);
  if (GAME.time - (LIFE.scareT || 0) > 1.2) { LIFE.scareT = GAME.time; scare(p.x, p.z, 32, 'npc'); }
  if (!hit) return;
  const dmg = rand(g[2], g[3]);
  if (foe) hurtPed(foe, dmg * 2.6, p.x, p.z, 'npc', 1.2);
  else if (player.vehicle && !player.vehicle.t.bike && !player.vehicle.t.ski) { vehicleDamage(player.vehicle, dmg * 3, 'bullet'); if (Math.random() < 0.25 && !player.vehicle.t.tank) damagePlayer(dmg * 0.6, 'shot'); FX.sparks(ex, ey, ez, 4); }
  else damagePlayer(dmg, 'shot');
}
// when the player hurts someone: some fight, armed ones shoot, crews back each other up
function civReact(p, fx, fz) {
  if (p.state === 'shoot' && !p.foe) return;
  if (p.state === 'fight') { p.fleeT = Math.max(p.fleeT, 6); return; }
  if (p.gun) { combat(p, null); callGang(p); return; }
  if (p.state === 'snatch' || p.state === 'mugger') { p.state = 'fight'; p.fleeT = 8; return; }
  if (Math.random() < (BRAVE[p.arch] != null ? BRAVE[p.arch] : 0.3)) { p.state = 'fight'; p.fleeT = 10; setPose(p, null); if (Math.random() < 0.6) pedSay(p, pick(LINES.fight)); }
  else { flee(p, fx, fz); if (Math.random() < 0.45) pedSay(p, pick(LINES.help)); }
  callGang(p);
  // a good samaritan or two
  for (const q of peds) {
    if (q === p || q.kind !== 'civ' || q.state !== 'walk' || d2(q.x, q.z, p.x, p.z) > 14 * 14) continue;
    if ((q.arch === 'worker' || q.arch === 'casual') && Math.random() < 0.18) { q.state = 'fight'; q.fleeT = 9; setPose(q, null); pedSay(q, pick(['Hey! Leave them alone!', 'Back off!', "Pick on someone your own size!"])); }
  }
}
function civGetUp(p) {
  if (p.gun) {
    if (p.foe) { const f = findFoe(p); if (f) { combat(p, f); return; } }
    else if (p.downBy === 'player' && d2(p.x, p.z, player.x, player.z) < 45 * 45) { combat(p, null); return; }
  }
  p.foe = null; p.state = 'flee'; p.fleeT = 5; p.fromX = player.x; p.fromZ = player.z; setPose(p, null);
}
function callGang(p) {
  if (!p.gang) return;
  for (const q of peds) if (q !== p && q.gang === p.gang && q.state !== 'down' && q.state !== 'shoot' && q.state !== 'gone' && d2(q.x, q.z, p.x, p.z) < 32 * 32) {
    if (q.gun) combat(q, null); else { q.state = 'fight'; q.fleeT = 12; setPose(q, null); }
  }
}
function scareOne(p, x, z, src) {
  if (p.state === 'post') { if (p.gun) combat(p, null); return; }
  if (p.state === 'shoot' || p.state === 'rage' || p.state === 'mugger' || p.state === 'snatch' || p.state === 'hands' || p.state === 'busk' && src === 'npc') return;
  if (p.gun && src !== 'npc' && d2(p.x, p.z, player.x, player.z) < 35 * 35 && Math.random() < 0.6) { combat(p, null); callGang(p); return; }
  if (p.state !== 'flee' && p.state !== 'cower' && Math.random() < 0.22) { p.state = 'cower'; p.handT = rand(2.5, 5); p.fromX = x; p.fromZ = z; p.mate = null; if (Math.random() < 0.3) sfx.scream(p.x, p.z); return; }
  if (p.state === 'cower') return;
  flee(p, x, z); if (Math.random() < 0.25) sfx.scream(p.x, p.z);
}
// fair game: thieves, muggers, getaway drivers and anyone already shooting at you
function fairGame(p) {
  return p.kind === 'civ' && (p.event || (p.state === 'shoot' && !p.foe) || p.state === 'rage' || p.state === 'mugger' || p.state === 'snatch');
}
function selfDefense() {
  const t = player.vehicle || player;
  for (const p of peds) if (p.kind === 'civ' && ((p.state === 'shoot' && !p.foe) || p.state === 'rage') && d2(p.x, p.z, t.x, t.z) < 55 * 55) return true;
  for (const e of LIFE.ev) if (e.fair && e.x != null && d2(e.x, e.z, t.x, t.z) < 90 * 90) return true;
  return false;
}
// a witness stops to phone the police. Stop them before the call goes through and nobody reports it.
function witnessCall(x, z) {
  let best = null, bd = 45 * 45;
  for (const p of peds) {
    if (p.kind !== 'civ' || p.gun || !(p.state === 'walk' || p.state === 'flee' || p.state === 'cower' || p.state === 'chat')) continue;
    const dd = d2(p.x, p.z, x, z); if (dd > 25 && dd < bd) { bd = dd; best = p; }
  }
  if (!best) return null;
  best.state = 'call'; best.handT = rand(6, 9); best.fromX = x; best.fromZ = z; best.mate = null;
  setPose(best, 'phone'); pedSay(best, pick(LINES.call), 3);
  if (!LIFE.hinted.call) { LIFE.hinted.call = true; notify('A <b>witness</b> is calling the police. Stop them before the call goes through and nobody reports it.', 5); }
  return best;
}

// ---------- the player's gun makes people nervous ----------
function aimReactions(dt) {
  if (player.vehicle || player.dead || !(player.aimT > 0) || !curWeapon().gun) return;
  const fx = Math.sin(player.h), fz = Math.cos(player.h);
  for (const p of peds) {
    if (p.kind !== 'civ' || p.state === 'down' || p.state === 'gone') continue;
    const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz);
    if (d > 24 || d < 0.4 || (dx * fx + dz * fz) / d < (d < 6 ? 0.88 : 0.965)) continue;
    if (p.state === 'hands') {
      if (p.mugged) continue;
      p.handT = Math.max(p.handT, 1.2); p.aimed = (p.aimed || 0) + dt;
      if (p.aimed > 2.2 && !p.robbed && d < 9) {
        p.robbed = true; spawnPickup('cash', p.x - fx * 0.7, p.z - fz * 0.7, randi(20, 90));
        pedSay(p, pick(['Take it! Just take it!', 'Here! Take my wallet!', "Please, that's all I have!"]), 2.6); crime('mug', p.x, p.z);
      }
      continue;
    }
    if (p.reactT && GAME.time - p.reactT < 8) continue;
    if (p.state === 'shoot' || p.state === 'fight' || p.state === 'snatch' || p.state === 'mugger' || p.state === 'rage' || p.state === 'call') continue;
    p.reactT = GAME.time;
    if (p.gun) { combat(p, null); callGang(p); continue; }
    if (p.arch === 'gang' && Math.random() < 0.4) { p.state = 'fight'; p.fleeT = 8; setPose(p, null); pedSay(p, pick(LINES.fight)); continue; }
    if (Math.random() < 0.72) { p.state = 'hands'; p.handT = rand(3, 5); p.aimed = 0; p.mate = null; setPose(p, 'hands'); pedSay(p, pick(LINES.hands), 2.2); }
    else { flee(p, player.x, player.z); sfx.scream(p.x, p.z); }
  }
}

// ---------- road rage ----------
function roadRage(dt) {
  for (const v of vehicles) {
    const a = v.ai; if (!a || !(a.angry > 0)) continue;
    a.angry -= dt;
    if (v.driver !== 'ai' || v.t.bike || v.t.ski || v.raged || v.getaway) continue;
    const t = player.vehicle || player, d = Math.hypot(v.x - t.x, v.z - t.z);
    if (d > 24 || Math.abs(v.vf) > 4) continue;
    v.raged = true;
    if (Math.random() < 0.6) {
      const p = bailOut(v);
      p.state = 'rage'; p.fleeT = 14; p.cd = 0.8; setPose(p, null);
      if (Math.random() < (world.night > 0.5 ? 0.3 : 0.12)) p.gun = 'pistol';
      pedSay(p, pick(LINES.rage), 2.8); sfx.door(v.x, v.z);
    } else { sfx.horn(v.x, v.z); a.honk = 3; a.cruise = Math.min(18, a.cruise + 4); }
  }
}
function rageAI(p, dt) {
  p.fleeT -= dt;
  const t = player.vehicle || player, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1;
  if (player.dead || p.fleeT <= 0 || d > 32) { endLife(p); return Z0; }
  p.h = turnTo(p.h, Math.atan2(dx, dz), dt * 8);
  if (!player.vehicle) {
    if (p.gun && d > 6) { combat(p, null); return Z0; }
    p.state = 'fight'; p.fleeT = 10; return Z0;
  }
  const v = player.vehicle, hx = Math.sin(v.h), hz = Math.cos(v.h), ox = p.x - v.x, oz = p.z - v.z;
  const gap = Math.hypot(Math.max(0, Math.abs(ox * hx + oz * hz) - v.t.L / 2), Math.max(0, Math.abs(ox * -hz + oz * hx) - v.t.W / 2));
  if (gap > 0.95) return [dx / d * 4.6, dz / d * 4.6];
  if (p.cd <= 0) {
    p.punchT = 0.3; p.cd = rand(0.8, 1.2); sfx.punch(p.x, p.z);
    vehicleDamage(player.vehicle, 14, 'punch'); cam.shake = Math.min(1, cam.shake + 0.08);
    if (Math.random() < 0.3) pedSay(p, pick(['Get out of the car!', 'Come out here!', 'Coward!']), 2);
  }
  return Z0;
}

// ---------- mugger ----------
function muggerAI(p, dt) {
  const v = p.victim;
  if (!v || v.state === 'gone' || v.state === 'down') { p.state = 'snatch'; p.fromX = p.x; p.fromZ = p.z; return Z0; }
  p.h = turnTo(p.h, Math.atan2(v.x - p.x, v.z - p.z), dt * 6); p.aimT = 0.3;
  p.mugT -= dt;
  if (!player.dead && Math.hypot(player.x - p.x, player.z - p.z) < 11) {
    v.mugged = false; flee(v, p.x, p.z);
    if (p.gun) combat(p, null); else { p.state = 'fight'; p.fleeT = 10; }
    pedSay(p, 'Back off! This is none of your business!', 2.4);
    return Z0;
  }
  if (p.mugT <= 0) {
    v.mugged = false; flee(v, p.x, p.z);
    p.state = 'snatch'; p.fromX = v.x; p.fromZ = v.z; p.carry = 'sbag'; if (!p.gun) setCharWeapon(p.m, 'sbag');
    pedSay(p, 'Pleasure doing business.', 2.4);
  }
  return Z0;
}

// ---------- speech bubbles ----------
const _sayV = new THREE.Vector3();
function pedSay(p, text, dur) {
  if (!p || p.state === 'gone' || !$('tags')) return;
  if (d2(p.x, p.z, camera.position.x, camera.position.z) > 75 * 75) return;
  if (p.sayEl) { p.sayEl.textContent = text; p.sayT = dur || 2.6; return; }
  if (LIFE.speech.length >= 5) { const o = LIFE.speech.shift(); o.sayEl.remove(); o.sayEl = null; }
  const el = document.createElement('div'); el.className = 'say'; el.textContent = text; el.hidden = true; $('tags').appendChild(el);
  p.sayEl = el; p.sayT = dur || 2.6; LIFE.speech.push(p);
}
function updateSpeech(dt) {
  for (let i = LIFE.speech.length - 1; i >= 0; i--) {
    const p = LIFE.speech[i]; p.sayT -= dt;
    if (p.sayT <= 0 || p.state === 'gone' || GAME.state !== 'play') { p.sayEl.remove(); p.sayEl = null; LIFE.speech.splice(i, 1); continue; }
    _sayV.set(p.x, p.y + (p.state === 'down' ? 0.9 : p.state === 'cower' ? 1.7 : 2.35), p.z).project(camera);
    const dd = d2(p.x, p.z, camera.position.x, camera.position.z);
    const vis = _sayV.z < 1 && Math.abs(_sayV.x) < 1.05 && Math.abs(_sayV.y) < 1.05 && dd < 80 * 80;
    p.sayEl.hidden = !vis;
    if (vis) { p.sayEl.style.left = ((_sayV.x * 0.5 + 0.5) * innerWidth) + 'px'; p.sayEl.style.top = ((-_sayV.y * 0.5 + 0.5) * innerHeight) + 'px'; p.sayEl.style.opacity = String(clamp(Math.min(1, p.sayT * 3) * (1.4 - Math.sqrt(dd) / 80), 0.25, 1)); }
  }
}

// ---------- jetskis out on the water ----------
function waterLine(x0, z0, x1, z1) { for (let i = 1; i <= 8; i++) { const u = i / 8; if (heightAt(lerp(x0, x1, u), lerp(z0, z1, u)) > -1.45) return false; } return true; }
function newSkiGoal(v) {
  const a = v.ai;
  for (let k = 0; k < 12; k++) {
    const ang = Math.random() * TAU, r = rand(50, 150), x = v.x + Math.sin(ang) * r, z = v.z + Math.cos(ang) * r;
    if (heightAt(x, z) < -1.65 && waterLine(v.x, v.z, x, z)) { a.wx = x; a.wz = z; a.t = 30; return; }
  }
  a.wx = v.x - Math.sin(v.h) * 60; a.wz = v.z - Math.cos(v.h) * 60; a.t = 8;
}
function skiAI(v, dt) {
  const a = v.ai;
  if (v.wreck || v.fire > 0) { v.thr = 0; v.steerIn = 0; return; }
  a.t -= dt;
  let dx = a.wx - v.x, dz = a.wz - v.z;
  if (Math.hypot(dx, dz) < 14 || a.t < 0) { newSkiGoal(v); dx = a.wx - v.x; dz = a.wz - v.z; }
  const fx = Math.sin(v.h), fz = Math.cos(v.h), sp = Math.max(7, Math.abs(v.vf || 0));
  const land = heightAt(v.x + fx * sp * 1.2, v.z + fz * sp * 1.2) > -1.4;
  let err = angDiff(v.h, Math.atan2(dx, dz)) + Math.sin(GAME.time * 0.9 + a.cruise * 9) * 0.25;
  if (land) { a.side = a.side || (Math.random() < 0.5 ? 2 : -2); err = a.side; if (a.t > 3) a.t = 3; } else a.side = 0;
  // swerve around the player
  const t = player.vehicle || player, ox = t.x - v.x, oz = t.z - v.z, od = Math.hypot(ox, oz);
  if (od < 14 && (ox * fx + oz * fz) / (od || 1) > 0.6) err += (ox * fz - oz * fx > 0 ? 1 : -1) * 1.2;
  v.steerIn = clamp(-err * 1.6, -1, 1);
  v.thr = land ? 0.25 : a.cruise; v.brk = 0;
}
function updateSkis(dt) {
  LIFE.skiT -= dt; if (LIFE.skiT > 0) return; LIFE.skiT = 2.5;
  const t = player.vehicle || player;
  let n = 0; for (const v of vehicles) if (v.ai && v.ai.mode === 'ski') n++;
  if (n >= (IS_TOUCH ? 2 : 4)) return;
  for (let k = 0; k < 6; k++) {
    const ang = Math.random() * TAU, r = rand(70, 190), x = t.x + Math.sin(ang) * r, z = t.z + Math.cos(ang) * r;
    if (heightAt(x, z) > -1.65 || inView(x, z, 150)) continue;
    if (heightAt(x + 10, z) > -1.5 || heightAt(x - 10, z) > -1.5 || heightAt(x, z + 10) > -1.5 || heightAt(x, z - 10) > -1.5) continue;
    if (vehicles.some(o => d2(o.x, o.z, x, z) < 100)) continue;
    const v = spawnVehicle('jetski', x, z, Math.random() * TAU);
    v.driver = 'ai'; setRider(v, randomLook(Math.random() < 0.6 ? 'beach' : 'casual'));
    v.ai = { mode: 'ski', wx: x, wz: z, t: 0, cruise: rand(0.55, 0.95), side: 0 }; newSkiGoal(v);
    return;
  }
}

// ---------- random events ----------
function farCiv(min, max) {
  const t = player.vehicle || player, list = [];
  for (const p of peds) {
    if (p.kind !== 'civ' || p.state !== 'walk' || p.persist || p.gun || p.event) continue;
    const dd = d2(p.x, p.z, t.x, t.z); if (dd > min * min && dd < max * max) list.push(p);
  }
  return list.length ? pick(list) : null;
}
function farTraffic(min, max) {
  const t = player.vehicle || player, list = [];
  for (const v of vehicles) {
    if (!v.ai || v.ai.mode !== 'traffic' || v.driver !== 'ai' || v.t.bike || v.t.ski || v.persist || v.getaway || v.ai.drunk || v.ai.reckless || v.type === 'bus' || v.type === 'boxtruck') continue;
    const dd = d2(v.x, v.z, t.x, t.z); if (dd > min * min && dd < max * max) list.push(v);
  }
  return list.length ? pick(list) : null;
}
function sideSpot(min, max, wantPark) {
  const t = player.vehicle || player;
  for (let k = 0; k < 30; k++) {
    const bi = clamp(Math.floor(t.x / P) + randi(-2, 2), 0, N - 1), bj = clamp(Math.floor(t.z / P) + randi(-2, 2), 0, NZ - 1);
    if (!pedBlockSet.has(bi + ',' + bj)) continue;
    if (wantPark && districtOf(bi, bj) !== 'park' && k < 20) continue;
    const c = randi(0, 3), [ax, az] = ringCorner(bi, bj, c), [bx, bz] = ringCorner(bi, bj, (c + 1) % 4);
    const x = lerp(ax, bx, 0.5), z = lerp(az, bz, 0.5), dd = Math.hypot(x - t.x, z - t.z);
    if (dd < min || dd > max) continue;
    return { x, z, a: [lerp(ax, bx, 0.15), lerp(az, bz, 0.15)], b: [lerp(ax, bx, 0.85), lerp(az, bz, 0.85)], h: Math.atan2(bx - ax, bz - az) };
  }
  return null;
}
function nearPlayer(o, r) { const t = player.vehicle || player; return d2(o.x, o.z, t.x, t.z) < r * r; }
function cloneTraffic(src, type, back) {
  const fx = Math.sin(src.h), fz = Math.cos(src.h), x = src.x - fx * back, z = src.z - fz * back;
  if (inBlock(x, z) || vehicles.some(o => d2(o.x, o.z, x, z) < 25)) return null;
  const v = spawnVehicle(type, x, z, src.h); v.driver = type === 'police' ? 'cop' : 'ai';
  v.ai = Object.assign({}, src.ai, { stuck: 0, rev: 0, wait: 0, honk: 0, blocked: 0, angry: 0 });
  v.vx = src.vx; v.vz = src.vz; return v;
}
function swapTraffic(old, type) {
  const v = spawnVehicle(type, old.x, old.z, old.h); v.driver = 'ai';
  v.ai = Object.assign({}, old.ai); v.vx = old.vx; v.vz = old.vz; removeVehicle(old); return v;
}
function lookFor(kind) {
  if (kind === 'guard') return { arch: 'guard', skin: pick(SKIN), hair: pick(HAIR), hairStyle: pick(['buzz', 'short', 'bald']), style: 'tee', shirt: 0x5b6670, pants: 0x2d3436, vest: 0x2b2f35, armor: true, hatStyle: 'cap', hat: 0x2b2f35, shoes: 0x161616, badge: true, boots: true };
  return randomLook(kind);
}

const EVENTS = [
  ['snatch', 3, () => {
    const v = farCiv(16, 55); if (!v) return null;
    const armed = Math.random() < 0.3;
    const th = spawnPed(v.x - Math.sin(v.h) * 1.4, v.z - Math.cos(v.h) * 1.4, 'civ', randomLook('gang'));
    th.gun = armed ? 'pistol' : null; th.carry = 'sbag'; th.event = true; th.hp = 75; setCharWeapon(th.m, armed ? 'pistol' : 'sbag');
    th.state = 'snatch'; th.fromX = v.x; th.fromZ = v.z;
    v.state = 'victim'; v.handT = 5; v.watchP = th; v.carry = null; v.mate = null; setPose(v, 'point');
    pedSay(v, 'Stop! Thief!', 3.5); sfx.scream(v.x, v.z);
    notify(armed ? '<b>Armed robber</b> on the run nearby. Take them down for a reward. Careful, they shoot.' : '<b>Stop, thief!</b> A bag snatcher is running. Knock them down for a reward.');
    return {
      fair: true, max: 50, blips: [th], get x() { return th.x; }, get z() { return th.z; },
      update() {
        if (th.state === 'gone') return false;
        if (th.state === 'down' || th.ko) {
          const pk = spawnPickup('cash', th.x, th.z, armed ? randi(300, 600) : randi(150, 350));
          pk.onTake = () => notify('<b>Bag recovered.</b> The reward is yours.');
          if (v.state !== 'gone' && !v.ko && nearPlayer(v, 60)) pedSay(v, 'You got them! Thank you!', 3);
          return false;
        }
        if (th.state === 'flee' || th.state === 'walk') th.state = 'snatch';
        if (!nearPlayer(th, 140)) { notify('The thief got away.'); return false; }
      },
      end() { th.event = false; }
    };
  }],
  ['mug', 2, () => {
    const v = farCiv(22, 60); if (!v) return null;
    const mg = spawnPed(v.x + Math.sin(v.h) * 1.7, v.z + Math.cos(v.h) * 1.7, 'civ', randomLook('gang'));
    mg.gun = Math.random() < 0.7 ? 'pistol' : null; mg.event = true; setCharWeapon(mg.m, mg.gun || 'knife');
    mg.state = 'mugger'; mg.victim = v; mg.mugT = rand(16, 22);
    v.state = 'hands'; v.handT = 30; v.mugged = true; v.handBy = mg; v.mate = null; setPose(v, 'hands');
    pedSay(mg, pick(['Wallet. Now.', 'Hands where I can see them!', 'Empty your pockets!']), 3);
    notify('<b>Mugging</b> in progress nearby. Step in?');
    return {
      fair: true, max: 45, blips: [mg], get x() { return mg.x; }, get z() { return mg.z; },
      update() {
        if (mg.state === 'gone') return false;
        if (mg.ko || mg.state === 'down') {
          if (v.state !== 'gone' && !v.ko) { pedSay(v, 'Thank you! Here, take this!', 3); spawnPickup('cash', v.x, v.z, randi(120, 300)); endLife(v); v.mugged = false; }
          return false;
        }
        if (v.mugged && v.state === 'hands') v.handT = Math.max(v.handT, 2);
        if (!nearPlayer(mg, 140)) return false;
      },
      end() { mg.event = false; if (v.mugged) { v.mugged = false; flee(v, mg.x, mg.z); } }
    };
  }],
  ['gang', 2, () => {
    const s = sideSpot(50, 100); if (!s) return null;
    const list = [];
    for (let side = 0; side < 2; side++) for (let i = 0; i < 3; i++) {
      const gg = GANGS[side], lk = randomLook('gang'); lk.gang = gg.id; lk.shirt = gg.col; if (lk.hatStyle) lk.hat = gg.col2;
      const [x, z] = side ? s.b : s.a;
      const p = spawnPed(x + rand(-1.5, 1.5), z + rand(-1.5, 1.5), 'civ', lk);
      p.gang = gg.id; p.gun = Math.random() < 0.25 ? 'smg' : 'pistol'; p.event = true; p.hp = 80; list.push(p);
    }
    for (const p of list) combat(p, findFoe(p));
    notify('<b>Gang fight</b> breaking out nearby. Keep your head down, or join in.');
    return {
      fair: true, max: 80, x: s.x, z: s.z, blips: list.slice(),
      update() {
        this.blips = list.filter(p => !p.ko && p.state !== 'gone' && p.state !== 'down');
        const a = this.blips.filter(p => p.gang === GANGS[0].id).length, b = this.blips.filter(p => p.gang === GANGS[1].id).length;
        if (!a || !b || !nearPlayer(this, 220)) return false;
      },
      end() { for (const p of list) { p.event = false; if (p.state === 'shoot' && p.foe) { p.foe = null; flee(p, s.x, s.z); } } }
    };
  }],
  ['chase', 3, () => {
    const car = farTraffic(70, 170); if (!car) return null;
    car.ai.cruise = 21; car.ai.reckless = true; car.getaway = true;
    const cops = [];
    for (let i = 0; i < (Math.random() < 0.5 ? 2 : 1); i++) {
      const c = cloneTraffic(car, 'police', 14 + i * 11); if (!c) continue;
      c.siren = true; Object.assign(c.ai, { cruise: 23, goal: car, reckless: true, next: null }); c.ai.next = chooseNext(c.ai); c.evCop = true; cops.push(c);
    }
    if (!cops.length) { car.ai.reckless = false; car.ai.cruise = 12; car.getaway = false; return null; }
    notify('<b>Police chase</b> nearby. Stop the getaway car for a <b>$500</b> bounty.');
    return {
      fair: true, max: 80, blips: [car], stopT: 0, get x() { return car.x; }, get z() { return car.z; },
      update(dt) {
        if (!vehicles.includes(car)) return false;
        const done = car.wreck || car.fire > 0 || car.driver === null;
        if (car.driver === 'ai' && nearPlayer(car, 26) && Math.abs(car.vf) < 2.5) this.stopT += dt; else this.stopT = Math.max(0, this.stopT - dt * 0.5);
        if (this.stopT > 2.5 && car.driver === 'ai') { const p = bailOut(car); p.event = true; p.state = 'snatch'; p.fromX = car.x; p.fromZ = car.z; pedSay(p, "I'm out!", 2); }
        if (done || car.driver === null) {
          if (nearPlayer(car, 90)) { addMoney(500); sfx.chime(2); notify('<b>Bounty +$500.</b> The getaway car is stopped.'); }
          return false;
        }
        if (car.driver === 'player' || !nearPlayer(car, 320)) return false;
      },
      end() {
        car.getaway = false; if (car.ai) { car.ai.reckless = false; car.ai.cruise = 12; }
        for (const c of cops) if (c.ai && c.ai.goal) { c.ai.goal = null; c.ai.reckless = false; c.ai.cruise = 12; c.siren = police.heat > 0 && c.ai.mode === 'chase'; }
      }
    };
  }],
  ['armored', 1.5, () => {
    const old = farTraffic(80, 180); if (!old) return null;
    const v = swapTraffic(old, 'armored'); v.ai.cruise = 11; v.loot = randi(2400, 4200);
    notify('<b>Armored truck</b> on the move nearby, loaded with cash. Stop it if you dare.');
    const guards = [];
    return {
      max: 150, blips: [v], stage: 0, get x() { return v.x; }, get z() { return v.z; },
      update() {
        if (!vehicles.includes(v)) return false;
        const max = v.t.hp;
        if (this.stage === 0) {
          if (v.hp < max * 0.985 || v.driver === 'player') {
            this.stage = 1;
            if (v.driver === 'ai') { v.driver = null; v.ai = null; v.thr = 0; v.brk = 1; v.hold = true; }
            const fx = Math.sin(v.h), fz = Math.cos(v.h);
            for (const s of [-1, 1]) {
              const g = spawnPed(v.x + fz * s * 2, v.z - fx * s * 2, 'civ', lookFor('guard'));
              g.gun = Math.random() < 0.4 ? 'smg' : 'pistol'; g.hp = 120; combat(g, null); g.fleeT = 60; guards.push(g);
            }
            crime('robbery', v.x, v.z);
            notify('The <b>guards</b> are out. Deal with them and the cash is yours.');
          } else if (!nearPlayer(v, 300)) return false;
        } else if (this.stage === 1) {
          const left = guards.filter(g => !g.ko && g.state !== 'down' && g.state !== 'gone').length;
          if (!left || v.hp < max * 0.55 || v.wreck) {
            this.stage = 2;
            const fx = Math.sin(v.h), fz = Math.cos(v.h), bx = v.x - fx * (v.t.L / 2 + 1.2), bz = v.z - fz * (v.t.L / 2 + 1.2);
            FX.sparks(bx, v.y + 1.4, bz, 14); sfx.glass(bx, bz);
            for (let i = 0; i < 4; i++) spawnPickup('cash', bx + rand(-1.6, 1.6) - fx * i * 0.8, bz + rand(-1.6, 1.6) - fz * i * 0.8, Math.round(v.loot / 4));
            notify('The back doors burst open. <b>Grab the cash</b> and lose the cops.');
            return false;
          }
          this.blips = guards.filter(g => !g.ko && g.state !== 'gone').concat([v]);
        }
      }
    };
  }],
  ['drunk', 2, () => {
    const car = farTraffic(40, 140); if (!car) return null;
    Object.assign(car.ai, { drunk: true, reckless: true, cruise: 15 });
    notify('<b>Drunk driver</b> swerving through traffic nearby. Run them off the road for a <b>$250</b> reward.');
    return {
      fair: true, max: 75, blips: [car], stopT: 0, get x() { return car.x; }, get z() { return car.z; },
      update(dt) {
        if (!vehicles.includes(car) || car.driver === 'player') return false;
        if (car.driver === 'ai' && nearPlayer(car, 26) && Math.abs(car.vf) < 2.5) this.stopT += dt; else this.stopT = Math.max(0, this.stopT - dt * 0.5);
        if (this.stopT > 2.2 || car.driver !== 'ai' || car.wreck || car.fire > 0) {
          if (car.driver === 'ai') { const p = bailOut(car); pedSay(p, 'Wha… whaddya wan\'?', 2.4); }
          if (nearPlayer(car, 90)) { addMoney(250); sfx.chime(2); notify('<b>+$250.</b> The drunk driver is off the road.'); }
          return false;
        }
        if (!nearPlayer(car, 300)) return false;
      },
      end() { if (car.ai) { car.ai.drunk = false; car.ai.reckless = false; car.ai.cruise = 12; } }
    };
  }],
  ['race', 1.5, () => {
    const old = farTraffic(60, 170); if (!old) return null;
    const a = swapTraffic(old, pick(['sports', 'muscle'])); Object.assign(a.ai, { cruise: 26, reckless: true });
    const b = cloneTraffic(a, pick(['sports', 'muscle', 'sportbike']), 9);
    if (b) { Object.assign(b.ai, { cruise: 25.5, reckless: true }); if (b.t.bike) setRider(b); }
    notify('<b>Street racers</b> are tearing through the streets nearby.', 3);
    sfx.horn(a.x, a.z);
    const cars = b ? [a, b] : [a];
    return {
      max: 55, blips: cars,
      update() { if (!cars.some(c => vehicles.includes(c) && c.driver === 'ai')) return false; },
      end() { for (const c of cars) if (c.ai) { c.ai.reckless = false; c.ai.cruise = 13; } }
    };
  }],
  ['busk', 2, () => {
    const s = sideSpot(25, 80, true); if (!s) return null;
    const lk = randomLook('casual'); lk.shirt = pick(BRIGHT); lk.hatStyle = 'brim'; lk.hat = 0x1b1b1b; lk.band = pick(BRIGHT);
    const bk = spawnPed(s.x, s.z, 'civ', lk); bk.state = 'busk'; bk.h = s.h + Math.PI / 2; bk.carry = null; setCharWeapon(bk.m, null);
    const fans = [];
    for (let i = 0; i < randi(2, 4); i++) {
      const a = bk.h + rand(-0.9, 0.9), r = rand(2.6, 3.6);
      const f = spawnPed(s.x + Math.sin(a) * r, s.z + Math.cos(a) * r, 'civ'); f.state = 'watch'; f.watchP = bk; fans.push(f);
    }
    return {
      max: 70, blips: [], tipped: false,
      update() {
        if (bk.state !== 'busk') return false;
        if (!this.tipped && !player.vehicle && nearPlayer(bk, 3)) { this.tipped = true; pedSay(bk, 'Thanks for stopping by! Tell your friends!', 3); }
        if (!nearPlayer(bk, 200)) return false;
      },
      end() { if (bk.state === 'busk') endLife(bk); for (const f of fans) if (f.state === 'watch') endLife(f); }
    };
  }]
];
function startEvent(id) {
  const opts = EVENTS.filter(e => (!id || e[0] === id) && !LIFE.ev.some(x => x.id === e[0]));
  for (let tries = 0; tries < 3 && opts.length; tries++) {
    let sum = 0; for (const e of opts) sum += e[1];
    let q = Math.random() * sum, ch = opts[0];
    for (const e of opts) { q -= e[1]; if (q <= 0) { ch = e; break; } }
    const ev = ch[2]();
    if (ev) { ev.id = ch[0]; ev.t = 0; LIFE.ev.push(ev); return ev; }
    opts.splice(opts.indexOf(ch), 1);
  }
  return null;
}
function updateEvents(dt) {
  for (let i = LIFE.ev.length - 1; i >= 0; i--) {
    const e = LIFE.ev[i]; e.t += dt; let r;
    try { r = e.update(dt); } catch (err) { console.error(err); r = false; }
    if (r === false || e.t > e.max) { LIFE.ev.splice(i, 1); try { if (e.end) e.end(); } catch (err) { console.error(err); } }
  }
  if (GAME.state !== 'play' || player.dead) return;
  LIFE.evT -= dt;
  if (LIFE.evT > 0 || LIFE.ev.length >= 2) return;
  if ((MS.active && Math.random() < 0.75) || police.heat >= 3) { LIFE.evT = 20; return; }
  LIFE.evT = rand(30, 55);
  startEvent();
}
function clearEvents() {
  for (const e of LIFE.ev.splice(0)) try { if (e.end) e.end(); } catch (err) { console.error(err); }
  for (const p of LIFE.speech.splice(0)) { p.sayEl.remove(); p.sayEl = null; }
  LIFE.evT = 22;
}
function eventBlips(fn) { for (const e of LIFE.ev) for (const b of e.blips || []) if (b && b.state !== 'gone' && !b.ko) fn(b); }
function updateLife(dt) {
  aimReactions(dt);
  roadRage(dt);
  updateSkis(dt);
  updateEvents(dt);
  updateSpeech(dt);
}
