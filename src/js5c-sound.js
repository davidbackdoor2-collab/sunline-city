// ---------- sound: real recordings (js0-sounds.js) placed in the world. Only the radio, chimes and beeps are generated ----------
const AU = { ctx: null, muted: false, buf: {}, loops: {}, gate: {}, live: 0, scan: 0, eng: [], amb: null };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    AU.ctx = ctx;
    AU.master = ctx.createGain(); AU.master.gain.value = AU.muted ? 0 : 0.8;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.18; // a street full of noise stays under the limit
    AU.master.connect(lim); lim.connect(ctx.destination);
    AU.sfx = ctx.createGain(); AU.sfx.gain.value = 0.9; AU.sfx.connect(AU.master);
    AU.world = ctx.createGain(); AU.world.gain.value = 1; AU.world.connect(AU.sfx);
    AU.radio = ctx.createGain(); AU.radio.gain.value = 0; AU.radio.connect(AU.master);
    const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    AU.noise = AU.buf.noise = nb;
    for (const n in SND_DATA) {
      const s = atob(SND_DATA[n]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
      ctx.decodeAudioData(a.buffer, b => { AU.buf[n] = b; }, e => console.error('sound ' + n, e));
      delete SND_DATA[n]; // the text copy is not needed any more
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else if (GAME.state !== 'paused') ctx.resume(); });
  } catch (e) { AU.ctx = null; }
}
function setMuted(m) { AU.muted = m; if (AU.master) AU.master.gain.value = m ? 0 : 0.8; }
// how something at x, z sounds from the camera: volume, left-right, how dull, and how late
const _ear = new THREE.Vector3();
function hear(x, z, range) {
  if (x == null) return { g: 1, pan: 0, lp: 20000, late: 0 };
  const dx = x - camera.position.x, dz = z - camera.position.z, d = Math.hypot(dx, dz), near = range / 7;
  _ear.setFromMatrixColumn(camera.matrixWorld, 0);
  return { g: clamp(1 - d / range, 0, 1) * near / (near + Math.max(0, d - 5)), pan: clamp((dx * _ear.x + dz * _ear.z) / (d + 4), -1, 1) * 0.75, lp: Math.max(500, 20000 * Math.exp(-d / (range * 0.32))), late: d / 340 };
}
// play one recording. o: range (m), rate, dur (cut short), wait (s)
function snd(name, x, z, gain, o = {}) {
  const ctx = AU.ctx, b = AU.buf[name]; if (!b) return;
  const h = hear(x, z, o.range || 90), g0 = gain * h.g; if (g0 < 0.004 || AU.live > 48 && g0 < 0.3) return;
  const t = ctx.currentTime + h.late + (o.wait || 0), s = ctx.createBufferSource(), g = ctx.createGain(), rate = (o.rate || 1) * rand(0.96, 1.04), len = Math.min(o.dur || 99, b.duration / rate);
  s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(g0, t); if (o.dur) g.gain.setTargetAtTime(0, t + len * 0.55, len * 0.12);
  let n = s; const lp = Math.min(h.lp, o.lp || 20000);
  if (lp < 16000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.3; n.connect(f); n = f; }
  if (h.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = h.pan; n.connect(p); n = p; }
  n.connect(g); g.connect(AU.world); s.start(t); s.stop(t + len); AU.live++; s.onended = () => { AU.live--; g.disconnect(); };
}
// true if `key` has not made a sound for `sec`: stops a scrape along a wall becoming fifty crashes
function spaced(key, sec) { const t = AU.ctx ? AU.ctx.currentTime : 0; if (!AU.ctx || t < (AU.gate[key] || 0)) return false; AU.gate[key] = t + sec; return true; }
function glide(p, v, tc) {
  if (!isFinite(v)) { if (!AU.bad) { AU.bad = true; console.error('sound: bad value'); } return; } // never let a sound stop the game
  if (p._v !== undefined && Math.abs(v - p._v) <= Math.abs(p._v) * 0.015) return; p._v = v; p.setTargetAtTime(v, AU.ctx.currentTime, tc || 0.06);
}
// a sound that keeps going: call every frame with the volume it should have now
function loopAt(key, name, gain, rate, h) {
  let L = AU.loops[key]; const ctx = AU.ctx;
  if (L && (L.name !== name || gain < 0.002)) { L.g.gain.cancelScheduledValues(ctx.currentTime); L.g.gain.setTargetAtTime(0, ctx.currentTime, 0.06); L.s.stop(ctx.currentTime + 0.4); delete AU.loops[key]; L = null; }
  if (gain < 0.002 || !AU.buf[name]) return;
  if (!L) {
    L = AU.loops[key] = { name, s: ctx.createBufferSource(), f: ctx.createBiquadFilter(), g: ctx.createGain(), p: ctx.createStereoPanner ? ctx.createStereoPanner() : null };
    L.s.buffer = AU.buf[name]; L.s.loop = true; const P = SND_LOOP[name];
    if (P) { L.s.loopStart = 0.07; L.s.loopEnd = 0.07 + P; }
    L.s.playbackRate.value = rate || 1; L.f.type = 'lowpass'; L.f.Q.value = 0.3; L.f.frequency.value = 20000; L.g.gain.value = 0;
    L.s.connect(L.f); L.f.connect(L.g); if (L.p) { L.g.connect(L.p); L.p.connect(AU.world); } else L.g.connect(AU.world);
    const o = L; L.s.onended = () => (o.p || o.g).disconnect(); L.s.start(0, 0.07 + Math.random() * (P || 0.5));
  }
  L.seen = AU.frame; glide(L.g.gain, gain); glide(L.s.playbackRate, rate || 1, 0.04);
  if (h) { glide(L.f.frequency, h.lp); if (L.p) glide(L.p.pan, h.pan); }
}
// generated tones: radio music, chimes and beeps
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
const SHOT = { smg: ['smg', 0.7], shotgun: ['shotgun', 1], rifle: ['rifle', 0.85], dmr: ['dmr', 0.95], sniper: ['sniper', 1.1], lmg: ['rifle', 0.95, 0.86], minigun: ['rifle', 0.6, 1.12, 0.3], revolver: ['revolver', 1] };
const sfx = {
  crash(x, z, a) {
    if (!spaced(a > 0.5 ? 'crash' : 'bump', a > 0.5 ? 0.12 : 0.16)) return;
    if (a < 0.3) { snd(pick(['bump1', 'bump2']), x, z, 0.35 + a * 1.4, { range: 90 }); return; }
    snd(a > 0.6 ? pick(['crash1', 'crash3']) : 'crash2', x, z, 0.45 + a * 0.75, { range: 190, rate: 1.1 - a * 0.15 });
    snd('bump1', x, z, 0.4 + a * 0.6, { range: 150, rate: 0.72 });
    if (a > 0.7) snd('glass2', x, z, 0.35, { range: 90, wait: 0.05 });
  },
  shot(x, z, a, id) {
    const [n, g, rate, dur] = SHOT[id] || ['pistol', 0.75];
    snd(n, x, z, g * clamp(0.75 + (a || 1) * 0.65, 0.9, 1.9), { range: 300, rate, dur });
    if (id === 'shotgun' && hear(x, z, 40).g > 0.3) snd('rack', x, z, 0.4, { range: 30, wait: 0.34 });
  },
  backfire(x, z) { snd('shotgun', x, z, 0.4, { range: 110, rate: 1.35, dur: 0.16, lp: 2600 }); snd('smg', x, z, 0.25, { range: 90, rate: 0.7, dur: 0.12, wait: 0.09, lp: 2200 }); },
  tick(x, z) { snd('click', x, z, 0.3, { range: 25 }); },
  clang(x, z, a) { snd('pole', x, z, 0.8 * (a || 1), { range: 120 }); snd('clang', x, z, 0.45 * (a || 1), { range: 110, wait: 0.03 }); },
  punch(x, z) { snd('punch', x, z, 0.8, { range: 35 }); },
  whoosh() { snd('whoosh', null, null, 0.3); },
  thud(x, z) { snd(pick(['body1', 'body2']), x, z, 0.8, { range: 60, rate: 0.9 }); snd('bump2', x, z, 0.4, { range: 60, rate: 0.7, lp: 900 }); },
  body(x, z, a) { const g = clamp(0.25 + a, 0.3, 1.1); snd(pick(['body1', 'body2', 'body3']), x, z, g, { range: 60, rate: 1.05 - g * 0.15 }); if (a > 0.7) snd('bump2', x, z, 0.4, { range: 60, rate: 0.6, lp: 700 }); },
  splash(x, z, a) { if (spaced('splash', 0.35)) snd('splash', x, z, clamp(0.25 + a * 0.6, 0.3, 1), { range: 80 }); },
  step(x, z, hard, a) { snd((hard ? 'step' : 'dirt') + (1 + (Math.random() * (hard ? 4 : 3) | 0)), x, z, a, { range: 26 }); },
  door(x, z, v) { if (v && (v.t.bike || v.t.ski)) return; snd('doorO', x, z, 0.55, { range: 40 }); snd('doorC', x, z, 0.7, { range: 45, wait: 0.55 }); },
  boom(x, z) {
    if (!spaced('boom', 0.06)) return;
    const h = hear(x, z, 420).g; snd('boom', x, z, 1.25, { range: 420, rate: rand(0.88, 1.05) }); snd('boom2', x, z, 0.8, { range: 420, rate: 0.85, wait: 0.05 }); if (h > 0.3) snd('crash3', x, z, 0.4, { range: 160, wait: 0.25, rate: 0.8 });
  },
  horn(x, z, own) { if (own) { if (spaced('horn', 0.3)) snd('horn1', null, null, 0.5); } else snd('horn2', x, z, 0.5, { range: 110, rate: rand(0.85, 1.2), dur: rand(0.35, 0.85) }); },
  chime(k) { const base = [880, 660, 784, 523][k] || 880; [0, 0.09, 0.18].forEach((d, i) => tone(base * [1, 1.25, 1.5][i], 0.35, 'triangle', 0.14, null, AU.ctx && AU.ctx.currentTime + d)); },
  beep(k) { tone(k === 1 ? 1320 : k === 2 ? 220 : 880, k === 2 ? 0.6 : 0.18, k === 2 ? 'sawtooth' : 'square', 0.1); },
  yell(c) { if (!spaced('yell', 0.5)) return; snd(c.m && c.m.fem ? 'scrF' : pick(['scrM1', 'scrM2', 'scrM3']), c.x, c.z, 0.6, { range: 90, rate: rand(0.93, 1.1) }); },
  sirenStart() { },
  glass(x, z) { snd('glass1', x, z, 0.8, { range: 90 }); snd('glass2', x, z, 0.5, { range: 90, wait: 0.12 }); },
  crack(x, z) { snd('snap', x, z, 0.8, { range: 110 }); snd('wood', x, z, 0.8, { range: 110, wait: 0.12, rate: 0.8 }); },
  thunder(a) { snd(pick(['thunder1', 'thunder2']), null, null, 0.35 + a * 0.55, { rate: 0.95, lp: 1500 + a * 9000 }); },
  rocket(x, z) { snd('rpg', x, z, 1, { range: 260 }); },
  cannon(x, z) { snd('cannon', x, z, 1.2, { range: 420 }); snd('boom', x, z, 0.6, { range: 420, rate: 1.15 }); },
  alarm() { for (let k = 0; k < 4; k++) snd('bell', null, null, 0.28, { wait: k }); }
};
// engines: recordings at low, middle and high revs with the firing rate each was measured at, blended and re-pitched to the revs we want
const ENGINES = {
  car: { idle: 27, top: 185, set: [['carL', 26.7], ['carM', 88], ['revH', 153]] },
  v8: { idle: 46, top: 300, set: [['v8L', 47], ['v8M', 98], ['v8H', 241]] },
  bike: { idle: 38, top: 310, set: [['bikeL', 37], ['bikeM', 111], ['bikeH', 193]] },
  diesel: { idle: 29, top: 105, set: [['dieL', 30.5], ['revH', 153]] }
};
const GEARING = [0.17, 0.31, 0.47, 0.65, 0.84, 1.08];
function engineKind(t) { return t.bike || t.ski ? 'bike' : ['bus', 'box', 'army', 'armored'].includes(t.body) ? 'diesel' : ['sports', 'muscle', 'police', 'fed'].includes(t.body) ? 'v8' : 'car'; }
function engineRevs(v, dt) { // 0 idle to 1 red line, through the gears
  const s = v.t.ski ? Math.hypot(v.vx, v.vz) : Math.abs(v.vf || 0), thr = Math.abs(v.thr || 0), u = s / v.t.top; let g = v.gear || 0;
  if (v.t.ski) { v.revs = lerp(v.revs || 0, 0.25 * u + thr * 0.6, Math.min(1, dt * 5)); return v.revs; }
  if (g < 5 && u > GEARING[g] * (0.66 + 0.32 * thr)) { v.gear = ++g; v.shift = 0.16; } else if (g > 0 && u < GEARING[g - 1] * 0.55) v.gear = --g;
  v.shift = Math.max(0, (v.shift || 0) - dt);
  const spin = g === 0 ? thr * 0.4 * (1 - u / GEARING[0]) : 0; // the clutch slips when pulling away
  v.revs = lerp(v.revs || 0, clamp(Math.max(spin, u / GEARING[g]) - (v.shift > 0 ? 0.12 : 0), 0, 1), Math.min(1, dt * (v.shift > 0 ? 16 : 9))); return v.revs;
}
function engineSound(k, v, dt, vol) {
  const own = v === player.vehicle, E = ENGINES[engineKind(v.t)], r = engineRevs(v, dt), h = own ? { g: 1, pan: 0, lp: 20000 } : hear(v.x, v.z, 85), thr = v.shift > 0 ? 0 : Math.abs(v.thr || 0);
  const f = (E.idle + (E.top - E.idle) * r) * (own ? 1 : doppler(v)), S = E.set, load = 0.5 + thr * 0.5; let i = 0; while (i < S.length - 2 && f > S[i + 1][1]) i++;
  const b = smooth(0.15, 0.85, Math.log(f / S[i][1]) / Math.log(S[i + 1][1] / S[i][1])), out = vol * h.g * (0.42 + 0.58 * r) * load;
  h.lp = Math.min(h.lp, (v.t.ski ? 1500 : 2600) + r * 5000 + thr * 9000); // the note opens up under power
  S.forEach(([n, f0], j) => loopAt(k + j, n, j === i ? out * Math.cos(b * Math.PI / 2) : j === i + 1 ? out * Math.sin(b * Math.PI / 2) : 0, f / f0, h));
}
function doppler(o) { // pitch rises as it comes at you and falls as it leaves
  const L = player.vehicle || player, dx = camera.position.x - o.x, dz = camera.position.z - o.z, d = Math.hypot(dx, dz) || 1;
  return clamp(340 / (340 - (((o.vx || 0) - (L.vx || 0)) * dx + ((o.vz || 0) - (L.vz || 0)) * dz) / d), 0.75, 1.35);
}
function groundKind(x, z) { let k = 'road'; for (const r of mapRects) if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) k = r[4]; return k; }
const SOFT = { park: 1, sand: 1, scrub: 1 };
// a foot comes down twice in every walking cycle
function footfall(c, before, sp) {
  if (Math.floor(before / Math.PI + 0.5) === Math.floor(c.phase / Math.PI + 0.5) || !AU.ctx || Math.abs(c.x - camera.position.x) > 24 || Math.abs(c.z - camera.position.z) > 24) return;
  sfx.step(c.x, c.z, c.y > heightAt(c.x, c.z) + 0.5 || !SOFT[groundKind(c.x, c.z)], (c.isPlayer ? 0.24 : 0.17) + sp * 0.035);
}
function updateAudio(dt) {
  if (!AU.ctx) return;
  const v = player.vehicle, cx = camera.position.x, cz = camera.position.z, near = (o, r) => d2(o.x, o.z, cx, cz) < r * r;
  AU.frame = (AU.frame || 0) + 1;
  // your own engine and the nearest three others
  if ((AU.scan -= dt) <= 0) {
    AU.scan = 0.25;
    const on = o => o !== player.vehicle && !o.wreck && !o.fallen && !o.t.heli && !o.t.tank && (o.driver || o.hold === false && Math.abs(o.vf) > 2) && near(o, 80);
    const best = vehicles.filter(on).sort((a, b) => d2(a.x, a.z, cx, cz) - d2(b.x, b.z, cx, cz)).slice(0, 3);
    AU.eng = AU.eng.map(o => best.includes(o) ? o : null); while (AU.eng.length < 3) AU.eng.push(null);
    for (const o of best) if (!AU.eng.includes(o)) AU.eng[AU.eng.indexOf(null)] = o; // each car keeps its own voice
    AU.kind = groundKind(player.x, player.z);
  }
  let skid = 0, skidAt = null, scr = 0, scrAt = null;
  const tyres = o => { // sliding sideways, locked up or spinning the wheels
    if (!o || o.wreck || o.t.ski || o.t.tank || o.y > heightAt(o.x, o.z) + 0.3) return;
    const vl = Math.abs(o.vx * -Math.cos(o.h) + o.vz * Math.sin(o.h)), s = Math.abs(o.vf || 0);
    const q = Math.max((vl - 3.2) / 7, o.brk > 0.7 && s > 13 ? 0.35 : 0, o.hb && s > 7 ? 0.45 : 0, o.driver === 'player' && o.t.acc > 19 && o.thr > 0.9 && s < 5 && s > 0.4 ? 0.4 : 0) * (1 - (WEATHER.wet || 0) * 0.75);
    const g = clamp(q, 0, 1) * (o === v ? 1 : hear(o.x, o.z, 85).g); if (g > skid) { skid = g; skidAt = o; }
  };
  if (v && !v.wreck && !v.t.heli && !v.t.tank && !v.flying) engineSound('own', v, dt, 1.5);
  tyres(v);
  AU.eng.forEach((o, i) => { if (o && !o.wreck && o !== v) { engineSound('npc' + i, o, dt, 1.7); tyres(o); } });
  if (skidAt) loopAt('skid', 'skid', skid * 0.9, 0.86 + skid * 0.2, skidAt === v ? null : hear(skidAt.x, skidAt.z, 85));
  // sirens, helicopters, tanks and fires: the closest of each
  const wail = []; let heli = null, tank = null, fire = null;
  const closer = (a, b) => !b || d2(a.x, a.z, cx, cz) < d2(b.x, b.z, cx, cz) ? a : b;
  for (const o of vehicles) {
    if (o.scr > 0) { o.scr -= dt; const g = o === v ? 1 : hear(o.x, o.z, 70).g; if (g > scr) { scr = g; scrAt = o; } }
    if (o.siren && near(o, 260)) wail.push(o);
    if (o.t.heli && o.rotor > 0.05) heli = closer(o, heli);
    if (o.t.tank && !o.wreck && (o.driver || Math.abs(o.vf) > 1)) tank = closer(o, tank);
    if (o.fire > 0) fire = closer(o, fire);
  }
  for (const h of police.helis) heli = closer(h, heli);
  if (scrAt) loopAt('scrape', 'scrape', scr * 0.8, clamp(0.7 + Math.hypot(scrAt.vx, scrAt.vz) * 0.02, 0.7, 1.3), scrAt === v ? null : hear(scrAt.x, scrAt.z, 70));
  wail.sort((a, b) => d2(a.x, a.z, cx, cz) - d2(b.x, b.z, cx, cz)).slice(0, 2).forEach((o, i) => { const h = hear(o.x, o.z, 260); loopAt('siren' + i, 'siren', (o === v ? 0.3 : 0.75) * h.g, (i ? 0.93 : 1) * doppler(o), h); });
  if (heli) { const h = hear(heli.x, heli.z, 230), r = typeof heli.rotor === 'number' ? heli.rotor : 1, own = heli === v; loopAt('heli', 'heli', (own ? 1 : 1.6 * h.g) * r, (0.55 + r * 0.45) * (own ? 1 : doppler(heli)), h); }
  if (tank) { const h = hear(tank.x, tank.z, 120), s = Math.abs(tank.vf); loopAt('tank', 'tank', (tank === v ? 1.5 : 1.8 * h.g) * (0.55 + Math.min(0.45, s * 0.03 + Math.abs(tank.thr || 0) * 0.3)), 0.82 + Math.min(0.4, s * 0.02 + Math.abs(tank.thr || 0) * 0.12), h); }
  if (fire) { const h = hear(fire.x, fire.z, 60); loopAt('fire', 'fire', 1.5 * h.g, 1, h); }
  // the place: city, birds, crickets, sea, wind and rain
  const out = v && !v.t.bike && !v.t.ski ? 0.35 : 1, wet = WEATHER.rain || 0, night = world.night == null ? 0 : world.night, high = clamp(1 - (camera.position.y - 20) / 120, 0.2, 1), day = 1 - night;
  const town = cx > -30 && cx < CITY + 40 ? 1 : 0, green = SOFT[AU.kind] ? 1 : 0.35, shore = Math.min(Math.abs(SHORE - cx), town ? cx + 30 : 25, cz + 30, CITYZ + 30 - cz), dull = { pan: 0, lp: out < 1 ? 1500 : 20000 };
  loopAt('city', 'city', 0.34 * out * high * (0.35 + 0.65 * town) * (0.6 + 0.4 * day), 1, dull);
  loopAt('birds', 'birds', 0.2 * out * high * day * green * (1 - Math.min(1, wet * 1.6)), 1, dull);
  loopAt('crickets', 'crickets', 0.1 * out * high * night * green * (1 - Math.min(1, wet * 1.6)), 1, dull);
  loopAt('waves', 'waves', 0.8 * out * clamp(1 - Math.max(0, shore) / 110, 0, 1) ** 1.5 * high, 1, dull);
  loopAt('rain', 'rain', wet * (out < 1 ? 0.75 : 0.6), 1, dull);
  const fly = player.rd ? Math.hypot(player.rd.v[0].x, player.rd.v[0].y, player.rd.v[0].z) : v ? Math.hypot(v.vx, v.vy || 0, v.vz) : Math.hypot(player.vx, player.vy, player.vz);
  loopAt('wind', 'noise', Math.min(0.2, (fly / 62) ** 2 * (out < 1 ? 0.12 : 0.24)), 0.4, { pan: 0, lp: 350 + fly * 14 });
  if (player.rd && player.rd.slide > 1.2) loopAt('slide', 'scrape', Math.min(0.5, player.rd.slide * 0.045), 0.55, { pan: 0, lp: 1300 });
  for (const k in AU.loops) if (AU.loops[k].seen !== AU.frame) loopAt(k, AU.loops[k].name, 0); // whatever nobody asked for this frame stops
  if (v || AU.radio.gain.value > 0.001) radio.tick();
}
