// ---------- notifications & HUD ----------
const hurtEl = document.createElement('div');
hurtEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity .35s;background:radial-gradient(ellipse at center,rgba(255,0,0,0) 55%,rgba(200,0,20,.55))';
document.body.appendChild(hurtEl);
function notify(html, dur) {
  const box = $('notes'), el = document.createElement('div');
  el.className = 'note'; el.innerHTML = html; box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.remove(), (dur || 5) * 1000);
}
const hud = (() => {
  const H = {}, cache = {};
  const set = (id, v, prop = 'textContent') => { if (cache[id + prop] !== v) { cache[id + prop] = v; $(id)[prop] = v; } };
  const show = (id, on) => { const k = id + ':v'; if (cache[k] !== on) { cache[k] = on; $(id).hidden = !on; } };
  let bigT = 0, subQ = [], subT = 0, promptMsg = null, promptT = 0;
  H.money = gain => { set('money', '$' + player.money.toLocaleString()); if (gain) { const m = $('money'); m.classList.remove('gain'); void m.offsetWidth; m.classList.add('gain'); } };
  H.heatFlash = () => { const h = $('heat'); h.classList.remove('flash'); void h.offsetWidth; h.classList.add('flash'); };
  H.hurt = () => { hurtEl.style.opacity = 1; setTimeout(() => hurtEl.style.opacity = 0, 160); };
  H.big = (t, s, kind) => { const b = $('big'); b.className = kind || ''; b.querySelector('h2').textContent = t; b.querySelector('p').textContent = s || ''; b.hidden = true; void b.offsetWidth; b.hidden = false; cache['big:v'] = true; bigT = 3.6; };
  H.vehicle = v => { show('vbox', !!v); if (v) set('vname', v.t.name); };
  H.weapon = () => {
    const w = curWeapon();
    set('wname', w.name); set('ammo', w.melee ? '' : String(player.ammo[w.id] || 0));
    set('wslots', SLOT_NAMES.map((nm, k) => { const has = WEAPONS.some(x => x.slot === k && player.owned.has(x.id)); return `<i class="${w.slot === k ? 'cur' : ''}${has ? '' : ' no'}" title="${nm}">${k + 1}</i>`; }).join(''), 'innerHTML');
    set('ammo2', w.melee ? '' : w.thrown || w.rocket ? '' : '/ ' + w.max);
  };
  H.hitmark = () => { const c = $('cross'); c.classList.add('hit'); setTimeout(() => c.classList.remove('hit'), 120); };
  H.say = lines => { subQ.push(...lines); };
  H.clearSay = () => { subQ.length = 0; subT = 0; };
  H.prompt = msg => { promptMsg = msg; promptT = 0.15; };
  H.update = dt => {
    const h = Math.floor(world.hour), m = Math.floor((world.hour % 1) * 60);
    set('clock', `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`);
    const hp = Math.max(0, player.hp);
    $('hpbar').firstChild.style.width = hp + '%'; $('hpbar').classList.toggle('low', hp < 30);
    const ar = Math.max(0, player.armor || 0); show('arbar', ar > 0); if (ar > 0) $('arbar').firstChild.style.width = ar + '%';
    show('scope', !player.vehicle && !player.dead && player.aimHeld && curWeapon().scope && cam.fov < 30);
    const pips = $('heat').children;
    for (let i = 0; i < 5; i++) pips[i].classList.toggle('on', i < police.heat);
    $('heat').classList.toggle('cool', police.heat > 0 && !police.seen);
    $('mini').classList.toggle('wanted', police.heat > 0);
    const v = player.vehicle;
    if (v) {
      set('spd', String(Math.round(Math.abs(v.vf) * 2.237))); $('vhp').firstChild.style.width = Math.max(0, v.hp / v.t.hp * 100) + '%';
      if (v.t.heli || v.flying) set('vname', `${v.t.name} · ${Math.max(0, Math.round((v.y - Math.max(heightAt(v.x, v.z), WATER_Y)) * 3.28))} ft`);
      else if (v.t.fly) set('vname', v.t.name);
    }
    set('radio', v ? radio.label() : '');
    // timers
    show('timer', MS.timer != null || (taxi.on && taxi.stage === 1));
    const tt = MS.timer != null ? MS.timer : taxi.timer;
    if (MS.timer != null || (taxi.on && taxi.stage === 1)) { const s = Math.max(0, Math.ceil(tt)); set('timer', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); $('timer').classList.toggle('warn', s <= 10); }
    // big message
    if (bigT > 0) { bigT -= dt; if (bigT <= 0) show('big', false); }
    // subtitles
    if (subT > 0) subT -= dt;
    if (subT <= 0) {
      if (subQ.length) { const [who, txt, d] = subQ.shift(); $('sub').querySelector('em').textContent = who ? who + ':' : ''; $('sub').querySelector('span').textContent = txt; show('sub', true); subT = d || 4; }
      else show('sub', false);
    }
    // objective
    let obj = MS.active ? (MS.sub || MS.objective) : (taxi.on ? taxi.text() : vigil.on ? vigil.text() : null);
    if (!MS.active && !taxi.on && !vigil.on && STORY[stats.story] && GAME.time > 2) { const m = STORY[stats.story], f = player.vehicle || player; if (d2(f.x, f.z, m.at[0], m.at[1]) < 30 * 30) obj = `${contactOf(m.who).name} has a job: ${m.title}. Pull up or walk into the red ring to start it.`; }
    if (vigil.on && vigil.target && !MS.active) obj += ` · ${Math.max(0, Math.ceil(vigil.timer))}s`;
    if (MS.extra && MS.active) obj = (obj || '') + ' · ' + MS.extra;
    show('obj', !!obj); if (obj) set('obj', obj);
    // prompt
    let pm = null;
    if (promptT > 0) { promptT -= dt; pm = promptMsg; }
    else if (retryOpen()) pm = TOUCH_UI ? 'Tap RETRY to try the job again' : PAD.on ? 'Press Y on the keyboard to retry the job' : 'Press Y to retry the job';
    else if (!player.dead && !player.vehicle) {
      const nv = nearestVehicle(1.6);
      const shp = shopNear();
    if (shp) pm = (TOUCH_UI ? 'Tap SHOP to browse ' : PAD.on ? 'Press Y to browse ' : 'Press <kbd>E</kbd> to browse ') + shp.name;
    else if (nv) pm = (TOUCH_UI ? 'Tap CAR to ' : PAD.on ? 'Press Y to ' : 'Press F to ') + (nv.driver === 'ai' || nv.driver === 'cop' ? 'carjack the ' : 'get in the ') + nv.t.name;
    } else if (v && v.type === 'taxi' && !taxi.on && !MS.active) pm = TOUCH_UI ? 'Tap TAXI to take fares' : 'Press T to take taxi fares';
    else if (v && v.cop && !v.siren) pm = TOUCH_UI ? 'Tap HORN for the siren' : 'Press H for the siren';
    else if (!v && !player.dead && player.pkHint) pm = { ladder: TOUCH_UI ? 'Swim into the ladder to climb out' : 'Swim into the ladder or press Space to climb out', climb: TOUCH_UI ? 'Tap JUMP to climb up' : 'Press Space to climb up', vault: TOUCH_UI ? 'Tap JUMP to vault' : 'Press Space to vault (or sprint into it)' }[player.pkHint];
    else if (v && v.t.heli && v.y - floorAt(v.x, v.z, v.y + 0.6) < 0.4 && !v.wreck) pm = TOUCH_UI ? 'Hold UP to take off' : 'Hold Space to take off';
    show('prompt', !!pm); if (pm) set('prompt', pm, 'innerHTML');
    show('cross', !player.vehicle && !curWeapon().melee && !player.dead);
    show('tb-retry', TOUCH_UI && retryOpen());
    if (TOUCH_UI) {
      document.body.classList.toggle('incar', !!v);
      const heli = !!(v && (v.t.heli || v.flying));
      set('tb-drift', v && v.t.fly ? 'FLY' : 'DRIFT');
      document.body.classList.toggle('inheli', heli);
      document.body.classList.toggle('inski', !!(v && v.t.ski));
      set('tb-gas', heli ? 'UP' : 'GAS'); set('tb-brake', heli ? 'DOWN' : 'BRAKE');
      const w = curWeapon();
      set('tb-attack', w.melee ? 'HIT' : w.thrown ? 'THROW' : 'FIRE');
      set('tb-enter', v ? 'EXIT' : shopNear() ? 'SHOP' : 'CAR');
      show('tb-fire', !!(v && v.t.tank));
      show('tb-taxi', !!(v && v.type === 'taxi'));
    }
    show('bust', police.bust > 0.02); if (police.bust > 0.02) $('bust').firstChild.style.width = (police.bust * 100) + '%';
  };
  return H;
})();

// ---------- map rendering ----------
const MSC = 1.25;
const mapCanvas = document.createElement('canvas');
const MAPCOL = { road: '#4a4d55', walk: '#ddd5c5', b: '#b7ab97', park: '#7cbf6a', sand: '#f1d48a', lot: '#8d8f94', pier: '#a07850', scrub: '#a9a66e' };
function renderMap() {
  mapCanvas.width = Math.ceil(MAPW * MSC); mapCanvas.height = Math.ceil(MAPH * MSC);
  const g = mapCanvas.getContext('2d');
  g.fillStyle = '#1d6f9e'; g.fillRect(0, 0, mapCanvas.width, mapCanvas.height);
  const order = ['road', 'sand', 'walk', 'pier', 'lot', 'park', 'b'];
  for (const k of order) {
    g.fillStyle = MAPCOL[k];
    for (const r of mapRects) if (r[4] === k) g.fillRect((r[0] - MAPX0) * MSC, (r[1] - MAPZ0) * MSC, (r[2] - r[0]) * MSC, (r[3] - r[1]) * MSC);
  }
  g.fillStyle = '#e9e0cc'; g.fillRect((-22 - MAPX0) * MSC, (-22 - MAPZ0) * MSC, 2 * MSC, (CITYZ + 44) * MSC);
}
function drawGunIcon(g, x, y, r) {
  g.beginPath(); g.roundRect ? g.roundRect(x - r, y - r, r * 2, r * 2, r * 0.35) : g.rect(x - r, y - r, r * 2, r * 2); g.fillStyle = '#1b0d12'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#ff5b3a'; const u = r / 7; g.fillRect(x - 5 * u, y - 3 * u, 10 * u, 3 * u); g.fillRect(x + 1 * u, y - 1 * u, 3 * u, 5 * u);
}
function drawBlip(g, x, y, r, fill, letter) {
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#1b0d12'; g.stroke();
  if (letter) { g.fillStyle = '#1b0d12'; g.font = `800 ${Math.round(r * 1.25)}px "Barlow Semi Condensed", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, x, y + 1); }
}
let routeCache = { t: 0, path: null };
function currentTargets() {
  const out = [];
  const o = objectiveTarget(); if (o) out.push({ x: o[0], z: o[1], kind: 'obj' });
  if (!MS.active && STORY[stats.story]) { const m = STORY[stats.story]; out.push({ x: m.at[0], z: m.at[1], kind: 'contact', letter: contactOf(m.who).letter }); }
  if (GAME.waypoint) out.push({ x: GAME.waypoint[0], z: GAME.waypoint[1], kind: 'way' });
  return out;
}
const mini = $('mini'), mg2 = mini.getContext('2d');
let miniRange = 110;
function drawMinimap(dt) {
  const W = mini.width, R = W / 2, g = mg2;
  const f = player.vehicle || player;
  const want = player.vehicle ? lerp(120, 210, clamp(Math.abs(player.vehicle.vf) / 40, 0, 1)) : 95;
  miniRange = lerp(miniRange, want, Math.min(1, dt * 1.5));
  const k = R / miniRange, rot = -Math.PI / 2 - Math.atan2(Math.cos(cam.yaw), Math.sin(cam.yaw));
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const mm = (x, z) => { const dx = x - f.x, dz = z - f.z; return [(dx * cr - dz * sr) * k + R, (dx * sr + dz * cr) * k + R]; };
  g.save();
  g.clearRect(0, 0, W, W);
  g.beginPath(); g.arc(R, R, R, 0, TAU); g.clip();
  g.fillStyle = '#1d6f9e'; g.fillRect(0, 0, W, W);
  g.save(); g.translate(R, R); g.rotate(rot); g.scale(k / MSC, k / MSC);
  g.drawImage(mapCanvas, -(f.x - MAPX0) * MSC, -(f.z - MAPZ0) * MSC);
  g.restore();
  // route
  const tg = currentTargets(), main = tg.find(t => t.kind === 'obj') || tg.find(t => t.kind === 'way');
  routeCache.t -= dt;
  if (main && routeCache.t <= 0) { routeCache.t = 0.5; routeCache.path = Math.hypot(main.x - f.x, main.z - f.z) > 40 ? gridPath(f.x, f.z, player.vehicle ? player.vehicle.h : player.h, main.x, main.z) : []; routeCache.main = main; }
  if (main && routeCache.path) {
    g.beginPath(); let [sx, sy] = mm(f.x, f.z); g.moveTo(sx, sy);
    for (const n of routeCache.path) { const [x, y] = mm(n[0] * P, n[1] * P); g.lineTo(x, y); }
    const [ex, ey] = mm(main.x, main.z); g.lineTo(ex, ey);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = 'rgba(27,13,18,.55)'; g.lineWidth = 11; g.stroke();
    g.strokeStyle = main.kind === 'way' ? '#c77dff' : main.kind === 'contact' ? '#ff5b3a' : '#ffd23f'; g.lineWidth = 6; g.stroke();
  }
  for (const s of GUNSHOPS) { const [x, y] = mm(s.x, s.z); if (Math.hypot(x - R, y - R) < R - 10) drawGunIcon(g, x, y, 11); }
  for (const gh of ghosts.list) if (gh.have) { const [x, y] = mm(gh.x, gh.z); if (Math.hypot(x - R, y - R) < R - 8) drawBlip(g, x, y, 8, '#8be9c8'); }
  eventBlips(b => { const [x, y] = mm(b.x, b.z); if (Math.hypot(x - R, y - R) < R - 8) drawBlip(g, x, y, 6, (Math.floor(GAME.time * 4) % 2) ? '#ffb020' : '#ff7a1a'); });
  // cops
  const blink = Math.floor(GAME.time * 5) % 2;
  for (const v of vehicles) if (v.cop && (v.driver === 'cop' || v.siren)) { const [x, y] = mm(v.x, v.z); if (Math.hypot(x - R, y - R) < R) drawBlip(g, x, y, 7, (blink ^ (v.id || 0) & 1) ? '#ff3347' : '#2f7bff'); }
  for (const p of peds) if (p.kind === 'cop' && p.state !== 'down') { const [x, y] = mm(p.x, p.z); if (Math.hypot(x - R, y - R) < R) drawBlip(g, x, y, 4.5, blink ? '#2f7bff' : '#ff3347'); }
  for (const v of vehicles) if (v.mil && v.driver === 'cop') { const [x, y] = mm(v.x, v.z); if (Math.hypot(x - R, y - R) < R) drawBlip(g, x, y, v.t.tank ? 9 : 7, '#7d8a4a', v.t.tank ? 'T' : ''); }
  for (const hl of police.helis) if (!hl.dead) { const [x, y] = mm(hl.x, hl.z); if (Math.hypot(x - R, y - R) < R) drawBlip(g, x, y, 8, hl.mil ? '#7d8a4a' : '#2f7bff', 'H'); }
  // targets (clamped to the rim)
  for (const t of tg) {
    let [x, y] = mm(t.x, t.z); const dx = x - R, dy = y - R, d = Math.hypot(dx, dy), lim = R - 16;
    if (t.kind === 'contact' && d > lim) continue;
    if (d > lim) { x = R + dx / d * lim; y = R + dy / d * lim; }
    drawBlip(g, x, y, t.kind === 'contact' ? 12 : 10, t.kind === 'obj' ? '#ffd23f' : t.kind === 'way' ? '#c77dff' : '#ff5b3a', t.letter);
  }
  // north
  { let [x, y] = mm(f.x, f.z - 5000); const dx = x - R, dy = y - R, d = Math.hypot(dx, dy); x = R + dx / d * (R - 14); y = R + dy / d * (R - 14); g.fillStyle = '#fff'; g.font = '800 22px "Barlow Semi Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#1b0d12'; g.strokeText('N', x, y); g.fillText('N', x, y); }
  // player arrow
  const h = player.vehicle ? player.vehicle.h : player.h;
  const hx = Math.sin(h) * cr - Math.cos(h) * sr, hy = Math.sin(h) * sr + Math.cos(h) * cr;
  g.beginPath(); g.moveTo(R + hx * 15, R + hy * 15); g.lineTo(R - hx * 9 - hy * 10, R - hy * 9 + hx * 10); g.lineTo(R - hx * 4, R - hy * 4); g.lineTo(R - hx * 9 + hy * 10, R - hy * 9 - hx * 10); g.closePath();
  g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#1b0d12'; g.stroke();
  g.restore();
}

// ---------- audio ----------
const AU = { ctx: null, muted: false };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    AU.ctx = ctx;
    AU.master = ctx.createGain(); AU.master.gain.value = AU.muted ? 0 : 0.8; AU.master.connect(ctx.destination);
    AU.sfx = ctx.createGain(); AU.sfx.gain.value = 0.9; AU.sfx.connect(AU.master);
    AU.radio = ctx.createGain(); AU.radio.gain.value = 0; AU.radio.connect(AU.master);
    const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    AU.noise = nb;
    // engine
    const e1 = ctx.createOscillator(), e2 = ctx.createOscillator(), ef = ctx.createBiquadFilter(), eg = ctx.createGain();
    e1.type = 'sawtooth'; e2.type = 'square'; ef.type = 'lowpass'; ef.frequency.value = 600; eg.gain.value = 0;
    e1.connect(ef); e2.connect(ef); ef.connect(eg); eg.connect(AU.sfx); e1.start(); e2.start();
    AU.eng = { e1, e2, ef, eg };
    // siren
    const so = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), sg2 = ctx.createGain(), sf = ctx.createBiquadFilter();
    so.type = 'square'; so.frequency.value = 900; lfo.frequency.value = 0.45; lg.gain.value = 320;
    lfo.connect(lg); lg.connect(so.frequency); sf.type = 'bandpass'; sf.frequency.value = 1100; sf.Q.value = 0.8;
    so.connect(sf); sf.connect(sg2); sg2.gain.value = 0; sg2.connect(AU.sfx); so.start(); lfo.start();
    AU.siren = sg2;
  } catch (e) { AU.ctx = null; }
}
function setMuted(m) { AU.muted = m; if (AU.master) AU.master.gain.value = m ? 0 : 0.8; }
function att(x, z) { const d = Math.hypot(x - camera.position.x, z - camera.position.z); return Math.pow(clamp(1 - d / 90, 0, 1), 1.6); }
function burst(dur, freq, q, gain, type, dest, when) {
  const ctx = AU.ctx; if (!ctx || gain < 0.002) return;
  const t = (when || ctx.currentTime), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = AU.noise; f.type = type || 'lowpass'; f.frequency.value = freq; f.Q.value = q || 0.7;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || AU.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function tone(freq, dur, type, gain, dest, when, slide) {
  const ctx = AU.ctx; if (!ctx || gain < 0.002) return;
  const t = (when || ctx.currentTime), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(dest || AU.sfx); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  crash(x, z, a) { burst(0.35 + a * 0.4, 500 + a * 1500, 0.5, 0.5 * a * att(x, z)); tone(70, 0.25, 'sine', 0.3 * a * att(x, z), null, null, 40); },
  shot(x, z, a, id) {
    const g = att(x, z) * Math.min(1.2, a || 1);
    if (id === 'shotgun') { burst(0.4, 900, 0.5, 0.7 * g); tone(70, 0.25, 'sine', 0.4 * g, null, null, 35); }
    else if (id === 'smg') { burst(0.08, 3200, 0.6, 0.35 * g); tone(200, 0.05, 'square', 0.08 * g, null, null, 90); }
    else if (id === 'rifle') { burst(0.16, 2000, 0.5, 0.6 * g); tone(120, 0.12, 'square', 0.14 * g, null, null, 50); }
    else { burst(0.18, 2600, 0.5, 0.55 * g); tone(160, 0.1, 'square', 0.12 * g, null, null, 60); }
  },
  backfire(x, z) { const g = att(x, z); burst(0.09, 1500, 0.7, 0.5 * g); tone(105, 0.1, 'square', 0.13 * g, null, null, 48); burst(0.06, 900, 0.8, 0.3 * g, null, null, AU.ctx && AU.ctx.currentTime + 0.09); },
  tick(x, z) { tone(1400, 0.04, 'square', 0.04 * (x == null ? 1 : att(x, z))); },
  clang(x, z, a) { const g = att(x, z) * (a || 1); tone(620, 0.4, 'triangle', 0.22 * g); tone(935, 0.32, 'triangle', 0.14 * g); burst(0.12, 3200, 1.2, 0.18 * g, 'bandpass'); },
  punch(x, z) { burst(0.09, 900, 1, 0.45 * att(x, z)); tone(110, 0.08, 'sine', 0.4 * att(x, z), null, null, 60); },
  whoosh() { burst(0.12, 1800, 2, 0.1, 'bandpass'); },
  thud(x, z) { tone(90, 0.18, 'sine', 0.45 * att(x, z), null, null, 45); burst(0.12, 400, 1, 0.3 * att(x, z)); },
  door(x, z) { tone(220, 0.07, 'square', 0.08 * att(x, z), null, null, 120); burst(0.08, 700, 1, 0.2 * att(x, z)); },
  boom(x, z) { const g = Math.max(0.25, att(x, z)); burst(1.6, 380, 0.4, 0.9 * g); tone(55, 0.9, 'sine', 0.6 * g, null, null, 30); },
  horn(x, z, own) { const g = (own ? 0.16 : 0.1) * (own ? 1 : att(x, z)); tone(392, 0.35, 'square', g); tone(494, 0.35, 'square', g * 0.8); },
  chime(k) { const base = [880, 660, 784, 523][k] || 880; [0, 0.09, 0.18].forEach((d, i) => tone(base * [1, 1.25, 1.5][i], 0.35, 'triangle', 0.14, null, AU.ctx && AU.ctx.currentTime + d)); },
  beep(k) { tone(k === 1 ? 1320 : k === 2 ? 220 : 880, k === 2 ? 0.6 : 0.18, k === 2 ? 'sawtooth' : 'square', 0.1); },
  scream(x, z) { const g = att(x, z) * 0.06; tone(rand(700, 1000), 0.5, 'triangle', g, null, null, rand(1200, 1500)); },
  sirenStart() { },
  glass(x, z) { const g = att(x, z); burst(0.5, 5200, 1.4, 0.32 * g, 'highpass'); for (let k = 0; k < 6; k++) tone(rand(2600, 5200), 0.12 + Math.random() * 0.2, 'triangle', 0.05 * g, null, AU.ctx && AU.ctx.currentTime + k * 0.035); },
  crack(x, z) { const g = att(x, z); burst(0.35, 1400, 1.2, 0.5 * g, 'bandpass'); tone(140, 0.4, 'sawtooth', 0.12 * g, null, null, 60); },
  thunder(a) { if (!AU.ctx) return; const t = AU.ctx.currentTime; burst(0.25, 2200, 0.6, 0.3 * a, 'lowpass'); burst(3.2, 220, 0.5, 0.75 * a, 'lowpass', null, t + 0.08); burst(2.4, 120, 0.4, 0.6 * a, 'lowpass', null, t + 0.6); },
  rocket(x, z) { const g = Math.max(0.3, att(x, z)); burst(0.9, 1200, 0.7, 0.6 * g, 'bandpass'); tone(160, 0.5, 'sawtooth', 0.12 * g, null, null, 60); },
  cannon(x, z) { const g = Math.max(0.3, att(x, z)); burst(1.2, 600, 0.5, 1.0 * g); tone(45, 0.7, 'sine', 0.7 * g, null, null, 28); burst(0.08, 4000, 0.6, 0.5 * g, 'highpass'); },
  alarm() { if (!AU.ctx) return; for (let k = 0; k < 8; k++) tone(k % 2 ? 950 : 750, 0.24, 'square', 0.07, null, AU.ctx.currentTime + k * 0.25); }
};
function updateAudio(dt) {
  if (!AU.ctx) return;
  const t = AU.ctx.currentTime, v = player.vehicle;
  if (v && v.t.heli && !v.wreck && GAME.state === 'play') {
    const r = v.rotor || 0, f = 13 + r * 15;
    AU.eng.e1.frequency.setTargetAtTime(f, t, 0.1); AU.eng.e2.frequency.setTargetAtTime(f * 0.5, t, 0.1);
    AU.eng.ef.frequency.setTargetAtTime(200 + r * 300, t, 0.1); AU.eng.eg.gain.setTargetAtTime(0.12 * r, t, 0.2);
  } else if (v && !v.wreck && GAME.state === 'play') {
    const s = Math.abs(v.vf), gears = [0, 9, 18, 28, 40, 54, 90];
    let gi = 0; while (gi < gears.length - 2 && s > gears[gi + 1]) gi++;
    const frac = (s - gears[gi]) / (gears[gi + 1] - gears[gi]);
    const f = (v.t.bike || v.t.ski ? 88 : v.t.body === 'sports' ? 70 : v.t.body === 'van' ? 42 : 55) + frac * 80 + gi * 6;
    AU.eng.e1.frequency.setTargetAtTime(f, t, 0.05); AU.eng.e2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    AU.eng.ef.frequency.setTargetAtTime(300 + v.thr * 900 + frac * 400, t, 0.08);
    AU.eng.eg.gain.setTargetAtTime(0.035 + v.thr * 0.05, t, 0.1);
  } else AU.eng.eg.gain.setTargetAtTime(0, t, 0.1);
  let sg = 0;
  if (GAME.state === 'play') for (const o of vehicles) if (o.siren) { const d = Math.hypot(o.x - camera.position.x, o.z - camera.position.z); sg = Math.max(sg, 0.05 * clamp(1 - d / 150, 0, 1)); }
  AU.siren.gain.setTargetAtTime(sg, t, 0.2);
  radio.tick();
}

// procedural radio: two original stations
const radio = (() => {
  const ST = [
    { name: 'Tide 98.1', bpm: 84, prog: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], style: 'chill' },
    { name: 'KSUN 104.7', bpm: 114, prog: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], style: 'synth' },
    { name: 'Radio off' }];
  let idx = 0, on = false, next = 0, step = 0, motif = [], showT = 0;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const mkMotif = () => { const pent = [57, 60, 62, 64, 67, 69, 72, 74]; motif = []; for (let i = 0; i < 32; i++) motif.push(Math.random() < 0.55 ? pick(pent) : 0); };
  mkMotif();
  function play(st, s, t) {
    const spb = 60 / st.bpm / 4, bar = Math.floor(s / 16) % st.prog.length, ch = st.prog[bar], i = s % 16, R = AU.radio;
    if (st.style === 'chill') {
      if (i === 0 || i === 10) tone(60, 0.25, 'sine', 0.22, R, t, 38);
      if (i === 4 || i === 12) burst(0.16, 1800, 0.8, 0.09, 'bandpass', R, t);
      if (i % 2 === 0) burst(0.04, 7000, 0.7, 0.025, 'highpass', R, t);
      if (i === 0) ch.forEach(n => tone(hz(n), spb * 15, 'triangle', 0.028, R, t));
      if (i === 0 || i === 8) tone(hz(ch[0] - 24), spb * 6, 'sine', 0.12, R, t);
      if ((i === 6 || i === 11 || i === 14) && Math.random() < 0.7) tone(hz(pick(ch) + 12), spb * 3, 'sine', 0.045, R, t);
    } else {
      if (i % 4 === 0) tone(62, 0.2, 'sine', 0.26, R, t, 40);
      if (i === 4 || i === 12) burst(0.14, 2200, 0.7, 0.1, 'bandpass', R, t);
      burst(0.03, 8000, 0.7, i % 2 ? 0.03 : 0.015, 'highpass', R, t);
      if (i % 2 === 0) tone(hz(ch[0] - (i % 4 ? 12 : 24)), spb * 1.6, 'sawtooth', 0.05, R, t);
      const m = motif[(Math.floor(s / 16) % 2) * 16 + i]; if (m) tone(hz(m), spb * 1.7, 'square', 0.022, R, t);
      if (i === 0) ch.forEach(n => tone(hz(n + 12), spb * 14, 'sawtooth', 0.008, R, t));
    }
  }
  return {
    enterCar(v) { on = ST[idx].bpm && !v.cop; showT = 2.5; if (AU.ctx) { AU.radio.gain.setTargetAtTime(on ? 0.55 : 0, AU.ctx.currentTime, 0.3); next = AU.ctx.currentTime + 0.1; } },
    exitCar() { on = false; if (AU.ctx) AU.radio.gain.setTargetAtTime(0, AU.ctx.currentTime, 0.15); },
    next() { idx = (idx + 1) % ST.length; showT = 2.5; if (player.vehicle) this.enterCar(player.vehicle); if (idx === 1) mkMotif(); },
    label() { return (showT > 0 || on) ? (ST[idx].bpm && player.vehicle && player.vehicle.cop ? 'Police scanner' : ST[idx].name) : ''; },
    tick() {
      if (showT > 0) showT -= 1 / 60;
      if (!on || !AU.ctx || !ST[idx].bpm || GAME.state !== 'play') return;
      const st = ST[idx], spb = 60 / st.bpm / 4, now = AU.ctx.currentTime;
      if (next < now) next = now + 0.05;
      while (next < now + 0.2) { play(st, step, next); next += spb; step++; if (step % 128 === 0 && st.style === 'synth') mkMotif(); }
    }
  };
})();

// ---------- save ----------
const SAVE_KEY = 'sunline-city-save-v1';
function saveData() { return { storyV: 2, money: player.money, story: stats.story, tokens: [...stats.tokens], ammo: player.ammo, owned: [...player.owned], fares: stats.fares, stunts: stats.stunts, best: stats.best, hour: world.hour, hero: settings.hero, armor: Math.round(player.armor || 0), side: stats.side ? [...stats.side] : [] }; }
function saveGame() { if (GAME.state !== 'play' && GAME.state !== 'paused') return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData())); } catch (e) { } }
function loadSave() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { }
  if (!s && GAME.hot && GAME.hot.save) s = GAME.hot.save;
  return s && typeof s.money === 'number' ? s : null;
}

// ---------- game state & loop ----------
const GAME = {
  state: 'title', time: 0, timers: [], waypoint: null, hot: null,
  after(t, fn) { this.timers.push({ t: this.time + t, fn }); }
};
let WORLD = null;
const headlight = new THREE.SpotLight(0xfff1d0, 0, 70, 0.55, 0.6, 1.2);
scene.add(headlight); scene.add(headlight.target);

function resetWorldState() {
  if (MS.active) cleanupMission();
  clearEvents(); vigil.stop(true);
  taxi.stop(true);
  if (player.vehicle) { const v = player.vehicle; player.vehicle = null; v.driver = null; }
  for (let i = vehicles.length - 1; i >= 0; i--) removeVehicle(vehicles[i]);
  for (let i = peds.length - 1; i >= 0; i--) if (peds[i].kind !== 'npc' || !Object.values(contacts).includes(peds[i])) removePed(peds[i]);
  for (const s of parkSpots) { s.v = null; s.tried = false; }
  clearHeat(); police.heat = 0;
  for (const hl of police.helis.slice()) removeHeli(hl);
  for (const s of shells) scene.remove(s.m);
  shells.length = 0;
  for (const p of pickups) scene.remove(p.mesh);
  pickups.length = 0;
  for (const g of grenades) scene.remove(g.m);
  grenades.length = 0;
  resetLamps(); resetTrees(); resetJewels(); MS.retry = null;
  GAME.timers.length = 0; GAME.waypoint = null;
}
const storyOf = s => s.storyV === 2 ? s.story : [0, 1, 2, 2, 3, 3, 4][s.story] || 0;
function startGame(cont) {
  audioInit();
  resetWorldState();
  const s = cont ? loadSave() : null;
  stats.tokens = new Set(s ? s.tokens : []); stats.story = s ? storyOf(s) : 0; stats.fares = s ? s.fares : 0; stats.side = new Set(s && s.side ? s.side : []); stats.stunts = s ? s.stunts : 0; stats.best = s ? s.best : 0;
  player.money = s ? s.money : 200; player.hp = 100; player.dead = false;
  player.ammo = s ? (typeof s.ammo === 'number' ? { pistol: s.ammo } : Object.assign({}, s.ammo)) : { pistol: 48 };
  player.owned = new Set(s && s.owned ? s.owned : ['fists', 'pistol']); player.owned.add('fists');
  player.weapon = 0; setCharWeapon(player.m, 'fists'); player.armor = s && s.armor ? s.armor : 0; player.spinUp = 0;
  world.hour = s ? s.hour : 17.4;
  placePickups(); placeWeaponCrates(); placeShopMarkers();
  if (s) { respawnAt(LOC.diner[0], LOC.diner[1], Math.PI); }
  else {
    respawnAt(INTRO_SPOT[0], INTRO_SPOT[1], -Math.PI / 2);
    spawnVehicle('compact', CITY + 30, PIERZ + 20, Math.PI, 0xff8c69).hold = true;
  }
  $('title').hidden = true; $('settings').hidden = true; $('keysdlg').hidden = true;
  GAME.time = 0;
  hud.money(); hud.weapon(); hud.vehicle(null);
  saveGame();
  if (!s) { startIntro(); return; }
  enterPlay(false);
}
// the hand-off into play, straight away on Continue or after the intro on New game
function enterPlay(fresh) {
  $('hud').hidden = false; $('touch').hidden = !TOUCH_UI;
  GAME.state = 'play';
  if (fresh) say([['', "Rosa's Diner goes to auction in a week. The bank wants $25,000.", 4.5], ['', 'Jobs are the letters on your map. Walk into one to start it, or just explore.', 5]]);
  else notify(`Welcome back. ${STORY[stats.story] ? 'Jobs are the letters on the map. Walk into one to start it, or just explore.' : 'The diner is yours. Enjoy the island.'}`);
  if (TOUCH_UI) notify('Left pad moves or steers. Drag the right side of the screen to look.');
  else { tryLock(); GAME.after(1.5, () => { if (!mouse.locked) notify('Drag with the mouse to look around. Click to lock the pointer.'); }); }
}
function togglePause() {
  if (GAME.state === 'play') {
    GAME.state = 'paused'; $('pause').hidden = false;
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) { }
    drawBigMap(); saveGame();
    if (AU.ctx) AU.ctx.suspend();
  } else if (GAME.state === 'paused') {
    GAME.state = 'play'; $('pause').hidden = true;
    if (!TOUCH_UI) tryLock();
    if (AU.ctx) AU.ctx.resume();
  }
}
function toTitle() {
  saveGame();
  $('pause').hidden = true; $('settings').hidden = true; $('hud').hidden = true; $('touch').hidden = true; $('title').hidden = false;
  GAME.state = 'title'; player.dead = true; player.m.g.visible = false; if (AU.ctx) AU.ctx.resume();
  radio.exitCar();
  renderTitle();
  resetWorldState();
}
function handleActions() {
  if (pressed.has('retry')) retryMission();
  if (pressed.has('enter') && !player.dead && !player.vehicle && shopNear()) { openShop(shopNear()); return; }
  if (pressed.has('enter') && !player.dead) {
    if (player.vehicle) { if (Math.abs(player.vehicle.vf) < 30) exitVehicle(false); }
    else { const v = nearestVehicle(1.8); if (v) enterVehicle(v); }
  }
  if (!player.vehicle && !player.dead) {
    if (pressed.has('weapon')) cycleWeapon(1);
    if (pressed.has('prevweapon')) cycleWeapon(-1);
    for (let k = 0; k < 8; k++) if (pressed.has('w' + k)) selectSlot(k);
    if (pressed.has('grenade') && canUse(WID.grenade)) { const keep = player.weapon; selectWeapon(WID.grenade, true); if (player.cd <= 0) useWeapon(); if (canUse(keep)) selectWeapon(keep, true); }
  }
  if (pressed.has('radio') && player.vehicle) radio.next();
  if (pressed.has('chat')) openChat();
  if (pressed.has('taxi')) taxi.toggle();
}
const SIREN_ON_R = new THREE.MeshBasicMaterial(), SIREN_ON_B = new THREE.MeshBasicMaterial();
SIREN_ON_R.color.setRGB(4.5, 0.3, 0.4); SIREN_ON_B.color.setRGB(0.4, 0.8, 5.5); // HDR: they bloom
function updateVehicles(dt) {
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (v.driver === 'ai' || v.driver === 'cop') {
      if (v.ai) { if (v.ai.mode === 'traffic') trafficAI(v, dt); else if (v.ai.mode === 'chase') copDrive(v, dt); else if (v.ai.mode === 'ski') skiAI(v, dt); }
    } else if (v.driver !== 'player' && v.driver !== 'script') { v.thr = 0; v.brk = 0; v.steerIn = 0; v.hb = false; if (Math.abs(v.vf) < 0.4) v.hold = true; }
    stepVehicle(v, dt);
  }
  collideVehicles();
}
function nightLights() {
  const n = world.night;
  const hdr = GFX.post ? 1 : 0; // with the HDR pipeline, lights go brighter than white and bloom
  WORLD.bmat.emissiveIntensity = n * (1.05 + 2.1 * hdr);
  WORLD.lmat.color.setRGB(lerp(0.47, 1, n), lerp(0.47, 0.95, n), lerp(0.4, 0.8, n)).multiplyScalar(1 + n * 4 * hdr);
  LIGHTMAT.color.setScalar(1 + n * 2.6 * hdr);
  BD.signMat.emissiveIntensity = n * (0.4 + 0.45 * hdr);
  for (const sg2 of signs) sg2.material.color.setScalar(1 + (sg2.userData.glow ? n * 2.2 * hdr : 0));
  PKMAT.token.color.setHex(0xff9f1c).multiplyScalar(1 + 1.2 * hdr); PKMAT.ring.color.setHex(0xffd23f).multiplyScalar(1 + 0.8 * hdr); // pickups glow day and night
  WORLD.pmat.opacity = n;
  const v = player.vehicle;
  if (v && n > 0.2 && !v.wreck) {
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    headlight.intensity = n * 2.2;
    headlight.position.set(v.x + fx * v.t.L * 0.5, v.y + 0.9, v.z + fz * v.t.L * 0.5);
    headlight.target.position.set(v.x + fx * 22, v.y, v.z + fz * 22);
  } else headlight.intensity = 0;
  const blink = Math.floor(GAME.time * 6) % 2;
  for (const o of vehicles) if (o.m.sirens) { o.m.sirens[0].material = o.siren && blink ? SIREN_ON_R : SIREN_R; o.m.sirens[1].material = o.siren && !blink ? SIREN_ON_B : SIREN_B; }
  applyWeatherLook();
  gfxFrame();
}
function stepGame(dt) {
  GAME.time += dt;
  world.hour = (world.hour + dt / 40) % 24;
  for (let i = GAME.timers.length - 1; i >= 0; i--) if (GAME.timers[i].t <= GAME.time) { const t = GAME.timers[i]; GAME.timers.splice(i, 1); t.fn(); }
  const inp = readInput();
  updateWheel();
  handleActions();
  updatePlayer(dt, inp);
  const sub = dt > 1 / 45 ? 2 : 1;
  for (let k = 0; k < sub; k++) updateVehicles(dt / sub);
  if (player.vehicle) { const v = player.vehicle; player.x = v.x; player.z = v.z; player.y = v.y; }
  for (let i = peds.length - 1; i >= 0; i--) { const p = peds[i]; if (p.state !== 'gone') pedAI(p, dt); }
  updatePolice(dt);
  updateLife(dt);
  spawner(dt);
  updateMissions(dt);
  taxi.update(dt); vigil.update(dt);
  boat.update(dt);
  updatePickups(dt); updateGrenades(dt); updateShells(dt); updateLamps(dt); updateShops(dt); updateTrees(dt); updateJewels(dt);
  updateWeather(dt);
  FX.update(dt); updateTracers(dt);
  updateCamera(dt);
  updateSky(player);
  nightLights();
  WORLD.wtex.offset.x += dt * 0.004; WORLD.wtex.offset.y += dt * 0.002;
  updateAudio(dt);
  hud.update(dt);
  drawMinimap(dt);
  if (player.y < -20) respawnAt(INTRO_SPOT[0], INTRO_SPOT[1], -Math.PI / 2);
}
let titleT = 0;
function stepTitle(dt) {
  titleT += dt; GAME.time += dt;
  world.hour = 18.35;
  const cx = CITY + 70 + Math.sin(titleT * 0.05) * 15, cz = CITY / 2 + 40 + Math.sin(titleT * 0.04) * 150;
  camera.position.set(cx, 34 + Math.sin(titleT * 0.07) * 6, cz);
  camera.lookAt(CITY * 0.42, 30, CITY * 0.48 + Math.sin(titleT * 0.04) * 60);
  if (camera.fov !== 58) { camera.fov = 58; camera.updateProjectionMatrix(); }
  player.x = cx - 120; player.z = cz; player.y = 0;
  updateVehicles(Math.min(dt, 1 / 30));
  for (let i = peds.length - 1; i >= 0; i--) { const p = peds[i]; if (p.state !== 'gone') pedAI(p, dt); }
  spawner(dt);
  boat.update(dt);
  FX.update(dt); updateWeather(dt); updateSpeech(dt);
  updateSky({ x: cx - 140, z: cz });
  nightLights();
  WORLD.wtex.offset.x += dt * 0.004;
}
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
  gfxAuto(dt);
  try {
    readPad();
    if (GAME.state === 'title') { if (pressed.has('padA') && $('settings').hidden && $('keysdlg').hidden) (loadSave() ? $('b-cont') : $('b-play')).click(); pressed.clear(); stepTitle(dt); }
    else if (GAME.state === 'intro') { stepIntro(dt); pressed.clear(); }
    else {
      if (GAME.state === 'shop') { if (pressed.has('pause') || pressed.has('enter')) closeShop(); }
      else if (pressed.has('pause') || pressed.has('map')) { closeWheel(false); togglePause(); }
      if (GAME.state === 'play') stepGame(wheel.open ? dt * 0.25 : dt);
      pressed.clear();
    }
    sendPresence(dt); updateGhosts(dt);
    renderFrame();
  } catch (e) { console.error(e); GAME.err = (GAME.err || 0) + 1; }
}

// main menu: what Continue picks up, and who is on the island right now
function renderTitle() {
  const s = loadSave(), n = ghosts.count;
  $('b-cont').hidden = !s;
  if (s) $('contsub').textContent = `$${Math.floor(s.money).toLocaleString('en-US')} \u00b7 ${storyOf(s)} of ${STORY.length} jobs done`;
  $('b-online').classList.toggle('live', ghosts.on && n > 0);
  $('onlinesub').textContent = !ghosts.on ? 'Share the island with everyone playing now' : n ? `${n} player${n === 1 ? ' is' : 's are'} on the island now` : 'Nobody else is here yet. Be the first';
}
// ---------- boot ----------
function boot(hotData) {
  GAME.hot = hotData || null;
  WORLD = buildWorld();
  TOKENS.push(...TOKEN_EXTRA);
  for (const b of pedBlocks) pedBlockSet.add(b[0] + ',' + b[1]);
  renderMap();
  player.m = charMesh(HEROES.ray.look); player.m.heroId = 'ray'; scene.add(player.m.g); player.m.g.visible = false; player.dead = true;
  placeContacts();
  initSettings();
  renderTitle();
  $('b-play').onclick = () => { setOnline(false); startGame(false); };
  $('b-cont').onclick = () => { setOnline(false); startGame(true); };
  $('b-online').onclick = () => { setOnline(true); startGame(!!loadSave()); };
  $('b-keys').onclick = () => { $('keysdlg').hidden = false; $('b-kdone').focus(); };
  $('b-kdone').onclick = () => { $('keysdlg').hidden = true; $('b-keys').focus(); };
  $('keysdlg').addEventListener('keydown', e => { if (e.key === 'Escape') $('b-kdone').click(); });
  $('keysdlg').addEventListener('click', e => { if (e.target.id === 'keysdlg') $('b-kdone').click(); });
  $('b-resume').onclick = () => togglePause();
  $('b-quit').onclick = () => toTitle();
  $('b-skip').onclick = () => finishIntro();
  initWheelTouch(); initChat();
  startOnline();
  // warm the title scene
  for (let k = 0; k < 40; k++) spawner(0.25);
  requestAnimationFrame(frame);
}
const fontsReady = (document.fonts && document.fonts.load) ? Promise.race([Promise.all([document.fonts.load('40px Bungee'), document.fonts.load('800 20px "Barlow Semi Condensed"')]), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve();
fontsReady.catch(() => { }).then(() => {
  boot({});
});
