// ---------- places & names ----------
const XROADS = ['Seawall Rd', 'Cypress St', 'Magnolia St', 'Pelican Ave', 'Harbor St', 'Main St', 'Coral Ave', 'Mangrove St', 'Palmetto Ave', 'Dune St', 'Ocean Blvd'];
const ZROADS = ['North Shore Dr', '1st St', '2nd St', '3rd St', '4th St', 'Pier Ave', '6th St', '7th St', 'Dockside Rd', 'Cannery Row', 'Hollow Ave', 'Jasmine St', 'Orchid St', 'Ballpark Way', '14th St', '15th St', 'Quay St', 'Crane Rd', 'South Shore Dr'];
const DNAME = { villa: 'Palm Hollow', port: 'Port Sunline', ballpark: 'Palm Hollow', heliport: 'The Docks', downtown: 'Downtown', bank: 'Downtown', lot: 'Downtown', beach: 'Sunline Beach', diner: 'Sunline Beach', docks: 'The Docks', garage: 'The Docks', fish: 'The Docks', police: 'Cypress Flats', hospital: 'Magnolia Heights', grill: 'Magnolia Heights' };
function placeName(x, z) {
  if (x > PIER0 && Math.abs(z - PIERZ) < 7) return 'Sunline Pier';
  if (x > CITY + HR && Math.abs(z - (MARINA.z0 + MARINA.z1) / 2) < 25) return 'Sunline Marina';
  if (x > CITY + HR) return 'Ocean Blvd · Sunline Beach';
  const i = Math.round(x / P), j = Math.round(z / P), ox = Math.abs(x - i * P), oz = Math.abs(z - j * P);
  const bi = clamp(Math.floor(x / P), 0, N - 1), bj = clamp(Math.floor(z / P), 0, NZ - 1), dk = districtOf(bi, bj);
  let area = DNAME[dk] || (dk === 'park' ? (bi === 1 ? 'Pelican Park' : 'Bayfront Park') : (bj < 5 ? 'Magnolia Heights' : 'Cypress Flats'));
  let road = '';
  if (ox < HR + 2 && i >= 0 && i <= N) road = XROADS[i];
  else if (oz < HR + 2 && j >= 0 && j <= NZ) road = ZROADS[j];
  else road = (ox < oz ? XROADS[clamp(i, 0, N)] : ZROADS[clamp(j, 0, NZ)]);
  return road + ' · ' + area;
}
const LOC = {
  marisol: [122, 704], meetM: [122, 698.5], yard: [140, 699], fish: [300, 782], tuna: [284, 786], meetT: [284, 780.5],
  drop1: [4.5 * P, 3 * P + LANE], lotCar: [463.9, 270], grill: [531, 190], bank: [4.5 * P, 4 * P + LANE], boat: [PIER1 - 12, PIERZ], diner: [728, 509]
};
const LOOKS = {
  marisol: { skin: 0xb57b52, shirt: 0x19d3a2, pants: 0x2d3436, hair: 0x9a9a9a, shoes: 0x222222 },
  tuna: { skin: 0xf1c8a6, shirt: 0xf8f8f8, pants: 0x34495e, hair: 0x3b2314, hat: 0x2f7bff, shoes: 0x222222 },
  teo: { skin: 0xb57b52, shirt: 0x1b1b1b, pants: 0x1b1b1b, hair: 0x111111, shoes: 0xffffff }
};
const contacts = {};
function placeContacts() {
  for (const [k, pos, face] of [['marisol', LOC.marisol, Math.PI], ['tuna', LOC.tuna, Math.PI], ['nadia', LOC.nadia, Math.PI], ['sarge', LOC.sarge, Math.PI]]) {
    const p = spawnPed(pos[0], pos[1], 'npc', LOOKS[k]); p.persist = true; p.h = face; p.face = true; contacts[k] = p;
  }
}

// ---------- markers ----------
function makeMarker(color, r, tall) {
  const g = new THREE.Group(), H = tall || 3.2;
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, H, 32, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  cyl.position.y = H / 2; g.add(cyl);
  if (tall) { const fl = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), new THREE.MeshBasicMaterial({ color })); fl.position.y = H + 2.2; fl.scale.y = 1.6; g.add(fl); g.userData.gem = fl; }
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; g.add(ring);
  g.visible = false; scene.add(g); g.userData.cyl = cyl;
  return g;
}
const mk = { obj: makeMarker(0xffd23f, 3.2), contact: makeMarker(0xff5b3a, 2.6, 18) };
function placeMarker(m, x, z) { m.visible = true; m.position.set(x, heightAt(x, z), z); }

// ---------- mission engine ----------
const MS = { fails: {}, ease: 1, active: null, steps: [], si: 0, timer: null, data: {}, sub: null, extra: null, objective: null };
function say(lines) { hud.say(lines); }
function missionVehicle(type, x, z, h, color) {
  for (let i = vehicles.length - 1; i >= 0; i--) { const o = vehicles[i]; if (o !== player.vehicle && d2(o.x, o.z, x, z) < 36) removeVehicle(o); }
  const v = spawnVehicle(type, x, z, h, color, { persist: true });
  v.missionTag = true; v.hold = true; return v;
}
function S_do(fn) { return { text: null, update() { fn(); return true; } }; }
function S_enter(text, getV) {
  return { text, target: () => { const v = getV(); return v ? [v.x, v.z] : null; }, update() { const v = getV(); if (!v || v.wreck) return 'The vehicle was wrecked.'; return player.vehicle === v; } };
}
function S_goto(text, xz, r, o) {
  o = o || {};
  return {
    text, target: () => xz, marker: true, r, update(dt) {
      MS.sub = null;
      if (o.veh) {
        const v = o.veh(); if (!v || v.wreck) return 'The vehicle was wrecked.';
        if (o.check) { const c = o.check(v); if (c) return c; }
        if (player.vehicle !== v) { MS.sub = o.back || 'Get back in the vehicle.'; return; }
      }
      const t = player.vehicle || player;
      if (d2(t.x, t.z, xz[0], xz[1]) > r * r) return;
      if (o.noHeat && police.heat > 0) { MS.sub = 'Lose the cops first.'; return; }
      if (o.stop && player.vehicle && Math.abs(player.vehicle.vf) > 2.5) { MS.sub = 'Stop in the marker.'; return; }
      return true;
    }
  };
}
function S_wait(text, sec, fn) { let t = 0; return { text, init() { t = 0; }, update(dt) { t += dt; if (fn) { const r = fn(dt, t); if (r !== undefined) return r; } return t >= sec; } }; }
function S_loseHeat(text, getV) { return { text, update() { if (getV) { const v = getV(); if (!v || v.wreck) return 'The vehicle was wrecked.'; } return police.heat === 0; } }; }

function vehicleQuality(v) { return Math.max(0, Math.round(v.hp / v.t.hp * 100)); }

const STORY = [
  {
    title: 'Freight Forward', who: 'marisol', at: LOC.meetM, reward: 2500,
    intro: [['Marisol', "So you're Rosa's grandkid. She always said you could drive anything with wheels.", 4.5], ['Marisol', "Take my van to Big Tuna's for some crates, then run them downtown to 3rd Street. Don't ask what's in them.", 5]],
    outro: [['Marisol', 'Not a scratch on it. Fine. Rosa was right about you.', 4]],
    build: d => [
      S_do(() => { d.van = missionVehicle('van', LOC.yard[0], LOC.yard[1], Math.PI, 0xf2f2f2); }),
      S_enter('Get in the van', () => d.van),
      S_goto('Drive to Big Tuna Seafood on Cannery Row', LOC.fish, 6, { veh: () => d.van, stop: true }),
      S_wait('Loading the crates', 2.5, () => player.vehicle !== d.van ? 'You walked away from the van.' : undefined),
      S_do(() => { MS.timer = 200 * MS.ease; say([['Big Tuna', "They're loaded. Marisol wants them on 3rd Street before the shift change. Move!", 4]]); }),
      S_goto('Deliver the crates to 3rd Street, downtown', LOC.drop1, 6, { veh: () => d.van, stop: true }),
    ]
  },
  {
    title: 'Showroom Shine', who: 'marisol', at: LOC.meetM, reward: 4500, gift: ['smg', 120],
    intro: [['Marisol', "A collector wants a Kestrel R. There's a yellow one sitting in the Harbor Street lot.", 4.5], ['Marisol', 'It has a tracker. The moment you start it, the cops get a ping. Shake them, then bring it here.', 5]],
    outro: [['Marisol', "That's going to make somebody in Palm Hollow very happy.", 4], ['Marisol', 'Take this too. Downtown gets loud after dark.', 3.5]],
    build: d => [
      S_do(() => { d.car = missionVehicle('sports', LOC.lotCar[0], LOC.lotCar[1], 0, 0xffd400); }),
      S_enter('Steal the yellow Kestrel R from the Harbor St. lot', () => d.car),
      S_do(() => { addHeat(1); notify('<b>Tracker active.</b> A patrol car is on the way.'); say([['Marisol', 'There goes the tracker. Lose them before you come anywhere near my yard.', 4]]); }),
      S_loseHeat('Lose the cops', () => d.car),
      S_goto('Bring the Kestrel R to Vega Auto & Freight', LOC.yard, 6, { veh: () => d.car, stop: true, noHeat: true }),
    ]
  },
  {
    title: 'Cold Chain', who: 'tuna', at: LOC.meetT, reward: 4000, gift: ['shotgun', 16],
    intro: [['Big Tuna', 'Forty kilos of red snapper for the Seagrass Grill, and the van fridge just died.', 4.5], ['Big Tuna', "You've got two minutes before it turns. And drive gentle. Bruised fish don't sell.", 4.5]],
    outro: [['Big Tuna', "Chef says it's the best snapper all month. Here's your cut.", 4], ['Big Tuna', 'And something from under the counter. For the seagulls.', 3.5]],
    build: d => [
      S_do(() => { d.van = missionVehicle('van', LOC.fish[0] + 10, LOC.fish[1] - 2, Math.PI, 0xe8f4ff); }),
      S_enter('Get in the refrigerated van', () => d.van),
      S_do(() => { MS.timer = 200 * MS.ease; }),
      S_goto('Deliver the snapper to the Seagrass Grill', LOC.grill, 6, {
        veh: () => d.van, stop: true,
        check: v => { const q = vehicleQuality(v); MS.extra = `Fish quality ${q}%`; if (q < 10) return 'The snapper got bruised.'; }
      }),
    ]
  },
  {
    title: 'Last Call', who: 'marisol', at: LOC.meetM, reward: 14000, final: true,
    intro: [['Marisol', 'Thirty years ago Rosa covered for me when nobody else would. Time I paid her back.', 4.5], ['Marisol', 'My nephew Teo is closing an account at Harbor Trust. When he walks out the alarm goes off. Get him to the boat at the end of the pier.', 6]],
    outro: [['Marisol', 'Teo is on the water and Rosa gets her diner. Your grandmother would be proud. Mostly.', 5]],
    build: d => [
      S_do(() => { d.car = missionVehicle('sedan', LOC.yard[0], LOC.yard[1], Math.PI, 0x1c1c1c); }),
      S_enter("Get in Marisol's sedan", () => d.car),
      S_goto('Pick up Teo outside Harbor Trust on 4th St', LOC.bank, 6, { veh: () => d.car, stop: true }),
      S_do(() => {
        d.teo = spawnPed(4.5 * P, 4 * P + HR + SWK + 9, 'npc', LOOKS.teo); d.teo.persist = true;
        say([['Teo', 'Account closed. Extremely closed. Drive!', 3.5]]);
      }),
      S_wait('Wait for Teo to get in', Infinity, (dt, t) => {
        if (player.vehicle !== d.car) return 'You left Teo standing on the curb.';
        if (Math.abs(d.car.vf) > 2) { MS.sub = 'Hold still for Teo.'; return; }
        MS.sub = null;
        const fx = Math.sin(d.car.h), fz = Math.cos(d.car.h);
        d.teo.walkTo = [d.car.x - fz * 1.8, d.car.z + fx * 1.8];
        if (d2(d.teo.x, d.teo.z, d.teo.walkTo[0], d.teo.walkTo[1]) < 1.2 || t > 14) { removePed(d.teo); sfx.door(d.car.x, d.car.z); return true; }
      }),
      S_do(() => { addHeat(1); notify('<b>Bank alarm</b> tripped on 4th St.'); sfx.alarm(); }),
      S_goto('Get Teo to the boat at the end of Sunline Pier', LOC.boat, 7, { veh: () => d.car, back: 'Teo is in the sedan. Get back in.' }),
      S_do(() => { clearHeat(); boat.leave(); }),
    ]
  }
];

function startMission(m) {
  player.hp = 100; MS.retry = null;
  MS.ease = 1 + Math.min(1.2, 0.4 * (MS.fails[m.title] || 0));
  if (MS.ease > 1) GAME.after(1.5, () => notify('<b>Easier this time:</b> more time, slower rivals.'));
  MS.active = m; MS.data = {}; MS.steps = m.build(MS.data); MS.si = -1; MS.timer = null; MS.sub = null; MS.extra = null;
  if (taxi.on) taxi.stop(true);
  hud.big(m.title, '', '');
  hud.clearSay(); say(m.intro);
  nextStep();
}
function nextStep() {
  MS.si++;
  if (MS.si >= MS.steps.length) { passMission(); return; }
  const s = MS.steps[MS.si];
  if (s.init) s.init();
  if (s.text) MS.objective = s.text;
}
function cleanupMission() {
  const d = MS.data;
  if (MS.active && MS.active.cleanup) try { MS.active.cleanup(d); } catch (e) { console.error(e); }
  TGT.visible = false;
  for (const v of vehicles) if (v.missionTag) {
    v.missionTag = false; v.persist = false; v.frozen = false;
  }
  if (d.teo && d.teo.state !== 'gone') removePed(d.teo);
  MS.active = null; MS.timer = null; MS.sub = null; MS.extra = null; MS.objective = null;
  mk.obj.visible = false;
}
function failMission(reason, quiet) {
  if (!MS.active) return;
  const m = MS.active;
  MS.fails[m.title] = (MS.fails[m.title] || 0) + 1;
  cleanupMission();
  MS.retry = { m, until: GAME.time + 25 };
  if (!quiet) hud.big('Mission failed', reason, 'bad');
  else notify('<b>Mission failed.</b> ' + reason);
  sfx.beep(2);
}
function passMission() {
  const m = MS.active;
  cleanupMission();
  stats.story++;
  addMoney(m.reward);
  hud.big('Mission complete', `+$${m.reward.toLocaleString()}`, 'good');
  sfx.chime(3);
  say(m.outro);
  if (m.gift) GAME.after(4.2, () => giveWeapon(m.gift[0], m.gift[1]));
  if (m.final) GAME.after(6, () => {
    hud.big(m.finale ? m.finale[0] : "Rosa's is saved", m.finale ? m.finale[1] : 'The diner is yours. The island is still open.', 'good');
    say([['', STORY[stats.story] ? 'There is more work on the island. New contacts are on the map: Nadia at the marina, Sarge at the causeway.' : 'Free roam: vigilante jobs in police cars, taxi fares, stunt ramps and every Sun Token.', 6]]);
  });
  saveGame();
}
function retryOpen() { return !!(MS.retry && !MS.active && !player.dead && GAME.time < MS.retry.until && GAME.state === 'play'); }
function retryMission() {
  if (!retryOpen()) return;
  const m = MS.retry.m; MS.retry = null;
  fadeTo(1);
  GAME.after(0.5, () => { respawnAt(m.at[0], m.at[1], Math.PI); startMission(m); fadeTo(0); });
}
function missionEvent(type, v) {
  if (type === 'exit' && taxi.on && v.type === 'taxi') taxi.stop(false);
  if (!MS.active) return;
  if (type === 'wrecked' && v.missionTag) failMission('The vehicle was wrecked.');
}
function updateMissions(dt) {
  mk.contact.visible = false;
  if (!MS.active) {
    const m = STORY[stats.story];
    if (m && !player.dead) {
      placeMarker(mk.contact, m.at[0], m.at[1]);
      const gem = mk.contact.userData.gem;
      if (gem) { gem.rotation.y += dt * 2.2; gem.position.y = 20.2 + Math.sin(GAME.time * 2.4) * 0.5; }
      // arriving starts the job: walk into the ring, or pull up next to it in any vehicle (slowly, and on the ground)
      const v = player.vehicle, t = v || player, dd = d2(t.x, t.z, m.at[0], m.at[1]);
      const here = v ? dd < 9.5 * 9.5 && Math.hypot(v.vx || 0, v.vz || 0) < 4.5 && (!(v.t.heli || v.flying) || v.y - heightAt(v.x, v.z) < 3) : dd < 4.6 * 4.6;
      if (here) {
        if (police.heat > 0) hud.prompt('Lose the cops before meeting ' + contactOf(m.who).name + '.');
        else { if (v) exitVehicle(true); startMission(m); }
      }
    }
  } else {
    if (MS.timer != null) { MS.timer -= dt; if (MS.timer <= 0) { failMission('Out of time.'); return; } }
    for (let k = 0; k < 8 && MS.active; k++) {
      const s = MS.steps[MS.si]; if (!s) break;
      const r = s.update(dt);
      if (r === true) { nextStep(); continue; }
      if (typeof r === 'string') failMission(r);
      break;
    }
  }
  // markers
  mk.obj.visible = false;
  const s = MS.active && MS.steps[MS.si];
  updateTag(s || (vigil.on && vigil.target ? { tag: () => vigil.target } : null));
  if (s && s.target) {
    const tg = s.target();
    if (tg && s.marker === true) placeMarker(mk.obj, tg[0], tg[1]);
  }
  if (taxi.on && taxi.target) placeMarker(mk.obj, taxi.target[0], taxi.target[1]);
  const pulse = 0.2 + Math.sin(GAME.time * 4) * 0.08;
  mk.obj.userData.cyl.material.opacity = pulse; mk.contact.userData.cyl.material.opacity = pulse + 0.05;
}
function objectiveTarget() {
  if (MS.active) { const s = MS.steps[MS.si]; if (s && s.target) return s.target(); return null; }
  if (taxi.on && taxi.target) return taxi.target;
  if (vigil.on && vigil.target) return [vigil.target.x, vigil.target.z];
  return null;
}

// ---------- the boat at the end of the pier ----------
const boat = (() => {
  const G = new Geo();
  G.box(-2.4, -0.8, -6, 2.4, 0.9, 6, C(0xfff7ec), { bottom: true }); G.box(-2.45, -0.2, -6.05, 2.45, 0.1, 6.05, C(0x19d3a2));
  G.box(-1.6, 0.9, -3, 1.6, 2.6, 1.6, C(0xf2f2f2)); G.box(-1.5, 1.8, 1.55, 1.5, 2.4, 1.7, C(0x23384f)); G.box(-0.08, 2.6, -1, 0.08, 6, -0.8, C(0xcccccc));
  const m = new THREE.Mesh(G.build(), CARMAT); m.castShadow = true;
  const home = [PIER1 + 9, -0.1, PIERZ];
  m.position.set(...home); scene.add(m);
  let t = -1;
  return {
    leave() { t = 0; },
    update(dt) {
      m.position.y = home[1] + Math.sin(GAME.time * 1.3) * 0.12; m.rotation.z = Math.sin(GAME.time * 0.9) * 0.03;
      if (t >= 0) { t += dt; m.position.x = home[0] + t * t * 1.4; if (t > 30) { t = -1; m.position.x = home[0]; } }
    }
  };
})();

// ---------- taxi fares ----------
const taxi = {
  on: false, stage: 0, ped: null, target: null, timer: 0, dist: 0, streak: 0,
  toggle() {
    if (vigil.on || (!this.on && player.vehicle && player.vehicle.t.siren)) { vigil.toggle(); return; }
    if (this.on) { this.stop(false); return; }
    if (!player.vehicle || player.vehicle.type !== 'taxi') { notify('Taxi fares need a Sunline Cab.'); return; }
    if (MS.active) { notify('Finish the current job first.'); return; }
    this.on = true; this.streak = 0; notify('<b>Taxi fares on.</b> Press <kbd>T</kbd> again to clock off.'); this.newFare();
  },
  stop(silent) {
    if (!this.on) return;
    this.on = false; this.target = null;
    if (this.ped && this.ped.state !== 'gone') removePed(this.ped);
    this.ped = null;
    if (!silent) notify('Clocked off. ' + (stats.fares ? `${stats.fares} fares so far.` : ''));
  },
  pickSpot(min, max) {
    const f = player.vehicle || player;
    for (let k = 0; k < 40; k++) {
      const [bi, bj] = pick(pedBlocks), kk = randi(0, 3), [x, z] = ringCorner(bi, bj, kk);
      const dd = Math.hypot(x - f.x, z - f.z);
      if (dd > min && dd < max) return [x, z];
    }
    return null;
  },
  newFare() {
    const s = this.pickSpot(90, 320); if (!s) return;
    this.stage = 0; this.target = s;
    this.ped = spawnPed(s[0], s[1], 'npc'); this.ped.persist = true; this.ped.wave = true; this.ped.face = true;
    MS.objective = null;
  },
  update(dt) {
    if (!this.on) return;
    const v = player.vehicle;
    if (!v || v.type !== 'taxi') { this.stop(false); return; }
    if (this.stage === 0) {
      if (this.ped.state === 'gone') { this.newFare(); return; }
      if (d2(v.x, v.z, this.target[0], this.target[1]) < 9 * 9 && Math.abs(v.vf) < 2) {
        const fx = Math.sin(v.h), fz = Math.cos(v.h);
        this.ped.wave = false; this.ped.walkTo = [v.x + fz * 1.6, v.z - fx * 1.6];
        if (d2(this.ped.x, this.ped.z, v.x, v.z) < 2.6 * 2.6) {
          removePed(this.ped); this.ped = null; sfx.door(v.x, v.z);
          const s = this.pickSpot(220, 700) || [LOC.diner[0], LOC.diner[1]];
          this.dist = Math.hypot(s[0] - v.x, s[1] - v.z);
          this.target = s; this.timer = Math.round(this.dist / 12 + 18); this.stage = 1;
          say([['Fare', pick(['Take me to ', 'I need to get to ', 'Can you do ', 'Step on it. ']) + placeName(s[0], s[1]).split(' · ')[0] + '.', 3]]);
        }
      }
    } else {
      this.timer -= dt;
      if (this.timer <= 0) { notify('The fare got out and walked. No pay.'); this.streak = 0; this.newFare(); return; }
      if (d2(v.x, v.z, this.target[0], this.target[1]) < 9 * 9 && Math.abs(v.vf) < 2) {
        const pay = Math.round(18 + this.dist * 0.06 + this.timer * 1.5);
        stats.fares++; this.streak++; addMoney(pay); sfx.chime(1);
        let msg = `<b>Fare paid</b> +$${pay}`;
        if (this.streak % 5 === 0) { addMoney(250); msg += ` · ${this.streak} in a row, +$250 bonus`; }
        notify(msg); sfx.door(v.x, v.z); saveGame();
        this.newFare();
      }
    }
  },
  text() { return this.stage === 0 ? 'Pick up the fare waving on the sidewalk' : `Drive the fare to ${placeName(this.target[0], this.target[1]).split(' · ')[0]}`; }
};
