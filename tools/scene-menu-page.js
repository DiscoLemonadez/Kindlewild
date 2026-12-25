// The still picture behind the main menu, made of the game's own models, figure, fire and paints. Only the lake, the far hills,
// the mountains, the sky and the lens are made here. scene-menu.mjs opens test.html and calls make() and then shoot().
// The land is laid out from the camera: x to the right, y up from the lake, z toward the eye, in metres.
import * as THREE from 'three';
import { View } from '../src/view.js';
import { shared } from '../src/models.js';
import { season } from '../src/paint.js';
import { thingLine } from '../src/figure.js';
import { rng, noise, fbm, clamp, lerp, smooth } from '../src/rng.js';

const EYE = { x: 0, y: 2.95, z: 0 }, FOV = 38, MAN = { x: 2.55, z: -12.6 }, FIRE = { x: 4.2, z: -13.0 };
const HAZE = new THREE.Color(0.150, 0.135, 0.190);                                          // what far things fade into
const GLOW = new THREE.Vector3(-0.78, 0.26, 0.57).normalize();                              // the last sun, behind the eye and low: it only reaches the high snow

// ---------- shapes of the land ----------
// Noise with slopes in every direction, so ridges do not follow a grid.
const grad = (() => { const r = rng(77), P = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; }
  return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, f = t => t * t * t * (t * (t * 6 - 15) + 10), g = (i, j) => { const a = P[(P[(X + i) & 255] + Y + j) & 255] / 256 * 6.2832; return Math.cos(a) * (u - i) + Math.sin(a) * (v - j); };
    return lerp(lerp(g(0, 0), g(1, 0), f(u)), lerp(g(0, 1), g(1, 1), f(u)), f(v)); }; })();
function ridges(x, y, octaves) { let sum = 0, amp = 0.5, w = 1; for (let i = 0; i < octaves; i++) { let n = 1 - Math.abs(grad(x + i * 7.3, y - i * 3.1)) * 1.7; n *= n; sum += n * amp * w; w = clamp(n * 1.5, 0, 1); amp *= 0.5; const X = x * 1.72 - y * 1.05; y = x * 1.05 + y * 1.72; x = X; } return sum; }

// How far the near bank reaches, and its height. Below 0 is under water.
const shore = x => -21.5 + 0.9 * Math.sin(x * 0.31 + 1) + 0.6 * Math.sin(x * 0.83) + (x < -1 ? (x + 1) * -0.62 : 0) - smooth(6, 16, x) * 26;
function near(x, z) {
  const d = z - shore(x), rough = (fbm(x / 3.1, z / 3.1, 5, 3) - 0.5) * 0.34 + (fbm(x / 9, z / 9, 8, 2) - 0.5) * 0.5, camp = Math.exp(-((x - 4) ** 2 + (z + 13) ** 2) / 26);
  return d < 0 ? Math.max(-2, d * 0.28) : (0.95 * smooth(0, 5, d) + 0.05 * Math.min(d, 1)) + rough * smooth(0, 3, d) * (1 - camp * 0.85) + smooth(8, 20, Math.abs(x)) * 0.8 * smooth(0, 8, d);
}
const far0 = x => -235 - 40 * Math.sin(x * 0.011 + 0.6) - 16 * Math.sin(x * 0.037) + smooth(40, 150, -x) * 70 + smooth(50, 170, x) * 60;     // the other side of the lake
function hills(x, z) { const d = far0(x) - z; if (d < 0) return Math.max(-3, d * 0.2); return 1.4 * smooth(0, 6, d) + Math.pow(d / 100, 0.95) * (3.2 + 9 * Math.max(0, fbm(x / 260, z / 330, 21, 3) - 0.25)) + 7 * (fbm(x / 60, z / 60, 22, 3) - 0.5) * smooth(0, 60, d); }
const PEAKS = [[820, -4900, 1330, 1250], [-330, -5300, 900, 1150], [2050, -5200, 1010, 1100], [-1500, -4800, 930, 1200], [3300, -4900, 1000, 1200], [-2900, -4700, 860, 1300], [1500, -4350, 700, 760], [140, -4250, 560, 800], [-900, -4100, 430, 700], [2700, -4200, 520, 800]];
function mountain(x, z) {
  const wx = x + 260 * grad(x / 900, z / 900 + 9), wz = z + 260 * grad(x / 900 + 5, z / 900); let base = 0; for (const [px, pz, h, r] of PEAKS) { const d = Math.hypot(wx - px, (wz - pz) * 1.1) / r; base = Math.max(base, h * Math.exp(-Math.pow(d, 1.1) * 0.98)); }
  const r = ridges(wx / 980 + 3, wz / 980 + 1, 9);
  return base * (0.70 + 0.56 * r) + 210 * r * smooth(-2300, -3500, z) - 25;
}

function sheet(xs, zs, f, flat) {
  const pos = [], idx = [], n = xs.length; for (const z of zs) for (const x of xs) { const X = flat ? x * -z : x; pos.push(X, f(X, z), z); }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const steps = (a, b, n, bend = 1) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * Math.pow(i / n, bend));

// ---------- paints of the far land ----------
const NOISE = `uniform sampler2D uNoise; float nz(vec2 p){ vec4 t = texture2D(uNoise, p); return t.r; } float soft(vec2 p){ return nz(p) * 0.55 + nz(p * 2.7 + 0.31) * 0.28 + nz(p * 6.9 + 0.7) * 0.17; }`;
const mountainPaint = noiseTex => new THREE.ShaderMaterial({ uniforms: { uNoise: { value: noiseTex }, uHaze: { value: HAZE }, uGlow: { value: GLOW } },
  vertexShader: 'varying vec3 vW, vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vW, vN; uniform vec3 uHaze, uGlow; ${NOISE}
    void main(){ vec3 n = normalize(vN); float big = soft(vW.xz * 0.0011 + vW.y * 0.0004), fine = soft(vec2(vW.x * 0.006 + vW.z * 0.004, vW.y * 0.0075)), grit = soft(vec2(vW.x * 0.021, vW.y * 0.013 + vW.z * 0.017));
      n = normalize(n + vec3(fine - 0.5, 0.0, grit - 0.5) * 0.55);
      // Snow keeps to what is not too steep, and thins toward the trees.
      float hold = n.y + (fine - 0.5) * 0.55 + (grit - 0.5) * 0.35, line = smoothstep(180.0, 620.0, vW.y + (big - 0.5) * 420.0), snow = smoothstep(0.83 - line * 0.40, 0.86 - line * 0.40, hold) * smoothstep(0.02, 0.2, line);
      float beds = soft(vec2(vW.x * 0.0016, vW.y * 0.011 + big * 1.4));
      vec3 rock = mix(vec3(0.040, 0.040, 0.054), vec3(0.082, 0.078, 0.094), smoothstep(0.46, 0.52, beds * 0.6 + grit * 0.4)); rock = mix(rock, vec3(0.120, 0.110, 0.120), smoothstep(0.58, 0.62, fine) * 0.7);
      // Dark forest climbs the lower slopes and ends in a ragged line.
      float trees = 1.0 - smoothstep(-20.0, 30.0, vW.y - 250.0 + (big - 0.5) * 330.0 + (grit - 0.5) * 170.0); rock = mix(rock, mix(vec3(0.012, 0.022, 0.026), vec3(0.026, 0.040, 0.040), smoothstep(0.45, 0.6, grit)), trees); snow *= 1.0 - trees;
      // The last light lies on the high faces only. Below it everything is in blue shade.
      float lit = dot(n, uGlow), high = smoothstep(300.0, 640.0, vW.y + (big - 0.5) * 260.0) * smoothstep(-1900.0, -500.0, vW.x + (big - 0.5) * 900.0), t = (smoothstep(0.20, 0.28, lit) * 0.6 + smoothstep(0.50, 0.58, lit) * 0.4) * high, up = 0.72 + 0.28 * smoothstep(0.2, 0.7, n.y) + 0.16 * smoothstep(-0.1, 0.5, -n.x);
      vec3 shade = vec3(0.55, 0.70, 1.16) * 0.40 * up, warm = mix(vec3(1.10, 0.37, 0.22), vec3(1.62, 0.72, 0.36), smoothstep(520.0, 1050.0, vW.y));
      vec3 c = mix(rock * 1.25, vec3(0.50, 0.55, 0.64), snow) * (shade + warm * t);
      float d = length(vW), veil = 1.0 - exp(-d / 9500.0); veil = max(veil, (1.0 - smoothstep(-20.0, 420.0, vW.y + (big - 0.5) * 160.0)) * 0.72);          // the valley is full of evening air
      // Snow is already falling out of the storm on the left.
      float fall = (1.0 - smoothstep(-2700.0, -700.0, vW.x + vW.y * 0.55 + (soft(vec2((vW.x + vW.y * 0.35) * 0.0009, 0.3)) - 0.5) * 1500.0)) * 0.94; c = mix(c, uHaze * 1.15, veil);
      gl_FragColor = vec4(mix(c, vec3(0.075, 0.080, 0.125), fall), 1.0); }` });

const skyPaint = noiseTex => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uNoise: { value: noiseTex } },
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vD; ${NOISE}
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){ vec3 d = normalize(vD); float e = max(d.y, 0.0), a = atan(d.x, -d.z);
      vec3 c = mix(vec3(0.62, 0.33, 0.27), vec3(0.42, 0.27, 0.34), smoothstep(0.02, 0.13, e)); c = mix(c, vec3(0.145, 0.170, 0.330), smoothstep(0.10, 0.27, e)); c = mix(c, vec3(0.034, 0.062, 0.150), smoothstep(0.24, 0.50, e));
      c *= mix(0.58, 1.18, smoothstep(-0.55, 0.35, a));
      // Clouds in a few flat tones: long torn banks, heavier and darker to the left where the weather comes from.
      vec2 p = vec2(a * 0.62, e * 2.5); p += (vec2(soft(p * 0.8), soft(p * 0.8 + 0.5)) - 0.5) * 0.32; float body = soft(p * vec2(0.55, 1.25) + 0.13), torn = soft(p * vec2(1.9, 5.2) + 0.4);
      float storm = 1.0 - smoothstep(-0.62, 0.16, a + (torn - 0.5) * 0.35), at = body * 0.72 + torn * 0.28 + storm * 0.13 - 0.045 * smoothstep(0.0, 0.5, a), cover = smoothstep(0.500, 0.530, at), thick = smoothstep(0.530, 0.61, at);
      float under = smoothstep(0.02, 0.05, soft(p * vec2(0.55, 1.25) + vec2(0.13, 0.105)) * 0.72 + torn * 0.28 + storm * 0.13 - at + 0.035);
      vec3 cloud = mix(vec3(0.60, 0.270, 0.230), vec3(0.215, 0.165, 0.250), smoothstep(0.08, 0.34, e)); cloud = mix(cloud, vec3(0.062, 0.070, 0.128), thick * 0.75); cloud = mix(cloud, vec3(0.82, 0.40, 0.29) * (1.0 - storm), under * 0.36 * (1.0 - thick) * smoothstep(0.42, 0.1, e)); cloud = mix(cloud, vec3(0.040, 0.050, 0.090), storm * 0.72);
      c = mix(c, cloud, cover * 0.88);
      vec2 s = vec2(a, d.y) * 190.0, i = floor(s); float r = h(i), star = step(0.985, r) * (1.0 - smoothstep(0.03, 0.09 + 0.05 * h(i + 3.0), length(fract(s) - 0.3 - 0.4 * vec2(h(i + 1.0), h(i + 2.0))))); c += vec3(0.75, 0.82, 1.0) * star * smoothstep(0.24, 0.42, e) * (1.0 - cover) * (0.3 + 0.9 * h(i + 5.0));
      gl_FragColor = vec4(mix(vec3(0.10, 0.095, 0.135), c, smoothstep(0.012, 0.024, d.y)), 1.0); }` });

// The lake holds the picture of what stands over it, broken by a breath of wind.
const lakePaint = (noiseTex, mirror) => new THREE.ShaderMaterial({ transparent: true, uniforms: { uNoise: { value: noiseTex }, tMirror: { value: mirror.texture }, uPx: { value: new THREE.Vector2(1, 1) }, uEye: { value: new THREE.Vector3(EYE.x, EYE.y, EYE.z) }, uFire: { value: new THREE.Vector3(FIRE.x, 1.4, FIRE.z) } },
  vertexShader: 'attribute float aDepth; varying float vD; varying vec3 vW; void main(){ vW = position; vD = aDepth; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying float vD; varying vec3 vW; uniform sampler2D tMirror; uniform vec2 uPx; uniform vec3 uEye, uFire; ${NOISE}
    void main(){ vec3 v = uEye - vW; float d = length(v), graze = v.y / d, rip = soft(vW.xz * vec2(0.055, 0.21)) - 0.5, small = soft(vW.xz * vec2(0.23, 0.83) + 0.4) - 0.5;
      float gust = smoothstep(0.50, 0.60, soft(vec2(vW.x * 0.0042, vW.z * 0.017) + 0.23)), near_ = 1.0 - smoothstep(20.0, 160.0, d);
      vec2 uv = gl_FragCoord.xy * uPx; uv.y = 1.0 - uv.y; uv.x = uv.x + (small * 0.010 + rip * 0.008) * (0.25 + gust); float lift = (rip * 0.030 + small * 0.030) * (0.30 + 0.9 * gust) * (0.35 + near_); uv.y += lift > 0.0 ? lift : lift * near_;
      vec3 m = texture2D(tMirror, clamp(uv, 0.002, 0.998)).rgb; m = mix(m, (texture2D(tMirror, clamp(uv + vec2(0.0, 0.012), 0.002, 0.998)).rgb + texture2D(tMirror, clamp(uv - vec2(0.0, 0.012), 0.002, 0.998)).rgb) * 0.5, 0.5 * gust);
      float bounce = mix(0.86, 0.34, smoothstep(0.03, 0.30, graze)); vec3 deep = mix(vec3(0.012, 0.022, 0.030), vec3(0.030, 0.032, 0.028), 1.0 - smoothstep(0.05, 0.6, vD));
      vec3 c = mix(deep, m * vec3(0.80, 0.88, 0.98), bounce); c = mix(c, vec3(0.150, 0.150, 0.210), gust * 0.16);
      c += vec3(0.30, 0.27, 0.30) * smoothstep(0.10, 0.0, vD + small * 0.16) * smoothstep(0.0, 0.02, vD) * 0.35 * (1.0 - smoothstep(25.0, 60.0, d));
      gl_FragColor = vec4(c, smoothstep(0.0, 0.10, vD)); }` });

// Mist lying over the water and along the woods: a few upright veils, thin at every edge.
const mistPaint = (noiseTex, k, tone, seed) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNoise: { value: noiseTex }, uK: { value: k }, uC: { value: tone }, uS: { value: seed } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vUv; uniform float uK, uS; uniform vec3 uC; ${NOISE}
    void main(){ float n = soft(vec2(vUv.x * 0.85 + uS, vUv.y * 0.30 + uS * 0.7)), top = 0.30 + 0.62 * n; float a = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(top * 0.35, top, vUv.y)) * smoothstep(0.30, 0.62, n) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x); gl_FragColor = vec4(uC, a * uK); }` });

// ---------- the camp and the woods ----------
export function make(v, g) {
  const S = v.scene, r = rng(2027), w = g.world;
  for (const t of [...v.tiles.values()]) v.dropTile(t); v.tiles.clear();
  w.height = (x, z) => (z > -90 ? near(x, z) : hills(x, z)); w.canopy = () => 0; w.stream = () => ({ d: 20 }); w.slope = () => 0;
  g.things.length = 0; for (const m of v.thingMeshes.values()) S.remove(m.group); v.thingMeshes.clear();
  Object.assign(season.uLeaves, { value: 0.86 }); season.uSnow.value = season.uFrost.value = season.uIce.value = 0; season.uBloom.value = 0.6; shared.uWind.value = 0.1; shared.uTime.value = 11.3;
  v.yaw = v.yawTo = 0; v.aimCamera(); v.look = { fire: 30 }; v.fog = null;

  // The bank he stands on.
  const land = sheet(steps(-46, 46, 360), steps(4, -64, 300), near), P = land.attributes.position, n = P.count, mix = new Float32Array(n * 4), lie = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const x = P.getX(i), z = P.getZ(i), d = z - shore(x); mix.set([0.25 + 0.5 * smooth(8, 0, Math.abs(z + 16)), 0.4, d * 1.25, smooth(2.2, 0.6, Math.abs(x - 2.4 - 0.5 * Math.sin(z * 0.4))) * 0.7 * smooth(-14, -10, z)], i * 4); }
  land.setAttribute('aMix', new THREE.BufferAttribute(mix, 4)); land.setAttribute('aLie', new THREE.BufferAttribute(lie, 4)); land.setAttribute('aLid', new THREE.BufferAttribute(new Float32Array(n), 1));
  const ground = new THREE.Mesh(land, v.groundMat); ground.receiveShadow = true; S.add(ground);

  // Lake, far shore, mountains and sky.
  const mirror = v.mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), lakeGeo = sheet(steps(-1.6, 1.6, 420), steps(-9, -330, 420, 2.2), () => 0, true), L = lakeGeo.attributes.position;
  lakeGeo.setAttribute('aDepth', new THREE.Float32BufferAttribute(Array.from({ length: L.count }, (_, i) => -Math.max(near(L.getX(i), L.getZ(i)) + (L.getZ(i) < -60 ? -2 : 0), hills(L.getX(i), L.getZ(i)))), 1));
  v.lake = new THREE.Mesh(lakeGeo, lakePaint(v.noiseTex, mirror)); v.lake.renderOrder = 2; S.add(v.lake);
  const wood = new THREE.MeshLambertMaterial({ color: 0x1d2a1f }); S.add(new THREE.Mesh(sheet(steps(-1.5, 1.5, 220), steps(-150, -1500, 200, 1.6), hills, true), wood));
  S.add(new THREE.Mesh(sheet(steps(-4600, 4600, 860), steps(-2300, -6200, 420), mountain), mountainPaint(v.noiseTex)));
  const sky = v.dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 32), skyPaint(v.noiseTex)); sky.renderOrder = -5; sky.frustumCulled = false; S.add(sky);
  const veil = (z, wide, high, k, tone, seed, x = 0, y = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), mistPaint(v.noiseTex, k, new THREE.Color(...tone), seed)); m.position.set(x, y + high / 2, z); m.renderOrder = 4; S.add(m); };
  veil(-1450, 3400, 230, 0.75, [0.215, 0.185, 0.250], 0.3); veil(-700, 1900, 75, 0.55, [0.180, 0.170, 0.235], 0.62); veil(-330, 900, 30, 0.55, [0.185, 0.178, 0.240], 0.11); veil(-205, 560, 10, 0.62, [0.200, 0.190, 0.250], 0.47); veil(-120, 330, 4.2, 0.35, [0.200, 0.190, 0.245], 0.83);

  // Birch bark takes the fire as amber and the sky as gray, never pink or blue.
  for (const p of v.pools.birch0.parts) if (p.trunk) { const old = p.mat.onBeforeCompile; p.mat.onBeforeCompile = s => { old(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight.g = max(outgoingLight.g, max(outgoingLight.r * 0.70, outgoingLight.b * 0.90)); outgoingLight.r = max(outgoingLight.r, outgoingLight.b * 0.85); outgoingLight.b = min(outgoingLight.b, outgoingLight.g * 1.05);\n#include <opaque_fragment>'); }; p.mat.customProgramCacheKey = () => 'menu birch'; }

  // Trees, bushes and grass, straight from the game.
  const lists = {}, put = (kind, x, z, scale, tint = r(), y = w.height(x, z)) => (lists[kind] ||= []).push({ kind: kind.replace(/\dF?$/, ''), x, z, y: y - 0.05, rot: r() * 6.28, scale, tint });
  for (let i = 0; i < 9000; i++) {                                                          // the far woods, thicker away from the water
    const d = Math.pow(r(), 1.5) * 1000 + 3, x0 = (r() - 0.5) * 2, z = -235 - d, x = x0 * -z * 0.78, Z = far0(x) - d; if (fbm(x / 70, Z / 70, 31, 2) < 0.40) continue;
    put(r() < 0.93 ? 'spruce' + Math.floor(r() * 3) + 'F' : 'birch' + Math.floor(r() * 3), x, Z, 0.75 + r() * 0.65);
  }
  const spruces = [[-10.6, -13.5, 1.15], [-6.9, -15.2, 0.72], [-5.7, -18.4, 0.55], [-12.5, -9.8, 1.3], [-13.8, -17, 1.1], [-16.5, -20, 1.2], [-9.8, -18.6, 0.6], [-19, -16, 1.3], [-21, -24, 1.0], [-25, -21, 1.2],
    [11.2, -14.6, 1.2], [13.6, -18.2, 1.3], [10.9, -20.5, 0.86], [16.2, -15.5, 1.3], [15.0, -24, 1.15], [18.5, -21, 1.25], [12.6, -27, 0.95], [21, -27, 1.2], [17.5, -33, 1.1], [23, -36, 1.2], [14.6, -37, 0.9], [27, -31, 1.2], [20, -43, 1.0], [9.9, -31, 0.66]];
  spruces.forEach(([x, z, s], i) => put('spruce' + i % 3, x, z, s));
  [[8.7, -17.2, 0.95], [9.6, -12.4, 0.85], [12.4, -22.5, 1.0]].forEach(([x, z, s], i) => put('birch' + i % 3, x, z, s, 0.95));
  [[6.9, -19.4, 0.8], [-8.3, -13.0, 0.9], [-4.4, -12.6, 0.62], [9.4, -15.8, 0.9]].forEach(([x, z, s], i) => put('sapling' + i % 3, x, z, s)); put('snag1', -4.3, -19.2, 0.62); put('snag0', 7.7, -22.2, 0.9);
  [[-2.5, -17.2, 0.55], [-1.2, -18.8, 0.42], [5.9, -20.2, 0.6], [0.6, -20.6, 0.4], [-5.2, -8.4, 0.7], [6.9, -8.6, 0.5]].forEach(([x, z, s], i) => put('rock' + i % 3, x, z, s)); put('log0', -2.2, -10.2, 0.62); put('log1', 0.8, -20.9, 0.6);
  const free = (x, z, k = 1) => Math.hypot(x - MAN.x, z - MAN.z) > 0.9 * k && Math.hypot(x - FIRE.x, z - FIRE.z) > 1.5 * k && Math.hypot(x - 6.5, z + 14.2) > 2.2 * k;
  for (let i = 0; i < 5200; i++) {
    const z = -3.6 - Math.pow(r(), 0.8) * 30, x = (r() - 0.5) * 2 * (3 - z * 0.72), d = z - shore(x); if (d < 0.5 || !free(x, z)) continue; const clear = x > 1.2 && x < 6.6 && z > -12.8 && z < -8.2;
    const heath = noise(x / 3.2, z / 3.2, 301), tuft = noise(x / 2.4, z / 2.4, 302), side = smooth(2, 7, Math.abs(x - 1.5)), roll = r();
    if (d < 1.6) { if (roll < 0.35) put('cSedge', x, z, 0.7 + r() * 0.6); else if (roll < 0.5) put('cPebble', x, z, 1 + r()); }
    else if (!clear && heath > 0.60 - side * 0.10 && roll < 0.22 + side * 0.25 && free(x, z, 1.35)) put(r() < 0.45 ? 'cRed' : r() < 0.6 ? 'cLow' : 'cBush', x, z, 0.75 + r() * 0.6);
    else if (!(clear && r() < 0.6) && tuft > 0.44 - 0.12 * smooth(2.5, 6, x) && roll < 0.62) put(r() < 0.75 ? 'cGrass' : 'cSedge', x, z, 0.55 + r() * 0.75); else if (roll > 0.965) put('cTwig', x, z, 1); else if (roll > 0.94) put('cLeaf', x, z, 0.9);
  }
  for (let i = 0; i < 34; i++) { const x = (i % 2 ? 1 : -1) * (6.2 + r() * 12), z = -9 - r() * 22; if (z - shore(x) > 1 && free(x, z, 1.5)) put('willow' + i % 3, x, z, 0.7 + r() * 0.5); }
  for (const name in v.pools) {
    const list = lists[name] || []; let p = v.pools[name]; if (list.length > p.cap) p = v.growPool(name, list.length); p.n = list.length;
    list.forEach((o, i) => {
      p.matrix.array.set(View.place(o, o.y, o.kind === 'rock' ? o.scale * 0.8 : o.scale), i * 16); const k = 0.8 + o.tint * 0.4, y = o.tint; let c = [k, k, k];
      if (o.kind === 'birch') c = [k * lerp(1.4, 2.3, y), k * lerp(1, 1.25, y), k * 0.5]; else if (/spruce|sapling/.test(o.kind)) c = [k * (0.9 + 0.2 * y), k, k * 0.95]; else if (o.kind === 'cLow') c = [k * 1.05, k * 0.9, k * 0.7]; else if (o.kind === 'cRed') c = [k * 1.35, k * 0.62, k * 0.6]; else if (/willow|cBush/.test(o.kind)) c = [k * 1.8, k * 1.1, k * 0.6]; else if (/cGrass|cSedge/.test(o.kind)) c = [k * 1.35, k * 1.04, k * 0.85];
      p.color.setXYZ(i, ...c); if (p.bare) p.bare.array[i] = 0; p.fade.array.set([0, 1], i * 2);
    });
    p.matrix.needsUpdate = p.color.needsUpdate = p.fade.needsUpdate = true; if (p.bare) p.bare.needsUpdate = true; p.meshes.forEach((m, i) => { m.count = p.parts[i].berries ? 0 : p.n; if (/F$/.test(name)) m.castShadow = false; });
  }

  // Camp: a fire, a lean-to open toward it, split wood, the axe's work.
  const T = o => g.addThing({ rot: 0, ...o }), lit = (cls, left) => ({ cls, wet: 0.05, left, lit: true, warm: 0 });
  const fire = T({ type: 'fire', ...FIRE, fire: { pieces: [lit('sticks', 0.7), lit('split', 0.9), lit('split', 0.9), lit('split', 0.7)], coals: 3, heat: 13, smoke: 0, wind: 0, ring: 1, banked: false, stones: 0, stoneHeat: 0, everLit: true } });
  const rot = 0.32, span = 3.0, cx = 6.75, cz = -14.2, e = s => ({ kind: 'stick', x: cx + Math.sin(rot) * s * span / 2, z: cz + Math.cos(rot) * s * span / 2 });
  T({ type: 'leanto', x: cx, z: cz, rot, span, side: 1, ribs: 2, thatch: 8, bed: 3, bedWet: 0, a: e(-1), b: e(1) });
  T({ type: 'pile', x: 5.2, z: -11.2, items: [{ id: 'split', n: 12, wet: 0.1 }] });
  // In strong firelight peeled poles went brassy. Here they stay brown.
  for (const { group } of v.thingMeshes.values()) group.traverse(o => { const m = o.material; if (!m || !m.isMeshLambertMaterial || m.userData.menu || (!m.userData.paint && !/brush/.test(m.customProgramCacheKey()))) return;
    const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.userData.menu = 1; m.onBeforeCompile = s => { old(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= vec3(0.82, 0.62, 0.72);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'menu ' + key; });
  for (const t of g.things) t.y = near(t.x, t.z);

  Object.assign(g.p, { x: MAN.x, z: MAN.z, dir: Math.PI - 0.42 }); g.moving = 0; g.env.load = 20; g._cover = null; for (let i = 0; i < 40; i++) v.person.update(g, near(MAN.x, MAN.z), 0.05);

  // Evening light: a wide blue sky, a last cool shine from over the lake, and the fire.
  v.sky.color.set(0x7088d8); v.sky.groundColor.set(0x3a3348); v.sky.intensity = 1.55; v.sun.color.set(0xa9a8c4); v.sun.intensity = 0.75;
  v.sun.position.set(-9, 11, -34); v.sun.target.position.set(1, 0, -14); v.sun.target.updateMatrixWorld(); v.sun.shadow.mapSize.set(4096, 4096); Object.assign(v.sun.shadow.camera, { left: -34, right: 34, top: 30, bottom: -30, near: 1, far: 90 }); v.sun.shadow.camera.updateProjectionMatrix();
  shared.uSky.value.copy(v.sky.color).multiplyScalar(0.3); S.background = null; S.fog = new THREE.FogExp2(HAZE, 0.00125); v.lamp.intensity = 0; v.focus.set(MAN.x, 1, MAN.z);
  for (const o of [v.ring, v.spot, v.rain, v.flakes]) o.visible = false;
  g.env.light = 0.12; for (let i = 0; i < 60; i++) v.updateFires(0.05); shared.uTime.value = 14.9; v.updateFires(0);
  const F = v.fires[0]; F.position.set(FIRE.x, near(FIRE.x, FIRE.z) + 1.05, FIRE.z); F.intensity = 26; F.distance = 30; F.decay = 1.25; F.castShadow = true; F.shadow.mapSize.set(1024, 1024); F.shadow.camera.near = 0.35; F.shadow.bias = -0.004; F.shadow.normalBias = 0.05; F.shadow.radius = 4;
  g.things.length && v.lightPeople(1);
  flames(v, near(FIRE.x, FIRE.z)); sparks(v, S, r); smoke(v, S, r);
  v.cam2 = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.6, 12000); v.cam2.position.set(EYE.x, EYE.y, EYE.z); v.cam2.lookAt(0, EYE.y + 0.035 * 10, -10); v.cam2.updateMatrixWorld();
}
// From this low a fire is broader than from above: three flames side by side, each at its own moment.
function flames(v, y) {
  const one = v.thingMeshes.values().next().value.group.userData.flame; one.scale.set(1.15, 1.45, 1); one.position.y = 0.72;
  for (const [x, w, h, t] of [[-0.17, 0.85, 1.0, 3.1], [0.18, 0.85, 0.95, 4.1]]) { const m = one.material.clone(); m.uniforms.uT.value = t; m.uniforms.uH.value = 0.8; const f = new THREE.Mesh(one.geometry, m); f.position.set(x, 0.06 + h * 0.48, 0.06); f.scale.set(w, h, 1); f.renderOrder = 6; one.parent.add(f); }
}
function sparks(v, S, r) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.80, 0.16) }), g = new THREE.SphereGeometry(1, 6, 5), y = near(FIRE.x, FIRE.z);
  for (let i = 0; i < 46; i++) { const h = 0.7 + Math.pow(r(), 1.8) * 3.0, o = new THREE.Mesh(g, m), a = r() * 6.28, d = (0.1 + h * 0.13) * r(); o.position.set(FIRE.x + Math.cos(a) * d + h * 0.10, y + h, FIRE.z + Math.sin(a) * d); o.scale.setScalar(0.006 + r() * 0.010); o.scale.y *= 1.6; S.add(o); }
}
function smoke(v, S, r) {
  const y = near(FIRE.x, FIRE.z), map = v.smoke[0].s.material.map;
  for (let i = 0; i < 26; i++) { const u = i / 26, s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, opacity: 0.20 * (1 - u) * smooth(0, 0.12, u), rotation: r() * 6, color: new THREE.Color(0.42, 0.33, 0.33).lerp(new THREE.Color(0.24, 0.24, 0.34), smooth(0, 0.4, u)) })); s.position.set(FIRE.x + u * u * 2.6 + Math.sin(u * 9) * 0.16, y + 1.3 + u * 7.5, FIRE.z - 0.2); s.scale.setScalar(0.6 + u * 2.6); s.renderOrder = 8; S.add(s); }
}

// ---------- the picture ----------
const quad = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LENS = `varying vec2 vUv; uniform sampler2D tIn, tNear, tWide;
  vec3 fit(vec3 v){ return (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); }
  vec3 film(vec3 c){ c *= 1.25 / 0.6; c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c; c = fit(c); return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0); }
  void main(){ vec3 c = texture2D(tIn, vUv).rgb; c += texture2D(tNear, vUv).rgb * 0.35 + texture2D(tWide, vUv).rgb * 0.55;
    c *= mix(0.62, 1.0, smoothstep(-0.05, 0.50, vUv.x + (vUv.y - 0.5) * 0.15));                         // calm and dark on the left, where the menu lies
    vec2 e = vUv - vec2(0.56, 0.5); c *= 1.0 - 0.42 * smoothstep(0.12, 0.62, dot(e, e) * 1.9); c = film(c);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.10); c *= mix(vec3(0.93, 0.97, 1.07), vec3(1.03, 1.0, 0.95), smoothstep(0.0, 0.5, l));
    c = pow(max(c, 0.0), vec3(1.0 / 2.2)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
    c += (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0); }`;
// With `wide` the same view is taken as a banner: a little more on each side, less above and below.
export function shoot(v, W, H, wide = false) {
  const r = v.r, cam = v.cam2, half = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true }), draw = v.grading;
  r.setPixelRatio(1); r.setSize(W, H, false); v.mirror.setSize(W >> 1, H >> 1); thingLine(v.person.light, W, H, W / 1500);
  const full = H / 0.70, top = 0.095, frame = (c, y) => wide && c.setViewOffset(full * 16 / 9, full, (full * 16 / 9 - W) / 2, full * y, W, H); cam.aspect = 16 / 9; cam.updateProjectionMatrix(); frame(cam, top);
  // What the lake sees: the same world from under its surface.
  const under = cam.clone(); under.position.y = -cam.position.y; under.up.set(0, 1, 0); const at = new THREE.Vector3(); cam.getWorldDirection(at); at.y = -at.y; under.lookAt(under.position.clone().add(at)); under.updateMatrixWorld(); frame(under, 0.30 - top);
  v.lake.visible = false; r.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)]; r.setRenderTarget(v.mirror); r.clear(); r.render(v.scene, under); r.clippingPlanes = []; v.lake.visible = true; v.lake.material.uniforms.uPx.value.set(1 / W, 1 / H);
  r.setRenderTarget(half); r.clear(); r.render(v.scene, cam);
  draw.size(W, H); draw.full.dispose(); draw.bright.uniforms.tIn.value = half.texture; draw.bright.uniforms.uFrom.value = 1.1; draw.draw(draw.bright, draw.near[1]); draw.soften(draw.near[1], draw.near, 2); draw.soften(draw.near[1], draw.wide, 4);
  const lens = new THREE.ShaderMaterial({ uniforms: { tIn: { value: half.texture }, tNear: { value: draw.near[1].texture }, tWide: { value: draw.wide[1].texture } }, vertexShader: quad, fragmentShader: LENS, depthTest: false, depthWrite: false, toneMapped: false });
  draw.draw(lens, null); const url = r.domElement.toDataURL('image/png'); half.dispose(); return url;
}
