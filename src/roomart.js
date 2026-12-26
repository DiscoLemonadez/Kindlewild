// Draws walls, doorways and roofs a load at a time, so a building grows as the work is done.
import { flapping, clothUv } from './clothart.js';
import { bellied, hangs, untied } from './canvas.js';
import * as THREE from 'three';
import { stepsOf, halfOf, rafters, covers, TALL, roomAt } from './rooms.js';
import { SILL, LINTEL, HALF } from './windows.js';
import { clamp, lerp } from './rng.js';

const HOLE = new THREE.MeshBasicMaterial({ color: 0x0b0906 }), VENT = 0.36;          // half the width of a smoke hole
export function roomShapes({ pebble, stone, roofOf, cloth, skin: hideSkin, birchFlat, mesh, rod, gather, stick, bark, green, wood, end, boughs, layered, mound, mossy, dry, roofMats, view }) {
  const COURSE = 0.218, R = 0.119, round = v => Math.round(v * 50) / 50;
  // One length of log along x, from a to b, the same thickness all the way so the pieces of a long wall read as whole logs.
  const logs = new Map(), log = (a, b) => { const k = a + ',' + b; if (!logs.has(k)) { const g = new THREE.CylinderGeometry(R, R, b - a, 10, 1, true).rotateZ(Math.PI / 2).translate((a + b) / 2, 0, 0), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.6, p.getX(i) * 0.6); logs.set(k, g); } return logs.get(k); };
  const cap = new THREE.CircleGeometry(R, 12).rotateY(Math.PI / 2), slab = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, shade = 1) => ({ geo: slab, shade, matrix: new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z) });
  // Loose sprays laid over a face. put(k) gives a place, n the way out from it.
  const sprays = (n, r, put, out, size) => { const list = [], x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(); for (let i = 0; i < n; i++) { const p = put(i); z.copy(out).add(y.set((r() - 0.5) * 0.5, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5)).normalize(); x.set((r() - 0.5) * 0.9, -1, (r() - 0.5) * 0.9).addScaledVector(z, -x.dot(z)).normalize(); y.crossVectors(z, x).normalize(); const s = size * (0.8 + r() * 0.5); list.push({ geo: boughs[Math.floor(r() * 3)], shade: 0.75 + r() * 0.5, matrix: new THREE.Matrix4().makeBasis(x.clone().multiplyScalar(s), y.clone().multiplyScalar(s * 0.62), z).setPosition(p[0], p[1], p[2]) }); } return list; };
  const lit = geo => { const q = geo.attributes.normal, n = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { n.fromBufferAttribute(q, i).multiplyScalar(0.55); n.y += 0.75; n.normalize(); q.setXYZ(i, n.x, n.y, n.z); } return geo; };

  // Four boxes round an opening from y0 to y1, or one whole one.
  const around = (y, h, d, shade, y0, y1) => (y0 === undefined ? [box(0, y + h / 2, 0, 1, h, d, shade)] : [box(0, (y + Math.min(y0, y + h)) / 2, 0, 1, Math.min(y0, y + h) - y, d, shade), ...(y + h > y1 ? [box(0, (y1 + y + h) / 2, 0, 1, y + h - y1, d, shade)] : []), ...(y + h > y0 ? [-1, 1].map(q => box(q * (HALF + 0.5) / 2, (y0 + Math.min(y1, y + h)) / 2, 0, 0.5 - HALF, Math.min(y1, y + h) - y0, d, shade)) : [])]);
  // The frame of a window and what hangs over it. deep: how far the wall comes out to each side.
  function frame(t, g, r, inner, y0, y1, deep, [woodM, leafM]) {
    const list = [], z1 = deep - 0.01; for (const z of [-z1, z1]) { list.push(rod([-HALF - 0.07, y0, z], [HALF + 0.07, y0 + (r() - 0.5) * 0.015, z], stick, 1.25), rod([-HALF - 0.09, y1, z], [HALF + 0.09, y1 + (r() - 0.5) * 0.015, z], stick, 1.35)); for (const q of [-1, 1]) list.push(rod([q * HALF, y0 - 0.05, z], [q * (HALF - 0.005), y1 + 0.05, z], stick, 1.2, 0.9)); }
    if (deep > 0.09) list.push(rod([-HALF, y0 - 0.005, 0], [HALF, y0, 0], stick, 1.8, 0.9)); if (t.style !== 'brush') inner.add(mesh(gather(list), woodM)); if (!t.shut) return;
    const room = roomAt(view.g, t.x + Math.sin(t.rot) * 0.5, t.z + Math.cos(t.rot) * 0.5), out = room ? -1 : 1, z = out * (deep + 0.05), top = y1 + 0.1, low = y0 - 0.1, wide = HALF + 0.12, id = t.shut.id;          // it hangs on the outside
    inner.add(mesh(gather([rod([-wide - 0.06, top, z], [wide + 0.06, top + 0.012, z], stick, 1.1)]), woodM));
    if (id === 'boughs') { const o = mesh(lit(gather(sprays(26, r, i => [(r() - 0.5) * wide * 1.9, lerp(low + 0.14, top, Math.floor(i / 6.5) / 3), z + out * r() * 0.05], new THREE.Vector3(0, 0.25, out), 0.5))), leafM); o.userData.rim = true; inner.add(o); return; }
    const nu = 8, nv = 6, geo = new THREE.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position, soft = id === 'bark' ? 0.25 : 1, col = [];
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = 0.5 - p.getY(i), ragged = ['hide', 'scraped', 'leather'].includes(id) ? 1 : 0, side = 1 - ragged * (0.1 * Math.sin(v * 9 + 1) ** 2), foot = ragged * 0.1 * Math.cos(u * 3.3); p.setXYZ(i, u * wide * side, lerp(top, low + foot * v, v), z + out * (0.02 + soft * (0.022 * Math.sin(u * 7 + v * 2) * v + 0.02 * v))); const m = (Math.abs(u) > 0.95 || v > 0.95 ? 0.8 : 1) * (0.94 + 0.08 * Math.sin(u * 5 + v * 4)); col.push(m, m, m); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (out < 0) { const I = geo.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; } geo.computeVertexNormals(); geo.userData.own = true;
    inner.add(mesh(geo, coverMats.get(t.id)));
  }
  const coverMats = new Map();
  // How far past its own end a wall has to go, at a height, before it is in the rock it stands against. The face is felt with a few lines from outside.
  const ray = new THREE.Raycaster(), IN = 0.05;
  function face(t, e) {
    const id = t.grip && t.grip[e < 0 ? 0 : 1], o = id && !String(id).startsWith('t') && view.g.world.find(id); if (!o || o.gone || !['boulder', 'roots'].includes(o.kind)) return null;
    const parts = view.M[o.kind + (o.variant || 0)]; if (!parts) return null; const m = new THREE.Matrix4().fromArray([...view.constructor.place({ ...o, m: null, _y: null }, o.y)]), stand = parts.map(p => { const q = new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); q.matrixAutoUpdate = false; q.matrixWorld.copy(m); return q; });
    const c = Math.cos(t.rot) * e, s = -Math.sin(t.rot) * e, h = halfOf(t), from = new THREE.Vector3(), way = new THREE.Vector3(c, 0, s), kept = new Map(), base = view.g.world.height(t.x, t.z);
    return y => { const k = Math.round(y * 20); if (kept.has(k)) return kept.get(k); let far = 0, met = 0; for (const [a, b] of [[0, 0], [0.09, 0], [-0.09, 0], [0, 0.09]]) { from.set(t.x + c * (h - 0.9) - s * a, base + y + b, t.z + s * (h - 0.9) + c * a); ray.set(from, way); ray.far = 2.2; const hit = ray.intersectObjects(stand, false)[0]; if (hit) { met++; far = Math.max(far, hit.distance); } } const out = met > 1 ? Math.max(-0.5, Math.min(1.1, far - 0.9 + IN)) : null; kept.set(k, out); return out; };
  }
  function wall(t, g, r) {
    const inner = new THREE.Group(); inner.rotation.y = t.rot; g.add(inner); const w = view.g.world, here = w.height(t.x, t.z), base = t.base - here, c = Math.cos(t.rot), s = Math.sin(t.rot), H = halfOf(t);
    const low = x => w.height(t.x + c * x, t.z - s * x) - here, foot = Math.min(low(-H), low(0), low(H)) - 0.12, ends = s > 0.5 && !t.free ? [...t.ends].reverse() : t.ends, T = t.tall || TALL, faces = [face(t, -1), face(t, 1)];
    // Where the wall begins and ends at a height. Above the shoulder of a rock it stops where the last log below it did.
    const last = [0, 0], reach = (e, y) => { const f = faces[e]; if (f) { const q = f(y); if (q !== null) last[e] = q; } return last[e]; };
    // A wall cut to a slope: how high it is at x, and how far a log at a height runs before it meets the cloth.
    const S = t.tops, topAt = x => base + (S ? lerp(S[0], S[1], clamp((x + H) / (2 * H), 0, 1)) : T), span = y => { const q = [-H - reach(0, y), H + reach(1, y)]; if (S) { const k = clamp((y - base - S[0]) / (S[1] - S[0]), 0, 1), x = -H + 2 * H * k; if (S[1] > S[0]) q[0] = Math.max(q[0], k ? x : q[0]); else q[1] = Math.min(q[1], k < 1 ? x : q[1]); if (y > base + Math.max(...S)) q[1] = q[0]; } return q; }, peak = S ? Math.max(...S) : T;
    // The dark behind the logs or poles, in strips where the top slopes.
    const behind = (x0, x1, y0, down, deep, shade) => { const n = S ? 14 : 1, w = (x1 - x0) / n, out = []; for (let i = 0; i < n; i++) { const x = x0 + w * (i + 0.5), h = topAt(x) - down - y0; if (h > 0.03) out.push(box(x, y0 + h / 2, 0, w, h, deep, shade)); } return out; };
    if (!t.done) {          // a stake at each end and a line of cord along the ground
      const list = [-H, H].map(x => rod([x, low(x) - 0.1, 0], [x + (r() - 0.5) * 0.04, low(x) + (t.door ? 0.62 : 0.34), 0], stick, 0.9)); if (!t.door) list.push(rod([-H, low(-H) + 0.27, 0], [H, low(H) + 0.27, 0], stick, 0.28, 1.5));
      inner.add(mesh(gather(list), bark)); return;
    }
    const hung = t.shut && t.shut.id, [logM, cutM, woodM, leafM, darkM, stakeM, coverM] = roofMats(t, t.style === 'log' || t.style === 'stack' ? green : bark, end, wood, layered, mossy, bark, ...(hung ? [hung === 'tarp' ? cloth : hung === 'bark' ? birchFlat : hideSkin] : [])); if (hung) coverMats.set(t.id, coverM); else coverMats.delete(t.id);
    const all = stepsOf(t).length, list = [], top = base + T, lintel = Math.min(1.56, T - 0.08); dry(leafM);
    if (t.door) {
      // Two posts and a lintel, then a door of split poles, standing a little open.
      for (const x of [-0.44, 0.44]) list.push(rod([x, foot, 0], [x, top, 0], stick, 2.6)); list.push(rod([-0.54, base + lintel, 0], [0.54, base + lintel + 0.01, 0], stick, 2.6), rod([-0.5, top - 0.03, 0], [0.5, top - 0.03, 0], stick, 2.4));
      inner.add(mesh(gather(list), logM));
      if (t.done >= all) { const leaf = new THREE.Group(), p = []; for (let i = 0; i < 7; i++) p.push(rod([0.06 + i * 0.112, Math.min(base, low(-0.4 + 0.11 * i)) + 0.04 + r() * 0.03, 0], [0.06 + i * 0.112, base + lintel - 0.08 + r() * 0.04, 0], stick, 2.3, 0.85 + r() * 0.3)); for (const y of [0.35, 1.2]) p.push(rod([0.03, base + y, 0.06], [0.79, base + y + 0.02, 0.06], stick, 1.3)); leaf.add(mesh(gather(p), woodM)); leaf.position.x = -0.4; leaf.rotation.y = 0.32; inner.add(leaf); }
      return;
    }
    if (t.style === 'log') {
      const up = s > 0.5 ? COURSE / 2 : 0, full = t.gap ? all - 1 : all, n = Math.round(Math.min(1, t.done / full) * (peak < TALL - 0.03 ? Math.max(1, S ? Math.ceil((peak - up - 0.13) / COURSE) : Math.floor((peak - up) / COURSE)) : 8)), cut = k => t.gap && base + up + k * COURSE + 0.09 > base + 1.05 && base + up + k * COURSE + 0.09 < base + 1.5, ks = [3, 4, 5, 6, 7].filter(cut), under = Math.max(0, Math.ceil((base - foot) / COURSE) - 1);          // extra courses where the land falls away, so it never floats
      for (let k = -under; k < n; k++) {
        const y = base + up + k * COURSE + 0.09, o = new THREE.Group(); if (S) { const [p, q] = span(y - 0.03); if (q - p < 0.1) continue; o.add(mesh(log(round(p), round(q)), logM)); for (const e of [-1, 1]) { const c = mesh(cap, cutM); if (e < 0) c.rotation.y = Math.PI; c.position.x = e < 0 ? round(p) - 0.001 : round(q) + 0.001; o.add(c); } o.position.set(0, y, 0); inner.add(o); continue; } if (cut(k)) o.add(mesh(log(ends[0] ? -0.7 : -0.5, -HALF), logM), mesh(log(HALF, ends[1] ? 0.7 : 0.5), logM)); else o.add(mesh(log(ends[0] ? -0.7 : -0.5, ends[1] ? 0.7 : 0.5), logM));
        for (const e of [0, 1]) if (ends[e]) { const c = mesh(cap, cutM); if (!e) c.rotation.y = Math.PI; c.position.x = e ? 0.701 : -0.701; o.add(c); }
        o.position.set(0, y, 0); o.rotation.x = Math.abs(k * 7 + 3) % 6; inner.add(o);
      }
      const y0 = ks.length ? base + up + ks[0] * COURSE - 0.02 : undefined, y1 = ks.length ? base + up + ks[ks.length - 1] * COURSE + 0.2 : undefined;
      if (S && n) inner.add(mesh(gather(behind(-H, H, base + up + 0.03, 0.12, t.chink ? 0.17 : 0.05, t.chink ? 1 : 0.35)), darkM)); else if (n) { const h = n * COURSE; inner.add(mesh(gather(around(base + up + 0.03, h - 0.06, t.chink ? 0.17 : 0.05, t.chink ? 1 : 0.35, y0, y1)), darkM)); }
      if (t.gap && t.done >= all) frame(t, g, r, inner, y0, y1, R, [woodM, leafM]);
      return;
    }
    if (t.style === 'stack') {          // two pairs of thin stakes, and the logs laid between them
      const stakes = H < 0.3 ? [0] : [-H + 0.14, H - 0.14], loads = all - 1 - (t.gap ? 1 : 0), n = S ? Math.round(Math.max(0, Math.min(1, (t.done - 1) / loads)) * Math.ceil((peak - 0.13) / COURSE)) : Math.max(0, Math.min(loads, t.done - 1)) * 2, high0 = Math.min(T, loads * COURSE * 2) + 0.06, high = x => (S ? Math.max(0.3, topAt(x) - base + 0.1) : high0), cut = k => t.gap && (k === 5 || k === 6);
      for (const x of stakes) for (const q of [-1, 1]) list.push(rod([x + (r() - 0.5) * 0.05, foot - 0.1, q * (R + 0.045)], [x + (r() - 0.5) * 0.06, base + high(x) + (t.done >= all || t.tall ? r() * 0.03 - 0.15 : 0.05 + r() * 0.14), q * (R + 0.04 + r() * 0.03)], stick, 1.15 + r() * 0.25, 0.8 + r() * 0.3));
      if (t.done >= all) for (const x of stakes) list.push(rod([x, base + high(x) - 0.17, -R - 0.09], [x + 0.02, base + high(x) - 0.16, R + 0.09], stick, 0.4, 1.4));          // cord across the top holds each pair together
      inner.add(mesh(gather(list), stakeM)); const under = Math.max(0, Math.ceil((base - foot) / COURSE) - 1);
      for (let k = -under; k < n; k++) { const o = new THREE.Group(), loose = r() * 0.08; const [p, q] = span(base + k * COURSE + (S ? 0.07 : 0.1)); if (q - p < 0.1) continue; const a = p - (ends[0] && !faces[0] && !S ? loose : 0), b = q + (ends[1] && !faces[1] && !S ? 0.08 - loose : 0); if (cut(k)) o.add(mesh(log(round(a), -HALF), logM), mesh(log(HALF, round(b)), logM)); else o.add(mesh(log(round(a), round(b)), logM)); for (const e of [-1, 1]) { const c = mesh(cap, cutM); if (e < 0) c.rotation.y = Math.PI; c.position.x = e < 0 ? round(a) - 0.001 : round(b) + 0.001; o.add(c); } o.position.set(0, base + k * COURSE + 0.1, (r() - 0.5) * 0.02); o.rotation.set(r() * 6, (r() - 0.5) * 0.012, 0); inner.add(o); }
      if (t.gap && t.done >= all) frame(t, g, r, inner, base + 5 * COURSE - 0.02, base + 6 * COURSE + 0.215, R, [woodM, leafM]);
      return;
    }
    if (t.style === 'pole') {
      span(base + T * 0.4); const [x0, x1] = S ? [-H, H] : span(base + T * 0.8), wide = x1 - x0, n = Math.max(2, Math.round(wide * (t.done === 1 && !t.low ? 5 : 10))), y0 = base + SILL, y1 = base + LINTEL; for (let i = 0; i < n; i++) { const x = x0 + 0.05 + i * (wide - 0.1) / (n - 1) + (r() - 0.5) * 0.015; if (t.gap && Math.abs(x) < HALF - 0.01) list.push(rod([x, foot, (r() - 0.5) * 0.03], [x, y0, 0], stick, 2.3, 0.8 + r() * 0.35), rod([x, y1, 0], [x, top - r() * 0.07, 0], stick, 2.3, 0.8 + r() * 0.35)); else list.push(rod([x, foot, (r() - 0.5) * 0.03], [x + (r() - 0.5) * 0.02, Math.max(foot + 0.1, topAt(x) - r() * (S ? 0.03 : 0.07)), 0], stick, 2.15 + r() * 0.35, 0.8 + r() * 0.35)); }
      for (const y of t.gap && t.done > 1 ? [0.45, SILL - 0.08, LINTEL + 0.08] : t.done > 1 && T > 1 ? [0.45, T - 0.4] : [Math.min(0.45, T * 0.5)]) for (const z of t.done >= all ? [-0.075, 0.075] : [0.075]) { const [p, q] = S ? span(base + y + 0.06) : [x0, x1]; list.push(rod([p - 0.02, base + y, z], [q + 0.02, base + y + (r() - 0.5) * 0.03, z], stick, 1.2, 0.9)); }
      inner.add(mesh(gather(list), logM)); if (t.done >= all) inner.add(mesh(gather(t.gap ? around(base + 0.02, T - 0.2, 0.03, 0.4, y0, y1) : behind(x0, x1, base + 0.02, S ? 0.06 : 0.18, 0.03, 0.4)), darkM)); if (t.gap && t.done >= all) frame(t, g, r, inner, y0, y1, 0.09, [woodM, leafM]);
      return;
    }
    // Brush: stakes, sticks woven between them, then boughs hung over both faces.
    span(base + T * 0.4); const [x0, x1] = S ? [-H, H] : span(base + T * 0.7), mid = (x0 + x1) / 2, W = (x1 - x0) / 2, y0 = base + SILL, y1 = base + LINTEL, hole = (x, y) => t.gap && Math.abs(x) < HALF && y > y0 && y < y1;
    for (const x of [x0 + 0.05, ...(t.gap ? [-HALF, HALF] : W < 0.3 ? [] : [mid - W * 0.3, mid + W * 0.3]), x1 - 0.05]) list.push(rod([x, foot, 0], [x + (r() - 0.5) * 0.05, topAt(x) + (r() - 0.3) * (S ? 0.05 : 0.12), 0], stick, 1.3 + r() * 0.3));
    const rows = Math.round(clamp(t.done / (all - 1), 0, 1) * 15 * peak / TALL); for (let i = 0; i < rows; i++) for (const q of [-1, 1]) { const y = base + 0.08 + i * 0.11 + r() * 0.03, z = q * 0.03 * (i % 2 ? 1 : -1); if (hole(0, y)) list.push(rod([-0.55, y, z], [-HALF, y, -z], stick, 0.75, 0.75 + r() * 0.4), rod([HALF, y, -z], [0.55, y, z], stick, 0.75, 0.75 + r() * 0.4)); else if (S) { const [p, e] = span(y); if (e - p > 0.08) list.push(rod([p - 0.02, y, z], [e, y + r() * 0.02, -z], stick, 0.6 + r() * 0.25, 0.75 + r() * 0.4)); } else list.push(rod([x0 - 0.05, y, z], [mid + 0.02, y + r() * 0.03, -z], stick, 0.6 + r() * 0.25, 0.75 + r() * 0.4), rod([mid - 0.02, y, -z], [x1 + 0.05, y + r() * 0.03, z], stick, 0.6 + r() * 0.25, 0.75 + r() * 0.4)); }
    inner.add(mesh(gather(list), logM));
    if (t.done >= all) { const cards = []; for (const q of [-1, 1]) cards.push(...sprays(Math.max(18, Math.round(108 * W)), r, i => { let x = t.gap ? (r() - 0.5) * 1.04 : mid + (r() - 0.5) * 2.08 * W, y = (0.2 + (i % 6) * 0.27 + r() * 0.12) * (topAt(x) - base) / TALL; if (T < TALL - 0.03) y = Math.min(y, Math.max(0.12, topAt(x) - base - 0.24 - (S ? 0.25 * Math.abs(S[1] - S[0]) / (2 * H) : 0))); if (t.gap && y > SILL - 0.18 && y < LINTEL + 0.34) {  if (y < SILL + 0.05) y = SILL - 0.24; else x = Math.sign(x || 1) * (HALF + 0.17 + r() * 0.06); } return [x, base + y, q * (0.07 + r() * 0.06)]; }, new THREE.Vector3(0, 0.25, q), 0.62)); if (t.gap) for (const q of [-1, 1]) cards.push(...sprays(9, r, i => [-0.4 + i * 0.1, top - 0.06 + r() * 0.04, q * (0.09 + r() * 0.04)], new THREE.Vector3(0, 0.25, q), 0.3)); if (t.gap) frame(t, g, r, inner, y0, y1, 0.1, [woodM, leafM]); const o = mesh(lit(gather(cards)), leafM); o.userData.rim = true; inner.add(o); }
  }

  // A low gable along the longer side: a ridge, rafters in pairs, then moss and boughs laid from the eaves up.
  function roof(t, g, r) {
    if (!t.rafters) return; if (t.skin) return canvas(t, g, r);
    const inner = new THREE.Group(), turn = t.d > t.w; inner.rotation.y = turn ? Math.PI / 2 : 0; g.add(inner); const L = Math.max(t.w, t.d) / 2, S = Math.min(t.w, t.d) / 2, eave = t.base + TALL - view.g.world.height(t.x, t.z) + (t.style === 'log' ? 0.02 : -0.02), rise = 0.24 + S * 0.42, over = 0.26;
    const [logM, endM, leafM, mossM, holeM] = roofMats(t, bark, t.style === 'log' ? green : bark, layered, mossy, HOLE), need = rafters(t), list = [], y = v => eave + rise * (1 - Math.abs(v) / S); dry(leafM);
    list.push(rod([-L - over, y(0), 0], [L + over, y(0) + 0.02, 0], stick, 2.6)); const pairs = Math.round(L * 2 / 0.42) + 1, shown = Math.ceil(t.rafters / need * pairs);
    for (let i = 0; i < shown; i++) { const x = lerp(-L - 0.12, L + 0.12, i / (pairs - 1)); for (const q of [-1, 1]) list.push(rod([x, y(S + over) + 0.03, q * (S + over)], [x + (r() - 0.5) * 0.04, y(0) + 0.07, -q * 0.05], stick, 1.7 + r() * 0.3, 0.8 + r() * 0.35)); }
    inner.add(mesh(gather(list), logM));
    // The two end walls go up to the ridge.
    if (t.rafters >= need) { const e = []; for (const q of [-1, 1]) for (let z = -S + 0.1; z < S; z += 0.1) { const h = y(z) - eave; if (h > 0.05) e.push(rod([q * L, eave - 0.06, z], [q * L, eave + h, z], stick, 2.1, 0.8 + r() * 0.3)); } inner.add(mesh(gather(e), endM)); }
    if (!t.cover) return;
    const share = t.cover / covers(t), slope = Math.hypot(S, rise), len = (S + over) / S * slope, sheets = [], cards = [], weights = [];
    for (const q of [-1, 1]) {
      const out = new THREE.Vector3(0, S, q * rise).normalize(), nx = Math.round(L * 5), nz = Math.max(3, Math.round(len * 5 * share)), geo = new THREE.PlaneGeometry(1, 1, nx, nz), p = geo.attributes.position, uv = geo.attributes.uv, col = [];
      for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2 * (L + over - 0.03), k = (0.5 - p.getY(i)) * share, v = (S + over) * (1 - k), lump = 0.045 + 0.03 * Math.sin(a * 4.1 + q) * Math.sin(v * 5.3) + r() * 0.035; p.setXYZ(i, a, y(v) + 0.09 + lump, q * v); uv.setXY(i, a * 0.55, v * 0.55); const m = 0.85 + r() * 0.3; col.push(m, m, m); }
      if (t.vent) { const keep = [], I = geo.index.array, open = i => Math.abs(p.getX(i)) < VENT + 0.02 && Math.abs(p.getZ(i)) < VENT; for (let i = 0; i < I.length; i += 3) if (![0, 1, 2].every(k => open(I[i + k]))) keep.push(I[i], I[i + 1], I[i + 2]); geo.setIndex(keep); }
      if (q > 0) geo.index.array.reverse(); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); geo.userData.own = true; sheets.push(mesh(geo, mossM));
      if (t.style === 'brush') cards.push(...sprays(Math.round(t.w * t.d * 34 * share), r, () => { let v = (S + over) * (1 - r() * share * 0.98); const x = (r() * 2 - 1) * (L + over); if (t.vent && Math.abs(x) < VENT + 0.25) v = Math.max(v, VENT + 0.3); return [x, y(v) + 0.15 + r() * 0.06, q * v]; }, out, 0.66));
      else for (const k of [0.1, 0.5, t.vent ? 1 - (VENT + 0.12) / (S + over) : 0.88]) if (k < share + 0.02) { const v = (S + over) * (1 - k); weights.push(rod([-L - over - 0.06, y(v) + 0.17, q * v], [L + over + 0.06, y(v) + 0.17 + (r() - 0.5) * 0.04, q * v + (r() - 0.5) * 0.08], stick, 1.7, 0.85 + r() * 0.3)); }          // poles that hold the moss down
    }
    // The smoke hole: a square left open at the ridge, with short poles laid round its edge.
    if (t.vent && share > 0.9) { const q = mesh(new THREE.PlaneGeometry(VENT * 2.1, VENT * 2.1).rotateX(-Math.PI / 2), holeM); q.geometry.userData.own = true; q.position.y = y(VENT) + 0.06; q.castShadow = q.receiveShadow = false; inner.add(q); }
    if (t.vent && share > 0.9) for (const s of [-1, 1]) { weights.push(rod([-VENT - 0.16, y(VENT) + 0.2, s * (VENT + 0.04)], [VENT + 0.16, y(VENT) + 0.21, s * (VENT + 0.04)], stick, 2, 0.95)); for (const q of [-1, 1]) weights.push(rod([s * (VENT + 0.04), y(0) + 0.2, 0], [s * (VENT + 0.04), y(VENT) + 0.17, q * (VENT + 0.12)], stick, 1.9, 1)); }
    for (const o of sheets) inner.add(o); if (weights.length) inner.add(mesh(gather(weights), logM)); if (!cards.length) return; const o = mesh(lit(gather(cards)), leafM); o.userData.rim = true; inner.add(o);
  }
  // A tarp over one ridge pole, tied down over the tops of the walls.
  function canvas(t, g, r) {
    const inner = new THREE.Group(), turn = t.d > t.w; inner.rotation.y = turn ? Math.PI / 2 : 0; g.add(inner); const L = Math.max(t.w, t.d) / 2, S = Math.min(t.w, t.d) / 2, eave = t.base + TALL - view.g.world.height(t.x, t.z) + 0.03, rise = 0.24 + S * 0.42, over = 0.3, [logM, skin, ropeM] = roofMats(t, bark, cloth, bark); flapping(skin, roofOf(t), t, { ridge: 0.5, long: L + over, deep: S + over, edge: 0.6, wall: S / (S + over) });
    const list = [rod([-L - over - 0.1, eave + rise, 0], [L + over + 0.1, eave + rise + 0.02, 0], stick, 2.6)]; for (const q of [-1, 1]) for (const s of [-1, 1]) list.push(rod([q * L, eave - 0.05, s * 0.32], [q * L, eave + rise, -s * 0.03], stick, 1.8)); inner.add(mesh(gather(list), logM)); if (!t.cover) return;
    const nu = 18, nv = 20, geo = new THREE.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position, seed = r() * 9, col = [], put = (u, k) => { const x = u * (L + over), v = k * (S + over), a = Math.abs(v), e = Math.max(0, a - S) / over, sag = Math.sin(Math.min(1, a / S) * Math.PI) * (0.05 + 0.04 * Math.cos(u * L * 2.4)) + bellied(t, Math.min(1, a / S)) * (0.6 + 0.4 * (1 - u * u)) + (k > 0 ? hangs(t, u, Math.max(0, (a - S * 0.8) / (S * 0.2 + over))) : 0); return [x, eave + rise * (1 - Math.min(a, S) / S) + 0.05 - sag - e * e * 0.26 + 0.012 * Math.sin(u * 11 + k * 5 + seed) * (0.4 + e), v]; };
    for (let i = 0; i < p.count; i++) { const u = (i % (nu + 1)) / nu * 2 - 1, k = Math.floor(i / (nu + 1)) / nv * 2 - 1; p.setXYZ(i, ...put(u, k)); col.push(...Array(3).fill(Math.abs(u) > 0.97 || Math.abs(k) > 0.97 ? 0.72 : 0.94 + 0.06 * Math.sin(u * 5 + k * 7 + seed))); }
    clothUv(geo, nu, nv); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); const N = geo.attributes.normal; if (N.getY(Math.floor(N.count / 2)) < 0) { const I = geo.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; geo.computeVertexNormals(); }
    for (let i = 0; i < N.count; i++) { const x = N.getX(i) * 0.55, y = Math.max(0.2, N.getY(i)) + 0.5, z = N.getZ(i) * 0.55, l = Math.hypot(x, y, z); N.setXYZ(i, x / l, y / l, z / l); }
    geo.userData.own = true; inner.add(mesh(geo, skin)); const cords = []; for (const u of [-1, 0, 1]) for (const k of [-1, 1]) { if (untied(t) && u > 0 && k > 0) continue; const a = put(u, k); cords.push(rod(a, [a[0] + u * 0.06, a[1] - 0.55, k * (S + 0.16)], stick, 0.3, 1.3)); } inner.add(mesh(gather(cords), ropeM));
    // What holds it down lies along the tops of the walls.
    if (t.weights) for (const k of [-1, 1]) { const at = u => { const q = put(u, k * S / (S + over)); return [q[0], q[1] + 0.09, q[2]]; }; if (t.weighed === 'round') inner.add(mesh(gather([rod(at(-0.9), at(0.9), stick, 4.5, 0.9)]), logM)); else for (const u of [-0.8, 0.75]) { const o = mesh(pebble[u > 0 ? 1 : 2], stone); o.scale.set(0.17, 0.12, 0.15); o.position.set(...at(u)); inner.add(o); } }
  }
  return { wall, roof, sprays, lit };
}
