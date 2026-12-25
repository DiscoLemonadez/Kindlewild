// Turns the loaded art into what the forest draws.
// Each model is a list of parts: { geo, mat, shadow, trunk }. Names end in a variant number, and in F for the version used when zoomed out.
import * as THREE from 'three';
import { combine } from './art.js';
import { rng } from './rng.js';
import { addPlaces, placeSurfaces } from './placeart.js';
import { paintShader, season, snowOn } from './paint.js';

export const shared = { uTime: { value: 0 }, uWind: { value: 0.3 }, uWet: { value: 0 }, uRain: { value: 0 }, uSky: { value: new THREE.Color() }, uGust: { value: new THREE.Vector4(0, 1, 0, 0) }, ...season };           // uGust: which way the wind blows, how hard, and how far its waves have travelled

// Leaves let go one card at a time, each going thin from its edges first.
export const LEAVES = fall => `{ float left = mix(${typeof fall === 'number' ? fall.toFixed(2) : fall}, 1.0, uLeaves), bite = 0.5 + 0.25 * sin(vMapUv.x * 210.0 + 2.0 * sin(vMapUv.y * 160.0)) + 0.25 * sin(vMapUv.y * 240.0 + 2.0 * sin(vMapUv.x * 130.0)); if (left < 0.999 && vCard * 0.8 + bite * 0.2 > left) discard; }`;
// Give every separate leaf card its own number from 0 to 1.
function cards(geo) {
  const n = geo.attributes.position.count, up = Array.from({ length: n }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, x = geo.index.array;
  for (let i = 0; i < x.length; i += 3) { up[root(x[i])] = root(x[i + 1]); up[root(x[i])] = root(x[i + 2]); }
  geo.setAttribute('aCard', new THREE.Float32BufferAttribute(up.map((_, i) => { const k = Math.sin(root(i) * 127.1 + 3.7) * 43758.5453; return k - Math.floor(k); }), 1)); return geo;
}
// Every branch grows from the trunk. Give each its place in the order from the ground up, so the lowest can be taken first (aBough, from 1).
// like: the near model, for the far one, whose few broad cards each stand for several branches.
function boughs(geo, like) {
  const P = geo.attributes.position, n = P.count, up = Array.from({ length: n }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, x = geo.index.array;
  for (let i = 0; i < x.length; i += 3) { up[root(x[i])] = root(x[i + 1]); up[root(x[i])] = root(x[i + 2]); }
  const foot = new Map(); for (let i = 0; i < n; i++) { const k = root(i), r = Math.hypot(P.getX(i), P.getZ(i)), f = foot.get(k); if (!f || r < f[0]) foot.set(k, [r, P.getY(i)]); }
  const order = [...foot].sort((a, b) => a[1][1] - b[1][1]), rank = new Map(order.map(([k, f], i) => [k, like ? like.filter(y => y < f[1] + 0.25).length + 1 : i + 1]));
  geo.setAttribute('aBough', new THREE.Float32BufferAttribute(up.map((_, i) => rank.get(root(i))), 1)); geo.userData.feet = order.map(q => q[1][1]); return geo;
}
/** The same leaves without the lowest branches, for one tree drawn by itself. */
export function strippedGeo(geo, gone) {
  const b = geo.attributes.aBough; if (!b || !gone) return geo;
  const g = geo.clone(), x = geo.index.array, keep = []; for (let i = 0; i < x.length; i += 3) if (b.getX(x[i]) > gone) keep.push(x[i], x[i + 1], x[i + 2]);
  g.setIndex(keep); return g;
}
function boughShadow(map) {
  const m = new THREE.MeshDepthMaterial({ map, alphaTest: 0.4 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBough, aBare; varying float vOff;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOff = aBare - aBough;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOff;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (vOff > -0.5) discard;'); };
  m.customProgramCacheKey = () => 'boughs'; return m;
}
// The same for their shadows, or a bare birch would still throw the shade of a full one.
function fallShadow(map, fall) {
  const m = new THREE.MeshDepthMaterial({ map, alphaTest: 0.4 });
  m.onBeforeCompile = s => { s.uniforms.uLeaves = season.uLeaves;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCard; varying float vCard;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCard = aCard;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCard; uniform float uLeaves;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + LEAVES(fall)); };
  m.customProgramCacheKey = () => 'fall' + fall; return m;
}

// Material for anything instanced: sways in the wind, and can turn partly see-through.
// How a plant is buried by snow and moved by the wind. M is the matrix that places it. src/select.js uses this too, so its line moves with the plant.
export const bend = (sway, bury, M) => `transformed.y -= ${bury} / tallness;
          vec3 o = ${M}[3].xyz; float k = pow(max(transformed.y, 0.0), 1.4) * ${sway} * (0.35 + uWind);
          float ph = uTime * 1.3 + o.x * 0.35 + o.z * 0.27;
          transformed.x += (sin(ph) + 0.5 * sin(ph * 2.3 + transformed.y)) * k;
          transformed.z += cos(ph * 0.83) * k * 0.7;
          // Gusts cross the land in slow, uneven waves. Everything they reach leans with them, then comes back.
          float along = dot(o.xz, uGust.xy), over = dot(o.xz, vec2(-uGust.y, uGust.x)), wave = 0.5 + 0.5 * sin(along * 0.16 - uGust.w + 1.6 * sin(over * 0.07 + uGust.w * 0.21)); wave *= wave;
          vec2 push = uGust.xy * uGust.z * (0.25 + 1.75 * wave) * pow(max(transformed.y, 0.0), 1.4) * (${sway} * 1.9);
          float cr = ${M}[0].x, sr = ${M}[2].x, big = max(0.2, length(vec2(cr, sr))); transformed.xz += vec2(push.x * cr - push.y * sr, push.x * sr + push.y * cr) / big;`;
// fall: its leaves drop in autumn, down to this share. sink: how far snow buries it, as a share of the depth, or in metres when negative.
// aFade holds how see-through this one is, and how far it has appeared (used when near and far models change places).
export function plantMaterial({ paint, ...opts }, { sway = 0, leaf = false, fall = null, sink = 0, tree = false, strip = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, alphaToCoverage: true, ...(leaf ? { alphaTest: 0.4 } : {}), ...opts });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared); if (paint) paintShader(s, paint); snowOn(s, leaf ? { patch: tree ? 0.9 : 0.8, first: tree ? 0.96 : 1.12, hold: tree ? 0.80 : 0.62, most: tree ? 0.94 : 0.75 } : undefined);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 aFade; varying vec3 vFade; ${fall !== null ? 'attribute float aCard; varying float vCard;' : ''} ${strip ? 'attribute float aBough, aBare; varying float vOff;' : ''} uniform float uTime, uWind, uSnow; uniform vec4 uGust;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${fall !== null ? 'vCard = aCard;' : ''} ${strip ? 'vOff = aBare - aBough;' : ''}
        vFade = vec3(aFade, 0.0);
        #ifdef USE_INSTANCING
        { float tallness = length(instanceMatrix[1].xyz); vFade.z = position.y * tallness;
${bend(sway.toFixed(4), sink ? `(${sink > 0 ? `min(uSnow * 1.7, 0.5) * ${sink.toFixed(3)}` : `min(uSnow, ${(-sink).toFixed(3)})`})` : '0.0', 'instanceMatrix')} }
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFade; uniform float uWet; ' + (fall !== null ? 'varying float vCard; uniform float uLeaves, uGreen;' : '') + (strip ? 'varying float vOff;' : ''))
      // How much of each pixel to cover. The screen's own edge smoothing blends it, and a fine grain fills the steps between.
      .replace('#include <alphatest_fragment>', `
        #ifdef USE_ALPHATEST
          if (diffuseColor.a < alphaTest) discard;
        #endif
        ${fall !== null ? LEAVES(fall) : ''} ${strip ? 'if (vOff > -0.5) discard;' : ''}
        // A faded tree goes as a whole and leaves only a soft stub, so there are never see-through dots standing in the air.
        float cover = mix(1.0, 1.0 - smoothstep(0.02, ${leaf ? '0.80' : '0.42'}, vFade.z), vFade.x) * vFade.y;
        if (cover < 0.995) { float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); cover = clamp(cover + (n - 0.5) * 0.26, 0.0, 1.0); if (cover < 0.13) discard; }
        diffuseColor.a = cover;`)
      // The one spray of gold among the painted leaves is for late summer. Before that it is as green as the rest.
      .replace('#include <color_fragment>', (leaf && fall !== null ? '{ float gold = uGreen * smoothstep(1.15, 1.45, diffuseColor.r / max(diffuseColor.g, 0.001)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.r * vec3(0.32, 0.45, 0.09), gold); }\n' : '') + '#include <color_fragment>\n diffuseColor.rgb *= 1.0 - uWet * 0.22;');
    // Red leaves by a fire stay amber, never scarlet. Pink flowers keep their pink.
    if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if (diffuseColor.b < diffuseColor.r * 0.5) { outgoingLight.g = max(outgoingLight.g, outgoingLight.r * 0.52); outgoingLight.b = max(outgoingLight.b, outgoingLight.r * 0.10); }\n#include <opaque_fragment>');
    if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.userData.plant = { sway, leaf, sink, fall: fall === null ? 1 : fall };
  m.customProgramCacheKey = () => `plant${sway}${leaf}${tree}${strip}${fall}${sink}${paint || ''}`; if (paint) m.userData.paint = paint;
  return m;
}

export class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  vert(p, n, u, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u[0], u[1]); this.c.push(c, c, c); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    return g;
  }
}
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function tube(b, pts, radii, sides = 6, shade = [0.7, 1], vRepeat = 1) {
  let last = null, len = 0;
  pts.forEach((p, k) => {
    const dir = (k < pts.length - 1 ? pts[k + 1].clone().sub(p) : p.clone().sub(pts[k - 1])).normalize();
    const side = V(0, 0, 1).cross(dir).lengthSq() < 1e-4 ? V(1, 0, 0) : V(0, 0, 1).cross(dir).normalize(), up = dir.clone().cross(side);
    if (k) len += p.distanceTo(pts[k - 1]);
    const ring = [];
    for (let s = 0; s <= sides; s++) {
      const a = s / sides * Math.PI * 2, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      ring.push(b.vert(p.clone().addScaledVector(n, radii[k]), n, [s / sides, len * vRepeat], shade[0] + (shade[1] - shade[0]) * k / (pts.length - 1)));
    }
    if (last) for (let s = 0; s < sides; s++) b.quad(last[s], last[s + 1], ring[s + 1], ring[s]);
    last = ring;
  });
}

export function logGeo(L, R, seed = 1, limbs = 0) {
  const r = rng(seed), b = new Builder();
  tube(b, [V(-L / 2, R * 0.8, 0), V(0, R * 0.86, 0), V(L / 2, R * 0.74, 0)], [R, R * 0.93, R * 0.8], 8, [0.85, 1], 0.6);
  for (let k = 0; k < limbs; k++) { const x = (r() - 0.5) * L * 0.86, a = 0.3 + r() * 2.5, l = 0.3 + r() * 0.6, s = V(x, R * 0.8, 0); tube(b, [s, s.clone().add(V(0.12, Math.sin(a) * l, Math.cos(a) * l))], [0.026, 0.006], 3, [0.7, 0.9]); }
  return b.build();
}
export function endGeo(L, R) { const b = new Builder(); for (const s of [-1, 1]) { const rr = s < 0 ? R : R * 0.8, y = s < 0 ? R * 0.8 : R * 0.74, c = b.vert(V(s * L / 2, y, 0), V(s, 0, 0), [0.5, 0.5], 1), ring = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * 6.283; ring.push(b.vert(V(s * L / 2, y + Math.sin(a) * rr, Math.cos(a) * rr), V(s, 0, 0), [0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5], 1)); } for (let k = 0; k < 8; k++) s < 0 ? b.i.push(c, ring[k], ring[k + 1]) : b.i.push(c, ring[k + 1], ring[k]); } return b.build(); }
export function rockGeo(seed, squash = 0.7, detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, r = rng(seed), k = [r() * 9, r() * 9, r() * 9], col = [];
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i)), d = 0.82 + 0.16 * Math.sin(v.x * 2.6 + k[0]) + 0.12 * Math.sin(v.z * 3.7 + k[1]) + 0.08 * Math.sin(v.y * 5 + v.x * 4 + k[2]);
    v.multiplyScalar(d); v.y = v.y * squash + 0.18; p.setXYZ(i, v.x, v.y, v.z); const c = 0.7 + 0.3 * Math.max(0, v.y); col.push(c, c, c);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
function berries() {
  const b = new Builder(), r = rng(8), s = 0.024;
  for (let k = 0; k < 26; k++) {
    const a = r() * 6.28, d = r() * 0.62, c = V(Math.cos(a) * d, 0.3 + r() * 0.22, Math.sin(a) * d);
    const v = [V(s, 0, 0), V(0, 0, s), V(-s, 0, 0), V(0, 0, -s), V(0, s, 0), V(0, -s, 0)].map(o => b.vert(c.clone().add(o), o.clone().normalize(), [0, 0], 1));
    for (let q = 0; q < 4; q++) b.i.push(v[4], v[(q + 1) % 4], v[q], v[5], v[q], v[(q + 1) % 4]);
  }
  return b.build();
}
// A knee-high bush: leafy fans leaning out from the middle, drawn on the leaf picture's fourth row.
function lowBush(seed) {
  const b = new Builder(), r = rng(seed), n = 7;
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2 + r() * 0.5, out = V(Math.cos(a), 0, Math.sin(a)), side = V(-out.z, 0, out.x), lean = k ? 0.35 + r() * 0.35 : 0.05, d = k ? 0.05 + r() * 0.08 : 0, h = (k ? 0.36 : 0.46) * (0.85 + r() * 0.3), w = 0.29;
    const root = out.clone().multiplyScalar(d), tip = root.clone().addScaledVector(out, Math.sin(lean) * h).add(V(0, Math.cos(lean) * h, 0));
    const up = out.clone().multiplyScalar(0.45).add(V(0, 0.9, 0)).normalize(), at = (p, s, u, v, c) => b.vert(p.clone().addScaledVector(side, s * w), up.clone().addScaledVector(side, s * 0.35).normalize(), [(0.008 + u * 0.57) / 4, (3.42 + v * 0.575) / 4], c);
    b.quad(at(root, -1, 0, 1, 0.36), at(root, 1, 1, 1, 0.36), at(tip, 1, 1, 0, 1.10), at(tip, -1, 0, 0, 1.10));
    const q = b.p.length / 3 - 4; b.quad(q, q + 3, q + 2, q + 1);
  }
  // Seen from above, the leaves close over the stems.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + r(), s = 0.27 - k * 0.05, c = V(Math.cos(a) * 0.1, 0.27 + k * 0.05, Math.sin(a) * 0.1), at = (x, z, u, v) => b.vert(c.clone().add(V((x * Math.cos(a) - z * Math.sin(a)) * s, -0.10 * (x * x + z * z) * (k ? 0.6 : 1) + 0.05 * x, (x * Math.sin(a) + z * Math.cos(a)) * s)), V(x * 0.4, 0.9, z * 0.4).normalize(), [(0.588 + u * 0.41) / 4, (3.002 + v * 0.41) / 4], 0.85 + k * 0.12);
    b.quad(at(-1, -1, 0, 0), at(-1, 1, 0, 1), at(1, 1, 1, 1), at(1, -1, 1, 0));
  }
  return b.build();
}
// One dead branch lying on the ground: crooked, thinner toward its tip, most with a side twig or two. Runs along x from its middle, at (x, z), turned by a.
function branch(b, r, x, z, a, L, R, twigs = 2) {
  const limb = (from, turn, len, thick, rise) => {
    const at = [from.clone()], n = len > 0.35 ? 4 : 2; let t = turn; for (let k = 0; k < n; k++) { const q = at[k].clone().add(V(Math.cos(t) * len / n, rise * len / n, Math.sin(t) * len / n)); q.y = Math.max(thick * 0.6, q.y); at.push(q); t += (r() - 0.5) * 0.55; }
    let last; const shade = 0.8 + r() * 0.4;
    at.forEach((p, k) => {
      const d = at[Math.min(n, k + 1)].clone().sub(at[Math.max(0, k - 1)]).normalize(), s = V(-d.z, 0, d.x).normalize(), u = s.clone().cross(d).negate(), w = thick * (1 - 0.62 * k / n), ring = [];
      if (u.y < 0) u.negate();
      for (let j = 0; j <= 5; j++) { const c = Math.cos(j / 5 * 6.2832), h = Math.sin(j / 5 * 6.2832), nn = s.clone().multiplyScalar(c).addScaledVector(u, h); ring.push(b.vert(p.clone().addScaledVector(nn, w), nn, [j / 5 * 0.35, k / n * len * 0.8 + a], shade)); }
      if (last) for (let j = 0; j < 5; j++) b.quad(last[j], ring[j], ring[j + 1], last[j + 1]);
      last = ring;
    });
    return at;
  };
  const main = limb(V(x - Math.cos(a) * L / 2, R, z - Math.sin(a) * L / 2), a, L, R, 0.02 + r() * 0.05);
  for (let k = 0; k < twigs; k++) limb(main[1 + Math.floor(r() * 3)], a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), L * (0.18 + r() * 0.2), R * 0.55, 0.05 + r() * 0.3);
}
/** A single branch about a metre long, for sticks lying loose. */
export function branchGeo(seed) { const b = new Builder(), r = rng(seed); branch(b, r, 0, 0, 0, 1, 0.024, seed % 3); return b.build(); }
// What wind and snow bring down: a few branches lying every which way, none of them side by side.
function fallenSticks(seed, n = 7) {
  const b = new Builder(), r = rng(seed); let a = r() * 6.28;
  for (let k = 0; k < n; k++) { const w = k * 2.4 + r(), d = k ? 0.22 + 0.62 * Math.sqrt(k / n) : 0.05; a += 0.7 + r() * 1.1; branch(b, r, Math.cos(w) * d, Math.sin(w) * d, a, k < 3 ? 0.95 + r() * 0.45 : 0.35 + r() * 0.4, k < 3 ? 0.028 + r() * 0.012 : 0.015 + r() * 0.008, k < 3 ? 2 : k % 2); }
  return b.build();
}
function pebbles(seed) {
  const r = rng(seed), b = new Builder();
  for (let k = 0; k < 7; k++) {
    const g = rockGeo(seed + k, 0.6, 1), a = r() * 6.28, d = r() * 0.55, s = 0.035 + r() * 0.06, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) b.i.push(b.vert(V(Math.cos(a) * d + p.getX(i) * s, p.getY(i) * s, Math.sin(a) * d + p.getZ(i) * s), V(n.getX(i), n.getY(i), n.getZ(i)), [uv.getX(i) * 0.3, uv.getY(i) * 0.3], 0.8 + (k % 3) * 0.12));
  }
  return b.build();
}

export function makeModels(art) {
  const map = art.tex, leaf = (sway, how) => { const m = plantMaterial({ map: map.foliage }, { sway, leaf: true, ...how }); if (how && how.fall !== undefined) m.userData.depth = fallShadow(map.foliage, how.fall); return m; }, kept = new Map(), feet = {};
  const leaves = { tree: leaf(0.0014, { tree: true, strip: true }), birch: leaf(0.0014, { tree: true, fall: 0 }), bush: leaf(0.03, { fall: 0, sink: 0.6 }), low: leaf(0.05, { sink: 0.8 }), heath: leaf(0.05, { fall: 0.72, sink: 0.7 }), dwarf: leaf(0.05, { fall: 0.34, sink: 0.7 }), grass: leaf(0.1, { sink: 0.8 }), flat: leaf(0, { sink: -0.035 }) };
  const solid = {
    bark_spruce: { map: map.bark_spruce, paint: 'green' }, bark_birch: { map: map.bark_birch }, wood_dead: { map: map.wood_dead, paint: 'dead' }, wood_cut: { map: map.wood_cut, paint: 'cut' }, rock: { map: map.rock, paint: 'stone' },
    litter: { map: map.wood_dead, paint: 'litter' },                // sticks on the ground, darker than standing dead wood
    ...placeSurfaces(map),
  };
  // One material per kind of surface. Trees sway as a whole, so bark moves with the leaves.
  const surface = (name, tone, sway, tree, sink = 0) => {
    const key = name + sway + tree + sink;
    if (!kept.has(key)) kept.set(key, plantMaterial(solid[name] || { color: new THREE.Color().setRGB(tone[0], tone[1], tone[2]) }, { sway, tree, sink }));
    return kept.get(key);
  };
  leaves.tree.userData.depth = boughShadow(map.foliage);
  const grown = (name, geo) => { const far = name.endsWith('F') && feet[name.slice(0, -1)]; boughs(geo, far || undefined); feet[name] = geo.userData.feet; return geo; };
  const M = {};
  const add = (name, pieces, kind, shadow = true) => {
    const tree = kind === 'tree' || kind === 'birch', sink = { bush: 0.6, grass: 0.8, low: 0.8 }[kind] || (tree ? 0 : -0.035);
    M[name] = combine(art, pieces).map(p => p.mat === 'foliage'
      ? { geo: kind === 'tree' ? grown(name, p.geo) : leaves[kind].userData.depth ? cards(p.geo) : p.geo, mat: leaves[kind], shadow }
      : { geo: p.geo, mat: surface(kind === 'litter' ? 'litter' : p.mat, p.tone, tree ? 0.0014 : 0, tree, sink), shadow, trunk: true });
  };
  const trees = { spruce: [['spruce_a'], ['spruce_b'], ['spruce_c']], sapling: [['spruce_e'], ['spruce_d', { size: 0.8 }], ['spruce_e', { size: 1.25 }]], birch: [['birch_a'], ['birch_b'], ['birch_c']] };
  for (const kind in trees) trees[kind].forEach(([file, how], i) => { add(kind + i, [[file, how]], kind === 'birch' ? 'birch' : 'tree', kind === 'birch'); if (kind !== 'birch') add(kind + i + 'F', [[file + '_far', how]], 'tree'); });
  [['dead_a', 1], ['dead_b', 1.3], ['dead_a', 0.88]].forEach(([f, size], i) => add('snag' + i, [[f, { size }]], 'tree'));
  [['log_mossy_b', 1], ['log_dry', 1.4], ['log_mossy_a', 0.72]].forEach(([f, size], i) => add('log' + i, [[f, { size }]], 'flat'));
  [['rock_c', 2.1], ['rock_b', 1.4], ['rock_c', 1.7]].forEach(([f, size], i) => add('rock' + i, [[f, { size }]], 'flat'));
  const berryGeo = berries();
  for (let i = 0; i < 3; i++) {
    const r = rng(300 + i), spot = (d, size) => { const a = r() * 6.28; return { x: Math.cos(a) * d, z: Math.sin(a) * d, turn: r() * 6.28, size: size * (0.85 + r() * 0.3) }; };
    add('stones' + i, [['rock_d', spot(0.1, 0.9)], ['rock_e', spot(0.35, 1.1)], ['rock_e', spot(0.4, 0.9)], ['rock_d', spot(0.45, 0.6)]], 'flat');
    add('blueberry' + i, [['blueberry_a', spot(0.1, 1)], ['blueberry_b', spot(0.42, 1)], ['blueberry_a', spot(0.45, 0.8)]], 'bush');
    M['blueberry' + i].push({ geo: berryGeo, mat: surface('berry', [0.045, 0.075, 0.24], 0, false, 0.6), berries: true });
    add('dwarf' + i, [['blueberry_a', spot(0.12, 1.6)], ['blueberry_b', spot(0.4, 1.5)]], 'bush');
    add('willow' + i, [[i === 1 ? 'alder_b' : 'alder_a', { size: [1, 1.4, 0.8][i] }]], 'bush');
    M['litter' + i] = [{ geo: fallenSticks(520 + i), mat: surface('litter', null, 0, false, -0.035), shadow: true, trunk: true }];
  }
  // Ground cover: only scenery, never something to use.
  const cover = { cGrass: ['grass_b', 'grass'], cSedge: ['grass_a', 'grass'], cFern: ['fern_a', 'low'], cBush: ['blueberry_b', 'bush'], cMoss: ['moss_patch', 'flat'], cLeaf: ['leaf_litter', 'flat'], cWeed: ['fireweed_a', 'grass'], cShroom: ['mushroom_brown', 'flat'] };
  for (const k in cover) add(k, [[cover[k][0]]], cover[k][1], k === 'cBush' || k === 'cWeed');
  M.cLow = [{ geo: cards(lowBush(41)), mat: leaves.heath, shadow: true }]; M.cRed = [{ geo: cards(lowBush(42)), mat: leaves.dwarf, shadow: true }];
  M.cTwig = [{ geo: fallenSticks(533, 4).scale(0.5, 0.5, 0.5), mat: surface('litter', null, 0, false, -0.035), shadow: false, trunk: true }];          // a few thin twigs, only scenery
  M.cPebble = [{ geo: pebbles(163), mat: surface('rock', null, 0, false, -0.035), trunk: true }];
  addPlaces(M, surface);
  return M;
}
