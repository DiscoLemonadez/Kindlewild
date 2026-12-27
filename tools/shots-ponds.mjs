// Life on the ponds: node tools/shots-ponds.mjs <out folder> [ducks near moose snow walk]   SCALE=2 for sharp ones, SEED for another land.
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/ponds', want = process.argv.slice(3), on = n => !want.length || want.includes(n); fs.mkdirSync(out, { recursive: true });
const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('pageerror', e => { console.log('[err]', e.stack); process.exit(1); });
await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 90000 });
await page.evaluate(() => {
  const real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: .2, rain: 0, snow: 0, wind: 2 }); g.sees = () => 1; g.asks = false;
  window.at = (sort, a, d) => { const w = g.world, p = w.places.around(g.p.x, g.p.z, 1400).filter(q => q.kind === 'tarn' && q.sort === sort)[0]; window.pool = p; let r = 3; for (; r < 80; r += .25) if (w.bank(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r) > d) break; return { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; };
  window.stand = q => { g.p.x = q.x; g.p.z = q.z; g.p.dir = Math.atan2(pool.x - q.x, pool.z - q.z); g._cover = null; g.updateEnv(0); v.focus.y = -99; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); };
  window.put = (kind, q, m = {}) => { const a = { id: 100 + (window.nn = (window.nn || 0) + 21), kind, x: q.x, z: q.z, dir: .8, up: 0, state: 'feed', speed: 0, spotted: true, alarm: 0, ...m }; g.beasts.list.push(a); return a; };
});
const shoot = async (n, h, z) => { await page.evaluate(([h, z]) => { g.update = () => {}; g.t = h * 60; g.updateEnv(0); v.zoom = v.zoomTo = z; v.look = null; v.lookAt = -1e9; step(6, .2); }, [h, z]); await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); console.log(n); };
if (on('ducks') || on('near')) { await page.evaluate(() => { const s = at(2, .78, 1); stand(s); g.beasts.list = []; [[-2, -4.5], [-.6, -5.4], [.9, -4.4], [2.4, -5.8]].forEach(([u, d], i) => { const L = Math.hypot(pool.x - s.x, pool.z - s.z), dx = (s.x - pool.x) / L, dz = (s.z - pool.z) / L; put('duck', { x: s.x + dx * d + dz * u, z: s.z + dz * d - dx * u }, { id: 700 + i, dir: i * 1.7, state: 'feed' }); }); }); if (on('ducks')) await shoot('ducks', 10, 17); if (on('near')) await shoot('ducks-near', 10, 9); }
if (on('moose')) { await page.evaluate(() => { const s = at(3, .78, 1.5); stand(s); g.beasts.list = []; const L = Math.hypot(pool.x - s.x, pool.z - s.z), dx = (s.x - pool.x) / L, dz = (s.z - pool.z) / L; put('moose', { x: s.x - dx * 5.5 - dz * 3, z: s.z - dz * 5.5 + dx * 3 }, { dir: 1.2, state: 'stare' }); }); await shoot('moose', 13.5, 20); }
if (on('snow')) { await page.evaluate(() => { Object.assign(g.season, { snow: .34, leaves: 0, bloom: 0, berries: .4, ice: .2, frost: 0 }); v.snowShown = undefined; v.year = null; g.beasts.list = []; stand(at(3, .78, 1)); }); await shoot('snow', 13, 30); }
await done();
