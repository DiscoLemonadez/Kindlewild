// The mountains: node tools/shots-peaks.mjs <out folder> [foot timber high top wide winter dusk falls]   SCALE=2 for sharp ones, SEED for another land.
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/peaks', want = process.argv.slice(3), all = ['foot', 'timber', 'high', 'top', 'winter', 'dusk', 'falls']; fs.mkdirSync(out, { recursive: true });
const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('console', m => { const t = m.text(); if (/error|shader/i.test(t) && !/404/.test(t)) console.log('[c]', t.slice(0, 900)); }); page.on('pageerror', e => { console.log('[err]', e.stack); process.exit(1); });
await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 90000 });
await page.evaluate(() => {
  const real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: .2, rain: 0, snow: 0, fog: 0, wind: 3 }); g.asks = false; g.update = () => {};
  const w = g.world, M = w.range, X = w.lake.x, seek = (lo, hi, score) => { let best = null; for (let x = X - 500; x < X + 500; x += 11) for (let z = M.foot - 40; z > M.back; z -= 11) { const h = w.height(x, z); if (h < lo || h > hi || w.slope(x, z) > .5) continue; const s = score(x, z, h); if (!best || s > best.s) best = { x, z, s, h }; } return best; };
  const drop = (x, z) => w.height(x, z) - w.height(x + v.back.x * 30, z + v.back.z * 30), rise = (x, z) => w.height(x - v.back.x * 26, z - v.back.z * 26) - w.height(x, z);
  window.where = { foot: () => seek(12, 26, rise), timber: () => seek(52, 62, rise), high: () => seek(85, 105, rise), top: () => seek(100, 200, (x, z, h) => h + drop(x, z) * .4), winter: () => seek(85, 105, rise), dusk: () => seek(75, 100, rise), falls: () => { const F = w.places.falls(); let best; for (let x = F.x - 16; x < F.x + 16; x++) for (let z = F.z + 2; z < F.z + 24; z++) { const b = w.bank(x, z), s = Math.abs(b - 1) + Math.abs(z - F.z - 5) * .3; if (b > .6 && (!best || s < best.s)) best = { x, z, s, h: w.height(x, z) }; } return best; } };
  window.stand = n => { const q = where[n](); g.p.x = q.x; g.p.z = q.z; g.p.dir = Math.atan2(-v.back.x, -v.back.z); g._cover = null; g.updateEnv(0); if (n === 'winter') { Object.assign(g.season, { snow: .34, leaves: 0, bloom: 0, berries: .4, ice: .2, frost: 0 }); v.snowShown = undefined; v.year = null; } v.focus.y = -99; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); return `${Math.round(q.h)} m up, ${Math.round(g.env.temp)} F there against ${Math.round(real(g.t).temp)}, wind ${g.env.weather.wind.toFixed(1)}`; };
});
for (const n of want.length ? want : all) {
  const [h, z] = { foot: [13, 50], timber: [13, 50], high: [12, 50], top: [15, 50], winter: [13, 50], dusk: [20, 50], falls: [13, 40] }[n]; await page.evaluate(h => { g.t = h * 60; }, h);
  const at = await page.evaluate(n => stand(n), n), cost = await page.evaluate(z => { v.zoom = v.zoomTo = z; v.look = null; v.lookAt = -1e9; step(6, .2); const i = v.r.info; i.autoReset = false; i.reset(); step(1, .05); i.autoReset = true; return `${i.render.calls} draws, ${Math.round(i.render.triangles / 1000)}k triangles`; }, z);
  await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); console.log(n, at, cost);
}
await done();
