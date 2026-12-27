// Shapes for the places in places.js: the beaver's work, burnt timber, the trapper's cabin, the bog and the cliff.
// Every one is wood, earth, stone or iron in the three-tone paint of src/paint.js. Metres, with y up; each stands on y = 0.
import * as THREE from 'three';
import { Builder, tube, V, logGeo, endGeo, rockGeo } from './models.js';
import { rng, smooth, lerp } from './rng.js';

/** The surfaces these add to those in models.js: which picture the paint follows, and which paint. */
export const placeSurfaces = map => ({
  char: { map: map.wood_dead, paint: 'char' }, old: { map: map.wood_dead, paint: 'old' }, peeled: { map: map.wood_dead, paint: 'peeled' }, mud: { map: map.duff, paint: 'mud' }, sod: { map: map.moss, paint: 'sod' }, peat: { map: map.moss, paint: 'peat' },
  rust: { map: map.rock, paint: 'rust' }, tin: { map: map.rock, paint: 'tin' }, flint: { map: map.rock, paint: 'flint' }, slate: { map: map.rock, paint: 'slate' }, dust: { map: map.duff, paint: 'dust' },
});

// ---------- simple shapes ----------
const stick = (b, from, to, R, sides = 4, sag = 0, shade = 1) => { const mid = from.clone().lerp(to, 0.5); mid.y -= sag; tube(b, sag ? [from, mid, to] : [from, to], sag ? [R, R * 0.9, R * 0.7] : [R, R * 0.7], sides, [shade * 0.9, shade], 0.7); };
// Broken stone and split boards: a slab with an uneven outline and flat sides. w, h, d: its size. inset: how much smaller the top is.
function slab(b, r, x, y, z, w, h, d, { turn = 0, n = 7, inset = 0.88, rough = 0.18, tip = 0, lean = 0, shade = 1 } = {}) {
  const c = Math.cos(turn), s = Math.sin(turn), low = [], high = [], board = n === 4, at = (u, v, q) => { const uu = u * Math.cos(lean) + v * Math.sin(lean), vv = v * Math.cos(lean) - u * Math.sin(lean), ww = q; return V(x + uu * c + ww * s, y + vv + ww * tip, z - uu * s + ww * c); };
  for (let k = 0; k < n; k++) {
    const a = (k + (n === 4 ? 0.5 : r() * 0.5)) / n * 6.2832, e = 1 - r() * rough, m = n === 4 ? 1.414 : 1, u = Math.cos(a) * w / 2 * e * m, v = Math.sin(a) * d / 2 * e * m;
    low.push(at(u, 0, v)); high.push(at(u * inset, h * (1 - r() * rough * 0.6), v * inset));
  }
  const face = (p, u) => { const q = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(), i = p.map((o, k) => b.vert(o, q, u[k], shade)); for (let k = 2; k < i.length; k++) b.i.push(i[0], i[k - 1], i[k]); };
  for (let k = 0; k < n; k++) { const m = (k + 1) % n, l = low[k].distanceTo(low[m]); face([low[k], high[k], high[m], low[m]], board ? [[0, 0], [h, 0], [h, l * 0.4], [0, l * 0.4]] : [[k * 0.37, 0], [k * 0.37, h * 0.6], [k * 0.37 + l * 0.6, h * 0.6], [k * 0.37 + l * 0.6, 0]]); }
  face([...high].reverse(), [...high].reverse().map(o => (board ? [((o.x - x) * s + (o.z - z) * c) * 1.6 + x * 3.1 + z * 7.3, ((o.x - x) * c - (o.z - z) * s) * 0.35 + z * 2.7] : [o.x * 0.13, o.z * 0.13])));
}
// A rounded heap, lumpy, its foot going below the ground.
function heap(b, r, R, H, { long = 1, foot = 0.3, lumps = 0.12, rings = 5, sides = 14, pic = 0.35 } = {}) {
  const k0 = r() * 9, k1 = r() * 9, P = [], N = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) {
    const a = i / sides * 6.2832, q = j / rings, e = Math.sin(q * 1.5708), l = 1 + lumps * (Math.sin(a * 3 + k0) + 0.7 * Math.sin(a * 5 + k1 + q * 4));
    P.push(V(Math.cos(a) * R * long * e * l, H * Math.cos(q * 1.5708) * (1 + lumps * Math.sin(a * 2 + k1) * q) - (j === rings ? foot : 0), Math.sin(a) * R * e * l));
  }
  const g = new THREE.BufferGeometry(), idx = [], w = sides + 1; for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap(p => [p.x, p.y, p.z]), 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) N.push(V(n.getX(i), n.getY(i), n.getZ(i)));
  for (let j = 0; j <= rings; j++) { N[j * w].add(N[j * w + sides]).normalize(); N[j * w + sides].copy(N[j * w]); }
  const base = b.p.length / 3; P.forEach((p, i) => b.vert(p, N[i].lengthSq() < 0.01 ? V(0, 1, 0) : N[i], [p.x * pic, p.z * pic + p.y * pic], 1)); idx.forEach(i => b.i.push(base + i));
}
const join = (b, g, m) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color, q = V(0, 0, 0), k = V(0, 0, 0), turn = new THREE.Matrix3().getNormalMatrix(m), base = b.p.length / 3; for (let i = 0; i < p.count; i++) b.vert(q.fromBufferAttribute(p, i).applyMatrix4(m), k.fromBufferAttribute(n, i).applyMatrix3(turn).normalize(), [u.getX(i), u.getY(i)], c ? c.getX(i) : 1); if (g.index) for (const i of g.index.array) b.i.push(base + i); else for (let i = 0; i < p.count; i++) b.i.push(base + i); };
const bead = (b, c, s, tall = 1, shade = 1) => { const v = [V(s, 0, 0), V(0, 0, s), V(-s, 0, 0), V(0, 0, -s), V(0, s * tall, 0), V(0, -s * tall, 0)].map(o => b.vert(c.clone().add(o), o.clone().normalize(), [0, 0], shade)); for (let q = 0; q < 4; q++) b.i.push(v[4], v[(q + 1) % 4], v[q], v[5], v[q], v[(q + 1) % 4]); };

/** Adds every model here to M. surface(name, tone, sway, tree, sink) makes or finds a material, as in models.js. */
export function addPlaces(M, surface) {
  // paint: { surface name: function that builds into a Builder }
  const make = (name, paint, { sway = 0, tree = false, sink = -0.035, shadow = true } = {}) => { M[name] = Object.entries(paint).map(([k, b]) => ({ geo: b.build(), mat: surface(k, null, sway, tree, sink), shadow, trunk: true })); };
  const kit = () => new Proxy({}, { get: (o, k) => (o[k] ||= new Builder()) }), ALONG = (x, y, z, turn = 0, lean = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, lean, 'YZX')), V(1, 1, 1));

  // ---------- old burn ----------
  [8.5, 6.6, 7.4].forEach((H, i) => {
    const r = rng(700 + i), k = kit(), bend = (r() - 0.5) * 0.5, side = r() * 6.28, R = [0.15, 0.17, 0.12][i], at = q => V(Math.cos(side) * bend * q * q, H * q, Math.sin(side) * bend * q * q), rad = q => R * (1 - 0.82 * q) + 0.05 * Math.max(0, 1 - q * 14);
    const cut = 0.62 + r() * 0.12, seg = (b, a, z, n) => tube(b, Array.from({ length: n + 1 }, (_, j) => at(a + (z - a) * j / n)), Array.from({ length: n + 1 }, (_, j) => rad(a + (z - a) * j / n)), 7, [1, 1], 0.5);
    seg(k.char, -0.02, cut, 6); seg(k.old, cut, i === 1 ? 0.93 : 1, 3);
    for (let j = 0; j < 17; j++) { const q = 0.2 + 0.76 * (j + r() * 0.7) / 17; if (i === 1 && q > 0.9) continue; const a = j * 2.4 + r(), l = (0.28 + r() * 0.75) * (1.15 - q * 0.75), s = at(q), out = V(Math.cos(a), -0.12 - r() * 0.35, Math.sin(a)), mid = s.clone().addScaledVector(out, l * 0.6), end = s.clone().addScaledVector(out, l).add(V(0, 0.05 + r() * 0.1, 0)); tube(q > cut ? k.old : k.char, [s, mid, end], [0.024 * (1.3 - q), 0.016, 0.005], 4, [1, 1]); }
    // Where the bark has dropped, bare silver wood shows on one side.
    if (i !== 2) { const p = kit(); seg(p.old, 0.26, 0.42, 2); const g = p.old.build(), P = g.attributes.position, c = Math.cos(side + 2), s = Math.sin(side + 2); for (let j = 0; j < P.count; j++) { const m = at(P.getY(j) / H), dx = P.getX(j) - m.x, dz = P.getZ(j) - m.z, f = 0.86 + 0.24 * Math.max(0, (dx * c + dz * s) / (Math.hypot(dx, dz) || 1)); P.setX(j, m.x + dx * f); P.setZ(j, m.z + dz * f); } join(k.old, g, new THREE.Matrix4()); }
    make('char' + i, k, { sway: 0.0014, tree: true, sink: 0 });
  });
  for (let i = 0; i < 3; i++) { const k = kit(), L = [3.8, 3.2, 2.6][i], R = [0.19, 0.23, 0.16][i]; join(k.char, logGeo(L, R, 720 + i, 7), new THREE.Matrix4()); join(k.old, endGeo(L, R), new THREE.Matrix4()); const r = rng(730 + i); for (let j = 0; j < 5; j++) slab(k.char, r, (r() - 0.5) * L, -0.01, (r() < 0.5 ? -1 : 1) * (R + 0.08 + r() * 0.3), 0.08 + r() * 0.12, 0.05, 0.06 + r() * 0.06, { turn: r() * 6, n: 5 }); make('charlog' + i, k); }

  // ---------- beaver pond ----------
  for (let i = 0; i < 3; i++) {
    const r = rng(740 + i), k = kit(); heap(k.mud, r, 2.55, 1.75, { foot: 1.1, lumps: 0.05, sides: 18, rings: 6 });
    for (let j = 0; j < 330; j++) {
      const q = Math.sqrt(r()) * 0.98, a = j * 2.4 + r() * 0.6, e = Math.sin(q * 1.5708), y = 1.75 * Math.cos(q * 1.5708), n = V(Math.cos(a) * e / 2.55, y / 3, Math.sin(a) * e / 2.55).normalize(), down = V(Math.cos(a), 0, Math.sin(a)).addScaledVector(n, -n.x * Math.cos(a) - n.z * Math.sin(a)).normalize(), across = n.clone().cross(down), t = (r() - 0.5) * 2.6, dir = down.multiplyScalar(Math.cos(t)).addScaledVector(across, Math.sin(t)), L = 0.55 + r() * 0.95, c = V(Math.cos(a) * 2.55 * e, y, Math.sin(a) * 2.55 * e).addScaledVector(n, 0.03 + r() * 0.07), lift = n.multiplyScalar(r() * 0.14);
      stick(r() < 0.16 ? k.peeled : r() < 0.55 ? k.old : k.litter, c.clone().addScaledVector(dir, -L / 2), c.clone().addScaledVector(dir, L / 2).add(lift), 0.024 + r() * r() * 0.05, 4, 0, 0.8 + r() * 0.35);
    }
    make('lodge' + i, k);
  }
  for (let i = 0; i < 3; i++) {
    const r = rng(750 + i), k = kit(); heap(k.mud, r, 0.62, 0.42, { long: 1.7, foot: 0.7, lumps: 0.07, rings: 4, sides: 12 });
    for (let j = 0; j < 34; j++) {          // mostly laid along the dam, with a fringe of ends poking out on the side where the water leaves
      const along = r() < 0.6, x = (r() - 0.5) * 1.9, L = along ? 0.7 + r() * 0.8 : 0.5 + r() * 0.5, y = 0.12 + r() * 0.36, sh = 0.8 + r() * 0.35, b = r() < 0.34 ? k.peeled : r() < 0.55 ? k.old : k.litter;
      if (along) { const z = (r() - 0.5) * 0.85, t = (r() - 0.5) * 0.8, h = 0.40 * Math.sqrt(Math.max(0.05, 1 - (z / 0.62) ** 2)) + 0.03 + r() * 0.05; stick(b, V(x - Math.cos(t) * L / 2, h, z - Math.sin(t) * L / 2), V(x + Math.cos(t) * L / 2, h + (r() - 0.5) * 0.12, z + Math.sin(t) * L / 2), 0.022 + r() * 0.026, 4, 0, sh); }
      else { const t = (r() - 0.5) * 1.1; stick(b, V(x, y + 0.1, 0), V(x + Math.sin(t) * L, Math.max(-0.05, y - 0.28 + r() * 0.2), 0.12 + Math.cos(t) * L), 0.02 + r() * 0.022, 4, 0, sh); }
    }
    for (let j = 0; j < 3; j++) slab(k.rock, r, (r() - 0.5) * 1.6, -0.05, 0.45 + r() * 0.25, 0.2 + r() * 0.16, 0.14, 0.18, { turn: r() * 6 });
    make('dam' + i, k);
  }
  for (let i = 0; i < 3; i++) {
    const r = rng(760 + i), k = kit();
    if (i === 1) {                                   // an old stump, cut by an axe long ago
      tube(k.old, [V(0, -0.05, 0), V(0, 0.12, 0), V(0.01, 0.46, 0)], [0.23, 0.17, 0.155], 9, [1, 1], 0.7); slab(k.old, r, 0.01, 0.44, 0, 0.3, 0.05, 0.3, { n: 9, rough: 0.05, tip: 0.35 }); slab(k.sod, r, 0.05, 0.44, 0.03, 0.2, 0.06, 0.17, { n: 7 }); heap(k.sod, r, 0.24, 0.09, { rings: 3, sides: 9 });
    } else {
      const R = i ? 0.075 : 0.105, h = i ? 0.26 : 0.34; tube(k.bark_spruce, [V(0, -0.05, 0), V(0, 0.08, 0), V(0.01, h, 0)], [R * 1.35, R, R * 0.95], 8, [1, 1], 0.7); tube(k.peeled, [V(0.01, h - 0.02, 0), V(0.012, h + R * 0.9, 0), V(0.02, h + R * 2.4, 0.01)], [R * 1.0, R * 0.62, R * 0.08], 8, [0.92, 1.1], 2);
      for (let j = 0; j < 17; j++) { const a = r() * 6.28, d = 0.12 + r() * 0.32; slab(k.peeled, r, Math.cos(a) * d, 0.01, Math.sin(a) * d, 0.05 + r() * 0.05, 0.018, 0.03 + r() * 0.02, { turn: r() * 6, n: 4 }); }
      if (i === 2) { const a = 0.6; tube(k.peeled, [V(0.2, 0.08, 0.1), V(0.2 + 0.16 * Math.cos(a), 0.08, 0.1 + 0.16 * Math.sin(a))], [0.008, 0.06], 7, [1, 1], 2); tube(k.bark_spruce, [V(0.2 + 0.15 * Math.cos(a), 0.08, 0.1 + 0.15 * Math.sin(a)), V(0.2 + 1.1 * Math.cos(a), 0.09, 0.1 + 1.1 * Math.sin(a))], [0.062, 0.05], 7, [1, 1], 0.7); }          // the piece it has not dragged off yet
    }
    make('gnawed' + i, k);
  }

  // ---------- cranberry bog ----------
  for (let i = 0; i < 3; i++) {
    const r = rng(770 + i), k = kit(), b = new Builder(), leaf = new Builder(); heap(k.peat, r, 0.55, 0.12, { foot: 0.05, lumps: 0.17, rings: 4, sides: 15, pic: 0.5 });
    for (let j = 0; j < 30; j++) { const a = r() * 6.28, q = Math.sqrt(r()) * 0.85, e = Math.sin(q * 1.5708), y = 0.12 * Math.cos(q * 1.5708); bead(b, V(Math.cos(a) * 0.55 * e, y + 0.045, Math.sin(a) * 0.55 * e), 0.027 + r() * 0.010, 0.9, 0.75 + r() * 0.5); }
    make('cranberry' + i, k);
    // Tiny leaves on thin runners over the moss.
    for (let j = 0; j < 46; j++) { const a = r() * 6.28, q = Math.sqrt(r()) * 0.95, e = Math.sin(q * 1.5708), y = 0.12 * Math.cos(q * 1.5708); slab(leaf, r, Math.cos(a) * 0.56 * e, y + 0.02 + r() * 0.02, Math.sin(a) * 0.56 * e, 0.075, 0.008, 0.035, { n: 4, turn: r() * 6, tip: (r() - 0.5) * 0.6 }); }
    M['cranberry' + i].push({ geo: leaf.build(), mat: surface('cranleaf', [0.055, 0.080, 0.030], 0, false, -0.035), shadow: false, trunk: true }, { geo: b.build(), mat: surface('redberry', [0.36, 0.030, 0.022], 0, false, -0.035), berries: true, trunk: true });
  }
  { const r = rng(780), stem = new Builder(), tuft = new Builder();
    for (let j = 0; j < 7; j++) { const a = j * 2.4, d = 0.05 + r() * 0.16, h = 0.34 + r() * 0.2, f = V(Math.cos(a) * d, 0, Math.sin(a) * d), t = V(f.x * 1.9, h, f.z * 1.9); tube(stem, [f, t], [0.006, 0.005], 3, [0.8, 1]); bead(tuft, t.clone().add(V(0, 0.02, 0)), 0.036 + r() * 0.012, 1.15, 0.9 + r() * 0.2); bead(tuft, t.clone().add(V(0.018, -0.012, 0.012)), 0.026, 1.1, 0.8); }
    M.cCotton = [{ geo: stem.build(), mat: surface('stalk', [0.13, 0.13, 0.05], 0.05, false, 0.8), trunk: true }, { geo: tuft.build(), mat: surface('cotton', [0.52, 0.50, 0.44], 0.05, false, 0.8), trunk: true }]; }

  // ---------- ponds ----------
  // Yellow pond lily: round leaves with a notch, lying on the water, and a flower or two held just above it. Then a stand of thin green rushes.
  { const r = rng(791), pad = new Builder(), bloom = new Builder();
    for (let j = 0; j < 7; j++) { const a = j * 2.4, d = 0.09 + 0.15 * Math.sqrt(j), R = 0.12 + r() * 0.07, x = Math.cos(a) * d, z = Math.sin(a) * d, turn = r() * 6.28, y = 0.004 + j * 0.0025, sh = 0.8 + r() * 0.4, mid = pad.vert(V(x, y, z), V(0, 1, 0), [0, 0], sh * 0.85), rim = Array.from({ length: 11 }, (_, i) => { const q = turn + 0.22 + i / 10 * 5.84, k = R * (i === 0 || i === 10 ? 0.92 : 1); return pad.vert(V(x + Math.cos(q) * k * 1.12, y + 0.004, z + Math.sin(q) * k), V(0, 1, 0), [0, 0], sh); }); for (let i = 0; i < 10; i++) pad.i.push(mid, rim[i + 1], rim[i]); }
    bead(bloom, V(0.05, 0.055, -0.02), 0.034, 0.85); tube(pad, [V(0.05, -0.02, -0.02), V(0.05, 0.05, -0.02)], [0.007, 0.007], 4, [0.8, 0.9]);
    M.cLily = [{ geo: pad.build(), mat: surface('lilypad', [0.046, 0.072, 0.028], 0, false, 0), shadow: false, trunk: true }]; M.cLilyB = [...M.cLily, { geo: bloom.build(), mat: surface('lilybloom', [0.42, 0.30, 0.04], 0, false, 0), shadow: false, trunk: true }];
    const reed = new Builder(); for (let j = 0; j < 15; j++) { const a = j * 2.4, d = 0.02 + r() * 0.17, h = 0.5 + r() * 0.42, f = V(Math.cos(a) * d, -0.3, Math.sin(a) * d), lean = r() * 0.14; tube(reed, [f, V(f.x * 1.2, h * 0.6, f.z * 1.2), V(f.x * 1.2 + Math.cos(a) * lean, h, f.z * 1.2 + Math.sin(a) * lean)], [0.009, 0.008, 0.002], 3, [0.7, 1.15]); }
    M.cReed = [{ geo: reed.build(), mat: surface('reed', [0.088, 0.112, 0.036], 0.05, false, 0), shadow: true }]; }

  // ---------- trapper's cabin ----------
  { const r = rng(800), k = kit(), R = 0.125, up = 0.225, log = (b, x0, y, z0, x1, z1, y1 = y, thick = R) => { const a = V(x0, y, z0), z = V(x1, y1, z1), m = a.clone().lerp(z, 0.5).add(V(0, -0.02 - r() * 0.02, 0)); tube(b, [a, m, z], [thick * (0.95 + r() * 0.1), thick, thick * (0.86 + r() * 0.1)], 7, [0.86 + r() * 0.14, 0.9 + r() * 0.12], 0.5); for (const [p, q] of [[a, z], [z, a]]) { const d = p.clone().sub(q).normalize(); const g = new THREE.CircleGeometry(thick * 0.93, 7), t = new THREE.Matrix4().compose(p.clone().addScaledVector(d, 0.004), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d), V(1, 1, 1)); join(k.old, g, t); } };
    const row = j => 0.1 + j * up, X = 2.6, Z = 2.1, O = 0.24;
    for (let j = 0; j < 5; j++) {                       // the wall still stands at one back corner and has gone down toward the door
      if (j < 4) log(k.old, -X - O, row(j), -Z, -0.88 - (j === 3 ? 0.35 : 0), -Z); if (j < 2) log(k.old, 0.88, row(j), -Z, X + O, -Z);
      log(k.old, -X, row(j) + up / 2, -Z - O, -X, Z + O); if (j < 3) log(k.old, X, row(j) + up / 2, -Z - O + (j === 2 ? 1.5 : 0), X, Z + O);
      log(k.old, -X - O, row(j), Z, j < 3 ? X + O : 0.4 + (4 - j) * 0.9, Z);
    }
    for (const x of [-0.86, 0.86]) stick(k.old, V(x, -0.05, -Z), V(x + (x > 0 ? 0.12 : 0), x > 0 ? 0.7 : 1.35, -Z), 0.075, 6);
    // The floor: hewn boards on the ground, some rotted through.
    slab(k.mud, r, 0, -0.03, 0, 5.05, 0.05, 4.05, { n: 4, inset: 1, rough: 0 }); heap(k.sod, r, 0.5, 0.1, { long: 1.3, rings: 3, sides: 10, lumps: 0.16 });
    for (let j = 0; j < 12; j++) { const z = -1.8 + j * 0.325, gap = r() < 0.45 ? -1.6 + r() * 3 : null; const piece = (a, b) => b - a > 0.3 && slab(k.old, r, (a + b) / 2, 0.02 + r() * 0.012, z, b - a, 0.035, 0.27, { n: 4, inset: 0.985, rough: 0.02, turn: (r() - 0.5) * 0.02, shade: 0.62 + r() * 0.2 }); if (gap === null) piece(-2.45, 2.45); else { piece(-2.45, gap); piece(gap + 0.35 + r() * 0.5, 2.45); } }
    // The roof came down over the back: the ridge pole, its rafters and the sod that lay on them.
    log(k.old, -X, row(5) + 0.1, 0.35, 2.3, 2.75, 0.18, 0.13);
    for (let j = 0; j < 8; j++) { const x = -2.2 + j * 0.62 + r() * 0.2; stick(k.old, V(x, 1.0 - j * 0.05 + r() * 0.1, 1.85), V(x + (r() - 0.5) * 0.5, 0.04, 3.25 + r() * 0.4), 0.05, 6, 0, 0.9 + r() * 0.15); }
    for (const [x, z, a, L] of [[-1.7, -1.2, 0.5, 2.1], [-1.35, -0.75, 0.25, 1.9], [0.9, -0.55, 2.6, 1.7]]) stick(k.old, V(x - Math.cos(a) * L / 2, 0.1, z - Math.sin(a) * L / 2), V(x + Math.cos(a) * L / 2, 0.16, z + Math.sin(a) * L / 2), 0.05, 6);
    for (let j = 0; j < 4; j++) stick(k.old, V(-1.15 + j * 0.24 + r() * 0.1, 1.02 + r() * 0.1, 2.05), V(-1.3 + j * 0.3 + (r() - 0.5) * 0.3, 0.06, 0.25 + r() * 0.5), 0.045, 6, 0.05); slab(k.sod, r, -0.85, 0.74, 1.55, 0.95, 0.12, 0.7, { tip: 0.62, n: 8, rough: 0.35 });
    for (let j = 0; j < 9; j++) { const x = -2.2 + j * 0.55 + r() * 0.2, q = r(); slab(k.sod, r, x, 0.82 - q * 0.55, 2.25 + q * 0.85, 0.75 + r() * 0.35, 0.09, 0.6 + r() * 0.25, { turn: r() * 0.7 - 0.3, tip: -0.75, n: 9, rough: 0.35, inset: 0.8 }); }
    { const b = new Builder(); heap(b, r, 0.55, 0.26, { long: 2.4, foot: 0.1, lumps: 0.14, pic: 0.5 }); join(k.sod, b.build(), ALONG(0.2, 0, 3.15)); const c = new Builder(); heap(c, r, 0.4, 0.2, { long: 1.5, lumps: 0.15, pic: 0.5 }); join(k.sod, c.build(), ALONG(-2.9, 0, 0.6, 1.5)); }
    for (let j = 0; j < 8; j++) { const side = r() < 0.5; slab(k.sod, r, side ? -X + (r() - 0.5) * 0.06 : -2 + r() * 1.1, side ? row(4) + up / 2 + 0.09 : row(3) + 0.09, side ? -1.6 + r() * 3.2 : -Z, side ? 0.16 : 0.4 + r() * 0.3, 0.045, side ? 0.4 + r() * 0.4 : 0.17, { n: 7, rough: 0.35 }); }          // moss along the top logs
    for (let i = 0; i < 3; i++) make('cabin' + i, k); }
  { const r = rng(810), k = kit(); for (const x of [-0.17, 0.17]) for (const z of [-0.22, 0.22]) stick(k.rust, V(x, 0, z), V(x, 0.2, z), 0.018); slab(k.rust, r, 0, 0.17, 0, 0.46, 0.36, 0.62, { n: 4, inset: 0.97, rough: 0.02, lean: 0.07 }); slab(k.rust, r, 0.02, 0.52, 0, 0.5, 0.025, 0.66, { n: 4, inset: 1, rough: 0.02, lean: 0.07 });
    slab(k.char, r, 0, 0.26, -0.305, 0.24, 0.17, 0.03, { n: 4, inset: 1, rough: 0.02 }); slab(k.rust, r, 0.26, 0.2, -0.42, 0.03, 0.2, 0.24, { n: 4, inset: 1, rough: 0.03, turn: 0.4 });          // the door hangs open
    tube(k.rust, [V(-0.02, 0.52, 0.17), V(-0.04, 0.84, 0.18)], [0.065, 0.065], 8, [1, 1]); tube(k.char, [V(-0.04, 0.835, 0.18), V(-0.04, 0.842, 0.18)], [0.055, 0.001], 8, [1, 1]); tube(k.rust, [V(0.38, 0.09, 0.38), V(1.12, 0.07, -0.02)], [0.065, 0.065], 8, [1, 0.9]); tube(k.char, [V(1.115, 0.07, -0.018), V(1.13, 0.07, -0.025)], [0.055, 0.001], 8, [1, 1]); for (let i = 0; i < 3; i++) make('stove' + i, k); }
  { const r = rng(820), k = kit(), legs = [[-0.4, -0.9, 0.42], [0.4, -0.9, 0.42], [-0.4, 0.9, 0.42], [0.4, 0.9, 0.1]]; for (const [x, z, h] of legs) stick(k.old, V(x, 0, z), V(x, h + 0.1, z), 0.045, 6); stick(k.old, V(-0.4, 0.4, -1), V(-0.4, 0.4, 1), 0.045, 6); stick(k.old, V(0.4, 0.4, -1), V(0.4, 0.1, 1), 0.045, 6);
    for (let j = 0; j < 9; j++) { if (j === 5) continue; const z = -0.8 + j * 0.2, y = 0.44 - 0.3 * (z + 1) / 2; stick(k.old, V(-0.45, 0.45, z + (r() - 0.5) * 0.06), V(0.46, y, z), 0.026, 5, 0, 0.85 + r() * 0.2); }
    for (let j = 0; j < 40; j++) { const z = -0.85 + r() * 1.1, x = (r() - 0.5) * 0.75, a = r() * 6.28, y = 0.48 - 0.15 * (z + 1) / 2 * (x + 0.4) / 0.8; stick(k.litter, V(x, y, z), V(x + Math.cos(a) * 0.2, y + 0.02 + r() * 0.03, z + Math.sin(a) * 0.2), 0.011, 3); } for (let i = 0; i < 3; i++) make('bunk' + i, k); }
  { const r = rng(830), k = kit(), tin = (b, x, y, z, R, h, a = 0, over = false) => { const d = over ? V(Math.cos(a), 0, Math.sin(a)) : V(0, 1, 0), s = V(x, y + (over ? R : 0), z); tube(b, [s, s.clone().addScaledVector(d, h)], [R, R], 9, [1, 1], 2); tube(over ? k.char : b, [s.clone().addScaledVector(d, h * 0.98), s.clone().addScaledVector(d, h)], [R * 0.9, 0.001], 9, [1, 1]); };
    slab(k.old, r, 0, 0.05, 0.05, 1.05, 0.035, 0.24, { n: 4, inset: 1, rough: 0.03, lean: 0.12, turn: 0.12 }); slab(k.old, r, -0.05, 0.02, -0.22, 0.95, 0.03, 0.22, { n: 4, inset: 1, rough: 0.03, turn: -0.2 }); stick(k.old, V(-0.48, 0.02, 0.05), V(-0.44, 0.46, 0.2), 0.03, 5);
    tin(k.tin, 0.12, 0.05, -0.2, 0.055, 0.12); tin(k.rust, -0.16, 0.05, -0.26, 0.05, 0.1); tin(k.rust, 0.36, 0.0, -0.3, 0.055, 0.13, 2.2, true); slab(k.old, r, -0.34, 0.05, -0.2, 0.2, 0.12, 0.14, { n: 4, inset: 1, rough: 0.02, turn: 0.5 }); for (let i = 0; i < 3; i++) make('shelf' + i, k); }

  // ---------- large boulders ----------
  // A lump of granite cut by a few flat breaks, so it has faces and worn edges, with moss on top where the needles gather.
  for (let i = 0; i < 3; i++) {
    const r = rng(880 + i), k = kit(), [W, H, D] = [[1.75, 2.35, 1.6], [1.9, 2.0, 1.65], [1.6, 2.6, 1.7]][i], cuts = [[V(0, 1, 0).applyEuler(new THREE.Euler((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5)), 0.80, 1.05]];
    for (let j = 0; j < 13; j++) { const a = j * 2.4 + r() * 0.7, y = j < 8 ? (r() - 0.35) * 0.45 : 0.35 + r() * 0.5, q = Math.sqrt(1 - y * y); cuts.push([V(Math.cos(a) * q, y, Math.sin(a) * q), 0.70 + r() * 0.2, 0.78 + r() * 0.3]); }
    let tone = 1; const at = d => { let m = 1.02; tone = 0.95; for (const [n, far, k] of cuts) { const c = d.dot(n); if (c > 0.05 && far / c < m) { m = far / c; tone = k; } } m *= 1 + 0.012 * Math.sin(d.x * 9 + i) * Math.sin(d.z * 8 + d.y * 7); return V(d.x * m * W, d.y * m * H, d.z * m * D); };
    const g = new THREE.IcosahedronGeometry(1, 11), p = g.attributes.position, d = V(0, 0, 0), e = 0.016;
    const put = (b, d, lift, shade) => {          // the way it faces is taken a little to each side, so the edges are worn and not sharp
      const c = at(d), face = tone, u = V(-d.z, 0, d.x); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); const v = u.clone().cross(d).normalize(), n = at(d.clone().addScaledVector(u, e).normalize()).sub(at(d.clone().addScaledVector(u, -e).normalize())).cross(at(d.clone().addScaledVector(v, e).normalize()).sub(at(d.clone().addScaledVector(v, -e).normalize()))).normalize(); if (n.dot(c) < 0) n.negate();
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z), uv = ay > ax && ay > az ? [c.x * 0.3, c.z * 0.3] : ax > az ? [c.z * 0.3, c.y * 0.3] : [c.x * 0.3, c.y * 0.3]; c.addScaledVector(n, lift); return [b.vert(c, n, uv, shade * face), n, c];
    };
    for (let t = 0; t < p.count; t += 3) {
      const ds = [0, 1, 2].map(q => d.fromBufferAttribute(p, t + q).clone().normalize()); if (ds.every(q => q.y < -0.12)) continue;          // what is below the ground
      k.rock.i.push(...ds.map(q => put(k.rock, q, 0, 0.86 + 0.14 * smooth(-0.1, 0.5, q.y))[0]));
      const moss = ds.map(q => { const [, n, c] = put({ vert: () => 0 }, q, 0, 1); return n.y - 0.80 + 0.16 * Math.sin(c.x * 3.1 + i * 2) * Math.sin(c.z * 3.7 + 1); }); if (moss.every(q => q > 0)) k.sod.i.push(...ds.map((q, j) => put(k.sod, q, Math.min(0.05, moss[j] * 0.35), 0.9 + r() * 0.15)[0]));
    }
    for (let j = 0; j < 7; j++) { const a = r() * 6.28; slab(k.rock, r, Math.cos(a) * (W + 0.1), -0.06, Math.sin(a) * (D + 0.12), 0.2 + r() * 0.35, 0.12 + r() * 0.16, 0.2 + r() * 0.25, { turn: r() * 6 }); }
    make('boulder' + i, k);
  }

  // ---------- upturned stumps ----------
  // A spruce thrown over by the wind long ago. The roots and the soil in them stand on edge, the hole they left is in front (toward +z), and what is left of the trunk lies behind.
  for (let i = 0; i < 3; i++) {
    const r = rng(910 + i), k = kit(), H = 0.86;
    slab(k.dust, r, 0, -0.05, 1.0, 2.1, 0.07, 1.5, { n: 13, inset: 0.86, rough: 0.2, shade: 0.55 });
    for (let j = 0; j < 5; j++) { const y = -0.12 + j * 0.34, w = [1.7, 2.15, 2.1, 1.65, 0.95][j] * (0.92 + r() * 0.14); slab(k.dust, r, (r() - 0.5) * 0.14, y, 0.02, w, 0.4, 0.42 + r() * 0.12, { n: 11, inset: 0.96, rough: 0.12, turn: (r() - 0.5) * 0.12, shade: 0.62 + r() * 0.25 }); }
    slab(k.sod, r, 0.05, 1.5, -0.06, 0.95, 0.12, 0.5, { n: 9, rough: 0.35, inset: 0.75 }); slab(k.sod, r, -0.72, 1.2, -0.08, 0.6, 0.1, 0.42, { n: 8, rough: 0.35, inset: 0.75 });
    // The roots start all over the face of it, hug the soil, and curl where they were torn off.
    for (let j = 0; j < 30; j++) {
      const a = j / 30 * 6.28 + (r() - 0.5) * 0.35, up = Math.sin(a), from = 0.1 + r() * 0.4, L = 0.75 + r() * 0.42, bend = (r() - 0.5) * 0.7, thick = 0.03 + r() * r() * 0.075, at = (q, z, b) => { const e = a + bend * b; return V(Math.cos(e) * q * 1.12, Math.max(-0.02, H + Math.sin(e) * q * 0.95), z); };
      if (H + up * L < -0.25) continue; const pts = [at(from, 0.2, 0), at(lerp(from, L, 0.45), 0.29 + r() * 0.05, 0.4), at(L, 0.2 + r() * 0.12, 1), at(L + 0.12 + r() * 0.2, 0.1 + r() * 0.35, 1.7)]; tube(k.bark_spruce, pts, [thick * 1.4, thick, thick * 0.65, thick * 0.2], 5, [0.8, 1, 0.95, 0.8], 0.7);
      if (r() < 0.7) stick(k.bark_spruce, pts[1], at(L * (0.7 + r() * 0.4), 0.34 + r() * 0.1, 1.6 + r()), thick * 0.4, 4, 0.03);
    }
    for (let j = 0; j < 5; j++) { const a = r() * 6.28, q = r() * 0.7; slab(k.rock, r, Math.cos(a) * q, H + Math.sin(a) * q * 0.8, 0.22, 0.16 + r() * 0.12, 0.12, 0.12, { n: 6 }); }          // stones it carried up with it
    tube(k.bark_spruce, [V(0, H, -0.1), V(0.02, 0.62, -1.3), V(-0.02, 0.34, -2.7)], [0.27, 0.23, 0.2], 9, [0.7, 0.85, 0.8], 0.7); for (let j = 0; j < 5; j++) { const z = -0.7 - j * 0.42, s = j % 2 ? 1 : -1; stick(k.old, V(s * 0.16, 0.72 - j * 0.07, z), V(s * (0.4 + r() * 0.35), 0.95 + r() * 0.3 - j * 0.08, z - 0.15), 0.035, 4); }
    slab(k.sod, r, 0.02, 0.78, -0.95, 0.3, 0.1, 0.9, { n: 8, rough: 0.35, inset: 0.7 }); for (let j = 0; j < 6; j++) { const a = r() * 3.14; slab(k.dust, r, Math.cos(a) * 1.15, -0.04, 0.5 + Math.sin(a) * 1.25, 0.35 + r() * 0.3, 0.12 + r() * 0.1, 0.3 + r() * 0.2, { n: 7, shade: 0.8, turn: r() * 6 }); }
    make('roots' + i, k);
  }

  // ---------- cliff ----------
  { const r = rng(840), k = kit();                       // open toward +z, down the hill. The back runs into the face behind it
    slab(k.dust, r, 0, -0.06, -0.5, 4.5, 0.075, 3.2, { n: 18, inset: 0.75, rough: 0.3 });
    for (const s of [-1, 1]) for (let j = 0, y = -0.3; j < 4; j++) { const h = 0.6 + r() * 0.2; slab(k.rock, r, s * (2.55 - j * 0.12 + r() * 0.2), y, -0.75 + r() * 0.3, 1.75 + (r() - 0.5) * 0.7 - j * 0.12, h, 2.2 + (r() - 0.5) * 0.6 - j * 0.12, { turn: r() * 1.2, inset: 0.95, rough: 0.26, shade: 0.9 + r() * 0.12 }); y += h - 0.05; }
    for (let x = -1.6; x <= 1.7; x += 1.05) for (let j = 0, y = -0.2; j < 3; j++) { const h = 0.75 + r() * 0.2; slab(k.rock, r, x + r() * 0.2, y, -2.05 + r() * 0.2, 1.5, h, 1.2, { turn: r() * 0.4, inset: 0.96, shade: 0.62 + r() * 0.12 }); y += h - 0.05; }
    slab(k.rock, r, 0.05, 2.2, -1.35, 6.3, 0.5, 3.5, { n: 11, inset: 0.97, rough: 0.16, tip: 0.03 }); slab(k.rock, r, -0.5, 2.62, -1.75, 5.1, 0.45, 2.9, { n: 9, inset: 0.93, rough: 0.2, shade: 1.05 }); slab(k.rock, r, 1.1, 2.98, -2.2, 3.1, 0.4, 2.0, { n: 8, inset: 0.9, rough: 0.2 }); slab(k.sod, r, -0.9, 3.0, -2.2, 2.6, 0.12, 1.5, { n: 9, rough: 0.35, inset: 0.85 }); slab(k.sod, r, 1.2, 3.33, -2.35, 1.9, 0.1, 1.2, { n: 9, rough: 0.35, inset: 0.85 });
    for (let j = 0; j < 9; j++) slab(k.rock, r, -2.6 + r() * 5.2, -0.05, 0.5 + r() * 0.9, 0.15 + r() * 0.35, 0.12 + r() * 0.15, 0.15 + r() * 0.25, { turn: r() * 6 });
    for (let i = 0; i < 3; i++) make('overhang' + i, k); }
  for (let i = 0; i < 3; i++) {
    const r = rng(850 + i), k = kit(), H = [1.05, 0.85, 1.2][i], turn = [0.2, -0.3, 0.6][i];
    // Two halves of one boulder, leaning apart. Between them, thin sheets of slate and a dark band of chert.
    slab(k.rock, r, -0.42, -0.1, 0, 0.72, H, 1.15, { turn, n: 8, inset: 0.8, lean: -0.1 }); slab(k.rock, r, 0.5, -0.1, 0.08, 0.6, H * 0.8, 1.0, { turn, n: 8, inset: 0.78, lean: 0.24 });
    for (let j = 0; j < 5; j++) slab(k.slate, r, -0.06 + j * 0.055, -0.05, 0.05, 0.035, H * (0.74 - j * 0.07 + r() * 0.08), 0.85 - j * 0.05, { turn: turn + (r() - 0.5) * 0.05, n: 4, inset: 0.96, rough: 0.08, lean: 0.05 + j * 0.03, shade: 0.8 + (j % 2) * 0.35 });
    for (let j = 0; j < 5; j++) join(k.flint, rockGeo(860 + i * 7 + j, 0.7, 1), new THREE.Matrix4().compose(V(-0.5 + j * 0.13, H * 0.36 + (j % 2) * 0.05, 0.52 - Math.abs(j - 2) * 0.03), new THREE.Quaternion(), V(0.10, 0.075, 0.07)));
    for (let j = 0; j < 12; j++) { const a = r() * 6.28, d = 0.6 + r() * 0.45; slab(j % 3 ? k.slate : k.flint, r, Math.cos(a) * d, -0.01, Math.sin(a) * d, 0.10 + r() * 0.16, 0.035, 0.08 + r() * 0.1, { turn: r() * 6, n: 5, rough: 0.3 }); }
    make('seam' + i, k);
  }
  // ---------- the mountains ----------
  // One solid piece of rock, cut by flat breaks like the large boulders but standing tall: steep sides, a broken top, and lichen where it faces up.
  const pillar = (k, r, cx, cz, W, H, D, { taper = 0.4, turn = 0, lean = 0, tip = 0, sides = 7, fine = 9, sod = 0.84 } = {}) => {
    const cuts = [], a0 = r() * 6.28, ct = Math.cos(turn), st = Math.sin(turn);
    for (let j = 0; j < sides; j++) { const a = a0 + (j + r() * 0.5) / sides * 6.28; cuts.push([Math.cos(a), Math.sin(a), 0.72 + r() * 0.22, 0.84 + r() * 0.24, (r() - 0.5) * 0.20, 0.08 + r() * 0.5, 0.05 + r() * 0.20, 0.45 + r() * 0.5, 0.05 + r() * 0.24]); }          // each side has two ledges, where a block has come away
    const top = [(r() - 0.5) * 0.7, (r() - 0.5) * 0.7], n = 26 + Math.round(H * 1.6), rows = 8 + Math.round(H * fine / 6), P = [], tone = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
      const v = Math.min(1, j / (rows - 3)), a = i / n * 6.2832, c = Math.cos(a), s = Math.sin(a), close = j > rows - 3 ? (rows - j) / 3 : 1; let R = 1.05, t = 0.95;
      const y = v * (H + 0.6) - 0.6, q = Math.max(0, y / H);
      for (const [x, z, far, k2, slant, q1, in1, q2, in2] of cuts) { const d = c * x + s * z; if (d > 0.05) { const f = (far + slant * q + in1 * 0.5 - in1 * smooth(q1, q1 + 0.03, q) - in2 * smooth(q2, q2 + 0.03, q)) / d; if (f < R) { R = f; t = k2; } } }
      R *= 1 + 0.045 * Math.sin(y * 1.9 / Math.max(1, W * 0.6) + a * 2 + a0) + 0.035 * Math.sin(y * 3.7 / Math.max(1, W * 0.6) - a * 3) + 0.02 * Math.sin(a * 9 + y);
      const thin = 1 - taper * Math.pow(q, 1.2), x = c * R * W * thin * close, z = s * R * D * thin * close, yy = y + (q > 0.6 ? (c * top[0] + s * top[1]) * R * W * thin * close * (q - 0.6) * 1.6 : 0) + 0.10 * W * (1 - close);
      P.push(V(cx + (x * ct + z * st) + lean * Math.max(0, y), yy, cz + (z * ct - x * st) + tip * Math.max(0, y))); tone.push(t * (0.80 + 0.22 * smooth(-0.3, H * 0.5, y)));
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const q = [j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1], p = q.map(o => P[o]), m = p[2].clone().sub(p[0]).cross(p[1].clone().sub(p[3])).normalize(); if (!(m.lengthSq() > 0.5)) continue; if (m.x * (p[0].x - cx - lean * p[0].y) + m.z * (p[0].z - cz - tip * p[0].y) + m.y * 0.2 < 0) m.negate();
      const ax = Math.abs(m.x), ay = Math.abs(m.y), az = Math.abs(m.z), uv = o => (ay > ax && ay > az ? [o.x * 0.3, o.z * 0.3] : ax > az ? [o.y * 0.16, o.z * 0.34] : [o.y * 0.16, o.x * 0.34]), v = p.map((o, e) => k.rock.vert(o, m, uv(o), tone[q[e]])); k.rock.i.push(v[0], v[1], v[2], v[0], v[2], v[3]);
      if (m.y > sod) { const g = p.map(o => k.sod.vert(o.clone().addScaledVector(m, 0.03), m, [o.x * 0.3, o.z * 0.3], 0.9)); k.sod.i.push(g[0], g[1], g[2], g[0], g[2], g[3]); }
    }
  };
  const fallen = (k, r, n, near, far, most) => { for (let j = 0; j < n; j++) { const a = r() * 6.28, d = near + r() * (far - near), s = 0.25 + r() * r() * most; slab(k.rock, r, Math.cos(a) * d, -0.12, Math.sin(a) * d, s, s * (0.4 + r() * 0.4), s * 0.8, { turn: r() * 6, n: 6, rough: 0.3, lean: (r() - 0.5) * 0.5, shade: 0.82 + r() * 0.25 }); } };
  // Bare rock the frost has split into a few standing blocks, with the pieces it has let go of round the foot.
  for (let i = 0; i < 3; i++) {
    const r = rng(890 + i), k = kit(), H = [4.4, 3.4, 5.2][i], turn = [0.5, -0.4, 1.1][i], c = Math.cos(turn), s = Math.sin(turn), at = (u, v) => [u * c + v * s, v * c - u * s];
    pillar(k, r, ...at(0, 0), 1.15, H, 0.95, { turn, lean: 0.10 * c, tip: -0.10 * s, taper: 0.42, sod: 2 }); pillar(k, r, ...at(1.25, 0.25), 0.95, H * (0.52 + r() * 0.15), 0.85, { turn: turn + 0.4, lean: 0.16 * c, tip: -0.16 * s, taper: 0.35, sod: 2 });
    pillar(k, r, ...at(-1.2, 0.15), 0.9, H * (0.6 + r() * 0.12), 0.8, { turn: turn - 0.3, lean: 0.05 * c, tip: -0.05 * s, taper: 0.45, sod: 2 }); if (i !== 2) pillar(k, r, ...at(0.3, 1.0), 0.8, H * 0.34, 0.7, { turn: r() * 6, taper: 0.25, sod: 2 });
    fallen(k, r, 15, 1.5, 2.8, 0.8); make('crag' + i, k);
  }
  // A lone finger of rock, taller than any spruce, with lesser ones standing against it.
  for (let i = 0; i < 3; i++) {
    const r = rng(910 + i), k = kit(), lean = [0.025, -0.035, 0.015][i];
    pillar(k, r, 0, 0, 2.5, 17.2, 2.2, { turn: r() * 6, lean, taper: 0.50, sides: 7 }); pillar(k, r, 1.55, 0.75, 1.6, 9.5 + r() * 2, 1.35, { turn: r() * 6, lean: lean - 0.03, taper: 0.42 });
    pillar(k, r, -1.6, 0.6, 1.4, 6 + r() * 2.2, 1.3, { turn: r() * 6, lean: 0.03, taper: 0.5 }); pillar(k, r, 0.35, 2.0, 1.2, 3.4 + r() * 1.4, 1.05, { turn: r() * 6, taper: 0.4 });
    fallen(k, r, 22, 2.8, 4.4, 1.0); make('spire' + i, k);
  }
  // Ledges and blocks that break up the face of a cliff. Scenery only.
  [['cLedge', 3], ['cLedgeB', 1], ['cLedgeC', 2]].forEach(([name, n], i) => {
    const r = rng(870 + i), k = kit();
    for (let j = 0; j < n; j++) { const w = 1.5 / Math.sqrt(n) * (0.6 + r() * 0.6), h = 0.45 + r() * 0.45, x = (j - (n - 1) / 2) * 0.62 + (r() - 0.5) * 0.2, z = (r() - 0.5) * 0.35; slab(k.rock, r, x, -0.35 - r() * 0.25, z, w, h, 0.6 + r() * 0.4, { turn: (r() - 0.5) * 0.9, n: 8, rough: 0.28, inset: 0.92, tip: r() * 0.16, shade: 0.86 + r() * 0.18 }); if (r() < 0.55) slab(k.rock, r, x + (r() - 0.5) * 0.3, h - 0.42, z - 0.12, w * 0.62, 0.22, 0.5, { turn: r() * 2, n: 7, rough: 0.3, inset: 0.9 }); if (r() < 0.5) slab(k.sod, r, x, h - 0.41, z - 0.1, w * 0.55, 0.05, 0.36, { n: 8, rough: 0.35, inset: 0.8 }); }
    make(name, k);
  });
  { const r = rng(880), k = kit(); for (let j = 0; j < 6; j++) { const a = r() * 6.28, d = r() * 0.5, s = 0.14 + r() * 0.26; slab(k.rock, r, Math.cos(a) * d, -0.04, Math.sin(a) * d, s, s * 0.6, s * 0.8, { turn: r() * 6, n: 6 }); } make('cScree', k); }
}
