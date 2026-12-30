// Winter clothes as they look on him. Every piece is shaped on the body as it was built and bends with his joints.
// Measured like DETAIL in figure.js: x to his left, y up from the soles, z forward, in metres.
import * as THREE from 'three';
import { WEAR, flatPaint } from './figure.js';

const hex = c => new THREE.Color(c).toArray();
const HAIR = hex(0x5d4a37), PALE = hex(0xa8967a), HIDE = hex(0x745b3e), SEAM = hex(0x4c3826), BONE = hex(0xb5a986), WOOL = hex(0x5b6650), WOOL2 = hex(0x47513f), COAT = hex(0x474c4b), COAT2 = hex(0x33383a);
const { cos, sin, PI, abs, sign } = Math, mix = (a, b, k) => a + (b - a) * k, on = name => () => [[name, 1]];
const blend = (a, b, k) => [[a, 1 - k], [b, k]], step = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// Collects points, faces, colours and which joints carry each point. hold(x, y, z) names the joints and their shares.
class Shape {
  constructor(bones) { this.bones = bones; this.p = []; this.c = []; this.i = []; this.s = []; this.w = []; }
  point(p, tone, hold) {
    this.p.push(...p); this.c.push(...tone); const h = hold(...p).filter(q => q[1] > 0.001).slice(0, 4), all = h.reduce((n, q) => n + q[1], 0);
    for (let k = 0; k < 4; k++) { this.s.push(h[k] ? this.bones.indexOf(h[k][0]) : 0); this.w.push(h[k] ? h[k][1] / all : 0); }
    return this.p.length / 3 - 1;
  }
  // Adds faces, all turned to look away from the inside. from(i) is a place on the inner side of point i.
  face(list, from) {
    const at = i => new THREE.Vector3().fromArray(this.p, i * 3), out = list.reduce((n, [a, b, c]) => { const A = at(a); return n + at(b).sub(A).cross(at(c).sub(A)).dot(A.sub(new THREE.Vector3(...from(a)))); }, 0);
    for (const [a, b, c] of list) this.i.push(...(out < 0 ? [a, c, b] : [a, b, c]));
  }
  // Rings of points joined one to the next. ends closes the first and last ring; 
  loft(rings, tone, hold, { ends = [false, false] } = {}) {
    const N = rings[0].length, tint = (j, k) => (typeof tone === 'function' ? tone(j, k) : tone), at = rings.map((r, j) => r.map((p, k) => this.point(p, tint(j, k), hold)));
    const mid = rings.map(r => [0, 1, 2].map(a => r.reduce((n, p) => n + p[a], 0) / N)), side = [];
    for (let j = 0; j + 1 < at.length; j++) for (let k = 0; k < N; k++) { const m = (k + 1) % N; side.push([at[j][k], at[j][m], at[j + 1][m]], [at[j][k], at[j + 1][m], at[j + 1][k]]); }
    this.face(side, i => mid[Math.min(mid.length - 1, Math.floor((i - at[0][0]) / N))]);
    [0, 1].forEach(e => { if (!ends[e]) return; const j = e ? rings.length - 1 : 0, c = this.point(mid[j], tint(j, 0), hold); this.face(at[j].map((v, k) => [c, v, at[j][(k + 1) % N]]), () => mid[e ? j - 1 : 1]); });
    return this;
  }
  // A band of fur along a line of { p, out, side }: shaggy at both edges, light at the tips.
  trim(line, wide, high, hold, { closed = true, tones = [HAIR, PALE] } = {}) {
    const rings = line.map(({ p, out, side }, i) => { const a = i % 2 ? 1.45 : 0.7, b = i % 2 ? 0.7 : 1.45, add = (s, o) => p.map((v, k) => v + side[k] * s + out[k] * o); return [add(-wide * a, high * 0.1), add(-wide * 0.2, high * (i % 2 ? 1.2 : 0.85)), add(wide * b, high * 0.35), add(0, -high * 0.6)]; });
    if (closed) rings.push(rings[0]);
    return this.loft(rings, (j, k) => tones[k === 1 ? 0 : (j + k) % 2 ? 1 : 0], hold, { ends: [!closed, !closed] });
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.s, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.w, 4)); g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}
// A flat ring at height y, a little squared for a body. bulge 2 is round.
const ring = (x, y, z, rx, rz, n = 16, bulge = 2) => Array.from({ length: n }, (_, k) => { const a = -k / n * 2 * PI, c = cos(a), s = sin(a), e = 2 / bulge; return [x + rx * sign(c) * abs(c) ** e, y, z + rz * sign(s) * abs(s) ** e]; });
// The line for a trim round a ring lying level.
const hoop = (x, y, z, rx, rz, n, bulge) => ring(x, y, z, rx, rz, n, bulge).map(p => { const v = [(p[0] - x) / rx ** 2, 0, (p[2] - z) / rz ** 2], l = Math.hypot(...v); return { p, out: v.map(q => q / l), side: [0, -1, 0] }; });

function mittens(S, wool) {
  for (const s of [1, -1]) {
    const x = s * 0.250, hold = on(s > 0 ? 'hand_L' : 'hand_R'), main = wool ? WOOL : HIDE;
    S.loft([[0.945, 0.059, 0.060, 0.004], [0.895, 0.058, 0.059, 0.006], [0.868, 0.043, 0.052, 0.012], [0.82, 0.042, 0.058, 0.014], [0.765, 0.040, 0.054, 0.014], [0.715, 0.035, 0.044, 0.014], [0.692, 0.022, 0.028, 0.014]].map(([y, a, b, z]) => ring(x, y, z, a, b, 14)), j => (wool && j < 2 ? WOOL2 : !wool && j === 2 ? SEAM : main), hold, { ends: [true, true] });
    S.loft([[0.852, 0.05, 0.02], [0.826, 0.074, 0.024], [0.788, 0.082, 0.022], [0.766, 0.082, 0.012]].map(([y, z, r]) => ring(x - s * 0.012, y, z, r, r, 8)), main, hold, { ends: [true, true] });
    if (!wool) S.trim(hoop(x, 0.925, 0.005, 0.061, 0.062, 18), 0.02, 0.017, hold);
  }
}

// The hood: fur side out, a pale ruff round the face, and a skirt that lies on the shoulders.
function hood(S) {
  const C = [0, 1.776, -0.012], R = [0.110, 0.138, 0.130], N = 18, hold = on('head'), rows = 7, last = 1.92;
  const spot = (t, a, k = 1) => [C[0] + R[0] * k * sin(t) * cos(a), C[1] + R[1] * k * sin(t) * sin(a), C[2] - R[2] * k * cos(t)];
  S.loft(Array.from({ length: rows }, (_, j) => Array.from({ length: N }, (_, k) => spot(mix(0.22, last, j / (rows - 1)), k / N * 2 * PI, 1 + 0.028 * ((j + k) % 2)))), (j, k) => ((j * 2 + k) % 5 ? HAIR : HAIR.map((c, i) => mix(c, PALE[i], 0.35))), hold, { ends: [true, false] });
  S.trim(Array.from({ length: 22 }, (_, k) => { const a = k / 22 * 2 * PI, out = [cos(a), sin(a), 0.1]; return { p: spot(last, a, 0.985), out, side: [0, 0, 1] }; }), 0.021, 0.03, hold, { tones: [PALE.map(c => c * 0.8), PALE] });
  const neck = (x, y) => blend('torso', 'head', step(1.52, 1.65, y));
  S.loft([[1.680, 0.092, 0.088, -0.018], [1.630, 0.100, 0.100, -0.012], [1.595, 0.114, 0.110, -0.012], [1.568, 0.150, 0.126, -0.012], [1.535, 0.196, 0.146, -0.010]].map(([y, a, b, z]) => ring(0, y, z, a, b, N, 2.2)), HAIR, neck);
  S.trim(hoop(0, 1.533, -0.010, 0.196, 0.146, 28, 2.2), 0.016, 0.012, on('torso'));
}

/** A hat or hair pressed flat enough to go under the hood. hair: what grows in front of the ears stays as it is. */
export function tucked(geo, hair) {
  const g = geo.clone(), P = g.attributes.position, C = [0, 1.776, -0.012], R = [0.110, 0.138, 0.130];
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const front = z > 0.03; if (hair && front && !(abs(x) > 0.05 && y > 1.53 && y < 1.66)) continue;
    if (y > 1.66) { const d = [(x - C[0]) / R[0], (y - C[1]) / R[1], front ? 0 : (z - C[2]) / R[2]], l = Math.hypot(...d), k = Math.min(1, 0.9 / l); x = C[0] + (x - C[0]) * k; y = C[1] + (y - C[1]) * k; z = front ? Math.min(z, 0.105) : C[2] + (z - C[2]) * k; }
    else if (y > 1.55) { const k = Math.min(1, 0.9 / Math.hypot(x / 0.09, (z + 0.016) / 0.086)); x *= k; z = -0.016 + (z + 0.016) * k; }
    P.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}

// The vest: hide outside and fur inside, so the fur shows where it is cut: neck, arms, front and hem.
function vest(S, cloth, coat) {
  const rows = [[0.872, 0.224, 0.176, -0.006], [0.93, 0.220, 0.174, -0.006], [1.05, 0.203, 0.162, 0.002], [1.18, 0.193, 0.152, 0.008], [1.3, 0.206, 0.158, 0.006], [1.39, 0.206, 0.152, -0.002], [1.455, 0.202, 0.140, -0.010], [1.515, 0.178, 0.120, -0.014], [1.56, 0.126, 0.102, -0.014], [1.592, 0.088, 0.086, -0.012]], N = 24, B = 2.6;
  // Not every chest and belly is the Builder's: the front goes out as far as the jacket under it needs.
  { const P = coat.attributes.position; for (const r of rows) if (r[0] < 1.5) { let z = 0; for (let i = 0; i < P.count; i++) if (abs(P.getX(i)) < 0.12 && abs(P.getY(i) - r[0]) < 0.06) z = Math.max(z, P.getZ(i)); const d = (z + 0.014 - r[2] - r[3]) / 2; if (d > 0) { r[2] += d; r[3] += d; } } }
  const at = y => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < y) i++; const a = rows[i], b = rows[i + 1], k = (y - a[0]) / (b[0] - a[0]); return a.map((v, q) => mix(v, b[q], k)); };
  // Close rings round the seat, so that the hide bends with the jacket under it when he kneels, and a little more room there.
  const loose = y => 0.022 * step(0.8, 0.95, y) * (1 - step(0.98, 1.16, y));
  S.loft([...rows, ...[0.9, 0.96, 0.99, 1.02, 1.08, 1.11, 1.14].map(at)].sort((a, b) => b[0] - a[0]).map(([y, a, b, z]) => ring(0, y, z, a, b, N, B).map(p => (p[2] < z ? [p[0], p[1], p[2] - loose(y) * (z - p[2]) / b] : p))), HIDE, cloth);
  S.trim(hoop(0, 0.878, -0.006, 0.225, 0.177, 40, B), 0.02, 0.014, cloth); S.trim(hoop(0, 1.585, -0.012, 0.096, 0.092, 22, B), 0.022, 0.024, on('torso'));
  const down = Array.from({ length: 27 }, (_, i) => { const y = mix(1.555, 0.885, i / 26), r = at(y); return { p: [0, y, r[3] + r[2]], out: [0, 0.05, 1], side: [1, 0, 0] }; }); S.trim(down, 0.02, 0.012, cloth, { closed: false });
  for (const y of [1.34, 1.2, 1.06]) { const r = at(y), z = r[3] + r[2] + 0.014; S.loft([-0.036, -0.03, 0.03, 0.036].map((x, j) => { const q = j % 3 ? 0.0085 : 0.004; return Array.from({ length: 6 }, (_, k) => [x, y + q * cos(k / 6 * 2 * PI), z + q * sin(k / 6 * 2 * PI)]); }), BONE, cloth, { ends: [true, true] }); }
  for (const s of [1, -1]) { const arm = s > 0 ? 'upper_arm_L' : 'upper_arm_R'; S.trim(Array.from({ length: 20 }, (_, k) => { const a = -s * k / 20 * 2 * PI, u = cos(a), v = sin(a); return { p: [s * (0.198 - 0.020 * u), 1.44 + 0.092 * u, -0.010 + 0.086 * v], out: [s * 0.1, u, v], side: [s, 0.12 * u, 0] }; }), 0.018, 0.014, () => blend('torso', arm, 0.45)); }
}

const liners = S => { for (const s of [1, -1]) S.trim(hoop(s * 0.104, 0.098, -0.010, 0.066, 0.070, 22), 0.026, 0.017, on(s > 0 ? 'shin_L' : 'shin_R')); };

// The robe is eight furs sewn edge to edge. Each keeps its own shade.
const patch = (j, k) => { const d = 0.75 + 0.5 * (((j >> 1) * 5 + (k >> 2) * 3) % 4) / 3; return HAIR.map((c, i) => mix(c, PALE[i], 0.22) * d); };
// An open sheet with some thickness: out along one side and back along the other.
const sheet = (S, rows, hold) => { const both = rows.map(({ outer, inner }) => [...outer, ...[...inner].reverse()]), N = rows[0].outer.length; S.loft(both, (j, k) => (k < N ? patch(j, k) : HIDE), hold, { ends: [true, true] }); };
// Round his shoulders as he sits, open in front.
function shawl(S) {
  const arc = (y, rx, rz, z, gap, n = 21) => Array.from({ length: n }, (_, k) => { const a = mix(gap, 2 * PI - gap, k / (n - 1)), w = 1 + 0.018 * (k % 2); return [rx * w * sin(a), y, z + rz * w * cos(a)]; });
  const rows = [[1.585, 0.115, 0.1, -0.01, 0.75], [1.54, 0.21, 0.15, -0.005, 0.62], [1.475, 0.325, 0.2, 0.01, 0.6], [1.35, 0.365, 0.25, 0.02, 0.66], [1.15, 0.37, 0.265, 0, 0.78], [0.98, 0.385, 0.28, -0.02, 0.88], [0.82, 0.41, 0.3, -0.03, 0.95]];
  sheet(S, rows.map(([y, a, b, z, gap]) => ({ outer: arc(y, a, b, z, gap), inner: arc(y, a - 0.022, b - 0.022, z, gap) })), on('torso'));
  const [y, a, b, z, gap] = rows[0]; S.trim(arc(y, a, b, z, gap).map(p => ({ p, out: [p[0] / 0.13, 0.5, (p[2] - z) / 0.13], side: [0, -1, 0] })), 0.024, 0.018, on('torso'), { closed: false });
}
// Over him as he lies on his back, from the chest to below the feet, down to the ground on both sides.
function cover(S) {
  const leg = (part, x) => blend(part + '_R', part + '_L', step(-0.12, 0.12, x));
  const hold = (x, y) => { const mixed = (a, b, k) => [...a.map(q => [q[0], q[1] * (1 - k)]), ...b.map(q => [q[0], q[1] * k])];
    return y > 1.02 ? [['torso', 1]] : y > 0.9 ? blend('hips', 'torso', step(0.9, 1.02, y)) : y > 0.78 ? mixed(leg('thigh', x), [['hips', 1]], step(0.78, 0.9, y)) : y > 0.42 && y < 0.58 ? mixed(leg('shin', x), leg('thigh', x), step(0.42, 0.58, y)) : leg(y > 0.5 ? 'thigh' : 'shin', x); };
  const arch = (y, rx, top, back, n = 21) => Array.from({ length: n }, (_, k) => { const a = mix(-PI / 2, PI / 2, k / (n - 1)), s = sin(a), c = cos(a); return [rx * sign(s) * abs(s) ** 0.8, y, back + (top - back) * c ** 0.55 * (1 + 0.012 * (k % 2))]; });
  const rows = [[1.42, 0.4, 0.2], [1.3, 0.4, 0.22], [1.12, 0.39, 0.215], [0.96, 0.38, 0.2], [0.82, 0.36, 0.19], [0.68, 0.34, 0.17], [0.55, 0.32, 0.155], [0.45, 0.31, 0.15], [0.3, 0.32, 0.16], [0.1, 0.32, 0.2], [-0.05, 0.3, 0.18], [-0.1, 0.27, 0.02]];
  sheet(S, rows.map(([y, a, t]) => ({ outer: arch(y, a, t, -0.12), inner: arch(y, a - 0.024, t - 0.024, -0.12) })), hold);
  S.trim(arch(1.43, 0.4, 0.2, -0.12).map(p => ({ p, out: [p[0] / 0.4, 0, 0.8], side: [0, -1, 0] })), 0.035, 0.018, hold, { closed: false });
}

// The winter parka: the jacket's own shape made thicker all over, so it bends where the jacket does, with a skirt to mid thigh, stitched rows and a fur collar.
function parka(S, cloth, coat) {
  const P = coat.attributes.position, N = coat.attributes.normal, I = coat.attributes.skinIndex, W = coat.attributes.skinWeight, from = S.p.length / 3, sum = {}, key = i => [0, 1, 2].map(a => Math.round(P.array[i * 3 + a] * 2000)).join();
  for (let i = 0; i < P.count; i++) { const v = sum[key(i)] ||= [0, 0, 0]; v[0] += N.getX(i); v[1] += N.getY(i); v[2] += N.getZ(i); }        // one direction for each spot, so no seam opens
  for (let i = 0; i < P.count; i++) {
    const v = sum[key(i)], l = Math.hypot(...v) || 1, x = P.getX(i), y = P.getY(i), z = P.getZ(i), out = abs(x) > 0.2 ? 0.02 : 0.026;
    S.p.push(x + v[0] / l * out, y + v[1] / l * out, z + v[2] / l * out); S.c.push(...(abs(x) > 0.2 && y < 0.99 ? COAT2 : COAT)); for (let k = 0; k < 4; k++) { S.s.push(I.getComponent(i, k)); S.w.push(W.getComponent(i, k)); }
  }
  const list = coat.index ? [...coat.index.array] : Array.from({ length: P.count }, (_, i) => i); for (const i of list) S.i.push(from + i);
  const leg = (x, y) => { const k = step(0.96, 0.8, y); return [['hips', 1 - k * 0.85], ['thigh_L', k * 0.85 * step(-0.1, 0.1, x)], ['thigh_R', k * 0.85 * step(0.1, -0.1, x)]]; }, skirt = [[1.0, 0.205, 0.168], [0.93, 0.215, 0.176], [0.86, 0.222, 0.182], [0.79, 0.228, 0.186], [0.735, 0.23, 0.188], [0.725, 0.216, 0.174]];
  S.loft(skirt.map(([y, a, b]) => ring(0, y, 0.002, a, b, 24, 2.5)), j => (j > 3 ? COAT2 : COAT), (x, y, z) => (y > 0.97 ? cloth(x, y, z) : leg(x, y)));
  // The flap over the zip, laid down the middle of the front from the collar to the hem.
  const front = y => { let z = 0; for (let i = 0; i < P.count; i++) if (abs(P.getX(i)) < 0.07 && abs(P.getY(i) - y) < 0.05) z = Math.max(z, P.getZ(i)); return z + 0.028; };
  const down = []; for (let y = 1.47; y > 0.99; y -= 0.06) down.push([0, y, front(y)]); for (const [y, , d] of skirt.slice(1, 5)) down.push([0, y, d + 0.004]);
  S.loft(down.map(([x, y, z]) => [[x - 0.024, y, z - 0.012], [x - 0.02, y, z + 0.008], [x + 0.02, y, z + 0.008], [x + 0.024, y, z - 0.012]]), COAT2, (x, y, z) => (y > 0.97 ? cloth(x, y, z) : leg(x, y)), { ends: [true, true] });
  S.trim(hoop(0, 1.545, -0.004, 0.122, 0.11, 24, 2.2), 0.036, 0.042, on('torso'), { tones: [PALE.map(c => c * 0.8), PALE] });
}

const PIECES = { parka, mitts: S => mittens(S, true), furmitts: S => mittens(S, false), hood, vest, liners, shawl, cover };

const LOOKS = { hood: WEAR.fur, shawl: WEAR.robe, cover: WEAR.robe };

/** All the pieces, ready to be shown and hidden. add(geo, paint) puts one on him and returns its meshes; coat is the jacket's geometry. */
export function wornClothes(bones, coat, light, add) {
  const names = bones.map(b => b.name), P = coat.attributes.position, I = coat.attributes.skinIndex, W = coat.attributes.skinWeight, trunk = [];
  for (let i = 0; i < P.count; i++) { const h = [0, 1, 2, 3].map(k => [names[I.getComponent(i, k)], W.getComponent(i, k)]).filter(q => q[1] > 0 && !/arm|hand/.test(q[0])); if (h.reduce((n, q) => n + q[1], 0) > 0.6) trunk.push([P.getX(i), P.getY(i), P.getZ(i), h]); }
  // Cloth over the trunk moves with the jacket under it: shares taken from the nearest few points.
  const cloth = (x, y, z) => { const near = trunk.map(q => [Math.hypot(q[0] - x, q[1] - y, q[2] - z), q[3]]).sort((a, b) => a[0] - b[0]).slice(0, 4), sum = {}; for (const [d, h] of near) for (const [n, w] of h) sum[n] = (sum[n] || 0) + w / (d + 0.01); return Object.entries(sum).sort((a, b) => b[1] - a[1]); };
  const made = {};
  return (id, show, wet = 0) => {
    if (!show && !made[id]) return;
    if (!made[id]) { const S = new Shape(names), paint = flatPaint([1, 1, 1], light, LOOKS[id]); paint.vertexColors = true; PIECES[id](S, cloth, coat); made[id] = { paint, meshes: add(S.geometry(), paint) }; }
    const m = made[id]; for (const o of m.meshes) o.visible = show; m.paint.color.setScalar(1 - 0.42 * Math.min(1, wet));
  };
}
