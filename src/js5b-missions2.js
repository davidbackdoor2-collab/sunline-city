// ---------- act two: new contacts, jobs and heists ----------
LOC.nadia = [SHORE - 14, MARINA.z0 - 6]; LOC.meetN = [SHORE - 14, MARINA.z0 - 11.5];
LOC.sarge = [-12, CAUSE.z + 18]; LOC.meetS = [-12, CAUSE.z + 12.5];
LOC.port = [2.5 * P, 16 * P + LANE];
LOC.skiStart = [SHORE + 30, MARINA.z0 - 14]; LOC.skiBack = [SHORE + 28, MARINA.z0 - 9];
LOC.bankDoor = [4.5 * P, 4 * P + HR + 2.2];
LOC.fed = [5.5 * P, 3 * P + LANE];
LOC.vault = [4 * P - LANE, 4.5 * P];
LOC.gate = [CAUSE.x0 - 34, CAUSE.z];
LOC.motor = [-430, 905]; LOC.tankAt = [-447, 891];
LOOKS.nadia = { arch: 'casual', skin: 0x8d5a3b, style: 'jacket', jacket: 0x1d2b3a, shirt: 0xf2f2f2, pants: 0x27364f, hair: 0x111111, hairStyle: 'long', glasses: 'sun', shoes: 0xffffff };
LOOKS.sarge = { arch: 'casual', skin: 0xd9a47c, style: 'tee', shirt: 0x5a6438, pants: 0x4e5532, hair: 0x8a8a8a, hairStyle: 'buzz', beard: 0xbfbfbf, hatStyle: 'cap', hat: 0x4b5320, shoes: 0x2a2418, boots: true };
const CONTACTS = {
  marisol: { name: 'Marisol', place: 'Marisol at Vega Auto & Freight', letter: 'M' },
  tuna: { name: 'Big Tuna', place: 'Big Tuna at the fish market', letter: 'T' },
  nadia: { name: 'Nadia', place: 'Nadia at Sunline Marina', letter: 'N' },
  sarge: { name: 'Sarge', place: 'Sarge at the causeway', letter: 'S' }
};
const contactOf = who => CONTACTS[who] || CONTACTS.marisol;

// a red gem that floats over a mission target
const TGT = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: 0xff3b5c }));
TGT.scale.y = 1.5; TGT.visible = false; scene.add(TGT);
function updateTag(s) {
  TGT.visible = false;
  if (!s || !s.tag) return;
  const o = s.tag(); if (!o || o.state === 'gone') return;
  TGT.visible = true;
  TGT.position.set(o.x, (o.y || 0) + (o.t ? o.t.H + 1.4 : 2.7) + Math.sin(GAME.time * 3) * 0.2, o.z);
  TGT.rotation.y += 0.06;
}
// floating packages for the jetski job
const PKG_GEO = (() => { const G = new Geo(); G.box(-0.5, -0.3, -0.4, 0.5, 0.3, 0.4, C(0xffd23f), { bottom: true }); G.box(-0.52, -0.05, -0.42, 0.52, 0.05, 0.42, C(0xff5b3a)); return G.build(); })();
function floatPkg(x, z) { const m = new THREE.Mesh(PKG_GEO, CHARMAT); m.position.set(x, WATER_Y + 0.15, z); m.castShadow = true; scene.add(m); return m; }
function S_target(text, getO, done, o) {
  o = o || {};
  return { text, tag: getO, target: () => { const t = getO(); return t ? [t.x, t.z] : null; }, update(dt) { const t = getO(); if (!t) return o.lost || 'The target got away.'; return done(t, dt); } };
}
function S_onFoot(text, xz, r) {
  return { text, target: () => xz, marker: true, r, update() { if (player.vehicle) { MS.sub = 'Go in on foot.'; return; } MS.sub = null; return d2(player.x, player.z, xz[0], xz[1]) < r * r; } };
}
function roofPad() { const s = parkSpots.find(q => q.type === 'heli' && q.roof); return s ? [s.x, s.z, floorAt(s.x, s.z, 200)] : [4.5 * P, 3.5 * P, 24]; }

STORY.push(
  {
    title: 'Sea Drop', who: 'nadia', at: LOC.meetN, reward: 5000,
    intro: [['Nadia', "Marisol says you're the one who saved Rosa's. I run the marina. And I've got a problem only a fast driver can fix.", 5], ['Nadia', "A storm knocked three of my crates off a barge. Grab them off the water before the harbour patrol does.", 5]],
    outro: [['Nadia', "All three, dry as toast. You'll do. Blue Horizon has been sniffing around my marina. I'll call you.", 5]],
    build: d => [
      S_do(() => { d.ski = missionVehicle('jetski', LOC.skiStart[0], LOC.skiStart[1], Math.PI / 2, 0xff5b3a); d.pk = [[SHORE + 120, 1250], [SHORE + 170, 980], [SHORE + 95, 760]].map(([x, z]) => ({ x, z, m: floatPkg(x, z), got: false })); }),
      S_enter('Get on the jetski at the marina', () => d.ski),
      S_do(() => { MS.timer = 190 * MS.ease; }),
      {
        text: 'Collect the floating crates', marker: true,
        target: () => { const p = d.pk.find(q => !q.got); return p ? [p.x, p.z] : null; },
        update() {
          if (!d.ski || d.ski.wreck) return 'The jetski was wrecked.';
          for (const p of d.pk) {
            p.m.position.y = WATER_Y + 0.15 + Math.sin(GAME.time * 2 + p.x) * 0.12; p.m.rotation.y += 0.01;
            if (!p.got && player.vehicle && d2(player.vehicle.x, player.vehicle.z, p.x, p.z) < 4.2 * 4.2) { p.got = true; scene.remove(p.m); sfx.chime(1); }
          }
          const n = d.pk.filter(p => p.got).length; MS.extra = `Crates ${n} of 3`;
          if (n === 2 && !d.warned) { d.warned = true; say([['Nadia', 'Harbour patrol spotted you. One more and get back here!', 3.5]]); addHeat(1); }
          return n === 3;
        }
      },
      S_goto('Bring the crates back to the marina', LOC.skiBack, 9, { veh: () => d.ski }),
      S_do(() => { clearHeat(); MS.extra = null; }),
    ],
    cleanup: d => { if (d.pk) for (const p of d.pk) scene.remove(p.m); }
  },
  {
    title: 'Hit and Run', who: 'tuna', at: LOC.meetT, reward: 6000, gift: ['revolver', 36],
    intro: [['Big Tuna', "There's a loan shark from Blue Horizon leaning on everybody at the market. Purple Vandal 8, can't miss it.", 5], ['Big Tuna', "He's cruising the docks right now. Wreck that car. He'll get the message.", 4.5]],
    outro: [['Big Tuna', "Ha! He took the bus home. Here, something with a bit more kick.", 4]],
    build: d => [
      S_do(() => {
        d.car = spawnVehicle('muscle', 6 * P - LANE, 9 * P + 30, 0, 0x7d2fd0, { persist: true }); d.car.driver = 'ai';
        d.car.ai = Object.assign(newTrafficAI(6, 9, 0), { cruise: 13 }); d.car.hp = Math.min(d.car.hp, 2200);
      }),
      S_target('Find the purple Vandal 8 and wreck it', () => d.car && vehicles.includes(d.car) ? d.car : null, c => {
        if (!d.spotted && nearPlayer(c, 45)) { d.spotted = true; if (c.ai) Object.assign(c.ai, { cruise: 22, reckless: true }); say([['Big Tuna', "He's seen you! Don't let him get away!", 3]]); }
        if (!nearPlayer(c, 420)) return 'The loan shark got away.';
        MS.extra = `Target ${Math.max(0, Math.round(c.hp / 2200 * 100))}%`;
        return c.wreck || c.fire > 0 || c.driver !== 'ai';
      }),
      S_do(() => { MS.extra = null; if (d.car) d.car.persist = false; }),
      S_loseHeat('Lose the cops'),
    ]
  },
  {
    title: 'Jewel Box', who: 'marisol', at: LOC.meetM, reward: 12000, gift: ['dmr', 60],
    intro: [['Marisol', 'Blue Horizon launders money through Halcyon Jewelers downtown. Hit them where it hurts.', 4.5], ['Marisol', "Smash the cases, grab everything, and get out on the bike I left outside. The alarm will be loud.", 5]],
    outro: [['Marisol', "Ha! Their insurance company is going to have a very bad week.", 4]],
    build: d => [
      S_do(() => { resetJewels(); d.jewel = { loot: 0 }; d.need = Math.min(6, JEWEL.cases.length); const [jx, jz] = JEWEL.at; d.bike = missionVehicle('sportbike', jx + 9, jz - 24, Math.PI / 2, 0x111111); }),
      S_onFoot('Walk into Halcyon Jewelers', JEWEL.at, 4),
      S_wait('Smash the display cases', Infinity, (dt, t) => {
        MS.extra = `Jewels ${d.jewel.loot} of ${d.need}`;
        if (d.jewel.loot > 0 && !d.alarm) { d.alarm = true; sfx.alarm(); notify('<b>Silent alarm</b> tripped.'); d.alarmT = t; }
        if (d.alarm && t - d.alarmT > 12 && police.heat < 2) addHeat(2);
        if (d.jewel.loot >= d.need) return true;
      }),
      S_do(() => { MS.extra = null; addHeat(3); sfx.alarm(); say([['Marisol', "That's the lot! Bike's outside. GO!", 3]]); }),
      S_enter('Get on the getaway bike', () => d.bike),
      S_loseHeat('Lose the cops', () => d.bike),
      S_goto('Drop the jewels at Vega Auto & Freight', LOC.yard, 6, { veh: () => d.bike, stop: true, noHeat: true }),
    ]
  },
  {
    title: 'Armored Cargo', who: 'tuna', at: LOC.meetT, reward: 9000,
    intro: [['Big Tuna', "Blue Horizon moves cash in a Vaultline truck. Right now it's parked beside Harbor Trust with two bored guards.", 5], ['Big Tuna', "Take the truck to the crusher at Port Sunline. The guards won't be bored for long.", 4.5]],
    outro: [['Big Tuna', "Crushed flat with their cash still inside. Well, most of it. Here's your share.", 4.5]],
    build: d => [
      S_do(() => {
        d.van = missionVehicle('armored', LOC.vault[0], LOC.vault[1], 0, 0x6f7a73);
        d.guards = [-1, 1].map(s => { const g = spawnPed(LOC.vault[0] + 4.2, LOC.vault[1] + s * 2.2, 'civ', lookFor('guard')); g.gun = s > 0 ? 'smg' : 'pistol'; setCharWeapon(g.m, g.gun); g.hp = 120; g.state = 'post'; g.persist = true; return g; });
      }),
      S_target('Steal the Vaultline armored truck on Harbor St', () => d.van, v => {
        if (!d.alert && (nearPlayer(v, 18) || v.hp < v.t.hp * 0.995)) { d.alert = true; for (const g of d.guards) if (!g.ko && g.state !== 'gone') { combat(g, null); g.fleeT = 60; } }
        return player.vehicle === v;
      }),
      S_do(() => { addHeat(2); notify("<b>Vaultline's tracker</b> pinged the police."); }),
      S_goto('Take it to the crusher at Port Sunline', LOC.port, 8, { veh: () => d.van, stop: true, noHeat: true }),
    ],
    cleanup: d => { if (d.guards) for (const g of d.guards) g.persist = false; }
  },
  {
    title: 'Federal Case', who: 'nadia', at: LOC.meetN, reward: 10000, gift: ['grenade', 6],
    intro: [['Nadia', "A Federal task force seized my ledger. If they read it, half the island goes to prison. Including me.", 5], ['Nadia', "It's in a black Federal SUV parked downtown on 3rd. Take it, lose them, bring it to me.", 4.5]],
    outro: [['Nadia', "Ledger's at the bottom of the bay where it belongs. The Feds can't prove a thing.", 4.5]],
    build: d => [
      S_do(() => { d.suv = missionVehicle('fedsuv', LOC.fed[0], LOC.fed[1], Math.PI / 2, 0x111418); }),
      S_enter('Steal the Federal SUV on 3rd St', () => d.suv),
      S_do(() => { d.suv.siren = false; addHeat(3); notify('<b>Federal agents</b> are on you.'); }),
      S_loseHeat('Lose the Feds', () => d.suv),
      S_goto('Bring the SUV to Sunline Marina', LOC.meetN, 7, { veh: () => d.suv, stop: true, noHeat: true }),
    ]
  },
  {
    title: 'Sky Courier', who: 'nadia', at: LOC.meetN, reward: 8000,
    intro: [['Nadia', "Someone in Blue Horizon wants out. They'll hand over the files on the roof of Coral Tower.", 4.5], ['Nadia', "Take the helicopter from the beach pad, land on the roof, then drop the files at the end of Sunline Pier.", 5]],
    outro: [['Nadia', "Smooth flying. With those files, Blue Horizon's lawyers just got very busy.", 4.5]],
    build: d => (d.pad = roofPad(), [
      S_do(() => { d.heli = missionVehicle('heli', CITY + 46, 10, -Math.PI / 2, 0x19d3a2); }),
      S_enter('Get in the helicopter on the beach pad', () => d.heli),
      S_do(() => { MS.timer = 240 * MS.ease; notify('<b>Flying:</b> hold <kbd>Space</kbd> to climb, <kbd>Shift</kbd> to descend.'); }),
      S_goto('Fly to the helipad on the Coral Tower roof', d.pad, 14, { veh: () => d.heli }),
      S_wait('Land on the roof', Infinity, () => {
        const v = d.heli; if (player.vehicle !== v) return 'You left the helicopter.';
        const near = d2(v.x, v.z, d.pad[0], d.pad[1]) < 14 * 14, low = v.y - floorAt(v.x, v.z, v.y + 1) < 1.2;
        MS.sub = near ? (low ? null : 'Set it down gently.') : 'Get back over the helipad.';
        return near && low && Math.hypot(v.vx, v.vz) < 3;
      }),
      S_wait('Picking up the files', 3, () => player.vehicle !== d.heli ? 'You left the helicopter.' : undefined),
      S_goto('Drop the files at the end of Sunline Pier', [PIER1 - 25, PIERZ], 12, { veh: () => d.heli }),
    ])
  },
  {
    title: 'Harbor Trust', who: 'marisol', at: LOC.meetM, reward: 40000, gift: ['lmg', 200],
    intro: [['Marisol', "Blue Horizon keeps its slush fund in the Harbor Trust vault. Same bank that tried to take Rosa's diner.", 5], ['Marisol', "Van to the bank, hold the door while the drill does its work, then switch cars at the Harbor Street lot. Clean car, clean getaway.", 6]],
    outro: [['Marisol', "Forty thousand for you, and a front page for Blue Horizon. Rosa would have loved this.", 4.5]],
    build: d => [
      S_do(() => { d.van = missionVehicle('van', LOC.yard[0], LOC.yard[1], Math.PI, 0x2b2b2b); d.swap = missionVehicle('sedan', LOC.lotCar[0], LOC.lotCar[1], 0, 0x9aa3a8); }),
      S_enter('Get in the crew van', () => d.van),
      S_goto('Park outside Harbor Trust on 4th St', LOC.bank, 6, { veh: () => d.van, stop: true }),
      S_onFoot('Walk into the bank', LOC.bankDoor, 3),
      S_do(() => { addHeat(2); sfx.alarm(); notify('<b>Bank alarm</b> tripped.'); say([['Marisol', "Drill's on the vault. Hold that door until it's through!", 4]]); d.drill = 0; }),
      {
        text: 'Hold the bank while the drill works', target: () => LOC.bankDoor, marker: true, r: 14,
        update(dt) {
          const t = player.vehicle || player, inside = d2(t.x, t.z, LOC.bankDoor[0], LOC.bankDoor[1]) < 16 * 16;
          if (inside) d.drill += dt / (32 * (2 - MS.ease) > 18 ? 32 * (2 - MS.ease) : 18);
          MS.sub = inside ? null : 'Get back to the bank. The drill stops without you.';
          MS.extra = `Drill ${Math.min(100, Math.round(d.drill * 100))}%`;
          if (d.drill > 0.5 && police.heat < 3) addHeat(3);
          return d.drill >= 1;
        }
      },
      S_do(() => { MS.extra = 'Cash bags: 4'; say([['Marisol', "Vault's open! Bags in the van, now!", 3]]); }),
      S_enter('Get back in the van', () => d.van),
      S_goto('Switch cars at the Harbor St lot', LOC.lotCar, 8, { veh: () => d.van, stop: true }),
      S_enter('Get in the clean sedan', () => d.swap),
      S_do(() => { notify('<b>Clean car.</b> Cops have to get close to recognise you now.'); }),
      S_loseHeat('Lose the cops', () => d.swap),
      S_goto('Bring the money to Vega Auto & Freight', LOC.yard, 6, { veh: () => d.swap, stop: true, noHeat: true }),
      S_do(() => { MS.extra = null; }),
    ]
  },
  {
    title: 'Fort Pelican', who: 'sarge', at: LOC.meetS, reward: 60000, final: true,
    finale: ['Sunline Beach is saved', 'Blue Horizon is finished. The island is yours.'],
    intro: [['Sarge', "Thirty years in the army and they hand my motor pool to a colonel on Blue Horizon's payroll. He wants army engineers to bulldoze the beach.", 6], ['Sarge', "So we take his pride and joy. The Bulwark. Park it on the Port Sunline dock and every camera on the island will be there.", 5.5], ['Sarge', "Here's a truck and my old papers. They'll get you through the gate. After that, you're on your own.", 4.5]],
    outro: [['Sarge', "A tank on the evening news, the colonel in handcuffs and Blue Horizon's permits torn up. Not bad for a civilian.", 5]],
    build: d => [
      S_do(() => { if (world.night < 0.5) { world.hour = 21.5; notify('Sarge waits for nightfall.'); } d.truck = missionVehicle('armytruck', LOC.sarge[0] - 6, CAUSE.z + LANE, -Math.PI / 2); MS.data.basePass = true; }),
      S_enter("Get in the Mule 6x6", () => d.truck),
      S_goto('Drive through the Fort Pelican gate', LOC.gate, 10, { veh: () => d.truck }),
      S_goto('Park at the motor pool', LOC.motor, 12, { veh: () => d.truck, stop: true }),
      S_do(() => { d.tank = missionVehicle('tank', LOC.tankAt[0], LOC.tankAt[1], 0); }),
      S_enter('Climb into the Bulwark', () => d.tank),
      S_do(() => { MS.data.basePass = false; addHeat(5); sfx.alarm(); hud.big('Base alarm', 'Get the Bulwark to Port Sunline', 'bad'); }),
      S_goto('Roll the Bulwark onto the Port Sunline dock', LOC.port, 12, { veh: () => d.tank, back: 'Get back in the Bulwark.' }),
      S_do(() => { clearHeat(); notify('The cameras are rolling. The army is not shooting at a tank on live TV.'); }),
    ]
  }
);

// ---------- jobs list on the pause screen ----------
function renderJobs() {
  const el = $('jobs'); if (!el) return;
  el.textContent = '';
  STORY.forEach((m, i) => {
    const row = document.createElement('div'), tag = document.createElement('i');
    tag.className = i < stats.story ? 'done' : i === stats.story ? 'next' : '';
    tag.textContent = i < stats.story ? 'Done' : i === stats.story ? (MS.active === m ? 'Now' : 'Next') : String(i + 1);
    const b = document.createElement('b'); b.textContent = m.title;
    const s = document.createElement('span'); s.className = 'r'; s.textContent = contactOf(m.who).name + ' · $' + m.reward.toLocaleString();
    if (i > stats.story) row.className = 'locked';
    row.append(tag, b, s); el.appendChild(row);
  });
  const side = [['Vigilante', vigil.best ? `best streak ${vigil.best}` : 'police car + T'], ['Taxi fares', stats.fares ? stats.fares + ' done' : 'Sunline Cab + T'], ['Gun store', 'Brass & Barrel, E']];
  for (const [a, b] of side) { const row = document.createElement('div'), tag = document.createElement('i'); tag.textContent = 'Side'; const x = document.createElement('b'); x.textContent = a; const y = document.createElement('span'); y.className = 'r'; y.textContent = b; row.append(tag, x, y); el.appendChild(row); }
}

// ---------- vigilante: chase down criminals in a police car ----------
const vigil = {
  on: false, target: null, streak: 0, best: 0, timer: 0,
  toggle() {
    if (this.on) { this.stop(false); return; }
    const v = player.vehicle;
    if (!v || !v.t.siren) { notify('Vigilante jobs need a police car.'); return; }
    if (MS.active) { notify('Finish the current job first.'); return; }
    if (police.heat > 0) { notify('Lose your own wanted level first.'); return; }
    this.on = true; this.streak = 0; v.siren = true;
    notify('<b>Vigilante on.</b> Stop the suspects. Press <kbd>T</kbd> again to clock off.'); this.next();
  },
  stop(silent) {
    if (!this.on) return;
    this.on = false; this.release();
    if (player.vehicle && player.vehicle.t.siren) player.vehicle.siren = false;
    if (!silent) notify('Off duty. ' + (this.streak ? `${this.streak} suspects stopped.` : ''));
    saveGame();
  },
  release() { const c = this.target; if (c && c.ai) { c.ai.reckless = false; c.ai.cruise = 12; c.getaway = false; c.persist = false; } this.target = null; },
  next() {
    const c = farTraffic(110, 260);
    if (!c) { this.target = null; this.timer = 1.5; return; }
    Object.assign(c.ai, { cruise: 19 + Math.min(5, this.streak * 0.6), reckless: true }); c.getaway = true; c.persist = true; c.hp = Math.min(c.hp, 1800 + this.streak * 150);
    if (this.streak >= 3 && Math.random() < 0.5) c.armedCrooks = true;
    this.target = c; this.timer = 120; this.stopT = 0;
    notify(`<b>Suspect ${this.streak + 1}:</b> ${c.t.name}${c.armedCrooks ? ', armed' : ''}. Stop it.`);
  },
  update(dt) {
    if (!this.on) return;
    const v = player.vehicle;
    if (!v || !v.t.siren) { this.stop(false); return; }
    if (police.heat > 0) { notify('You crossed the line. Vigilante off.'); this.stop(true); return; }
    const c = this.target;
    if (!c) { this.timer -= dt; if (this.timer <= 0) this.next(); return; }
    this.timer -= dt;
    if (!vehicles.includes(c) || this.timer <= 0 || !nearPlayer(c, 500)) { notify('The suspect got away.'); this.streak = 0; this.release(); this.timer = 3; return; }
    if (c.driver === 'ai' && nearPlayer(c, 24) && Math.abs(c.vf) < 2.5) this.stopT += dt; else this.stopT = Math.max(0, this.stopT - dt * 0.5);
    if (c.driver === 'ai' && (this.stopT > 2 || c.hp < c.t.hp * 0.2)) {
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      for (let k = 0; k < (c.armedCrooks ? 2 : 1); k++) {
        const p = bailOut(c); p.event = true;
        if (c.armedCrooks) { p.gun = 'pistol'; combat(p, null); } else { p.state = 'hands'; p.handT = 6; setPose(p, 'hands'); pedSay(p, 'Okay! Okay! I give up!', 2.5); }
        p.x += fz * k * 1.5; p.z -= fx * k * 1.5;
      }
      c.driver = null;
    }
    if (c.driver !== 'ai' || c.wreck || c.fire > 0) {
      this.streak++; this.best = Math.max(this.best, this.streak);
      const pay = 300 + this.streak * 150; addMoney(pay); sfx.chime(2);
      notify(`<b>Suspect stopped</b> +$${pay}` + (this.streak % 5 === 0 ? ` · ${this.streak} in a row, +$${this.streak * 200} bonus` : ''));
      if (this.streak % 5 === 0) addMoney(this.streak * 200);
      if (this.streak >= 10 && !stats.side.has('vigilante')) { stats.side.add('vigilante'); addMoney(5000); hud.big('Vigilante level complete', '+$5,000. The streets are a little safer.', 'good'); }
      this.release(); this.timer = 4; saveGame();
    }
  },
  text() { return this.target ? `Stop the suspect's ${this.target.t.name}` : 'Wait for dispatch'; }
};
