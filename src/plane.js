// The bush plane that brings him in: one high-wing, single-engine plane that stands on floats, skis or fat tyres, whichever the season calls for.
// In metres: x to its left, y up from the water or the ground, z towards the nose. Nothing here loads a file.
import * as THREE from 'three';
import { brushed } from './paint.js';
import { outlineThing } from './figure.js';
import { lerp, smooth } from './rng.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const FEET = ['floats', 'skis', 'tyres'];
// body: the main paint. trim: the cowl, the stripe, the wing tips and the tail.
export const LIVERIES = {
  red: { body: [0.235, 0.215, 0.170], trim: [0.098, 0.026, 0.015] },
  yellow: { body: [0.250, 0.140, 0.022], trim: [0.030, 0.028, 0.024] },
  green: { body: [0.235, 0.215, 0.170], trim: [0.018, 0.046, 0.030] },
};
const METAL = [0.125, 0.132, 0.128], DARK = [0.022, 0.022, 0.021], GLASS = [0.030, 0.052, 0.058], RUBBER = [0.026, 0.025, 0.023], WOOD = [0.17, 0.11, 0.06];

// Gathers coloured shapes into one mesh. Every face keeps its own colour, so painted edges stay sharp.
class Shape {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(list, ink) { for (const [p, n] of list) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(...ink); } }
  // rings: lists of points, all as long as each other, running round the shape. ink(ring, place) gives the colour of a face.
  skin(rings, ink, { caps = true } = {}) {
    const R = rings.length, N = rings[0].length, at = (i, j) => rings[i][(j + N) % N], normal = rings.map((r, i) => r.map((_, j) => {
      const a = at(Math.min(R - 1, i + 1), j).clone().sub(at(Math.max(0, i - 1), j)), b = at(i, j + 1).clone().sub(at(i, j - 1)); return b.cross(a).normalize(); }));
    const mid = rings.map(r => r.reduce((s, q) => s.add(q), V(0, 0, 0)).divideScalar(N)), out = normal[R >> 1][0].dot(at(R >> 1, 0).clone().sub(mid[R >> 1])) < 0 ? -1 : 1;
    if (out < 0) normal.forEach(r => r.forEach(n => n.negate()));
    const face = (a, b, c, ink) => this.tri(out < 0 ? [a, c, b] : [a, b, c], ink), q = (i, j) => [at(i, j), normal[i][(j + N) % N]];
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < N; j++) { const c = typeof ink === 'function' ? ink(i, j) : ink; face(q(i, j), q(i, j + 1), q(i + 1, j + 1), c); face(q(i, j), q(i + 1, j + 1), q(i + 1, j), c); }
    if (caps) for (const [i, s] of [[0, 1], [R - 1, -1]]) { const d = mid[i].clone().sub(mid[i ? R - 2 : 1]).normalize(), c = typeof ink === 'function' ? ink(i ? R - 2 : 0, 0) : ink; for (let j = 0; j < N; j++) { const t = [[mid[i], d], [at(i, j), d], [at(i, j + 1), d]]; if (s * out > 0) t.reverse(); this.tri(t, c); } }
    return this;
  }
  panel(pts, ink) { const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize(); for (let k = 1; k < pts.length - 1; k++) this.tri([[pts[0], n], [pts[k], n], [pts[k + 1], n]], ink); return this; }
  rod(a, b, r, ink, flat = 1) { const d = b.clone().sub(a).normalize(), s = Math.abs(d.x) > 0.9 ? V(0, 1, 0).cross(d).normalize() : V(1, 0, 0).cross(d).normalize(), u = d.clone().cross(s); return this.skin([a, b].map(p => Array.from({ length: 8 }, (_, j) => { const t = j / 8 * TAU; return p.clone().addScaledVector(s, Math.sin(t) * r * flat).addScaledVector(u, Math.cos(t) * r); })), ink); }
  // Turned round the long axis: list of [z, radius].
  turned(list, y, ink, sides = 20) { return this.skin(list.map(([z, r]) => Array.from({ length: sides }, (_, j) => { const t = j / sides * TAU; return V(Math.sin(t) * r, y + Math.cos(t) * r, z); })), ink); }
  mesh(mat) {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}
// A rounded box seen from the front: half width, half height, and how square it is.
const SIDES = 28, box = (z, y, w, h, k) => Array.from({ length: SIDES }, (_, j) => { const t = (j + 0.5) / SIDES * TAU, s = Math.sin(t), c = Math.cos(t); return V(Math.sign(s) * Math.abs(s) ** (2 / k) * w, y + Math.sign(c) * Math.abs(c) ** (2 / k) * h, z); });
// The body from the firewall to the tail: place, middle, half width, half height, squareness.
const HULL = [[2.40, 1.95, 0.60, 0.60, 2.2], [1.95, 1.94, 0.66, 0.64, 2.8], [1.55, 1.93, 0.69, 0.66, 3.6], [1.12, 2.08, 0.70, 0.81, 4.6], [0.4, 2.08, 0.71, 0.81, 4.8], [-0.5, 2.08, 0.71, 0.81, 4.8], [-1.35, 2.09, 0.69, 0.78, 4.4], [-2.1, 2.11, 0.60, 0.67, 3.6], [-3.1, 2.16, 0.45, 0.53, 3], [-4.2, 2.23, 0.30, 0.38, 2.7], [-5.3, 2.30, 0.17, 0.25, 2.4], [-6.15, 2.35, 0.06, 0.14, 2]];
const wingAt = (x, f) => { const a = Math.abs(x), round = 1 - Math.sqrt(Math.max(0, 1 - Math.max(0, (a - 6.4) / 0.93) ** 2)), chord = 1.62 * (1 - 0.72 * round), lead = 1.12 - 0.46 * round; return { z: lead - f * chord, y: 2.93 + a * 0.026 }; };
const FOIL = [[0, 0], [0.04, 0.075], [0.14, 0.13], [0.32, 0.15], [0.6, 0.105], [1, 0.012], [1, -0.008], [0.6, -0.035], [0.25, -0.05], [0.05, -0.04]];

/** feet: floats, skis or tyres. livery: a name in LIVERIES. The plane faces +z of its group; group.position.y is the water or the ground. */
export function makePlane({ feet = 'floats', livery = 'red' } = {}) {
  const { body, trim } = LIVERIES[livery], mat = brushed(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.16, { patch: 0.25, most: 0 }), group = new THREE.Group(), craft = new THREE.Group(); group.add(craft);
  const s = new Shape(), shade = (c, k) => c.map(q => q * k);

  // ---- body, with a stripe that sweeps down to the tail ----
  s.skin(HULL.map(q => box(...q)), (i, j) => { const u = Math.min(j, SIDES - 1 - j); return i < 1 ? trim : u >= 6 && u < 8 ? trim : body; });
  // Glass lies a finger's width proud of the skin.
  for (const k of [-1, 1]) {
    const X = q => k * q, order = l => (k > 0 ? l : l.reverse());
    for (const [a, b, lo, hi, slope = 0] of [[1.02, 0.42, 2.10, 2.62, 0.17], [0.32, -0.38, 2.10, 2.62], [-0.48, -1.06, 2.14, 2.60]]) s.panel(order([V(X(0.722), lo, a + slope), V(X(0.722), lo, b), V(X(0.716), hi, b), V(X(0.716), hi, a)]), GLASS);
    s.panel(order([V(X(0.03), 2.60, 1.58), V(X(0.57), 2.54, 1.56), V(X(0.56), 2.84, 1.20), V(X(0.03), 2.88, 1.17)]), GLASS);
    // Door edges, and a step below.
    for (const z of [0.37, -0.43]) s.rod(V(X(0.716), 1.42, z), V(X(0.716), 2.70, z), 0.012, shade(body, 0.45));
    s.rod(V(X(0.716), 1.42, 0.37), V(X(0.716), 1.42, -0.43), 0.012, shade(body, 0.45));
  }
  // ---- engine ----
  s.turned([[2.36, 0.66], [2.62, 0.70], [2.95, 0.69], [3.12, 0.62], [3.16, 0.55]], 1.95, i => (i < 1 ? shade(trim, 0.6) : trim));
  s.turned([[3.05, 0.53], [3.175, 0.52]], 1.95, DARK);
  for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; s.rod(V(Math.sin(t) * 0.16, 1.95 + Math.cos(t) * 0.16, 3.19), V(Math.sin(t) * 0.46, 1.95 + Math.cos(t) * 0.46, 3.19), 0.055, shade(METAL, 0.42)); }
  s.turned([[3.1, 0.17], [3.3, 0.15], [3.42, 0.09]], 1.95, shade(METAL, 0.8), 12);
  s.rod(V(0.42, 1.36, 2.5), V(0.46, 1.22, 2.05), 0.06, shade(RUBBER, 1.4));
  // ---- wing: one piece, tip to tip ----
  const half = [1.2, 3.6, 5.7, 6.3, 6.6, 6.85, 7.05, 7.18, 7.27, 7.32], across = [...half.map(x => -x).reverse(), 0, ...half];
  s.skin(across.map(x => { const thin = 1 - 0.7 * smooth(6.5, 7.32, Math.abs(x)); return FOIL.map(([f, h]) => { const q = wingAt(x, f); return V(x, q.y + h * 1.25 * thin, q.z); }); }), i => (Math.abs(across[i] + across[i + 1]) > 11.4 ? trim : body));
  const line = (a, b, f) => { const h = f > 0.9 ? 0.03 : 0.15 * (1 - (f - 0.32) * 1.0), A = wingAt(a, f), B = wingAt(b, f); s.rod(V(a, A.y + h, A.z), V(b, B.y + h, B.z), 0.012, shade(body, 0.5)); };
  for (const k of [-1, 1]) { line(k * 0.85, k * 5.6, 0.72); const c = wingAt(k * 3.5, 0.72), e = wingAt(k * 3.5, 1); s.rod(V(k * 3.5, c.y + 0.1, c.z), V(k * 3.5, e.y + 0.015, e.z), 0.012, shade(body, 0.5)); s.rod(V(k * 0.68, 1.42, 0.42), V(k * 3.55, 2.99, 0.55), 0.045, shade(body, 0.8), 2); }
  // ---- tail ----
  const plate = (outline, thick, place, ink) => s.skin([-1, -0.6, 0.6, 1].map(k => { const c = outline.reduce((m, q) => [m[0] + q[0] / outline.length, m[1] + q[1] / outline.length], [0, 0]), in_ = Math.abs(k) === 1 ? 0.95 : 1; return outline.map(q => place(lerp(c[0], q[0], in_), lerp(c[1], q[1], in_), k * thick)); }), ink);
  plate([[-3.7, 2.50], [-4.7, 2.86], [-5.15, 3.50], [-5.35, 3.86], [-5.6, 3.98], [-6.05, 3.98], [-6.32, 3.78], [-6.42, 3.1], [-6.38, 2.42], [-6.1, 2.2], [-5.0, 2.32]], 0.045, (z, y, x) => V(x, y, z), trim);
  plate([[0, -4.82], [1.6, -4.98], [2.2, -5.14], [2.42, -5.45], [2.36, -5.9], [2.1, -6.05], [0.5, -6.05], [0.18, -5.9], [-0.18, -5.9], [-0.5, -6.05], [-2.1, -6.05], [-2.36, -5.9], [-2.42, -5.45], [-2.2, -5.14], [-1.6, -4.98]], 0.045, (x, z, y) => V(x, 2.44 + y, z), body);
  for (const k of [-1, 1]) { s.rod(V(k * 0.14, 2.16, -5.4), V(k * 1.3, 2.41, -5.45), 0.022, METAL); s.rod(V(k * 0.35, 2.495, -5.55), V(k * 2.3, 2.495, -5.55), 0.011, shade(body, 0.5)); }
  s.rod(V(0.052, 2.5, -5.75), V(0.052, 3.95, -5.75), 0.01, shade(trim, 0.5)); s.rod(V(-0.052, 2.5, -5.75), V(-0.052, 3.95, -5.75), 0.01, shade(trim, 0.5));
  craft.add(s.mesh(mat));

  // ---- what it stands on ----
  const f = new Shape(), leg = (a, b, r = 0.045) => f.rod(a, b, r, METAL, 1.5);
  if (feet === 'floats') for (const k of [-1, 1]) {
    // A flat deck, a V below, a bow that rises, and the step two thirds back where the hull gets shallower.
    const X = k * 1.45, HULLS = [[3.72, 0.40, 0.05, 0.05], [3.5, 0.40, 0.20, 0.17], [2.9, 0.41, 0.34, 0.40], [1.8, 0.42, 0.40, 0.62], [0.2, 0.42, 0.40, 0.72], [-0.35, 0.42, 0.40, 0.72], [-0.36, 0.42, 0.39, 0.58], [-2.0, 0.41, 0.33, 0.44], [-3.4, 0.40, 0.20, 0.22], [-3.9, 0.40, 0.10, 0.10]];
    f.skin(HULLS.map(([z, top, w, d]) => [[0, 0.03], [0.72, 0.02], [1, -0.06], [1, -0.45 * d], [0.5, -0.78 * d], [0, -d], [-0.5, -0.78 * d], [-1, -0.45 * d], [-1, -0.06], [-0.72, 0.02]].map(([x, y]) => V(X + x * w, top + y, z))), (i, j) => (j < 1 || j > 8 ? shade(METAL, 1.25) : j === 2 || j === 7 ? shade(METAL, 0.95) : METAL));
    f.rod(V(X - 0.2, 0.455, 1.7), V(X - 0.2, 0.455, -1.6), 0.035, shade(RUBBER, 1.6)); f.rod(V(X, 0.40, -3.85), V(X, -0.05, -4.08), 0.05, shade(METAL, 0.7), 2.4);
    leg(V(k * 0.52, 1.32, 1.65), V(X, 0.42, 1.95)); leg(V(k * 0.52, 1.32, 1.6), V(X, 0.42, 0.15), 0.03); leg(V(k * 0.52, 1.36, -0.9), V(X, 0.42, -0.95)); leg(V(k * 0.5, 1.32, 1.6), V(-k * 0.3, 0.52, 1.92), 0.02);
    if (k > 0) { f.rod(V(-1.45, 0.36, 1.95), V(1.45, 0.36, 1.95), 0.045, METAL); f.rod(V(-1.45, 0.36, -0.95), V(1.45, 0.36, -0.95), 0.045, METAL); }
  } else {
    // It sits back on its tail. The main legs meet the ground under the wing.
    const X = 1.35, z = 1.18, up = feet === 'skis' ? 0.20 : 0.46;
    for (const k of [-1, 1]) {
      leg(V(k * 0.55, 1.33, 1.35), V(k * X, up, z), 0.05); leg(V(k * 0.55, 1.33, 0.4), V(k * X, up, z), 0.035);
      if (feet === 'skis') { f.skin([[1.75, 0.36], [1.55, 0.21], [1.2, 0.07], [0.5, 0.02], [-1.2, 0.02], [-1.35, 0.05]].map(([d, y], i) => { const w = i < 1 ? 0.12 : 0.24; return [V(k * X - w, y + 0.05, z + d), V(k * X + w, y + 0.05, z + d), V(k * X + w, y, z + d), V(k * X - w, y, z + d)]; }), shade(trim, 0.9)); leg(V(k * X, up, z), V(k * X, 0.05, z + 0.35), 0.03); leg(V(k * X, up, z), V(k * X, 0.05, z - 0.35), 0.03); f.rod(V(k * X, 0.27, z + 1.62), V(k * 0.62, 1.4, 1.9), 0.010, DARK); }
      else { const r = 0.46, ring = (x, q) => Array.from({ length: 18 }, (_, j) => V(k * X + x, r + Math.cos(j / 18 * TAU) * q, z + Math.sin(j / 18 * TAU) * q)); f.skin([[-0.17, 0.2], [-0.17, 0.36], [-0.11, 0.45], [0.11, 0.45], [0.17, 0.36], [0.17, 0.2]].map(q => ring(...q)), i => (i === 0 || i === 4 ? shade(RUBBER, 1.25) : RUBBER)); f.skin([ring(-0.175, 0.19), ring(0.175, 0.19)], METAL); }
    }
  }
  const under = f.mesh(mat);
  if (feet === 'floats') craft.add(under);
  else {
    const lean = 0.155, z = 1.18, mainY = 0, tail = new Shape(), c = Math.cos(lean), n = Math.sin(lean); group.add(craft); craft.add(under);
    // The body turns about where the main legs touch, and its tail comes down to the small wheel or ski.
    craft.rotation.x = -lean; craft.position.set(0, mainY + z * -n + (1 - c) * 0, z * (1 - c)); under.rotation.x = 0;
    const back = V(0, 2.13, -5.2), low = V(0, 1.13, -5.55); tail.rod(back, low, 0.04, METAL);
    if (feet === 'skis') tail.skin([[0.5, 0.18], [0.3, 0.03], [-0.35, 0], [-0.42, 0.02]].map(([d, y]) => [V(-0.12, low.y + y, low.z + d), V(0.12, low.y + y, low.z + d), V(0.12, low.y + y - 0.04, low.z + d), V(-0.12, low.y + y - 0.04, low.z + d)]), shade(trim, 0.9)); else tail.skin([-0.06, 0.06].map(x => Array.from({ length: 12 }, (_, j) => V(x, low.y - 0.02 + Math.cos(j / 12 * TAU) * 0.15, low.z + Math.sin(j / 12 * TAU) * 0.15))), RUBBER);
    craft.add(tail.mesh(mat));
  }

  // ---- propeller: two blades at rest, a faint disc when it turns ----
  const blades = new Shape(), prop = new THREE.Group(); prop.position.set(0, 1.95, 3.34);
  for (const k of [-1, 1]) blades.skin([[0.08, 0.05, 0.04], [0.4, 0.10, 0.03], [0.9, 0.115, 0.02], [1.2, 0.09, 0.012], [1.29, 0.03, 0.008]].map(([d, w, t]) => [V(-w, k * d, t), V(w, k * d, -t * 0.4), V(w, k * d, -t), V(-w, k * d, t * 0.2)]), i => (i > 2 ? trim : shade(METAL, 0.75)));
  const still = blades.mesh(mat), blur = new THREE.Mesh(new THREE.RingGeometry(0.16, 1.29, 48, 1), new THREE.MeshBasicMaterial({ color: 0xb9bfba, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); blur.visible = false; prop.add(still, blur); prop.rotation.z = 0.5; craft.add(prop);

  outlineThing(group);
  return { group, craft, feet, prop, /** turning: whether the engine runs. */ run(turning) { still.visible = !turning; blur.visible = turning; }, dispose() { group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); mat.dispose(); blur.material.dispose(); } };
}
