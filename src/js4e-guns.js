// ---------- the full arsenal: 14 weapons in 8 slots, a weapon wheel, scopes, rockets, body armour, gun stores ----------
WEAPONS.length = 0;
WEAPONS.push(
  { id: 'fists', name: 'Fists', melee: true, dmg: 26, cd: 0.42, reach: 1.9, kb: 2.2, slot: 0 },
  { id: 'knife', name: 'Switchblade', melee: true, dmg: 44, cd: 0.34, reach: 1.8, kb: 1.4, slot: 0, price: 150 },
  { id: 'bat', name: 'Bat', melee: true, dmg: 48, cd: 0.62, reach: 2.4, kb: 5.5, slot: 0, price: 100 },
  { id: 'pistol', name: 'Pistol', gun: true, dmg: 36, cd: 0.27, spread: 0.006, range: 140, kick: 0.012, snd: 1, max: 240, box: 24, slot: 1, price: 400, ammoPrice: 40 },
  { id: 'revolver', name: 'Heavy Revolver', gun: true, dmg: 78, cd: 0.62, spread: 0.004, range: 160, kick: 0.05, snd: 1.5, max: 120, box: 12, slot: 1, price: 1200, ammoPrice: 60 },
  { id: 'smg', name: 'Compact SMG', gun: true, dmg: 17, cd: 0.085, spread: 0.035, range: 90, kick: 0.006, snd: 0.7, max: 480, box: 60, slot: 2, price: 1500, ammoPrice: 90 },
  { id: 'shotgun', name: 'Pump Shotgun', gun: true, dmg: 15, pellets: 8, cd: 0.85, spread: 0.075, range: 45, kick: 0.045, snd: 1.6, max: 80, box: 8, slot: 3, price: 1800, ammoPrice: 80 },
  { id: 'rifle', name: 'Carbine', gun: true, dmg: 31, cd: 0.13, spread: 0.01, range: 170, kick: 0.01, snd: 1.25, max: 360, box: 30, slot: 4, price: 4000, ammoPrice: 150 },
  { id: 'dmr', name: 'Battle Rifle', gun: true, dmg: 54, cd: 0.26, spread: 0.005, range: 230, kick: 0.022, snd: 1.45, max: 240, box: 20, slot: 4, price: 6500, ammoPrice: 200 },
  { id: 'sniper', name: 'Marksman', gun: true, dmg: 175, cd: 1.15, spread: 0.0004, hip: 0.05, range: 450, kick: 0.07, snd: 1.8, max: 60, box: 10, slot: 5, scope: true, price: 9000, ammoPrice: 300 },
  { id: 'lmg', name: 'Light MG', gun: true, dmg: 25, cd: 0.075, spread: 0.028, range: 160, kick: 0.009, snd: 1.3, max: 600, box: 100, slot: 6, heavy: true, price: 12000, ammoPrice: 400 },
  { id: 'minigun', name: 'Rotary Cannon', gun: true, dmg: 19, cd: 0.036, spread: 0.04, range: 130, kick: 0.004, snd: 1.1, max: 1500, box: 300, slot: 6, heavy: true, spin: true, price: 25000, ammoPrice: 600 },
  { id: 'rpg', name: 'Rocket Launcher', rocket: true, cd: 1.5, max: 20, box: 3, slot: 6, heavy: true, price: 15000, ammoPrice: 900 },
  { id: 'grenade', name: 'Grenades', thrown: true, cd: 0.9, max: 12, box: 3, slot: 7, ammoPrice: 300 }
);
for (const k in WID) delete WID[k];
WEAPONS.forEach((w, i) => { WID[w.id] = i; });
Object.assign(CRATE_AMMO, { knife: 0, revolver: 12, dmr: 20, sniper: 10, lmg: 100, minigun: 300, rpg: 3 });
const SLOT_NAMES = ['Melee', 'Pistols', 'SMG', 'Shotgun', 'Rifles', 'Sniper', 'Heavy', 'Thrown'];
function selectSlot(k) {
  const list = WEAPONS.map((w, i) => i).filter(i => WEAPONS[i].slot === k && canUse(i));
  if (!list.length) { const any = WEAPONS.find(w => w.slot === k && w.id !== 'fists'); if (any && !player.owned.has(any.id)) notify(`Nothing in the ${SLOT_NAMES[k].toLowerCase()} slot yet. Gun stores are marked with a <b>gun</b> on the map.`); else if (any) notify(`No ammo for your ${SLOT_NAMES[k].toLowerCase()}.`); return; }
  const at = list.indexOf(player.weapon);
  selectWeapon(list[(at + 1) % list.length], true);
}
function extraWeaponGeo(id, k) {
  switch (id) {
    case 'knife': k(0xd0d4d8, -0.012, -0.96, -0.02, 0.012, -0.66, 0.035); k(0x222222, -0.022, -0.68, -0.035, 0.022, -0.54, 0.045); break;
    case 'revolver': k(0x8a8d92, -0.03, -1.0, 0.0, 0.03, -0.62, 0.06); k(0x6a6d72, -0.046, -0.73, -0.03, 0.046, -0.6, 0.085); k(0x5a3a22, -0.03, -0.66, -0.18, 0.03, -0.56, -0.02); break;
    case 'dmr': k(0x2a2d33, -0.04, -1.62, -0.03, 0.04, -0.42, 0.08); k(0x1c1c1c, -0.03, -0.98, -0.22, 0.03, -0.86, -0.03); k(0x111111, -0.032, -0.98, 0.08, 0.032, -0.7, 0.15); k(0x5a4a32, -0.045, -0.5, -0.07, 0.045, -0.28, 0.08); break;
    case 'sniper': k(0x3b3f2e, -0.034, -1.9, -0.02, 0.034, -0.4, 0.07); k(0x5a4a32, -0.046, -0.62, -0.09, 0.046, -0.26, 0.08); k(0x111111, -0.045, -1.12, 0.08, 0.045, -0.74, 0.18); k(0x1c1c1c, -0.025, -0.95, -0.2, 0.025, -0.86, -0.02); break;
    case 'lmg': k(0x2a2d33, -0.05, -1.58, -0.04, 0.05, -0.42, 0.1); k(0x4b5320, -0.075, -0.98, -0.28, 0.075, -0.78, -0.04); k(0x1c1c1c, -0.02, -1.05, 0.1, 0.02, -0.92, 0.2); break;
    case 'minigun': k(0x333333, -0.08, -1.52, -0.06, 0.08, -0.6, 0.1); k(0x555a60, -0.11, -0.78, -0.1, 0.11, -0.45, 0.14); k(0x4b5320, -0.1, -0.62, -0.34, 0.1, -0.45, -0.1); break;
    case 'rpg': k(0x4b5320, -0.07, -1.42, -0.02, 0.07, -0.18, 0.12); k(0x6b7442, -0.1, -1.62, -0.05, 0.1, -1.4, 0.15); k(0x1c1c1c, -0.025, -0.92, -0.17, 0.025, -0.8, -0.02); break;
  }
}
// rockets: aim where the crosshair points, then fly a smoking shell
function fireRocket(w) {
  player.ammo[w.id]--; player.cd = w.cd; player.aimT = 0.6;
  camera.getWorldDirection(_dir);
  const o = camera.position, fx = Math.sin(player.h), fz = Math.cos(player.h), rx = -fz, rz = fx;
  const gx = player.x + fx * 0.9 + rx * 0.3, gy = player.y + 1.6, gz = player.z + fz * 0.9 + rz * 0.3;
  const hit = raycastAll(o.x, o.y, o.z, _dir.x, _dir.y, _dir.z, 260, cam.curDist * 0.95, 0);
  let dx = hit.x - gx, dy = hit.y - gy, dz = hit.z - gz; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  fireProjectile(gx + dx, gy + dy, gz + dz, dx, dy, dz, 58, 'player', { R: 8.5, power: 1.3, smoke: true, g: 0.4, life: 5 });
  for (let k = 0; k < 8; k++) FX.smoke(gx - dx * 1.4 + rand(-0.3, 0.3), gy, gz - dz * 1.4 + rand(-0.3, 0.3), 0.9);
  FX.flash(gx, gy, gz); sfx.rocket(player.x, player.z);
  cam.pitch = clamp(cam.pitch - 0.05, -0.65, 1.25); cam.shake = Math.min(0.5, cam.shake + 0.2);
  crime('shots', player.x, player.z); scare(player.x, player.z, 60);
  hud.weapon();
  if (!hasAmmo(w)) { notify(`Out of rockets.`); cycleWeapon(-1); }
}
// the rotary cannon spins up before it fires
function spinTick(dt, inp) {
  const w = curWeapon();
  if (!w.spin) { player.spinUp = 0; return true; }
  player.spinUp = clamp((player.spinUp || 0) + (inp.attack || inp.aim ? dt * 2.2 : -dt * 1.5), 0, 1);
  if (AU.ctx && player.spinUp > 0.05 && Math.random() < 0.3) tone(80 + player.spinUp * 260, 0.08, 'sawtooth', 0.025 * player.spinUp);
  return player.spinUp > 0.65;
}
// body armour soaks up most of the damage until it's gone
function absorbArmor(n) {
  if (!player.armor || player.armor <= 0) return n;
  const a = Math.min(player.armor, n * 0.7);
  player.armor -= a; if (player.armor < 0.5) { player.armor = 0; notify('Your <b>body armour</b> is shot through.'); }
  return n - a;
}

// ---------- the weapon wheel (hold Tab, or long-press SWAP) ----------
const wheel = { open: false, sel: -1, x: 0, y: 0, items: [], el: null, t: 0 };
function buildWheel() {
  const el = $('wring'); el.innerHTML = '';
  const list = WEAPONS.map((w, i) => i).filter(i => player.owned.has(WEAPONS[i].id));
  wheel.items = list;
  const n = list.length, R = 39;
  list.forEach((i, k) => {
    const w = WEAPONS[i], a = k / n * TAU - Math.PI / 2;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wi' + (i === player.weapon ? ' cur' : '') + (hasAmmo(w) ? '' : ' empty');
    b.style.left = (50 + Math.cos(a) * R) + '%'; b.style.top = (50 + Math.sin(a) * R) + '%';
    const nm = document.createElement('b'); nm.textContent = w.name; b.appendChild(nm);
    const am = document.createElement('small'); am.textContent = w.melee ? SLOT_NAMES[w.slot] : String(player.ammo[w.id] || 0); b.appendChild(am);
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); wheel.sel = k; closeWheel(true); });
    el.appendChild(b);
  });
  const c = document.createElement('div'); c.className = 'wc'; c.id = 'wcenter'; el.appendChild(c);
}
function openWheel() {
  if (wheel.open || player.vehicle || player.dead) return;
  wheel.open = true; wheel.sel = -1; wheel.x = wheel.y = 0;
  buildWheel(); $('wheel').hidden = false;
  wheel.sel = wheel.items.indexOf(player.weapon); markWheel();
}
function markWheel() {
  const kids = $('wheel').querySelectorAll('.wi');
  kids.forEach((b, k) => b.classList.toggle('sel', k === wheel.sel));
  const c = $('wcenter'); if (!c) return;
  const i = wheel.items[wheel.sel], w = WEAPONS[i];
  c.textContent = w ? w.name : '';
}
function closeWheel(pick) {
  if (!wheel.open) return;
  wheel.open = false; $('wheel').hidden = true; touch.wheelTap = false;
  if (pick && wheel.sel >= 0) { const i = wheel.items[wheel.sel]; if (i != null) selectWeapon(i); }
}
function updateWheel() {
  const held = !!keys.Tab || !!touch.wheel || !!PAD.wheel;
  if (held && !wheel.open && GAME.state === 'play') openWheel();
  if (!wheel.open) return;
  wheel.x += mouse.dx; wheel.y += mouse.dy; mouse.dx = mouse.dy = 0;
  if (PAD.on && Math.hypot(PAD.lx, PAD.ly) > 0.5) { wheel.x = PAD.lx * 100; wheel.y = PAD.ly * 100; }
  const l = Math.hypot(wheel.x, wheel.y);
  if (l > 40) { wheel.x *= 60 / l; wheel.y *= 60 / l; }
  if (l > 18 && wheel.items.length) {
    const a = Math.atan2(wheel.y, wheel.x) + Math.PI / 2, n = wheel.items.length;
    const k = ((Math.round(a / TAU * n) % n) + n) % n;
    if (k !== wheel.sel) { wheel.sel = k; markWheel(); sfx.tick(); }
  }
  if (!held && !touch.wheelTap) closeWheel(true);
}

// ---------- gun stores ----------
const SHOP = { open: false, at: null, marks: [] };
function placeShopMarkers() {
  for (const m of SHOP.marks) scene.remove(m);
  SHOP.marks.length = 0;
  for (const s of GUNSHOPS) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(RING, PKMAT.ring); ring.rotation.x = Math.PI / 2; ring.scale.setScalar(1.3); g.add(ring);
    const icon = new THREE.Mesh(weaponGeo('pistol'), CHARMAT); icon.rotation.set(Math.PI / 2, 0, Math.PI / 2); icon.scale.setScalar(2.2); icon.position.y = 2.6;
    const hold = new THREE.Group(); hold.add(icon); g.add(hold); g.userData.spin = hold;
    g.position.set(s.x, heightAt(s.x, s.z) + 0.08, s.z); scene.add(g); SHOP.marks.push(g);
  }
}
function shopNear() {
  if (player.vehicle || player.dead) return null;
  for (const s of GUNSHOPS) if (d2(s.x, s.z, player.x, player.z) < 2.6 * 2.6 && Math.abs(player.y - heightAt(s.x, s.z)) < 1.5) return s;
  return null;
}
function updateShops(dt) { for (const m of SHOP.marks) m.userData.spin.rotation.y += dt * 1.6; }
const ARMOR_PRICE = 500;
function openShop(s) {
  SHOP.open = true; SHOP.at = s;
  GAME.state = 'shop';
  try { document.exitPointerLock && document.exitPointerLock(); } catch (e) { }
  $('shop').hidden = false; renderShop();
  sfx.door(player.x, player.z);
}
function closeShop() {
  if (!SHOP.open) return;
  SHOP.open = false; $('shop').hidden = true; GAME.state = 'play';
  if (!TOUCH_UI) tryLock();
  hud.weapon(); hud.money(); saveGame();
}
function statBar(label, v) {
  const r = document.createElement('div'); r.className = 'sb';
  const l = document.createElement('span'); l.textContent = label; r.appendChild(l);
  const b = document.createElement('i'); const f = document.createElement('b'); f.style.width = Math.round(clamp(v, 0.04, 1) * 100) + '%'; b.appendChild(f); r.appendChild(b);
  return r;
}
function renderShop() {
  $('shopcash').textContent = '$' + player.money.toLocaleString();
  const list = $('shoplist'); list.innerHTML = '';
  const row = (title, sub, stats, buttons, owned) => {
    const d = document.createElement('div'); d.className = 'srow2' + (owned ? ' own' : '');
    const info = document.createElement('div'); info.className = 'si';
    const h = document.createElement('b'); h.textContent = title; info.appendChild(h);
    const p = document.createElement('small'); p.textContent = sub; info.appendChild(p);
    if (stats) { const st = document.createElement('div'); st.className = 'stb'; stats.forEach(s => st.appendChild(statBar(s[0], s[1]))); info.appendChild(st); }
    d.appendChild(info);
    const bw = document.createElement('div'); bw.className = 'sbtn';
    for (const [txt, cost, fn, dis] of buttons) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (cost ? '' : ' alt');
      b.textContent = txt; b.disabled = !!dis || (cost > 0 && player.money < cost);
      b.onclick = () => { if (cost > player.money) return; fn(); addMoney(-cost); sfx.chime(1); renderShop(); };
      bw.appendChild(b);
    }
    d.appendChild(bw); list.appendChild(d);
  };
  // armour first: the most useful thing in the store
  const arm = Math.round(player.armor || 0);
  row('Body Armour', arm >= 100 ? 'Fully armoured.' : `Soaks up most damage until it's shot through. Yours: ${arm}%`, null,
    [[arm >= 100 ? 'Full' : `Buy  $${ARMOR_PRICE}`, ARMOR_PRICE, () => { player.armor = 100; }, arm >= 100]], arm >= 100);
  for (let k = 0; k < 8; k++) {
    const cat = document.createElement('h4'); cat.textContent = SLOT_NAMES[k]; list.appendChild(cat);
    for (const w of WEAPONS) {
      if (w.slot !== k || w.id === 'fists') continue;
      const own = player.owned.has(w.id);
      const dmg = w.rocket ? 1 : w.thrown ? 0.95 : w.melee ? w.dmg / 60 : (w.dmg * (w.pellets || 1)) / 180;
      const rate = w.melee ? 0.4 / w.cd : Math.min(1, 0.1 / w.cd);
      const range = w.melee ? 0.06 : w.rocket ? 0.8 : w.thrown ? 0.2 : w.range / 450;
      const sub = w.melee ? 'Melee' : w.thrown ? 'Three per pack' : `${player.ammo[w.id] || 0} / ${w.max} rounds`;
      const btns = [];
      if (w.thrown) btns.push([`3 for $${w.ammoPrice}`, w.ammoPrice, () => giveWeapon(w.id, 3, true), (player.ammo[w.id] || 0) >= w.max]);
      else if (!own) btns.push([`Buy  $${w.price.toLocaleString()}`, w.price, () => { giveWeapon(w.id, w.box * 2, true); selectWeapon(WID[w.id], true); }]);
      if (own && !w.melee && !w.thrown) btns.push([`Ammo +${w.box}  $${w.ammoPrice}`, w.ammoPrice, () => giveWeapon(w.id, w.box, true), (player.ammo[w.id] || 0) >= w.max]);
      if (own && w.melee) btns.push(['Owned', 0, () => { }, true]);
      row(w.name, sub, [['Damage', dmg], ['Rate', rate], ['Range', range]], btns, own);
    }
  }
}

// ---------- the store's markers, the HUD bits ----------
function weaponWheelHint() { return TOUCH_UI ? 'Hold SWAP for the weapon wheel' : 'Hold <kbd>Tab</kbd> for the weapon wheel'; }
function initWheelTouch() {
  const b = $('tb-weap'); let t = null;
  if (b) {
    b.addEventListener('touchstart', () => { clearTimeout(t); t = setTimeout(() => { touch.wheelTap = true; openWheel(); }, 380); }, { passive: true });
    b.addEventListener('touchend', () => clearTimeout(t));
    b.addEventListener('touchcancel', () => clearTimeout(t));
  }
  $('wheel').addEventListener('pointerdown', e => { if (e.target.id === 'wheel' || e.target.id === 'wring') closeWheel(false); });
  $('shopclose').onclick = () => closeShop();
}
