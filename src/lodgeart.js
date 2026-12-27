// Draws the old shelters (src/lodges.js) and the cache on legs, a load at a time.
import * as THREE from 'three';
import { LODGES, stageOf, stageShare } from './lodges.js';
import { clamp, lerp } from './rng.js';

const hex = c => new THREE.Color(c).toArray(), TONE = { bark: hex(0x7c6650), hide: hex(0x6d5740), debris: hex(0x5b5a2c), boughs: hex(0x4a3d22) }, EARTH = hex(0x43331f), LITTER = [0.62, 0.47, 0.25], SOIL = hex(0x33291c);

export function lodgeShapes({ mesh, rod, gather, stick, bark, green, rope, skins, mossy, layered, snow, darkPit, bare, dry, roofMats, sprays, lit, view }) {
  // Pieces of skin that follow a curved face. f(u, v) gives a point, u along it and v from the ground up, 0 to 1. Each piece: [u0, u1, v0, v1, tone, lift].
  const sheet = (f, list, r) => {
    const P = [], U = [], C = [], I = [], n = 4, m = 4;
    for (const [u0, u1, v0, v1, tone, lift] of list) {
      const base = P.length / 3, k = 0.68 + r() * 0.5, tilt = (r() - 0.5) * 0.05, edge = lift > 0.03 ? 0.55 : 0.9;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
        const v = lerp(v0, v1, j / m), p = f(lerp(u0, u1, i / n), clamp(v + tilt * (i / n - 0.5), 0, 1)), out = lift + (lift > 0.03 ? 0.06 : 0.035) * (1 - j / m) + (lift > 0.03 && j === 0 ? r() * 0.02 : 0);          // the lower edge stands off, over the piece beneath
        P.push(p[0] + p[3] * out, p[1] + p[4] * out, p[2] + p[5] * out); U.push(p[0] * 0.6 + p[2] * 0.6, p[1] * 0.6); const s = k * (j === 0 ? edge : i === 0 || i === n ? 0.72 : 0.9 + 0.14 * j / m); C.push(tone[0] * s, tone[1] * s, tone[2] * s);
      }
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    // Seen from inside or out it takes the light of the outside.
    const N = g.attributes.normal, q = g.attributes.position; for (let i = 0; i < N.count; i++) if (N.getX(i) * q.getX(i) + N.getZ(i) * q.getZ(i) + N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
    g.userData.own = true; return g;
  };
  // Lays the loads on from the ground up. gap(u, v): where nothing goes, such as the door and the smoke hole.
  const cover = (t, f, across, rows, loads, r, gap, [skinM, leafM, mossM], keep) => {
    // gap: { half: how much of the way round the door takes, to each side of its middle, up: how many rows high it is, top: where the smoke hole begins, flat: a face with two ends and not a ring }
    const cells = [], high = (gap.top || 1) / rows; for (let j = 0; j < rows; j++) { const low = j < (gap.up || 0), a = low ? gap.half : 0, b = low ? 1 - gap.half : 1, wide = (b - a) / across; for (let i = 0; i < across; i++) { const u = a + (i + (j % 2 && !low && !gap.flat ? 0.5 : 0)) * wide; cells.push([u, j * high, wide, low || gap.flat ? a : -9, low || gap.flat ? b : 9]); } }
    const S = LODGES[t.kind].stages[LODGES[t.kind].cover].n, shown = Math.round(cells.length * loads / S), flat = [], low = [], moss = [], cards = [];
    cells.slice(0, shown).forEach(([u, v, wide, a, b], k) => {
      const kind = (t.skin && t.skin.length ? t.skin[Math.min(t.skin.length - 1, Math.floor(k / cells.length * S))] : t.kind === 'pithouse' ? 'debris' : t.kind === 'aframe' || t.kind === 'hollow' ? 'boughs' : 'bark'), one = [Math.max(a, u - 0.04 * wide), Math.min(b, u + (1.1 + r() * 0.12) * wide), v, Math.min(gap.top || 1, v + 1.25 * high), TONE[kind], 0.035 + r() * 0.03];
      if (kind === 'boughs' && t.kind === 'hollow') one[4] = LITTER; if (kind === 'debris') moss.push([...one.slice(0, 4), [1.9, 1.85, 1.5], 0.03]); else (v === 0 && keep ? low : flat).push(one);
      if (kind === 'boughs') cards.push([u, v, wide]);
    });
    const out = []; if (flat.length) out.push(mesh(sheet(f, flat, r), skinM)); if (low.length) out.push(mesh(sheet(f, low, r), skins)); if (moss.length) out.push(mesh(sheet(f, moss, r), mossM));
    if (cards.length) { const all = []; for (const [u, v, wide] of cards) { const n = new THREE.Vector3(); for (let q = 0; q < (t.kind === 'hollow' ? 13 : 5); q++) { const p = f(u + r() * wide, Math.min(1, v + (0.35 + r() * 0.9) * high)); n.set(p[3], p[4], p[5]); all.push(...sprays(1, r, () => [p[0] + p[3] * 0.1, p[1] + p[4] * 0.1, p[2] + p[5] * 0.1], n.clone(), 0.62)); } } const o = mesh(lit(gather(all)), leafM); o.userData.rim = true; out.push(o); }
    return out;
  };
  // A bent pole, as a few straight pieces.
  const bent = (f, n, k, shade) => { const list = []; for (let i = 0; i < n; i++) { const a = f(i / n), b = f((i + 1) / n); list.push(rod(a, b, stick, k * (1 - 0.25 * i / n), shade)); } return list; };
  const start = (t, g) => { const i = new THREE.Group(); i.rotation.y = t.rot || 0; g.add(i); const w = view.g.world, c = Math.cos(t.rot || 0), s = Math.sin(t.rot || 0), base = w.height(t.x, t.z); return [i, (x, z) => w.height(t.x + c * x + s * z, t.z - s * x + c * z) - base]; };
  const stakes = (i, land, h) => { const list = []; for (const [x, z] of [[-h, -h], [h, -h], [h, h], [-h, h]]) list.push(rod([x, land(x, z) - 0.1, z], [x + 0.02, land(x, z) + 0.34, z], stick, 0.9)); for (const [a, b] of [[[-h, -h], [h, -h]], [[h, -h], [h, h]], [[-h, h], [-h, -h]]]) list.push(rod([a[0], land(...a) + 0.26, a[1]], [b[0], land(...b) + 0.26, b[1]], stick, 0.28, 1.5)); i.add(mesh(gather(list), bark)); };
  const dome = (R, H, land) => (u, v) => { const a = u * 6.2832, k = Math.pow(1 - Math.pow(v, 2.3), 1 / 2.3), x = Math.sin(a) * R * k, z = Math.cos(a) * R * k, n = [Math.sin(a) * k / R, Math.pow(v, 1.3) / H * 1.6 + 0.05, Math.cos(a) * k / R], l = Math.hypot(...n); return [x, v * H + land(x, z) * (1 - v) - (v === 0 ? 0.05 : 0), z, n[0] / l, n[1] / l, n[2] / l]; };
  const angle = u => Math.abs(((u + 0.5) % 1 + 1) % 1 - 0.5) * 6.2832;

  const B = {
    wigwam(t, i, r, land, mats) {
      const K = LODGES.wigwam, R = K.round, H = K.high, f = dome(R, H, land), st = stageOf(t), wood = [], poles = st.i > 0 ? 8 : st.n, order = [0, 4, 2, 6, 1, 5, 3, 7];
      // Pairs of saplings bent to meet at the top. Two of them stand either side of the door.
      for (let k = 0; k < poles; k++) { const u = (order[k] + 0.5) / 8 + (order[k] === 0 ? -0.0 : 0), tone = 0.8 + r() * 0.35; wood.push(...bent(q => { const p = f(u, Math.min(1, q * 1.0)); return [p[0], p[1], p[2]]; }, 9, 1.9, tone)); }
      const hoops = stageShare(t, 1) * 3; for (let k = 0; k < hoops; k++) { const v = [0.36, 0.66, 0.88][k]; for (let q = 0; q < 24; q++) { const a = f(q / 24, v), b = f((q + 1) / 24, v); if (v < 0.6 && angle((q + 0.5) / 24) < K.doors) continue; wood.push(rod([a[0], a[1], a[2]], [b[0], b[1], b[2]], stick, 1.2, 0.8 + r() * 0.3)); } }
      const loads = st.i > 2 ? 12 : st.i === 2 ? st.n : 0;
      i.add(mesh(gather(wood), mats[5]));
      if (loads) for (const o of cover(t, f, 13, 6, loads, r, { half: K.doors / 6.2832, up: 4, top: 0.965 }, mats, true)) i.add(o);
      if (loads >= 12) {          // poles laid over the skin, and a flap at the door, half drawn
        const over = []; for (let k = 0; k < 9; k++) { const u = (k + 1) / 10; over.push(...bent(q => { const p = f(u, 0.04 + q * 0.8); return [p[0] + p[3] * 0.12, p[1] + p[4] * 0.12, p[2] + p[5] * 0.12]; }, 7, 1.3, 0.8 + r() * 0.3)); }
          // Two rounds of lashing, and jambs and a lintel at the door.
          const ring = (v, from, to) => { for (let q = 0; q < 26; q++) { const at = x => { const p = f(lerp(from, to, x / 26), v); return [p[0] + p[3] * 0.13, p[1] + p[4] * 0.13, p[2] + p[5] * 0.13]; }; over.push(rod(at(q), at(q + 1), stick, 0.8, 0.9)); } }, h = K.doors / 6.2832; ring(0.32, h, 1 - h); ring(0.7, 0, 1);
          for (const u of [h, -h]) over.push(...bent(q => { const p = f(u, q * 0.66); return [p[0] + p[3] * 0.08, p[1] + p[4] * 0.08, p[2] + p[5] * 0.08]; }, 5, 1.9, 0.9)); over.push(...bent(q => { const p = f(lerp(-h, h, q), 0.645); return [p[0] + p[3] * 0.14, p[1] + p[4] * 0.14, p[2] + p[5] * 0.14]; }, 4, 1.8, 1)); i.add(mesh(gather(over), mats[3]));
        i.add(mesh(sheet(f, [[0.012, 0.074, 0.02, 0.635, TONE.hide, 0.07]], r), skins));
      }
    },
    aframe(t, i, r, land, mats) {
      const st = stageOf(t), W = 1.32, L = 1.38, H = 1.95, wood = [], n = st.i > 0 ? 5 : st.n, foot = (x, z) => [x, land(x, z) - 0.1, z];
      const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]]; for (let k = 0; k < Math.min(4, n); k++) { const [x, z] = legs[k]; wood.push(rod(foot(x * W, z * L), [-x * 0.12, H + 0.12, z * L * 0.98], stick, 2.2)); } if (n > 4) wood.push(rod([0, H, -L - 0.25], [0, H + 0.03, L + 0.3], stick, 2.3));
      const ribs = Math.round(stageShare(t, 1) * 14); for (let k = 0; k < ribs; k++) { const z = lerp(-L + 0.15, L - 0.1, Math.floor(k / 2) / 6), x = k % 2 ? 1 : -1; wood.push(rod(foot(x * (W + 0.02), z), [-x * 0.05, H + 0.06, z], stick, 1.3, 0.8 + r() * 0.35)); }
      i.add(mesh(gather(wood), mats[5])); const loads = st.i > 2 ? 10 : st.i === 2 ? st.n : 0; if (!loads) return;
      const l = Math.hypot(W, H);
      for (const q of [-1, 1]) { const f = (u, v) => { const z = lerp(-L - 0.12, L + 0.14, u), x = q * (W + 0.12) * (1 - v); return [x, lerp(land(x, z) - 0.04, H + 0.06, v), z, q * H / l, W / l, 0]; }; for (const o of cover(t, f, 7, 5, loads, r, { flat: true }, mats, false)) i.add(o); }
      if (loads >= 9) { const f = (u, v) => { const x = lerp(-W, W, u) * (1 - v); return [x, lerp(land(x, -L) - 0.04, H, v), -L - 0.02, 0, 0.15, -0.99]; }; for (const o of cover(t, f, 6, 5, 10, r, { flat: true }, mats, false)) i.add(o); }
    },
    pithouse(t, i, r, land, mats) {
      const st = stageOf(t), dug = st.i > 0 ? 1 : st.n / 10, h = 1.7, wood = [], top = 0.42, H = 1.98, floor = bare(1.25, t), lumps = [];
      floor.rotation.y = -(t.rot || 0); i.add(floor); if (!dug) return;
      // The soil that came out lies in a bank all round, open at the door.
      const ring = (u, v) => { const a = u * 6.2832, sq = 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))), R = Math.min(sq, 1.22) * (h + 0.42 - v * 0.4), x = Math.sin(a) * R, z = Math.cos(a) * R; return [x, land(x, z) - 0.05 + v * (0.12 + 0.42 * dug), z, Math.sin(a) * 0.6, 0.8, Math.cos(a) * 0.6]; };
      for (let k = 0; k < 40; k++) if (angle((k + 0.5) / 40) > 0.36) lumps.push([k / 40, (k + 1.15) / 40, 0, 1, EARTH.map(c => c * (0.85 + r() * 0.3)), 0], [k / 40, (k + 1.1) / 40, 1, 0.999, EARTH, 0]);
      i.add(mesh(sheet(ring, lumps, r), skins));
      const back = (u, v) => { const p = ring(u, 1), k = 1 - v * 0.24; return [p[0] * k, p[1] - v * 0.35, p[2] * k, -p[3], 0.3, -p[5]]; }, inner = []; for (let k = 0; k < 40; k++) if (angle((k + 0.5) / 40) > 0.36) inner.push([k / 40, (k + 1.1) / 40, 0, 1, EARTH.map(c => c * 0.6), 0]); i.add(mesh(sheet(back, inner, r), skins));
      const posts = st.i > 1 ? 4 : st.i === 1 ? st.n : 0, P = [[-1, -1], [1, 1], [1, -1], [-1, 1]]; for (let k = 0; k < posts; k++) wood.push(rod([P[k][0] * 0.74, -0.1, P[k][1] * 0.74], [P[k][0] * 0.72, 1.43, P[k][1] * 0.72], stick, 3.6));
      const n = st.i > 2 ? 10 : st.i === 2 ? st.n : 0; for (let k = 0; k < Math.min(4, n); k++) { const a = [[-1, -1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1], [1, -1, 1, 1]][k]; wood.push(rod([a[0] * 0.82, 1.45 + (k > 1 ? 0.05 : 0), a[1] * 0.82], [a[2] * 0.82, 1.45 + (k > 1 ? 0.05 : 0), a[3] * 0.82], stick, 2.6)); }
      const rafters = Math.round(clamp((n - 4) / 6, 0, 1) * 36); for (let k = 0; k < rafters; k++) { const side = k % 4, u = lerp(-1, 1, (Math.floor(k / 4) + 0.5) / 9), c = Math.cos(side * Math.PI / 2), s = Math.sin(side * Math.PI / 2), at = (x, y, z) => [x * c + z * s, y, z * c - x * s]; if (side === 0 && Math.abs(u) < 0.4) continue; wood.push(rod(at(u * h * 0.84, 0.24, h + 0.1), at(u * top * 0.9, H - 0.03, top), stick, 1.7, 0.8 + r() * 0.35)); }
      if (n > 9) for (const x of [-0.52, 0.52]) wood.push(rod([x, land(x, h) - 0.1, h + 0.14], [x, 1.5, h + 0.1], stick, 3), rod([-0.68, 1.5, h + 0.12 + x * 0.1], [0.68, 1.52, h + 0.12 + x * 0.1], stick, 2.6));
      if (wood.length) i.add(mesh(gather(wood), mats[3]));
      const loads = st.i > 3 ? 14 : st.i === 3 ? st.n : 0; if (!loads) return;
      // One low mound, square with round corners, from the bank up to the smoke hole.
      const f = (u, v) => { const a = u * 6.2832, sa = Math.sin(a), ca = Math.cos(a), sq = Math.pow(Math.abs(sa) ** 4 + Math.abs(ca) ** 4, -0.25), R = sq * lerp(h + 0.4, top, v), x = sa * R, z = ca * R, y = lerp(0.06, H + 0.04, Math.pow(v, 0.78)), n = [Math.sign(sa) * Math.abs(sa) ** 2 * 0.75, 0.8, Math.sign(ca) * Math.abs(ca) ** 2 * 0.75], l = Math.hypot(...n); return [x, y + land(x, z) * (1 - v) - (v === 0 ? 0.08 : 0) + 0.03 * Math.sin(u * 44) * Math.sin(v * 9), z, n[0] / l, n[1] / l, n[2] / l]; };
      for (const o of cover(t, f, 18, 6, loads, r, { half: 0.066, up: 4 }, mats, false)) i.add(o);
      if (loads >= 14) { const roofed = (u, v) => { const x = lerp(-0.66, 0.66, u), z = lerp(h + 0.3, 0.75, v); return [x, 1.56 + 0.05 * Math.sin(u * 3.14), z, 0, 1, 0]; }; i.add(mesh(sheet(roofed, [[0, 0.52, 0, 1, [1.9, 1.85, 1.5], 0.03], [0.48, 1, 0, 1, [1.9, 1.85, 1.5], 0.03]], r), mats[2])); }
    },
    // Dug in against a rock: soil thrown up along the low side, poles from there up onto the rock, and one end open.
    hollow(t, i, r, land, mats) {
      const st = stageOf(t), s = t.side || 1, dug = st.i > 0 ? 1 : st.n / 5, wood = [], bank = [], floor = bare(1.12, t); floor.rotation.y = -(t.rot || 0); i.add(floor); if (!dug) return;
      const hole = mesh(new THREE.CircleGeometry(1, 22), darkPit, false); hole.geometry.userData.own = true; hole.rotation.x = -Math.PI / 2; hole.scale.set(0.78 * dug, 1.08 * dug, 1); hole.position.set(s * 0.08, land(0, 0) + 0.045, 0.02); i.add(hole);
      const ring = (u, v) => { const a = lerp(0.62, 3.5, u), R = 1.42 - v * 0.42, x = -s * Math.sin(a) * R * 0.92, z = Math.cos(a) * R * 1.02; const under = st.i > 1 ? Math.max(0.02, 0.24 + (1.12 + s * x) * 0.6) : 1; return [x, land(x, z) - 0.05 + Math.min(under, Math.sin(Math.min(1, v * 1.25) * 1.9) * 0.36 * dug * (0.8 + 0.2 * Math.sin(u * 19))), z, -s * Math.sin(a) * 0.5, 0.8, Math.cos(a) * 0.5]; };
      for (let k = 0; k < 18; k++) bank.push([k / 18, (k + 1.12) / 18, 0, 0.5, SOIL.map(c => c * (0.95 + r() * 0.35)), 0], [k / 18, (k + 1.12) / 18, 0.5, 1, SOIL.map(c => c * (0.7 + r() * 0.2)), 0]); i.add(mesh(sheet(ring, bank, r), skins));
      const poles = Math.round(stageShare(t, 1) * 10); for (let k = 0; k < poles; k++) { const z = lerp(-1.12, 1.12, ((k * 3) % 10) / 9) + (r() - 0.5) * 0.06; wood.push(rod([-s * (1.18 + r() * 0.08), land(-s * 1.2, z) + 0.3, z], [s * (0.86 + r() * 0.1), 1.74 + r() * 0.08, z * 0.9], stick, 1.9, 0.8 + r() * 0.35)); }
      if (wood.length) i.add(mesh(gather(wood), mats[5])); const loads = st.i > 2 ? 8 : st.i === 2 ? st.n : 0; if (!loads) return;
      const f = (u, v) => { const z = lerp(-1.28, 1.24, u), low = 1.3 + 0.13 * Math.sin(u * 7 + (t.id ? String(t.id).length : 0)) - 0.42 * Math.abs(2 * u - 1) ** 5, x = -s * lerp(low, -0.8 + 0.12 * Math.sin(u * 11), v); return [x, lerp(land(x, z) - 0.05 + 0.42 * Math.min(1, v * 7), 1.78 - 0.16 * (2 * u - 1) ** 2, v) + 0.05 * Math.sin(v * 3.14), z * (1.04 - 0.24 * v), -s * 0.62, 0.78, 0]; }; for (const o of cover(t, f, 6, 5, loads, r, { flat: true }, mats, false)) i.add(o);
      if (loads >= 8) { const over = []; for (const u of [0.1, 0.36, 0.63, 0.9]) { const a = f(u, 0.02), c = f(u + (r() - 0.5) * 0.08, 0.95); over.push(rod([a[0] - s * 0.05, a[1] + 0.16, a[2]], [c[0] - s * 0.08, c[1] + 0.16, c[2]], stick, 1.1, 0.85 + r() * 0.3)); } i.add(mesh(gather(over), mats[3])); }
      if (loads >= 6) { const end = (u, v) => { const x = -s * lerp(1.15, -0.8, u); return [x, lerp(land(x, -1.2) - 0.05, 0.3 + 1.42 * u, v), -1.24, 0, 0.12, -0.99]; }; for (const o of cover(t, end, 5, 4, 8, r, { flat: true }, mats, false)) i.add(o); }
    },
    snowhut(t, i, r, land, mats) {
      const st = stageOf(t), K = LODGES.snowhut, k = st.i > 0 ? 1 : 0.35 + 0.65 * st.n / 8, sag = 1 - 0.4 * (t.melt || 0), open = st.i > 1 ? 1 : st.i === 1 ? st.n / 5 : 0, f0 = dome((K.round + 0.26) * k, K.high * k * sag * 1.12, land);
      const f = (u, v) => { const p = f0(u, v), n = 0.05 * Math.sin(u * 31 + v * 4) * Math.sin(v * 9 + u * 12.6) * (1 - v); return [p[0] * (1 + n), p[1], p[2] * (1 + n), p[3], p[4], p[5]]; };
      const list = [], N = 56, M = 18, doors = 0.36 * open; for (let j = 0; j < M; j++) for (let a = 0; a < N; a++) { if (open && j / M < 0.76 && angle((a + 0.5) / N) < doors) continue; list.push([a / N, (a + 1) / N, j / M, (j + 1) / M, [1, 1, 1], 0]); }
      i.add(mesh(smooth(f, list, N, M), mats[4])); if (open) i.add(mesh(smooth((u, v) => { const p = f(u, v); return [p[0] * 0.995, p[1], p[2] * 0.995]; }, list.filter(q => q[2] < 0.2), N, M), snow));          // from inside, the foot of the wall stays
      if (open) { const hole = mesh(new THREE.CircleGeometry(0.46 * open, 16), darkPit, false); hole.scale.set(1, 1.9, 1); hole.position.set(0, land(0, 1.5) + 0.32, (K.round + 0.02)); hole.rotation.x = -0.12; i.add(hole); const arch = new THREE.TorusGeometry(0.58, 0.15, 10, 20, Math.PI); arch.scale(open, 2.8 * open, 1.6); arch.userData.own = true; const o = mesh(arch, mats[4]); o.position.set(0, land(0, 1.6) - 0.02, K.round + 0.2); i.add(o); }
    },
  };
  // One closed skin with shared corners, for snow.
  const smooth = (f, list, N, M) => { const P = [], C = [], U = [], I = []; for (let j = 0; j <= M; j++) for (let a = 0; a <= N; a++) { const p = f(a / N, j / M); P.push(p[0], p[1], p[2]); C.push(1, 1, 1); U.push(a / N, j / M); } for (const [u, , v] of list) { const a = Math.round(u * N), j = Math.round(v * M), b = j * (N + 1) + a; I.push(b, b + 1, b + N + 1, b + 1, b + N + 2, b + N + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const q = g.attributes.normal; for (let j = 0; j <= M; j++) { const a = j * (N + 1), b = a + N, x = q.getX(a) + q.getX(b), y = q.getY(a) + q.getY(b), z = q.getZ(a) + q.getZ(b), l = Math.hypot(x, y, z) || 1; for (const k of [a, b]) q.setXYZ(k, x / l, y / l, z / l); } g.userData.own = true; return g; };

  function lodge(t, g, r) {
    const [i, land] = start(t, g), K = LODGES[t.kind]; if (!t.done) { stakes(i, land, (K.round || K.half || 1.35) * (K.round ? 0.8 : 1)); if (t.kind !== 'pithouse' && t.kind !== 'hollow') return; }
    const mats = roofMats(t, skins, layered, mossy, bark, snow, green, bark); dry(mats[1]); mats[5].userData.least = mats[6].userData.least = 0.3;          // the bones of it stay in sight from inside
    B[t.kind](t, i, r, land, mats);
  }

  // Four legs, a floor of poles, a small box of sticks laid like logs, and a mossy roof. The ladder leans against it.
  function cache(t, g, r) {
    const [i, land] = start(t, g), h = 0.72, F = 2.25, st = stageOf(t), wood = [], small = []; if (!t.done) return stakes(i, land, 0.8);
    const legs = st.i > 0 ? 4 : st.n; for (let k = 0; k < legs; k++) { const [x, z] = [[-1, -1], [1, 1], [1, -1], [-1, 1]][k]; wood.push(rod([x * (h + 0.1), land(x * h, z * h) - 0.15, z * (h + 0.1)], [x * h, F + 0.05, z * h], stick, 3.2)); }
    const fl = stageShare(t, 1); if (fl) { for (const z of [-1, 1]) wood.push(rod([-h - 0.3, F, z * h], [h + 0.3, F, z * h], stick, 2.6)); const n = Math.round(fl * 12); for (let k = 0; k < n; k++) { const x = lerp(-h - 0.12, h + 0.12, k / 11); wood.push(rod([x, F + 0.08, -h - 0.28], [x + (r() - 0.5) * 0.02, F + 0.08, h + 0.28], stick, 2, 0.8 + r() * 0.35)); } }
    const rows = Math.round(stageShare(t, 2) * 8), q = 0.7; for (let k = 0; k < rows; k++) { const y = F + 0.17 + k * 0.09; for (const s of [-1, 1]) { wood.push(rod([-q - 0.12, y, s * q], [q + 0.12, y, s * q], stick, 2.1, 0.85 + r() * 0.3), rod([s * q, y + 0.045, -q - 0.12], [s * q, y + 0.045, q + 0.12], stick, 2.1, 0.85 + r() * 0.3)); } }
    if (stageShare(t, 2) >= 1) { const y = F + 0.9; small.push(rod([0, y + 0.42, -q - 0.28], [0, y + 0.42, q + 0.28], stick, 2.2)); for (let k = 0; k < 7; k++) { const z = lerp(-q - 0.2, q + 0.2, k / 6); for (const s of [-1, 1]) small.push(rod([s * (q + 0.26), y - 0.08, z], [-s * 0.04, y + 0.46, z], stick, 1.4, 0.9)); } for (const s of [-1, 1]) for (let x = -q + 0.09; x < q; x += 0.09) small.push(rod([x, y - 0.04, s * q], [x, y + 0.4 * (1 - Math.abs(x) / q), s * q], stick, 1.8, 0.85)); }
    i.add(mesh(gather(wood), bark)); if (small.length) i.add(mesh(gather(small), bark));
    const on = stageShare(t, 3); if (on) for (const s of [-1, 1]) { const y = F + 0.86, f = (u, v) => [s * (q + 0.32) * (1 - v), lerp(y - 0.08, y + 0.5, v), lerp(-q - 0.3, q + 0.3, u), s * 0.5, 0.86, 0], list = []; for (let k = 0; k < 6 * on; k++) list.push([(k % 3) / 3, (k % 3 + 1.08) / 3, k < 3 ? 0 : 0.48, k < 3 ? 0.56 : 1, [1.9, 1.85, 1.5], 0.03]); i.add(mesh(sheet(f, list, r), mossy)); if (on >= 1) i.add(mesh(gather([0.2, 0.75].map(v => { const p = f(0, v), e = f(1, v); return rod([p[0] + p[3] * 0.13, p[1] + p[4] * 0.13, p[2] - 0.05], [e[0] + e[3] * 0.13, e[1] + e[4] * 0.13, e[2] + 0.05], stick, 1.4); })), bark)); }
    if (on >= 1) { const l = []; for (const x of [-0.17, 0.17]) l.push(rod([x, land(x, 1.35) - 0.03, 1.42], [x, F + 0.35, h + 0.3], stick, 1.7)); for (let k = 1; k < 8; k++) { const v = k / 8; l.push(rod([-0.25, lerp(0, F + 0.35, v), lerp(1.42, h + 0.3, v)], [0.25, lerp(0, F + 0.35, v) + 0.01, lerp(1.42, h + 0.3, v)], stick, 1.2)); } i.add(mesh(gather(l), green)); }
  }
  return { lodge, cache };
}
