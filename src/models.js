// Turns the loaded art into what the forest draws.
// Each model is a list of parts: { geo, mat, shadow, trunk }. Names end in a variant number, and in F for the version used when zoomed out.
import * as THREE from 'three';
import { combine } from './art.js';
import { rng } from './rng.js';

export const shared = { uTime: { value: 0 }, uWind: { value: 0.3 }, uWet: { value: 0 } };

// Material for anything instanced: sways in the wind, and can turn partly see-through.
// aFade holds how see-through this one is, and how far it has appeared (used when near and far models change places).
export function plantMaterial(opts, { sway = 0, leaf = false, faded = 0.08 } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, alphaToCoverage: true, ...(leaf ? { alphaTest: 0.4 } : {}), ...opts });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 aFade; varying vec2 vFade; uniform float uTime, uWind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFade = aFade;
        #ifdef USE_INSTANCING
        { vec3 o = instanceMatrix[3].xyz; float k = pow(max(transformed.y, 0.0), 1.4) * ${sway.toFixed(4)} * (0.35 + uWind);
          float ph = uTime * 1.3 + o.x * 0.35 + o.z * 0.27;
          transformed.x += (sin(ph) + 0.5 * sin(ph * 2.3 + transformed.y)) * k;
          transformed.z += cos(ph * 0.83) * k * 0.7; }
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFade; uniform float uWet;')
      // How much of each pixel to cover. The screen's own edge smoothing blends it, and a fine grain fills the steps between.
      .replace('#include <alphatest_fragment>', `
        #ifdef USE_ALPHATEST
          if (diffuseColor.a < alphaTest) discard;
        #endif
        float cover = mix(1.0, ${faded.toFixed(2)}, vFade.x) * vFade.y;
        if (cover < 0.995) { float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); cover = clamp(cover + (n - 0.5) * 0.26, 0.0, 1.0); if (cover < 0.13) discard; }
        diffuseColor.a = cover;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 1.0 - uWet * 0.22;');
    if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `plant${sway}${leaf}${faded}`;
  return m;
}

class Builder {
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
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function tube(b, pts, radii, sides = 6, shade = [0.7, 1], vRepeat = 1) {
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
function pebbles(seed) {
  const r = rng(seed), b = new Builder();
  for (let k = 0; k < 7; k++) {
    const g = rockGeo(seed + k, 0.6, 1), a = r() * 6.28, d = r() * 0.55, s = 0.035 + r() * 0.06, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) b.i.push(b.vert(V(Math.cos(a) * d + p.getX(i) * s, p.getY(i) * s, Math.sin(a) * d + p.getZ(i) * s), V(n.getX(i), n.getY(i), n.getZ(i)), [uv.getX(i) * 0.3, uv.getY(i) * 0.3], 0.8 + (k % 3) * 0.12));
  }
  return b.build();
}

export function makeModels(art) {
  const map = art.tex, leaf = sway => plantMaterial({ map: map.foliage }, { sway, leaf: true }), kept = new Map();
  const leaves = { tree: leaf(0.0014), bush: leaf(0.03), low: leaf(0.05), grass: leaf(0.1), flat: leaf(0), litter: leaf(0) };
  const solid = {
    bark_spruce: { map: map.bark_spruce }, bark_birch: { map: map.bark_birch }, wood_dead: { map: map.wood_dead }, wood_cut: { map: map.wood_cut }, rock: { map: map.rock },
    earth: { map: map.dirt, color: new THREE.Color().setRGB(1.25, 1.1, 0.95) },                      // clinging to the roots of blown-down trees
    litter: { map: map.wood_dead, color: 0x8c8074 },                // sticks on the ground, darker than standing dead wood
  };
  // One material per kind of surface. Trees sway as a whole, so bark moves with the leaves.
  const surface = (name, tone, sway, faded) => {
    const key = name + sway + faded;
    if (!kept.has(key)) kept.set(key, plantMaterial(solid[name] || { color: new THREE.Color().setRGB(tone[0], tone[1], tone[2]) }, { sway, faded }));
    return kept.get(key);
  };
  const M = {};
  const add = (name, pieces, kind, shadow = true) => {
    const tree = kind === 'tree';
    M[name] = combine(art, pieces).map(p => p.mat === 'foliage'
      ? { geo: p.geo, mat: leaves[kind], shadow }
      : { geo: p.geo, mat: surface(kind === 'litter' ? 'litter' : p.mat, p.tone, tree ? 0.0014 : 0, tree ? 0.45 : 0.14), shadow, trunk: true });
  };
  const trees = { spruce: [['spruce_a'], ['spruce_b'], ['spruce_c']], sapling: [['spruce_e'], ['spruce_d', { size: 0.8 }], ['spruce_e', { size: 1.25 }]], birch: [['birch_a'], ['birch_b'], ['birch_c']] };
  for (const kind in trees) trees[kind].forEach(([file, how], i) => { add(kind + i, [[file, how]], 'tree', false); add(kind + i + 'F', [[file + '_far', how]], 'tree'); });
  [['dead_a', 1], ['dead_b', 1.3], ['dead_a', 0.88]].forEach(([f, size], i) => add('snag' + i, [[f, { size }]], 'tree'));
  [['log_mossy_b', 1], ['log_dry', 1.4], ['log_mossy_a', 0.72]].forEach(([f, size], i) => add('log' + i, [[f, { size }]], 'flat'));
  [['rock_c', 2.1], ['rock_b', 1.4], ['rock_c', 1.7]].forEach(([f, size], i) => add('rock' + i, [[f, { size }]], 'flat'));
  // Wild land's own pieces.
  add('youngbirch0', [['birch_d']], 'tree', false); add('youngbirch0F', [['birch_d_far']], 'tree');
  [['log_mossy_c', 3], ['fallen_a', 4], ['fallen_b', 5]].forEach(([f, i]) => add('log' + i, [[f]], 'flat'));
  add('rock3', [['rock_a']], 'flat'); add('litter3', [['driftwood', { size: 1.1 }], ['driftwood', { size: 0.7, z: 0.35, turn: 0.5 }]], 'flat');
  const under = {
    bush: ['blueberry_a', 'blueberry_b', 'overhang_a', 'overhang_b'], low: ['fern_a', 'fern_b', 'fireweed_a', 'fireweed_b', 'berries_a', 'berries_b'], grass: ['grass_a', 'grass_b', 'sedge_a', 'sedge_b'],
    flat: ['moss_patch', 'leaf_litter', 'mushroom_brown', 'mushroom_red', 'roots_a', 'roots_b', 'bank_roots_a', 'bank_roots_b', 'cobbles_a', 'cobbles_b', 'rock_a', 'rock_b', 'rock_c', 'rock_d', 'rock_e'], litter: ['twigs_a', 'twigs_b'],
  };
  for (const kind in under) for (const n of under[kind]) add('w_' + n, [[n]], kind, /^(overhang|rock_[abc])/.test(n));
  const berryGeo = berries();
  for (let i = 0; i < 3; i++) {
    const r = rng(300 + i), spot = (d, size) => { const a = r() * 6.28; return { x: Math.cos(a) * d, z: Math.sin(a) * d, turn: r() * 6.28, size: size * (0.85 + r() * 0.3) }; };
    add('stones' + i, [['rock_d', spot(0.1, 0.9)], ['rock_e', spot(0.35, 1.1)], ['rock_e', spot(0.4, 0.9)], ['rock_d', spot(0.45, 0.6)]], 'flat');
    add('blueberry' + i, [['blueberry_a', spot(0.1, 1)], ['blueberry_b', spot(0.42, 1)], ['blueberry_a', spot(0.45, 0.8)]], 'bush');
    M['blueberry' + i].push({ geo: berryGeo, mat: surface('berry', [0.045, 0.075, 0.24], 0, 0.14), berries: true });
    add('dwarf' + i, [['blueberry_a', spot(0.12, 1.6)], ['blueberry_b', spot(0.4, 1.5)]], 'bush');
    add('willow' + i, [[i === 1 ? 'alder_b' : 'alder_a', { size: [1, 1.4, 0.8][i] }]], 'bush');
    add('litter' + i, [['sticks', spot(0.1, 1.3)], ['sticks', spot(0.3, 1.1)]], 'litter');
  }
  // Ground cover: only scenery, never something to use.
  const cover = { cGrass: ['grass_b', 'grass'], cSedge: ['grass_a', 'grass'], cFern: ['fern_a', 'low'], cLow: ['berries_b', 'low'], cRed: ['berries_a', 'low'], cBush: ['blueberry_b', 'bush'], cMoss: ['moss_patch', 'flat'], cLeaf: ['leaf_litter', 'flat'], cWeed: ['fireweed_a', 'grass'], cTwig: ['sticks', 'litter'], cShroom: ['mushroom_brown', 'flat'] };
  for (const k in cover) add(k, [[cover[k][0]]], cover[k][1], k === 'cBush' || k === 'cWeed');
  M.cPebble = [{ geo: pebbles(163), mat: surface('rock', null, 0, 0.14), trunk: true }];
  return M;
}
