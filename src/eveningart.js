// The look of what is made in the evenings: small models for the ground and the hands, the standing carvings, and the drawings in the pack.
import * as THREE from 'three';

const hex = c => new THREE.Color(c).toArray(), dim = (c, k) => c.map(v => v * k);
const W = { willow: hex(0x7d6236), dark: hex(0x523c22), pale: hex(0xa3824e), spruce: hex(0xa88654), wood: hex(0x7a5a36), char: hex(0x2a211a), gut: hex(0xb8aa84), blue: hex(0x2c3859), cord: hex(0x83704e) };

export const eveningSmall = ({ bit, rod, ball, bead, cone, cyl, box, hoop, few, bunch, band }) => {
  // The sides go up a row at a time. lean: how far it sags to one side.
  const basket = (rows, q, stuff = [], done = true) => {
    const out = [bit(cyl, dim(W.dark, 0.7), [0, 0.012, 0], [0.115, 0.02, 0.095])], lean = Math.max(0, 0.55 - q) * 0.2, R = k => 0.12 + 0.05 * Math.sin(k * 1.9), H = 0.2;
    const n = 10; for (let i = 0; i < rows; i++) { const k = i / n, w = R(k) * (1 + (1 - q) * 0.07 * Math.sin(i * 2.7)); out.push(bit(hoop, i % 2 ? W.willow : i % 3 ? W.pale : W.dark, [lean * k, 0.02 + k * H, 0], [w, 0.1, w * 0.84], [(1 - q) * 0.09 * Math.sin(i * 1.7), i * 0.4, 0])); }
    const top = done ? 1 : 1.25; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, k = rows / n, p = (k, w) => [lean * k + Math.cos(a) * R(k) * w, 0.02 + k * H, Math.sin(a) * R(k) * 0.84 * w]; out.push(rod(p(0, 0.95), p(done ? k : Math.max(k, 0.5), 1.03), 0.006, W.pale)); if (!done) out.push(rod(p(Math.max(k, 0.5), 1.03), p(top, 1.12 + (i % 3) * 0.05), 0.0045, W.pale)); }
    if (done) {
      out.push(bit(hoop, W.dark, [lean, 0.02 + H, 0], [R(1) * 1.04, 0.17, R(1) * 0.87]), bit(cyl, dim(W.char, 0.9), [lean * 0.9, 0.17, 0], [R(1) * 0.93, 0.004, R(1) * 0.77]));
      const at = i => { const a = i / 8 * Math.PI; return [lean + Math.cos(a) * R(1), 0.22 + Math.sin(a) * 0.15, 0]; }; for (let i = 0; i < 8; i++) out.push(rod(at(i), at(i + 1), 0.011, i % 2 ? W.willow : W.pale));
      const full = stuff.reduce((s, q) => s + q.n, 0), berries = stuff.some(s => /berr/.test(s.id)); for (let i = 0; i < Math.min(26, full * 2); i++) { const a = i * 2.4, d = Math.sqrt(i / 26) * 0.125; out.push(bit(bead, berries ? dim(W.blue, 0.8 + (i % 3) * 0.25) : i % 2 ? W.pale : W.wood, [lean + Math.cos(a) * d, 0.195, Math.sin(a) * d * 0.8], [0.024, 0.022, 0.024])); }
    }
    return out;
  };
  // Lying on its back, neck toward +x.
  const pear = (k, y, h, tone) => [bit(cyl, tone, [-0.2, y, 0], [0.155 * k, h, 0.145 * k]), bit(cyl, tone, [-0.03, y, 0], [0.12 * k, h, 0.105 * k]), bit(cyl, tone, [0.07, y, 0], [0.075 * k, h, 0.07 * k])];
  const guitar = (broke, q = 0.6) => [...pear(1, 0.05, 0.09, W.wood), ...pear(1.02, 0.1, 0.012, dim(W.dark, 1.1)), ...pear(0.96, 0.108, 0.01, W.spruce), bit(cyl, W.char, [-0.06, 0.1145, 0], [0.042, 0.003, 0.042]), bit(hoop, W.dark, [-0.06, 0.115, 0], [0.046, 0.03, 0.046]),
    bit(box, W.dark, [0.3, 0.1, 0], [0.5, 0.034, 0.05]), bit(box, dim(W.wood, 1.2), [0.3, 0.119, 0], [0.5, 0.006, 0.044]), bit(box, W.dark, [0.61, 0.095, 0], [0.15, 0.03, 0.075], [0, 0, -0.12]), bit(box, W.char, [-0.22, 0.12, 0], [0.02, 0.018, 0.1]), bit(box, W.gut, [0.53, 0.126, 0], [0.008, 0.012, 0.046]),
    ...[0, 1, 2, 3].flatMap(i => { const z = (i - 1.5) * 0.012, s = i < 2 ? -1 : 1, x = 0.58 + (i % 2) * 0.05; return [...(broke && i === 2 ? [rod([-0.22, 0.13, z], [-0.05, 0.17, z + 0.06], 0.0016, W.gut)] : [rod([-0.22, 0.13, z], [0.53, 0.132, z * 0.9], 0.0016, W.gut)]), rod([x, 0.095, s * 0.03], [x, 0.095, s * 0.07], 0.007, W.pale)]; }),
    ...[0.08, 0.1, 0.12].map(x => bit(hoop, W.cord, [x, 0.08, 0], [0.05, 0.05, 0.045], [0, 0, Math.PI / 2])), ...(q < 0.5 ? [bit(box, W.char, [-0.26, 0.114, 0.07], [0.09, 0.002, 0.004], [0, 0.3, 0])] : [])];
  return {
    withes: (n, r) => [...bunch(8 + Math.min(n, 5) * 2, r, W.willow, 0.95, 0.006, 1.7), band(-0.2, 0.045, W.cord), band(0.18, 0.045, W.cord)],
    weave: (n, r, s = {}) => basket([1, 4, 7, 10][s.work || 0], s.q ?? 0.5, [], false), basket: (n, r, s = {}) => basket(11, s.q ?? 0.5, s.stuff),
    gblank: (n, r, s = {}) => [...pear(1.04, 0.055, 0.11, W.wood), ...((s.work || 0) ? pear(0.72, 0.112, 0.004, W.char) : [])], gbody: () => [...pear(1, 0.05, 0.1, W.wood), ...pear(0.86, 0.102, 0.004, W.char)], gtop: () => [...pear(0.98, 0.012, 0.012, W.spruce), bit(cyl, W.char, [-0.06, 0.02, 0], [0.042, 0.003, 0.042])],
    gneck: () => [bit(box, W.wood, [0, 0.03, 0], [0.55, 0.036, 0.05]), bit(box, W.dark, [0.33, 0.028, 0], [0.14, 0.03, 0.075]), ...[0, 1, 2, 3].map(i => rod([-0.2 + i * 0.07, 0.01, 0.08], [-0.17 + i * 0.07, 0.01, 0.13], 0.008, W.pale))],
    gstrings: () => [0, 1, 2].map(i => bit(hoop, dim(W.gut, 0.85 + i * 0.1), [i * 0.008, 0.01 + i * 0.008, 0], [0.07 - i * 0.008, 0.03, 0.06 - i * 0.006])),
    guitar: (n, r, s = {}) => guitar(s.broke, s.q),
    spoon: () => [rod([-0.12, 0.02, 0], [0.05, 0.018, 0], 0.009, W.wood), bit(ball, W.pale, [0.085, 0.02, 0], [0.045, 0.014, 0.032]), bit(ball, W.dark, [0.087, 0.029, 0], [0.033, 0.007, 0.022])],
    bowl: () => [bit(ball, W.wood, [0, 0.045, 0], [0.11, 0.05, 0.1]), bit(hoop, W.pale, [0, 0.07, 0], [0.096, 0.09, 0.087]), bit(cyl, W.char, [0, 0.076, 0], [0.088, 0.006, 0.08])],
    whistle: () => [rod([-0.07, 0.016, 0], [0.07, 0.016, 0], 0.014, W.willow), bit(box, W.char, [0.035, 0.029, 0], [0.018, 0.006, 0.014]), rod([0.07, 0.016, 0], [0.085, 0.016, 0], 0.012, W.pale)],
    tally: (n, r, s = {}) => [rod([-0.17, 0.016, 0], [0.17, 0.016, 0], 0.014, W.wood), ...Array.from({ length: Math.min(30, s.marks || 1) }, (_, i) => bit(box, W.pale, [-0.155 + i * 0.0105, 0.029, 0], [0.004, 0.006, 0.02]))],
  };
};

// ---------- the animals, as they stand on the log ----------
// Each part: what shape, where, how big, how turned, and 'late' if it is only there once the detail is cut. Facing +z, feet on y = 0.
const O = 'ball', K = 'cone', late = 1;
const ears = (y, z, x, h, w, lean = 0) => [-1, 1].map(s => [K, [s * x, y, z], [w, h, w * 0.7], [lean, 0, -s * 0.15]]), eyes = (x, y, z, k = 0.018) => [-1, 1].map(s => ['eye', [s * x, y, z], [k, k, k], , late]);
const ANIMALS = {
  moose: [[O, [0, 0.17, -0.07], [0.21, 0.22, 0.2]], [O, [0, 0.35, -0.02], [0.15, 0.17, 0.15], [0.5, 0, 0]], [O, [0, 0.52, 0.06], [0.085, 0.09, 0.11], [0.5, 0, 0]], [O, [0, 0.44, 0.17], [0.066, 0.07, 0.13], [0.75, 0, 0]], [O, [0, 0.35, 0.26], [0.07, 0.075, 0.066], [0.3, 0, 0]], [O, [0, 0.25, 0.13], [0.024, 0.08, 0.028], , late], ...[-1, 1].map(s => [O, [s * 0.12, 0.55, 0.02], [0.065, 0.026, 0.02], [0, s * 0.3, -s * 0.35]]),
    ...[-1, 1].flatMap(s => [[O, [s * 0.11, 0.63, 0.02], [0.08, 0.022, 0.024], [0, 0, s * 0.45]], [O, [s * 0.25, 0.73, 0], [0.12, 0.085, 0.022], [-0.3, 0, s * 0.55]], ...[0, 1, 2, 3, 4].map(i => { const a = 1.75 - i * 0.42; return [K, [s * (0.25 + Math.cos(a) * 0.125), 0.735 + Math.sin(a) * 0.115, -0.02], [0.02, 0.12, 0.016], [-0.2, 0, s * (a - Math.PI / 2)]]; })]), ...eyes(0.075, 0.545, 0.115), ...[-1, 1].map(s => ['eye', [s * 0.032, 0.36, 0.322], [0.013, 0.01, 0.008], , late])],
  hare: [[O, [0, 0.17, -0.04], [0.15, 0.19, 0.16]], [O, [0, 0.29, 0.06], [0.1, 0.13, 0.1]], [O, [0, 0.43, 0.09], [0.075, 0.08, 0.095]], ...[-1, 1].map(s => [O, [s * 0.035, 0.6, 0.03], [0.026, 0.13, 0.018], [-0.22, 0, -s * 0.1]]), ...[-1, 1].map(s => [O, [s * 0.11, 0.09, 0], [0.06, 0.11, 0.12]]), ...[-1, 1].map(s => [O, [s * 0.05, 0.12, 0.15], [0.028, 0.12, 0.03]]), [O, [0, 0.12, -0.2], [0.045, 0.045, 0.04], , late], ...eyes(0.064, 0.45, 0.13), ['eye', [0, 0.42, 0.183], [0.014, 0.01, 0.01], , late]],
  squirrel: [[O, [0, 0.16, 0], [0.12, 0.17, 0.12]], [O, [0, 0.36, 0.05], [0.075, 0.075, 0.09]], ...ears(0.45, 0.03, 0.045, 0.06, 0.02), [O, [0, 0.17, -0.15], [0.07, 0.15, 0.075], [-0.3, 0, 0]], [O, [0, 0.37, -0.2], [0.095, 0.17, 0.08]], [O, [0, 0.55, -0.17], [0.075, 0.08, 0.085], [0.5, 0, 0]], ...[-1, 1].map(s => [O, [s * 0.05, 0.25, 0.12], [0.022, 0.022, 0.07], [0.3, -s * 0.4, 0]]), [K, [0, 0.27, 0.18], [0.03, 0.08, 0.03], , late], ...eyes(0.062, 0.38, 0.09)],
  duck: [[O, [0, 0.16, 0], [0.15, 0.13, 0.23]], [O, [0, 0.3, 0.17], [0.05, 0.12, 0.055], [-0.15, 0, 0]], [O, [0, 0.43, 0.17], [0.065, 0.062, 0.075]], [O, [0, 0.41, 0.265], [0.034, 0.014, 0.055], , late], [O, [0, 0.21, -0.22], [0.06, 0.03, 0.08], [0.5, 0, 0]], ...[-1, 1].map(s => [O, [s * 0.13, 0.19, -0.04], [0.03, 0.07, 0.16], [0.1, 0, 0], late]), ...eyes(0.056, 0.445, 0.2, 0.012)],
  grouse: [[O, [0, 0.2, 0], [0.15, 0.17, 0.2], [-0.25, 0, 0]], [O, [0, 0.36, 0.12], [0.07, 0.12, 0.07], [0.2, 0, 0]], [O, [0, 0.46, 0.14], [0.055, 0.052, 0.062]], [K, [0, 0.45, 0.215], [0.018, 0.05, 0.018], [Math.PI / 2, 0, 0]], ...[-2, -1, 0, 1, 2].map(i => [O, [i * 0.05, 0.27, -0.21], [0.028, 0.14, 0.014], [-0.6, 0, -i * 0.22]]), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => [O, [s * 0.145, 0.24 - i * 0.05, -0.02 - i * 0.04], [0.014, 0.03, 0.11], [-0.3, 0, 0], late])), ...eyes(0.048, 0.475, 0.165, 0.013)],
  jay: [[O, [0, 0.2, 0], [0.105, 0.16, 0.12], [0.2, 0, 0]], [O, [0, 0.37, 0.05], [0.08, 0.078, 0.085]], [K, [0, 0.36, 0.15], [0.02, 0.07, 0.02], [Math.PI / 2, 0, 0]], [O, [0, 0.08, -0.16], [0.05, 0.022, 0.19], [-0.5, 0, 0]], ...[-1, 1].map(s => [O, [s * 0.1, 0.19, -0.04], [0.022, 0.13, 0.08], [0.35, 0, s * 0.08]]), ...[-1, 1].map(s => [K, [s * 0.04, 0.03, 0.03], [0.014, 0.08, 0.014], [Math.PI, 0, 0]]), ...eyes(0.07, 0.385, 0.08, 0.014)],
  fox: [[O, [0, 0.16, -0.04], [0.14, 0.19, 0.16]], [O, [0, 0.31, 0.05], [0.09, 0.15, 0.09]], [O, [0, 0.47, 0.08], [0.085, 0.075, 0.085]], [K, [0, 0.45, 0.19], [0.038, 0.13, 0.034], [Math.PI / 2 + 0.1, 0, 0]], ...ears(0.58, 0.05, 0.05, 0.11, 0.036), ...[-1, 1].map(s => [O, [s * 0.05, 0.13, 0.13], [0.03, 0.14, 0.032]]), [O, [0.13, 0.06, 0.06], [0.06, 0.05, 0.17], [0, 0.6, 0]], ...eyes(0.05, 0.49, 0.15, 0.014), ['eye', [0, 0.452, 0.25], [0.014, 0.012, 0.012], , late]],
  marten: [[O, [0, 0.2, -0.02], [0.095, 0.22, 0.1]], [O, [0, 0.4, 0.05], [0.065, 0.12, 0.065], [0.3, 0, 0]], [O, [0, 0.51, 0.1], [0.06, 0.055, 0.085]], ...[-1, 1].map(s => [O, [s * 0.05, 0.56, 0.06], [0.026, 0.03, 0.012]]), ...[-1, 1].map(s => [O, [s * 0.05, 0.28, 0.1], [0.022, 0.09, 0.024], [0.5, 0, 0]]), [O, [0.09, 0.07, -0.1], [0.045, 0.045, 0.2], [0, -0.7, 0]], ...eyes(0.04, 0.53, 0.155, 0.012), ['eye', [0, 0.505, 0.185], [0.012, 0.01, 0.01], , late]],
  wolverine: [[O, [0, 0.19, -0.05], [0.19, 0.2, 0.2]], [O, [0, 0.34, 0.09], [0.12, 0.12, 0.13]], [O, [0, 0.4, 0.2], [0.075, 0.068, 0.09]], ...[-1, 1].map(s => [O, [s * 0.08, 0.46, 0.13], [0.03, 0.03, 0.014]]), ...[-1, 1].map(s => [O, [s * 0.11, 0.1, 0.13], [0.055, 0.13, 0.06]]), ...[-1, 1].flatMap(s => [-1, 0, 1].map(i => [K, [s * 0.11 + i * 0.03, 0.02, 0.2], [0.01, 0.05, 0.01], [Math.PI / 2, 0, 0], late])), ...eyes(0.05, 0.43, 0.265, 0.013), ['eye', [0, 0.41, 0.29], [0.018, 0.014, 0.012], , late]],
  fish: [[O, [0, 0.32, 0], [0.09, 0.27, 0.13], [0.12, 0, 0]], [O, [0, 0.53, 0.06], [0.06, 0.09, 0.08], [0.3, 0, 0]], ...[-1, 1].map(s => [O, [0, 0.06, s * 0.08], [0.022, 0.04, 0.1], [-s * 0.6, 0, 0]]), [O, [0, 0.36, -0.14], [0.012, 0.09, 0.06], [0.3, 0, 0], late], ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(s => [O, [s * 0.075, 0.24 + i * 0.075, 0.01], [0.018, 0.012, 0.085], [0.25, 0, 0], late])), ...eyes(0.052, 0.56, 0.1, 0.015)],
};
const STAND = 0.52;       // the plain log left under the animal

export function eveningShapes({ mesh, gather, plain, end, bark, stone, pebble, bare, disc, small }) {
  const smooth = new THREE.SphereGeometry(1, 14, 10), rough = new THREE.IcosahedronGeometry(1, 0), facets = new THREE.IcosahedronGeometry(1, 1), cone = new THREE.ConeGeometry(1, 1, 8), bead = new THREE.SphereGeometry(1, 7, 5);
  const log = (h, a, b, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
  const put = (geo, [x, y, z], [a, b, c], [rx, ry, rz] = [0, 0, 0], shade = 1) => ({ geo, shade, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(a, b, c)) });
  return {
    wicker(t, g) { const i = new THREE.Group(); i.rotation.y = t.rot || 0; i.scale.setScalar(1.5); i.add(mesh(gather(small.basket(1, null, { q: t.q, stuff: t.items })), plain)); g.add(i); },
    // The one thing he is working on, held in front of him.
    inhand(t, g, r) { g.add(mesh(gather(small[t.item](1, r, t.of || {})), plain)); },
    carving(t, g, r) {
      const i = new THREE.Group(), work = t.work || 0, R = 0.19; i.rotation.y = t.rot || 0; g.add(i); g.add(disc(0.42));
      for (let k = 0; k < 5; k++) { const a = k * 1.3 + r(), o = mesh(pebble[k % 3], stone); o.scale.setScalar(0.06 + r() * 0.03); o.position.set(Math.cos(a) * 0.25, 0.015, Math.sin(a) * 0.25); g.add(o); }
      if (work < 1) {
        const o = mesh(log(1.12, R, R * 1.06), bark), c = mesh(new THREE.CircleGeometry(R, 12).rotateX(-Math.PI / 2), end); o.position.y = 0.52; c.position.y = 1.083; i.add(o, c);
        if (t.subj) { const lines = [[0, 0.95, 0.12, 0.3], [0.05, 0.8, 0.1, -0.5], [-0.05, 0.7, 0.11, 0.6]].map(([x, y, h, a]) => put(new THREE.BoxGeometry(1, 1, 1), [x, y, R * 1.0], [0.012, h, 0.012], [0, 0, a], W.char)); i.add(mesh(gather(lines), plain)); }
        return;
      }
      const base = mesh(log(STAND + 0.1, R * 1.02, R * 1.06), bark), ring = mesh(log(0.05, R * 0.94, R * 1.02), end); base.position.y = STAND / 2 - 0.05; ring.position.y = STAND + 0.02; i.add(base, ring);
      const parts = ANIMALS[t.subj] || ANIMALS.hare, tone = work >= 4 ? [0.78, 0.68, 0.56] : [1.12, 1.08, 1], bits = [], marks = [], tip = (1 - (t.q ?? 0.6)) * 0.16;
      parts.forEach(([kind, at, size, turn, after], n) => {
        if (after && work < 3) return;
        const y = [at[0], at[1] + STAND + 0.03, at[2]];
        if (kind === 'eye') { marks.push(put(bead, [y[0] * (1 + (n % 2) * tip), y[1] + (n % 2) * tip * 0.08, y[2]], size, turn, W.char)); return; }
        const fat = work === 1 ? 1.16 : 1, geo = work === 1 ? rough : work === 2 ? facets : kind === K ? cone : smooth, k = 0.93 + (n % 4) * 0.045;
        bits.push(put(geo, y, size.map(v => v * fat), turn, tone.map(v => v * k)));
      });
      // Tool marks, soon after the blade and gone once it is rubbed smooth.
      if (work === 3) for (let k = 0; k < 14; k++) { const a = k * 2.4, h = 0.08 + (k / 14) * 0.26; marks.push(put(bead, [Math.cos(a) * 0.1, STAND + h, Math.sin(a) * 0.1 - 0.02], [0.004, 0.03, 0.004], [0.3, 0, 0], W.dark)); }
      if (t.split) marks.push(...[0, 1, 2, 3].map(k => put(bead, [Math.sin(k * 2) * 0.012, 0.2 + k * 0.1, R * 1.02], [0.009, 0.07, 0.01], [0, 0, Math.sin(k * 3) * 0.15], W.char)));
      i.add(mesh(gather(bits), end)); if (marks.length) i.add(mesh(gather(marks), plain));
    },
  };
}

// ---------- drawings in the pack ----------
export const eveningIcons = ({ P, L, C, E, R, many }) => {
  const weave = (x, y, w, h, n) => many(n, i => L(`M${x + 1 + i * 0.7} ${y + i * h / n} Q${x + w / 2} ${y + 3 + i * h / n} ${x + w - 1 - i * 0.7} ${y + i * h / n}`, i % 2 ? '#c19a5a' : '#8d6b3a', 2.6)), body = 'M24 48 Q34 48 34 58 Q34 64 38 72 Q44 88 34 95 Q24 99 14 95 Q4 88 10 72 Q14 64 14 58 Q14 48 24 48 Z';
  const pear = (dy, fill, more = '') => `<g transform="translate(0 ${dy})">${P(body, fill, more)}</g>`;
  return {
    withes: () => many(6, i => L(`M${5 + i * 2.8} 92 Q${9 + i} 50 ${3 + i * 3.6} ${4 + (i % 3) * 4}`, i % 2 ? '#9c8a4e' : '#76693a', 1.8)) + L('M5 32 L19 34 M6 66 L18 67', '#c9a566', 2.4),
    weave: () => many(7, i => L(`M${10 + i * 4.7} 40 Q${7 + i * 5.6} 24 ${4 + i * 6.7} 6`, '#c19a5a', 1.6)) + `<g>${weave(7, 24, 34, 18, 6)}</g>`,
    basket: () => L('M12 20 Q36 -12 60 20', '#8d6b3a', 3.4) + P('M8 19 L64 19 Q62 40 52 45 L20 45 Q10 40 8 19 Z', '#a57f45') + many(6, i => L(`M${9 + i * 1.4} ${21 + i * 4.4} L${63 - i * 1.4} ${21 + i * 4.4}`, i % 2 ? '#d0ab69' : '#7d5e32', 2.2, 'stroke-dasharray="6 4"')) + many(7, i => L(`M${13 + i * 7.6} 20 L${18 + i * 6} 45`, '#6f522b', 1.2)) + L('M8 19 L64 19', '#5f4524', 4),
    gblank: () => pear(-24, '#8a6640') + pear(-24, 'none', 'stroke="#5f4a38" stroke-width="2.4"') + E(24, 48, 9, 13, '#6b4c2e'), gbody: () => pear(-24, '#a97b4c') + `<g transform="translate(5.4 -2) scale(.78 .78)">${P(body, '#2a211a')}</g>`, gtop: () => `<g transform="translate(0 -36)">${P(body, '#dcb880')}${C(24, 65, 4.6, '#3b2d22')}${L('M17 72 L17 92 M24 74 L24 95 M31 72 L31 92', '#c49a60', 1)}</g>`,
    gneck: () => R(9, 24, 6, 68, 2, '#8a6640') + L('M12 28 L12 88', '#b98a5f', 1.4) + P('M7 5 L17 5 L16 25 L8 25 Z', '#5f4a38') + L('M7 10 L3 10 M7 18 L3 18 M17 10 L21 10 M17 18 L21 18', '#d9b581', 2.6),
    gstrings: () => `<g fill="none" stroke-width="1.5"><ellipse cx="12" cy="12" rx="9" ry="8" stroke="#e6d9b8"/><ellipse cx="12" cy="12.6" rx="7" ry="6" stroke="#c9b78e"/><ellipse cx="11.6" cy="12" rx="5" ry="4.2" stroke="#f0e6ca"/></g>` + L('M19 16 Q23 18 20 22', '#e6d9b8', 1.4),
    guitar: () => `<g transform="translate(0 44)">${P(body, '#c99b63')}${P(body, 'none', 'stroke="#5f3f22" stroke-width="2.6"')}${C(24, 66, 5.4, '#2a1d13')}${R(16, 84, 16, 3.4, 1, '#3b2d22')}</g>` + R(20.6, 24, 6.8, 78, 1, '#6b4a30') + P('M18 5 L30 5 L28.6 26 L19.4 26 Z', '#5a3d26') + L('M18 11 L13 11 M18.6 19 L13.6 19 M30 11 L35 11 M29.4 19 L34.4 19', '#d9b581', 2.6) + many(4, i => L(`M${21.8 + i * 1.5} 24 L${20.8 + i * 2.1} 130`, '#efe6d2', .7)),
    spoon: () => `<g transform="rotate(38 12 12)">${R(10.7, 9, 2.6, 14, 1.2, '#a97b4c')}${E(12, 6, 4.2, 5.4, '#c99b63')}${E(12, 5.8, 2.7, 3.8, '#8a6640')}</g>`,
    bowl: () => P('M4 9 L44 9 Q42 21 30 22 L18 22 Q6 21 4 9 Z', '#a97b4c') + E(24, 9, 20, 4.4, '#d9b581') + E(24, 9.4, 17, 3.2, '#3b2a1c') + L('M10 14 Q12 18 17 19.6', '#c99b63', 1.4),
    whistle: () => `<g transform="rotate(-35 12 12)">${R(2, 9.4, 20, 5.4, 2.4, '#8d7a44')}${R(2, 9.4, 4, 5.4, 2, '#d9b581')}${R(7.6, 9, 3, 2.8, .6, '#2a1d13')}${L('M12 10.6 L20 10.6', '#b5a266', 1)}</g>`,
    tally: () => R(8.4, 3, 7.4, 42, 3, '#8a6640') + L('M10.4 6 L10.4 42', '#b98a5f', 1.2) + many(8, i => L(`M11.6 ${8 + i * 4.2} L16 ${7 + i * 4.2}`, '#efd9ac', 1.5)),
  };
};
