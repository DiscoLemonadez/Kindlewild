// Shapes of what keeps and catches food: drying rack, hung bundle, cold cache, nets, lines and weirs. Drawn with the same paint and pieces as everything in props.js.
import * as THREE from 'three';
import { isCloth } from './drying.js';

export function campShapes({ mesh, pole, rod, gather, stick, thin, unit, pebble, bark, rope, plain, stone, cloth, darkPit, bare, view, clump }) {
  const ball = new THREE.SphereGeometry(1, 9, 6), box = new THREE.BoxGeometry(1, 1, 1);
  const at = (geo, shade, [x, y, z], [a, b, c], [rx, ry, rz] = [0, 0, 0]) => ({ geo, shade, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(a, b, c)) });
  const hex = c => new THREE.Color(c).toArray(), RAW = { meat: hex(0x743029), fillet: hex(0x9a7460) }, DRY = { drymeat: hex(0x3a2018), dryfish: hex(0x7a5c38), cooked: hex(0x4d2f1c), cookfish: hex(0x7d5c34) }, SACK = hex(0x756a4c), STRAP = hex(0x4a3b28), CORK = hex(0x86684a), HEAP = { fish: hex(0x5e6562), meat: hex(0x743029) };
  const turned = (t, g) => { const i = new THREE.Group(); i.rotation.y = t.rot || 0; g.add(i); return i; };
  const mix = (a, b, k) => a.map((c, i) => c + (b[i] - c) * k);
  // A strip of loose mesh hanging from a line: h(x) is its top, low(x) its foot, torn how much of it is missing.
  const webbing = (half, top, low, r, torn = 0, step = 0.13, z = 0) => {
    const out = [], n = Math.round(half * 2 / step), rows = 4;
    const p = (i, k) => { const x = -half + i / n * half * 2, a = top(x), b = low(x); return [x, a + (b - a) * k / rows, z + Math.sin(k * 0.8 + x * 2) * 0.05 * k / rows]; };
    for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) {
      if (torn > 0.3 && Math.hypot((i / n - 0.6) * 4, k / rows - 0.6) < torn * 0.8) continue;
      const odd = (i + k) % 2; out.push(rod(p(i + (odd ? 1 : 0), k), p(i + (odd ? 0 : 1), k + 1), unit, 0.0042, 0.95 + r() * 0.3));
    }
    return out;
  };

  return {
    // Two crossed pairs of legs, three poles between them, and the strips folded over.
    rack(t, g, r) {
      if (t.loft) {          // poles across, up under the roof, with the strips folded over them
        const i = turned(t, g), wood = [], strips = [], bars = 4, L = (t.wide || 1.8) / 2, H = t.high || 1.62, gap = (t.deep || 1.4) / bars; let n = 0;
        for (let k = 0; k < bars; k++) wood.push(rod([-L, H, (k - 1.5) * gap], [L, H + 0.02, (k - 1.5) * gap], stick, 1, 0.9));
        for (const s of t.items) if (!isCloth(s.id)) for (let k = 0; k < s.n && n < 36; k++, n++) { const z = (n % bars - 1.5) * gap, x = -L + 0.15 + Math.floor(n / bars) * ((L * 2 - 0.3) / 8), long = 0.2 + r() * 0.08, raw = RAW[s.id], tone = raw ? mix(raw, DRY[s.id === 'meat' ? 'drymeat' : 'dryfish'], (s.dry || 0) * 0.85) : DRY[s.id] || SACK, w = raw ? 0.05 - 0.014 * (s.dry || 0) : 0.034; for (const q of [-1, 1]) strips.push(at(ball, tone.map(c => c * (0.9 + r() * 0.25)), [x, H - long * 0.45, z + q * 0.027], [w, long * 0.56, 0.011], [q * 0.06, (r() - 0.5) * 0.5, 0])); }
        i.add(mesh(gather(wood), bark)); if (strips.length) i.add(mesh(gather(strips), plain)); return;
      }
      g.add(bare(0.6, t)); const i = turned(t, g), wood = [], ties = [], strips = [], L = 0.78, H = 1.12;
      for (const s of [-1, 1]) for (const q of [-1, 1]) wood.push(rod([s * L + (r() - 0.5) * 0.05, -0.08, q * 0.4], [s * (L - 0.03), H + 0.12, -q * 0.09], stick, 1.05, 0.85 + r() * 0.3));
      const bars = [[H, 0], [0.82, 0.13], [0.82, -0.13]];
      for (const [y, z] of bars) wood.push(rod([-L - 0.16, y + r() * 0.02, z], [L + 0.16, y + r() * 0.02, z], stick, 0.8, 0.95));
      for (const s of [-1, 1]) for (const [y, z] of bars) for (let k = 0; k < 3; k++) ties.push(at(box, 0.8 + k * 0.1, [s * (L - 0.015) + (k - 1) * 0.016, y, z], [0.013, 0.062, 0.062], [0.3 * k, 0, 0]));
      let n = 0;
      for (const s of t.items) if (!isCloth(s.id)) for (let k = 0; k < s.n && n < 18; k++, n++) {
        const [y, z] = bars[n % 3], x = -L + 0.13 + Math.floor(n / 3) * ((L * 2 - 0.26) / 5) + (n % 3) * 0.045, long = 0.2 + r() * 0.08, raw = RAW[s.id], tone = raw ? mix(raw, DRY[s.id === 'meat' ? 'drymeat' : 'dryfish'], (s.dry || 0) * 0.85) : DRY[s.id] || SACK, w = raw ? 0.05 - 0.014 * (s.dry || 0) : 0.034;
        for (const q of [-1, 1]) strips.push(at(ball, tone.map(c => c * (0.9 + r() * 0.25)), [x + (r() - 0.5) * 0.02, y - long * 0.45, z + q * 0.027], [w, long * 0.56, 0.011], [q * 0.06, (r() - 0.5) * 0.5, (r() - 0.5) * 0.1]));
        strips.push(at(ball, tone, [x, y + 0.018, z], [w, 0.014, 0.036]));
      }
      i.add(mesh(gather(wood), bark), mesh(gather(ties), rope)); if (strips.length) i.add(mesh(gather(strips), plain));
      if (t.cover === 'netting') for (const q of [-1, 1]) { const o = mesh(gather(webbing(L + 0.1, () => 0, () => -0.8, r, 0, 0.15)), rope, false); o.position.set(0, H + 0.1, q * 0.03); o.rotation.x = -q * 0.4; i.add(o); }
      if (t.cover === 'poncho') { const geo = new THREE.PlaneGeometry(L * 2 + 0.4, 1.0, 10, 8), p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getY(k); p.setXYZ(k, x, H + 0.1 - Math.abs(z) * 0.72 - 0.03 * Math.cos(x * 2) + 0.012 * Math.sin(x * 9 + z * 5), z); } geo.computeVertexNormals(); i.add(mesh(geo, cloth)); }
    },
    store(t, g, r) {
      if (t.kind === 'hoist') {
        // The line runs up over a limb, back down to the trunk, and is tied off there.
        const i = turned(t, g), high = t.rope ? 2.7 : 1.95, k = Math.min(1, 0.45 + t.items.reduce((n, s) => n + s.n, 0) * 0.05), a = 0.2 + k * 0.13, tall = 0.26 + k * 0.2, lines = [], bits = [], R = t.rope ? 0.014 : 0.0085, top = high + tall + 1.0, back = -1.05 + 0.2;
        if (t.items.length) {
          bits.push(at(ball, SACK, [0, high, 0], [a, tall, a * 0.95]), at(ball, SACK.map(c => c * 0.9), [0, high + tall * 0.86, 0], [a * 0.34, tall * 0.34, a * 0.34]));
          for (let q = 0; q < 6; q++) { const y = high - tall * 0.8 + q * tall * 0.3, w = a * Math.sqrt(Math.max(0.05, 1 - ((y - high) / tall) ** 2)); for (let j = 0; j < 9; j++) { const b = j / 9 * 6.283, c = (j + 1) / 9 * 6.283, up = t.bag ? 0.07 : 0; if (!t.bag && q % 2) continue; lines.push(rod([Math.cos(b) * w * 1.03, y, Math.sin(b) * w * 1.0], [Math.cos(c) * w * 1.03, y + (j % 2 ? up : -up), Math.sin(c) * w * 1.0], unit, t.bag ? 0.005 : 0.008, 1.1)); } }
        }
        lines.push(rod([0, high + tall * 1.1, 0], [0, top, -0.1], unit, R), rod([0, top, -0.1], [0.12, 0.8, back], unit, R));
        const limb = [rod([0, top - 0.3, -1.2], [0, top + 0.02, 0.35], stick, 1.7, 0.7)];
        for (let q = 0; q < 4; q++) lines.push(at(new THREE.TorusGeometry(0.17, R * 1.1, 5, 14).rotateX(Math.PI / 2), 0.85 + q * 0.06, [0, 0.76 + q * 0.03, -1.05], [1, 1, 1]));
        i.add(mesh(gather(lines), rope), mesh(gather(limb), bark)); if (bits.length) i.add(mesh(gather(bits), plain));
      } else if (t.kind === 'pit') {
        g.add(bare(0.85, t)); const hole = mesh(new THREE.CircleGeometry(0.4, 18).rotateX(-Math.PI / 2), darkPit, false); hole.position.y = 0.04; g.add(hole);
        for (let k = 0; k < 7; k++) { const b = k / 6 * 6.283, d = k < 6 ? 0.24 + r() * 0.04 : 0, o = mesh(pebble[k % 3], stone); o.scale.set(0.22 + r() * 0.05, 0.085, 0.19 + r() * 0.04); o.rotation.set((r() - 0.5) * 0.2, r() * 6, (r() - 0.5) * 0.2); o.position.set(Math.cos(b) * d, k < 6 ? 0.07 : 0.17, Math.sin(b) * d); g.add(o); }
        for (let k = 0; k < 9; k++) { const b = k / 9 * 6.283 + r(), o = mesh(pebble[k % 3], stone); o.scale.setScalar(0.06 + r() * 0.03); o.position.set(Math.cos(b) * 0.5, 0.02, Math.sin(b) * 0.5); g.add(o); }
      } else if (t.kind === 'stream') {
        const i = turned(t, g), up = -t.y, bits = [], lines = [];
        for (let k = 0; k < 5; k++) bits.push(at(ball, (k % 2 ? HEAP.fish : SACK).map(c => c * 0.75), [(r() - 0.5) * 0.22, up - 0.03 + r() * 0.05, (r() - 0.5) * 0.18], [0.14, 0.06, 0.08], [0, r() * 6, 0]));
        for (let k = 0; k < 7; k++) { const b = k / 7 * 3.14; lines.push(rod([Math.cos(b) * 0.26, up - 0.06, Math.sin(b) * 0.22], [-Math.cos(b) * 0.05, up + 0.1, -0.03], unit, 0.005, 1.1), rod([Math.cos(b) * 0.26, up - 0.06, -Math.sin(b) * 0.22], [Math.cos(b) * 0.05, up + 0.1, 0.03], unit, 0.005, 1)); }
        lines.push(rod([0, up + 0.1, 0], [0.75, up + 0.33, 0.1], unit, 0.009)); i.add(mesh(gather(bits), plain), mesh(gather(lines), rope), pole([0.75, up - 0.35, 0.1], [0.8, up + 0.4, 0.1], stick, bark, 1.1));
      } else for (let k = 0; k < 5; k++) { const b = k * 2.1, o = mesh(ball, new THREE.MeshLambertMaterial({ color: 0xaeb4b8 })); o.scale.set(0.34, 0.13, 0.3); o.position.set(Math.cos(b) * 0.2, 0.05 + (k === 0 ? 0.08 : 0), Math.sin(b) * 0.2); g.add(o); }
    },
    // Everything set to catch something. False for the kinds props.js draws itself.
    trap(t, g, r) {
      const up = -t.y;
      if (t.tie) {          // the cord he hauls it in by, from its near end to a stake on the bank
        const i = turned(t, g), c = Math.cos(t.rot || 0), s = Math.sin(t.rot || 0), dx = t.tie.x - t.x, dz = t.tie.z - t.z, x = dx * c - dz * s, z = dx * s + dz * c, land = view.g.world.height(t.tie.x, t.tie.z) - t.y, low = Math.max(land, up);
        const net = t.trap === 'net' || t.trap === 'gillnet', from = net ? [Math.sign(x) * Math.max(1.1, t.wide || 1.1), up + 0.42, 0] : t.trap === 'line' ? [0.03, up + 0.7, 0.31] : [0, up + 0.05, -0.4], to = [x, low + 0.24, z], mid = [(from[0] + to[0]) / 2, Math.max(up + 0.03, (from[1] + to[1]) / 2 - 0.12), (from[2] + to[2]) / 2];
        i.add(pole([x, land - 0.15, z], [x + 0.03, low + 0.34, z], stick, bark, 0.8), mesh(gather([rod(from, mid, unit, 0.012), rod(mid, to, unit, 0.012)]), rope));
      }
      if (t.trap === 'net' || t.trap === 'gillnet') {
        const i = turned(t, g), half = Math.max(1.1, t.wide || 1.1), fine = t.trap === 'gillnet', line = x => up + 0.1 - 0.05 * Math.cos(x / half * 1.4), lines = [], floats = [];
        for (const s of [-1, 1]) i.add(pole([s * half, Math.min(-0.2, up - 0.5), 0], [s * half + s * 0.04, up + 0.62, 0], stick, bark, 1.1));
        const n = 12; for (let k = 0; k < n; k++) { const a = -half + k / n * half * 2, b = a + half * 2 / n; lines.push(rod([a, line(a), 0], [b, line(b), 0], unit, fine ? 0.007 : 0.011)); if (k % 2) floats.push(at(ball, CORK, [a, line(a), 0], [0.055, 0.032, 0.032])); }
        for (const s of [-1, 1]) lines.push(rod([s * half, line(half), 0], [s * (half + 0.02), up + 0.42, 0], unit, 0.01));
        lines.push(...webbing(half - 0.05, line, x => Math.max(up - 0.42, -0.05), r, t.wear || 0, fine ? 0.1 : 0.15));
        for (let k = 0; k < (t.weed || 0) * 14; k++) { const o = clump(k); o.scale.setScalar(0.17 + r() * 0.12); o.position.set((r() - 0.5) * half * 1.8, up + 0.02 - r() * 0.05, 0.03); o.rotation.set(-0.9, r() * 6, r() * 6); i.add(o); }
        for (let k = 0; k < Math.min(3, t.n || 0); k++) floats.push(at(ball, HEAP.fish, [-half * 0.5 + k * half * 0.5, up - 0.01, 0.05], [0.17, 0.05, 0.05], [0, 0.4 - k * 0.3, 0.15]));
        i.add(mesh(gather(lines), rope), mesh(gather(floats), plain)); return true;
      }
      if (t.trap === 'line') {
        const i = turned(t, g); i.add(pole([0, Math.min(-0.15, up - 0.3), 0.55], [0.03, up + 0.75, 0.3], stick, bark, 0.9));
        i.add(mesh(gather([rod([0.03, up + 0.73, 0.31], [0.02, up + 0.02, -0.55], unit, 0.0045), at(ball, 1, [0.03, up + 0.72, 0.31], [0.022, 0.03, 0.022])]), rope), mesh(gather([at(ball, CORK, [0.02, up + 0.025, -0.55], [0.05, 0.035, 0.035])]), plain)); return true;
      }
      if (t.trap === 'weir') {
        const i = turned(t, g), w = (t.wide || 2.4) + 0.4, n = Math.round(w * 2 / 0.2), done = (t.work || 1) / 4, world = view.g.world, c = Math.cos(t.rot || 0), s = Math.sin(t.rot || 0);
        const land = (x, z) => world.height(t.x + x * c + z * s, t.z - x * s + z * c) - t.y;
        for (let k = 0; k < n * done; k++) for (let row = 0; row < 2; row++) { const x = -w + (k + row * 0.5) / n * w * 2, z = Math.abs(x) * 0.42 - 0.3; if (Math.abs(x) < 0.2) continue; const base = land(x, z), o = mesh(pebble[(k + row) % 3], stone); if (base > up + 0.2) continue; o.scale.set(0.15 + r() * 0.05, 0.14 + r() * 0.04, 0.14 + r() * 0.05); o.rotation.y = r() * 6; o.position.set(x + (r() - 0.5) * 0.05, row ? Math.max(base + 0.16, up + 0.0) : Math.max(base + 0.03, up - 0.16), z + (r() - 0.5) * 0.08); i.add(o); }
        if (done >= 1) { 
          // Stakes in a ring, open where the wall leads in, and thin sticks woven in and out between them, close enough to hold a fish.
          const sticks = [], N = 17, ring = k => Math.PI / 2 + 0.36 + k / N * 5.563, spot = (k, d) => [Math.cos(ring(k)) * d, -0.95 + Math.sin(ring(k)) * d], foot = Array.from({ length: N + 1 }, (_, k) => Math.max(up - 0.3, land(...spot(k, 0.5))));
          for (let k = 0; k <= N; k++) { const [x, z] = spot(k, 0.5); sticks.push(rod([x, up - 0.4, z], [x * 1.03 + (r() - 0.5) * 0.03, up + 0.27 + r() * 0.1, z + (r() - 0.5) * 0.03], stick, 0.62, 0.85 + r() * 0.3)); }
          const bent = (k, row) => { const [x, z] = spot(k, (k + row) % 2 ? 0.522 : 0.478), low = foot[k] + 0.02; return [x, low + (up + 0.2 - low) * row / 8 + Math.sin(k * 1.7 + row * 2.3) * 0.008, z]; };
          for (let row = 0; row < 9; row++) { const shade = 0.75 + r() * 0.5; for (let k = 0; k < N; k++) sticks.push(rod(bent(k, row), bent(k + 1, row), stick, 0.5, shade)); }
          i.add(mesh(gather(sticks), bark)); const f = []; for (let k = 0; k < Math.min(4, t.n || 0); k++) f.push(at(ball, HEAP.fish, [(r() - 0.5) * 0.4, up - 0.02, -0.95 + (r() - 0.5) * 0.4], [0.16, 0.035, 0.045], [0, r() * 6, 0])); if (f.length) i.add(mesh(gather(f), plain)); }
        return true;
      }
      if (t.trap === 'mesh') { const i = turned(t, g); for (const s of [-1, 1]) i.add(pole([s * 0.55, -0.08, 0], [s * 0.53, 0.62, 0], stick, bark, 0.8)); i.add(mesh(gather([rod([-0.54, 0.56, 0], [0.54, 0.56, 0], unit, 0.007), ...webbing(0.53, x => 0.56 - 0.05 * Math.cos(x * 2.4), () => 0.02, r, 0, 0.1)]), rope)); return true; }
      if (t.trap === 'birdsnare') {                             // a low fence of brush, with the loop hung in its one gap
        const i = turned(t, g), bits = []; for (const s of [-1, 1]) { bits.push(rod([s * 0.13, -0.05, 0], [s * 0.12, 0.42, 0], stick, 0.7)); for (let k = 0; k < 9; k++) { const x = s * (0.2 + k * 0.085); bits.push(rod([x, -0.04, (r() - 0.5) * 0.08], [x + (r() - 0.5) * 0.14, 0.24 + r() * 0.12, (r() - 0.5) * 0.12], stick, 0.4, 0.75 + r() * 0.5)); } bits.push(rod([s * 0.14, 0.17, 0.03], [s * 0.95, 0.13 + r() * 0.05, -0.03], stick, 0.5)); }
        bits.push(rod([-0.17, 0.39, 0], [0.17, 0.4, 0], stick, 0.6)); i.add(mesh(gather(bits), bark), mesh(gather([at(new THREE.TorusGeometry(0.085, 0.008, 5, 16), 1, [0, t.n ? 0.1 : 0.19, 0], t.n ? [0.6, 0.7, 1] : [1, 1, 1]), rod([0, 0.27, 0], [0, 0.39, 0], unit, 0.007)]), rope)); return true;
      }
      if (t.trap === 'squirrelpole') {                          // it leans the way it is turned, on to the trunk
        const i = turned(t, g), A = [0, -0.05, -0.55], B = [0, 2.15, 1.1], on = k => A.map((v, j) => v + (B[j] - v) * k), loops = []; i.add(mesh(gather([rod(A, B, stick, 2.1)]), bark));
        for (let k = 0; k < 5; k++) { const [, y, z] = on(0.3 + k * 0.14), s = k % 2 ? 1 : -1; loops.push(at(new THREE.TorusGeometry(0.055, 0.0075, 5, 14), 1, [s * 0.02, y + 0.095, z], [1, 1, 1], [0.6, 0, 0]), rod([s * 0.05, y, z], [s * 0.04, y + 0.06, z], unit, 0.0075)); }
        i.add(mesh(gather(loops), rope)); return true;
      }
      if (t.trap === 'wiresnare') { const i = turned(t, g), brass = 0.95; i.add(pole([0.16, -0.05, 0], [0.13, 0.4, 0], stick, bark, 0.75), mesh(gather([at(new THREE.TorusGeometry(0.095, 0.0055, 5, 18), hex(0x9a7a3a).map(c => c * brass * 2.2), [0, 0.2, 0], [1, 1, 1]), rod([0.09, 0.23, 0], [0.14, 0.34, 0], unit, 0.0055, hex(0x9a7a3a).map(c => c * 2.2))]), plain)); return true; }
      return false;
    },
  };
}
