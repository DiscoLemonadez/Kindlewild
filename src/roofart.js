// Draws one square of roofing: poles laid close, then boughs and moss, or birch bark held down with more poles.
import * as THREE from 'three';
import { POLES, coversOf } from './roofing.js';

export function roofShapes({ mesh, rod, gather, stick, bark, birch, layered, mossy, dry, roofMats, sprays, lit, darkPit, view }) {
  return function slab(t, g, r) {
    const inner = new THREE.Group(); inner.rotation.y = t.rot; g.add(inner); const lift = t.up - view.g.world.height(t.x, t.z), y = (u, v) => lift + t.su * u + t.sv * v, turn = t.way ? (a, b) => [a, b] : (a, b) => [b, a];          // a across the poles, b along them
    const [logM, mossM, leafM, barkM, holeM] = roofMats(t, bark, mossy, layered, birch, darkPit), at = (a, b, up) => { const [u, v] = turn(a, b); return [u, y(u, v) + up, v]; }; dry(leafM);
    if (!t.poles) { inner.add(mesh(gather([[-0.5, -0.5, 0.5, -0.5], [0.5, -0.5, 0.5, 0.5], [0.5, 0.5, -0.5, 0.5], [-0.5, 0.5, -0.5, -0.5]].map(([a, b, c, d]) => rod(at(a, b, 0.03), at(c, d, 0.03), stick, 0.35, 1.5))), logM)); return; }          // only cord, to mark it
    // Where a post holds it, a pole lies across the post and the others reach out to it.
    const props = (t.props || []).map(([u, v]) => (t.way ? [u, v] : [v, u])), lo = Math.min(-0.6, ...props.map(p => p[1] - 0.12)), hi = Math.max(0.6, ...props.map(p => p[1] + 0.12)), n = t.poles < POLES ? 4 : 8, list = []; for (const [a, b] of props) list.push(rod(at(Math.min(-0.56, a - 0.14), b, -0.045), at(Math.max(0.56, a + 0.14), b, -0.045), stick, 2.1, 0.9));
    for (let i = 0; i < n; i++) { const a = -0.46 + i * 0.92 / (n - 1) + (r() - 0.5) * 0.02; list.push(rod(at(a, lo - r() * 0.05, 0.04), at(a + (r() - 0.5) * 0.03, hi + r() * 0.05, 0.04), stick, 1.5 + r() * 0.35, 0.8 + r() * 0.35)); }
    inner.add(mesh(gather(list), logM)); if (!t.cover) return; const part = t.cover / coversOf(t), up = new THREE.Vector3(-t.su, 1, -t.sv).normalize(), V = 0.22, open = (a, b) => t.vent && Math.abs(a) < V && Math.abs(b) < V;
    const holds = () => [-0.3, 0.3].map(a => rod(at(-0.6, a, 0.2), at(0.6, a + (r() - 0.5) * 0.06, 0.2), stick, 1.2, 0.85 + r() * 0.3));          // across, to weigh it down
    // A thick pad that runs a little past the square, so that neighbors close up.
    const N = 10, pad = (tone, thick, wave) => {
      const P = [], C = [], U = [], I = [], E = 0.56, id = (i, j) => j * (N + 1) + i; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const a = (i / N * 2 - 1) * E, b = -E + j / N * 2 * E * part, edge = i === 0 || i === N || j === 0 || (j === N && part >= 1), q = at(a, b, edge ? 0.045 : thick + wave * Math.sin(a * 9 + t.x * 3) * Math.sin(b * 8 + t.z * 5) + r() * 0.025), m = (edge ? 0.6 : 0.85) + r() * 0.3; P.push(...q); C.push(...tone.map(c => c * m)); const [u, v] = turn(a, b); U.push((t.x + u) * 0.55, (t.z + v) * 0.55); }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N * 2 - 1) * E, b = -E + (j + 0.5) / N * 2 * E * part; if (open(a, b)) continue; const q = [id(i, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1)]; I.push(...(t.way ? [q[0], q[2], q[1], q[1], q[2], q[3]] : [q[0], q[1], q[2], q[1], q[3], q[2]])); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals(); geo.userData.own = true; return geo;
    };
    if (t.skin === 'bark') {
      // Sheets lapped like shingles, each a little curled.
      const all = [], k = Math.round(part * 9); for (let i = 0; i < k; i++) { const a = -0.38 + (i % 3) * 0.38 + (r() - 0.5) * 0.05, b = -0.36 + Math.floor(i / 3) * 0.36, geo = new THREE.PlaneGeometry(0.46, 0.48, 3, 2).rotateX(-Q), p = geo.attributes.position, m = 0.5 + r() * 0.32, col = []; for (let j = 0; j < p.count; j++) { const x = p.getX(j), z = p.getZ(j), q = at(a + x, b + z, 0.12 + (i % 3) * 0.016 - z * 0.13 + 0.3 * x * x + r() * 0.012); p.setXYZ(j, ...q); { const e = Math.abs(x) > 0.22 || Math.abs(z) > 0.23 ? 0.62 : 1; col.push(m * e, m * 0.93 * e, m * 0.8 * e); } } geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (!t.way) geo.index.array.reverse(); geo.computeVertexNormals(); geo.userData.own = true; if (!open(a, b)) all.push(mesh(geo, barkM)); }
      for (const o of all) inner.add(o); if (part >= 1) inner.add(mesh(gather(holds()), logM));
    } else {
      inner.add(mesh(pad([1, 1, 1], 0.14, 0.03), mossM));
      const cards = sprays(Math.round(64 * part), r, () => { let a, b; do { a = (r() * 2 - 1) * 0.56; b = -0.56 + r() * 1.12 * part; } while (t.vent && Math.abs(a) < V + 0.14 && Math.abs(b) < V + 0.14); return at(a, b, 0.16 + r() * 0.05); }, up, 0.5), o = mesh(lit(gather(cards)), leafM); o.userData.rim = true; inner.add(o); if (part >= 1) inner.add(mesh(gather(holds()), logM));
    }
    if (t.vent && part >= 1) { const hole = mesh(new THREE.PlaneGeometry(V * 2.1, V * 2.1).rotateX(-Q), holeM, false); hole.geometry.userData.own = true; hole.position.set(0, y(0, 0) + 0.09, 0); inner.add(hole); const e = V + 0.04; inner.add(mesh(gather([[-e, -e, e, -e], [e, -e, e, e], [e, e, -e, e], [-e, e, -e, -e]].map(([a, b, c, d]) => rod(at(a, b, 0.2), at(c, d, 0.2), stick, 1.5, 1))), logM)); }
  };
}
const Q = Math.PI / 2;
