// The bush plane that brings him in: a small two-seater with a high wing, the kind that sets one person down on a lake. It stands on floats, skis or fat tyres, whichever the season calls for.
// In metres: x to its left, y up from the water or the ground, z towards the nose. Nothing here loads a file.
import * as THREE from 'three';
import { brushed } from './paint.js';
import { outlineThing } from './figure.js';
import { lerp, smooth } from './rng.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const FEET = ['floats', 'skis', 'tyres'];
// body: the main paint. trim: the cowl, the stripe, the wing tips and the tail.
export const LIVERIES = {
  red: { body: [0.198, 0.204, 0.210], trim: [0.105, 0.022, 0.014] },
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
const HULL = [[1.98, 1.44, 0.25, 0.20, 2.4], [1.90, 1.44, 0.32, 0.27, 2.6], [1.55, 1.45, 0.37, 0.33, 2.9], [1.05, 1.46, 0.385, 0.38, 3.2], [0.86, 1.47, 0.385, 0.42, 3.4], [0.48, 1.55, 0.385, 0.57, 4.2], [-0.70, 1.55, 0.385, 0.57, 4.2], [-1.25, 1.55, 0.35, 0.49, 3.6], [-2.1, 1.56, 0.26, 0.35, 3], [-3.1, 1.60, 0.16, 0.24, 2.6], [-3.95, 1.64, 0.09, 0.17, 2.4], [-4.5, 1.67, 0.03, 0.10, 2]];
const SPAN = 5.37, wingAt = (x, f) => { const a = Math.abs(x), round = 1 - Math.sqrt(Math.max(0, 1 - Math.max(0, (a - SPAN + 0.72) / 0.73) ** 2)), chord = 1.6 * (1 - 0.72 * round), lead = 0.88 - 0.44 * round; return { z: lead - f * chord, y: 2.13 + a * 0.018 }; };
const FOIL = [[0, 0], [0.04, 0.075], [0.14, 0.13], [0.32, 0.15], [0.6, 0.105], [1, 0.012], [1, -0.008], [0.6, -0.035], [0.25, -0.05], [0.05, -0.04]];

/** feet: floats, skis or tyres. livery: a name in LIVERIES. The plane faces +z of its group; group.position.y is the water or the ground. */
export function makePlane({ feet = 'floats', livery = 'red' } = {}) {
  const { body, trim } = LIVERIES[livery], mat = brushed(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.16, { patch: 0.25, most: 0 }), group = new THREE.Group(), craft = new THREE.Group(); group.add(craft);
  const s = new Shape(), shade = (c, k) => c.map(q => q * k);

  // ---- body, with a stripe that sweeps down to the tail ----
  s.skin(HULL.map(q => box(...q)), (i, j) => { const u = Math.min(j, SIDES - 1 - j); return i < 3 ? trim : u >= 6 && u < 8 ? trim : body; });
  // Glass lies a finger's width proud of the skin.
  for (const k of [-1, 1]) {
    const X = q => k * q, order = l => (k > 0 ? l : l.reverse());
    for (const [a, b, slope = 0] of [[0.62, 0.02, 0.14], [-0.06, -0.62], [-0.70, -1.02]]) s.panel(order([V(X(0.396), 1.58, a + slope), V(X(0.396), 1.58, b), V(X(b < -1 ? 0.375 : 0.392), 1.96, b), V(X(0.392), 1.96, a)]), GLASS);
    s.panel(order([V(X(0.015), 1.905, 0.885), V(X(0.30), 1.87, 0.875), V(X(0.31), 2.09, 0.53), V(X(0.015), 2.125, 0.51)]), GLASS);
    if (k < 0) { for (const z of [0.40, -0.40]) s.rod(V(X(0.392), 1.10, z), V(X(0.392), 1.56, z), 0.009, shade(body, 0.45)); s.rod(V(X(0.392), 1.10, 0.40), V(X(0.392), 1.10, -0.40), 0.009, shade(body, 0.45)); }      // one door, on its right
  }
  // ---- engine ----
  for (const k of [-1, 1]) for (const z of [1.72, 1.42]) { s.rod(V(k * 0.30, 1.50, z), V(k * 0.53, 1.50, z), 0.095, shade(METAL, 0.42)); s.rod(V(k * 0.44, 1.41, z), V(k * 0.40, 1.16, z - 0.12), 0.028, shade(RUBBER, 1.4)); }      // the cylinders stand out on both sides
  s.turned([[1.96, 0.13], [2.08, 0.12], [2.20, 0.06]], 1.44, shade(METAL, 0.8), 12);
  for (const k of [-1, 1]) s.panel([V(k * 0.10, 1.40, 1.992), V(k * 0.20, 1.40, 1.992), V(k * 0.20, 1.50, 1.992), V(k * 0.10, 1.50, 1.992)][k > 0 ? 'slice' : 'reverse'](), DARK);
  // ---- wing: one piece, tip to tip ----
  const half = [1.2, 2.8, 4.1, 4.65, 4.85, 5.0, 5.14, 5.25, 5.32, SPAN], across = [...half.map(x => -x).reverse(), 0, ...half];
  s.skin(across.map(x => { const thin = 1 - 0.7 * smooth(SPAN - 0.8, SPAN, Math.abs(x)); return FOIL.map(([f, h]) => { const q = wingAt(x, f); return V(x, q.y + h * 1.25 * thin, q.z); }); }), i => (Math.abs(across[i] + across[i + 1]) > 8.2 ? trim : body));
  const line = (a, b, f) => { const h = f > 0.9 ? 0.03 : 0.15 * (1 - (f - 0.32) * 1.0), A = wingAt(a, f), B = wingAt(b, f); s.rod(V(a, A.y + h, A.z), V(b, B.y + h, B.z), 0.012, shade(body, 0.5)); };
  for (const k of [-1, 1]) { line(k * 0.55, k * 4.05, 0.76); const c = wingAt(k * 2.6, 0.76), e = wingAt(k * 2.6, 1); s.rod(V(k * 2.6, c.y + 0.1, c.z), V(k * 2.6, e.y + 0.015, e.z), 0.010, shade(body, 0.5)); for (const [a, b] of [[0.42, 0.52], [0.34, -0.22]]) s.rod(V(k * 0.36, 1.02, a), V(k * 2.75, 2.15, b), 0.028, shade(body, 0.8), 2); }
  // ---- tail ----
  const plate = (outline, thick, place, ink) => s.skin([-1, -0.6, 0.6, 1].map(k => { const c = outline.reduce((m, q) => [m[0] + q[0] / outline.length, m[1] + q[1] / outline.length], [0, 0]), in_ = Math.abs(k) === 1 ? 0.95 : 1; return outline.map(q => place(lerp(c[0], q[0], in_), lerp(c[1], q[1], in_), k * thick)); }), ink);
  plate([[-3.05, 1.80], [-3.75, 2.08], [-4.0, 2.45], [-4.2, 2.64], [-4.45, 2.70], [-4.72, 2.62], [-4.88, 2.40], [-4.90, 2.0], [-4.80, 1.68], [-4.5, 1.56], [-3.8, 1.66]], 0.03, (z, y, x) => V(x, y, z), trim);
  plate([[0, -3.55], [0.8, -3.70], [1.25, -3.90], [1.46, -4.18], [1.42, -4.45], [1.2, -4.60], [0.4, -4.62], [0.12, -4.5], [-0.12, -4.5], [-0.4, -4.62], [-1.2, -4.60], [-1.42, -4.45], [-1.46, -4.18], [-1.25, -3.90], [-0.8, -3.70]], 0.03, (x, z, y) => V(x, 1.72 + y, z), body);
  for (const k of [-1, 1]) { s.rod(V(k * 0.06, 1.52, -4.0), V(k * 0.85, 1.70, -4.05), 0.012, METAL); s.rod(V(k * 0.06, 2.35, -4.2), V(k * 0.85, 1.74, -4.05), 0.008, METAL); s.rod(V(k * 0.18, 1.757, -4.18), V(k * 1.40, 1.757, -4.18), 0.008, shade(body, 0.5)); s.rod(V(k * 0.036, 1.8, -4.4), V(k * 0.036, 2.66, -4.4), 0.007, shade(trim, 0.5)); }
  craft.add(s.mesh(mat));

  // ---- what it stands on ----
  const f = new Shape(), leg = (a, b, r = 0.045) => f.rod(a, b, r, METAL, 1.5);
  if (feet === 'floats') for (const k of [-1, 1]) {
    // A flat deck, a V below, a bow that rises, and the step two thirds back where the hull gets shallower.
    const X = k * 0.98, HULLS = [[2.62, 0.33, 0.04, 0.04], [2.45, 0.33, 0.15, 0.13], [2.0, 0.34, 0.25, 0.30], [1.2, 0.34, 0.29, 0.46], [0.1, 0.34, 0.29, 0.52], [-0.28, 0.34, 0.29, 0.52], [-0.29, 0.34, 0.285, 0.42], [-1.5, 0.33, 0.24, 0.32], [-2.5, 0.32, 0.14, 0.16], [-2.85, 0.32, 0.07, 0.07]];
    f.skin(HULLS.map(([z, top, w, d]) => [[0, 0.025], [0.72, 0.015], [1, -0.045], [1, -0.45 * d], [0.5, -0.78 * d], [0, -d], [-0.5, -0.78 * d], [-1, -0.45 * d], [-1, -0.045], [-0.72, 0.015]].map(([x, y]) => V(X + x * w, top + y, z))), (i, j) => (j < 1 || j > 8 ? shade(METAL, 1.25) : j === 2 || j === 7 ? shade(METAL, 0.95) : METAL));
    f.rod(V(X, 0.32, -2.82), V(X, -0.02, -2.98), 0.035, shade(METAL, 0.7), 2.4);
    leg(V(k * 0.33, 1.04, 1.0), V(X, 0.34, 1.25), 0.03); leg(V(k * 0.33, 1.04, 0.96), V(X, 0.34, -0.5), 0.022); leg(V(k * 0.33, 1.02, -0.55), V(X, 0.34, -0.58), 0.03);
    if (k > 0) for (const z of [1.25, -0.58]) f.rod(V(-0.98, 0.30, z), V(0.98, 0.30, z), 0.03, METAL);
  } else {
    // It sits back on its tail. The main legs meet the ground under the wing.
    const X = 0.92, z = 0.80, up = feet === 'skis' ? 0.18 : 0.40;
    for (const k of [-1, 1]) {
      leg(V(k * 0.33, 1.03, 0.95), V(k * X, up, z), 0.03); leg(V(k * 0.33, 1.03, 0.2), V(k * X, up, z), 0.022);
      if (feet === 'skis') { f.skin([[1.12, 0.28], [0.98, 0.15], [0.75, 0.05], [0.3, 0.02], [-0.72, 0.02], [-0.82, 0.04]].map(([d, y], i) => { const w = i < 1 ? 0.09 : 0.17; return [V(k * X - w, y + 0.05, z + d), V(k * X + w, y + 0.05, z + d), V(k * X + w, y, z + d), V(k * X - w, y, z + d)]; }), shade(trim, 0.9)); leg(V(k * X, up, z), V(k * X, 0.05, z + 0.25), 0.02); leg(V(k * X, up, z), V(k * X, 0.05, z - 0.25), 0.02); f.rod(V(k * X, 0.20, z + 1.02), V(k * 0.33, 1.2, 1.35), 0.007, DARK); }
      else { const r = 0.40, ring = (x, q) => Array.from({ length: 18 }, (_, j) => V(k * X + x, r + Math.cos(j / 18 * TAU) * q, z + Math.sin(j / 18 * TAU) * q)); f.skin([[-0.15, 0.14], [-0.15, 0.30], [-0.10, 0.39], [0.10, 0.39], [0.15, 0.30], [0.15, 0.14]].map(q => ring(...q)), i => (i === 0 || i === 4 ? shade(RUBBER, 1.25) : RUBBER)); f.skin([ring(-0.18, 0.13), ring(0.18, 0.13)], METAL); }
    }
  }
  const under = f.mesh(mat);
  if (feet === 'floats') craft.add(under);
  else {
    // The body turns about where the main legs touch, and its tail comes down to the small wheel or ski.
    const lean = 0.19, z = 0.80, tail = new Shape(), far = -4.35, low = V(0, (z - far) * Math.tan(lean) + 0.02, far); craft.add(under); craft.rotation.x = -lean; craft.position.set(0, -z * Math.sin(lean), z * (1 - Math.cos(lean)));
    tail.rod(V(0, 1.55, -4.15), V(0, low.y + 0.08, far), 0.025, METAL);
    if (feet === 'skis') tail.skin([[0.32, 0.12], [0.2, 0.03], [-0.22, 0], [-0.27, 0.02]].map(([d, y]) => [V(-0.08, low.y + y, low.z + d), V(0.08, low.y + y, low.z + d), V(0.08, low.y + y - 0.03, low.z + d), V(-0.08, low.y + y - 0.03, low.z + d)]), shade(trim, 0.9)); else tail.skin([-0.04, 0.04].map(x => Array.from({ length: 12 }, (_, j) => V(x, low.y + 0.08 + Math.cos(j / 12 * TAU) * 0.10, low.z + Math.sin(j / 12 * TAU) * 0.10))), RUBBER);
    craft.add(tail.mesh(mat));
  }

  // ---- propeller: two blades at rest, a faint disc when it turns ----
  const blades = new Shape(), prop = new THREE.Group(); prop.position.set(0, 1.44, 2.12);
  for (const k of [-1, 1]) blades.skin([[0.06, 0.035, 0.03], [0.3, 0.07, 0.022], [0.65, 0.08, 0.015], [0.86, 0.06, 0.01], [0.93, 0.02, 0.006]].map(([d, w, t]) => [V(-w, k * d, t), V(w, k * d, -t * 0.4), V(w, k * d, -t), V(-w, k * d, t * 0.2)]), i => (i > 2 ? trim : shade(METAL, 0.75)));
  const still = blades.mesh(mat), blur = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.93, 48, 1), new THREE.MeshBasicMaterial({ color: 0xb9bfba, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); blur.visible = false; prop.add(still, blur); prop.rotation.z = 0.5; craft.add(prop);

  outlineThing(group);
  return { group, craft, feet, prop, /** turning: whether the engine runs. */ run(turning) { still.visible = !turning; blur.visible = turning; }, dispose() { group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); mat.dispose(); blur.material.dispose(); } };
}
