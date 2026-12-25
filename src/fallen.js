// A felled tree while it still has its crown: the same tree that stood there, laid down. It loses its branches from the butt up as they are cut.
import * as THREE from 'three';
import { painted, snowOn } from './paint.js';
import { LEAVES, shared } from './models.js';
import { lie } from './shelter.js';

const FULL = { birch: 4, snag: 4, char: 3 };                              // lengths in a whole trunk; spruce has 5
const THICK = { birch: [0.13, 0.11, 0.1], spruce: [0.15, 0.13, 0.11], snag: [0.15, 0.13, 0.14], char: [0.15, 0.16, 0.14] };
export const lengthOf = t => Math.max(0.5, t.rounds / (FULL[t.kind] || 5) * 6.4 * t.scale);
export const thickOf = t => (THICK[t.kind] || THICK.spruce)[t.variant || 0] * t.scale;
const crown = t => t.kind === 'spruce' ? t.boughs / 5 : t.limbs / { birch: 3, char: 1 }[t.kind] || t.limbs / 2;

// How it lies: turned this far over, its butt just clear of the stump.
export function lies(world, t) {
  const on = lie(world, t, 6.4 * t.scale);
  return { over: Math.PI / 2 - on.tilt, out: 0.5, up: on.lift + on.tilt * 0.5 + thickOf(t) };
}
export const axisOf = t => new THREE.Vector3(Math.cos(t.rot), 0, -Math.sin(t.rot));

// Which separate piece of the model each corner belongs to: the trunk, a branch or a leaf card, each with its middle height.
const known = new WeakMap();
function pieces(geo) {
  let out = known.get(geo); if (out) return out;
  const P = geo.attributes.position, x = geo.index.array, up = Array.from({ length: P.count }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < x.length; i += 3) { up[root(x[i])] = root(x[i + 1]); up[root(x[i])] = root(x[i + 2]); }
  const all = new Map(), of = up.map((_, i) => { const k = root(i); if (!all.has(k)) all.set(k, { n: 0, sum: 0, low: 1e9, high: -1e9 }); const q = all.get(k), y = P.getY(i); q.n++; q.sum += y; q.low = Math.min(q.low, y); q.high = Math.max(q.high, y); return q; });
  for (const q of all.values()) { q.y = q.sum / q.n; q.trunk = q.low < 0.3 && q.high - q.low > 1; q.base = q.high < 0.4; }
  known.set(geo, out = { of, all: [...all.values()] }); return out;
}

const mats = new Map();
function skin(mat, fall) {
  if (!mats.has(mat)) {
    const leaf = mat.alphaTest > 0, m = new THREE.MeshLambertMaterial({ map: mat.map, color: mat.color, side: mat.side, vertexColors: true, alphaTest: mat.alphaTest });
    if (mat.userData.paint) painted(m, mat.userData.paint);
    else {
      m.onBeforeCompile = s => {
        snowOn(s, leaf ? { patch: 0.9, first: 0.96, hold: 0.8, most: 0.94 } : undefined); if (!leaf) return;
        s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
        if (!fall) return; s.uniforms.uLeaves = shared.uLeaves;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCard; varying float vCard;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCard = aCard;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCard; uniform float uLeaves;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + LEAVES(mat.userData.plant.fall)); };
      m.customProgramCacheKey = () => `fallen ${leaf} ${fall}`;
    }
    mats.set(mat, m);
  }
  return mats.get(mat);
}

/** The meshes of a felled tree, standing on its butt, or null when there is no crown left to show. falling: it can still be bent from its standing shape (0) to the one it lies in (1). */
export function layTree(parts, t, falling) {
  const share = crown(t), whole = t.rounds >= (FULL[t.kind] || 5); if (!parts || !(share > 0) || !(t.rounds > 0)) return null;
  parts = parts.filter(p => !p.berries); const k = t.scale, L = whole ? 1e9 : lengthOf(t) / k + 0.2;
  // Everything below this height is cut away.
  const cards = parts.filter(p => !p.trunk), order = (cards.length ? cards : parts).flatMap(p => pieces(p.geo).all).filter(q => !q.trunk && !q.base).map(q => q.y).sort((a, b) => a - b), low = order[0], from = share >= 1 ? -1 : low + (Math.min(order[order.length - 1], 9.5 / k) - low) * (1 - share);
  const keeps = (q, p) => q.trunk || q.base ? whole : (p.trunk ? q.high : q.y) >= from && q.y < L, group = new THREE.Group(), c = Math.cos(t.turn || 0), s = Math.sin(t.turn || 0), dx = Math.sin(t.rot), dz = Math.cos(t.rot), R = thickOf(t) * 1.6; let any = whole;
  for (const p of parts) {
    const { of } = pieces(p.geo), x = p.geo.index.array, bough = p.geo.attributes.aBough, idx = [], g = new THREE.BufferGeometry(); for (let i = 0; i < x.length; i += 3) if (keeps(of[x[i]], p) && !(bough && bough.getX(x[i]) <= (t.bare || 0))) idx.push(x[i], x[i + 1], x[i + 2]);
    if (!idx.length) continue; if (!of[idx[0]].trunk) any = true;
    const P = p.geo.attributes.position, N = p.geo.attributes.normal, C = p.geo.attributes.color, n = P.count, stood = new Float32Array(n * 3), laid = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), tone = !p.trunk && t.tone || [1, 1, 1];
    // A crooked trunk keeps its round shape: where it would bow into the ground it is lifted as a whole.
    const over = i => -((P.getX(i) * c + P.getZ(i) * s) * dx + (P.getZ(i) * c - P.getX(i) * s) * dz) * k, stem = p.trunk ? of.flatMap((q, i) => q.trunk ? [[P.getY(i), over(i)]] : []) : [];
    const bow = y => { let sum = 0, m = 0; for (const [Y, h] of stem) if (Math.abs(Y - y) < 0.25) { sum += h; m++; } return sum / m; };
    for (let i = 0; i < n; i++) {
      const X = (P.getX(i) * c + P.getZ(i) * s) * k, Y = P.getY(i) * k, Z = (P.getZ(i) * c - P.getX(i) * s) * k;
      // Lying down, its own weight presses the crown flat underneath, and the branches on top sag a little.
      const h = over(i), mid = of[i].trunk ? bow(P.getY(i)) : 0, to = of[i].trunk ? h + (mid > 0 ? -0.4 : -0.95) * mid : h > R ? R + (h - R) * 0.6 : h < -R ? -R + (h + R) * 0.12 : h;
      stood.set([X, Y, Z], i * 3); laid.set([X + (h - to) * dx, Y, Z + (h - to) * dz], i * 3);
      nor.set([N.getX(i) * c + N.getZ(i) * s, N.getY(i), N.getZ(i) * c - N.getX(i) * s], i * 3); col.set([C.getX(i) * tone[0], C.getY(i) * tone[1], C.getZ(i) * tone[2]], i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(falling ? stood : laid, 3)); if (falling) g.morphAttributes.position = [new THREE.BufferAttribute(laid, 3)];
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', p.geo.attributes.uv); g.setAttribute('aSnow', new THREE.BufferAttribute(new Uint8Array(n).fill(1), 1)); if (p.geo.attributes.aCard) g.setAttribute('aCard', p.geo.attributes.aCard);
    g.setIndex(idx); g.userData.own = true;
    const m = new THREE.Mesh(g, skin(p.mat, !!p.geo.attributes.aCard)); m.castShadow = m.receiveShadow = true; m.userData.noLine = true; if (p.geo.attributes.aCard && p.mat.userData.depth) m.customDepthMaterial = p.mat.userData.depth;
    group.add(m);
  }
  group.userData.whole = whole; return any && group.children.length ? group : null;
}
