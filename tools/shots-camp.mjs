// A tarp between two real trees with a camp grown round it: a stacked wall across one end, a raised bed under it and a wood pile. Looks for anything standing through the cloth.
// node tools/shots-camp.mjs [out sleep awake snow]. HOUR, ZOOM, SCALE, TURN (camera, quarter turns), OUT (/tmp/camp).
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const want = process.argv.slice(2), out = process.env.OUT || '/tmp/camp'; fs.mkdirSync(out, { recursive: true });
await Promise.all((want.length ? want : ['out', 'sleep']).map(async kind => {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('pageerror', e => console.log('[err]', e.stack));
  await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 90000 });
  console.log(await page.evaluate(async ([kind, HOUR, ZOOM, TURN, ORDER, PART]) => {
    const R = await import('./src/rooms.js'), S = await import('./src/shelter.js'), W = await import('./src/walling.js'), w = g.world, p = g.p, real = g.weather.at.bind(g.weather), said = [];
    g.weather.at = t => ({ ...real(t), cloud: .15, rain: 0, snow: 0, wind: 4, from: 0.6 }); g.t = HOUR * 60;
    // the two trees nearest to him that will hold a tarp
    const trees = [...w.near(p.x, p.z, 60)].filter(S.canTie), pairs = []; for (const a of trees) for (const c of trees) if (a.id < c.id) { const d = Math.hypot(a.x - c.x, a.z - c.z); if (d > 5 && d < 6.3 && a.kind === 'spruce' && Math.abs(w.height(a.x, a.z) - w.height(c.x, c.z)) < 0.2) pairs.push([Math.hypot(a.x - p.x, a.z - p.z), a, c]); }
    pairs.sort((m, n) => m[0] - n[0]); const [, a, c] = pairs[0], t0 = S.between('tarp', S.anchorOf(a), S.anchorOf(c)); for (const o of [...w.near(t0.x, t0.z, 6)]) if (o.id !== a.id && o.id !== c.id) w.change(o, { gone: true });
    const u = [Math.sin(t0.rot), Math.cos(t0.rot)], q = S.across(t0), P = (m, n) => [t0.x + u[0] * m + q.x * n, t0.z + u[1] * m + q.z * n], half = S.footprint(t0).half;
    const put = (m, n, turned, style, part) => { const t = W.fitPiece(g, W.pieceAt(g, ...P(m, n), turned, true), style), why = W.pieceWhy(g, t); if (why) return said.push(why); const o = W.setPiece(g, t); o.done = part ?? R.stepsOf(o).length; g.touch(o); said.push(`wall tall ${o.tall ?? 'full'} at ${S.local(t0, o.x, o.z).u.toFixed(2)},${S.local(t0, o.x, o.z).v.toFixed(2)}`); };
    const walls = () => { put(-half - 0.1, 0.02, t0.rot + Math.PI / 2, 'stack', PART); put(0.4, -1.12, t0.rot, 'pole'); put(-0.6, -1.12, t0.rot, 'brush'); };
    if (ORDER === 'walls') walls(); const tarp = g.addThing({ ...t0, side: 0, bed: 0, sag: kind === 'snow' ? 0.8 : 0 }); if (ORDER !== 'walls') walls(); const [bx, bz] = P(0.3, 0), [px, pz] = P(half + 0.9, 0.2);
    const bed = g.addThing({ type: 'bed', x: bx, z: bz, rot: t0.rot, bed: 4, bedWet: 0, logs: 2, slats: 2 }); g.addThing({ type: 'pile', stack: true, x: px, z: pz, rot: t0.rot, items: [{ id: 'split', n: 8, wet: 0 }, { id: 'sticks', n: 4, wet: 0 }, { id: 'pole', n: 1, wet: 0 }] });
    const [fx, fz] = P(-half + 0.4, 1.9); g.addThing({ type: 'fire', x: fx, z: fz, fire: { pieces: [1, 2, 3].map(() => ({ cls: 'split', wet: .05, left: 1, lit: true, warm: 0 })), coals: 4, heat: 9, smoke: .4, wind: 0, banked: false, stones: 0, stoneHeat: 0, everLit: true } });
    [p.x, p.z] = kind === 'sleep' ? [bed.x, bed.z] : kind === 'awake' ? P(-0.6, 0.3) : P(0.5, 2.3); p.dir = t0.rot; if (kind === 'sleep') { g.lying = true; g.inside = bed; }
    g._cover = null; g.updateEnv(0); if (TURN) v.face(v.yaw + TURN * Math.PI / 2); v.focus.y = -99; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); v.zoom = v.zoomTo = ZOOM; step(14, .25); const hide = [a, c].map(o => `${o.kind} fade ${(o.fade || 0).toFixed(2)} scale ${o.scale.toFixed(2)}`); said.push(...hide); return kind + ': ' + said.join(' | ');
  }, [kind, +(process.env.HOUR || 13.5), +(process.env.ZOOM || 11), +(process.env.TURN || 0), process.env.ORDER, process.env.PART ? +process.env.PART : undefined]).catch(e => e.stack));
  await page.screenshot({ path: `${out}/${kind}${process.env.TURN || ''}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); await page.close();
}));
await done();
