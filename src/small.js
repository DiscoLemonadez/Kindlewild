// Small things lying on the ground or held in the arms, put together from a few plain shapes. Each entry gives pieces { geo, matrix, shade } for one shared mesh.
import * as THREE from 'three';
import { rockGeo } from './models.js';
import { huntSmall } from './huntart.js';
import { eveningSmall } from './eveningart.js';
import { wholeSmall } from './wholeart.js';

export function makeSmall() {
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 9), cone = new THREE.CylinderGeometry(0.25, 1, 1, 7), ball = new THREE.SphereGeometry(1, 10, 7), bead = new THREE.SphereGeometry(1, 6, 4), box = new THREE.BoxGeometry(1, 1, 1), hoop = new THREE.TorusGeometry(1, 0.13, 5, 16).rotateX(Math.PI / 2), tray = new THREE.CylinderGeometry(1, 0.78, 1, 4).rotateY(Math.PI / 4), chip = new THREE.CylinderGeometry(0.5, 1, 1, 5), rocks = [1, 2, 3].map(i => rockGeo(i, 0.7, 1));
  const hex = c => new THREE.Color(c).toArray(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const C = { wood: 0x8a6a44, dark: 0x4a3524, iron: 0x62676a, black: 0x262524, cord: 0x83704e, bark: 0x8f8570, inner: 0x8a6440, canvas: 0x756c52, wool: 0x5a3a2e, straw: 0xa08c50, meat: 0x743029, fat: 0x94826a, roast: 0x5a361f, fur: 0x75614a, red: 0x6a4129, belly: 0x8c826e, fish: 0x5e6562, flesh: 0x8f6550, gold: 0x80603a, blue: 0x2c3859, chert: 0x716656, slate: 0x434a4e, sand: 0x7c6a4c, root: 0x57392a };
  for (const k in C) C[k] = hex(C[k]);
  // One shape: where, how big, how turned, what colour.
  const bit = (geo, shade, [x, y, z], [a, b, c], [rx, ry, rz] = [0, 0, 0]) => ({ geo, shade, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(a, b, c)) });
  const rod = (a, b, k, shade, geo = cyl) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return { geo, shade, matrix: new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(k, l, k)) }; };
  // Several of the same, scattered close together.
  const few = (n, r, one, wide = 0.34) => Array.from({ length: Math.min(n, 6) }, (_, i) => { const a = i * 2.4 + r(), d = i ? wide * Math.sqrt(i / 6) : 0, m = new THREE.Matrix4().makeRotationY(r() * 6.28).setPosition(Math.cos(a) * d, 0, Math.sin(a) * d); return one(i, r).map(p => ({ ...p, matrix: m.clone().multiply(p.matrix) })); }).flat();
  const blade = (tone, grip) => [rod([-0.2, 0.03, 0], [0, 0.03, 0], 0.022, grip), bit(hoop, C.cord, [-0.01, 0.03, 0], [0.024, 0.05, 0.024], [0, 0, Math.PI / 2]), bit(cone, tone, [0.11, 0.03, 0], [0.034, 0.22, 0.008], [0, 0, -Math.PI / 2])];
  const flask = (tone, cap) => [bit(cyl, tone, [0, 0.12, 0], [0.056, 0.22, 0.056]), bit(cone, tone, [0, 0.25, 0], [0.056, 0.05, 0.056]), bit(cyl, cap, [0, 0.285, 0], [0.026, 0.04, 0.026])];
  const beast = (fur, size, ears, tail) => [bit(ball, fur, [0, 0.07, 0], [0.17, 0.075, 0.085]), bit(ball, fur, [-0.1, 0.075, 0.01], [0.09, 0.08, 0.09]), bit(ball, fur, [0.2, 0.065, 0], [0.065, 0.05, 0.05]), bit(ball, C.belly, [0.02, 0.055, 0.05], [0.12, 0.05, 0.05]),
    ...[-1, 1].map(s => bit(ball, fur, [0.2 - ears * 0.3, 0.09, s * 0.03], [ears, 0.014, 0.02], [0, s * 0.3, 0.2])), rod([0.12, 0.03, 0.04], [0.2, 0.02, 0.14], 0.016, fur), rod([-0.12, 0.03, 0.05], [-0.26, 0.02, 0.1], 0.02, fur), ...tail].map(p => ({ ...p, matrix: new THREE.Matrix4().makeScale(size, size, size).multiply(p.matrix) }));
  const steak = (tone, rim) => (i, r) => [bit(ball, rim, [0, 0.024, 0], [0.105, 0.024, 0.075]), bit(ball, tone, [0.008, 0.031, 0.004], [0.088, 0.026, 0.062]), bit(ball, rim, [-0.02, 0.05, 0.01], [0.035, 0.009, 0.008], [0, r() * 2, 0])];
  const slab = (tone, line) => () => [bit(ball, tone, [0, 0.026, 0], [0.135, 0.026, 0.055]), ...[-0.04, 0.04].map(x => bit(box, line, [x, 0.047, 0], [0.01, 0.012, 0.055], [0, 0.4, 0]))];
  const stone = (tone, x, y, z) => (i, r) => [bit(rocks[i % 3], tone, [0, 0.03, 0], [x, y, z], [0, 0, (r() - 0.5) * 0.3])];
  const bunch = (n, r, tone, long, k, spread) => Array.from({ length: n }, (_, i) => { const a = r() * 6.28, d = Math.sqrt(r()) * 0.035; return rod([-long / 2 + r() * 0.04, 0.04 + Math.sin(a) * d, Math.cos(a) * d], [long / 2 - r() * 0.06, 0.05 + Math.sin(a) * d * spread, Math.cos(a) * d * spread], k, tone.map(c => c * (0.7 + 0.5 * (i % 3) / 2)), cone); });
  const band = (x, k = 0.045, tone = C.cord) => bit(hoop, tone, [x, 0.045, 0], [k, 0.1, k], [0, 0, Math.PI / 2]);
  const coil = (tone, k, r) => [0, 1, 2, 3].map(i => bit(hoop, tone.map(c => c * (0.8 + i * 0.1)), [r() * 0.02, 0.014 + i * 0.013, r() * 0.02], [k - i * 0.014, k * 0.9, k * 0.82 - i * 0.012], [r() * 0.12, r() * 6, 0])).concat(rod([k * 0.8, 0.012, 0], [k * 1.7, 0.012, 0.07], 0.01, tone));

  const fishy = k => [bit(ball, C.fish, [0, 0.045, 0], [0.22, 0.045, 0.07]), bit(ball, C.belly, [0.01, 0.036, 0.022], [0.19, 0.037, 0.055]), bit(cone, C.slate, [-0.24, 0.04, 0], [0.075, 0.1, 0.01], [Math.PI / 2, 0, -Math.PI / 2]), bit(cone, C.slate, [-0.01, 0.05, -0.07], [0.05, 0.05, 0.008], [-Math.PI / 2, 0, 0]), bit(bead, C.black, [0.16, 0.07, 0.022], [0.011, 0.011, 0.011])].map(p => ({ ...p, matrix: new THREE.Matrix4().makeScale(k, k, k).multiply(p.matrix) }));
  return {
    ...wholeSmall({ C, hex, bit, rod, few, bunch, band, ball, bead, cone, cyl, box }),
    ...huntSmall({ C, hex, bit, rod, few, bunch, band, coil, ball, bead, cone, cyl, box, hoop, chip, rocks }),
    ...eveningSmall({ bit, rod, ball, bead, cone, cyl, box, hoop, few, bunch, band }),
    knife: () => blade(C.iron, C.dark), stoneknife: () => blade(C.chert, C.wood), slateknife: () => blade(C.slate, C.wood),
    saw: () => [bit(box, C.wool, [-0.14, 0.03, 0], [0.26, 0.036, 0.05], [0, 0.12, 0]), bit(box, C.iron, [0.13, 0.03, -0.01], [0.3, 0.012, 0.045]), bit(cyl, C.black, [-0.01, 0.034, 0], [0.018, 0.045, 0.018])],
    ferro: () => [rod([-0.16, 0.026, 0], [-0.03, 0.026, 0], 0.024, C.wood), rod([-0.03, 0.026, 0], [0.13, 0.026, 0], 0.013, C.black), bit(box, C.iron, [0.02, 0.012, 0.09], [0.15, 0.01, 0.03], [0, 0.4, 0]), rod([-0.15, 0.012, 0.01], [-0.05, 0.012, 0.09], 0.007, C.cord)],
    tarp: () => [bit(box, C.canvas, [0, 0.035, 0], [0.38, 0.06, 0.27]), bit(box, C.canvas.map(c => c * 0.84), [0.01, 0.09, 0], [0.36, 0.05, 0.255], [0, 0.05, 0]), bit(box, C.dark, [-0.08, 0.075, 0], [0.018, 0.098, 0.285]), bit(box, C.dark, [0.1, 0.075, 0], [0.018, 0.098, 0.285])],
    blanket: () => [0, 1, 2].flatMap(i => [bit(box, C.wool.map(c => c * (1 - i % 2 * 0.2)), [i * 0.008, 0.03 + i * 0.045, 0], [0.38 - i * 0.012, 0.042, 0.27], [0, i * 0.04, 0]), bit(box, C.straw, [0.13 + i * 0.008, 0.03 + i * 0.045, 0], [0.035, 0.045, 0.276 ], [0, i * 0.04, 0])]),
    bottle: () => flask(hex(0x46544c), C.black), steel: () => flask(C.iron, C.black),
    lamp: () => [bit(hoop, C.black, [0, 0.025, 0], [0.09, 0.14, 0.075]), bit(box, C.iron, [0.085, 0.035, 0], [0.05, 0.055, 0.075]), bit(cyl, C.belly, [0.115, 0.035, 0], [0.022, 0.012, 0.022], [0, 0, Math.PI / 2])],
    barkpot: () => [bit(tray, C.bark, [0, 0.085, 0], [0.17, 0.17, 0.13]), bit(tray, C.dark, [0, 0.168, 0], [0.147, 0.01, 0.108]), ...[-1, 1].flatMap(s => [rod([-0.12, 0.17, s * 0.092], [0.12, 0.17, s * 0.092], 0.01, C.inner), rod([s * 0.12, 0.17, -0.092], [s * 0.12, 0.17, 0.092], 0.01, C.inner)])],
    bowdrill: () => { const arc = i => [-0.3 + i * 0.12, 0.025, 0.12 - 0.09 * Math.sin(i / 5 * Math.PI)]; return [...[0, 1, 2, 3, 4].map(i => rod(arc(i), arc(i + 1), 0.013, C.dark)), rod(arc(0), arc(5), 0.005, C.cord), bit(box, C.wood, [0, 0.018, 0.21], [0.34, 0.034, 0.08]), bit(cyl, C.black, [0.06, 0.036, 0.215], [0.02, 0.006, 0.02]), rod([-0.1, 0.05, 0.27], [0.14, 0.05, 0.18], 0.017, C.wood)]; },
    figure: () => [bit(ball, C.wood, [0, 0.075, 0], [0.055, 0.08, 0.05]), bit(ball, C.wood, [0, 0.17, 0], [0.042, 0.042, 0.04]), ...[-1, 1].flatMap(s => [bit(cone, C.wood, [s * 0.028, 0.215, 0], [0.014, 0.035, 0.012]), bit(ball, C.inner, [s * 0.04, 0.02, 0.03], [0.026, 0.02, 0.034]), bit(bead, C.black, [s * 0.015, 0.178, 0.037], [0.006, 0.006, 0.006])])],
    hatchet: () => [rod([-0.3, 0.035, 0], [0.24, 0.04, 0], 0.02, C.wood), bit(rocks[1], C.slate, [0.2, 0.03, 0.03], [0.055, 0.045, 0.12]), band(0.16, 0.034), band(0.245, 0.034)],
    cord: (n, r) => few(Math.min(n, 3), r, () => coil(C.cord, 0.1, r), 0.3), roots: (n, r) => few(Math.min(n, 3), r, () => coil(C.root, 0.13, r), 0.3),
    innerbark: (n, r) => bunch(4 + Math.min(n, 5), r, C.straw, 0.3, 0.012, 1.2),
    strips: (n, r) => [...bunch(5 + Math.min(n, 5), r, C.gold, 0.42, 0.014, 1.5), band(0, 0.042, C.root)],
    grass: (n, r) => few(Math.min(n, 3), r, () => [...bunch(11, r, C.straw, 0.4, 0.008, 2.4), band(-0.08, 0.04, C.straw)], 0.25),
    bark: (n, r) => few(n, r, () => [rod([-0.12, 0.034, 0], [0.12, 0.034, 0], 0.034, C.bark), rod([-0.123, 0.034, 0], [0.123, 0.034, 0], 0.023, C.inner), ...[-0.06, 0.01, 0.07].map(x => bit(box, C.dark, [x, 0.066, 0.004], [0.008, 0.006, 0.026]))], 0.24),
    curls: (n, r) => few(n, r, () => [rod([-0.16, 0.022, 0], [0.12, 0.022, 0], 0.016, C.wood), ...[0, 1, 2, 3, 4].map(i => bit(hoop, C.wood.map(c => c * 1.25), [0.1 - i * 0.035, 0.036, (i % 2 - 0.5) * 0.035], [0.022, 0.05, 0.022], [Math.PI / 2, i, 0]))], 0.24),
    chert: (n, r) => few(n, r, stone(C.chert, 0.1, 0.075, 0.12)), sandstone: (n, r) => few(n, r, stone(C.sand, 0.12, 0.06, 0.15)),
    slate: (n, r) => few(n, r, i => [bit(chip, C.slate, [0, 0.012, 0], [0.13, 0.022, 0.09]), bit(chip, C.slate.map(c => c * 1.25), [0.015, 0.033, 0.008], [0.105, 0.018, 0.075], [0, 0.5, 0])]),
    flake: (n, r) => few(n, r, () => [bit(chip, C.chert.map(c => c * 1.2), [0, 0.01, 0], [0.06, 0.016, 0.035])], 0.2),
    hare: () => beast(C.fur, 1.15, 0.085, [bit(ball, C.belly, [-0.2, 0.08, 0], [0.035, 0.032, 0.032])]),
    squirrel: () => beast(C.red, 0.7, 0.025, [bit(ball, C.red.map(c => c * 0.8), [-0.27, 0.05, -0.03], [0.15, 0.045, 0.055], [0, 0.4, 0])]),
    fish: () => fishy(1), grayling: () => fishy(0.68), bigfish: () => fishy(1.25),
    meat: (n, r) => few(n, r, steak(C.meat, C.fat), 0.24), cooked: (n, r) => few(n, r, steak(C.roast, C.dark), 0.24),
    fillet: (n, r) => few(n, r, slab(C.flesh, C.fat), 0.24), cookfish: (n, r) => few(n, r, slab(C.gold, C.inner), 0.24),
    cranberries: (n, r) => [bit(tray, C.bark, [0, 0.03, 0], [0.15, 0.06, 0.12]), ...Array.from({ length: 14 + Math.min(n, 5) * 3 }, (_, i) => { const a = i * 2.4, d = Math.sqrt(i / 30) * 0.095; return bit(bead, hex(0x5e1518).map(c => c * (0.8 + (i % 3) * 0.25)), [Math.cos(a) * d, 0.085 - d * 0.25, Math.sin(a) * d * 0.8], [0.02, 0.019, 0.02]); })],
    hips: (n, r) => [bit(tray, C.bark, [0, 0.03, 0], [0.15, 0.06, 0.12]), ...Array.from({ length: 14 + Math.min(n, 5) * 3 }, (_, i) => { const a = i * 2.4, d = Math.sqrt(i / 30) * 0.095; return bit(bead, hex(0x7a3a1a).map(c => c * (0.8 + (i % 3) * 0.25)), [Math.cos(a) * d, 0.085 - d * 0.25, Math.sin(a) * d * 0.8], [0.022, 0.028, 0.022]); })],
    berries: (n, r) => [bit(tray, C.bark, [0, 0.03, 0], [0.15, 0.06, 0.12]), ...Array.from({ length: 14 + Math.min(n, 5) * 3 }, (_, i) => { const a = i * 2.4, d = Math.sqrt(i / 30) * 0.095; return bit(bead, C.blue.map(c => c * (0.8 + (i % 3) * 0.25)), [Math.cos(a) * d, 0.085 - d * 0.25, Math.sin(a) * d * 0.8], [0.02, 0.019, 0.02]); })],
    // Gear that came along, and food put by.
    gillnet: (n, r) => [bit(ball, C.straw, [0, 0.06, 0], [0.2, 0.06, 0.15]), ...[0, 1, 2, 3, 4].map(i => bit(hoop, C.straw.map(c => c * (0.75 + i * 0.1)), [r() * 0.04, 0.04 + i * 0.02, r() * 0.04], [0.19 - i * 0.022, 0.06, 0.145 - i * 0.015], [r() * 0.3, r(), 0])), ...[0, 1, 2, 3, 4, 5].map(i => bit(ball, C.gold, [Math.cos(i * 1.05) * 0.18, 0.075, Math.sin(i * 1.05) * 0.14], [0.034, 0.022, 0.022], [0, i, 0]))],
    netting: () => [rod([-0.2, 0.075, 0], [0.2, 0.075, 0], 0.072, C.cord), ...[-3, -2, -1, 0, 1, 2, 3].flatMap(i => [-1, 1].map(s => bit(hoop, C.straw.map(c => c * 1.15), [i * 0.055, 0.075, 0], [0.076, 0.045, 0.076], [0, s * 0.55, Math.PI / 2]))), band(-0.12, 0.08, C.dark), band(0.12, 0.08, C.dark)],
    netbag: (n, r) => [bit(ball, C.cord, [0, 0.03, 0], [0.13, 0.03, 0.1]), ...[0, 1, 2, 3].map(i => bit(hoop, C.straw, [r() * 0.03, 0.03 + i * 0.012, 0], [0.12 - i * 0.02, 0.05, 0.09 - i * 0.012], [r() * 0.3, r() * 3, 0])), rod([0.1, 0.02, 0], [0.22, 0.015, 0.06], 0.008, C.cord)],
    dipnet: () => [rod([-0.75, 0.03, 0], [0.2, 0.035, 0], 0.017, C.wood), bit(hoop, C.wood, [0.4, 0.04, 0], [0.2, 0.12, 0.15]), ...[-2, -1, 0, 1, 2].flatMap(i => [rod([0.4 + i * 0.065, 0.032, -0.13 + Math.abs(i) * 0.03], [0.4 + i * 0.065, 0.032, 0.13 - Math.abs(i) * 0.03], 0.004, C.straw), rod([0.24 + Math.abs(i) * 0.03, 0.032, i * 0.05], [0.56 - Math.abs(i) * 0.03, 0.032, i * 0.05], 0.004, C.straw)])],
    seine: () => [rod([-0.3, 0.07, 0.02], [0.32, 0.07, 0], 0.055, C.cord), rod([-0.38, 0.05, -0.05], [0.4, 0.055, -0.04], 0.017, C.wood), rod([-0.36, 0.05, 0.07], [0.38, 0.055, 0.06], 0.017, C.wood), ...[-2, -1, 0, 1, 2].map(i => bit(hoop, C.straw, [i * 0.11, 0.07, 0], [0.06, 0.05, 0.06], [0, 0.5, Math.PI / 2]))],
    hooks: () => [bit(cyl, C.iron, [0, 0.02, 0], [0.07, 0.035, 0.07]), bit(cyl, C.wood, [0.14, 0.035, 0.03], [0.035, 0.07, 0.035]), bit(cyl, C.straw, [0.14, 0.035, 0.03], [0.042, 0.042, 0.042]), rod([0.17, 0.02, 0.05], [0.28, 0.008, 0.1], 0.003, C.straw)],
    wire: (n, r) => coil(C.gold.map(c => c * 1.3), 0.075, r).slice(0, 4), rope: (n, r) => [0, 1, 2, 3, 4].map(i => bit(hoop, C.straw.map(c => c * (0.75 + i * 0.09)), [r() * 0.02, 0.024 + i * 0.021, r() * 0.02], [0.17 - i * 0.012, 0.17, 0.14 - i * 0.01], [r() * 0.1, r() * 6, 0])).concat(bit(hoop, C.dark, [0.15, 0.06, 0], [0.05, 0.1, 0.03], [Math.PI / 2, 0, 0])),
    salt: () => [bit(ball, C.canvas.map(c => c * 1.35), [0, 0.07, 0], [0.09, 0.075, 0.08]), bit(cone, C.canvas.map(c => c * 1.35), [0, 0.15, 0], [0.04, 0.05, 0.04]), bit(hoop, C.dark, [0, 0.135, 0], [0.034, 0.08, 0.034])],
    candle: () => [rod([-0.09, 0.022, 0], [0.09, 0.022, 0], 0.021, C.fat.map(c => c * 1.5)), rod([0.09, 0.022, 0], [0.108, 0.026, 0], 0.004, C.black)], whetstone: () => [bit(box, C.slate, [0, 0.015, 0], [0.17, 0.028, 0.055]), bit(box, C.sand, [0, 0.034, 0], [0.17, 0.012, 0.055])],
    sewing: () => [bit(box, C.wool, [0, 0.012, 0], [0.13, 0.022, 0.09]), bit(cyl, C.straw, [0.03, 0.035, 0.01], [0.02, 0.03, 0.02], [0, 0, Math.PI / 2]), rod([-0.05, 0.026, -0.02], [-0.01, 0.026, 0.03], 0.003, C.iron)],
    spade: () => [rod([-0.36, 0.035, 0], [0.12, 0.035, 0], 0.016, C.wood), rod([-0.37, 0.035, -0.055], [-0.37, 0.035, 0.055], 0.015, C.black), bit(box, C.iron, [0.22, 0.03, 0], [0.2, 0.012, 0.15]), bit(cone, C.iron, [0.35, 0.03, 0], [0.075, 0.07, 0.008], [Math.PI / 2, 0, -Math.PI / 2])],
    trailmix: (n, r) => few(Math.min(n, 4), r, () => [bit(ball, C.canvas, [0, 0.03, 0], [0.08, 0.035, 0.06]), bit(cone, C.canvas, [0.08, 0.035, 0], [0.025, 0.04, 0.025], [0, 0, -1.4])], 0.2),
    tallow: (n, r) => few(n, r, () => [bit(cyl, C.fat.map(c => c * 1.35), [0, 0.03, 0], [0.07, 0.055, 0.07])], 0.22), grubs: (n, r) => few(n, r, () => [bit(ball, C.fat.map(c => c * 1.4), [0, 0.014, 0], [0.03, 0.014, 0.013]), bit(bead, C.gold, [0.027, 0.014, 0], [0.009, 0.009, 0.009])], 0.12),
    drymeat: (n, r) => few(n, r, () => [bit(ball, C.roast.map(c => c * 0.75), [0, 0.014, 0], [0.13, 0.013, 0.034], [0, r() * 0.4, 0.05])], 0.16), dryfish: (n, r) => few(n, r, () => [bit(ball, C.gold, [0, 0.014, 0], [0.12, 0.013, 0.045]), bit(box, C.root, [0, 0.026, 0], [0.18, 0.004, 0.006])], 0.18),
    pemmican: (n, r) => few(Math.min(n, 5), r, () => [bit(cyl, C.roast, [0, 0.024, 0], [0.066, 0.044, 0.066]), bit(cyl, C.inner, [0.006, 0.045, 0], [0.045, 0.008, 0.05])], 0.2),
  };
}
