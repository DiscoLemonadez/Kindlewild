// Pictures for what is made from hide, bone and fat: the models that lie on the ground, the stone lamp, and the drawings in the pack.
import * as THREE from 'three';

export const wholeSmall = ({ C, hex, bit, rod, few, bunch, band, ball, bead, cone, cyl, box }) => {
  const hair = hex(0x6b5742), pale = hex(0x9c8a6c), skin = hex(0x9a7a54), ivory = hex(0x8f8468), stone = hex(0x7c6a4c), dark = hex(0x3a3026);
  const fur = (top, rim, k = 1) => (i, r) => [bit(ball, rim, [0, 0.02, 0], [0.23 * k, 0.02, 0.165 * k]), bit(ball, top, [0.01, 0.034, 0], [0.205 * k, 0.026, 0.145 * k]), ...[-1, 1].flatMap(s => [-1, 1].map(q => bit(ball, top.map(c => c * 0.85), [s * 0.19, 0.022, q * 0.125], [0.08, 0.018, 0.045], [0, -s * q * 0.7, 0]))), rod([-0.2, 0.02, 0], [-0.3, 0.014, 0.02], 0.022, top, cone), ...Array.from({ length: 9 }, () => bit(bead, top.map(c => c * (0.75 + r() * 0.6)), [(r() - 0.5) * 0.32 * k, 0.052, (r() - 0.5) * 0.2 * k], [0.032, 0.012, 0.016], [0, r() * 6, 0.2]))];
  const mitt = s => [bit(ball, skin, [s * 0.085, 0.035, 0.02], [0.055, 0.034, 0.095]), bit(ball, skin, [s * 0.14, 0.032, 0.01], [0.026, 0.024, 0.045], [0, s * 0.6, 0]), bit(ball, hair, [s * 0.08, 0.04, -0.085], [0.066, 0.042, 0.034])];
  return {
    pelt: (n, r) => few(Math.min(n, 3), r, fur(pale, skin), 0.2), fur: (n, r) => few(Math.min(n, 3), r, fur(hair, skin), 0.2),
    furmitts: () => [...mitt(-1), ...mitt(1)],
    hood: () => [bit(ball, skin, [0, 0.075, -0.02], [0.125, 0.1, 0.12]), bit(ball, dark, [0, 0.07, 0.06], [0.085, 0.075, 0.05]), ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 6.283; return bit(bead, i % 2 ? hair : pale, [Math.cos(a) * 0.098, 0.075 + Math.sin(a) * 0.075, 0.085], [0.034, 0.03, 0.03]); })],
    parka: () => [bit(ball, hex(0x465866), [0, 0.05, 0], [0.23, 0.055, 0.29]), ...[-1, 1].map(s => bit(ball, hex(0x3b4b57), [s * 0.2, 0.04, -0.02], [0.065, 0.045, 0.22], [0, s * 0.25, 0])), bit(ball, hex(0x2f3b45), [0, 0.085, -0.2], [0.12, 0.045, 0.09]), ...Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 3.14; return bit(bead, pale, [Math.cos(a) * 0.12, 0.105, -0.17 + Math.sin(a) * 0.07], [0.03, 0.022, 0.026]); }), bit(box, dark, [0, 0.105, 0.06], [0.012, 0.008, 0.36])],
    vest: () => [bit(ball, hair, [0, 0.035, 0], [0.19, 0.036, 0.23]), bit(box, dark, [0, 0.068, 0.02], [0.012, 0.008, 0.36]), ...[-1, 1].flatMap(s => [bit(ball, pale, [s * 0.17, 0.035, -0.07], [0.034, 0.03, 0.075]), bit(ball, pale, [s * 0.06, 0.06, 0.01], [0.022, 0.014, 0.18])])],
    liners: () => [-1, 1].flatMap(s => [bit(ball, hair, [s * 0.075, 0.035, 0.03], [0.05, 0.036, 0.12]), bit(cyl, hair, [s * 0.075, 0.075, -0.05], [0.046, 0.11, 0.046]), bit(cyl, pale, [s * 0.075, 0.132, -0.05], [0.05, 0.02, 0.05])]),
    robe: (n, r) => [0, 1, 2].flatMap(i => [bit(box, i % 2 ? pale : hair, [i * 0.01, 0.035 + i * 0.055, 0], [0.42 - i * 0.02, 0.05, 0.3], [0, i * 0.05, 0]), ...Array.from({ length: 6 }, () => bit(bead, hair, [(r() - 0.5) * 0.36, 0.062 + i * 0.055, (r() - 0.5) * 0.24], [0.045, 0.012, 0.022], [0, r() * 6, 0]))]),
    awl: () => [rod([-0.09, 0.018, 0], [0.02, 0.018, 0], 0.013, ivory), rod([0.02, 0.018, 0], [0.12, 0.018, 0], 0.011, ivory, cone), bit(bead, ivory, [-0.095, 0.02, 0], [0.024, 0.02, 0.02])],
    legbone: (n, r) => few(n, r, () => [rod([-0.24, 0.04, 0], [0.24, 0.04, 0], 0.03, ivory), ...[-1, 1].flatMap(s => [-1, 1].map(q => bit(bead, ivory, [s * 0.25, 0.042, q * 0.03], [0.045, 0.042, 0.038])))], 0.24),
    marrow: (n, r) => few(n, r, () => [rod([-0.055, 0.022, 0], [0.055, 0.022, 0], 0.02, hex(0xa8806a)), bit(ball, hex(0xb49a80), [0.05, 0.024, 0], [0.018, 0.02, 0.02])], 0.16),
    fatlamp: () => [bit(ball, stone, [0, 0.03, 0], [0.13, 0.036, 0.105]), bit(ball, dark, [0, 0.056, 0], [0.092, 0.012, 0.07])],
    waterskin: () => [bit(ball, skin, [0, 0.06, 0], [0.13, 0.062, 0.095]), bit(ball, pale, [0.02, 0.085, 0.01], [0.08, 0.036, 0.055]), rod([0.11, 0.07, 0], [0.18, 0.085, 0], 0.02, skin), band(0.13, 0.026)],
  };
};

// The lamp set down: a hollowed stone, the fat in it, a wick along one edge and a low flame.
const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.62, 0.1) }), core = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.5) });
export function wholeShapes({ mesh, gather, plain }) {
  const ball = new THREE.SphereGeometry(1, 12, 8), tip = new THREE.ConeGeometry(1, 1, 8), hex = c => new THREE.Color(c).toArray();
  const at = (geo, shade, [x, y, z], [a, b, c]) => ({ geo, shade, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(a, b, c)) });
  return {
    fatlamp(t, g) {
      const i = new THREE.Group(); i.rotation.y = t.rot || 0; g.add(i); const rim = [];
      for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; rim.push(at(ball, hex(t.lit ? (k % 3 ? 0x4f442f : 0x463c29) : k % 3 ? 0x84724f : 0x756445), [Math.cos(a) * 0.15, 0.062, Math.sin(a) * 0.115], [0.038, 0.03, 0.034])); }
      i.add(mesh(gather([at(ball, hex(0x7c6a4c), [0, 0.032, 0], [0.175, 0.042, 0.14]), at(ball, hex(t.lit ? 0x4e3c1e : t.fuel > 0.05 ? 0xb09a6c : 0x3a3026), [0, 0.062, 0], [0.13, 0.012, 0.095]), ...rim, ...[-1, 0, 1].map(k => at(ball, hex(0x2c2a1c), [k * 0.03, 0.082, 0.088], [0.022, 0.014, 0.012]))]), plain));
      if (t.lit) for (const [k, h] of [[-1, 0.1], [0, 0.17], [1, 0.115]]) for (const [m, s] of [[glow, 1], [core, 0.5]]) { const o = mesh(tip, m, false); o.scale.set(0.024 * s, h * s, 0.02 * s); o.position.set(k * 0.034, 0.086 + h * s / 2, 0.09 + (s < 1 ? 0.004 : 0)); i.add(o); }
    },
  };
}

export const wholeIcons = ({ P, L, C, E, R, many }) => {
  const SHAPE = 'M13 4 L20 8 L28 8 L35 4 L38 9 L36 17 L43 22 L40 27 L37 30 L41 41 L35 44 L30 38 L24 43 L18 38 L13 44 L7 41 L11 30 L8 27 L5 22 L12 17 L10 9 Z';
  const hairs = (n, w, h, x0, y0, c) => many(n, i => L(`M${(x0 + (i * 0.618 % 1) * w).toFixed(1)} ${(y0 + (i + 0.5) / n * h).toFixed(1)} l1.6 4`, c, 1.3));
  return {
    pelt: () => P(SHAPE, '#c8b48e') + P('M17 13 Q24 10 31 13 Q34 22 31 32 Q24 37 17 32 Q14 22 17 13 Z', '#dccba6') + hairs(9, 24, 26, 12, 9, '#8d7455') + L('M16 18 L32 17 M16 25 L32 25', '#a89066', 1.2),
    fur: () => P(SHAPE, '#7d6248') + P('M16 12 Q24 9 32 12 Q35 22 32 33 Q24 38 16 33 Q13 22 16 12 Z', '#967a5a') + hairs(16, 25, 27, 12, 8, '#c4aa84') + hairs(9, 23, 25, 13, 10, '#5d4737'),
    furmitts: () => many(2, i => { const x = i * 23; return P(`M${x + 4} 20 L${x + 4} 9 Q${x + 5} 2.5 ${x + 11} 2.5 Q${x + 17} 3 ${x + 17} 10 L${x + 17} 20 Z`, '#b98a5a') + P(`M${x + 16} 12 Q${x + 21} 7 ${x + 22} 11 Q${x + 22} 15 ${x + 16.5} 17 Z`, '#a67848') + R(x + 2.6, 16.6, 16, 5.6, 2.4, '#6b5340') + L(`M${x + 6} 17.6 l1 3.4 M${x + 10} 17.6 l1 3.4 M${x + 14} 17.6 l1 3.4`, '#a98e6a', 1.2); }),
    hood: () => P('M6 44 Q2 22 10 11 Q24 -3 38 11 Q46 22 42 44 Q24 49 6 44 Z', '#a67848') + E(24, 26, 15.5, 18, '#6b5340') + E(24, 27, 10.5, 13.5, '#2f2620') + many(14, i => { const a = i / 14 * 6.283; return L(`M${(24 + Math.cos(a) * 11).toFixed(1)} ${(27 + Math.sin(a) * 14).toFixed(1)} L${(24 + Math.cos(a + 0.12) * 16.5).toFixed(1)} ${(26 + Math.sin(a + 0.12) * 19).toFixed(1)}`, i % 2 ? '#c4aa84' : '#8d7455', 1.8); }),
    vest: () => P('M12 4 L20 9 Q24 14 28 9 L36 4 Q37 14 43 18 L41 68 Q24 73 7 68 L5 18 Q11 14 12 4 Z', '#7d6248') + L('M24 13 L24 70', '#4a3b2c', 2) + hairs(18, 32, 46, 9, 18, '#bfa47c') + many(3, i => L(`M20 ${26 + i * 14} L28 ${26 + i * 14}`, '#d9c79a', 1.8)),
    liners: () => many(2, i => P(`M${5 + i * 21} 6 L${16 + i * 21} 6 L${16 + i * 21} 28 Q${23 + i * 21} 31 ${22 + i * 21} 40 L${5 + i * 21} 40 Z`, '#86694c') + R(4 + i * 21, 4, 13.4, 5, 2, '#c4aa84') + L(`M${8 + i * 21} 15 l1 5 M${12 + i * 21} 21 l1 5 M${8 + i * 21} 29 l1 5 M${15 + i * 21} 32 l1 4`, '#c4aa84', 1.2)),
    robe: () => R(4, 6, 64, 36, 7, '#7d6248') + R(4, 6, 64, 13, 6, '#c8a878') + L('M4 19 L68 19 M4 31 L68 31', '#4a3b2c', 1.5) + hairs(22, 58, 17, 7, 21, '#bfa47c') + L('M20 7 L20 18 M36 7 L36 18 M52 7 L52 18', '#a67848', 1.3),
    awl: () => P('M9 4 Q12 1 15 4 L14.6 24 L12.2 45 L9.6 24 Z', '#e4dac2') + L('M11.4 6 L11.8 36', '#f8f3e4', 1.2) + C(9.4, 5, 2.6, '#d2c6a9') + C(14.6, 5, 2.6, '#e4dac2'),
    legbone: () => L('M12 14 L12 58', '#d8cdb4', 7) + C(8, 9.6, 4.4, '#e7dec8') + C(16, 9.6, 4.4, '#d8cdb4') + C(8, 62.4, 4.4, '#e7dec8') + C(16, 62.4, 4.4, '#d8cdb4') + L('M10.6 14 L10.6 57', '#f6f0df', 1.6),
    marrow: () => P('M4 9 L17 4 L21 12 L8 18.6 Z', '#d8cdb4') + E(6.4, 13.8, 3.2, 5, '#e7dec8', -26) + E(6.4, 13.8, 2, 3.5, '#c98a78', -26) + L('M10 10 L17.6 7', '#f6f0df', 1.3),
    fatlamp: () => E(24, 16, 21, 7, '#8b7650') + E(24, 13.4, 20, 6.4, '#b09668') + E(24, 13.4, 14.4, 4, '#e2d3ab') + P('M36 1.6 Q40 7 36 11.4 Q32 7 36 1.6 Z', '#f0a33f') + P('M36 5 Q37.8 8 36 10.6 Q34.2 8 36 5 Z', '#fff0b8'),
    waterskin: () => P('M18 9 Q4 16 6 32 Q10 45 24 45 Q38 45 42 32 Q44 16 30 9 Z', '#c49a72') + P('M18 9 Q8 18 10 31 Q12 38 17 41 Q13 24 22 10 Z', '#deb990') + R(18, 2.6, 12, 8, 3, '#a67848') + L('M16 9.6 L32 9.6', '#6b4a30', 2.4) + L('M28 18 Q35 24 33 34', '#a67848', 1.3),
  };
};
