// ---------- graphics: HDR pipeline, bloom, grading, reflections, water, detail ----------
const LEVELS = ['low', 'medium', 'high', 'ultra'];
const HDR_OK = renderer.capabilities.isWebGL2 || !!renderer.extensions.get('OES_texture_half_float');
const GFX = { level: 'high', post: false, bloomOn: false, rt: null, fsq: null, finalU: null, bloom: null, envRT: null, envOn: false, lastEnvH: -99, lastEnvT: 0, shadowExt: 85, fpsT: 0, fpsN: 0, lockUp: false, autoLevel: null, lastT: performance.now() };

// tileable value noise: a p x p lattice sampled at (u, v) in [0, 1), wrapping at the edges
const lattice = (p, seed) => { const a = new Float32Array(p * p); let s = seed; for (let i = 0; i < a.length; i++) { s = s * 16807 % 2147483647; a[i] = s / 2147483647; } return a; };
const vnoise = (lat, p, u, v) => {
  const fx = u * p, fy = v * p, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), at = (i, j) => lat[(((j % p) + p) % p) * p + (((i % p) + p) % p)];
  return lerp(lerp(at(ix, iy), at(ix + 1, iy), sx), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), sx), sy);
};
// tileable detail noise: R = fine grain, G = large blotches (dirt, wear, sun-bleaching)
const DETAIL_TEX = (() => {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), img = g.createImageData(S, S);
  const sample = (lat, p, x, y) => vnoise(lat, p, x / S, y / S);
  const fine = [[8, 0.36, 11], [16, 0.26, 23], [32, 0.18, 37], [64, 0.12, 53], [128, 0.08, 71]].map(([p, w, s]) => [p, w, lattice(p, s)]);
  const big = [[4, 0.6, 91], [8, 0.4, 97]].map(([p, w, s]) => [p, w, lattice(p, s)]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let r = 0, gg = 0;
    for (const [p, w, l] of fine) r += w * sample(l, p, x, y);
    for (const [p, w, l] of big) gg += w * sample(l, p, x, y);
    r += (Math.random() - 0.5) * 0.08;
    const i = (y * S + x) * 4; img.data[i] = clamp(r, 0, 1) * 255; img.data[i + 1] = clamp(gg, 0, 1) * 255; img.data[i + 2] = 0; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
})();
// PBR surface textures, made here so nothing is downloaded. Each is tileable: RG = normal (xy), B = roughness
// (0.5 = the material's own), A = albedo (0.5 = the vertex colour)
function pbrTex(S, fn, bump) {
  const H = new Float32Array(S * S), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = fn(x / S, y / S), i = y * S + x; H[i] = r[0]; d[i * 4 + 2] = clamp(r[1], 0, 1) * 255; d[i * 4 + 3] = clamp(r[2], 0, 1) * 255; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, dx = (H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S]) * bump, dy = (H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]) * bump, l = Math.hypot(dx, dy, 1);
    d[i * 4] = (-dx / l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (-dy / l * 0.5 + 0.5) * 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true;
  return t;
}
const PBR = (() => {
  const L = (p, s) => [p, lattice(p, s)], fbm = (oct, u, v) => { let r = 0, w = 0; for (const [p, l, k] of oct) { r += k * vnoise(l, p, u, v); w += k; } return r / w; };
  const o = (list, seed) => list.map(([p, k], i) => [...L(p, seed + i * 13), k]);
  const hash = (i, j) => { const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); };
  const fine = o([[32, 1], [64, 0.7], [128, 0.5]], 301), grit = o([[128, 1]], 401), blot = o([[4, 1], [8, 0.6]], 501), crk = o([[3, 1], [6, 0.5]], 601), crm = o([[2, 1], [4, 0.5]], 701);
  const rip = o([[4, 1]], 801), blade = o([[64, 1], [128, 1]], 901), clump = o([[8, 1], [16, 0.5]], 1001), stuc = o([[32, 1], [64, 0.8], [16, 0.5]], 1101);
  // asphalt, 4 m: aggregate grit, light and dark stones, a few cracks
  const asph = pbrTex(256, (u, v) => {
    const f = fbm(fine, u, v), gr = fbm(grit, u, v), b = fbm(blot, u, v);
    const ridge = 1 - Math.abs(2 * fbm(crk, u, v) - 1), crack = smooth(0.968, 0.99, ridge) * smooth(0.56, 0.66, fbm(crm, u, v));
    const stone = gr > 0.72 ? 1 : gr < 0.26 ? -1 : 0;
    return [f * 0.7 + gr * 0.5 + stone * 0.25 - crack * 0.9, 0.5 + (f - 0.5) * 0.4 + crack * 0.25, 0.5 + (f - 0.5) * 0.35 + stone * 0.12 + (b - 0.5) * 0.25 - crack * 0.2];
  }, 2.2);
  // paving, 3 m: 4 x 4 slabs of 75 cm with bevelled joints, each slab its own shade
  const tile = pbrTex(256, (u, v) => {
    const cu = u * 4, cv = v * 4, fu = cu - Math.floor(cu), fv = cv - Math.floor(cv), e = Math.min(fu, 1 - fu, fv, 1 - fv);
    const slab = smooth(0.004, 0.03, e), tone = hash(Math.floor(cu), Math.floor(cv)), f = fbm(fine, u, v);
    return [slab * 0.9 + f * 0.18, 0.5 + (f - 0.5) * 0.3 + (1 - slab) * 0.35, 0.5 + (tone - 0.5) * 0.18 + (f - 0.5) * 0.18 - (1 - slab) * 0.32];
  }, 3.0);
  // sand, 6 m: wind ripples and grain
  const sand = pbrTex(256, (u, v) => {
    const r = Math.sin((v + fbm(rip, u, v) * 0.12) * Math.PI * 2 * 12), gr = fbm(grit, u, v);
    return [r * 0.5 + gr * 0.4, 0.55 + (gr - 0.5) * 0.2, 0.5 + r * 0.05 + (gr - 0.5) * 0.3];
  }, 1.4);
  // grass, 2.5 m: blades in clumps, some dry
  const grass = pbrTex(256, (u, v) => {
    const b = fbm(blade, u, v), c = fbm(clump, u, v);
    return [b * 0.8 + c * 0.4, 0.55 + (b - 0.5) * 0.3, 0.5 + (b - 0.5) * 0.55 + (c - 0.5) * 0.35];
  }, 2.6);
  // plaster, 2.5 m: stucco bumps and faint weathering
  const wall = pbrTex(256, (u, v) => {
    const s = fbm(stuc, u, v), b = fbm(blot, u, v);
    return [s, 0.5 + (s - 0.5) * 0.4, 0.5 + (s - 0.5) * 0.14 + (b - 0.5) * 0.12];
  }, 1.0);
  // running-bond brick, 2.4 m: 10 bricks x 30 courses, every brick its own shade; the joints are marked by high roughness
  const brick = pbrTex(512, (u, v) => {
    const cv = v * 30, row = Math.floor(cv), cu = u * 10 + (row % 2) * 0.5, fu = cu - Math.floor(cu), fv = cv - row, e = Math.min(Math.min(fu, 1 - fu) * 0.24, Math.min(fv, 1 - fv) * 0.08);
    const b = smooth(0.003, 0.009, e), tone = hash(Math.floor(cu) % 10, row), f = fbm(fine, u, v);
    return [b * 0.8 + f * 0.25 * b, b > 0.5 ? 0.42 + (f - 0.5) * 0.3 : 0.95, b > 0.5 ? 0.5 + (tone - 0.5) * 0.42 + (f - 0.5) * 0.3 : 0.52 + (f - 0.5) * 0.2];
  }, 2.0);
  // cast concrete, 4 m: cloudy staining, pinholes, faint board lines
  const conc = pbrTex(256, (u, v) => {
    const b = fbm(blot, u, v), c = fbm(clump, u, v), gr = fbm(grit, u, v), f = fbm(fine, u, v), pin = gr > 0.86 ? 1 : 0, bd = Math.abs((v * 8) % 1 - 0.5) > 0.485 ? 1 : 0;
    return [f * 0.3 - pin * 0.7 - bd * 0.25, 0.5 + (b - 0.5) * 0.3, 0.5 + (b - 0.5) * 0.28 + (c - 0.5) * 0.18 - pin * 0.14 - bd * 0.06];
  }, 1.5);
  // ashlar, 3.2 m: 4 x 8 dressed blocks with recessed joints
  const ashl = pbrTex(256, (u, v) => {
    const cv = v * 8, row = Math.floor(cv), cu = u * 4 + (row % 2) * 0.5, fu = cu - Math.floor(cu), fv = cv - row, e = Math.min(Math.min(fu, 1 - fu) * 0.8, Math.min(fv, 1 - fv) * 0.4);
    const b = smooth(0.006, 0.03, e), tone = hash(Math.floor(cu) % 4 + 31, row), s = fbm(stuc, u, v);
    return [b * 0.9 + s * 0.35, 0.5 + (s - 0.5) * 0.3 + (1 - b) * 0.3, 0.5 + (tone - 0.5) * 0.2 + (s - 0.5) * 0.22 - (1 - b) * 0.25];
  }, 2.4);
  return { asph, tile, sand, grass, wall, brick, conc, ashl, on: { value: 1 } };
})();
// per-material PBR texturing, chosen by `mode`: 'ground' picks asphalt, paving, sand or grass from the vertex colour,
// 'wall' draws whole facades (js1a-buildings.js), 'trim' puts plaster on what sticks out of them, 'paint' gives road markings the asphalt grit
const PBR_GLSL = {
  ground: `
    float lm = dot(vColor.rgb, vec3(0.3333)), grn = vColor.g - max(vColor.r, vColor.b), sb = vColor.r - vColor.b;
    float wG = smoothstep(0.04, 0.1, grn), wS = smoothstep(0.1, 0.18, sb) * (1.0 - wG), wA = smoothstep(0.42, 0.34, lm) * (1.0 - wG) * (1.0 - wS), wT = max(1.0 - wG - wS - wA, 0.0);
    pbrS = vec4(0.0);
    if (wA > 0.01) pbrS += texture2D(tAsph, pbrP * 0.25) * wA;
    if (wT > 0.01) pbrS += texture2D(tTile, pbrP / 3.0) * wT;
    if (wS > 0.01) pbrS += texture2D(tSand, pbrP / 6.0) * wS;
    if (wG > 0.01) pbrS += texture2D(tGrass, pbrP / 2.5) * wG;
    pbrK = 1.0;`,
  wall: WALL_GLSL,
  trim: `
    pbrS = texture2D(tWall, pbrP / 2.5); pbrK = 0.8;`,
  paint: `
    pbrS = texture2D(tAsph, pbrP * 0.25); pbrS.a = mix(0.5, pbrS.a, 0.3);
    pbrK = 0.7;`,
};
// world-space (triplanar) grime, wear and roughness variation for big merged meshes, plus the PBR surface textures
function addDetail(mat, amt, mode) {
  const wall = mode === 'wall';
  mat.onBeforeCompile = sh => {
    if (wall) { sh.uniforms.facSun = skyU.sunDir; sh.uniforms.tBrick = { value: PBR.brick }; sh.uniforms.tConc = { value: PBR.conc }; sh.uniforms.tAshl = { value: PBR.ashl }; }
    sh.uniforms.detailMap = { value: DETAIL_TEX }; sh.uniforms.detailAmt = { value: amt };
    sh.uniforms.tAsph = { value: PBR.asph }; sh.uniforms.tTile = { value: PBR.tile }; sh.uniforms.tSand = { value: PBR.sand }; sh.uniforms.tGrass = { value: PBR.grass }; sh.uniforms.tWall = { value: PBR.wall }; sh.uniforms.pbrOn = PBR.on;
    sh.uniforms.wetAmt = WET_U.wet; sh.uniforms.rainAmt = WET_U.rain; sh.uniforms.rainT = WET_U.rt; sh.uniforms.wetNight = WET_U.night;
    sh.vertexShader = (wall ? 'attribute vec4 fac;\nvarying vec4 vFac;\n' : '') + 'varying vec3 vWP;\nvarying vec3 vWN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vWN = normalize(mat3(modelMatrix) * objectNormal);' + (wall ? '\n  vFac = fac;' : ''));
    sh.fragmentShader = 'uniform sampler2D tAsph;\nuniform sampler2D tTile;\nuniform sampler2D tSand;\nuniform sampler2D tGrass;\nuniform sampler2D tWall;\nuniform float pbrOn;\nuniform sampler2D detailMap;\nuniform float detailAmt;\nuniform float wetAmt;\nuniform float rainAmt;\nuniform float rainT;\nuniform float wetNight;\nvarying vec3 vWP;\nvarying vec3 vWN;\nfloat facK, facR, facM, facS; vec3 facE;\n' + (wall ? WALL_FN : '') + sh.fragmentShader
      .replace('#include <map_fragment>', wall ? '#ifdef USE_MAP\n  if (pbrOn < 0.5) diffuseColor *= texture2D(map, vUv);\n#endif' : '#include <map_fragment>') // Low keeps the painted windows
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 bwt = pow(abs(vWN), vec3(4.0)); bwt /= (bwt.x + bwt.y + bwt.z + 1e-5);
  float dA = texture2D(detailMap, vWP.zy * 0.12).r * bwt.x + texture2D(detailMap, vWP.xz * 0.12).r * bwt.y + texture2D(detailMap, vWP.xy * 0.12).r * bwt.z;
  float dB = texture2D(detailMap, vWP.xz * 0.011 + vWP.y * 0.004).g;
  diffuseColor.rgb *= mix(1.0, (0.76 + 0.48 * dA) * (0.86 + 0.28 * dB), detailAmt);
  float wetK = 0.0, pudK = 0.0;
  if (wetAmt > 0.001) {
    float up = smoothstep(0.75, 0.97, vWN.y);
    float pz = texture2D(detailMap, vWP.xz * 0.045).g + (dA - 0.5) * 0.18;
    wetK = wetAmt * mix(0.3, 1.0, up);
    pudK = smoothstep(0.58, 0.66, pz) * up * smoothstep(0.3, 0.85, wetAmt);
    diffuseColor.rgb *= mix(1.0, 0.52, wetK) * mix(1.0, 0.45, pudK);
  }
  // PBR textures, projected on the world plane the surface faces
  vec3 pbrA = abs(vWN); float pbrUp = step(0.7, pbrA.y);
  vec2 pbrP = pbrUp > 0.5 ? vWP.xz : (pbrA.x > pbrA.z ? vWP.zy : vWP.xy);
  vec4 pbrS = vec4(0.5); float pbrK = 0.0; vec3 pbrN = vWN;
  facK = 0.0; facR = 0.9; facM = 0.0; facS = 1.0; facE = vec3(0.0);
  if (pbrOn > 0.5) {${PBR_GLSL[mode]}
  }
  diffuseColor.rgb *= mix(1.0, pbrS.a * 0.9 + 0.55, pbrK);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  if (facK > 0.5) roughnessFactor = facR;\n  roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.75 + 0.5 * dA, detailAmt), 0.04, 1.0);\n  roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor * (0.45 + 1.1 * pbrS.b), 0.04, 1.0), pbrK);\n  roughnessFactor = mix(mix(roughnessFactor, 0.3, wetK * 0.8), 0.035, pudK);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  if (facK > 0.5) metalnessFactor = facM;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  if (facK > 0.5) totalEmissiveRadiance = emissive * facE;')
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n  reflectedLight.directDiffuse *= facS; reflectedLight.directSpecular *= facS;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (pbrK > 0.01 || facK > 0.5) { // texture relief; standing water fills it in
    vec2 tn = (pbrS.rg * 2.0 - 1.0) * pbrK * (1.0 - pudK);
    vec3 nW = pbrN + (pbrUp > 0.5 ? vec3(tn.x, 0.0, tn.y) : (pbrA.x > pbrA.z ? vec3(0.0, tn.y, tn.x) : vec3(tn.x, tn.y, 0.0)));
    normal = normalize((viewMatrix * vec4(normalize(nW), 0.0)).xyz);
  }
  if (pudK > 0.01 && rainAmt > 0.01) {
    vec2 cp = vWP.xz * 1.7, ci = floor(cp), cf = fract(cp) - 0.5;
    float hh = fract(sin(dot(ci, vec2(12.9898, 78.233))) * 43758.5453);
    float ph = fract(rainT * 1.3 + hh);
    vec2 o2 = vec2(hh - 0.5, fract(hh * 7.13) - 0.5) * 0.4, dv = cf - o2; float dd = length(dv);
    float rg = sin((dd - ph * 0.45) * 55.0) * (1.0 - ph) * (1.0 - smoothstep(ph * 0.45, ph * 0.45 + 0.08, dd)) * step(ph * 0.45 - 0.12, dd);
    vec2 rip = dv / max(dd, 1e-3) * rg;
    normal = normalize(normal + (viewMatrix * vec4(rip.x, 0.0, rip.y, 0.0)).xyz * 0.32 * rainAmt * pudK);
  }`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    radiance *= (1.0 + pudK * 1.1 + wetK * 0.5) * mix(1.0, 0.55, pudK * (1.0 - wetNight));
  #endif`);
  };
  mat.customProgramCacheKey = () => 'detail' + amt + mode;
  return mat;
}

// ocean: travelling waves, sky reflection with Fresnel, HDR sun glints, turquoise shallows, surf foam
const WATER_U = {
  time: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() },
  night: { value: 0 }, fogC: { value: new THREE.Color() }, fogNear: { value: 170 }, fogFar: { value: 820 }, shore: { value: SHORE + 11.5 }, cityZ: { value: CITYZ },
  rain: { value: 0 }, overcast: { value: 0 }, tRefl: { value: null }, reflOn: { value: 0 }, reflM: { value: new THREE.Matrix4() }
};
function makeWaterMat() {
  return new THREE.ShaderMaterial({
    uniforms: WATER_U, fog: false,
    vertexShader: 'varying vec3 vW; varying float vFD; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vFD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `
uniform float time; uniform vec3 sunDir; uniform vec3 sunC; uniform vec3 top; uniform vec3 hor; uniform float night;
uniform vec3 fogC; uniform float fogNear; uniform float fogFar; uniform float shore; uniform float cityZ; uniform float rain; uniform float overcast;
uniform sampler2D tRefl; uniform float reflOn; uniform mat4 reflM;
varying vec3 vW; varying float vFD;
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nse(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1.0, 0.0)), f.x), mix(hsh(i + vec2(0.0, 1.0)), hsh(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  if (vW.x > -19.0 && vW.x < ${(SHORE - 1).toFixed(1)} && vW.z > -19.0 && vW.z < cityZ + 19.0) discard;
  if (vW.x > ${(BASE.x0 + 1).toFixed(1)} && vW.x < ${(BASE.x1 - 1).toFixed(1)} && vW.z > ${(BASE.z0 + 1).toFixed(1)} && vW.z < ${(BASE.z1 - 1).toFixed(1)}) discard;
  vec2 p = vW.xz; float t = time;
  vec2 g = vec2(0.0);
  g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.21 + t * 1.1) * 0.063;
  g += vec2(-0.4, 0.92) * cos(dot(p, vec2(-0.4, 0.92)) * 0.37 + t * 1.5) * 0.059;
  g += vec2(0.95, -0.31) * cos(dot(p, vec2(0.95, -0.31)) * 0.63 + t * 2.1) * 0.05;
  g += vec2(-0.71, -0.71) * cos(dot(p, vec2(-0.71, -0.71)) * 1.13 + t * 2.7) * 0.04;
  vec2 q = p * 0.9 + vec2(t * 0.3, t * 0.2); float e = 0.15, n0 = nse(q);
  g += vec2(nse(q + vec2(e, 0.0)) - n0, nse(q + vec2(0.0, e)) - n0) / e * 0.07;
  if (rain > 0.01) { vec2 rq = p * 3.1; g += (vec2(nse(rq + vec2(t * 5.0, 0.0)), nse(rq * 1.07 - vec2(0.0, t * 5.0))) - 0.5) * 0.22 * rain; }
  float fade = 1.0 - smoothstep(150.0, 700.0, vFD); g *= 0.35 + 0.65 * fade;
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 R = reflect(-V, n); R.y = abs(R.y);
  vec3 skyR = mix(hor, top, smoothstep(0.0, 0.45, R.y));
  skyR = mix(skyR, vec3(dot(skyR, vec3(0.3, 0.59, 0.11))) * 0.82, overcast * 0.8);
  vec3 sd = normalize(sunDir); float s = max(dot(R, sd), 0.0);
  vec3 spec = sunC * (pow(s, 700.0) * 16.0 + pow(s, 60.0) * 0.3) * (1.0 - night * 0.8) * (1.0 - overcast * 0.92);
  float dx = max(max(-22.0 - vW.x, vW.x - shore), max(-22.0 - vW.z, vW.z - (cityZ + 22.0)));
  float east = step(shore - 1.0, vW.x) * step(-22.0, vW.z) * step(vW.z, cityZ + 22.0);
  float shallow = (1.0 - smoothstep(0.0, mix(30.0, 70.0, east), dx)) * mix(0.5, 1.0, east);
  vec3 body = mix(vec3(0.03, 0.2, 0.36), vec3(0.08, 0.6, 0.64), shallow) * (1.0 - night * 0.82);
  // planar reflection of the island (rendered mirrored in the water plane), rippled by the waves; sky only when it is off
  vec3 env = skyR;
  if (reflOn > 0.5) { vec4 rp = reflM * vec4(vW, 1.0); env = texture2D(tRefl, clamp(rp.xy / rp.w - g * 0.09, 0.002, 0.998)).rgb; spec *= 0.6; }
  vec3 col = mix(body, env, fres) + spec;
  float fn = nse(p * 0.35 + vec2(t * 0.25, -t * 0.1));
  float wob = sin(vW.z * 0.07 + vW.x * 0.05 + t * 0.9) * 1.2 * east;
  float foam = (1.0 - smoothstep(0.0, mix(2.0, 5.0, east) + fn * 2.0, abs(dx + wob))) * (0.55 + 0.45 * fn);
  foam += (1.0 - smoothstep(0.0, 1.0, abs(dx - 9.0 - sin(t * 0.7 + vW.z * 0.03) * 3.0))) * east * smoothstep(0.55, 0.8, fn) * 0.6;
  col = mix(col, vec3(0.95, 0.97, 1.0) * (1.0 - night * 0.75), clamp(foam, 0.0, 1.0) * 0.85);
  gl_FragColor = vec4(mix(col, fogC, smoothstep(fogNear, fogFar, vFD)), 1.0);
}`
  });
}

// planar reflections: the scene rendered from the camera mirrored in the sea, clipped at the water surface
const REFL = { rt: null, cam: new THREE.PerspectiveCamera(), plane: new THREE.Plane(), cp: new THREE.Vector4(), q: new THREE.Vector4(), p: new THREE.Vector3(), t: new THREE.Vector3() };
function renderReflection() {
  const c = REFL.cam, wy = WATER_Y, p = REFL.p;
  p.setFromMatrixPosition(camera.matrixWorld);
  if (p.y < wy + 0.05) return false;
  // deep inside the city and low down, the buildings hide the sea: skip the extra render
  const edge = Math.min(p.x + 19, SHORE - 1 - p.x, p.z + 19, CITYZ + 19 - p.z);
  if (edge > 90 && p.y < 45) return false;
  c.position.set(p.x, 2 * wy - p.y, p.z);
  REFL.t.set(0, 0, -1).transformDirection(camera.matrixWorld).add(p); REFL.t.y = 2 * wy - REFL.t.y;
  c.up.set(0, 1, 0).transformDirection(camera.matrixWorld); c.up.y = -c.up.y;
  c.lookAt(REFL.t); c.updateMatrixWorld();
  c.projectionMatrix.copy(camera.projectionMatrix);
  WATER_U.reflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  // oblique near plane on the water surface, so nothing under it shows in the reflection
  REFL.plane.set(_up3, -wy).applyMatrix4(c.matrixWorldInverse);
  const cp = REFL.cp.set(REFL.plane.normal.x, REFL.plane.normal.y, REFL.plane.normal.z, REFL.plane.constant), e = c.projectionMatrix.elements;
  REFL.q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  cp.multiplyScalar(2 / cp.dot(REFL.q));
  e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w;
  const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; WORLD.ocean.visible = false;
  renderer.setRenderTarget(REFL.rt); renderer.render(scene, c);
  renderer.shadowMap.autoUpdate = au; WORLD.ocean.visible = true;
  return true;
}
const ENV_MATS = []; // PBR materials whose sky reflections dim at night
function envMat(m, k) { m.userData.env = k; m.envMapIntensity = k; ENV_MATS.push(m); return m; }
// headlight beams (visible at night), shared by every car
const BEAM_GEO = (() => { const g = new THREE.ConeGeometry(1.4, 13, 18, 1, true); g.translate(0, -6.5, 0); g.rotateX(-Math.PI / 2); return g; })();
const BEAM_MAT = new THREE.ShaderMaterial({
  uniforms: { op: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  vertexShader: 'varying float vL; void main(){ vL = clamp(position.z / 13.0, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform float op; varying float vL; void main(){ float a = pow(1.0 - vL, 1.7) * op; gl_FragColor = vec4(vec3(1.0, 0.92, 0.74) * a, 1.0); }'
});
BEAM_MAT.visible = false;

// sky reflections for every PBR material: the sky dome rendered into a prefiltered cube map
const envScene = new THREE.Scene();
const envGround = new THREE.Mesh(new THREE.CircleGeometry(48, 24), new THREE.MeshBasicMaterial({ color: 0x555a60 }));
envGround.rotation.x = -Math.PI / 2; envGround.position.y = -4;
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), sky.material), envGround);
// a ring of dark blocks on the horizon, so car paint and glass reflect a skyline and not bare sky
const envCity = (() => {
  const G = new Geo(); for (let k = 0; k < 44; k++) { const a = k / 44 * TAU, r = 34 + (k * 7 % 5) * 2, w = 1.3 + (k * 5 % 4) * 0.5, h = 1.2 + Math.pow((k * 13 % 11) / 10, 2) * 9, s = 0.75 + (k * 3 % 5) * 0.1, x = Math.cos(a) * r, z = Math.sin(a) * r; G.box(x - w, -4, z - w, x + w, h - 1, z + w, new THREE.Color(s, s, s)); }
  return new THREE.Mesh(G.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
})();
envScene.add(envCity);
const pmrem = new THREE.PMREMGenerator(renderer);
function refreshEnv() {
  envGround.material.color.copy(scene.fog.color).multiplyScalar(0.45); envCity.material.color.copy(scene.fog.color).multiplyScalar(0.55);
  const old = GFX.envRT;
  GFX.envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = GFX.envOn ? GFX.envRT.texture : null;
  if (old) old.dispose();
  GFX.lastEnvH = world.hour; GFX.lastEnvT = performance.now();
}

// screen-space ambient occlusion at half size: for each pixel, look along a few directions and see how far the surroundings
// rise above the surface, then blur without crossing depth edges. Red = light that gets through, green = distance
const AO_FS = `
uniform sampler2D tDepth; uniform vec2 px; uniform float camNear; uniform float camFar; uniform float projY; uniform vec2 tanH; uniform float dirs; uniform vec2 res;
varying vec2 vUv;
float lin(vec2 p){ return camNear * camFar / (camFar - texture2D(tDepth, p).x * (camFar - camNear)); }
vec3 pos(vec2 p){ p = (floor(p * res) + 0.5) / res; float L = lin(p); return vec3((p * 2.0 - 1.0) * tanH * L, -L); }
void main(){
  vec3 P = pos(vUv); float L = -P.z;
  if (L > 260.0) { gl_FragColor = vec4(1.0, L, 0.0, 1.0); return; }
  vec3 a = P - pos(vUv - vec2(px.x, 0.0)), b = pos(vUv + vec2(px.x, 0.0)) - P, c = P - pos(vUv - vec2(0.0, px.y)), d = pos(vUv + vec2(0.0, px.y)) - P;
  vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
  float R = 1.5 + L * 0.018, rad = min(R * projY * 0.5 / L, 0.16), asp = px.y / px.x;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), occ = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= dirs) break;
    float an = (float(i) + j) / dirs * 6.2831853, top = 0.12; vec2 o = vec2(cos(an) / asp, sin(an)) * rad;
    for (int k = 0; k < 4; k++) {
      float s = (float(k) + 0.35 + 0.65 * fract(j * 7.31 + float(i) * 0.618)) / 4.0; vec2 q = vUv + o * s * s;
      if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) break;
      vec3 D = pos(q) - P; float l = length(D), h = dot(D, N) / max(l, 1e-4) * clamp(1.4 - 1.4 * l * l / (R * R), 0.0, 1.0);
      if (h > top) { occ += h - top; top = h; }
    }
  }
  gl_FragColor = vec4(clamp(1.0 - occ / dirs * 1.7, 0.0, 1.0), L, 0.0, 1.0);
}`;
const AO_BLUR_FS = `
uniform sampler2D tAO; uniform vec2 dir; varying vec2 vUv;
void main(){
  vec2 c = texture2D(tAO, vUv).rg; float s = c.r, w = 1.0;
  for (int i = 1; i <= 3; i++) for (int k = -1; k <= 1; k += 2) { vec2 q = texture2D(tAO, vUv + dir * float(i * k)).rg; float g = exp(-float(i * i) * 0.12 - abs(q.g - c.g) / (c.g * 0.02 + 0.05)); s += q.r * g; w += g; }
  gl_FragColor = vec4(s / w, c.g, 0.0, 1.0);
}`;
// final pass: ACES filmic tone mapping, FXAA, motion blur, sun rays, grading, vignette, grain
const FINAL_FS = `
uniform sampler2D tDiffuse; uniform vec2 res; uniform float exposure; uniform float sat; uniform float contrast; uniform vec3 tint;
uniform float vignette; uniform float grain; uniform float time; uniform float rays; uniform float mbN; uniform float mbK; uniform mat4 prevVP; uniform mat4 objInv; uniform mat4 objPrev; uniform vec3 objHalf; uniform sampler2D tAO; uniform vec2 aoPx; uniform vec2 sunUV; uniform float fxaaOn;
uniform vec3 camPos; uniform mat4 viewProj; uniform float ssrN; uniform float wet;
uniform sampler2D tDepth; uniform float aoN; uniform float haze; uniform float camNear; uniform float camFar; uniform float projY; uniform vec2 tanH; uniform mat3 camRot; uniform vec3 sunW; uniform vec3 sunCol;
uniform sampler2D tShadow; uniform mat4 shadowM; uniform float volN; uniform float volK;
uniform vec3 gLift; uniform vec3 gGamma; uniform vec3 gGain; uniform vec3 shTint; uniform vec3 hiTint; uniform float vib;
varying vec2 vUv;
#include <packing>
// ACES filmic: into the RRT's working space, Stephen Hill's fit of the RRT + ODT curve, and back
vec3 aces(vec3 x){
  x = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * x / 0.6;
  x = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * x, 0.0, 1.0);
}
vec3 tm(vec2 uv){ return aces(texture2D(tDiffuse, uv).rgb * exposure); }
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float lin(vec2 p){ return camNear * camFar / (camFar - texture2D(tDepth, p).x * (camFar - camNear)); } // distance along the view axis
vec3 wpos(vec2 p, float L){ return camPos + camRot * vec3((p * 2.0 - 1.0) * tanH, -1.0) * L; }
// the player and their car move with the camera: 1 inside that box
float inObj(vec3 l){ vec3 q = step(abs(l - vec3(0.0, objHalf.y + 0.06, 0.0)), objHalf); return q.x * q.y * q.z; }
void main(){
  vec2 rcp = 1.0 / res, uv = vUv;
  vec3 cM = tm(uv), col = cM;
  if (fxaaOn > 0.5) {
    vec3 cNW = tm(uv + vec2(-1.0, -1.0) * rcp), cNE = tm(uv + vec2(1.0, -1.0) * rcp), cSW = tm(uv + vec2(-1.0, 1.0) * rcp), cSE = tm(uv + vec2(1.0, 1.0) * rcp);
    float lNW = lum(cNW), lNE = lum(cNE), lSW = lum(cSW), lSE = lum(cSE), lM = lum(cM);
    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
    float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    float rmin = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
    dir = clamp(dir * rmin, vec2(-8.0), vec2(8.0)) * rcp;
    vec3 a = 0.5 * (tm(uv + dir * (1.0 / 3.0 - 0.5)) + tm(uv + dir * (2.0 / 3.0 - 0.5)));
    vec3 b = a * 0.5 + 0.25 * (tm(uv - dir * 0.5) + tm(uv + dir * 0.5));
    float lB = lum(b);
    col = (lB < lMin || lB > lMax) ? a : b;
  }
  // motion blur: where was this point on screen last frame? Smear along that path; the player and their car use their own motion
  if (mbN > 0.5) {
    float L0 = lin(uv); vec4 P0 = vec4(wpos(uv, L0), 1.0); vec4 lp = objInv * P0; float me = inObj(lp.xyz);
    vec4 pc = prevVP * (me > 0.5 ? objPrev * vec4(lp.xyz, 1.0) : P0);
    vec2 vel = pc.w > 0.0 ? (uv - (pc.xy / pc.w * 0.5 + 0.5)) * mbK : vec2(0.0); float vl = length(vel); vel *= min(1.0, 0.03 / max(vl, 1e-5));
    float pxl = length(vel * res);
    if (pxl > 1.5) {
      float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5, w = 1.0; vec3 acc = col;
      for (int i = 0; i < 12; i++) {
        if (float(i) >= mbN) break;
        vec2 q = uv + vel * ((float(i) + 0.5 + j) / mbN - 0.5); if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) continue;
        if (inObj((objInv * vec4(wpos(q, lin(q)), 1.0)).xyz) != me) continue; // never drag the car across the road or the road across the car
        acc += tm(q); w += 1.0;
      }
      col = mix(col, acc / w, smoothstep(1.5, 4.0, pxl));
    }
  }
  if (aoN > 0.5 || haze > 0.001 || ssrN > 0.5) {
    float L = lin(uv);
    if (L < camFar * 0.95) {
      // reflections on flat ground (streets, plazas, roofs): march the mirrored view ray against the depth buffer
      if (ssrN > 0.5) {
        vec3 P = camPos + camRot * vec3((uv * 2.0 - 1.0) * tanH, -1.0) * L;
        vec2 ox = vec2(2.0 * rcp.x, 0.0), oy = vec2(0.0, 2.0 * rcp.y);
        vec3 Px = camPos + camRot * vec3(((uv + ox) * 2.0 - 1.0) * tanH, -1.0) * lin(uv + ox);
        vec3 Py = camPos + camRot * vec3(((uv + oy) * 2.0 - 1.0) * tanH, -1.0) * lin(uv + oy);
        float sat = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
        float gnd = smoothstep(0.965, 0.995, abs(normalize(cross(Px - P, Py - P)).y)) * step(-0.2, P.y) * smoothstep(0.22, 0.06, sat); // not grass, sand or water
        if (gnd > 0.01) {
          vec3 V = normalize(P - camPos), R = vec3(V.x, -V.y, V.z);
          float t = 0.25 + L * 0.015, g = pow(90.0 / t, 1.0 / ssrN), hit = 0.0, dt = 0.0;
          for (int i = 0; i < 24; i++) {
            if (float(i) >= ssrN) break;
            dt = t * (g - 1.0); t += dt;
            vec4 q = viewProj * vec4(P + R * t, 1.0);
            if (q.w < camNear) break;
            vec2 s = q.xy / q.w * 0.5 + 0.5;
            if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) break;
            float dd = q.w - lin(s);
            if (dd > 0.0 && dd < dt + 0.3) { hit = 1.0; break; }
          }
          if (hit > 0.5) {
            float a = t - dt, b = t;
            for (int k = 0; k < 4; k++) { float m = 0.5 * (a + b); vec4 q = viewProj * vec4(P + R * m, 1.0); if (q.w - lin(q.xy / q.w * 0.5 + 0.5) > 0.0) b = m; else a = m; }
            vec4 q = viewProj * vec4(P + R * b, 1.0); vec2 s = q.xy / q.w * 0.5 + 0.5;
            vec2 ef = smoothstep(0.0, 0.08, s) * smoothstep(1.0, 0.92, s);
            float fres = 0.04 + 0.96 * pow(1.0 - abs(V.y), 5.0);
            vec2 bl = vec2(0.0, 0.012 * (1.0 - wet)); // dry asphalt blurs the reflection, rain makes it sharp
            vec3 rc = (2.0 * tm(s) + tm(s + bl) + tm(s - bl)) * 0.25;
            col = mix(col, rc, clamp(gnd * ef.x * ef.y * fres * (0.2 + wet * 0.9) * smoothstep(260.0, 60.0, L), 0.0, 0.85));
          }
        }
      }
      // ambient occlusion: pick the half-size samples that lie on the same surface. Bright lights keep their glow
      if (aoN > 0.5) {
        float s = 0.0, w = 0.0;
        for (int i = 0; i < 4; i++) { vec2 a = texture2D(tAO, uv + vec2(i < 2 ? -0.5 : 0.5, i == 0 || i == 2 ? -0.5 : 0.5) * aoPx).rg; float g = exp(-abs(a.g - L) / (L * 0.02 + 0.03)) + 1e-4; s += a.r * g; w += g; }
        col *= mix(1.0, 0.22 + 0.78 * s / w, smoothstep(260.0, 120.0, L) * (1.0 - 0.7 * smoothstep(0.75, 1.0, lum(col))));
      }
      // sun haze: distant things toward a low sun glow warm
      vec3 vd = normalize(camRot * vec3((uv * 2.0 - 1.0) * tanH, -1.0));
      col += sunCol * pow(max(dot(vd, sunW), 0.0), 5.0) * (1.0 - exp(-L / 120.0)) * haze;
    }
  }
  // volumetric sunlight: march the view ray through the sun's shadow map. Lit air between the buildings glows,
  // shadowed air doesn't, so shafts of light appear (strongest looking toward a low sun)
  if (volN > 0.5) {
    vec3 rd = camRot * vec3((uv * 2.0 - 1.0) * tanH, -1.0);
    float Lv = min(lin(uv), 110.0), len = Lv * length(rd);
    vec3 a0 = (shadowM * vec4(camPos, 1.0)).xyz, a1 = (shadowM * vec4(camPos + rd * Lv, 1.0)).xyz;
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), lit = 0.0;
    for (int i = 0; i < 24; i++) {
      if (float(i) >= volN) break;
      vec3 sc = mix(a0, a1, (float(i) + jit) / volN);
      bool inside = sc.x > 0.0 && sc.x < 1.0 && sc.y > 0.0 && sc.y < 1.0 && sc.z < 1.0;
      lit += inside ? step(sc.z - 0.003, unpackRGBAToDepth(texture2D(tShadow, sc.xy))) : 1.0;
    }
    float mu = max(dot(normalize(rd), sunW), 0.0);
    vec3 sc = sunCol * (lit / volN) * (0.05 + 0.25 * pow(mu, 4.0) + 0.45 * pow(mu, 16.0)) * (1.0 - exp(-len * 0.014)) * volK;
    col += clamp(sc, 0.0, 1.0) * max(1.0 - col, 0.0); // screen blend: never washes out what is already bright
  }
  if (rays > 0.001) {
    vec2 d = (sunUV - uv) / 20.0, asp = vec2(res.x / res.y, 1.0), pp = uv;
    float dec = 1.0; vec3 acc = vec3(0.0);
    for (int i = 0; i < 20; i++) {
      pp += d;
      // only the sky around the sun casts rays (not tail lights or window glints), and nothing past the screen edge
      float w = smoothstep(0.3, 0.05, length((pp - sunUV) * asp)) * step(0.0, pp.x) * step(pp.x, 1.0) * step(0.0, pp.y) * step(pp.y, 1.0);
      acc += max(texture2D(tDiffuse, pp).rgb - 2.0, 0.0) * dec * w; dec *= 0.93;
    }
    col += aces(acc * 0.03 * rays) * vec3(1.0, 0.9, 0.75);
    // lens flare: ghosts along the line through the screen centre and a horizontal streak, only while the sun itself is in view
    float vis = 0.2 * (step(camFar * 0.9, lin(sunUV)) + step(camFar * 0.9, lin(sunUV + vec2(0.012, 0.0))) + step(camFar * 0.9, lin(sunUV - vec2(0.012, 0.0))) + step(camFar * 0.9, lin(sunUV + vec2(0.0, 0.02))) + step(camFar * 0.9, lin(sunUV - vec2(0.0, 0.02))));
    vis *= step(0.0, sunUV.x) * step(sunUV.x, 1.0) * step(0.0, sunUV.y) * step(sunUV.y, 1.0);
    if (vis > 0.0) {
      vec2 sc = sunUV - 0.5, asp2 = vec2(res.x / res.y, 1.0), d = (uv - sunUV) * asp2;
      vec3 fl = vec3(1.0, 0.62, 0.3) * 0.22 * smoothstep(0.07, 0.0, length((uv - 0.5 + sc * 0.6) * asp2));
      fl += vec3(0.45, 1.0, 0.6) * 0.14 * smoothstep(0.035, 0.0, length((uv - 0.5 + sc * 1.15) * asp2));
      float rr = length((uv - 0.5 + sc * 1.7) * asp2);
      fl += vec3(0.5, 0.65, 1.0) * 0.16 * smoothstep(0.13, 0.115, rr) * smoothstep(0.09, 0.11, rr);
      fl += vec3(1.0, 0.82, 0.55) * 0.1 * smoothstep(0.1, 0.0, length((uv - 0.5 - sc * 0.3) * asp2));
      fl += vec3(1.0, 0.75, 0.5) * 0.3 * exp(-abs(d.y) * 150.0) * exp(-abs(d.x) * 2.5);
      col += fl * rays * vis;
    }
  }
  // colour grading: contrast, lift / gamma / gain, split toning (shadows and highlights tinted apart), vibrance
  col = (col - 0.5) * contrast + 0.5;
  col = pow(max(col * gGain + gLift * (1.0 - col), 0.0), 1.0 / gGamma);
  col *= mix(shTint, hiTint, smoothstep(0.08, 0.7, lum(col)));
  float cMx = max(col.r, max(col.g, col.b)), cMn = min(col.r, min(col.g, col.b));
  col = mix(vec3(lum(col)), col, sat + vib * (1.0 - clamp((cMx - cMn) * 2.0, 0.0, 1.0))) * tint;
  vec2 vc = (uv - 0.5) * vec2(res.x / res.y, 1.0);
  col *= mix(1.0 - vignette, 1.0, smoothstep(0.95, 0.3, length(vc)));
  col += (fract(sin(dot(uv * res + fract(time) * 91.7, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * grain;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
function createPost() {
  if (!THREE.FullScreenQuad) return false;
  GFX.rt = new THREE.WebGLRenderTarget(4, 4, { type: HDR_OK ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: true });
  // depth (24-bit, with stencil) kept as a texture for contact shadows and haze
  if (renderer.capabilities.isWebGL2 || renderer.extensions.get('WEBGL_depth_texture')) { GFX.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type); GFX.rt.depthTexture.format = THREE.DepthStencilFormat; }
  GFX.finalU = {
    camPos: { value: new THREE.Vector3() }, viewProj: { value: new THREE.Matrix4() }, ssrN: { value: 0 }, wet: { value: 0 },
    tDepth: { value: GFX.rt.depthTexture || null }, aoN: { value: 0 }, haze: { value: 0 }, camNear: { value: 0.25 }, camFar: { value: 2300 }, projY: { value: 1 }, tanH: { value: new THREE.Vector2(1, 1) }, camRot: { value: new THREE.Matrix3() }, sunW: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
    tDiffuse: { value: null }, res: { value: new THREE.Vector2(4, 4) }, exposure: { value: 1.2 }, sat: { value: 1.1 }, contrast: { value: 1.04 }, tint: { value: new THREE.Color(1, 1, 1) },
    tShadow: { value: null }, shadowM: { value: new THREE.Matrix4() }, volN: { value: 0 }, volK: { value: 0 },
    gLift: { value: new THREE.Vector3() }, gGamma: { value: new THREE.Vector3(1, 1, 1) }, gGain: { value: new THREE.Vector3(1, 1, 1) }, shTint: { value: new THREE.Vector3(1, 1, 1) }, hiTint: { value: new THREE.Vector3(1, 1, 1) }, vib: { value: 0 },
    vignette: { value: 0.28 }, grain: { value: 0.022 }, time: { value: 0 }, mbN: { value: 0 }, mbK: { value: 0 }, prevVP: { value: new THREE.Matrix4() }, objInv: { value: new THREE.Matrix4() }, objPrev: { value: new THREE.Matrix4() }, objHalf: { value: new THREE.Vector3() }, tAO: { value: null }, aoPx: { value: new THREE.Vector2() }, rays: { value: 0 }, sunUV: { value: new THREE.Vector2(0.5, 0.5) }, fxaaOn: { value: 1 }
  };
  GFX.fsq = new THREE.FullScreenQuad(new THREE.ShaderMaterial({ uniforms: GFX.finalU, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FINAL_FS }));
  if (GFX.rt.depthTexture && HDR_OK) {
    const u = GFX.finalU, q = (fs, un) => new THREE.FullScreenQuad(new THREE.ShaderMaterial({ uniforms: un, depthTest: false, depthWrite: false, vertexShader: GFX.fsq.material.vertexShader, fragmentShader: fs })), rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    GFX.ao = { a: rt(), b: rt(), pass: q(AO_FS, { tDepth: u.tDepth, px: u.aoPx, camNear: u.camNear, camFar: u.camFar, projY: u.projY, tanH: u.tanH, dirs: u.aoN, res: u.res }), blur: q(AO_BLUR_FS, { tAO: { value: null }, dir: { value: new THREE.Vector2() } }) };
  }
  if (THREE.UnrealBloomPass) GFX.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.6, 1.0);
  return true;
}
function gfxResize() {
  if (!GFX.rt) return;
  const pr = renderer.getPixelRatio(), w = Math.max(4, Math.floor(innerWidth * pr)), h = Math.max(4, Math.floor(innerHeight * pr));
  GFX.rt.setSize(w, h); GFX.finalU.res.value.set(w, h);
  if (GFX.ao) { const aw = Math.max(2, w >> 1), ah = Math.max(2, h >> 1); GFX.ao.a.setSize(aw, ah); GFX.ao.b.setSize(aw, ah); GFX.finalU.aoPx.value.set(1 / aw, 1 / ah); }
  if (GFX.refl) {
    if (!REFL.rt) { REFL.rt = new THREE.WebGLRenderTarget(4, 4, { type: HDR_OK ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); WATER_U.tRefl.value = REFL.rt.texture; }
    REFL.rt.setSize(Math.max(4, Math.floor(w * GFX.refl)), Math.max(4, Math.floor(h * GFX.refl)));
  }
  if (GFX.bloom) { const s = GFX.level === 'ultra' ? 1 : 0.6; GFX.bloom.setSize(Math.max(8, Math.floor(w * s)), Math.max(8, Math.floor(h * s))); }
}
addEventListener('resize', gfxResize);
function applyGraphics(level) {
  if (!LEVELS.includes(level)) level = 'high';
  GFX.level = level;
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio({ ultra: Math.min(dpr, 2), high: Math.min(dpr, 1.5), medium: Math.min(dpr, 1.25), low: 1 }[level]);
  renderer.setSize(innerWidth, innerHeight);
  const sm = { ultra: IS_TOUCH ? 2048 : 4096, high: 2048, medium: 1024, low: 0 }[level];
  sun.castShadow = sm > 0;
  if (sm && sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  const ext = GFX.shadowExt = { ultra: 75, high: 85, medium: 90, low: 90 }[level];
  Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = level === 'ultra' || level === 'high' ? 0.7 / (2 * ext) * sm : 1; // widest penumbra 0.7 m; 1 = plain filter
  const fog = { ultra: [260, 1300], high: [210, 1050], medium: [170, 820], low: [150, 650] }[level];
  scene.fog.near = fog[0]; scene.fog.far = fog[1]; GFX.fogN = fog[0]; GFX.fogF = fog[1];
  GFX.post = level !== 'low' && !!(GFX.rt || createPost());
  GFX.bloomOn = GFX.post && !!GFX.bloom && (level === 'high' || level === 'ultra');
  GFX.envOn = level !== 'low';
  GFX.refl = GFX.post ? ({ ultra: 0.5, high: 0.35 }[level] || 0) : 0; WATER_U.reflOn.value = 0;
  PBR.on.value = level === 'low' ? 0 : 1;
  scene.environment = GFX.envOn && GFX.envRT ? GFX.envRT.texture : null;
  GFX.lastEnvH = -99;
  skyU.clouds.value = level === 'low' ? 0 : 1;
  gfxResize();
}
function renderFrame() {
  if (GFX.post && GFX.rt) {
    WATER_U.reflOn.value = GFX.refl && REFL.rt && renderReflection() ? 1 : 0;
    renderer.setRenderTarget(GFX.rt); renderer.render(scene, camera);
    if (GFX.ao && GFX.finalU.aoN.value) {
      const o = GFX.ao, bu = o.blur.material.uniforms, px = GFX.finalU.aoPx.value;
      renderer.setRenderTarget(o.a); o.pass.render(renderer);
      bu.tAO.value = o.a.texture; bu.dir.value.set(px.x, 0); renderer.setRenderTarget(o.b); o.blur.render(renderer);
      bu.tAO.value = o.b.texture; bu.dir.value.set(0, px.y); renderer.setRenderTarget(o.a); o.blur.render(renderer);
      GFX.finalU.tAO.value = o.a.texture;
    }
    if (GFX.bloomOn) GFX.bloom.render(renderer, null, GFX.rt, 0, false);
    renderer.setRenderTarget(null);
    GFX.finalU.tDiffuse.value = GFX.rt.texture;
    // the shadow map and its matrix as this frame's shadow pass left them
    GFX.finalU.tShadow.value = sun.shadow.map ? sun.shadow.map.texture : null; GFX.finalU.shadowM.value = sun.shadow.matrix;
    GFX.fsq.render(renderer);
  } else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
}
// motion blur follows a 1/70 s shutter whatever the frame rate; off after a camera cut and for people who ask for less motion
const MB = { t: 0, obj: null, m: new THREE.Matrix4(), calm: matchMedia('(prefers-reduced-motion: reduce)') };
function motionBlur(U, dep, now, jump) {
  const dt = (now - MB.t) / 1000; MB.t = now;
  const on = dep && !jump && !MB.calm.matches && dt > 0.001 && dt < 0.2 && typeof player !== 'undefined' && GAME.state === 'play';
  U.mbN.value = on ? { ultra: 12, high: 8, medium: 5 }[GFX.level] || 0 : 0;
  if (typeof player === 'undefined') return;
  const v = player.vehicle, o = v ? v.m.g : player.m && player.m.g; if (!o) { U.mbN.value = 0; return; }
  o.updateMatrixWorld();
  U.objPrev.value.copy(MB.obj === o ? MB.m : o.matrixWorld); U.objInv.value.copy(o.matrixWorld).invert(); MB.m.copy(o.matrixWorld); MB.obj = o;
  if (v) U.objHalf.value.set(v.t.W / 2 + 0.35, 1.4, v.t.L / 2 + 0.35); else U.objHalf.value.set(0.7, 1.1, 0.7);
  U.mbK.value = on ? Math.min(1.2, 0.0143 / dt) : 0;
}
const GRADE = {
  day: { lift: [0, 0.004, 0.012], gamma: [1, 1, 1], gain: [1.02, 1, 0.98], sh: [0.97, 1, 1.04], hi: [1.03, 1, 0.97] },
  golden: { lift: [0.012, 0.004, 0], gamma: [1.02, 1, 0.96], gain: [1.06, 0.99, 0.9], sh: [0.9, 0.99, 1.09], hi: [1.08, 0.99, 0.86] },
  night: { lift: [0, 0.01, 0.032], gamma: [0.98, 1, 1.04], gain: [1, 0.98, 0.96], sh: [0.88, 0.96, 1.15], hi: [1.08, 0.98, 0.86] },
  grey: { lift: [0.01, 0.012, 0.016], gamma: [1, 1.01, 1.02], gain: [0.98, 1, 1], sh: [0.96, 1, 1.03], hi: [0.99, 1, 1.01] },
}, _grade = { lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], sh: [1, 1, 1], hi: [1, 1, 1] };
const _sv = new THREE.Vector3(), _white = new THREE.Color(1, 0.98, 0.95), _rainTint = new THREE.Color(0.93, 0.98, 1.06);
function gfxFrame() {
  cullBuildings();
  const now = performance.now(), n = world.night, t = now * 0.001;
  // sky, water and lights follow the time of day
  skyU.time.value = t; skyU.night.value = n;
  WATER_U.time.value = t; WATER_U.night.value = n; WATER_U.sunDir.value.copy(skyU.sunDir.value);
  WATER_U.sunC.value.copy(skyU.sunC.value); WATER_U.top.value.copy(skyU.top.value); WATER_U.hor.value.copy(skyU.hor.value);
  WATER_U.fogC.value.copy(scene.fog.color); WATER_U.fogNear.value = scene.fog.near; WATER_U.fogFar.value = scene.fog.far; WATER_U.overcast.value = WEATHER.cloud;
  BEAM_MAT.uniforms.op.value = n * (0.085 + WEATHER.rain * 0.06); BEAM_MAT.visible = n > 0.08;
  CONE_MAT.uniforms.op.value = n * (0.05 + WEATHER.rain * 0.1 + WEATHER.cloud * 0.03); CONE_MAT.visible = n > 0.1;
  // darker night air, and sky light on surfaces fades after sunset
  if (n > 0) { scene.fog.color.multiplyScalar(lerp(1, 0.55, n)); renderer.setClearColor(scene.fog.color); }
  for (const m of ENV_MATS) m.envMapIntensity = m.userData.env * lerp(1, 0.35, n);
  if (GFX.envOn) {
    hemi.intensity *= 0.55; amb.intensity *= 0.35; hemi.color.lerp(_white, 0.5); // shade stays a little cool, not navy
    if (Math.abs(world.hour - GFX.lastEnvH) > 0.2 || now - GFX.lastEnvT > 8000) refreshEnv();
  }
  if (!GFX.post) return;
  const golden = (1 - n) * (1 - smooth(0.08, 0.4, sunDir.y));
  const U = GFX.finalU;
  U.time.value = t;
  U.exposure.value = lerp(1.26, 1.38, n) + golden * 0.06; // this ACES fit needs about 1.2x the light of a plain filmic curve for the same midtones
  U.sat.value = 1.1 + golden * 0.04 - n * 0.08;
  U.contrast.value = 1.06;
  U.tint.value.setRGB(1, 1, 1);
  // grade: neutral day, teal-and-amber golden hour, blue night with warm lamps, flat grey under cloud
  const oc0 = WEATHER.cloud * (1 - n * 0.5);
  for (const k of ['lift', 'gamma', 'gain', 'sh', 'hi']) {
    const d = GRADE.day[k], g = GRADE.golden[k], nn = GRADE.night[k], gr = GRADE.grey[k], o = _grade[k];
    for (let i = 0; i < 3; i++) o[i] = lerp(lerp(lerp(d[i], g[i], golden), nn[i], n), gr[i], oc0);
  }
  U.gLift.value.fromArray(_grade.lift); U.gGamma.value.fromArray(_grade.gamma); U.gGain.value.fromArray(_grade.gain); U.shTint.value.fromArray(_grade.sh); U.hiTint.value.fromArray(_grade.hi);
  U.vib.value = lerp(lerp(0.28, 0.12, n), 0.05, oc0);
  U.vignette.value = lerp(0.26, 0.38, n);
  const oc = WEATHER.cloud; U.sat.value *= 1 - 0.22 * oc; U.contrast.value -= 0.05 * oc; U.tint.value.lerp(_rainTint, oc * 0.45); U.exposure.value += oc * 0.12 * (1 - n) + WEATHER.flash * 0.8;
  const dep = !!GFX.rt.depthTexture;
  U.aoN.value = GFX.ao ? ({ ultra: 8, high: 5 }[GFX.level] || 0) : 0;
  U.haze.value = dep ? (1 - n) * (1 - oc * 0.85) * (0.18 + golden * 0.32) : 0;
  camera.updateMatrixWorld(); U.camRot.value.setFromMatrix4(camera.matrixWorld);
  U.camNear.value = camera.near; U.camFar.value = camera.far; U.projY.value = camera.projectionMatrix.elements[5];
  { const th = Math.tan(camera.fov * Math.PI / 360); U.tanH.value.set(th * camera.aspect, th); }
  U.sunW.value.copy(skyU.sunDir.value); U.sunCol.value.copy(skyU.sunC.value);
  U.ssrN.value = dep ? ({ ultra: 24, high: 14 }[GFX.level] || 0) : 0; U.wet.value = WEATHER.wet;
  // light shafts need the sun's shadow map: High and Ultra, while the sun is up and not behind cloud
  U.volN.value = dep && sun.castShadow ? ({ ultra: 20, high: 12 }[GFX.level] || 0) : 0;
  if (U.volN.value) U.haze.value *= 0.45; // the shafts carry most of the haze
  U.volK.value = (1 - n) * (1 - WEATHER.cloud * 0.85) * (0.2 + golden * 0.35) * smooth(-0.02, 0.06, sunDir.y);
  U.prevVP.value.copy(U.viewProj.value); const jump = camera.position.distanceTo(U.camPos.value) > 12;
  U.camPos.value.setFromMatrixPosition(camera.matrixWorld); U.viewProj.value.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix);
  motionBlur(U, dep, now, jump);
  // sun rays when the sun is on screen
  U.rays.value = 0;
  if ((GFX.level === 'ultra' || GFX.level === 'high') && n < 0.9) {
    _sv.copy(skyU.sunDir.value).multiplyScalar(800).add(camera.position).project(camera);
    if (_sv.z < 1 && Math.abs(_sv.x) < 1.6 && Math.abs(_sv.y) < 1.6) {
      U.sunUV.value.set(_sv.x * 0.5 + 0.5, _sv.y * 0.5 + 0.5);
      U.rays.value = (1 - n) * (1 - WEATHER.cloud * 0.9) * (1 - smooth(0.7, 1.6, Math.max(Math.abs(_sv.x), Math.abs(_sv.y)))) * (GFX.level === 'ultra' ? 1 : 0.7);
    }
  }
  // emissive bloom: lights are pushed well past white (HDR), so the threshold sits above lit walls and only lights, the sun and glints bloom
  if (GFX.bloomOn) { GFX.bloom.strength = lerp(0.32, 0.95, n) + WEATHER.wet * n * 0.25; GFX.bloom.threshold = lerp(1.45, 1.0, n) + golden * 0.25 - WEATHER.wet * n * 0.1; GFX.bloom.radius = lerp(0.5, 0.7, n) + WEATHER.rain * 0.15; }
}
// Auto: start at High (Medium on touch screens), drop a level if the frame rate sags, step up to Ultra if there's headroom
function gfxAuto(dt) {
  if (typeof settings === 'undefined' || settings.graphics !== 'auto' || GAME.state === 'paused') return;
  GFX.fpsT += dt; GFX.fpsN++;
  if (GFX.fpsT < 5) return;
  const fps = GFX.fpsN / GFX.fpsT; GFX.fpsT = 0; GFX.fpsN = 0;
  const i = LEVELS.indexOf(GFX.level);
  if (fps < 28 && i > 0) {
    GFX.autoLevel = LEVELS[i - 1]; GFX.lockUp = true; applyGraphics(GFX.autoLevel);
    if (GAME.state === 'play') notify(`Graphics set to ${GFX.autoLevel[0].toUpperCase() + GFX.autoLevel.slice(1)} to keep things smooth.`);
  } else if (fps > 57 && !GFX.lockUp && !IS_TOUCH && i < 3) { GFX.autoLevel = LEVELS[i + 1]; applyGraphics(GFX.autoLevel); }
}
