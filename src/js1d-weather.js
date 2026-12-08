// ---------- weather: clouds, rain, storms, wet streets with puddles, lightning, rainbows ----------
const WEATHER = { kind: 'clear', rain: 0, cloud: 0, wet: 0, next: 200, flash: 0, boltT: 6, rainbow: 0, peakRain: 0, thunder: [] };
const WKINDS = { clear: [0, 0], cloudy: [0, 0.6], rain: [0.65, 0.85], storm: [1, 1] };
const WNAMES = { clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', storm: 'Thunderstorm' };
const WET_U = { wet: { value: 0 }, rain: { value: 0 }, rt: { value: 0 }, night: { value: 0 } };
skyU.overcast = { value: 0 }; skyU.flash = { value: 0 }; skyU.rainbow = { value: 0 };

function setWeather(kind, instant) {
  if (!WKINDS[kind]) kind = 'clear';
  WEATHER.kind = kind;
  if (instant) { WEATHER.rain = WKINDS[kind][0]; WEATHER.cloud = WKINDS[kind][1]; WEATHER.wet = WEATHER.rain > 0 ? 0.9 : 0; }
}
function weatherMode() { return (typeof settings !== 'undefined' && settings.weather) || 'dynamic'; }

// rain: thousands of short streaks that live in a box around the camera, animated on the GPU
const RAIN = (() => {
  const N = 9000, pos = new Float32Array(N * 2 * 3), seed = new Float32Array(N * 2 * 3);
  for (let i = 0; i < N; i++) {
    const x = Math.random(), y = Math.random(), z = Math.random(), s = Math.random();
    for (let k = 0; k < 2; k++) { seed.set([x, y, z], (i * 2 + k) * 3); pos.set([k, s, 0], (i * 2 + k) * 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const U = { cam: { value: new THREE.Vector3() }, t: { value: 0 }, amt: { value: 0 }, col: { value: new THREE.Color() }, wind: { value: new THREE.Vector2(2, 1) } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec3 seed; uniform vec3 cam; uniform float t; uniform float amt; uniform vec2 wind; varying float vA;
void main(){
  vec3 B = vec3(46.0, 30.0, 46.0);
  float sp = 24.0 + position.y * 8.0;
  vec3 p = seed * B + vec3(wind.x, -sp, wind.y) * t;
  p = mod(p - cam + B * 0.5, B) - B * 0.5 + cam;
  vec3 v = normalize(vec3(wind.x, -sp, wind.y));
  p -= v * position.x * (0.55 + position.y * 0.35);
  float keep = step(position.y, amt);
  float d = length(p - cam);
  vA = keep * (1.0 - smoothstep(14.0, 23.0, d)) * smoothstep(0.6, 2.5, d);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: 'uniform vec3 col; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(col, vA * 0.42); }'
  });
  const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
  return { m, U };
})();

// wet-road light streaks: each street lamp (and each car's lights) paints a long glowing smear toward the viewer
const STREAK_VS = `attribute vec2 uvq; uniform float len; uniform float wid; varying vec2 vQ;
void main(){
  #ifdef USE_INSTANCING
    if (abs(instanceMatrix[0].x) + abs(instanceMatrix[0].z) < 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 foot = (modelMatrix * instanceMatrix * vec4(1.8, 0.22, 0.0, 1.0)).xyz;
  #else
    vec3 foot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; foot.y = max(foot.y, 0.0) + 0.04;
  #endif
  vec2 dir = cameraPosition.xz - foot.xz; float dl = length(dir); dir = dl > 0.01 ? dir / dl : vec2(0.0, 1.0);
  vec2 perp = vec2(-dir.y, dir.x);
  float L = min(len, dl * 0.8);
  vec3 p = foot + vec3(dir.x, 0.0, dir.y) * (uvq.y * L - 0.6) + vec3(perp.x, 0.0, perp.y) * uvq.x * wid;
  vQ = uvq;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const STREAK_FS = `uniform vec3 col; uniform float op; uniform float rt; varying vec2 vQ;
void main(){
  float a = pow(1.0 - vQ.y, 1.6) * exp(-vQ.x * vQ.x * 3.5);
  a *= 0.65 + 0.35 * sin(vQ.y * 38.0 + rt * 3.0 + vQ.x * 5.0);
  gl_FragColor = vec4(col * a * op, 1.0);
}`;
function streakGeo() {
  const g = new THREE.BufferGeometry(), q = [], uv = [];
  for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { q.push(0, 0, 0); uv.push(u, v); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('uvq', new THREE.Float32BufferAttribute(uv, 2));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return g;
}
const STREAK_GEO = streakGeo();
function streakMat(color, len, wid) {
  return new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(color) }, op: { value: 0 }, rt: WET_U.rt, len: { value: len }, wid: { value: wid } },
    vertexShader: STREAK_VS, fragmentShader: STREAK_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8
  });
}
const STREAK_LAMP = streakMat(0xffc98a, 15, 0.55), STREAK_HEAD = streakMat(0xfff0d0, 11, 0.9), STREAK_TAIL = streakMat(0xff3030, 7, 0.75);

// the sky turns grey, the light goes flat, the fog closes in
function updateWeather(dt) {
  const W = WEATHER, mode = weatherMode();
  if (mode !== 'dynamic') { if (W.kind !== mode) W.kind = mode; }
  else if (GAME.state === 'play') {
    W.next -= dt;
    if (W.next <= 0) {
      const r = Math.random(), was = W.kind;
      W.kind = r < 0.42 ? 'clear' : r < 0.64 ? 'cloudy' : r < 0.86 ? 'rain' : 'storm';
      W.next = rand(160, 330);
      if (W.kind !== was && (W.kind === 'rain' || W.kind === 'storm')) notify(W.kind === 'storm' ? 'A <b>thunderstorm</b> is rolling in off the Gulf.' : '<b>Rain</b> on the way. Roads get slick.');
    }
  }
  const [tr, tc] = WKINDS[W.kind];
  W.cloud += clamp(tc - W.cloud, -dt * 0.04, dt * 0.04);
  W.rain += clamp((W.cloud > tc * 0.7 ? tr : 0) - W.rain, -dt * 0.05, dt * 0.05);
  W.wet = clamp(W.wet + (W.rain > 0.05 ? dt * 0.05 * (0.4 + W.rain) : -dt * 0.006), 0, 1);
  W.peakRain = Math.max(W.peakRain * Math.exp(-dt / 200), W.rain);
  // a rainbow when the rain stops while the sun is up
  if (W.rain < 0.05 && W.peakRain > 0.5 && W.cloud < 0.55 && world.night < 0.2) W.rainbow = Math.min(1, W.rainbow + dt * 0.1); else W.rainbow = Math.max(0, W.rainbow - dt * 0.03);
  if (W.rainbow > 0.99) W.peakRain = 0;
  // lightning
  W.flash = Math.max(0, W.flash - dt * 6);
  if (W.kind === 'storm' && W.rain > 0.6) {
    W.boltT -= dt;
    if (W.boltT <= 0) { W.boltT = rand(5, 16); W.flash = 1; GAME.after(0.12, () => { WEATHER.flash = Math.max(WEATHER.flash, 0.7); }); const delay = rand(0.4, 2.6); setTimeout(() => sfx.thunder(1.4 - delay * 0.35), delay * 1000); }
  }
  WIND.t.value += dt * (1 + W.rain * 1.4); WIND.amt.value = 0.8 + W.cloud * 1.0 + (W.kind === 'storm' ? W.rain * 2.2 : W.rain * 0.8);
  WET_U.wet.value = W.wet; WET_U.night.value = world.night; WET_U.rain.value = W.rain; WET_U.rt.value += dt;
}
const _grey = new THREE.Color();
function applyWeatherLook() {
  const W = WEATHER, oc = W.cloud, n = world.night;
  skyU.overcast.value = oc; skyU.flash.value = W.flash; skyU.rainbow.value = W.rainbow;
  sun.intensity *= 1 - 0.78 * oc; hemi.intensity *= 1 - 0.25 * oc; amb.intensity *= 1 + 0.5 * oc;
  hemi.intensity += W.flash * 2.2;
  _grey.setRGB(0.52, 0.56, 0.6).multiplyScalar(lerp(1, 0.14, n));
  scene.fog.color.lerp(_grey, oc * 0.7);
  if (W.flash > 0) scene.fog.color.lerp(_white, W.flash * 0.5);
  renderer.setClearColor(scene.fog.color);
  scene.fog.near = (GFX.fogN || 200) * (1 - 0.65 * W.rain); scene.fog.far = (GFX.fogF || 1000) * (1 - 0.55 * W.rain);
  WATER_U.rain.value = W.rain;
  // rain streaks
  const on = W.rain > 0.02 && GAME.state !== 'title';
  RAIN.m.visible = on || (W.rain > 0.02);
  const lvl = { ultra: 1, high: 0.75, medium: 0.45, low: 0.25 }[GFX.level] || 0.5;
  RAIN.U.amt.value = W.rain * lvl; RAIN.U.t.value = WET_U.rt.value; RAIN.U.cam.value.copy(camera.position);
  RAIN.U.wind.value.set(2 + W.rain * 3, 1.2);
  RAIN.U.col.value.setRGB(0.75, 0.8, 0.88).multiplyScalar(lerp(0.9, 0.35, n) + W.flash * 0.8);
  // light smears on wet asphalt
  const so = W.wet * n;
  STREAK_LAMP.uniforms.op.value = so * 1.1; STREAK_HEAD.uniforms.op.value = so * 0.9; STREAK_TAIL.uniforms.op.value = so * 0.9;
  STREAK_LAMP.visible = STREAK_HEAD.visible = STREAK_TAIL.visible = so > 0.02;
  // splashes around the camera
  if (W.rain > 0.1 && GFX.level !== 'low') {
    const c = camera.position, k = Math.random() < W.rain * 0.9 ? 2 : 0;
    for (let i = 0; i < k; i++) {
      const x = c.x + rand(-12, 12), z = c.z + rand(-12, 12), y = Math.max(heightAt(x, z), WATER_Y);
      FX.emit(x, y + 0.05, z, rand(-0.6, 0.6), rand(0.8, 1.6), rand(-0.6, 0.6), 0.22, 0.1, -0.01, 0.85, 0.88, 0.92);
    }
  }
  // rain on the roof
  if (AU.ctx) {
    if (!AU.rain) {
      const s = AU.ctx.createBufferSource(), f = AU.ctx.createBiquadFilter(), g = AU.ctx.createGain();
      s.buffer = AU.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.4; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(AU.sfx); s.start(); AU.rain = g;
    }
    AU.rain.gain.setTargetAtTime(GAME.state === 'paused' ? 0 : W.rain * (player.vehicle ? 0.16 : 0.1), AU.ctx.currentTime, 0.3);
  }
}
