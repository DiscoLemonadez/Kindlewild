// The same camp drawn in each proposed look. node tools/look-camp.mjs <out folder> [look ...]   MAN=simple|real LIGHT=day,dusk,night,snow TURN=radians W=1920 H=1080 ZOOM=17 AT=r,u (shift of the picture in metres)
import { b, base, srv } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2], looks = process.argv.slice(3), lights = (process.env.LIGHT || 'day').split(','), W = +process.env.W || 1920, H = +process.env.H || 1080; fs.mkdirSync(out, { recursive: true });
for (const look of looks.length ? looks : ['now']) {
  const page = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); page.on('pageerror', e => console.log('[err]', e.stack)); page.on('console', m => { const t = m.text(); if (!/GPU stall|swiftshader/i.test(t)) console.log('[c]', t.slice(0, 1200)); });
  await page.goto(base + `/test.html?seed=${process.env.SEED || 7}&look=${look}${process.env.MAN ? '&man=' + process.env.MAN + '&ink=' + (process.env.INK || 1) : ''}`); await page.waitForFunction('window.ready', null, { timeout: 90000 });
  console.log(look, await page.evaluate(async ([turn]) => {
    const D = await import('./src/drying.js'), F = await import('./src/fire.js'), w = g.world, p = g.p;
    const all = [...w.near(p.x, p.z, 95)].filter(o => !o.gone), solid = o => ['spruce', 'birch', 'snag', 'log', 'rock', 'boulder', 'sapling'].includes(o.kind);
    let best = null; for (let r = 0; r < 70; r += 2) for (let a = 0; a < 6.3; a += .3) { const X = p.x + Math.sin(a) * r, Z = p.z + Math.cos(a) * r, k = w.bank(X, Z); if (k < 8 || Math.abs(w.height(X + 3, Z) - w.height(X - 3, Z)) > .7) continue; let inn = 0, s = 0; for (const o of all) { const d = Math.hypot(o.x - X, o.z - Z), u = -((o.x - X) + (o.z - Z)) * .7071; if (d < 4.6 && solid(o)) inn++; if (d > 4.6 && d < 10 && u > -3) s += ({ birch: 3, spruce: 1, rock: 2, boulder: 3, log: 1.5, snag: 1 }[o.kind] || .1); } s -= inn * 2.5; if (!best || s > best[0]) best = [s, X, Z]; }
    const [, X, Z] = best; for (const o of [...w.near(X, Z, 7)]) { const d = Math.hypot(o.x - X, o.z - Z), u = -((o.x - X) + (o.z - Z)) * .7071; if ((d < 4.4 && o.kind !== 'log') || (d < 6.5 && u < -1 && o.kind !== 'log' && solid(o))) w.change(o, { gone: true }); }
    const P = (r, u) => ({ x: X + (r - u) * .7071, z: Z - (r + u) * .7071 }), put = (o, r, u) => g.addThing({ rot: 0, ...o, ...P(r, u) });
    p.x = X; p.z = Z; window.P = P; const real = g.weather.at.bind(g.weather), moon = g.weather.moon.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: .2, rain: 0, wind: 4, fog: 0 }); g.weather.moon = t => ({ ...moon(t), light: 0 });
    const post = (r, u) => put({ type: 'post' }, r, u), hang = (t, ids) => { t.items = ids.map(([id, wet]) => ({ id, n: 1, wet })); g.touch(t); };
    const e = D.lineJob(g, post(-.6, 2.7), post(3.7, 2.7)); g.give('cord', 2); e.done(); hang(g.things.filter(t => t.type === 'line').pop(), [['jacket', .3], ['sweater', .3], ['shirt', .2]]);
    { const R = await import('./src/rooms.js'), W = await import('./src/walling.js'), build = u => { const q = P(u, 2.0), t = W.fitPiece(g, W.pieceAt(g, q.x, q.z, Math.PI / 4, true), 'stack'), why = W.pieceWhy(g, t); if (why) console.log('wall', why); else { const o = W.setPiece(g, t); o.done = R.stepsOf(o).length; g.touch(o); } }; build(-3.8); build(-2.8); }
    put({ type: 'bed', bed: 4, bedWet: 0, logs: 2, slats: 2, rot: 3 * Math.PI / 4 }, -3.2, .55);
    put({ type: 'fire', fire: { ...F.newFire(), heat: 7, coals: 5, ring: 1, everLit: true, pieces: [1, 2, 3].map(i => ({ cls: i < 3 ? 'split' : 'round', wet: .05, left: .9, lit: true, warm: 0 })) } }, -.7, -.3);
    hang(put({ type: 'boots', rot: 2.4, items: [] }, .15, -.95), [['boots', .5]]);
    put({ type: 'stump', kind: 'birch', scale: 1 }, 1.7, .7); put({ type: 'pile', stack: true, rot: Math.PI * .25, items: [{ id: 'split', n: 10, wet: 0 }, { id: 'sticks', n: 5, wet: 0 }] }, 3.3, .3); put({ type: 'pile', items: [{ id: 'axe', n: 1 }] }, 1.9, -.5); put({ type: 'pile', items: [{ id: 'pot', n: 1 }] }, -1.8, -1);
    put({ type: 'hut', ribs: 3, lattice: 2, debris: 8, debrisWet: 0, door: 1, bed: 3, bedWet: 0, rot: .9 }, -6.4, -1.2);
    for (const k of ['jacket', 'sweater', 'shirt', 'boots']) if (g.body.off && k !== 'boots' && k !== 'jacket') { g.body.off[k] = false; }
    for (let i = 0; i < 5; i++) { const q = P([-3.2, -1.2, .8, 2.8, 1.5][i], [-.4, -.6, .3, -.3, -1.3][i]); (g.clearings ||= []).push({ x: q.x, z: q.z, turn: i, raked: [[q.x, q.z]] }); }
    g.setPackDown(P(2.7, -1.6).x, P(2.7, -1.6).z); const m = P(.9, -.1); p.x = m.x; p.z = m.z; p.dir = Math.atan2(-1, -.1) + .9; if (turn) p.dir += turn; g.emit('pose');
    const c = {}; for (const o of w.near(X, Z, 9)) if (!o.gone) c[o.kind] = (c[o.kind] || 0) + 1; return JSON.stringify([best, c]);
  }, [+process.env.TURN || 0]));
  for (const l of lights) {
    const t0 = Date.now(); console.log(l, await page.evaluate(async ([l, zoom, at]) => {
      g.t = { day: 14, noon: 12.5, dusk: 21.1, night: 24.6, snow: 13 }[l] * 60; Object.assign(g.season, l === 'snow' ? { snow: .3, leaves: 0, bloom: 0, berries: 0 } : {}); v.year = null; v.snowShown = undefined; g._cover = null; g.updateEnv(0); v.quality = 1; v.sun.shadow.mapSize.set(2048, 2048); v.zoom = v.zoomTo = zoom; v.vista = 0; v.reachOut = () => zoom; v.look = null; v.lookAt = -1e9;
      const draw = v.grading.render.bind(v.grading), size = [innerWidth, innerHeight]; const grade = v.grading.render; v.grading.render = () => {};                    // settle without drawing, then draw once
      for (let i = 0; i < 40; i++) v.frame(.1);
      const F = P(at[0], at[1]); g.p.x0 = 0; const lerp0 = v.focus.lerp; v.focus.lerp = function () { this.set(F.x, g.world.height(F.x, F.z) + .6, F.z); return this; }; for (let i = 0; i < 3; i++) v.frame(.05); v.lastFill = null; v.grading.render = grade; v.frame(.05); v.focus.lerp = lerp0; await new Promise(r => setTimeout(r, 30));
      const s = v.r.info.render; return JSON.stringify([size, 'ok']);
    }, [l, +process.env.ZOOM || 17, (process.env.AT || '-1,0.4').split(',').map(Number)]).catch(e => e.stack), Date.now() - t0);
    if (process.env.COST) console.log(look, l, await page.evaluate(() => { const gl = v.r.getContext(), px = new Uint8Array(4); v.r.info.autoReset = false; const ms = []; for (let i = 0; i < 9; i++) { v.r.info.reset(); const a = performance.now(); v.frame(.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - a); } const s = v.r.info.render; v.r.info.autoReset = true; return `draws ${s.calls} triangles ${s.triangles} software ms ${ms.sort((a, b) => a - b)[4] | 0}`; }));
    await page.screenshot({ path: `${out}/${look}-${l}.png`, timeout: 180000 });
  }
  await page.close();
}
await b.close(); srv.close();
