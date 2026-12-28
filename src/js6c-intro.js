// ---------- the opening: in from the sea, past Rosa's Diner, and off the bus ----------
// Plays on New game only. Skip with the button, Esc or Enter.
const INTRO = { on: false, t: 0, bus: null, bz: 0, left: false, cards: {}, look: new THREE.Vector3(), cine: { p: new THREE.Vector3(), q: new THREE.Quaternion() } };
const INTRO_BUS = { x: CITY + LANE, stopZ: PIERZ + 26 };
const INTRO_DOOR = [INTRO_BUS.x + 1.85, INTRO_BUS.stopZ - 4.2];
const INTRO_SPOT = [CITY + HR + 1.4, INTRO_BUS.stopZ - 4.4];
const INTRO_END = 19.2, INTRO_STOPPED = 14.9, INTRO_LEAVE = 16.7, INTRO_BLEND = 17.5;
const INTRO_CARDS = [['ic1', 0.7, 4.9], ['ic2', 6.3, 10.0], ['ic3', 11.3, 15.4]];
const _iv = new THREE.Vector3();
const iease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

function startIntro() {
  INTRO.on = true; INTRO.t = 0; INTRO.bus = null; INTRO.left = false; INTRO.cards = {}; INTRO.shot3 = false; pressed.clear();
  world.hour = 17.1; setWeather('clear', true);
  GAME.state = 'intro';
  $('hud').hidden = true; $('touch').hidden = true;
  const el = $('intro'); el.hidden = false; el.classList.remove('bars');
  for (const [id] of INTRO_CARDS) $(id).classList.remove('on');
  $('ifade').classList.remove('on');
  $('ic3n').textContent = (HEROES[settings.hero] || HEROES.ray).name;
  requestAnimationFrame(() => el.classList.add('bars'));
  // hide the hero until the bus doors open
  player.m.g.visible = false; player.vx = player.vz = 0;
  INTRO.look.set(CITY * 0.62, 20, PIERZ + 40);
}

function introBus() {
  // keep the bus lane clear, then send the Metro Liner down the beach road
  for (let i = vehicles.length - 1; i >= 0; i--) {
    const v = vehicles[i];
    if (v.persist || v.driver === 'player' || v.hold) continue;
    if (Math.abs(v.x - CITY) < 14 && v.z > INTRO_BUS.stopZ - 70 && v.z < INTRO_BUS.stopZ + 160) removeVehicle(v);
  }
  INTRO.bz = INTRO_BUS.stopZ + 98;
  const b = spawnVehicle('bus', INTRO_BUS.x, INTRO.bz, Math.PI, 0xff5b3a);
  b.driver = 'script'; b.hold = false; b.vf = 13;
  INTRO.bus = b;
}

function driveIntroBus(dt) {
  const b = INTRO.bus;
  if (!b || INTRO.left || !vehicles.includes(b)) return;
  const d = INTRO.bz - INTRO_BUS.stopZ;
  const v = d > 0.05 ? Math.min(13, Math.sqrt(2 * 2.9 * d)) : 0;
  INTRO.bz = Math.max(INTRO_BUS.stopZ, INTRO.bz - v * dt);
  b.x = INTRO_BUS.x; b.z = INTRO.bz; b.h = Math.PI; b.av = 0;
  b.vf = v; b.vx = 0; b.vz = -v; b.steerIn = 0; b.thr = 0; b.brk = v < 0.5 ? 1 : 0;
}

function releaseIntroBus() {
  const b = INTRO.bus; INTRO.left = true;
  if (!b || !vehicles.includes(b) || b.driver !== 'script') return;
  b.driver = 'ai'; b.hold = false;
  b.ai = Object.assign(newTrafficAI(N, Math.min(NZ, Math.ceil(b.z / P)), Math.PI), { cruise: 11 });
}

function introWalk(dt) {
  if (!player.m.g.visible) {
    player.x = INTRO_DOOR[0]; player.z = INTRO_DOOR[1]; player.y = floorAt(player.x, player.z, 2);
    player.h = Math.PI / 2; player.phase = 0; player.m.g.visible = true;
  }
  const dx = INTRO_SPOT[0] - player.x, dz = INTRO_SPOT[1] - player.z, d = Math.hypot(dx, dz);
  if (d > 0.08) {
    const sp = Math.min(1.75, d * 3);
    player.vx = dx / d * sp; player.vz = dz / d * sp;
    player.x += player.vx * dt; player.z += player.vz * dt;
    player.h += angDiff(player.h, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
  } else {
    player.vx = player.vz = 0;
    player.h += angDiff(player.h, -Math.PI / 2) * Math.min(1, dt * 3.5); // turn to face the street as the bus pulls away
  }
  player.y = floorAt(player.x, player.z, player.y + 1); player.state = 'walk';
  animChar(player, dt);
}

function introShot(T) {
  let a, b, la, lb, u;
  if (T < 5.6) { // over the water toward the skyline
    u = T / 5.6;
    a = [SHORE + 430, 7, PIERZ + 140]; b = [SHORE + 150, 34, PIERZ + 30];
    la = [CITY * 0.62, 20, PIERZ + 40]; lb = [CITY * 0.5, 38, PIERZ - 40];
  } else if (T < 10.6) { // Rosa's Diner from the street
    u = (T - 5.6) / 5;
    a = [700, 3.4, 494]; b = [748, 5.2, 491];
    la = [718, 4.2, 516]; lb = [730, 4.4, 516];
  } else { // the bus stop on the beach road
    u = (T - 10.6) / 6.9;
    const e = iease(u), first = !INTRO.shot3; INTRO.shot3 = true;
    camera.position.set(lerp(CITY + HR + 3.5, CITY + HR + 5.8, e), lerp(1.7, 2.6, e), lerp(INTRO_BUS.stopZ - 18, INTRO_BUS.stopZ - 12.5, e));
    const b2 = INTRO.bus;
    if (T < INTRO_STOPPED && b2) _iv.set(b2.x, 2.2, b2.z - 4); else _iv.set(player.x, 1.3, player.z);
    if (first) INTRO.look.copy(_iv); else INTRO.look.lerp(_iv, Math.min(1, 0.06 + (T > INTRO_STOPPED ? 0.05 : 0.1)));
    camera.lookAt(INTRO.look);
    return;
  }
  const e = iease(u);
  camera.position.set(lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e));
  INTRO.look.set(lerp(la[0], lb[0], e), lerp(la[1], lb[1], e), lerp(la[2], lb[2], e));
  camera.lookAt(INTRO.look);
}

function stepIntro(dt) {
  if (!INTRO.on) return;
  if (INTRO.t > 0.6 && (pressed.has('pause') || pressed.has('enter') || pressed.has('padA') || pressed.has('padStart'))) { finishIntro(); return; }
  const T = INTRO.t += dt; GAME.time += dt;
  world.hour = 17.1 + T / 40;
  if (!INTRO.bus && T > 5.2) introBus();
  updateVehicles(Math.min(dt, 1 / 30));
  driveIntroBus(Math.min(dt, 1 / 30));
  for (let i = peds.length - 1; i >= 0; i--) { const p = peds[i]; if (p.state !== 'gone') pedAI(p, dt); }
  spawner(dt);
  boat.update(dt);
  FX.update(dt); updateWeather(dt); updateSpeech(dt);
  if (T > INTRO_STOPPED) introWalk(dt);
  updateAudio(dt);
  if (T > INTRO_LEAVE && !INTRO.left) releaseIntroBus();
  // cuts: a quick dip to black between shots
  const dip = (T > 5.3 && T < 5.62) || (T > 10.3 && T < 10.62);
  $('ifade').classList.toggle('on', dip);
  // camera, then a hand-off into the normal follow camera
  if (camera.fov !== 52) { camera.fov = 52; camera.updateProjectionMatrix(); }
  introShot(T);
  if (T > INTRO_BLEND) {
    const s = iease((T - INTRO_BLEND) / (INTRO_END - INTRO_BLEND - 0.2));
    INTRO.cine.p.copy(camera.position); INTRO.cine.q.copy(camera.quaternion);
    cam.yaw = -Math.PI / 2; cam.pitch = 0.2; cam.curDist = 4.6; cam.fov = 62;
    updateCamera(dt);
    camera.position.lerpVectors(INTRO.cine.p, camera.position, s);
    camera.quaternion.slerpQuaternions ? camera.quaternion.slerpQuaternions(INTRO.cine.q, camera.quaternion.clone(), s) : THREE.Quaternion.slerp(INTRO.cine.q, camera.quaternion.clone(), camera.quaternion, s);
    camera.fov = lerp(52, 62, s); camera.updateProjectionMatrix();
    if (T > INTRO_BLEND + 0.2) $('intro').classList.remove('bars');
  }
  for (const [id, t0, t1] of INTRO_CARDS) { const on = T > t0 && T < t1; if (INTRO.cards[id] !== on) { INTRO.cards[id] = on; $(id).classList.toggle('on', on); } }
  camera.getWorldDirection(_iv);
  updateSky({ x: camera.position.x + _iv.x * 60, z: camera.position.z + _iv.z * 60 });
  nightLights();
  WORLD.wtex.offset.x += dt * 0.004;
  if (T >= INTRO_END) finishIntro();
}

function finishIntro() {
  if (!INTRO.on) return;
  INTRO.on = false;
  const el = $('intro'); el.hidden = true; el.classList.remove('bars');
  for (const [id] of INTRO_CARDS) $(id).classList.remove('on');
  $('ifade').classList.remove('on');
  if (INTRO.bus && !INTRO.left) {
    if (INTRO.bus.driver === 'script') { INTRO.bz = INTRO_BUS.stopZ; driveIntroBus(0); }
    releaseIntroBus();
  }
  respawnAt(INTRO_SPOT[0], INTRO_SPOT[1], -Math.PI / 2);
  camera.fov = cam.fov = 62; camera.updateProjectionMatrix();
  enterPlay(true);
}
