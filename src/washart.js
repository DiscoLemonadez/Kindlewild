// Clothes hung up to dry: how each piece hangs, and how the wind moves it. Every garment is one closed shape, so it takes the same drawn line as everything else in camp.
import * as THREE from 'three';
import { isCloth, wideOf } from './drying.js';

const hex = c => new THREE.Color(c).toArray(), { cos, sin, PI, abs, sign } = Math, mix = (a, b, k) => a + (b - a) * k;
const pale = (c, k) => c.map(v => v * k);
// The same cloth he wears, see LAYERS in person.js.
const COAT = pale(hex(0x474c4b), 0.9), COAT2 = pale(COAT, 0.65);
const RED = pale([0.112, 0.052, 0.034], 0.95), DARKRED = pale(RED, 0.6), WOOL = pale([0.13, 0.12, 0.078], 0.85), WOOL2 = pale(WOOL, 0.7), BLUE = pale([0.064, 0.074, 0.084], 1.0), BLUE2 = pale(BLUE, 0.6), PANTS = pale(hex(0x564d3a), 0.9), INSIDE = [0.012, 0.01, 0.009], LEATHER = hex(0x4a3221), SOLE = hex(0x241a13), PEG = hex(0x8d7753);
const GREEN = hex(0x4b5444), HIDE = hex(0x64503a), HAIR = hex(0x4d3e30), PALE = hex(0x85775f), OIL = hex(0x465038);

// Points, colours and faces of one garment. x runs along the line, y hangs down from it, z is its thickness.
class Cut {
  constructor(r) { this.p = []; this.c = []; this.i = []; this.r = r; }
  // Rings joined one to the next and closed at both ends. Each ring: centre x, y, z, half width, half thickness.
  tube(rows, how, { n = 14, flat = 3 } = {}) {
    // Long stretches get rings of their own, so that a fold runs straight down.
    const rings = [], from = [], tone = typeof how === 'function' ? (j, k) => how(from[j], k) : how;
    rows.forEach((q, j) => { const last = rows[j - 1]; if (last) { const m = Math.ceil(abs(q[1] - last[1]) / 0.07); for (let i = 1; i < m; i++) { rings.push(q.map((v, k) => mix(last[k], v, i / m))); from.push(j - 1); } } rings.push(q.map(v => v)); from.push(j); });
    for (const q of rings) while (q.length < 6) q.push(0);
    const at = rings.map(([x, y, z, w, d, lean = 0], j) => Array.from({ length: n }, (_, k) => { const a = k / n * 2 * PI, c = cos(a), s = sin(a), e = 2 / flat, X = w * sign(c) * abs(c) ** e; this.p.push(x + X, y + X * lean, z + d * sign(s) * abs(s) ** e); this.c.push(...(typeof tone === 'function' ? tone(j, k) : tone)); return this.p.length / 3 - 1; }));
    for (let j = 0; j + 1 < at.length; j++) for (let k = 0; k < n; k++) { const m = (k + 1) % n; this.i.push(at[j][k], at[j][m], at[j + 1][m], at[j][k], at[j + 1][m], at[j + 1][k]); }
    for (const e of [0, at.length - 1]) { const [x, y, z] = rings[e]; this.p.push(x, y, z); this.c.push(...(typeof tone === 'function' ? tone(e, 0) : tone)); const m = this.p.length / 3 - 1; for (let k = 0; k < n; k++) this.i.push(...(e ? [m, at[e][k], at[e][(k + 1) % n]] : [m, at[e][(k + 1) % n], at[e][k]])); }
    return this;
  }
  geometry(wet, hangs = false) {
    const g = new THREE.BufferGeometry(), k = 1 - 0.45 * Math.min(1, wet * 1.3), p = this.p, f = this.r() * 6;
    // Folds, deeper toward the hem. Wet cloth hangs straighter.
    for (let i = 0; i < p.length; i += 3) p[i + 2] += (sin(p[i] * 24 + f) * 0.4 + sin(p[i] * 11 + f * 2) * 0.6) * 0.009 * (1 - 0.5 * wet) * Math.min(1, Math.max(0, -p[i + 1] * 2));
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c.map(c => c * k), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(this.i); g.computeVertexNormals();
    // Faces are wound by hand, so make sure they look outward.
    const n = g.attributes.normal; let out = 0; for (let i = 0; i < n.count; i++) out += n.getZ(i) * (p[i * 3 + 2] > 0 ? 1 : -1); if (out < 0) { for (let i = 0; i < this.i.length; i += 3) [this.i[i + 1], this.i[i + 2]] = [this.i[i + 2], this.i[i + 1]]; g.setIndex(this.i); g.computeVertexNormals(); }
    // The brush runs down the cloth, so its dark strokes read as folds.
    if (hangs) { const m = p.length / 3, a = new Float32Array(m * 4); for (let i = 0; i < m; i++) { a[i * 4] = p[i * 3] * 0.8; a[i * 4 + 1] = p[i * 3 + 1] * 0.06; a[i * 4 + 2] = f; a[i * 4 + 3] = 2; n.setY(i, n.getY(i) + 0.2); } g.setAttribute('aBrush', new THREE.BufferAttribute(a, 4)); }
    g.userData.own = true; return g;
  }
}
// How long and how wide each piece is, in metres. They hang at the size he wears them.
const SIZE = { jacket: { long: 0.76, wide: 0.238, arm: 0.62 }, sweater: { long: 0.68, wide: 0.222, arm: 0.62 }, shirt: { long: 0.75, wide: 0.214, arm: 0.62 }, at: [-0.255, 0.32], leg: 1.04 };
const banded = (tone, edge, last) => j => (j >= last || j === 0 ? edge : tone);
// Limp cloth held up at two points: it sags between them and droops outside them, and the front of the neck falls open to show the dark inside.
function pinned(c, from, x, pin, { neck = 0, droop = 0.4, drop = 0.09, low = 0.02 } = {}) {
  const lean = (c.r() - 0.5) * 0.09, ph = c.r() * 6, p = c.p;
  for (let i = from * 3; i < p.length; i += 3) {
    const u = p[i] - x, y = p[i + 1], front = p[i + 2] >= 0 ? 1 : 0.35, top = Math.exp(y * 7), out = Math.max(0, abs(u) - pin), inn = Math.max(0, 1 - (u / pin) ** 2);
    const deep = Math.min(1, -y * 1.6);
    p[i + 1] += -out * droop * top - inn * top * (low + neck * front) + (sin(u * 11 + ph) * 0.6 + sin(u * 23 + ph * 2) * 0.4) * 0.016 * deep + u * lean * deep;
    // Folds fall from the two pins and spread downward.
    const at = Math.min(abs(u - pin), abs(u + pin)); p[i + 2] += cos(at * 62 / (0.55 + deep)) * 0.013 * (0.35 + deep) * (p[i + 2] >= 0 ? 1 : 0.6);
    p[i] = x + u * (1 - drop * sin(Math.min(1, -y / 0.6) * PI)) - lean * y * 0.35;
  }
}
// A split twig pushed down over the cord.
const pin = (c, x, y = 0.012) => { const a = (c.r() - 0.5) * 0.3; for (const s of [-1, 1]) c.tube([[x + a * 0.05, y + 0.045, s * 0.004, 0.008, 0.007], [x, y - 0.02, s * 0.014, 0.008, 0.006], [x - a * 0.05, y - 0.065, s * 0.02, 0.006, 0.005]], PEG, { n: 6, flat: 2 }); };
// A top with sleeves, pegged at the shoulders, the arms hanging any way they like.
function top(c, tone, edge, { long = 0.68, wide = 0.205, arm = 0.57, thick = 0.026, open = false }) {
  for (const s of [-1, 1]) { const k = 0.7 + c.r() * 0.5, end = -arm - c.r() * 0.05, w = wide, z = (c.r() - 0.4) * 0.03; const from = c.p.length / 3;
    c.tube([[s * (w - 0.035), -0.035, 0, 0.03, 0.02], [s * (w - 0.002), -0.09, 0, 0.05, 0.024], [s * (w + 0.03 * k), -0.24, z, 0.05, 0.02], [s * (w + 0.026 * k), -arm * 0.7, z * 1.6, 0.044, 0.018], [s * (w + 0.034 * k), end + 0.055, z * 2, 0.045, 0.02], [s * (w + 0.034 * k), end + 0.05, z * 2, 0.041, 0.021], [s * (w + 0.036 * k), end, z * 2, 0.043, 0.02], [s * (w + 0.036 * k), end + 0.012, z * 2, 0.034, 0.012]], j => (j > 6 ? INSIDE : j > 3 ? edge : tone), { n: 12, flat: 2.4 });
    for (let i = from * 3; i < c.p.length; i += 3) c.p[i + 2] += sin(c.p[i] * 90 + s) * 0.004; }
  const from = c.p.length / 3, W = wide;
  c.tube([[0, -0.012, 0, W * 0.8, 0.008], [0, 0, 0, W * 0.84, 0.016], [0, -0.03, 0, W * 0.9, thick], [0, -0.09, 0, W - 0.01, thick], [0, -0.25, 0, W - 0.006, thick], [0, -long * 0.65, 0, W, thick * 0.95], [0, -long + 0.05, 0, W + 0.012, thick], [0, -long + 0.045, 0, W + 0.013, thick + 0.004], [0, -long, 0, W + 0.012, thick], [0, -long + 0.02, 0, W, thick * 0.6]], j => (j === 0 || j === 9 ? INSIDE : j === 1 || j > 6 ? edge : tone), { n: 34 });
  if (open) c.tube([[0.004, -0.012, thick * 0.9, 0.007, 0.005], [0.004, -0.07, thick + 0.003, 0.008, 0.005], [0.004, -long + 0.01, thick + 0.003, 0.008, 0.005]], edge, { n: 6 });
  pinned(c, from, 0, W * 0.55, { neck: 0.05 }); for (const s of [-1, 1]) pin(c, s * W * 0.55);
}
function trousers(c, x) {
  const from = c.p.length / 3, L = SIZE.leg, dark = PANTS.map(v => v * 0.7);
  c.tube([[x, -0.012, 0, 0.155, 0.008], [x, 0, 0, 0.158, 0.016], [x, -0.035, 0, 0.162, 0.025], [x, -0.04, 0, 0.16, 0.022], [x, -0.24, 0, 0.168, 0.028]], j => (!j ? INSIDE : j < 3 ? dark : PANTS), { n: 26 });
  for (const s of [-1, 1]) { const k = c.r() * 0.03, z = (c.r() - 0.5) * 0.04; c.tube([[x + s * 0.083, -0.18, 0, 0.083, 0.028], [x + s * 0.082, -L * 0.555, z, 0.07, 0.024], [x + s * (0.086 + k), 0.04 - L - k, z * 1.4, 0.066, 0.022], [x + s * (0.086 + k), -L - k, z * 1.4, 0.067, 0.023], [x + s * (0.086 + k), 0.01 - L - k, z * 1.4, 0.055, 0.012]], j => (j > 3 ? INSIDE : PANTS), { n: 14 }); }
  pinned(c, from, x, 0.115, { low: 0.025, neck: 0.018, drop: 0.04 }); for (const s of [-1, 1]) pin(c, x + s * 0.115);
}
// One boot standing on its sole, toe toward z. y is the ground.
function boot(c, x, y, z, turn = 0) {
  const t = (dx, dz) => [x + dx * cos(turn) + dz * sin(turn), z + dz * cos(turn) - dx * sin(turn)], ring = (dy, dz, w, d, lean) => { const [X, Z] = t(0, dz); return [X, y + dy, Z, w, d, lean]; };
  const wide = q => q.map(([X, Y, Z, w, d]) => [X, Y, Z, w * 1.3, d * 1.05]);
  c.tube(wide([ring(0, 0.045, 0.05, 0.135), ring(0.028, 0.045, 0.051, 0.137)]), SOLE, { n: 14, flat: 2.4 });
  c.tube(wide([ring(0.026, 0.045, 0.046, 0.13), ring(0.07, 0.035, 0.046, 0.118), ring(0.11, -0.005, 0.044, 0.078), ring(0.17, -0.03, 0.045, 0.056), ring(0.25, -0.032, 0.05, 0.06), ring(0.262, -0.032, 0.053, 0.063), ring(0.285, -0.032, 0.052, 0.062)]), j => (j > 4 ? LEATHER.map(v => v * 1.12) : LEATHER), { n: 14, flat: 2.3 });
  c.tube(wide([ring(0.284, -0.032, 0.046, 0.056), ring(0.288, -0.032, 0.043, 0.053)]), INSIDE, { n: 12, flat: 2.3 });
}
const SHAPES = {
  jacket: c => top(c, c.own.jacket || RED, c.own.jacket ? pale(c.own.jacket, 0.6) : DARKRED, { open: true, thick: 0.03, ...SIZE.jacket }), sweater: c => top(c, c.own.sweater || WOOL, c.own.sweater ? pale(c.own.sweater, 0.7) : WOOL2, { thick: 0.03, ...SIZE.sweater }),
  shirt(c) { const s = new Cut(c.r); top(s, BLUE, BLUE2, { open: true, thick: 0.022, ...SIZE.shirt }); const n = c.p.length / 3; for (let i = 0; i < s.p.length; i += 3) c.p.push(s.p[i] + SIZE.at[0], s.p[i + 1], s.p[i + 2]); c.c.push(...s.c); c.i.push(...s.i.map(i => i + n)); trousers(c, SIZE.at[1]); },
  boots(c) { for (const s of [-1, 1]) { boot(c, s * 0.075, -0.52 - (s > 0 ? 0.05 : 0), 0, PI / 2 * s * 0.3); c.tube([[0, 0.012, 0, 0.004, 0.004], [s * 0.07, -0.24, 0, 0.005, 0.005]], SOLE, { n: 5, flat: 2 }); } },
  poncho(c) { c.tube([[0, -0.012, 0, 0.35, 0.006], [0, 0, 0, 0.355, 0.012], [0, -0.05, 0, 0.37, 0.018], [0, -0.35, 0, 0.375, 0.02], [0, -0.7, 0, 0.385, 0.018], [0, -0.69, 0, 0.37, 0.008]], j => (j === 0 || j === 5 ? INSIDE : OIL), { n: 46, flat: 4 }); pinned(c, 0, 0, 0.26, { low: 0.05, drop: 0.07 }); for (const s of [-1, 1]) pin(c, s * 0.26); },
  mitts(c) { for (const s of [-1, 1]) c.tube([[s * 0.13, 0.01, 0, 0.038, 0.022], [s * 0.13, -0.05, 0, 0.04, 0.024], [s * 0.132, -0.13, 0, 0.047, 0.024], [s * 0.132, -0.19, 0, 0.026, 0.016]], banded(GREEN, WOOL2, 9), { n: 10, flat: 2.3 }); c.tube([[0, 0.012, 0, 0.075, 0.025], [0, -0.05, 0, 0.08, 0.035], [0, -0.055, 0, 0.074, 0.032], [0, -0.13, 0, 0.066, 0.03], [0, -0.17, 0, 0.03, 0.018]], j => (j < 2 ? WOOL2 : GREEN), { n: 12, flat: 2.2 }); },
  furmitts(c) { for (const s of [-1, 1]) c.tube([[s * 0.085, 0.012, 0, 0.05, 0.034], [s * 0.085, -0.05, 0, 0.052, 0.036], [s * 0.085, -0.055, 0, 0.044, 0.026], [s * 0.087, -0.17, 0, 0.056, 0.03], [s * 0.087, -0.24, 0, 0.032, 0.02]], j => (j < 2 ? HAIR : HIDE), { n: 10, flat: 2.3 }); },
  hood: c => c.tube([[0, 0.012, 0, 0.05, 0.03], [0, -0.08, 0, 0.115, 0.07], [0, -0.2, 0, 0.13, 0.08], [0, -0.26, 0, 0.12, 0.075], [0, -0.265, 0, 0.145, 0.09], [0, -0.33, 0, 0.165, 0.09]], (j, k) => (j > 3 ? PALE : k % 3 ? HAIR : HAIR.map(v => v * 1.3)), { n: 16, flat: 2.2 }),
  parka: c => top(c, COAT, COAT2, { open: true, thick: 0.05, ...SIZE.jacket, wide: SIZE.jacket.wide + 0.03, long: SIZE.jacket.long + 0.14 }),
  vest(c) {
    c.tube([[0, -0.012, 0, 0.13, 0.01], [0, 0, 0, 0.14, 0.022], [0, -0.03, 0, 0.16, 0.034], [0, -0.2, 0, 0.165, 0.036], [0, -0.53, 0, 0.18, 0.036], [0, -0.535, 0, 0.19, 0.046], [0, -0.585, 0, 0.186, 0.044], [0, -0.57, 0, 0.17, 0.02]], j => (j === 0 || j === 7 ? INSIDE : j === 1 || j > 4 ? HAIR : HIDE), { n: 30 });
    c.tube([[0, -0.03, 0.034, 0.012, 0.008], [0, -0.57, 0.044, 0.012, 0.008]], HAIR, { n: 6 }); pinned(c, 0, 0, 0.095, { neck: 0.05, droop: 0.6 }); for (const s of [-1, 1]) pin(c, s * 0.095);
  },
  liners(c) { for (const s of [-1, 1]) c.tube([[s * 0.085, 0.012, 0, 0.05, 0.034], [s * 0.085, -0.06, 0, 0.05, 0.036], [s * 0.085, -0.2, 0, 0.045, 0.034], [s * 0.1, -0.27, 0, 0.065, 0.036], [s * 0.115, -0.32, 0, 0.05, 0.026]], j => (j < 2 ? PALE : HAIR), { n: 10, flat: 2.3 }); },
};

/* mesh, rod, gather, unit, stick, rope, plain, knot, ends and so on come from props.js. Garments are left in g.userData.hang, to be added after the rest is joined, so that each can swing. */
export function washShapes({ mesh, rod, gather, unit, stick, rope, bark, plain, ends, tones = () => null }) {
  const garment = (id, wet, r) => { const c = new Cut(r), own = tones() || {}; c.own = { jacket: own.jacket && pale(own.jacket, 0.95), sweater: own.sweater && pale(own.sweater, 0.85) }; SHAPES[id](c); const o = mesh(c.geometry(wet, id !== 'boots'), plain); return o; };
  // Everything on t in a row, starting at x and going along the line. y(x) is the height of whatever holds it.
  const row = (t, g, r, from, y, { z = 0, turn = t.rot - PI / 2, squeeze = 1, still = false } = {}) => {
    const hung = g.userData.hang ||= [], base = new THREE.Group(); base.rotation.y = turn; hung.push(base); let x = from;
    for (const s of t.items) if (isCloth(s.id)) {
      const w = wideOf(s.id) * squeeze, p = new THREE.Group(), o = garment(s.id, s.wet || 0, r); x += w / 2;
      p.position.set(x, y(x), z); p.add(o); base.add(p); if (squeeze !== 1) p.scale.setScalar(squeeze); p.rotation.y = (r() - 0.5) * 0.1;
      if (!still) (g.userData.swing ||= []).push({ p, o, way: turn, seed: r() * 9, k: s.cold ? 0.12 : 1 - 0.45 * (s.wet || 0) });
      x += w / 2 + 0.02;
    }
  };
  return {
    line(t, g, r) {
      const inner = new THREE.Group(); inner.rotation.y = t.rot; g.add(inner); const [A, Z] = ends(t, inner), load = Math.min(1, t.items.length / 4), sag = 0.03 + 0.06 * load, H = t.span / 2;
      const y = x => mix(A.y, Z.y, x / t.span + 0.5) - sag * (1 - (x / H) ** 2), bits = [], n = 14;
      for (let i = 0; i < n; i++) { const a = -H + i / n * t.span, b = a + t.span / n; bits.push(rod([0, y(a), a], [0, y(b), b], unit, 0.0095)); }
      for (const e of [A, Z]) for (let q = 0; q < 3; q++) bits.push({ geo: new THREE.TorusGeometry(e.thick + 0.012, 0.011, 5, 14).rotateX(PI / 2), shade: 0.85 + q * 0.07, matrix: new THREE.Matrix4().makeTranslation(0, e.y - 0.02 + q * 0.022, e.z) });
      const total = t.items.reduce((s, q) => s + (isCloth(q.id) ? wideOf(q.id) + 0.02 : 0), 0);
      inner.add(mesh(gather(bits), rope)); row(t, g, r, -total / 2, y);
    },
    limb(t, g, r) {
      // A dead branch on this side of the tree, just above his head.
      const inner = new THREE.Group(); inner.rotation.y = t.rot - PI / 2; g.add(inner);
      const top = 1.68, y = x => top + 0.09 * (x + t.r) / (t.r + 0.6), out = 0.62, wood = [rod([out, y(out) - 0.02, 0], [-t.r, y(-t.r) - 0.05, 0], stick, 1.15, 0.8), rod([0.1, y(0.1), 0], [0.42, y(0.4) + 0.2, 0.16], stick, 0.6, 0.85), rod([0.3, y(0.3), 0], [0.66, y(0.6) + 0.1, -0.2], stick, 0.5, 0.8)];
      inner.add(mesh(gather(wood), bark)); row(t, g, r, -0.5, y);
    },
    boots(t, g, r) {
      const s = t.items.find(q => q.id === 'boots'); if (!s) return; const c = new Cut(r); for (const k of [-1, 1]) boot(c, k * 0.1, 0.02, 0, k * 0.16 + (r() - 0.5) * 0.2);
      const h = new THREE.Group(); h.rotation.y = t.rot; const geo = c.geometry(s.wet || 0); h.add(mesh(geo, plain)); g.add(h);
    },
    // Folded over the bars of a rack, or the poles of a smokehouse.
    rack(t, g, r) { if (!t.items.some(s => isCloth(s.id))) return; const L = t.loft ? (t.wide || 1.8) / 2 : 0.78, H = t.loft ? t.high || 1.62 : 1.13; row(t, g, r, -L + 0.02, () => H, { turn: t.rot, still: true, squeeze: t.loft ? 0.9 : 0.96 }); },
  };
}
/** Once a frame. Cloth swings from the line with the wind, gently and out of step. */
export function sway(group, t, view, dt) {
  const list = group.userData.swing; if (!list) return; const g = view.g; if (Math.hypot(t.x - g.p.x, t.z - g.p.z) > 45) return;
  const w = g.env.weather, roof = t.shade || 0, blow = w.wind * (1 - (t.still || 0)) * (1 - roof) * (0.55 + 0.9 * (view.gust ?? 0.5)), push = Math.min(0.75, blow * 0.045);
  for (const s of list) {
    const c = Math.sin(s.way), z = Math.cos(s.way), across = Math.sin(w.from) * c + Math.cos(w.from) * z; s.t = ((s.t ?? s.seed) + dt * (1.3 + blow * 0.16)) % 6283;
    const lean = -(across >= 0 ? 1 : -1) * Math.max(0.3, Math.abs(across)) * push * s.k * (0.75 + 0.25 * Math.sin(s.t * 1.7)) + Math.sin(s.t * 2.3 + s.seed) * 0.025 * Math.min(1, blow) * s.k;
    const ease = 1 - Math.exp(-dt * 5); s.p.rotation.x += (lean - s.p.rotation.x) * ease; s.o.rotation.y = Math.sin(s.t * 1.1 + s.seed) * 0.06 * Math.min(1, blow) * s.k; s.o.rotation.z = Math.sin(s.t * 1.4) * 0.02 * Math.min(1, blow) * s.k;
  }
}
