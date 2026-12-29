// Does his head, hood or pack go through a roof? Rays go from his chest to points all over his upper body, in every pose, all over the floor of each shelter.
// node tools/check-headroom.mjs [tarp|pegged|leanto|brush|pole|log|wigwam|aframe|pithouse|snowhut|hollow|squares|sagflat|sagside|sagcanvas ...]
import { page, base, done } from './shot.mjs';
const want = process.argv.slice(2).length ? process.argv.slice(2) : ['tarp', 'pegged', 'leanto', 'brush', 'pole', 'log', 'wigwam', 'aframe', 'pithouse', 'snowhut', 'canvas', 'hollow', 'squares', 'sagflat', 'sagside', 'sagcanvas'];
await page.setViewportSize({ width: 320, height: 180 }); await page.goto(base + '/test.html?seed=7&who=' + (process.env.WHO || 'builder')); await page.waitForFunction('window.ready', null, { timeout: 60000 });
await page.evaluate(async () => {
  window.T = await import('three'); window.S = await import('./src/shelter.js'); window.Rm = await import('./src/rooms.js'); window.Lo = await import('./src/lodges.js');
  // the flattest open ground nearby
  let best = 1e9; for (let r = 0; r < 60; r += 2) for (let a = 0; a < 6.28; a += 0.4) { const x = Math.round(g.p.x + Math.sin(a) * r), z = Math.round(g.p.z + Math.cos(a) * r); if (g.world.bank(x, z) < 6) continue; let lo = 1e9, hi = -1e9; for (let i = -3; i <= 3; i += 1) for (let k = -3; k <= 3; k += 1) { const h = g.world.height(x + i, z + k); lo = Math.min(lo, h); hi = Math.max(hi, h); } const s = hi - lo + [...g.world.near(x, z, 4)].length * 0.4 + r * 0.004; if (s < best) { best = s; window.home = { x, z }; } }
  window.build = kind => {
    for (const t of [...g.things]) g.removeThing(t); g._rooms = null; const { x, z } = home;
    const sag = kind.startsWith('sag') ? 0.9 : 0; if (sag) kind = { sagflat: 'tarp', sagside: 'pegged', sagcanvas: 'canvas' }[kind];          // bellied down under snow
    if (kind === 'tarp' || kind === 'pegged' || kind === 'leanto') {
      const type = kind === 'leanto' ? 'leanto' : 'tarp', [a, b] = [-1.7, 1.7].map(k => S.anchorOf(g.addThing({ type: 'post', x: x + k, z, firm: true })));
      return [g.addThing({ ...S.between(type, a, b), side: kind === 'tarp' ? 0 : 1, sag, bed: 0, bedWet: 0, ribs: 2, thatch: 8, thatchWet: 0 })];
    }
    const canvas = kind === 'canvas'; const squares = kind === 'squares'; if (canvas || squares) kind = 'pole';
    if (Rm.STYLES[kind]) { const [w, d] = Rm.STYLES[kind].size, b = Rm.layOut(g, { style: kind, x0: x - 1, z0: z - 1, w, d, side: 0 }), q = Rm.parts(g, b); for (const t of q.walls) { t.done = 9; t.done = Rm.stepsOf(t).length; g.touch(t); } if (squares) { for (const t of q.roofs) g.removeThing(t); const b0 = q.walls[0], xs = q.walls.map(t => t.x), zs = q.walls.map(t => t.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), up = b0.base + Rm.TALL, all = []; for (let i = x0 + .5; i < x1; i++) for (let k = z0 + .5; k < z1; k++) all.push(g.addThing({ type: 'slab', skin: 'boughs', x: i, z: k, rot: 0, way: 1, up, su: 0, sv: 0, far: 0, poles: 2, cover: 2, w: 1, d: 1 })); return [...all, ...q.walls.filter(t => t.door)]; } for (const t of q.roofs) { if (canvas) { t.skin = 'tarp'; t.sag = sag; } t.rafters = Rm.rafters(t); t.cover = Rm.covers(t); g.touch(t); } return [...q.roofs, ...q.walls.filter(t => t.door)]; }
    return [g.addThing({ type: 'lodge', kind, x, z, rot: 0, side: 1, items: [], done: Lo.lodgeSteps({ kind }), skin: Array(12).fill('bark') })];
  };
  const v3 = new T.Vector3(), from = new T.Vector3(), ray = new T.Raycaster();
  // The roof as triangles in the world, taken once. Only those near him and facing up or down count: a wall he brushes is not a ceiling.
  const tri = new T.Triangle(), n3 = new T.Vector3(); let faces = [], of = null;
  const facesOf = things => {
    if (of === things) return faces; of = things; faces = [];
    for (const t of things) { const o = v.thingMeshes.get(t.id).group; o.updateMatrixWorld(true); o.traverse(q => { if (!q.isMesh || !q.visible) return; const a = q.geometry.attributes.position, I = q.geometry.index, n = I ? I.count : a.count, P = Array.from({ length: a.count }, (_, i) => new T.Vector3().fromBufferAttribute(a, i).applyMatrix4(q.matrixWorld)); for (let i = 0; i < n; i += 3) { const [A, B, C] = [0, 1, 2].map(k => P[I ? I.getX(i + k) : i + k]); tri.set(A, B, C).getNormal(n3); if (Math.abs(n3.y) < 0.3) continue; if (t.type === 'wall' && Math.max(A.y, B.y, C.y) < t.base + 1.47) continue;          // the door itself, which he holds open
      faces.push([A, B, C, (A.x + B.x + C.x) / 3, (A.z + B.z + C.z) / 3, Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A))]); } }); }
    return faces;
  };
  window.measure = (things, sample) => {
    const P = v.person, roof = facesOf(things).filter(q => Math.hypot(q[3] - g.p.x, q[4] - g.p.z) < 1.3 + q[5]);
    P.group.updateMatrixWorld(true); P.torso.getWorldPosition(from); from.y += 0.12;
    const pts = []; P.group.traverseVisible(o => { if (!o.isMesh || !o.geometry.attributes.position || o.renderOrder !== 3 || !o.visible) return; if (o.isSkinnedMesh) o.skeleton.update(); const n = o.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / sample)); for (let i = 0; i < n; i += step) { o.getVertexPosition(i, v3); v3.applyMatrix4(o.matrixWorld); if (v3.y > from.y + 0.02) { const q = v3.clone(); q.of = o; pts.push(q); } } });
    if (pts.length < 20 || !faces.length) throw new Error(`nothing to measure: ${pts.length} points, ${roof.length} meshes`); let worst = 0, top = -9, who = ''; for (const q of pts) { top = Math.max(top, q.y - g.world.height(g.p.x, g.p.z)); if (Rm.roomAt(g, q.x, q.z) !== Rm.roomAt(g, g.p.x, g.p.z)) continue; const d = q.clone().sub(from), L = d.length(); ray.ray.set(from, d.normalize()); let near = 99; for (const [A, B, C] of roof) if (ray.ray.intersectTriangle(A, B, C, false, v3)) near = Math.min(near, v3.distanceTo(from)); if (L - near > worst) { worst = L - near; let o = q.of; const path = []; while (o && o !== P.group) { path.push(o.name || o.type); o = o.parent; } who = path.join('<') + ` ${(q.y - g.world.height(g.p.x, g.p.z)).toFixed(2)} up, ${Math.hypot(q.x - g.p.x, q.z - g.p.z).toFixed(2)} out`; } }
    return { worst, top, who };
  };
});
let bad = 0;
for (const kind of want) {
  const out = await page.evaluate(async kind => {
    const things = build(kind), at = things[0]; g.p.x = at.x; g.p.z = at.z; g.lying = g.sitting = false; g._cover = null; g.updateEnv(0); step(3, 0.1);
    const poses = ['stand', 'walk', 'cold', 'sit', 'kneel', 'reach', 'craft', 'sleep'], res = Object.fromEntries(poses.map(p => [p, { n: 0, through: 0, worst: 0, where: '' }])), body = g.body, spots = [];
    for (let i = -2; i <= 2; i += 0.45) for (let k = -2; k <= 2; k += 0.45) { const x = at.x + i, z = at.z + k; g._cover = null; const r = g.roofAt(x, z); if (!(r.head < 9)) continue; if (Math.abs(i) + Math.abs(k) > 0.1 && g.obstacles(x, z, 1.6).some(o => Math.hypot(o.x - x, o.z - z) < o.r)) continue; spots.push([x, z, i, k, at.type === 'lodge' && k > 1 && Math.abs(i) < 0.5 ? 1 : 0]); }
    for (const t of things) if (t.door) for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) spots.push([t.x, t.z + k, t.x - at.x, t.z + k - at.z, 1]);          // in the doorway
    if (at.type === 'lodge' && !Lo.LODGES[at.kind].open) for (const k of [1.2, 1.5, 1.8, 2.1]) spots.push([at.x, at.z + k, 0, k, 1]);
    spots.forEach(([x, z, i, k, way], n) => { for (const [m, pose] of poses.entries()) for (const f of [0]) { if (way && !['stand', 'walk', 'cold'].includes(pose)) continue; /* nobody sits down in a doorway */
      const dir = (n + m + f) % 4 * Math.PI / 2 + 0.3; Object.assign(g.p, { x, z, dir }); g._cover = null; g.moving = 0; g.sitting = pose === 'sit'; g.lying = pose === 'sleep'; body.shiver = pose === 'cold' ? 80 : 0; g.current = pose === 'walk' || !['kneel', 'reach', 'craft'].includes(pose) ? null : { phase: 'work', time: 5, pose, spent: 0.3, at: null }; if (pose === 'sleep') { const b = S.bedSpot(at); if (n || f) continue; Object.assign(g.p, { x: b.x, z: b.z, dir: at.rot }); }
      g.updateEnv(0); if (pose === 'walk') g.moving = 1.2; const y = g.world.height(g.p.x, g.p.z); for (let s = 0; s < 22; s++) v.person.update(g, y, 0.12);
      const q = measure(things, 70), R = res[pose]; R.n++; /* a hide or a lintel may brush him on the way in */ if (q.worst > (way ? 0.24 : 0.145)) R.through++; if (q.worst > R.worst) { R.worst = q.worst; R.where = `${i.toFixed(1)},${k.toFixed(1)} headroom ${g.env.roof.head.toFixed(2)} top ${q.top.toFixed(2)} | ${q.who}`; }
    } }); g.current = null; body.shiver = 0; g.sitting = g.lying = false; g.moving = 0; return { spots: spots.length, res };
  }, kind);
  console.log(`\n${kind}: ${out.spots} spots`); for (const p in out.res) { const r = out.res[p]; if (r.through) bad++; console.log(r.through ? 'FAILED' : 'ok    ', p.padEnd(6), `${r.through} of ${r.n} through the roof, worst ${(r.worst * 100).toFixed(0)} cm`, r.where); }
}
console.log(bad ? `${bad} FAILED` : 'all good'); await done(); process.exit(bad ? 1 : 0);
