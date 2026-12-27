// Draws the animals, their tracks, and what is thrown at them. The rules are in animals.js; nothing here changes the run.
// Each animal is one mesh, lofted in code from a few rings and moved by a handful of stiff joints, painted in the same three tones as everything else.
import * as THREE from 'three';
import { brushed } from './paint.js';
import { newLight, outline } from './figure.js';
import { STYLE } from './style.js';
import { BEASTS, SORTS, clear } from './animals.js';
import { clamp, lerp, smooth } from './rng.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), hex = c => { const q = new THREE.Color(c), l = 0.3 * q.r + 0.59 * q.g + 0.11 * q.b; return (STYLE.calm ? q.lerp(new THREE.Color(l, l, l), 0.26) : q).toArray(); }, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const X = V(1, 0, 0);

// ---------- shapes ----------
class Body {
  constructor() { this.bones = []; this.at = {}; this.p = []; this.n = []; this.c = []; this.b = []; this.i = []; }
  joint(name, parent, x, y, z) { this.at[name] = this.bones.length; const up = parent ? this.bones[this.at[parent]] : null; this.bones.push({ name, parent, x, y, z, wx: x + (up ? up.wx : 0), wy: y + (up ? up.wy : 0), wz: z + (up ? up.wz : 0) }); return this; }
  // Rings [x, y, z, half width, half height] joined into a skin. paint(along 0 to 1, up -1 to 1) gives the colour. Places are measured from the joint.
  loft(joint, rings, paint, sides = 8, side = X) {
    const o = this.bones[this.at[joint]], base = this.p.length / 3, k = this.at[joint], at = rings.map(r => V(r[0], r[1], r[2])), tone = typeof paint === 'function' ? paint : () => paint, a = V(), b = V();
    rings.forEach((r, j) => {
      const t = V().subVectors(at[Math.min(j + 1, at.length - 1)], at[Math.max(j - 1, 0)]).normalize(); b.crossVectors(t, side).normalize(); if (b.y < -0.01 || (Math.abs(b.y) < 0.01 && b.z < 0)) b.negate(); a.crossVectors(b, t).normalize();
      for (let s = 0; s < sides; s++) { const w = s / sides * Math.PI * 2, c = Math.cos(w), d = Math.sin(w); this.p.push(o.wx + r[0] + a.x * c * r[3] + b.x * d * r[4], o.wy + r[1] + a.y * c * r[3] + b.y * d * r[4], o.wz + r[2] + a.z * c * r[3] + b.z * d * r[4]); this.c.push(...tone(j / (rings.length - 1), d * Math.sign(b.y || 1), c)); this.b.push(k); }
    });
    const n = rings.length; for (let j = 0; j < n - 1; j++) for (let s = 0; s < sides; s++) { const q = base + j * sides + s, u = base + j * sides + (s + 1) % sides; this.face(q, u, u + sides, q + sides); }
    for (const [j, flip] of [[0, 1], [n - 1, 0]]) { const m = this.p.length / 3; this.p.push(o.wx + rings[j][0], o.wy + rings[j][1], o.wz + rings[j][2]); this.c.push(...tone(j ? 1 : 0, 0, 0)); this.b.push(k); for (let s = 0; s < sides; s++) { const q = base + j * sides + s, u = base + j * sides + (s + 1) % sides; flip ? this.i.push(m, u, q) : this.i.push(m, q, u); } }
    return this;
  }
  face(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    // Faces are turned outward here, by asking each closed part which way its volume points.
    g.computeVertexNormals(); const n = this.b.length, idx = new Uint16Array(n * 4), w = new Float32Array(n * 4); for (let i = 0; i < n; i++) { idx[i * 4] = this.b[i]; w[i * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); return g;
  }
  skeleton() { const all = this.bones.map(b => { const o = new THREE.Bone(); o.name = b.name; o.position.set(b.x, b.y, b.z); return o; }); this.bones.forEach((b, i) => { if (b.parent) all[this.at[b.parent]].add(all[i]); }); return all; }
}
// Turn a part's faces outward if it was wound the other way round.
function tidy(B, from) { let v = 0; const p = B.p, a = V(), b = V(), c = V(); for (let k = from; k < B.i.length; k += 3) { a.fromArray(p, B.i[k] * 3); b.fromArray(p, B.i[k + 1] * 3); c.fromArray(p, B.i[k + 2] * 3); v += a.dot(b.cross(c)); } if (v < 0) for (let k = from; k < B.i.length; k += 3) { const t = B.i[k]; B.i[k] = B.i[k + 1]; B.i[k + 1] = t; } }
const raw = Body.prototype.loft; Body.prototype.loft = function (...a) { const from = this.i.length; raw.apply(this, a); tidy(this, from); return this; };

const EYE = hex(0x0d0a08), shaded = (top, under, line = -0.25) => (t, up) => (up > line ? top : under);
const eyes = (B, x, y, z, r) => { for (const s of [-1, 1]) B.loft('head', [[s * x, y, z - r, r * 0.3, r * 0.3], [s * x, y, z, r * 0.8, r], [s * x, y, z + r, r * 0.3, r * 0.3]], EYE, 5); };
// Four legs of two joints each. rows: [name, x, y, z of the hip, length above the knee, length below, thickness, how far the knee sits forward]
const legs = (B, rows, tone, foot) => { for (const [n, x, y, z, up, down, w, k] of rows) for (const s of [-1, 1]) { const u = n + (s < 0 ? 'L' : 'R'); B.joint(u, 'body', s * x, y, z).loft(u, [[0, w * 0.8, 0, w * 0.75, w * 1.35], [0, -up * 0.35, k * 0.3, w * 0.8, w * 1.15], [0, -up, k, w * 0.42, w * 0.55]], tone, 6).joint(u + 'k', u, 0, -up, k).loft(u + 'k', [[0, w * 0.1, 0, w * 0.4, w * 0.5], [0, -down * 0.5, -k * 0.6, w * 0.3, w * 0.36], [0, -down * 0.92, -k * 0.7, w * 0.34, w * 0.4], [0, -down, -k * 0.7 + w * 0.5, w * 0.36, w * 0.66]], foot || tone, 6); } };

const MAKE = {
  hare() {
    const B = new Body(), top = hex(0x59452f), side = hex(0x6b563d), belly = hex(0x9a8c72), dark = hex(0x40321f), paw = hex(0xa8987a);
    B.joint('body', null, 0, 0.15, 0).loft('body', [[0, -0.02, -0.215, 0.02, 0.025], [0, 0.0, -0.19, 0.075, 0.08], [0, 0.03, -0.11, 0.105, 0.115], [0, 0.03, -0.01, 0.092, 0.1], [0, 0.02, 0.08, 0.072, 0.08], [0, 0.03, 0.15, 0.048, 0.055]], (t, up) => (up < -0.45 ? belly : up > 0.6 ? top : side), 10);
    B.joint('tail', 'body', 0, 0.02, -0.2).loft('tail', [[0, 0, 0.01, 0.02, 0.02], [0, 0.02, -0.03, 0.036, 0.036], [0, 0.04, -0.055, 0.012, 0.012]], belly, 6);
    B.joint('head', 'body', 0, 0.055, 0.14).loft('head', [[0, -0.01, -0.02, 0.04, 0.045], [0, 0.03, 0.03, 0.052, 0.056], [0, 0.028, 0.075, 0.042, 0.046], [0, 0.012, 0.115, 0.022, 0.026], [0, 0.008, 0.125, 0.008, 0.01]], (t, up) => (up < -0.4 ? belly : side), 8);
    B.joint('ears', 'head', 0, 0.075, 0.02); for (const s of [-1, 1]) B.loft('ears', [[s * 0.022, 0, 0, 0.013, 0.012], [s * 0.032, 0.05, -0.016, 0.024, 0.012], [s * 0.038, 0.105, -0.036, 0.019, 0.01], [s * 0.04, 0.142, -0.05, 0.005, 0.005]], t => (t > 0.8 ? dark : side), 6);
    eyes(B, 0.043, 0.04, 0.055, 0.013);
    for (const s of [-1, 1]) { const u = s < 0 ? 'L' : 'R'; B.joint('b' + u, 'body', s * 0.07, -0.01, -0.1).loft('b' + u, [[0, 0.05, 0, 0.04, 0.07], [s * 0.01, -0.02, 0.03, 0.036, 0.066], [0, -0.09, 0.035, 0.02, 0.03]], side, 7).loft('b' + u, [[0, -0.12, -0.05, 0.02, 0.016], [0, -0.122, 0.04, 0.026, 0.018], [0, -0.128, 0.12, 0.016, 0.012]], paw, 6); B.joint('f' + u, 'body', s * 0.035, -0.02, 0.11).loft('f' + u, [[0, 0.03, 0, 0.026, 0.036], [0, -0.06, 0.012, 0.015, 0.018], [0, -0.13, 0.018, 0.013, 0.015], [0, -0.138, 0.04, 0.012, 0.01]], t => (t > 0.6 ? paw : side), 6); }
    return B;
  },
  squirrel() {
    const B = new Body(), top = hex(0x5a321d), side = hex(0x6b3e26), belly = hex(0xa39478), dark = hex(0x37200f);
    B.joint('body', null, 0, 0.06, 0).loft('body', [[0, -0.01, -0.1, 0.02, 0.025], [0, 0.004, -0.075, 0.042, 0.046], [0, 0.012, -0.02, 0.046, 0.05], [0, 0.012, 0.04, 0.036, 0.04], [0, 0.02, 0.075, 0.024, 0.028]], (t, up) => (up < -0.35 ? belly : up > 0.6 ? top : side), 8);
    B.joint('head', 'body', 0, 0.03, 0.07).loft('head', [[0, 0, -0.01, 0.024, 0.026], [0, 0.014, 0.022, 0.031, 0.032], [0, 0.008, 0.05, 0.02, 0.021], [0, 0.0, 0.068, 0.006, 0.007]], (t, up) => (up < -0.4 ? belly : side), 7).loft('head', [[-0.02, 0.036, 0.008, 0.008, 0.006], [-0.024, 0.062, 0.004, 0.002, 0.002]], dark, 5).loft('head', [[0.02, 0.036, 0.008, 0.008, 0.006], [0.024, 0.062, 0.004, 0.002, 0.002]], dark, 5); eyes(B, 0.026, 0.02, 0.03, 0.008);
    B.joint('tail', 'body', 0, 0.0, -0.09).loft('tail', [[0, 0, 0.01, 0.014, 0.014], [0, 0.03, -0.045, 0.034, 0.026], [0, 0.09, -0.062, 0.044, 0.03], [0, 0.15, -0.045, 0.042, 0.03], [0, 0.185, -0.075, 0.024, 0.02], [0, 0.185, -0.105, 0.006, 0.006]], (t, up) => (t > 0.85 ? dark : side), 7);
    for (const s of [-1, 1]) { const u = s < 0 ? 'L' : 'R'; B.joint('b' + u, 'body', s * 0.03, -0.005, -0.045).loft('b' + u, [[0, 0.02, 0, 0.02, 0.032], [0, -0.03, 0.01, 0.012, 0.016], [0, -0.052, 0.03, 0.01, 0.01]], side, 6); B.joint('f' + u, 'body', s * 0.024, 0, 0.05).loft('f' + u, [[0, 0.01, 0, 0.014, 0.018], [0, -0.04, 0.006, 0.008, 0.009], [0, -0.055, 0.016, 0.008, 0.007]], side, 6); }
    return B;
  },
  grouse() {
    const B = new Body(), back = hex(0x40382e), dark = hex(0x1c1814), bar = hex(0x665b4a), white = hex(0x8f8570), red = hex(0xa3301f), leg = hex(0x6e6048);
    const coat = (t, up, s) => (up < -0.1 ? (Math.floor(t * 9 + (up > -0.55 ? 0.5 : 0)) % 2 ? white : dark) : Math.floor(t * 8 + Math.abs(s) * 2) % 2 ? back : bar.map(c => c * 0.75));
    B.joint('body', null, 0, 0.17, 0).loft('body', [[0, 0.0, -0.17, 0.03, 0.025], [0, 0.0, -0.12, 0.075, 0.065], [0, 0.005, -0.05, 0.1, 0.095], [0, 0.02, 0.03, 0.1, 0.1], [0, 0.05, 0.1, 0.07, 0.08], [0, 0.1, 0.13, 0.04, 0.045]], coat, 9);
    B.joint('head', 'body', 0, 0.1, 0.12).loft('head', [[0, -0.03, 0, 0.038, 0.044], [0, 0.03, 0.01, 0.032, 0.034], [0, 0.075, 0.02, 0.034, 0.036], [0, 0.085, 0.052, 0.026, 0.026], [0, 0.074, 0.072, 0.012, 0.013], [0, 0.064, 0.09, 0.004, 0.004]], (t, up) => (t > 0.75 ? dark : t > 0.2 && t < 0.5 ? back : bar), 7); for (const s of [-1, 1]) B.loft('head', [[s * 0.022, 0.108, 0.018, 0.006, 0.006], [s * 0.026, 0.114, 0.035, 0.009, 0.007], [s * 0.022, 0.108, 0.052, 0.004, 0.004]], red, 5); eyes(B, 0.031, 0.09, 0.036, 0.008);
    B.joint('tail', 'body', 0, 0.01, -0.14).loft('tail', [[0, 0, 0.02, 0.05, 0.02], [0, 0.025, -0.06, 0.075, 0.016], [0, 0.05, -0.13, 0.1, 0.012], [0, 0.056, -0.15, 0.09, 0.006]], t => (t > 0.85 ? bar : dark), 7);
    for (const s of [-1, 1]) { const u = s < 0 ? 'L' : 'R'; B.joint('w' + u, 'body', s * 0.08, 0.045, 0.02).loft('w' + u, [[0, 0, 0.01, 0.07, 0.014], [s * 0.12, 0.012, -0.005, 0.085, 0.011], [s * 0.24, 0.006, -0.035, 0.07, 0.008], [s * 0.31, 0, -0.07, 0.025, 0.004]], (t, up, c) => (Math.floor(t * 7 + c) % 2 ? back : bar), 7, V(0, 0, 1)).joint('f' + u, 'body', s * 0.04, -0.06, 0.01).loft('f' + u, [[0, 0.02, 0, 0.03, 0.034], [0, -0.05, 0.004, 0.012, 0.013], [0, -0.1, 0.004, 0.009, 0.009], [0, -0.108, 0.04, 0.018, 0.006]], t => (t > 0.3 ? leg : back), 6); }
    return B;
  },
  duck() {
    const B = new Body(), brown = hex(0x4c3a27), buff = hex(0x7d6547), pale = hex(0x9a8c74), dark = hex(0x211a14), head = hex(0x5e4a33), breast = hex(0x5a4430), bill = hex(0xa8893a), patch = hex(0x2f4a78), coat = (t, up) => (up < -0.5 ? pale : Math.floor(t * 9 + up * 1.5) % 2 ? brown : buff);
    B.joint('body', null, 0, 0.05, 0).loft('body', [[0, 0.05, -0.23, 0.012, 0.01], [0, 0.035, -0.18, 0.05, 0.035], [0, 0.02, -0.1, 0.088, 0.066], [0, 0.015, 0.0, 0.1, 0.078], [0, 0.018, 0.09, 0.085, 0.07], [0, 0.03, 0.15, 0.045, 0.045]], coat, 9);
    B.joint('head', 'body', 0, 0.05, 0.12).loft('head', [[0, -0.03, 0, 0.036, 0.04], [0, 0.04, 0.012, 0.026, 0.028], [0, 0.085, 0.02, 0.035, 0.036], [0, 0.098, 0.05, 0.032, 0.032], [0, 0.088, 0.078, 0.018, 0.018]], (t, up) => (t < 0.28 && false ? pale : t < 0.2 ? brown : head), 7).loft('head', [[0, 0.088, 0.074, 0.016, 0.013], [0, 0.079, 0.105, 0.019, 0.008], [0, 0.076, 0.13, 0.014, 0.004]], bill, 6); eyes(B, 0.03, 0.1, 0.05, 0.007);
    B.joint('tail', 'body', 0, 0.045, -0.2).loft('tail', [[0, 0, 0.02, 0.03, 0.012], [0, 0.014, -0.04, 0.036, 0.008], [0, 0.02, -0.075, 0.012, 0.004]], buff, 6);
    for (const s of [-1, 1]) { const u = s < 0 ? 'L' : 'R'; B.joint('w' + u, 'body', s * 0.075, 0.055, 0.02).loft('w' + u, [[0, 0, 0, 0.07, 0.013], [s * 0.14, 0.012, 0, 0.072, 0.01], [s * 0.27, 0.006, -0.03, 0.05, 0.007], [s * 0.36, 0, -0.075, 0.012, 0.004]], (t, up, c) => (c < -0.4 && t < 0.6 ? patch : t > 0.6 ? dark : brown), 7, V(0, 0, 1)); }
    return B;
  },
  drake() {
    const B = new Body(), brown = hex(0x4c3a27), buff = hex(0x7d6547), pale = hex(0x9a8c74), dark = hex(0x211a14), head = hex(0x1f4a34), breast = hex(0x4a2a1c), bill = hex(0xa8893a), patch = hex(0x2f4a78), coat = (t, up) => (t > 0.72 ? breast : t < 0.18 ? dark : up > 0.72 ? brown : pale);
    B.joint('body', null, 0, 0.05, 0).loft('body', [[0, 0.05, -0.23, 0.012, 0.01], [0, 0.035, -0.18, 0.05, 0.035], [0, 0.02, -0.1, 0.088, 0.066], [0, 0.015, 0.0, 0.1, 0.078], [0, 0.018, 0.09, 0.085, 0.07], [0, 0.03, 0.15, 0.045, 0.045]], coat, 9);
    B.joint('head', 'body', 0, 0.05, 0.12).loft('head', [[0, -0.03, 0, 0.036, 0.04], [0, 0.04, 0.012, 0.026, 0.028], [0, 0.085, 0.02, 0.035, 0.036], [0, 0.098, 0.05, 0.032, 0.032], [0, 0.088, 0.078, 0.018, 0.018]], (t, up) => (t < 0.28 && true ? pale : t < 0.2 ? brown : head), 7).loft('head', [[0, 0.088, 0.074, 0.016, 0.013], [0, 0.079, 0.105, 0.019, 0.008], [0, 0.076, 0.13, 0.014, 0.004]], bill, 6); eyes(B, 0.03, 0.1, 0.05, 0.007);
    B.joint('tail', 'body', 0, 0.045, -0.2).loft('tail', [[0, 0, 0.02, 0.03, 0.012], [0, 0.014, -0.04, 0.036, 0.008], [0, 0.02, -0.075, 0.012, 0.004]], dark, 6);
    for (const s of [-1, 1]) { const u = s < 0 ? 'L' : 'R'; B.joint('w' + u, 'body', s * 0.075, 0.055, 0.02).loft('w' + u, [[0, 0, 0, 0.07, 0.013], [s * 0.14, 0.012, 0, 0.072, 0.01], [s * 0.27, 0.006, -0.03, 0.05, 0.007], [s * 0.36, 0, -0.075, 0.012, 0.004]], (t, up, c) => (c < -0.4 && t < 0.6 ? patch : t > 0.6 ? dark : brown), 7, V(0, 0, 1)); }
    return B;
  },
  jay() {
    const B = new Body(), gray = hex(0x5d5f60), pale = hex(0xa5a399), dark = hex(0x25272a);
    B.joint('body', null, 0, 0.09, 0).loft('body', [[0, -0.01, -0.09, 0.016, 0.014], [0, 0, -0.05, 0.036, 0.034], [0, 0.01, 0.0, 0.045, 0.046], [0, 0.03, 0.045, 0.033, 0.036]], (t, up) => (up < -0.1 ? pale : gray), 8);
    B.joint('head', 'body', 0, 0.04, 0.05).loft('head', [[0, -0.01, -0.02, 0.026, 0.028], [0, 0.02, 0.0, 0.032, 0.032], [0, 0.018, 0.028, 0.022, 0.022], [0, 0.008, 0.045, 0.008, 0.008], [0, 0.004, 0.064, 0.003, 0.003]], (t, up) => (t > 0.65 || (t < 0.4 && up > 0.2) ? dark : pale), 7); eyes(B, 0.028, 0.024, 0.014, 0.007);
    B.joint('tail', 'body', 0, 0, -0.07).loft('tail', [[0, 0, 0.02, 0.02, 0.01], [0, -0.012, -0.06, 0.026, 0.007], [0, -0.024, -0.135, 0.03, 0.005], [0, -0.026, -0.145, 0.018, 0.003]], t => (t > 0.9 ? pale : gray), 6);
    for (const s of [-1, 1]) { const u = s < 0 ? 'L' : 'R'; B.joint('w' + u, 'body', s * 0.035, 0.022, 0.015).loft('w' + u, [[0, 0, 0, 0.04, 0.008], [s * 0.09, 0.006, -0.005, 0.048, 0.006], [s * 0.17, 0.002, -0.03, 0.036, 0.005], [s * 0.215, 0, -0.06, 0.01, 0.003]], t => (t > 0.6 ? dark : gray), 6, V(0, 0, 1)).joint('f' + u, 'body', s * 0.018, -0.03, 0.005).loft('f' + u, [[0, 0.01, 0, 0.008, 0.008], [0, -0.055, 0, 0.004, 0.004], [0, -0.058, 0.02, 0.008, 0.003]], dark, 5); }
    return B;
  },
  fox() {
    const B = new Body(), red = hex(0x79411f), deep = hex(0x5c3018), white = hex(0xa79c86), black = hex(0x221a16);
    B.joint('body', null, 0, 0.38, 0).loft('body', [[0, 0.01, -0.3, 0.03, 0.035], [0, 0.01, -0.26, 0.075, 0.085], [0, 0.0, -0.14, 0.078, 0.09], [0, -0.01, 0.02, 0.08, 0.1], [0, 0.0, 0.16, 0.078, 0.105], [0, 0.04, 0.25, 0.055, 0.075]], (t, up) => (up < -0.55 ? white : up > 0.65 ? deep : red), 9);
    B.joint('neck', 'body', 0, 0.05, 0.22).loft('neck', [[0, -0.02, 0, 0.055, 0.075], [0, 0.05, 0.07, 0.048, 0.058], [0, 0.1, 0.12, 0.04, 0.045]], (t, up) => (up < -0.3 ? white : red), 8);
    B.joint('head', 'neck', 0, 0.1, 0.12).loft('head', [[0, 0, -0.03, 0.045, 0.048], [0, 0.015, 0.02, 0.062, 0.052], [0, 0.0, 0.07, 0.04, 0.036], [0, -0.016, 0.125, 0.021, 0.02], [0, -0.018, 0.16, 0.013, 0.013]], (t, up, c) => (t > 0.97 ? black : up < -0.15 ? white : red), 8);
    for (const s of [-1, 1]) B.loft('head', [[s * 0.04, 0.04, 0.0, 0.024, 0.014], [s * 0.05, 0.085, -0.004, 0.016, 0.009], [s * 0.054, 0.12, -0.008, 0.003, 0.003]], t => (t > 0.4 ? black : red), 5); eyes(B, 0.04, 0.018, 0.062, 0.01);
    B.joint('tail', 'body', 0, 0.02, -0.28).loft('tail', [[0, 0, 0.02, 0.024, 0.024], [0, -0.03, -0.08, 0.045, 0.045], [0, -0.08, -0.2, 0.062, 0.06], [0, -0.115, -0.32, 0.05, 0.048], [0, -0.12, -0.41, 0.012, 0.012]], t => (t > 0.72 ? white : t > 0.4 ? deep : red), 8);
    legs(B, [['f', 0.045, -0.06, 0.17, 0.15, 0.17, 0.04, 0.0], ['b', 0.045, -0.04, -0.21, 0.17, 0.17, 0.048, -0.045]], t => (t > 0.7 ? black : red), () => black); return B;
  },
  marten() {
    const B = new Body(), fur = hex(0x5a3a22), dark = hex(0x35210f), throat = hex(0xb07a3e);
    B.joint('body', null, 0, 0.13, 0).loft('body', [[0, 0, -0.2, 0.02, 0.022], [0, 0.005, -0.16, 0.05, 0.052], [0, 0.012, -0.05, 0.05, 0.054], [0, 0.0, 0.08, 0.045, 0.05], [0, 0.02, 0.17, 0.036, 0.04]], (t, up) => (up > 0.5 ? dark : fur), 8);
    B.joint('head', 'body', 0, 0.035, 0.16).loft('head', [[0, -0.01, -0.01, 0.034, 0.038], [0, 0.02, 0.04, 0.038, 0.036], [0, 0.012, 0.08, 0.024, 0.023], [0, 0.004, 0.108, 0.008, 0.009]], (t, up) => (up < -0.2 && t < 0.5 ? throat : fur), 7).loft('head', [[-0.03, 0.04, 0.03, 0.017, 0.01], [-0.034, 0.068, 0.026, 0.006, 0.004]], throat, 5).loft('head', [[0.03, 0.04, 0.03, 0.017, 0.01], [0.034, 0.068, 0.026, 0.006, 0.004]], throat, 5); eyes(B, 0.026, 0.024, 0.07, 0.007);
    B.joint('tail', 'body', 0, 0, -0.19).loft('tail', [[0, 0, 0.01, 0.018, 0.018], [0, -0.01, -0.08, 0.034, 0.033], [0, -0.02, -0.17, 0.036, 0.034], [0, -0.022, -0.23, 0.006, 0.006]], dark, 7);
    legs(B, [['f', 0.03, -0.02, 0.11, 0.055, 0.058, 0.024, 0], ['b', 0.032, -0.01, -0.13, 0.06, 0.064, 0.028, -0.015]], dark); return B;
  },
  wolverine() {
    const B = new Body(), fur = hex(0x33241a), pale = hex(0x8a6c47), black = hex(0x1b130e);
    B.joint('body', null, 0, 0.3, 0).loft('body', [[0, -0.02, -0.36, 0.05, 0.05], [0, 0.0, -0.3, 0.12, 0.12], [0, 0.03, -0.1, 0.15, 0.15], [0, 0.01, 0.12, 0.135, 0.14], [0, 0.0, 0.27, 0.09, 0.1]], (t, up, c) => (Math.abs(c) > 0.7 && up > -0.35 && up < 0.5 && t < 0.8 ? pale : up < -0.5 ? black : fur), 10);
    B.joint('head', 'body', 0, 0.02, 0.27).loft('head', [[0, 0, -0.03, 0.085, 0.09], [0, 0.01, 0.05, 0.085, 0.078], [0, -0.01, 0.12, 0.052, 0.05], [0, -0.022, 0.17, 0.02, 0.022]], (t, up) => (t > 0.25 && t < 0.6 && up > 0.3 ? pale : black), 8).loft('head', [[-0.065, 0.06, 0.02, 0.03, 0.016], [-0.07, 0.09, 0.02, 0.01, 0.008]], fur, 5).loft('head', [[0.065, 0.06, 0.02, 0.03, 0.016], [0.07, 0.09, 0.02, 0.01, 0.008]], fur, 5); eyes(B, 0.048, 0.016, 0.115, 0.01);
    B.joint('tail', 'body', 0, 0, -0.34).loft('tail', [[0, 0, 0.02, 0.04, 0.04], [0, -0.03, -0.09, 0.065, 0.06], [0, -0.07, -0.2, 0.05, 0.045], [0, -0.09, -0.25, 0.01, 0.01]], fur, 7);
    legs(B, [['f', 0.085, -0.06, 0.18, 0.11, 0.13, 0.062, 0], ['b', 0.09, -0.05, -0.24, 0.12, 0.13, 0.07, -0.03]], black); return B;
  },
  moose() {
    const B = new Body(), coat = hex(0x33261c), dark = hex(0x201712), hump = hex(0x45352a), pale = hex(0x665a4a), horn = hex(0x725b3d), tip = hex(0x92805e);
    B.joint('body', null, 0, 1.42, 0).loft('body', [[0, 0.06, -1.05, 0.1, 0.14], [0, 0.06, -0.93, 0.25, 0.27], [0, 0.06, -0.55, 0.3, 0.32], [0, 0.03, -0.05, 0.33, 0.37], [0, 0.14, 0.32, 0.31, 0.48], [0, 0.24, 0.56, 0.24, 0.44], [0, 0.2, 0.82, 0.17, 0.28]], (t, up) => (up > 0.55 && t > 0.5 ? hump : up < -0.5 ? dark : coat), 11);
    B.joint('neck', 'body', 0, 0.2, 0.72).loft('neck', [[0, 0.02, -0.12, 0.2, 0.34], [0, 0.07, 0.12, 0.165, 0.25], [0, 0.12, 0.34, 0.13, 0.18]], (t, up) => (up > 0.4 ? hump : coat), 9);
    B.joint('head', 'neck', 0, 0.14, 0.33).loft('head', [[0, 0.02, -0.1, 0.13, 0.16], [0, 0.03, 0.08, 0.14, 0.155], [0, -0.05, 0.3, 0.1, 0.12], [0, -0.17, 0.5, 0.105, 0.14], [0, -0.27, 0.64, 0.13, 0.155], [0, -0.34, 0.73, 0.085, 0.1]], (t, up) => (t > 0.8 ? pale.map(c => c * 0.6) : coat), 9).loft('head', [[0, -0.13, 0.06, 0.05, 0.06], [0, -0.3, 0.06, 0.055, 0.06], [0, -0.44, 0.05, 0.012, 0.014]], dark, 6); eyes(B, 0.128, 0.05, 0.14, 0.026);
    for (const s of [-1, 1]) {
      const e = s < 0 ? 'eL' : 'eR'; B.joint(e, 'head', s * 0.1, 0.13, -0.05).loft(e, [[0, 0, 0, 0.035, 0.03], [s * 0.1, 0.05, -0.02, 0.05, 0.03], [s * 0.2, 0.08, -0.05, 0.008, 0.008]], hump, 6, V(0, 0, 1));
      // Antlers: a short beam that spreads into a broad palm with points along its edge.
      B.loft('head', [[s * 0.07, 0.15, 0.0, 0.05, 0.05], [s * 0.22, 0.19, 0.0, 0.05, 0.045], [s * 0.36, 0.24, -0.02, 0.09, 0.03], [s * 0.52, 0.32, -0.06, 0.17, 0.026], [s * 0.65, 0.42, -0.1, 0.16, 0.02], [s * 0.7, 0.48, -0.12, 0.07, 0.014]], (t) => (t > 0.85 ? tip : horn), 8, V(0, 0, 1));
      for (const [z, u, l] of [[0.24, 0.05, 0.2], [0.12, 0.62, 0.17], [-0.04, 0.72, 0.17], [-0.2, 0.7, 0.15], [-0.32, 0.55, 0.14]]) { const x = 0.38 + u * 0.42, y = 0.24 + u * 0.3; B.loft('head', [[s * x, y, z * 0.75 - 0.03, 0.035, 0.022], [s * (x + l * 0.45), y + l * 0.4, z * 0.9 - 0.03, 0.022, 0.018], [s * (x + l * 0.7), y + l * 0.85, z - 0.03, 0.004, 0.004]], tip, 5, V(0, 0, 1)); }
    }
    B.joint('tail', 'body', 0, 0.14, -1.04).loft('tail', [[0, 0, 0, 0.04, 0.04], [0, -0.13, -0.05, 0.02, 0.02]], dark, 5);
    legs(B, [['f', 0.17, -0.12, 0.52, 0.58, 0.71, 0.15, 0.02], ['b', 0.16, -0.06, -0.72, 0.6, 0.755, 0.17, -0.12]], t => (t > 0.65 ? dark : coat), t => (t > 0.95 ? EYE : t > 0.15 ? pale : dark)); return B;
  },
};
// Small animals are drawn a little larger than life, or they would be specks.
const DRAWN = { hare: 1.4, squirrel: 1.65, grouse: 1.4, jay: 1.7, fox: 1.12, marten: 1.4, wolverine: 1.05, moose: 1.04, duck: 1.35 }, models = {};
const model = kind => models[kind] || (models[kind] = (() => { const B = MAKE[kind](); return { B, geo: B.geometry() }; })());
function fur(show) {
  const m = brushed(new THREE.MeshLambertMaterial({ vertexColors: true }), 1.4), was = m.onBeforeCompile;
  m.onBeforeCompile = s => { was(s); s.uniforms.uShow = show; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uShow;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uShow < 0.995 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > uShow) discard;'); };
  m.customProgramCacheKey = () => 'fur'; return m;
}

// ---------- how they move ----------
// Joint angles by name, x unless given as a list. Positive x swings a foot back and a nose down.
const POSE = {
  hare(a, q, t) { const s = a.speed, u = q.ph, run = smooth(1.5, 5, s), moving = s > 0.2, h = Math.max(0, Math.sin(u)), k = moving ? lerp(0.45, 1, run) : 0, sit = a.state === 'sit' ? 1 : 0, look = a.state === 'still' ? 1 : 0;
    return { lift: moving ? h * lerp(0.07, 0.24, run) : -0.035 * sit, body: moving ? Math.cos(u) * -0.42 * k : -0.12 - 0.2 * look + 0.12 * sit, bL: Math.cos(u) * 1.15 * k + (moving ? 0 : -0.05), bR: Math.cos(u - 0.15) * 1.15 * k + (moving ? 0 : -0.05), fL: -Math.cos(u - 0.5) * 1.0 * k + 0.12 + 0.2 * look, fR: -Math.cos(u - 0.75) * 1.0 * k + 0.12 + 0.2 * look, head: (moving ? 0.35 * Math.cos(u) * k : 0) + (!moving && a.state === 'feed' ? 0.62 + 0.05 * Math.sin(t * 9) : 0.05 - 0.05 * look), ears: a.state === 'flee' || sit ? -0.95 : look ? 0.12 : -0.2 + 0.06 * Math.sin(t * 1.3) }; },
  squirrel(a, q, t) { const s = a.speed, u = q.ph, m = s > 0.2, h = Math.max(0, Math.sin(u)), up = a.up > 0.02, sit = !m && !up; return { lift: m && !up ? h * 0.07 : 0, body: up ? 0 : m ? Math.cos(u) * -0.35 : -0.75, bL: m ? Math.cos(u) * 0.9 : sit ? 0.75 : 0.5, bR: m ? Math.cos(u) * 0.9 : sit ? 0.75 : 0.5, fL: m ? -Math.cos(u) * 0.9 : sit ? -0.6 + 0.12 * Math.sin(t * 15) : -0.5, fR: m ? -Math.cos(u) * 0.9 : sit ? -0.6 + 0.12 * Math.sin(t * 15 + 1) : -0.5, head: sit ? 0.7 : 0, tail: m ? -0.75 : 0.1 + (a.state === 'tree' ? 0.35 * Math.sin(t * 17) * (Math.sin(t * 2.3) > 0 ? 1 : 0.1) : 0.05 * Math.sin(t * 2)) }; },
  grouse(a, q, t) { const fly = a.up > 0.05 || a.state === 'flee', u = q.ph, m = a.speed > 0.1 && !fly, sit = a.state === 'still'; return { lift: fly ? 0 : sit ? -0.045 : 0, body: fly ? -0.15 : sit ? -0.12 : 0, fL: fly ? 1.2 : m ? Math.sin(u) * 0.6 : 0, fR: fly ? 1.2 : m ? -Math.sin(u) * 0.6 : 0, head: fly ? 0.75 : m ? 0.12 * Math.sin(u * 2) : a.state === 'feed' ? Math.max(0, Math.sin(t * 1.7)) ** 3 * 1.5 : -0.05, tail: fly ? 0.1 : sit ? 0.1 : -0.25, fold: fly ? 1 : 0, beat: Math.sin(t * 58) * 0.85 }; },
  duck(a, q, t) { const fly = a.up > 0.05, u = t * 0.35 + a.id * 1.7, tip = a.state === 'feed' && a.speed < 0.1 && Math.sin(u) > 0.35 ? 1 : 0, look = a.state === 'still'; return { lift: fly ? 0 : tip ? 0.0 : -0.012 + 0.006 * Math.sin(t * 1.7), body: fly ? -0.1 : tip ? 1.2 + 0.08 * Math.sin(t * 7) : 0, head: fly ? 0.95 : tip ? 0.6 : look ? -0.22 : a.speed > 0.1 ? 0.08 * Math.sin(t * 6) : 0.1, tail: tip ? 0.25 * Math.sin(t * 15) : 0, fold: fly ? 1 : 0, beat: Math.sin(t * 40) * 0.8 }; },
  jay(a, q, t) { const fly = (a.up > 0.08 && a.state !== 'perch') || a.state === 'flee'; return { body: fly ? 0 : -0.45, head: fly ? 0 : 0.35 + (Math.sin(t * 0.9) > 0.3 ? 0.25 : 0), tail: fly ? 0 : 0.2, fL: fly ? 1.1 : 0.45, fR: fly ? 1.1 : 0.45, fold: fly ? 1 : 0, beat: Math.sin(t * 17) * 0.7 * smooth(-0.4, 0.5, Math.sin(t * 2.4)) + 0.12 }; },
  fox: (a, q, t) => trot(a, q, t, { low: a.state === 'take' ? 0.95 : 0.1, tail: a.speed > 4 ? 0.3 : 0.0 }), marten: (a, q, t) => ({ ...bound(a, q, t), tail: 0.1 }), wolverine: (a, q, t) => ({ ...trot(a, q, t, { low: 0.35, tail: 0.1 }) }),
  moose(a, q, t) { const p = trot(a, q, t, { low: 0, tail: 0.1 }), feed = a.state === 'feed' && a.speed < 0.1, tall = 0.5 + 0.5 * Math.sin(t * 0.21), e = a.ears || 0; p.neck = a.state === 'charge' ? 0.55 : feed ? lerp(0.95, -0.12, tall > 0.72 ? 1 : 0) : a.state === 'warn' ? 0.28 : 0.1; p.head = a.state === 'charge' ? 0.35 : feed ? 0.18 + 0.07 * Math.sin(t * 3.1) : a.state === 'warn' ? 0.3 : 0.05; if (a.state === 'rest' && a.speed < 0.1) { p.neck = 0.2; } p.eL = [0, -e * 0.9, e * 0.55]; p.eR = [0, e * 0.9, -e * 0.55]; return p; },
};
// Opposite feet together at a trot, and the two halves of the body gather and stretch at a run.
function trot(a, q, t, { low, tail }) {
  const s = a.speed, u = q.ph, m = s > 0.15, fast = smooth(4, 6.5, s), k = m ? lerp(0.42, 0.75, fast) : 0, one = f => Math.sin(u + f) * k, knee = f => Math.max(0, Math.cos(u + f)) * k * 1.7, fa = lerp(0, 0.4, fast), fb = lerp(Math.PI, 0.4 + 2.6, fast), fc = lerp(Math.PI, 0, fast), fd = lerp(0, 2.6, fast);
  return { lift: m ? Math.abs(Math.sin(u)) * 0.025 * lerp(1, 3, fast) : 0, body: fast * Math.cos(u) * 0.1, fL: one(fa), fLk: knee(fa), fR: one(fc), fRk: knee(fc), bL: one(fb), bLk: knee(fb) * 0.8, bR: one(fd), bRk: knee(fd) * 0.8, neck: low, head: low * 0.6 + (m ? 0.03 * Math.sin(u * 2) : 0), tail: tail + (m ? 0.05 * Math.sin(u) : 0) };
}
const bound = (a, q) => { const u = q.ph, m = a.speed > 0.2, c = m ? Math.cos(u) : 0; return { lift: m ? Math.max(0, Math.sin(u)) * 0.07 : 0, body: -0.3 * c, fL: -c * 0.85, fR: -Math.cos(u - 0.4) * 0.85 * (m ? 1 : 0), bL: c * 0.95, bR: c * 0.95, fLk: 0, fRk: 0, bLk: 0, bRk: 0, head: 0.25 * c + (a.state === 'take' ? 0.5 : 0) }; };
const STRIDE = { hare: 0.62, squirrel: 0.4, grouse: 0.2, jay: 1, fox: 0.62, marten: 0.5, wolverine: 0.7, moose: 1.9, duck: 1 };

// ---------- prints ----------
const CELLS = 4;
function prints() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N * CELLS; const x = c.getContext('2d');
  const at = (i, f) => { x.save(); x.beginPath(); x.rect((i % CELLS) * N, Math.floor(i / CELLS) * N, N, N); x.clip(); x.translate((i % CELLS + 0.5) * N, (Math.floor(i / CELLS) + 0.5) * N); f(); x.restore(); };
  const spot = (a, b, rx, ry, turn = 0, k = 1) => { x.save(); x.translate(a, b); x.rotate(turn); for (const [g, o] of [[1.35, 0.28], [1.12, 0.45], [0.9, 1]]) { x.globalAlpha = o * k; x.beginPath(); x.ellipse(0, 0, rx * g, ry * g, 0, 0, 7); x.fill(); } x.restore(); };
  x.fillStyle = '#fff';                                          // up in the picture is the way it went
  const paw = (a, b, r) => { spot(a, b + r * 0.4, r * 0.75, r * 0.6); for (const i of [-1.4, -0.5, 0.5, 1.4]) spot(a + i * r * 0.55, b - r * (0.75 - Math.abs(i) * 0.25), r * 0.3, r * 0.42); };
  at(0, () => { spot(-13, -24, 7, 17); spot(13, -26, 7, 17); spot(-4, 14, 5, 8); spot(4, 34, 5, 8); });
  at(1, () => { spot(-15, -10, 6, 10); spot(15, -10, 6, 10); spot(-8, 14, 4.5, 6); spot(8, 14, 4.5, 6); });
  at(2, () => { const toe = (a, b) => { for (const w of [-0.55, 0, 0.55]) { x.save(); x.translate(a, b); x.rotate(w); spot(0, -10, 2.8, 11); x.restore(); } spot(a, b + 6, 2.2, 6); }; toe(-7, 34); toe(7, 0); toe(-7, -32); });
  at(4, () => { paw(-3, 42, 9); paw(3, 14, 9); paw(-3, -14, 9); paw(3, -42, 9); });
  at(5, () => { paw(-11, 24, 8); paw(9, 16, 8); paw(-11, -34, 8); paw(9, -42, 8); });
  at(6, () => { paw(-13, 32, 12); paw(12, 6, 12); paw(-12, -28, 12); });
  at(7, () => { const hoof = (a, b) => { spot(a - 6, b, 5, 15, 0.12); spot(a + 6, b, 5, 15, -0.12); spot(a - 7, b + 20, 3, 4); spot(a + 7, b + 20, 3, 4); }; hoof(-15, 26); hoof(15, -30); });
  const drops = (n, wide, big) => { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const w = r() * 6.3, d = Math.sqrt(r()) * wide, k = 1.5 + r() * r() * big; spot(Math.cos(w) * d * 0.5, Math.sin(w) * d, k, k * (0.7 + r() * 0.8), r() * 3); } };
  at(8, () => drops(9, 52, 7)); at(9, () => drops(26, 46, 13));
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
const WIDE = [0.72, 0.5, 0.62, 0.3, 1.15, 0.85, 1.25, 1.75], MOST = 220;

export class Beasts {
  constructor(view) {
    this.v = view; this.shown = new Map(); this.light = newLight(); this.air = []; this.time = 0;
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cell = this.cell = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), ink = { value: new THREE.Color(0.02, 0.014, 0.008) }; g.setAttribute('aCell', cell); this.ink = ink;
    const m = new THREE.MeshLambertMaterial({ map: prints(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    m.onBeforeCompile = s => { s.uniforms.uInk = ink; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCell; varying vec2 vInk;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2((aCell.x + uv.x) / ${CELLS}.0, 1.0 - (aCell.y + 1.0 - uv.y) / ${CELLS}.0); vInk = aCell.zw;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vInk; uniform vec3 uInk;').replace('#include <map_fragment>', 'diffuseColor = vec4(mix(uInk, vec3(0.13, 0.008, 0.005), vInk.y), texture2D(map, vMapUv).a * vInk.x);'); };
    this.marks = new THREE.InstancedMesh(g, m, MOST); this.marks.count = 0; this.marks.frustumCulled = false; this.marks.renderOrder = 1; this.marks.receiveShadow = true; view.scene.add(this.marks); this.list = []; this.alpha = new WeakMap(); this.lies = new WeakMap();
    const wood = brushed(new THREE.MeshLambertMaterial({ color: 0x9a7c50 })), stone = brushed(new THREE.MeshLambertMaterial({ color: 0x6d6e66 }));
    this.arrow = new THREE.CylinderGeometry(0.012, 0.012, 0.72, 5); this.shaft = wood; this.ball = new THREE.IcosahedronGeometry(0.06, 1); this.stone = stone; this.spear = new THREE.CylinderGeometry(0.008, 0.024, 1.8, 6);
    this.lost = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.011, 0.5, 5).translate(0, 0.16, 0), brushed(new THREE.MeshLambertMaterial({ color: 0xa8603c })), 9); this.lost.count = 0; this.lost.castShadow = true; this.lost.frustumCulled = false; view.scene.add(this.lost);
  }
  forget() { for (const o of this.shown.values()) this.v.scene.remove(o.group); this.shown.clear(); for (const s of this.air) this.v.scene.remove(s.mesh); this.air = []; this.list = []; this.marks.count = 0; this.wait = 0; this.lostAs = null; }

  make(a) {
    const { B, geo } = model(a.kind === 'duck' && a.id % 2 ? 'drake' : a.kind), show = { value: 0 }, bones = B.skeleton(), mesh = new THREE.SkinnedMesh(geo, fur(show)), group = new THREE.Group();
    mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh); const line = outline(mesh, group, this.light); group.scale.setScalar(DRAWN[a.kind]); group.rotation.order = 'YXZ'; this.v.scene.add(group);
    const o = { a, group, mesh, line, show, J: Object.fromEntries(bones.map(b => [b.name, b])), rest: bones[0].position.y, ph: Math.random() * 6, pose: {}, x: a.x, z: a.z, y: undefined, dir: a.dir }; this.shown.set(a.id, o); return o;
  }
  frame(dt) {
    const v = this.v, g = v.g, b = g.beasts; if (!b) return; this.time += dt; this.light.ink.value.copy(v.person.light.ink.value).multiplyScalar(0.7);
    const live = new Set();
    for (const a of b.list) {
      const d = Math.hypot(a.x - g.p.x, a.z - g.p.z); if (d > 56) continue; live.add(a.id); const o = this.shown.get(a.id) || this.make(a); o.a = a;
      // Only what he can see is drawn, and it comes and goes softly.
      const s = g.sees ? g.sees(a.x, a.z) : 1, want = a.spotted ? smooth(a.kind === 'moose' ? 0.16 : 0.22, a.kind === 'moose' ? 0.34 : 0.45, s) : 0; o.show.value = clamp(o.show.value + clamp(want - o.show.value, -dt * 1.6, dt * (a.state === 'flee' ? 6 : 2.4)), 0, 1);
      o.group.visible = o.show.value > 0.01; o.mesh.castShadow = o.show.value > 0.5; o.line.visible = o.show.value > 0.85; if (!o.group.visible) { o.x = a.x; o.z = a.z; o.y = undefined; o.dir = a.dir; }
      this.pose(o, a, dt);
    }
    for (const [id, o] of this.shown) if (!live.has(id)) { o.show.value -= dt * 3; o.line.visible = false; if (o.show.value <= 0 || !b.list.some(q => q.id === id)) { v.scene.remove(o.group); o.mesh.material.dispose(); o.mesh.skeleton.dispose(); this.shown.delete(id); } }
    this.ground(dt); this.flying(dt);
  }
  pose(o, a, dt) {
    const g = this.v.g, k = 1 - Math.exp(-dt * 14), w = g.world, wing = 'wL' in o.J, tree = a.state === 'climb' && a.up > 0.02 || a.state === 'tree' || a.state === 'hide';
    o.x += (a.x - o.x) * (1 - Math.exp(-dt * 30)); o.z += (a.z - o.z) * (1 - Math.exp(-dt * 30)); if (Math.hypot(a.x - o.x, a.z - o.z) > 3) { o.x = a.x; o.z = a.z; }
    const land = Math.max(w.height(o.x, o.z), a.kind === 'moose' ? -0.7 : a.kind === 'duck' ? 0 : -0.05) + (g.season.snow || 0) * 0.5, y = land + (a.up || 0); o.y = o.y === undefined ? y : o.y + (y - o.y) * (1 - Math.exp(-dt * (a.up ? 25 : 12)));
    let turn = a.dir - o.dir; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); o.dir += turn * k; const f = POSE[a.kind](a, o, this.time + a.id); o.ph += (a.speed || 0) * dt / (STRIDE[a.kind] * lerp(1, a.kind === 'hare' ? 2.6 : 1.9, smooth(2, 6, a.speed || 0))) * 6.283 * (a.kind === 'moose' ? 0.8 : 1);
    // On a slope the body follows the land.
    const h = 0.4 * DRAWN[a.kind] * (a.kind === 'moose' ? 2 : 0.6), tilt = a.up > 0.05 || a.kind === 'duck' ? 0 : -Math.atan2(w.height(o.x + Math.sin(o.dir) * h, o.z + Math.cos(o.dir) * h) - w.height(o.x - Math.sin(o.dir) * h, o.z - Math.cos(o.dir) * h), 2 * h);
    o.tilt = (o.tilt || 0) + ((tree ? -1.45 : clamp(tilt, -0.6, 0.6)) - (o.tilt || 0)) * (1 - Math.exp(-dt * 7)); o.group.position.set(o.x, o.y, o.z); o.group.rotation.set(o.tilt, o.dir, 0);
    const P = o.pose, ease = 1 - Math.exp(-dt * (a.speed > 0.2 ? 24 : 9));
    for (const n in f) { const t = f[n]; if (Array.isArray(t)) { const p = P[n] ||= [0, 0, 0]; t.forEach((q, i) => (p[i] += (q - p[i]) * ease)); o.J[n].rotation.set(...p); } else { P[n] = P[n] === undefined ? t : P[n] + (t - P[n]) * ease; if (o.J[n]) o.J[n].rotation.x = P[n]; } }
    o.J.body.position.y = o.rest + (P.lift || 0);
    if (wing) for (const s of [-1, 1]) { const j = o.J[s < 0 ? 'wL' : 'wR'], fold = clamp(P.fold || 0, 0, 1); j.scale.set(lerp(0.16, 1, fold), 1, lerp(1.25, 1, fold)); j.rotation.set(0, s * lerp(0.35, 0, fold), s * lerp(-0.5, f.beat, fold)); }
  }
  // The prints nearest to him, as clear as the ground and the days have left them.
  ground(dt) {
    const g = this.v.g, w = g.world, p = g.p, T = g.beasts.tracks, last = T[T.length - 1], M = new THREE.Matrix4(), snow = g.season.snow > 0.015;
    if ((this.wait -= dt) < 0 || (last !== this.last && this.wait < 0.3)) {
      this.wait = 0.5; const near = []; for (const q of T) { const d = Math.hypot(q[1] - p.x, q[2] - p.z); if (d < 34) near.push([d, q]); } near.sort((a, b) => a[0] - b[0]);
      this.last = last; this.list = near.slice(0, MOST).map(n => n[1]); this.want = this.list.map(q => { const c = clear(g, q), was = this.alpha.get(q); if (c < 0.05) return 0; return was === undefined && (g.sees ? g.sees(q[1], q[2]) : 1) < 0.2 ? -1 : c * (q[7] ? 0.95 : snow ? 0.8 : 0.72); });
      const X1 = new THREE.Vector3(), Y1 = new THREE.Vector3(), Z1 = new THREE.Vector3();
      this.list.forEach((q, i) => {
        const [k, x, z, dir, , , , blood] = q, size = blood ? (blood === 2 ? 0.8 : k === 7 ? 0.9 : 0.6) : WIDE[k], e = 0.35, kept = this.lies.get(q); if (!kept) { const y = w.height(x, z); Y1.set(w.height(x - e, z) - w.height(x + e, z), 2 * e, w.height(x, z - e) - w.height(x, z + e)).normalize(); Z1.set(-Math.sin(dir), 0, -Math.cos(dir)); Z1.addScaledVector(Y1, -Z1.dot(Y1)).normalize(); X1.crossVectors(Y1, Z1);
        M.makeBasis(X1.multiplyScalar(size), Y1, Z1.multiplyScalar(size)).setPosition(x, y + 0.035, z); this.lies.set(q, M.toArray()); } else M.fromArray(kept);      // the land never moves, so each is worked out once
        this.marks.setMatrixAt(i, M); const c = blood ? 7 + blood : k; this.cell.setXYZW(i, c % CELLS, Math.floor(c / CELLS), this.alpha.get(q) || 0, blood ? 1 : 0);
      }); this.marks.instanceMatrix.needsUpdate = true;
    }
    this.marks.count = this.list.length; this.ink.value.setRGB(...(snow ? [0.2, 0.23, 0.28] : [0.016, 0.011, 0.006]));
    this.list.forEach((q, i) => { let a = this.alpha.get(q); const t = this.want[i]; if (t < 0) { this.cell.setZ(i, 0); return; } a = (a || 0) + (t - (a || 0)) * (1 - Math.exp(-dt * 1.6)); this.alpha.set(q, a); this.cell.setZ(i, a); }); this.cell.needsUpdate = true;
    const L = g.beasts.lost || []; if (L !== this.lostAs) { this.lostAs = L; const e = new THREE.Euler(), q = new THREE.Quaternion(); L.slice(-9).forEach((l, i) => { M.compose(V(l.x, w.height(l.x, l.z) + 0.02, l.z), q.setFromEuler(e.set(-1.15, l.dir, 0, 'YXZ')), V(1, 1, 1)); this.lost.setMatrixAt(i, M); }); this.lost.count = Math.min(9, L.length); this.lost.instanceMatrix.needsUpdate = true; }
  }
  // A stone or an arrow on its way.
  shot({ arm, from, to }) {
    const w = this.v.g.world, thrown = arm === 'spear' || arm === 'bow', mesh = new THREE.Mesh(arm === 'bow' ? this.arrow : arm === 'spear' ? this.spear : this.ball, thrown ? this.shaft : this.stone); if (arm === 'sling') mesh.scale.setScalar(0.5); mesh.castShadow = true;
    const a = V(from.x, w.height(from.x, from.z) + 1.55, from.z), b = V(to.x, w.height(to.x, to.z) + (to.up || 0) + 0.1, to.z), d = a.distanceTo(b); this.v.scene.add(mesh); this.air.push({ mesh, a, b, t: 0, long: Math.max(0.09, d / (arm === 'bow' ? 38 : arm === 'sling' ? 30 : 16)), arc: arm === 'bow' || arm === 'sling' ? d * 0.012 : d * 0.09, thrown, stay: 0.5 });
  }
  flying(dt) {
    for (const s of this.air) { s.t += dt; const u = Math.min(1, s.t / s.long), at = V().lerpVectors(s.a, s.b, u); at.y += Math.sin(Math.PI * u) * s.arc; if (s.thrown && u < 1) s.mesh.quaternion.setFromUnitVectors(V(0, 1, 0), V().subVectors(s.b, s.a).setY(s.b.y - s.a.y + Math.cos(Math.PI * u) * s.arc * 3).normalize()); s.mesh.position.copy(at); if (s.t > s.long + s.stay) { this.v.scene.remove(s.mesh); s.done = true; } }
    if (this.air.some(s => s.done)) this.air = this.air.filter(s => !s.done);
  }
  // What the pointer is on: an animal he can see, or the clearest prints at that spot.
  pick(px, py, at) {
    const v = this.v, out = [], scale = innerWidth / v.zoom;
    for (const o of this.shown.values()) { if (o.show.value < 0.5) continue; const big = o.a.kind === 'moose', s = v.toScreen(o.x, o.y + (big ? 1.2 : 0.18), o.z), r = Math.max(13, scale * (big ? 1.35 : 0.42)), d = Math.hypot(s.x - px, s.y - py); if (d < r) out.push([d - 100, o.a]); }
    let best = null; this.list.forEach(q => { const d = Math.hypot(q[1] - at.x, q[2] - at.z), a = this.alpha.get(q) || 0; if (a < 0.07 || d > Math.max(0.55, WIDE[q[0]] * 0.55)) return; const s = d - a * 0.4 - (q[7] ? 0.3 : 0); if (!best || s < best[0]) best = [s, q]; }); if (best) out.push(best);
    return out.sort((a, b) => a[0] - b[0]).slice(0, 2).map(o => o[1]);
  }
}

// A dead moose on its side, for props.js. It gets smaller and redder as it is cut up.
export function carcass(t) {
  const { B, geo } = model('moose'), bones = B.skeleton(), J = Object.fromEntries(bones.map(b => [b.name, b])), g = new THREE.Group();
  Object.entries({ fL: 0.5, fR: 0.15, bL: -0.35, bR: -0.1, fLk: 0.6, fRk: 0.3, bLk: 0.4, bRk: 0.2, neck: 0.35, head: 0.25 }).forEach(([n, a]) => (J[n].rotation.x = a)); bones[0].updateMatrixWorld(true);
  const flat = geo.clone(), p = flat.attributes.position, c = flat.attributes.color, q = V(), gone = 1 - t.left / 8, red = hex(0x47190f), rib = hex(0x6e5644);
  const all = B.bones.map((b, i) => bones[i].matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(-b.wx, -b.wy, -b.wz)));
  for (let i = 0; i < p.count; i++) { const n = B.bones[B.b[i]].name, bodyish = n === 'body', x0 = p.getX(i), z0 = p.getZ(i); q.fromBufferAttribute(p, i).applyMatrix4(all[B.b[i]]); if (bodyish || /^[fb]/.test(n)) { const cut = gone * (bodyish ? 0.45 : 0.3); q.y = lerp(q.y, 1.3, cut * 0.6); if (x0 > (0.36 - gone * 0.5) && gone > 0.05) { const s = Math.sin(z0 * 22) > 0.2 && bodyish ? rib : red; c.setXYZ(i, ...s); } } p.setXYZ(i, q.x, q.y, q.z); }
  flat.deleteAttribute('skinIndex'); flat.deleteAttribute('skinWeight'); flat.computeVertexNormals(); const m = new THREE.Mesh(flat, brushed(new THREE.MeshLambertMaterial({ vertexColors: true }), 1.4)); m.castShadow = m.receiveShadow = true;
  m.rotation.z = Math.PI / 2; m.position.set(1.42, 0.3, 0); const h = new THREE.Group(); h.add(m); h.rotation.y = t.rot || 0; g.add(h); return g;
}
