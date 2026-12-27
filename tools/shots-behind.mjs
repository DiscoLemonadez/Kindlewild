// Camp under tall spruces, to see what the trees in front of him do. node tools/shots-behind.mjs <out folder>   LIGHT=dusk W=1920 H=1080 ZOOM=22
// in-front, beside, behind and far-behind: where he stands by the near tree. walk: ten frames as he passes behind it.
import { b, base, srv } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2], W = +process.env.W || 1920, H = +process.env.H || 1080, light = process.env.LIGHT || 'dusk'; fs.mkdirSync(out, { recursive: true });
const page = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); page.on('pageerror', e => console.log('[err]', e.stack)); page.on('console', m => { const t = m.text(); if (!/GPU stall|swiftshader/i.test(t)) console.log('[c]', t.slice(0, 1200)); });
await page.goto(base + `/test.html?seed=${process.env.SEED || 7}`); await page.waitForFunction('window.ready', null, { timeout: 90000 });
console.log(await page.evaluate(async ([light, zoom]) => {
  const F = await import('./src/fire.js'), w = g.world, p = g.p, all = [...w.near(p.x, p.z, 120)].filter(o => !o.gone), big = o => o.kind === 'spruce' && o.variant === 0;
  // The best place has one great spruce with others round about, on level ground.
  let best = null; for (const o of all.filter(big)) { if (Math.hypot(o.x - p.x, o.z - p.z) > 90 || w.bank(o.x, o.z) < 8 || Math.abs(w.height(o.x + 3, o.z) - w.height(o.x - 3, o.z)) > 0.8) continue; const s = all.filter(q => ['spruce', 'birch'].includes(q.kind) && q !== o && Math.hypot(q.x - o.x, q.z - o.z) > 2.5 && Math.hypot(q.x - o.x, q.z - o.z) < 11).length; if (!best || s > best[0]) best = [s, o]; }
  const T = best[1], P = (r, u) => ({ x: T.x + (r - u) * .7071, z: T.z - (r + u) * .7071 });      // r metres right on the screen, u metres away from the camera
  for (const o of [...w.near(T.x, T.z, 9)]) { const d = Math.hypot(o.x - T.x, o.z - T.z); if (o !== T && !['cGrass', 'cSedge', 'cLeaf'].includes(o.kind) && Math.hypot(o.x - P(1.2, 0).x, o.z - P(1.2, 0).z) < 4.2) w.change(o, { gone: true }); }
  for (const o of [...w.near(P(2, 0).x, P(2, 0).z, 8)]) if (['blueberry', 'dwarf', 'willow', 'cBush', 'cLow', 'cRed'].includes(o.kind) && Math.hypot(o.x - P(2, 0).x, o.z - P(2, 0).z) < 6) w.change(o, { gone: true });
  T.left = { boughs: 5 };
  const real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: .2, rain: 0, wind: 4, fog: 0 });
  const put = (o, r, u) => g.addThing({ rot: 0, ...o, ...P(r, u) });
  put({ type: 'fire', fire: { ...F.newFire(), heat: 7, coals: 5, ring: 1, everLit: true, pieces: [1, 2, 3].map(i => ({ cls: i < 3 ? 'split' : 'round', wet: .05, left: .9, lit: true, warm: 0 })) } }, .9, -1.2);
  put({ type: 'bed', bed: 4, bedWet: 0, logs: 2, slats: 2, rot: 3 * Math.PI / 4 }, 3.4, -.6); put({ type: 'pile', stack: true, rot: Math.PI * .25, items: [{ id: 'split', n: 10, wet: 0 }] }, 3.2, 1.6);
  window.P = P; window.T = T; window.stand = (r, u) => { const q = P(r, u); p.x = q.x; p.z = q.z; p.dir = Math.atan2(P(0, -1).x - P(0, 0).x, P(0, -1).z - P(0, 0).z); g.emit('pose'); };
  g.t = { noon: 12.5, dusk: 21.1, night: 24.6 }[light] * 60; v.year = null; g._cover = null; g.updateEnv(0); v.quality = 1; v.sun.shadow.mapSize.set(2048, 2048); v.zoom = v.zoomTo = zoom; v.vista = 0; v.reachOut = () => zoom; v.look = null; v.lookAt = -1e9;
  window.quiet = v.grading.render; window.settle = (n, dt) => { v.grading.render = () => {}; for (let i = 0; i < n; i++) v.frame(dt); v.grading.render = quiet; v.frame(.03); };
  return JSON.stringify([best[0], T]);
}, [light, +process.env.ZOOM || 22]));
const shot = async n => { await page.screenshot({ path: `${out}/${n}.png`, timeout: 180000 }); };
const spots = { 'in-front': [1.9, -.4], beside: [1.9, .7], behind: [.25, 1.6], 'far-behind': [.6, 4.5] }, want = (process.env.ONLY || Object.keys(spots).join(',')).split(',');
for (const n of want) if (spots[n]) { await page.evaluate(([r, u]) => { stand(r, u); settle(40, .1); }, spots[n]); await shot(n); }
if (want.includes('walk')) { await page.evaluate(() => { stand(4, 3); settle(40, .1); }); for (let i = 0; i < 10; i++) { await page.evaluate(i => { stand(3.4 - i * .7, 3); settle(4, .06); }, i); await shot('walk' + i); } }
await b.close(); srv.close();
