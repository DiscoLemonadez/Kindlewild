// The lake and the river: node tools/shots-lake.mjs <out folder> [shore river ford mouth snow bay dusk]   SCALE=2 for sharp ones, SEED for another land.
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/lake', want = process.argv.slice(3), all = ['shore', 'river', 'ford', 'mouth', 'bay', 'dusk', 'snow']; fs.mkdirSync(out, { recursive: true });
const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('pageerror', e => { console.log('[err]', e.stack); process.exit(1); });
await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 90000 });
await page.evaluate(async () => {
  const real = g.weather.at.bind(g.weather), F = await import('/src/ford.js'); g.weather.at = t => ({ ...real(t), cloud: .2, rain: 0, snow: 0, wind: 2 }); g.asks = false; g.update = () => {};
  const w = g.world, L = w.lake, up = [v.back.x, v.back.z].map((q, i, l) => q / Math.hypot(...l));        // he stands on the near side, so the water fills the picture above him
  const rim = (f = () => true) => { let best = null; for (let o = -.7; o <= .7; o += .05) { const a = Math.atan2(up[0], up[1]) + o; for (let d = 340; d > 20; d -= .5) { const x = L.x + Math.sin(a) * d, z = L.z + Math.cos(a) * d; if (w.places.edge(L, x, z) < 1.5) { if (f(x, z) && (!best || Math.abs(o) < best.o)) best = { x, z, o: Math.abs(o), dir: a + Math.PI }; break; } } } return best; };
  const bankAt = (z, n = 1.4) => { const c = w.riverCentre(L.k, z), s = Math.sign(up[0]) || 1; let x = c + s * 32; while (w.bank(x, z) > n) x -= s * .25; return { x, z, dir: Math.atan2(c - x, 0) }; };
  const by = f => { let best = null; for (let z = L.z - 650; z < L.z - L.b * 1.35; z += 7) { let deep = 0; const c = w.riverCentre(L.k, z); for (let d = -12; d < 12; d++) deep = Math.max(deep, F.depthAt(g, c + d, z)); if (!best || f(deep) > best.s) best = { s: f(deep), z }; } return bankAt(best.z); };
  window.where = { shore: () => rim((x, z) => !w.places.reedy(x, z)), dusk: () => rim(), snow: () => rim(), bay: () => rim((x, z) => w.places.reedy(x, z)) || rim(), river: () => by(d => d), ford: () => by(d => -d), mouth: () => { let z = L.z - L.b * 1.5; while (!w.still(w.riverCentre(L.k, z), z)) z += 1; return bankAt(z - 9); } };
  window.stand = n => { const q = where[n](); g.p.x = q.x; g.p.z = q.z; g.p.dir = q.dir; g._cover = null; g.updateEnv(0); if (n === 'snow') { Object.assign(g.season, { snow: .34, leaves: 0, bloom: 0, berries: .4, ice: .2, frost: 0 }); v.snowShown = undefined; v.year = null; } v.focus.y = -99; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); return [g.p.x - L.x, g.p.z - L.z].map(Math.round); };
});
for (const n of want.length ? want : all) {
  const at = await page.evaluate(n => stand(n), n), [h, z] = { shore: [13.5, 46], river: [13, 40], ford: [12, 30], mouth: [14, 46], bay: [11, 24], dusk: [20.3, 46], snow: [13, 46] }[n];
  const cost = await page.evaluate(([h, z]) => { g.t = h * 60; g.updateEnv(0); v.zoom = v.zoomTo = z; v.look = null; v.lookAt = -1e9; step(6, .2); const i = v.r.info; i.autoReset = false; i.reset(); step(1, .05); i.autoReset = true; return `${i.render.calls} draws, ${Math.round(i.render.triangles / 1000)}k triangles`; }, [h, z]);
  await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); console.log(n, at, cost);
}
await done();
