'use strict';
// ---------- utilities ----------
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[Math.floor(Math.random() * a.length)];
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
const d2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; };
let _seed = 20261130;
const srand = () => (_seed = _seed * 16807 % 2147483647) / 2147483647;
const spick = a => a[Math.floor(srand() * a.length)];
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// iPadOS reports itself as a Mac, so look at touch points rather than the user agent
const TOUCH_DEVICE = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
const AUTO_TOUCH = TOUCH_DEVICE && (matchMedia('(pointer: coarse)').matches || !matchMedia('(pointer: fine)').matches);
const IS_TOUCH = AUTO_TOUCH; // performance hints only; the controls follow TOUCH_UI
let TOUCH_UI = AUTO_TOUCH;
if (TOUCH_UI) document.body.classList.add('touch');

// ---------- renderer ----------
// soft sun shadows (High and Ultra): find what blocks the sun, then blur by how far away it is, so shadows are crisp where
// things touch and soft further out. A light with shadow.radius <= 1.5 keeps three.js's plain filter
{
  const K = 'shadowmap_pars_fragment', A = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', Z = '#elif defined( SHADOWMAP_TYPE_VSM )', F = 'float getShadow(';
  const s = THREE.ShaderChunk[K];
  if ([A, Z, F].every(q => s.split(q).length === 2)) THREE.ShaderChunk[K] = s.replace(F, `float softShadow( sampler2D map, float texel, float search, vec3 sc ) {
    float a = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853, avg = 0.0, n = 0.0, lit = 0.0;
    for ( int i = 0; i < 12; i ++ ) {
      float t = a + float( i ) * 2.3999632, d = unpackRGBAToDepth( texture2D( map, sc.xy + vec2( cos( t ), sin( t ) ) * sqrt( ( float( i ) + 0.5 ) / 12.0 ) * search ) );
      if ( d < sc.z ) { avg += d; n += 1.0; }
    }
    if ( n < 0.5 ) return 1.0;
    if ( n > 11.5 ) return 0.0;
    float pen = clamp( ( sc.z - avg / n ) * 0.09, 1.3 * texel, search );
    for ( int i = 0; i < 16; i ++ ) {
      float t = a + float( i ) * 2.3999632;
      lit += step( sc.z, unpackRGBAToDepth( texture2D( map, sc.xy + vec2( cos( t ), sin( t ) ) * sqrt( ( float( i ) + 0.5 ) / 16.0 ) * pen ) ) );
    }
    return lit / 16.0;
  }
  ` + F).replace(A, A + '\n if ( shadowRadius > 1.5 ) { shadow = softShadow( shadowMap, 1.0 / shadowMapSize.x, shadowRadius / shadowMapSize.x, shadowCoord.xyz ); } else {').replace(Z, '}\n' + Z);
}
const renderer = new THREE.WebGLRenderer({ antialias: !IS_TOUCH, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_TOUCH ? 1.5 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);
renderer.domElement.tabIndex = 0;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.25, 2300);
scene.fog = new THREE.Fog(0x88aacc, 170, 820);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// ---------- lights & sky ----------
const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x6b5a48, 0.65);
scene.add(hemi);
const amb = new THREE.AmbientLight(0xffffff, 0.22);
scene.add(amb);
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(IS_TOUCH ? 1024 : 2048, IS_TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 700 });
sun.shadow.bias = -0.0006;
scene.add(sun); scene.add(sun.target);
const SKY_FS = `uniform vec3 top; uniform vec3 hor; uniform vec3 sunC; uniform vec3 sunDir; uniform float time; uniform float night; uniform float clouds; uniform float overcast; uniform float flash; uniform float rainbow;
varying vec3 vD;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; } return v; }
void main(){
  vec3 d = normalize(vD); float y = d.y, day = 1.0 - night;
  vec3 c = mix(hor, top, pow(smoothstep(-0.02, 0.55, y), 0.75));
  vec3 sd = normalize(sunDir); float s = max(dot(d, sd), 0.0), clear = 1.0 - overcast * 0.96;
  c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))) * vec3(0.9, 0.95, 1.0) * mix(0.78, 1.0, night), overcast * 0.85);
  c += sunC * pow(s, 6.0) * 0.2 * (1.0 - smoothstep(-0.05, 0.6, y)) * day * clear;
  c += sunC * pow(s, 220.0) * 1.5 * day * clear;
  c += sunC * smoothstep(0.99955, 0.99975, s) * 22.0 * day * clear;
  c += vec3(0.85, 0.9, 1.0) * smoothstep(0.9992, 0.9995, s) * 1.8 * night * clear;
  if (rainbow > 0.001 && y > -0.02) { float ra = acos(clamp(dot(d, -sd), -1.0, 1.0)); float u = (ra - 0.705) / 0.05; float band = smoothstep(0.0, 0.15, u) * smoothstep(1.0, 0.85, u);
    vec3 rb = clamp(abs(fract(vec3(u * 0.8) + vec3(0.0, 0.333, 0.667)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); c += rb * band * rainbow * 0.22 * day * smoothstep(-0.02, 0.15, y); }
  if (clouds > 0.5 && y > 0.0) {
    vec2 uv = d.xz / (y + 0.08) * 0.9 + vec2(time * 0.006, time * 0.002);
    float n = fbm(uv), cov = smoothstep(0.52 - overcast * 0.42, 0.8 - overcast * 0.3, n) * smoothstep(0.0, 0.18, y), shd = fbm(uv + sd.xz * 0.06);
    vec3 lit = mix(vec3(1.0, 0.99, 0.97), sunC * 1.15 + vec3(0.18), clamp(0.25 + 0.6 * pow(s, 3.0) + (1.0 - smoothstep(0.0, 0.3, sd.y)) * 0.5, 0.0, 1.0));
    lit *= 0.72 + 0.45 * clamp(n - shd + 0.45, 0.0, 1.0);
    lit = mix(lit, mix(hor, top, 0.5) * 1.3 + vec3(0.03), night);
    lit = mix(lit, vec3(dot(lit, vec3(0.3, 0.59, 0.11))) * 0.62, overcast * 0.75);
    c = mix(c, lit, cov * 0.92);
  }
  c += vec3(0.55, 0.6, 0.75) * flash * (0.35 + 0.65 * night) * (0.6 + 0.4 * smoothstep(-0.1, 0.4, y));
  gl_FragColor = linearToOutputTexel(vec4(c, 1.0)); // encodes correctly into the reflection map's packed HDR format
}`;
const skyU = { time: { value: 0 }, night: { value: 0 }, clouds: { value: 1 }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(2100, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: SKY_FS
}));
sky.renderOrder = -2; sky.frustumCulled = false;
scene.add(sky);
const stars = (() => {
  const n = 700, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, y = Math.random() * 0.9 + 0.08, r = Math.sqrt(1 - y * y);
    p[i * 3] = Math.cos(a) * r * 2000; p[i * 3 + 1] = y * 2000; p[i * 3 + 2] = Math.sin(a) * r * 2000;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  m.frustumCulled = false; m.renderOrder = -1; scene.add(m); return m;
})();

// hour, sky top, horizon, sun colour, sun intensity, hemi intensity
const SKY_KEYS = [
  [0, 0x050a1c, 0x121c3c, 0x8899cc, 0.22, 0.3],
  [5.2, 0x0a1430, 0x2a2a4c, 0x8899cc, 0.2, 0.32],
  [6.4, 0x3a5a9a, 0xf2a07a, 0xffa060, 0.55, 0.45],
  [8, 0x4f9be6, 0xbfe0f5, 0xfff0d6, 1.0, 0.66],
  [16.2, 0x4a94e0, 0xc6e4f5, 0xfff2dc, 1.0, 0.66],
  [18.1, 0x3b5fa8, 0xffa266, 0xff9040, 0.85, 0.52],
  [19.3, 0x23285a, 0xe2667a, 0xff6a3a, 0.35, 0.38],
  [20.4, 0x080d24, 0x1c1e40, 0x8899cc, 0.2, 0.3],
  [24, 0x050a1c, 0x121c3c, 0x8899cc, 0.22, 0.3]];
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
const world = { hour: 17.6, night: 0 };
function skyAt(h) {
  let k = 0; while (k < SKY_KEYS.length - 2 && SKY_KEYS[k + 1][0] <= h) k++;
  const a = SKY_KEYS[k], b = SKY_KEYS[k + 1], t = (h - a[0]) / (b[0] - a[0]);
  const mix = (i, out) => out.set(a[i]).lerp(_c2.set(b[i]), t);
  return { mix, t, si: lerp(a[4], b[4], t), hi: lerp(a[5], b[5], t) };
}
const sunDir = new THREE.Vector3();
function updateSky(focus) {
  const h = world.hour, s = skyAt(h);
  s.mix(1, skyU.top.value); s.mix(2, skyU.hor.value); s.mix(3, _c1);
  const ang = (h - 6.2) / 12.6 * Math.PI;
  const elev = Math.sin(ang);
  world.night = clamp((0.1 - elev) / 0.22, 0, 1);
  if (elev > -0.05) sunDir.set(Math.cos(ang), Math.max(elev, 0.03), 0.38).normalize();
  else sunDir.set(-0.4, 0.75, -0.5).normalize(); // moon
  skyU.sunDir.value.copy(sunDir);
  skyU.sunC.value.copy(_c1).multiplyScalar(elev > -0.05 ? 1 : 0.15);
  sun.color.copy(_c1); sun.intensity = s.si;
  hemi.intensity = s.hi; amb.intensity = lerp(0.24, 0.12, world.night);
  hemi.color.copy(skyU.top.value).lerp(_c2.set(0xffffff), 0.55);
  scene.fog.color.copy(skyU.hor.value).lerp(skyU.top.value, 0.25);
  renderer.setClearColor(scene.fog.color);
  stars.material.opacity = world.night * 0.9;
  sun.position.set(focus.x + sunDir.x * 260, sunDir.y * 260, focus.z + sunDir.z * 260);
  const ts = (2 * GFX.shadowExt) / Math.max(512, sun.shadow.mapSize.x), sx = Math.round(focus.x / ts) * ts, sz = Math.round(focus.z / ts) * ts;
  sun.position.set(sx + sunDir.x * 260, sunDir.y * 260, sz + sunDir.z * 260);
  sun.target.position.set(sx, 0, sz);
  sky.position.copy(camera.position); stars.position.copy(camera.position);
}

// ---------- input ----------
const keys = {};
const mouse = { dx: 0, dy: 0, left: false, right: false, locked: false, down: false, moved: 0, wheel: 0, lastMove: 0 };
const touch = { mx: 0, my: 0, jump: false, attack: false, gas: false, brake: false, horn: false, lookId: null, lx: 0, ly: 0, joyId: null };
const HOLD_BTNS = ['jump', 'attack', 'gas', 'brake', 'horn', 'fire'];
const pressed = new Set(); // one-shot actions consumed by the game loop
const actionKeys = { KeyF: 'enter', KeyE: 'enter', Enter: 'enter', KeyQ: 'weapon', KeyZ: 'prevweapon', Digit1: 'w0', Digit2: 'w1', Digit3: 'w2', Digit4: 'w3', Digit5: 'w4', Digit6: 'w5', Digit7: 'w6', Digit8: 'w7', Digit9: 'w8', Digit0: 'w9', KeyR: 'radio', KeyT: 'taxi', KeyY: 'retry', KeyM: 'map', Escape: 'pause', KeyP: 'pause', KeyC: 'camera', KeyG: 'grenade', KeyB: 'chat' };
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (!e.repeat && actionKeys[e.code]) pressed.add(actionKeys[e.code]);
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.left = mouse.right = false; });
const cv = renderer.domElement;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => {
  if (typeof GAME !== 'undefined' && GAME.state === 'play' && !mouse.locked && !TOUCH_UI) tryLock();
  if (e.button === 0) mouse.left = true;
  if (e.button === 2) mouse.right = true;
  mouse.down = true; mouse.moved = 0;
});
addEventListener('mouseup', e => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false; mouse.down = false; });
addEventListener('mousemove', e => {
  if (mouse.locked || mouse.down) { mouse.dx += e.movementX || 0; mouse.dy += e.movementY || 0; mouse.moved += Math.abs(e.movementX || 0); mouse.lastMove = performance.now(); }
});
cv.addEventListener('wheel', e => { mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
function tryLock() {
  try { const r = cv.requestPointerLock && cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { }
}
document.addEventListener('pointerlockchange', () => {
  const was = mouse.locked;
  mouse.locked = document.pointerLockElement === cv;
  if (was && !mouse.locked && typeof GAME !== 'undefined' && GAME.state === 'play') pressed.add('pause');
});
// touch: joystick on the left, drag-to-look on the right, buttons
(() => {
  const joy = $('joy'), knob = joy.querySelector('b');
  const setKnob = (x, y) => { knob.style.transform = `translate(${x}px,${y}px)`; };
  joy.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; touch.joyId = t.identifier; }, { passive: false });
  addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.joyId) {
        const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let dx = t.clientX - cx, dy = t.clientY - cy; const l = Math.hypot(dx, dy), m = r.width * 0.4;
        if (l > m) { dx *= m / l; dy *= m / l; }
        touch.mx = dx / m; touch.my = -dy / m; setKnob(dx, dy);
      } else if (t.identifier === touch.lookId) {
        mouse.dx += (t.clientX - touch.lx) * 1.6; mouse.dy += (t.clientY - touch.ly) * 1.2; mouse.lastMove = performance.now();
        touch.lx = t.clientX; touch.ly = t.clientY;
      }
    }
  }, { passive: true });
  const end = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.joyId) { touch.joyId = null; touch.mx = touch.my = 0; setKnob(0, 0); }
      if (t.identifier === touch.lookId) touch.lookId = null;
    }
  };
  addEventListener('touchend', end); addEventListener('touchcancel', end);
  cv.addEventListener('touchstart', e => {
    for (const t of e.changedTouches) if (t.clientX > innerWidth * 0.35 && touch.lookId === null) { touch.lookId = t.identifier; touch.lx = t.clientX; touch.ly = t.clientY; }
  }, { passive: true });
  document.querySelectorAll('.tb').forEach(b => {
    const k = b.dataset.b;
    const up = e => { e.preventDefault(); b.classList.remove('on'); if (HOLD_BTNS.includes(k)) touch[k] = false; };
    b.addEventListener('touchstart', e => { e.preventDefault(); b.classList.add('on'); if (HOLD_BTNS.includes(k)) touch[k] = true; else pressed.add(k); }, { passive: false });
    b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
    // a mouse or pencil on an iPad sends pointer events without touch events
    b.addEventListener('mousedown', e => { e.preventDefault(); if (HOLD_BTNS.includes(k)) touch[k] = true; else pressed.add(k); });
    b.addEventListener('mouseup', () => { if (HOLD_BTNS.includes(k)) touch[k] = false; });
    b.addEventListener('mouseleave', () => { if (HOLD_BTNS.includes(k)) touch[k] = false; });
  });
})();
// gamepads (works where the browser allows the Gamepad API)
let PAD = { on: false, ix: 0, iz: 0, lx: 0, ly: 0 };
const padPrev = {};
function readPad() {
  const out = { on: false, ix: 0, iz: 0, lx: 0, ly: 0, jump: false, attack: false, aim: false, sprint: false, horn: false };
  let gp = null;
  try { const list = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of list) if (g && g.connected) { gp = g; break; } } catch (e) { PAD = out; return out; }
  if (!gp) { PAD = out; return out; }
  out.on = true;
  const dz = v => Math.abs(v || 0) < 0.18 ? 0 : v;
  const ax = gp.axes, b = i => { const x = gp.buttons[i]; return x ? (x.value || (x.pressed ? 1 : 0)) : 0; };
  const inCar = typeof player !== 'undefined' && !!player.vehicle;
  out.ix = dz(ax[0]) + (b(15) - b(14));
  out.iz = inCar ? b(7) - b(6) : -dz(ax[1]) + (b(12) - b(13));
  out.lx = dz(ax[2]); out.ly = dz(ax[3]);
  out.sy = -dz(ax[1]) + (b(12) - b(13)); out.rt = b(7); out.lt = b(6);
  out.jump = b(0) > 0.5;
  out.sprint = !inCar && (b(1) > 0.5 || b(10) > 0.5);
  out.horn = inCar && b(1) > 0.5;
  out.attack = !inCar && b(7) > 0.4;
  out.aim = !inCar && b(6) > 0.4;
  const edge = (i, act) => { const p = b(i) > 0.5; if (p && !padPrev[i]) pressed.add(act); padPrev[i] = p; };
  edge(3, 'enter'); edge(5, 'weapon'); edge(2, 'weapon'); edge(4, 'prevweapon'); edge(9, 'pause'); edge(8, 'map'); edge(11, 'radio'); edge(0, 'padA');
  PAD = out; return out;
}
function readInput() {
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz += 1;
  if (keys.KeyS || keys.ArrowDown) iz -= 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  if (keys.KeyD || keys.ArrowRight) ix += 1;
  ix += touch.mx; iz += touch.my;
  if (touch.gas) iz += 1; if (touch.brake) iz -= 1;
  ix += PAD.ix; iz += PAD.iz;
  return {
    ix: clamp(ix, -1, 1), iz: clamp(iz, -1, 1),
    sprint: !!(keys.ShiftLeft || keys.ShiftRight || Math.hypot(touch.mx, touch.my) > 0.92 || PAD.sprint),
    jump: !!(keys.Space || touch.jump || PAD.jump),
    attack: (mouse.left && (mouse.locked || TOUCH_UI || mouse.moved < 6)) || !!keys.KeyJ || touch.attack || touch.fire || !!PAD.attack,
    aim: mouse.right || !!keys.KeyK || !!PAD.aim,
    horn: !!keys.KeyH || touch.horn || !!PAD.horn
  };
}

// ---------- world layout ----------
const N = 10, P = 84, HR = 8, SWK = 4, CITY = N * P, LANE = 3.6;
const NZ = 18, CITYZ = NZ * P; // the island is 10 blocks wide (x) and 18 long (z)
const PIERZ = 5 * P, SHORE = CITY + 80, PIER0 = CITY + 56, PIER1 = CITY + 250;
const MARINA = { x0: SHORE - 6, x1: SHORE + 66, z0: CITYZ - 66, z1: CITYZ - 61 };
// Pelican Key: an island west of the city holding Fort Pelican, reached by a causeway off Cannery Row
const BASE = { x0: -660, x1: -320, z0: 540, z1: 990 };
const FENCE = { x0: BASE.x0 + 22, x1: BASE.x1 - 14, z0: BASE.z0 + 22, z1: BASE.z1 - 22 };
const CAUSE = { x0: BASE.x1 - 4, x1: -20, z: 9 * P, w: 8 };
const MAPX0 = BASE.x0 - 70, MAPZ0 = -70, MAPW = SHORE + 220 - MAPX0, MAPH = CITYZ + 140;
const ladders = [];
const TOKEN_EXTRA = [];

// collision grid
const GC = 24;
const colliders = [];
const cgrid = new Map();
const ckey = (cx, cz) => (cx + 64) * 1024 + (cz + 64);
let qStamp = 1;
function addCollider(x0, z0, x1, z1, h, kind) {
  const c = { x0, z0, x1, z1, h, kind, stamp: 0 };
  colliders.push(c);
  for (let cx = Math.floor(x0 / GC); cx <= Math.floor(x1 / GC); cx++)
    for (let cz = Math.floor(z0 / GC); cz <= Math.floor(z1 / GC); cz++) {
      const k = ckey(cx, cz); let a = cgrid.get(k); if (!a) cgrid.set(k, a = []); a.push(c);
    }
  return c;
}
function queryRect(x0, z0, x1, z1, out) {
  qStamp++; out.length = 0;
  const ax = Math.floor(x0 / GC), bx = Math.floor(x1 / GC), az = Math.floor(z0 / GC), bz = Math.floor(z1 / GC);
  for (let cx = ax; cx <= bx; cx++) for (let cz = az; cz <= bz; cz++) {
    const a = cgrid.get(ckey(cx, cz)); if (!a) continue;
    for (let i = 0; i < a.length; i++) { const c = a[i]; if (c.stamp !== qStamp) { c.stamp = qStamp; out.push(c); } }
  }
  return out;
}
function rayAABB(ox, oy, oz, dx, dy, dz, c, maxT) {
  let tmin = 0, tmax = maxT;
  const ax = [[ox, dx, c.x0, c.x1], [oy, dy, -1, c.h], [oz, dz, c.z0, c.z1]];
  for (let i = 0; i < 3; i++) {
    const [o, d, mn, mx] = ax[i];
    if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) return -1; }
    else { let t1 = (mn - o) / d, t2 = (mx - o) / d; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return -1; }
  }
  return tmin;
}
const _rl = [];
function rayStatic(ox, oy, oz, dx, dy, dz, maxT) {
  const ex = ox + dx * maxT, ez = oz + dz * maxT;
  queryRect(Math.min(ox, ex), Math.min(oz, ez), Math.max(ox, ex), Math.max(oz, ez), _rl);
  let best = maxT;
  for (const c of _rl) { const t = rayAABB(ox, oy, oz, dx, dy, dz, c, best); if (t >= 0 && t < best) best = t; }
  return best;
}
function losClear(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz) || 1;
  return rayStatic(ax, ay, az, dx / L, dy / L, dz / L, L) >= L - 0.6;
}

// ramps: x,z of low edge, ang = direction of rise
const ramps = [
  { x: CITY + 40, z: 2.4 * P, ang: Math.PI, len: 13, wid: 7, h: 2.8 },
  { x: CITY + 40, z: 7.3 * P, ang: 0, len: 13, wid: 7, h: 2.8 },
  { x: 5.5 * P - 18, z: 7.5 * P, ang: Math.PI / 2, len: 12, wid: 6, h: 2.4 },
  { x: 2.4 * P, z: CITYZ + 14, ang: Math.PI / 2, len: 12, wid: 6, h: 2.6 },
];
function rampAt(x, z) {
  for (const r of ramps) {
    const dx = x - r.x, dz = z - r.z, s = Math.sin(r.ang), c = Math.cos(r.ang);
    const al = dx * s + dz * c, lat = dx * c - dz * s;
    if (al >= 0 && al <= r.len && Math.abs(lat) <= r.wid / 2) return 0.18 + r.h * al / r.len;
  }
  return -9;
}
function inBlock(x, z) {
  const i = Math.floor(x / P), j = Math.floor(z / P);
  if (i < 0 || j < 0 || i >= N || j >= NZ) return false;
  const lx = x - i * P, lz = z - j * P;
  return lx > HR && lx < P - HR && lz > HR && lz < P - HR;
}
function causeY(x) { const t = clamp((x - CAUSE.x0) / (CAUSE.x1 - CAUSE.x0), 0, 1); return 0.45 + 3.2 * Math.sin(Math.PI * t) * Math.min(1, t * 9, (1 - t) * 9); }
function heightAt(x, z) {
  const r = rampAt(x, z); if (r > -9) return r;
  if (x < -20) {
    if (Math.abs(z - CAUSE.z) <= CAUSE.w && x >= CAUSE.x0) return x > -24 ? 0.18 : causeY(x);
    if (x >= BASE.x0 - 46 && x <= BASE.x1 + 46 && z >= BASE.z0 - 46 && z <= BASE.z1 + 46) {
      const dx = Math.max(BASE.x0 - x, x - BASE.x1, 0), dz = Math.max(BASE.z0 - z, z - BASE.z1, 0);
      if (dx <= 0 && dz <= 0) return 0.18;
      return Math.max(-1.7, 0.18 - Math.hypot(dx, dz) / 40 * 1.9);
    }
  }
  if (x > PIER0 && x < PIER1 && Math.abs(z - PIERZ) < 6) return x < PIER0 + 6 ? lerp(0.18, 0.6, (x - PIER0) / 6) : 0.6;
  if (x > MARINA.x0 && x < MARINA.x1 && z > MARINA.z0 && z < MARINA.z1) return 0.25;
  if (z >= -20 && z <= CITYZ + 20) {
    if (x >= -20 && x <= CITY + HR) {
      if (x < -HR || z < -HR || z > CITYZ + HR) return 0.18;
      return inBlock(x, z) ? 0.18 : 0;
    }
    if (x > CITY + HR) {
      if (x < SHORE) return 0.18;
      return Math.max(-1.7, 0.18 - (x - SHORE) / 40 * 1.9);
    }
  }
  return -1.7;
}
const WATER_Y = -0.35;
// highest surface at or just below y: the ground, or a roof you are standing on or landing on
const _qf = [];
function floorAt(x, z, y) {
  let f = heightAt(x, z);
  if (y == null || y < f + 0.8) return f;
  queryRect(x, z, x, z, _qf);
  for (const c of _qf) if (c.h > f && c.h <= y + 0.6 && x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1) f = c.h;
  return f;
}

// ---------- geometry builder ----------
const FACES = [
  [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0], 't'],
  [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1], 'x'],
  [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0], 'x'],
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1], 'z'],
  [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0], 'z'],
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1], 'b']];
const ROOFUV = [0.004, 0.004, 0.004, 0.004, 0.004, 0.004, 0.004, 0.004];
const Q0 = [0, 0, 1, 0, 1, 1, 0, 1];
const _cc = {};
const C = (hex) => _cc[hex] || (_cc[hex] = new THREE.Color(hex));
const CV = (hex, amt) => new THREE.Color(hex).multiplyScalar(1 - amt / 2 + srand() * amt);
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.idx = []; this.f = null; this.fv = [40, 0, 4, 4]; } // f: per-vertex facade data (buildings only)
  quad(a, b, c, d, col, uvs, cols) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.p.length / 3, U = uvs || Q0;
    for (let k = 0; k < 4; k++) { const v = [a, b, c, d][k], cc = cols ? cols[k] : col; this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(cc.r, cc.g, cc.b); this.uv.push(U[k * 2], U[k * 2 + 1]); if (this.f) this.f.push(...this.fv); }
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // round column or cone with smooth sides; `cap` colours the top
  cyl(x, y, z, r0, r1, h, n, col, cap) {
    const s = (r0 - r1) / h, l = Math.hypot(1, s), at = (k, r, yy) => [x + Math.cos(k / n * TAU) * r, yy, z + Math.sin(k / n * TAU) * r], nm = k => [Math.cos(k / n * TAU) / l, s / l, Math.sin(k / n * TAU) / l];
    for (let k = 0; k < n; k++) { this.quadN(at(k, r0, y), at(k + 1, r0, y), at(k + 1, r1, y + h), at(k, r1, y + h), col, nm(k), nm(k + 1), nm(k + 1), nm(k)); if (cap) this.triO([x, y + h, z], at(k, r1, y + h), at(k + 1, r1, y + h), cap, [0, 1, 0]); }
  }
  // surface of revolution about the y axis from a [radius, y, colour?] profile, shaded smooth
  lathe(pts, n, col) {
    const N = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < n; k++) {
      const V = (j, q) => [Math.cos(q / n * TAU) * pts[j][0], pts[j][1], Math.sin(q / n * TAU) * pts[j][0]], M = (j, q) => [Math.cos(q / n * TAU) * N[j][0], N[j][1], Math.sin(q / n * TAU) * N[j][0]];
      this.quadN(V(i, k), V(i, k + 1), V(i + 1, k + 1), V(i + 1, k), pts[i][2] || col, M(i, k), M(i, k + 1), M(i + 1, k + 1), M(i + 1, k));
    }
  }
  // box with properly round edges: each face is a grid whose corner strips are pushed onto an ellipsoid. r: one radius or one per axis
  softbox(x0, y0, z0, x1, y1, z1, col, r, n) {
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], rr = h.map((v, k) => Math.min(r.length ? r[k] : r, v * 0.92)), e = h.map((v, k) => v - rr[k]), t = [];
    for (let k = 0; k <= n; k++) t.push(Math.tan(k / n * Math.PI / 4));
    const lines = a => [...t.map(v => -e[a] - v * rr[a]).reverse(), ...t.map(v => e[a] + v * rr[a])], m = 2 * n + 2;
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const u = (a + 1) % 3, v = (a + 2) % 3, U = lines(u), V = lines(v), i0 = this.p.length / 3;
      for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
        const p = []; p[a] = s * h[a]; p[u] = U[i]; p[v] = V[j];
        const q = p.map((w, k) => clamp(w, -e[k], e[k])), d = p.map((w, k) => (w - q[k]) / rr[k]), l = Math.hypot(d[0], d[1], d[2]) || 1, g = Math.hypot(d[0] / rr[0], d[1] / rr[1], d[2] / rr[2]) || 1;
        for (let k = 0; k < 3; k++) { this.p.push(c[k] + q[k] + d[k] / l * rr[k]); this.n.push(d[k] / rr[k] / g); }
        this.c.push(col.r, col.g, col.b); this.uv.push(0, 0);
      }
      for (let i = 0; i + 1 < m; i++) for (let j = 0; j + 1 < m; j++) { const A = i0 + i * m + j, B = A + m; if (s > 0) this.idx.push(A, B, B + 1, A, B + 1, A + 1); else this.idx.push(A, B + 1, B, A, A + 1, B + 1); }
    }
  }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    const i = this.p.length / 3;
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx / l, ny / l, nz / l); this.c.push(col.r, col.g, col.b); this.uv.push(0, 0); if (this.f) this.f.push(...this.fv); }
    this.idx.push(i, i + 1, i + 2);
  }
  // box with bevelled edges: every facet of the hull of the 24 corner points pulled in by r (6 faces, 12 bevels, 8 corner triangles)
  rbox(x0, y0, z0, x1, y1, z1, col, r, bottom) {
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], V = [];
    for (let s = 0; s < 8; s++) for (let a = 0; a < 3; a++) V.push([0, 1, 2].map(i => c[i] + ((s >> i) & 1 ? 1 : -1) * (h[i] - (i === a ? 0 : r))));
    for (let d = 0; d < 27; d++) {
      const n = [d % 3 - 1, ((d / 3) | 0) % 3 - 1, ((d / 9) | 0) - 1];
      if ((!n[0] && !n[1] && !n[2]) || (!bottom && !n[0] && !n[2] && n[1] < 0)) continue;
      let best = -1e9, F = [];
      for (const v of V) { const k = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; if (k > best + 1e-7) { best = k; F = [v]; } else if (k > best - 1e-7) F.push(v); }
      // corners counter-clockwise seen from outside, so the face points out
      const m = [0, 1, 2].map(i => F.reduce((q, v) => q + v[i], 0) / F.length), t = n[0] && !n[1] && !n[2] ? [0, 1, 0] : [1, 0, 0];
      const u = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      const ang = v => { const p = [v[0] - m[0], v[1] - m[1], v[2] - m[2]]; return Math.atan2(p[0] * w[0] + p[1] * w[1] + p[2] * w[2], p[0] * u[0] + p[1] * u[1] + p[2] * u[2]); };
      F.sort((p, q) => ang(p) - ang(q));
      if (F.length === 4) this.quad(F[0], F[1], F[2], F[3], col); else this.tri(F[0], F[1], F[2], col);
      // smooth normals: from the inner (shrunk) box out to each vertex, so bevels shade round
      for (let k = this.p.length - F.length * 3; k < this.p.length; k += 3) {
        const d = [0, 1, 2].map(i => { const v = this.p[k + i] - c[i], e = h[i] - r; return v > e ? v - e : v < -e ? v + e : 0; }), l = Math.hypot(d[0], d[1], d[2]) || 1;
        this.n[k] = d[0] / l; this.n[k + 1] = d[1] / l; this.n[k + 2] = d[2] / l;
      }
    }
  }
  // quad with given vertex normals; the winding follows the normals
  quadN(a, b, c, d, col, na, nb, nc, nd) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    const s = (uy * vz - uz * vy) * (na[0] + nc[0]) + (uz * vx - ux * vz) * (na[1] + nc[1]) + (ux * vy - uy * vx) * (na[2] + nc[2]);
    const V = s >= 0 ? [a, b, c, d] : [a, d, c, b], N = s >= 0 ? [na, nb, nc, nd] : [na, nd, nc, nb], i = this.p.length / 3;
    for (let k = 0; k < 4; k++) { this.p.push(V[k][0], V[k][1], V[k][2]); this.n.push(N[k][0], N[k][1], N[k][2]); this.c.push(col.r, col.g, col.b); this.uv.push(0, 0); }
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // triangle facing roughly along `out`
  triO(a, b, c, col, out) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    if ((uy * vz - uz * vy) * out[0] + (uz * vx - ux * vz) * out[1] + (ux * vy - uy * vx) * out[2] < 0) this.tri(a, c, b, col); else this.tri(a, b, c, col);
  }
  // car-body shell: a closed side profile pts [z, y, halfWidth, colour?] extruded across x with edges rounded by b.
  // Strip i (pts[i] -> pts[i+1]) is pts[i]'s colour (or bodyCol), the rounded edges are bodyCol, the two flanks capCol
  loft(raw, b, bodyCol, capCol) {
    const pts = [], R = raw.length; // round every corner of the profile with a short arc
    for (let i = 0; i < R; i++) {
      const p = raw[i], a = raw[(i - 1 + R) % R], c = raw[(i + 1) % R], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]);
      const d = Math.min(0.13, la * 0.4, lc * 0.4), A = [p[0] + (a[0] - p[0]) / la * d, p[1] + (a[1] - p[1]) / la * d], B = [p[0] + (c[0] - p[0]) / lc * d, p[1] + (c[1] - p[1]) / lc * d];
      const col = (a[3] || bodyCol) === (p[3] || bodyCol) ? p[3] : null;
      for (let k = 0; k <= 3; k++) { const t = k / 3, u = 1 - t; pts.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1], p[2], k === 3 ? p[3] : col]); }
    }
    const n = pts.length, E = [], J = [], SEG = 3;
    let area = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    const sg = area > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1; E.push([sg * dy / l, -sg * dz / l]); } // outward [nz, ny] per edge
    const avg = (a, c) => { const z = a[0] + c[0], y = a[1] + c[1], l = Math.hypot(z, y) || 1; return [z / l, y / l]; };
    for (let i = 0; i < n; i++) J.push(avg(E[(i - 1 + n) % n], E[i]));
    const V = pts.map((p, i) => { const r = []; for (let q = 0; q <= SEG; q++) { const a = q / SEG * Math.PI / 2, f = b - b * Math.sin(a); r.push([p[2] - b + b * Math.cos(a), p[1] - J[i][1] * f, p[0] - J[i][0] * f]); } return { r, e: r[0], t: r[SEG] }; }); // from the flank (e) over the rounded edge to the top (t)
    const N3 = q => [0, q[1], q[0]], X = (v, s) => [s * v[0], v[1], v[2]];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, e = E[i], col = pts[i][3] || bodyCol;
      // gentle bends shade smooth, sharp ones keep a crease
      const ns = N3(E[(i - 1 + n) % n][0] * e[0] + E[(i - 1 + n) % n][1] * e[1] > 0.75 ? J[i] : e), ne = N3(e[0] * E[j][0] + e[1] * E[j][1] > 0.75 ? J[j] : e);
      this.quadN(X(V[i].t, -1), X(V[i].t, 1), X(V[j].t, 1), X(V[j].t, -1), col, ns, ns, ne, ne);
      for (const s of [-1, 1]) for (let q = 0; q < SEG; q++) { const M = (m, k) => { const a = k / SEG * Math.PI / 2; return [s * Math.cos(a), m[1] * Math.sin(a), m[2] * Math.sin(a)]; }; this.quadN(X(V[i].r[q], s), X(V[i].r[q + 1], s), X(V[j].r[q + 1], s), X(V[j].r[q], s), bodyCol, M(ns, q), M(ns, q + 1), M(ne, q + 1), M(ne, q)); }
    }
    const m = [0, 1, 2].map(k => V.reduce((q, v) => q + v.e[k], 0) / n);
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) this.triO(X(m, s), X(V[i].e, s), X(V[(i + 1) % n].e, s), capCol, [s, 0, 0]);
  }
  box(x0, y0, z0, x1, y1, z1, col, o) {
    o = o || {};
    const thin = Math.min(x1 - x0, y1 - y0, z1 - z0);
    if (o.soft && thin >= 0.025) return this.softbox(x0, y0, z0, x1, y1, z1, col, o.soft, o.seg || (thin >= 0.24 ? 2 : 1));
    if (o.round && thin >= 0.09) return this.rbox(x0, y0, z0, x1, y1, z1, col, o.round, o.bottom);
    const X = [x0, x1], Y = [y0, y1], Z = [z0, z1];
    for (const f of FACES) {
      const k = f[4];
      if (k === 'b' && !o.bottom) continue;
      if (k === 't' && o.noTop) continue;
      const pts = [0, 1, 2, 3].map(q => [X[f[q][0]], Y[f[q][1]], Z[f[q][2]]]);
      let uvs = this.f ? ROOFUV : null;
      if (o.uv) {
        if (k === 't' || k === 'b') uvs = ROOFUV;
        else {
          const w = (k === 'x' ? z1 - z0 : x1 - x0) / o.uv.tu, u0 = o.uv.ou, v0 = y0 / o.uv.tv + o.uv.ov, v1 = y1 / o.uv.tv + o.uv.ov;
          uvs = [u0, v0, u0 + w, v0, u0 + w, v1, u0, v1];
        }
      }
      if (o.ao && k !== 't' && k !== 'b' && y1 - y0 > 0.6) {
        // baked ambient occlusion: walls darken toward the ground, tall walls brighten toward the sky
        const yb = Math.min(y1, y0 + (o.aoH || 3.4)), dk = col.clone().multiplyScalar(o.ao), hi = col.clone().multiplyScalar(y1 > 20 ? 1.08 : 1.0);
        const at = (q, yy) => [q[0], yy, q[2]], vb = o.uv ? yb / o.uv.tv + o.uv.ov : 0;
        this.quad(pts[0], pts[1], at(pts[2], yb), at(pts[3], yb), col, uvs ? [uvs[0], uvs[1], uvs[2], uvs[3], uvs[4], vb, uvs[6], vb] : null, [dk, dk, col, col]);
        if (y1 > yb) this.quad(at(pts[0], yb), at(pts[1], yb), pts[2], pts[3], col, uvs ? [uvs[0], vb, uvs[2], vb, uvs[4], uvs[5], uvs[6], uvs[7]] : null, [col, col, hi, hi]);
      } else this.quad(pts[0], pts[1], pts[2], pts[3], (k === 't' && o.top) ? o.top : col, uvs);
    }
  }
  boxM(m, sx, sy, sz, col) {
    const v = new THREE.Vector3(), X = [-sx / 2, sx / 2], Y = [-sy / 2, sy / 2], Z = [-sz / 2, sz / 2];
    for (const f of FACES) {
      if (f[4] === 'b') continue;
      const pts = [0, 1, 2, 3].map(q => { v.set(X[f[q][0]], Y[f[q][1]], Z[f[q][2]]).applyMatrix4(m); return [v.x, v.y, v.z]; });
      this.quad(pts[0], pts[1], pts[2], pts[3], col);
    }
  }
  flat(x0, z0, x1, z1, y, col) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col); }
  build(compact) { // compact: no uv, byte normals and colours (under half the memory)
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    if (compact) {
      const N = this.n, K = this.c, a = new Int8Array(N.length), b = new Uint8ClampedArray(K.length); for (let i = 0; i < N.length; i++) { a[i] = Math.round(N[i] * 127); b[i] = K[i] * 255; }
      g.setAttribute('normal', new THREE.BufferAttribute(a, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b.buffer), 3, true));
      g.setIndex(this.idx); g.computeBoundingSphere(); return g;
    }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.f) g.setAttribute('fac', new THREE.Float32BufferAttribute(this.f, 4));
    g.setIndex(this.idx); g.computeBoundingSphere();
    return g;
  }
}

// window textures (albedo + night emissive)
function windowTextures() {
  const S = 512, a = document.createElement('canvas'), e = document.createElement('canvas'), rmc = document.createElement('canvas');
  a.width = a.height = e.width = e.height = rmc.width = rmc.height = S;
  const g = a.getContext('2d'), h = e.getContext('2d'), rm = rmc.getContext('2d');
  rm.fillStyle = 'rgb(0,220,0)'; rm.fillRect(0, 0, S, S); // walls: rough, not metallic
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S);
  const cw = S / 8, ch = S / 8;
  for (let r = 0; r < 8; r++) {
    g.fillStyle = '#e4e0da'; g.fillRect(0, r * ch + ch - 5, S, 5);
    for (let c = 0; c < 8; c++) {
      const x = c * cw + cw * 0.16, y = r * ch + ch * 0.2, w = cw * 0.68, hh = ch * 0.56;
      const gr = g.createLinearGradient(x, y, x + w, y + hh);
      gr.addColorStop(0, '#3e5068'); gr.addColorStop(1, '#6a809c');
      g.fillStyle = gr; g.fillRect(x, y, w, hh);
      rm.fillStyle = 'rgb(0,34,120)'; rm.fillRect(x, y, w, hh); // glass: smooth, part metallic
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, w * 0.35, hh);
      if (Math.random() < 0.42) {
        const k = 0.45 + Math.random() * 0.55, wc = pick([[255, 196, 110], [255, 214, 140], [255, 232, 190], [255, 170, 80], [190, 215, 255], [255, 160, 110]]);
        const lg = h.createRadialGradient(x + w * 0.5, y + hh * 0.15, 0, x + w * 0.5, y + hh * 0.15, hh * 1.1);
        lg.addColorStop(0, `rgb(${wc.map(c => Math.round(c * k)).join(',')})`); lg.addColorStop(1, `rgb(${wc.map(c => Math.round(c * k * 0.55)).join(',')})`);
        h.fillStyle = lg; h.fillRect(x, y, w, hh);
        h.fillStyle = 'rgba(0,0,0,.25)'; h.fillRect(x + w * 0.5, y, w * 0.08, hh);
      }
    }
  }
  const mk = cvs => { const t = new THREE.CanvasTexture(cvs); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
  return [mk(a), mk(e), mk(rmc)];
}
function radialTex(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function textTex(text, w, h, bg, fg, font) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = h * 0.62; g.font = `${size}px ${font || 'Bungee, Impact, sans-serif'}`;
  while (g.measureText(text).width > w * 0.9 && size > 8) { size -= 2; g.font = `${size}px ${font || 'Bungee, Impact, sans-serif'}`; }
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

// ---------- districts ----------
const SPECIAL = { '3,13': 'ballpark', '6,11': 'park', '1,14': 'park', '0,7': 'heliport', '1,1': 'park', '5,7': 'park', '2,4': 'police', '6,1': 'hospital', '5,3': 'lot', '1,8': 'garage', '3,9': 'fish', '8,6': 'diner', '4,4': 'bank', '6,2': 'grill', '2,2': 'shops', '5,9': 'shops', '8,14': 'shops', '3,3': 'jewel' };
function districtOf(i, j) {
  const s = SPECIAL[i + ',' + j]; if (s) return s;
  if (i >= 7) return 'beach';
  if (j >= NZ - 3 && i <= 6) return 'port';
  if (j >= 10 && j <= 12 && i <= 6) return 'villa';
  if (j >= 7 && j <= 9 && i <= 4) return 'docks';
  if (i >= 3 && i <= 6 && j >= 2 && j <= 5) return 'downtown';
  return 'res';
}
const DCOL = {
  downtown: [0x9fb4c8, 0x8aa1b8, 0xc9cfd6, 0xb7c4cf, 0x7f93a8, 0xd8d2c4, 0x6f8aa6, 0xa9b9c2],
  res: [0xe8d8c0, 0xd9c3a5, 0xf0e2cf, 0xc8b6a0, 0xe7c9bd, 0xd7ccb8, 0xbfc8c2, 0xe9b89a],
  beach: [0xffc9d6, 0xb8ecd8, 0xffdcc2, 0xcdd3f2, 0xfff0a0, 0xa8e2f2, 0xffb8a8, 0xd8f2b0],
};
const CONT = [0xc0392b, 0x2e86c1, 0x27ae60, 0xd68910, 0x7d3c98, 0x839192, 0x16a085, 0xe67e22];

const bg = new Geo(); bg.f = [];   // building walls, drawn by the wall shader
const sg = new Geo();   // static vertex-coloured scenery
const mg = new Geo();   // road markings
const mapRects = [];     // for the minimap: [x0,z0,x1,z1,colour]
const parkSpots = [];    // parked-car spots {x,z,h}
const signs = [];
const pedBlocks = [];

// o: { style, shops (street sides get shopfronts), plain (keep the walls clear for signs), front (ground floor kind of the -z side), gear: false (keep the roof clear) }
function addBuilding(x0, z0, x1, z1, h, col, roofCol, o) {
  srand(); srand(); if (h > 9 && srand() < 0.65) for (let k = 0; k < 5; k++) srand(); // these fixed the old look; the draws stay so the layout after them does not move
  addCollider(x0, z0, x1, z1, h, 'b');
  mapRects.push([x0, z0, x1, z1, 'b']);
  o = Object.assign({ style: FAC.plaster, gear: true }, o);
  const R = bdRand(x0, z0); if (o.style === FAC.brick) col = C(BRICKS[Math.floor(R() * BRICKS.length)]);
  raise({ x0, z0, x1, z1 }, 0, h, col, roofCol || C(0x77736e), o.style, R, o);
}
function tower(x0, z0, x1, z1, h, col, o) {
  const R = bdRand(x0 + 5, z0), q = R(); o = Object.assign({ style: q < 0.42 ? FAC.glass : q < 0.7 ? FAC.concrete : FAC.stone }, o);
  addBuilding(x0, z0, x1, z1, h, col, C(0x6d6a66), o);
  let ins = 2 + srand() * 3, hh = h, steps = srand() < 0.6 ? 1 + Math.floor(srand() * 2) : 0;
  while (steps-- > 0 && (x1 - x0) - ins * 2 > 8) {
    const add = 8 + srand() * 22;
    srand();
    raise({ x0: x0 + ins, z0: z0 + ins, x1: x1 - ins, z1: z1 - ins }, hh, hh + add, col, C(0x6d6a66), o.style, R, { gear: true });
    addCollider(x0 + ins, z0 + ins, x1 - ins, z1 - ins, hh + add, 'b');
    hh += add; ins += 2 + srand() * 3;
  }
  if (srand() < 0.5) sg.box((x0 + x1) / 2 - 0.25, hh, (z0 + z1) / 2 - 0.25, (x0 + x1) / 2 + 0.25, hh + 8 + srand() * 10, (z0 + z1) / 2 + 0.25, C(0x55555a));
}
function sign(text, x, y, z, rotY, w, h, bgc, fg, glow) {
  const tex = textTex(text, 512, Math.round(512 * h / w), bgc, fg);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, fog: true }));
  m.position.set(x, y, z); m.rotation.y = rotY; scene.add(m); signs.push(m);
  if (glow) m.userData.glow = true;
  return m;
}
const treeList = []; // every tree is breakable: see js1c-world2.js
function palm(x, z, s = 1) {
  const lean = (srand() - 0.5) * 0.5, la = srand() * TAU;
  let tint = 0;
  for (let k = 0; k < 7; k++) { srand(); srand(); tint += CV(0x3f9b46, 0.35).g; }
  const c = addCollider(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 8, 't');
  const T = { kind: 'palm', x, z, s, lean, la, tint: tint / 7 / C(0x3f9b46).g, c, i: -1, broken: false, h: 8 };
  c.tree = T; treeList.push(T);
}
function roundTree(x, z, s = 1) {
  const col = CV(spick([0x4f8f3a, 0x3f7f3a, 0x5a9a45, 0x6aa84f]), 0.25);
  const r1 = srand(), r2 = srand();
  const c = addCollider(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 6, 't');
  const T = { kind: 'round', x, z, s, lean: 0, la: r1 * TAU, rot2: r2, col, c, i: -1, broken: false, h: 6 };
  c.tree = T; treeList.push(T);
}
// a ladder on a wall face at (x, z); (nx, nz) points out over the water; inset = how far in you stand once up
function ladder(x, z, nx, nz, top, inset) {
  const tx = -nz, tz = nx, col = C(0xcfd3d6), ox = nx * 0.07, oz = nz * 0.07;
  for (const s of [-1, 1]) { const rx = x + tx * 0.28 * s + ox, rz = z + tz * 0.28 * s + oz; sg.box(rx - 0.045, -1.9, rz - 0.045, rx + 0.045, top + 0.95, rz + 0.045, col); }
  const ax = x - tx * 0.28 + ox, az = z - tz * 0.28 + oz, bx = x + tx * 0.28 + ox, bz = z + tz * 0.28 + oz;
  for (let y = -1.6; y < top; y += 0.32) sg.box(Math.min(ax, bx) - 0.03, y, Math.min(az, bz) - 0.03, Math.max(ax, bx) + 0.03, y + 0.05, Math.max(az, bz) + 0.03, col);
  ladders.push({ x, z, nx, nz, top, inset });
}
function lampG2(x, z) { sg.box(x - 1.6, 17.5, z - 0.5, x + 1.6, 19.5, z + 0.5, C(0xfff1c8)); }
function crane(cx, z0, col) {
  const leg = (x, z) => { sg.box(x - 0.5, 0.18, z - 0.5, x + 0.5, 30, z + 0.5, col); addCollider(x - 0.5, z - 0.5, x + 0.5, z + 0.5, 30, 'p2'); };
  leg(cx - 9, z0); leg(cx + 9, z0); leg(cx - 9, z0 + 9); leg(cx + 9, z0 + 9);
  sg.box(cx - 10, 30, z0 - 1, cx + 10, 32.5, z0 + 10, col);
  sg.box(cx - 1.5, 30.5, z0 - 26, cx + 1.5, 32, z0 + 44, col);
  sg.box(cx - 3, 32.5, z0 + 2, cx + 3, 36, z0 + 7, C(0xf4f4f4));
  sg.box(cx - 2.5, 14, z0 + 24, cx + 2.5, 15, z0 + 27, C(0x333333));
  for (const s of [-1.2, 1.2]) sg.box(cx + s - 0.04, 15, z0 + 25.4, cx + s + 0.04, 30.5, z0 + 25.6, C(0x222222));
}
function helipad(x, z, y) {
  const yl = C(0xffd23f), wh = C(0xf4f1ea);
  for (let k = 0; k < 28; k++) {
    const a1 = k / 28 * TAU, a2 = (k + 1) / 28 * TAU, p = (a, r) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    const A = p(a1, 5.0), B = p(a1, 5.6), Cc = p(a2, 5.6), D = p(a2, 5.0);
    mg.quad(A, B, Cc, D, yl); mg.quad(D, Cc, B, A, yl);
  }
  mg.flat(x - 2, z - 2.6, x - 1.2, z + 2.6, y, wh); mg.flat(x + 1.2, z - 2.6, x + 2, z + 2.6, y, wh); mg.flat(x - 1.2, z - 0.4, x + 1.2, z + 0.4, y, wh);
}
const lampList = [];
function lamp(x, z, dx, dz, y) {
  y = y || 0;
  const c = addCollider(x - 0.15, z - 0.15, x + 0.15, z + 0.15, y + 6.4, 'p');
  const L = { x, z, y, dx, dz, c, i: lampList.length, broken: false };
  c.lamp = L; lampList.push(L);
}
function wedge(r, col) {
  const s = Math.sin(r.ang), c = Math.cos(r.ang);
  const P2 = (al, lat, y) => [r.x + al * s + lat * c, y, r.z + al * c - lat * s];
  const w = r.wid / 2, y0 = 0.18, y1 = 0.18 + r.h;
  const a = P2(0, -w, y0), b = P2(0, w, y0), cc = P2(r.len, w, y1), d = P2(r.len, -w, y1);
  const e = P2(r.len, w, y0), f = P2(r.len, -w, y0);
  sg.quad(a, b, cc, d, col);
  sg.quad(b, a, d, cc, col); // double sided so winding never hides it
  sg.quad(d, cc, e, f, C(0x5a5048)); sg.quad(cc, d, f, e, C(0x5a5048));
  sg.tri(a, d, f, C(0x6a6058)); sg.tri(a, f, d, C(0x6a6058));
  sg.tri(b, e, cc, C(0x6a6058)); sg.tri(b, cc, e, C(0x6a6058));
  // stripes on the lip
  const s1 = P2(r.len - 0.6, -w, y1 - 0.12 + 0.03), s2 = P2(r.len - 0.6, w, y1 - 0.12 + 0.03), s3 = P2(r.len, w, y1 + 0.03), s4 = P2(r.len, -w, y1 + 0.03);
  mg.quad(s1, s2, s3, s4, C(0xffd23f)); mg.quad(s2, s1, s4, s3, C(0xffd23f));
}

function buildWorld() {
  const asphalt = C(0x4a494d), walk = C(0xb9b3a8), grass = C(0x6aa84f), sand = C(0xeed49a), curb = C(0xd9d3c8);
  // ground: roads everywhere inside the island
  sg.flat(-20, -20, CITY + HR, CITYZ + 20, 0, asphalt);
  mapRects.push([-20, -20, CITY + HR, CITYZ + 20, 'road']);
  // outer promenades
  sg.box(-20, 0, -20, -HR, 0.18, CITYZ + 20, walk);
  sg.box(-HR, 0, -20, CITY + HR, 0.18, -HR, walk);
  sg.box(-HR, 0, CITYZ + HR, CITY + HR, 0.18, CITYZ + 20, walk);
  mapRects.push([-20, -20, -HR, CITYZ + 20, 'walk'], [-HR, -20, CITY + HR, -HR, 'walk'], [-HR, CITYZ + HR, CITY + HR, CITYZ + 20, 'walk']);
  // seawall
  const wall = C(0xcfc6b8);
  const wallSeg = (x0, z0, x1, z1) => { sg.box(x0, -2, z0, x1, 1.1, z1, wall); addCollider(x0, z0, x1, z1, 1.1, 'w'); };
  wallSeg(-22, -22, -20, CAUSE.z - CAUSE.w - 1); wallSeg(-22, CAUSE.z + CAUSE.w + 1, -20, CITYZ + 22);
  wallSeg(-22, -22, SHORE + 30, -20);
  wallSeg(-22, CITYZ + 20, SHORE + 30, CITYZ + 22);
  // ladders out of the sea every so often
  for (let z = 70; z < CITYZ; z += 150) ladder(-22, z, -1, 0, 1.1, 3.2);
  for (let x = 80; x < CITY; x += 170) ladder(x, -22, 0, -1, 1.1, 3.2);
  for (let x = 60; x < CITY; x += 150) ladder(x, CITYZ + 22, 0, 1, 1.1, 3.2);
  // beach
  sg.box(CITY + HR, -2, -20, SHORE, 0.18, CITYZ + 20, sand);
  sg.quad([SHORE, 0.18, CITYZ + 20], [SHORE + 40, -1.72, CITYZ + 20], [SHORE + 40, -1.72, -20], [SHORE, 0.18, -20], sand, null, [sand, C(0x9c7f52), C(0x9c7f52), sand]); // wet sand toward the waterline
  mapRects.push([CITY + HR, -20, SHORE + 18, CITYZ + 20, 'sand']);
  // boardwalk strip along the beach road
  sg.box(CITY + HR, 0.18, -20, CITY + HR + 5, 0.32, CITYZ + 20, C(0xb08a62));
  for (let z = -10; z < CITYZ + 14; z += 14) { palm(CITY + HR + 7, z + srand() * 4, 1.05); }
  for (let z = 30; z < CITYZ; z += 70) if (Math.abs(z - PIERZ) > 30 && Math.abs(z - (MARINA.z0 + MARINA.z1) / 2) > 45) { // lifeguard towers & umbrellas
    const x = CITY + 62;
    sg.box(x - 1.8, 2.2, z - 1.6, x + 1.8, 4.6, z + 1.6, C(0xff5b3a), { bottom: true });
    sg.box(x - 2.1, 4.6, z - 1.9, x + 2.1, 4.9, z + 1.9, C(0xfff7ec));
    for (const [ox, oz] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) sg.box(x + ox - 0.12, 0.18, z + oz - 0.12, x + ox + 0.12, 2.2, z + oz + 0.12, C(0xe9e2d6));
    addCollider(x - 1.8, z - 1.6, x + 1.8, z + 1.6, 4.9, 't');
    for (let k = 0; k < 3; k++) {
      const ux = CITY + 30 + srand() * 40, uz = z + 20 + srand() * 30;
      sg.box(ux - 0.05, 0.18, uz - 0.05, ux + 0.05, 2.4, uz + 0.05, C(0xeeeeee));
      const uc = C(spick([0xff5b3a, 0x19d3a2, 0xffd23f, 0x2f7bff, 0xff7eb6]));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(ux, 2.45, uz), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      sg.boxM(m, 2.6, 0.2, 2.6, uc);
      sg.box(ux + 0.6, 0.18, uz - 0.5, ux + 2.4, 0.28, uz + 0.5, C(0xfff7ec));
    }
  }
  // beach helipad and bikes
  helipad(CITY + 46, 10, 0.21);
  parkSpots.push({ x: CITY + 46, z: 10, h: -Math.PI / 2, type: 'heli' });
  parkSpots.push({ x: CITY + 28, z: 150, h: 0, type: 'dirtbike' }, { x: CITY + 32, z: 565, h: Math.PI, type: 'dirtbike' }, { x: CITY + 18, z: 3.5 * P + 14, h: Math.PI, type: 'sportbike' }, { x: 150, z: 690, h: Math.PI, type: 'sportbike' });
  for (const z of [200, PIERZ - 40, PIERZ + 40, 900, 1150]) parkSpots.push({ x: SHORE + 32, z, h: 0, type: 'jetski' });
  // Sunline Marina: a jetty with jetskis moored either side
  {
    const M = MARINA, mz = (M.z0 + M.z1) / 2;
    sg.box(M.x0, -2.5, M.z0, M.x1, 0.25, M.z1, C(0xb08a62));
    for (let x = M.x0 + 3; x < M.x1; x += 2.4) mg.flat(x, M.z0, x + 0.1, M.z1, 0.27, C(0x8c6a48));
    for (let x = M.x0 + 12; x < M.x1; x += 12) for (const z of [M.z0 - 0.2, M.z1 + 0.2]) sg.box(x - 0.2, -2.5, z - 0.2, x + 0.2, 1.0, z + 0.2, C(0x7a5c3e));
    mapRects.push([M.x0, M.z0, M.x1, M.z1, 'pier']);
    for (const x of [SHORE + 26, SHORE + 38, SHORE + 50]) parkSpots.push({ x, z: M.z0 - 2.6, h: Math.PI / 2, type: 'jetski' }, { x, z: M.z1 + 2.6, h: Math.PI / 2, type: 'jetski' });
    for (const x of [SHORE + 32, SHORE + 56]) { ladder(x, M.z0, 0, -1, 0.25, 2.5); ladder(x, M.z1, 0, 1, 0.25, 2.5); }
    ladder(M.x1, mz, 1, 0, 0.25, 2.2);
    sg.box(SHORE - 34, 0.18, M.z0 - 12, SHORE - 20, 3.6, M.z0 - 2, C(0x19d3a2), { top: C(0xfff7ec) });
    addCollider(SHORE - 34, M.z0 - 12, SHORE - 20, M.z0 - 2, 3.6, 'b'); mapRects.push([SHORE - 34, M.z0 - 12, SHORE - 20, M.z0 - 2, 'b']);
    sign('SUNLINE MARINA', SHORE - 19.9, 4.4, M.z0 - 7, Math.PI / 2, 12, 1.8, '#19d3a2', '#1b0d12', true);
    TOKEN_EXTRA.push([M.x1 - 2.5, mz, 1.4], [CITY + 40, CITYZ - 20, 1.2]);
  }
  // pier
  sg.box(PIER0, -2.5, PIERZ - 6, PIER1, 0.6, PIERZ + 6, C(0x9c7a55));
  for (let x = PIER0 + 4; x < PIER1; x += 3.2) mg.flat(x, PIERZ - 6, x + 0.12, PIERZ + 6, 0.62, C(0x7c5c3c));
  const gaps = [PIER0 + 70, PIER0 + 150];
  for (const side of [-1, 1]) {
    const z = PIERZ + side * 5.8;
    let x = PIER0 + 8;
    for (const g of [...gaps, PIER1 + 1.3]) {
      const x2 = g - 1.3;
      sg.box(x, 0.6, z - 0.15, x2, 1.6, z + 0.15, C(0xe9e2d6)); addCollider(x, z - 0.15, x2, z + 0.15, 1.6, 'w');
      x = g + 1.3;
    }
    for (const g of gaps) ladder(g, PIERZ + side * 6, 0, side, 0.6, 1.6);
  }
  sg.box(PIER1 - 0.3, 0.6, PIERZ - 6, PIER1, 1.6, PIERZ - 2.5, C(0xe9e2d6));
  sg.box(PIER1 - 0.3, 0.6, PIERZ + 2.5, PIER1, 1.6, PIERZ + 6, C(0xe9e2d6));
  addCollider(PIER1 - 0.3, PIERZ - 6, PIER1 + 0.2, PIERZ - 2.5, 1.6, 'w');
  addCollider(PIER1 - 0.3, PIERZ + 2.5, PIER1 + 0.2, PIERZ + 6, 1.6, 'w');
  addCollider(PIER1 + 0.2, PIERZ - 2.5, PIER1 + 0.6, PIERZ + 2.5, 1.6, 'w'); // end stop (the boat sits past it)
  sg.box(PIER1 - 30, 0.6, PIERZ - 5.4, PIER1 - 22, 3.6, PIERZ - 2.6, C(0x2f7bff)); // bait shack
  addCollider(PIER1 - 30, PIERZ - 5.4, PIER1 - 22, PIERZ - 2.6, 3.6, 'b');
  for (let x = PIER0 + 10; x < PIER1; x += 18) { lamp(x, PIERZ + 5.4, 0, -1); }
  mapRects.push([PIER0, PIERZ - 6, PIER1, PIERZ + 6, 'pier']);
  // road markings
  const yel = C(0xf2c230), wht = C(0xf4f1ea);
  for (let k = 0; k <= N; k++) { // roads running north-south
    const c = k * P;
    for (let s = 0; s < NZ; s++) {
      const a = s * P + HR, b = (s + 1) * P - HR;
      for (let t = a + 2; t < b - 2; t += 6) mg.flat(c - 0.12, t, c + 0.12, t + 3, 0.03, yel);
      for (const e of [a + 0.6, b - 3.6]) for (let w = -HR + 1; w < HR - 1; w += 1.6) mg.flat(c + w, e, c + w + 0.8, e + 3, 0.03, wht);
    }
  }
  for (let k = 0; k <= NZ; k++) { // roads running east-west
    const c = k * P;
    for (let s = 0; s < N; s++) {
      const a = s * P + HR, b = (s + 1) * P - HR;
      for (let t = a + 2; t < b - 2; t += 6) mg.flat(t, c - 0.12, t + 3, c + 0.12, 0.03, yel);
      for (const e of [a + 0.6, b - 3.6]) for (let w = -HR + 1; w < HR - 1; w += 1.6) mg.flat(e, c + w, e + 3, c + w + 0.8, 0.03, wht);
    }
  }
  // blocks
  for (let i = 0; i < N; i++) for (let j = 0; j < NZ; j++) {
    const x0 = i * P + HR, z0 = j * P + HR, x1 = (i + 1) * P - HR, z1 = (j + 1) * P - HR;
    const ix0 = x0 + SWK, iz0 = z0 + SWK, ix1 = x1 - SWK, iz1 = z1 - SWK;
    const dk = districtOf(i, j);
    sg.box(x0, 0, z0, x1, 0.18, z1, dk === 'beach' || dk === 'diner' ? C(0xd8cbb4) : walk);
    mapRects.push([x0, z0, x1, z1, 'walk']);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // lamps around the block
    for (const [lx, lz, dx, dz] of [[x0 + 1, z0 + 1, -1, 0], [x1 - 1, z1 - 1, 1, 0], [x1 - 1, z0 + 1, 0, -1], [x0 + 1, z1 - 1, 0, 1], [cx, z0 + 1, 0, -1], [cx, z1 - 1, 0, 1], [x0 + 1, cz, -1, 0], [x1 - 1, cz, 1, 0]]) lamp(lx, lz, dx, dz);
    // curbside parking spots
    if (dk !== 'park') for (const [sx, sz, h] of [[cx - 14, z0 - 1.6, Math.PI / 2], [cx + 16, z1 + 1.6, -Math.PI / 2], [x0 - 1.6, cz + 14, Math.PI], [x1 + 1.6, cz - 14, 0]]) if (srand() < 0.55) parkSpots.push({ x: sx, z: sz, h });
    let ped = true;
    if (dk === 'downtown' || dk === 'bank') {
      if (dk === 'bank') {
        tower(ix0 + 4, iz0 + 14, ix1 - 4, iz1 - 4, 74, C(0xc9c1ae), { style: FAC.stone, plain: true });
        sg.box(ix0, 0.18, iz0, ix1, 0.24, iz0 + 14, C(0xd9d0bf)); // plaza
        for (let k = 0; k < 5; k++) sg.box(ix0 + 8 + k * 10, 0.24, iz0 + 12, ix0 + 9.5 + k * 10, 9, iz0 + 13.5, C(0xefe9dc));
        sign('HARBOR TRUST', cx, 12, iz0 + 13.9, Math.PI, 26, 3.2, '#1f2a44', '#f7e7b0');
      } else if (srand() < 0.3) tower(ix0 + 2, iz0 + 2, ix1 - 2, iz1 - 2, 60 + srand() * 70, CV(spick(DCOL.downtown), 0.12));
      else for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const lx0 = ix0 + a * 30 + 1.5, lz0 = iz0 + b * 30 + 1.5;
        if (srand() < 0.1) { roundTree(lx0 + 13, lz0 + 13, 1.2); continue; }
        tower(lx0, lz0, lx0 + 27, lz0 + 27, 28 + Math.pow(srand(), 1.4) * 90, CV(spick(DCOL.downtown), 0.12));
      }
    } else if (dk === 'res') {
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
        const lx0 = ix0 + a * 20, lz0 = iz0 + b * 20;
        if (srand() < 0.16) { roundTree(lx0 + 10, lz0 + 10, 0.9 + srand() * 0.4); continue; }
        const sh = srand() * 3;
        addBuilding(lx0 + 1.5 + sh, lz0 + 1.5, lx0 + 18.5, lz0 + 18.5 - sh, 7 + Math.pow(srand(), 1.3) * 18, CV(spick(DCOL.res), 0.14), C(spick([0x8a5a44, 0x6d6a66, 0x9a4a3a])), { style: [FAC.brick, FAC.brick, FAC.plaster, FAC.plaster, FAC.concrete][(i * 7 + j * 3 + a * 5 + b * 11) % 5], shops: (i + j + a + b) % 3 !== 0 });
      }
    } else if (dk === 'beach' || dk === 'diner') {
      for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) {
        const lx0 = ix0 + a * 30, lz0 = iz0 + b * 20;
        if (dk === 'diner' && a === 1 && b === 0) continue;
        if (srand() < 0.12) { palm(lx0 + 15, lz0 + 10); continue; }
        addBuilding(lx0 + 2, lz0 + 1.5, lx0 + 28, lz0 + 18.5, 6 + Math.pow(srand(), 1.5) * 12, CV(spick(DCOL.beach), 0.08), C(0xf4efe6), { shops: true });
      }
      if (dk === 'diner') { // Rosa's: low chrome-and-mint diner facing the north road
        const dx0 = ix0 + 32, dz0 = iz0 + 2;
        sg.box(dx0, 0.18, dz0, dx0 + 24, 5, dz0 + 14, C(0x9fe3cf));
        sg.box(dx0 - 0.3, 3.6, dz0 - 0.3, dx0 + 24.3, 4.2, dz0 + 14.3, C(0xff5b3a));
        sg.box(dx0 + 1, 1.2, dz0 - 0.05, dx0 + 23, 3.2, dz0 + 0.1, C(0x2b3d4f));
        addCollider(dx0, dz0, dx0 + 24, dz0 + 14, 5, 'b');
        mapRects.push([dx0, dz0, dx0 + 24, dz0 + 14, 'b']);
        sign("ROSA'S DINER", dx0 + 12, 6.6, dz0 - 0.4, Math.PI, 16, 2.8, '#ff5b3a', '#fff7ec', true);
      }
      for (let k = 0; k < 4; k++) palm(lerp(x0 + 2, x1 - 2, (k + 0.5) / 4), z0 + 2, 0.9);
    } else if (dk === 'docks' || dk === 'garage' || dk === 'fish') {
      ped = srand() < 0.3;
      sg.flat(ix0, iz0, ix1, iz1, 0.2, C(0x55575c));
      mapRects.push([ix0, iz0, ix1, iz1, 'lot']);
      const wh = CV(spick([0x8e9aa3, 0xa29a8a, 0x7f8f84, 0x9b8576]), 0.1);
      const wz0 = dk === 'docks' ? iz0 + 30 : iz0 + 32;
      metalBox(ix0 + 2, 0.18, wz0, ix1 - 2, 11 + srand() * 3, iz1 - 2, wh, { top: C(0x6d6f73), ao: 0.55 });
      sg.box(cx - 6, 0.2, wz0 - 0.05, cx + 6, 6, wz0 + 0.1, C(0x3a3d42));
      addCollider(ix0 + 2, wz0, ix1 - 2, iz1 - 2, 12, 'b');
      mapRects.push([ix0 + 2, wz0, ix1 - 2, iz1 - 2, 'b']);
      if (dk === 'docks') {
        for (let k = 0; k < 4; k++) {
          const sx = ix0 + 4 + k * 14, h = 1 + Math.floor(srand() * 3);
          for (let l = 0; l < h; l++) metalBox(sx, 0.2 + l * 2.6, iz0 + 5, sx + 6, 0.2 + (l + 1) * 2.6 - 0.05, iz0 + 17, CV(spick(CONT), 0.15));
          addCollider(sx, iz0 + 5, sx + 6, iz0 + 17, 0.2 + h * 2.6, 'b');
          mapRects.push([sx, iz0 + 5, sx + 6, iz0 + 17, 'b']);
        }
      } else if (dk === 'garage') {
        sign('VEGA AUTO & FREIGHT', cx, 8.2, wz0 - 0.1, Math.PI, 26, 2.8, '#19d3a2', '#1b0d12', true);
      } else {
        sign('BIG TUNA SEAFOOD', cx, 8.2, wz0 - 0.1, Math.PI, 24, 2.8, '#2f7bff', '#fff7ec', true);
        for (let k = 0; k < 3; k++) sg.box(ix0 + 6 + k * 4, 0.2, iz0 + 24, ix0 + 9 + k * 4, 1.4, iz0 + 27, C(0x6a8fb0));
      }
    } else if (dk === 'park') {
      sg.flat(ix0, iz0, ix1, iz1, 0.2, grass);
      mapRects.push([ix0, iz0, ix1, iz1, 'park']);
      sg.flat(cx - 1.5, iz0, cx + 1.5, iz1, 0.21, C(0xd8cbb4)); sg.flat(ix0, cz - 1.5, ix1, cz + 1.5, 0.21, C(0xd8cbb4));
      sg.flat(cx - 9, cz + 8, cx + 9, cz + 22, 0.22, C(0x4fb3d9));
      for (let k = 0; k < 14; k++) {
        const tx = lerp(ix0 + 3, ix1 - 3, srand()), tz = lerp(iz0 + 3, iz1 - 3, srand());
        if (Math.abs(tx - cx) < 4 || Math.abs(tz - cz) < 4) continue;
        if (tz > cz + 6 && Math.abs(tx - cx) < 12) continue;
        if (i === 5 && tz > cz - 6 && tz < cz + 6) continue;
        roundTree(tx, tz, 0.8 + srand() * 0.6);
      }
    } else if (dk === 'police') {
      addBuilding(ix0 + 4, iz0 + 18, ix1 - 4, iz1 - 4, 15, C(0xdfe6ee), C(0x2f5fa8), { style: FAC.concrete, plain: true });
      sg.flat(ix0, iz0, ix1, iz0 + 18, 0.2, C(0x55575c));
      sign('SUNLINE PD', cx, 11, iz0 + 17.9, Math.PI, 18, 2.6, '#1d3d7a', '#ffffff', true);
    } else if (dk === 'hospital') {
      addBuilding(ix0 + 2, iz0 + 16, ix1 - 2, iz1 - 2, 24, C(0xf2f2ee), C(0xcfd6d6), { style: FAC.concrete, plain: true, gear: false });
      sg.flat(ix0, iz0, ix1, iz0 + 16, 0.2, C(0x55575c));
      sign('ST. ANSELM GENERAL', cx, 19, iz0 + 15.9, Math.PI, 26, 2.8, '#ffffff', '#1a7f5a');
      helipad(cx, (iz0 + 16 + iz1 - 2) / 2, 24.03);
      parkSpots.push({ x: cx, z: (iz0 + 16 + iz1 - 2) / 2, h: 0, type: 'heli', roof: true });
      sign('+', ix0 + 8, 19, iz0 + 15.9, Math.PI, 4, 4, '#1a9f6a', '#ffffff', true);
    } else if (dk === 'grill') {
      for (let a = 0; a < 2; a++) addBuilding(ix0 + a * 31 + 1, iz0 + 22, ix0 + a * 31 + 28, iz1 - 2, 9 + srand() * 10, CV(spick(DCOL.res), 0.1), null, { style: FAC.stone, plain: true });
      sg.flat(ix0, iz0, ix1, iz0 + 22, 0.2, C(0x55575c));
      sign('SEAGRASS GRILL', ix0 + 15, 6.5, iz0 + 21.9, Math.PI, 18, 2.4, '#2d6a4f', '#fff7ec', true);
    } else if (dk === 'villa') { // Palm Hollow: low villas, pools, hedges you can vault
      sg.flat(ix0, iz0, ix1, iz1, 0.2, C(0x7fb85e));
      mapRects.push([ix0, iz0, ix1, iz1, 'park']);
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const lx0 = ix0 + a * 30, lz0 = iz0 + b * 30, w = 15 + srand() * 4, d = 9 + srand() * 3, hx = lx0 + 3 + srand() * 3, hz = lz0 + 2.5;
        addBuilding(hx, hz, hx + w, hz + d, 5 + srand() * 3, CV(spick([0xfff7ec, 0xf3e9d8, 0xffe4cc, 0xe8f1ee]), 0.05), C(spick([0xc8643c, 0xb5523a, 0x8d8f94])));
        const px0 = hx + 1, pz0 = hz + d + 3;
        sg.box(px0 - 0.6, 0.2, pz0 - 0.6, px0 + 9.6, 0.32, pz0 + 5.6, C(0xf4efe6));
        sg.flat(px0, pz0, px0 + 9, pz0 + 5, 0.33, C(0x3cc7e8));
        sg.box(lx0 + 0.5, 0.2, lz0 + 28.6, lx0 + 29.5, 1.25, lz0 + 29.4, C(0x3f7f3a));
        addCollider(lx0 + 0.5, lz0 + 28.6, lx0 + 29.5, lz0 + 29.4, 1.25, 'h');
        palm(lx0 + 26.5, lz0 + 6, 0.95);
        if (a === 1 && b === 1 && i === 2 && j === 11) TOKEN_EXTRA.push([px0 + 4.5, pz0 + 2.5, 1.4]);
      }
    } else if (dk === 'port') { // Port Sunline: container stacks and quay cranes
      ped = false;
      sg.flat(ix0, iz0, ix1, iz1, 0.2, C(0x55575c));
      mapRects.push([ix0, iz0, ix1, iz1, 'lot']);
      const stairs = i === 2 && j === NZ - 2;
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
        if (stairs && r === 1) continue;
        if (srand() < 0.2) continue;
        const sx = ix0 + 2 + k * 14.5, sz = iz0 + 4 + r * 19, h = 1 + Math.floor(srand() * 3);
        for (let l = 0; l < h; l++) metalBox(sx, 0.2 + l * 2.6, sz, sx + 12, 0.2 + (l + 1) * 2.6 - 0.05, sz + 2.5, CV(spick(CONT), 0.15));
        addCollider(sx, sz, sx + 12, sz + 2.5, 0.2 + h * 2.6, 'b'); mapRects.push([sx, sz, sx + 12, sz + 2.5, 'b']);
      }
      if (stairs) { // a climbable staircase of containers with a Sun Token on top
        const sz = iz0 + 23;
        for (let s = 0; s < 3; s++) {
          const sx = ix0 + 8 + s * 6;
          for (let l = 0; l <= s; l++) metalBox(sx, 0.2 + l * 2.6, sz, sx + 6, 0.2 + (l + 1) * 2.6 - 0.05, sz + 6, CV(spick(CONT), 0.15));
          addCollider(sx, sz, sx + 6, sz + 6, 0.2 + (s + 1) * 2.6, 'b'); mapRects.push([sx, sz, sx + 6, sz + 6, 'b']);
        }
        TOKEN_EXTRA.push([ix0 + 23, sz + 3, 8.0 + 1.3]);
      }
      if (j === NZ - 1) crane(cx, (j + 1) * P + HR + 1, C(i % 2 ? 0xffb000 : 0x2f7bff));
    } else if (dk === 'ballpark') {
      sg.flat(ix0, iz0, ix1, iz1, 0.2, C(0x5aa845));
      mapRects.push([ix0, iz0, ix1, iz1, 'park']);
      const m4 = new THREE.Matrix4().compose(new THREE.Vector3(cx + 6, 0.22, cz + 8), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 4, 0)), new THREE.Vector3(1, 1, 1));
      sg.boxM(m4, 16, 0.03, 16, C(0xc9915c));
      for (let s = 0; s < 3; s++) { // stepped stands: climbable one tier at a time
        const zs = iz0 + (2 - s) * 3, xs = ix0 + (2 - s) * 3, h = 0.2 + (s + 1) * 2.2, col = C(s % 2 ? 0x2f7bff : 0x1e5fc2);
        sg.box(ix0, 0.2, zs, ix1, h, zs + 3, col); addCollider(ix0, zs, ix1, zs + 3, h, 'b');
        sg.box(xs, 0.2, iz0 + 9, xs + 3, h, iz1, col); addCollider(xs, iz0 + 9, xs + 3, iz1, h, 'b');
      }
      mapRects.push([ix0, iz0, ix1, iz0 + 9, 'b'], [ix0, iz0 + 9, ix0 + 9, iz1, 'b']);
      for (const [lx, lz] of [[ix1 - 2, iz0 + 11], [ix1 - 2, iz1 - 2], [ix0 + 11, iz1 - 2]]) { sg.box(lx - 0.25, 0.2, lz - 0.25, lx + 0.25, 18, lz + 0.25, C(0x3b3f45)); lampG2(lx, lz); addCollider(lx - 0.3, lz - 0.3, lx + 0.3, lz + 0.3, 18, 'p2'); }
      sign('SUNLINE BALLPARK', cx, 3.5, iz0 - 0.12, Math.PI, 20, 2.4, '#1e5fc2', '#fff7ec', true);
      TOKEN_EXTRA.push([cx + 6, cz + 8, 1.2]);
    } else if (dk === 'heliport') {
      ped = false;
      sg.flat(ix0, iz0, ix1, iz1, 0.2, C(0x4a4c52));
      mapRects.push([ix0, iz0, ix1, iz1, 'lot']);
      helipad(ix0 + 15, iz0 + 15, 0.23); helipad(ix0 + 45, iz0 + 15, 0.23);
      metalBox(ix0 + 4, 0.18, iz1 - 22, ix1 - 4, 10, iz1 - 2, C(0xdfe6ee), { top: C(0x8d8f94), ao: 0.6 });
      sg.box(cx - 12, 0.2, iz1 - 22.08, cx + 12, 7, iz1 - 21.95, C(0x3a3d42));
      addCollider(ix0 + 4, iz1 - 22, ix1 - 4, iz1 - 2, 10, 'b'); mapRects.push([ix0 + 4, iz1 - 22, ix1 - 4, iz1 - 2, 'b']);
      sign('SUNLINE AIR TOURS', cx, 8.4, iz1 - 22.12, Math.PI, 22, 2.4, '#2f7bff', '#fff7ec', true);
      parkSpots.push({ x: ix0 + 15, z: iz0 + 15, h: Math.PI, type: 'heli' }, { x: ix0 + 45, z: iz0 + 15, h: Math.PI, type: 'heli' });
    } else if (dk === 'shops') { buildStripMall(i, j, ix0, iz0, ix1, iz1, cx);
    } else if (dk === 'jewel') { buildJeweler(i, j, ix0, iz0, ix1, iz1, cx);
    } else if (dk === 'lot') {
      sg.flat(ix0, iz0, ix1, iz1, 0.2, C(0x4a4c52));
      mapRects.push([ix0, iz0, ix1, iz1, 'lot']);
      for (let a = 0; a < 2; a++) for (let k = 0; k < 9; k++) {
        const sx = ix0 + 4 + k * 6.2, sz = a ? iz1 - 6 : iz0 + 6;
        mg.flat(sx - 0.08, sz - 5, sx + 0.08, sz + 5, 0.23, wht);
        if (k < 8 && srand() < 0.7) parkSpots.push({ x: sx + 3.1, z: sz, h: a ? Math.PI : 0, lot: true });
      }
      sign('HARBOR ST. PARKING', cx, 4.5, z0 + 0.5, Math.PI, 14, 2, '#1b0d12', '#ffd23f');
      sg.box(cx - 0.1, 0.18, z0 + 0.4, cx + 0.1, 3.4, z0 + 0.6, C(0x3b3f45));
    }
    if (ped) pedBlocks.push([i, j]);
  }
  for (const r of ramps) { wedge(r, C(0x8a8a8a)); }
  buildCauseway(); buildBase();

  // assemble meshes
  const [wt, we, wrm] = windowTextures();
  const bmat = addDetail(new THREE.MeshStandardMaterial({ map: wt, emissiveMap: we, emissive: 0xffffff, emissiveIntensity: 0, roughnessMap: wrm, metalnessMap: wrm, roughness: 1, metalness: 1, vertexColors: true }), 0.4, 'wall'); envMat(bmat, 0.6);
  buildBuildingMeshes(bmat);
  const smat = envMat(addDetail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }), 1.0, 'ground'), 0.15);
  const sm = new THREE.Mesh(sg.build(), smat); sm.castShadow = sm.receiveShadow = true; scene.add(sm);
  const mm = new THREE.Mesh(mg.build(), envMat(addDetail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 0.75, 'paint'), 0.15));
  mm.receiveShadow = true; scene.add(mm);
  const lmat = new THREE.MeshBasicMaterial({ color: 0x777766 });
  const pmat = new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,214,150,0.55)', 'rgba(255,214,150,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  buildLamps(lmat, pmat);
  buildTrees(); buildBushes(); buildFence();
  // ocean
  const wc = document.createElement('canvas'); wc.width = wc.height = 128;
  const wg = wc.getContext('2d'); wg.fillStyle = '#ffffff'; wg.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 60; k++) { wg.strokeStyle = `rgba(150,200,230,${0.25 + Math.random() * 0.35})`; wg.lineWidth = 1 + Math.random() * 2; wg.beginPath(); const y = Math.random() * 128, x = Math.random() * 128; wg.moveTo(x, y); wg.quadraticCurveTo(x + 8, y - 3, x + 18, y); wg.stroke(); }
  const wtex = new THREE.CanvasTexture(wc); wtex.wrapS = wtex.wrapT = THREE.RepeatWrapping; wtex.repeat.set(260, 260);
  const omat = new THREE.MeshPhongMaterial({ color: 0x1e86b8, map: wtex, shininess: 90, specular: 0x9fd8ff });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000), makeWaterMat()); void omat;
  ocean.rotation.x = -Math.PI / 2; ocean.position.set(CITY / 2, WATER_Y, CITYZ / 2); ocean.receiveShadow = true; scene.add(ocean);
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(6, CITYZ + 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(SHORE + 9.5, WATER_Y + 0.03, CITYZ / 2); foam.visible = false; // the water shader draws the surf
  return { bmat, lmat, pmat, wtex, foam, ocean };
}
