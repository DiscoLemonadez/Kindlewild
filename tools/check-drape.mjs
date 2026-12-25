// Does anything stand up through a hung tarp? Puts walls, racks, posts, beds and wood piles at random under and round one, in both orders, taut, sagging under snow,
// with a corner loose and with a side pegged down, and looks for any point of them above the cloth. node tools/check-drape.mjs [how many layouts] [seed]
import { page, base, done } from './shot.mjs';
const N = +(process.argv[2] || 60);
await page.setViewportSize({ width: 320, height: 180 }); await page.goto(base + '/test.html?seed=7'); await page.waitForFunction('window.ready', null, { timeout: 60000 });
const out = await page.evaluate(async ([N, seed]) => {
  const T = await import('three'), S = await import('./src/shelter.js'), W = await import('./src/walling.js'), R = await import('./src/rooms.js'), D = await import('./src/drape.js'), { rng } = await import('./src/rng.js'), r = rng(seed);
  for (const t of [...g.things]) g.removeThing(t); let x = Math.round(g.p.x), z = Math.round(g.p.z), bad = [], tried = 0, walls = 0;
  for (const o of [...g.world.near(x, z, 9)]) g.world.change(o, { gone: true });
  for (let n = 0; n < N; n++) {
    for (const t of [...g.things]) g.removeThing(t);
    const rot = r() * 3, span = 3 + r() * 2.5, ps = [-1, 1].map(k => S.anchorOf(g.addThing({ type: 'post', x: x + Math.sin(rot) * k * span / 2, z: z + Math.cos(rot) * k * span / 2, firm: true }))), t0 = S.between('tarp', ...ps), first = r() < 0.4, state = ['taut', 'snow', 'loose', 'pegged', 'pegged and snow'][n % 5];
    const hang = () => g.addThing({ ...t0, side: /pegged/.test(state) ? (r() < 0.5 ? 1 : -1) : 0, bed: 0, sag: /snow/.test(state) ? 0.9 : 0, loose: state === 'loose' ? 0.9 : 0 }); let tarp = first ? null : hang();
    for (let i = 0; i < 5; i++) { const at = { x: x + (r() - 0.5) * 4.4, z: z + (r() - 0.5) * 4.4 }, what = r();
      if (what < 0.75) { const t = W.fitPiece(g, r() < 0.5 ? W.pieceAt(g, at.x, at.z, r() * 3) : { ...at, rot: r() * 3, free: true }, ['stack', 'pole', 'brush', 'log'][Math.floor(r() * 4)]); if (W.pieceWhy(g, t)) continue; const m = W.setPiece(g, t); m.done = r() < 0.6 ? R.stepsOf(m).length : 3; g.touch(m); walls++; }
      else g.addThing({ type: ['rack', 'bed', 'pile'][Math.floor(r() * 3)], stack: true, logs: 2, slats: 2, bed: 3, bedWet: 0, items: [{ id: 'split', n: 6, wet: 0 }], ...at, rot: r() * 3 }); }
    tarp ||= hang(); D.stepDrape(g); D.stepDrape(g); step(1, 0.05); g.world.near(x, z, 4);
    const cloth = v.thingMeshes.get(tarp.id).group; cloth.updateMatrixWorld(true); let top = null; cloth.traverse(o => { if (o.isMesh && (!top || o.geometry.attributes.position.count === 357)) if (o.geometry.attributes.position.count >= 357 && o.geometry.index) top = o; });
    // cloth height on a fine grid, from its own triangles
    const tris = []; cloth.traverse(o => { if (!o.isMesh || !o.material.side) return; const a = o.geometry.attributes.position, I = o.geometry.index; for (let i = 0; i < I.count; i += 3) { const q = [0, 1, 2].map(k => new T.Vector3().fromBufferAttribute(a, I.getX(i + k)).applyMatrix4(o.matrixWorld)); if (Math.max(...q.map(m => q[0].distanceTo(m))) > 0.05) tris.push(q); } });
    const ray = new T.Ray(), hit = new T.Vector3(), down = new T.Vector3(0, -1, 0);
    for (const t of g.things) { if (t === tarp || t.id === ps[0].id || t.id === ps[1].id) continue; const m = v.thingMeshes.get(t.id); if (!m) continue; tried++; m.group.updateMatrixWorld(true); let over = 0; m.group.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) { const q = new T.Vector3().fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); if (q.y - g.world.height(q.x, q.z) < 0.35 || !S.under(tarp, q.x, q.z, 0)) continue; ray.set(q, down); for (const c of tris) { if (Math.abs(c[0].x - q.x) > 0.5 || Math.abs(c[0].z - q.z) > 0.5) continue; if (ray.intersectTriangle(c[0], c[1], c[2], false, hit)) over = Math.max(over, q.y - hit.y); } } });
      if (over > 0.03) bad.push(`${state}, ${t.type} ${t.style || ''} ${t.tall ? 'cut to ' + t.tall : 'full'}${first ? ', tarp hung after' : ''}: ${(over * 100).toFixed(0)} cm through`); }
  }
  // A camp saved before this, with a full-height wall through the cloth, puts itself right when it is loaded.
  const { Game } = await import('./src/game.js'); for (const t of [...g.things]) g.removeThing(t); const ps = [-1, 1].map(k => S.anchorOf(g.addThing({ type: 'post', x, z: z + k * 2.4, firm: true }))); g.addThing({ ...S.between('tarp', ...ps), side: 0, bed: 0 });
  const w = g.addThing({ type: 'wall', style: 'stack', free: true, x, z: z - 1.5, rot: 0, base: g.world.height(x, z - 1.5), done: 5, ends: [true, true] }), old = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }); for (let i = 0; i < 5; i++) old.update(0.1);
  const t = old.things.find(q => q.id === w.id); if (!(t.tall < R.TALL)) bad.push('an old camp keeps its wall through the cloth'); if (t.done !== R.stepsOf(t).length) bad.push('the cut wall is not finished any more');
  return { tried, walls, bad, old: t.tall };
}, [N, +(process.argv[3] || 11)]);
console.log(`${N} layouts, ${out.tried} things, ${out.walls} of them walls`); for (const l of out.bad) console.log('FAILED', l); console.log(out.bad.length ? `${out.bad.length} FAILED` : 'all good'); await done(); process.exit(out.bad.length ? 1 : 0);
