// Mist off the water at dawn, and the ice going out in spring: node tools/shots-dawn.mjs <out folder> [names]   SCALE=2 for sharp ones, SEED for another land.
import { page, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/dawn', want = process.argv.slice(3); fs.mkdirSync(out, { recursive: true });
const FALL = { snow: 0, leaves: .55, bloom: .3, berries: .5, ice: 0, frost: .35, water: 9 }, SPRING = { snow: 0, leaves: .03, bloom: 0, berries: 0, frost: 0, water: 0 };
// day, hour, air in F, zoom, where, season
const ALL = { clear: [30, 8.3, 48, 46, 'shore', FALL], mist: [30, 8.3, 30, 46, 'shore', FALL], thin: [30, 8.3, 38, 46, 'shore', FALL], lifting: [30, 9.6, 34, 46, 'shore', FALL], mistriver: [30, 8.4, 30, 40, 'river', FALL],
  shelf: [54, 13, 28, 42, 'river', { ...SPRING, leaves: 0, snow: .01, ice: .02 }], pans: [62, 13, 22, 42, 'river', { ...SPRING, leaves: 0, snow: .06, ice: .05 }], narrowing: [82, 13, 10, 42, 'river', { ...SPRING, leaves: 0, snow: .16, ice: .14 }], closed: [130, 13, 0, 42, 'river', { ...SPRING, leaves: 0, snow: .45, ice: .42 }],
  rotten: [255, 14, 50, 42, 'river', { ...SPRING, ice: .16 }], crack: [262, 14, 50, 42, 'river', { ...SPRING, ice: .095 }], going: [262, 14, 50, 42, 'river', { ...SPRING, ice: .06 }], last: [262, 14, 50, 42, 'river', { ...SPRING, ice: .02 }], lakeice: [262, 14, 50, 46, 'shore', { ...SPRING, ice: .022 }] };
await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 60000 });
await page.evaluate(() => {
  const w = g.world, L = w.lake, up = [v.back.x, v.back.z].map((q, i, l) => q / Math.hypot(...l)), a = Math.atan2(up[0], up[1]); let shore = null; for (let d = 340; d > 20 && !shore; d -= .5) { const x = L.x + Math.sin(a) * d, z = L.z + Math.cos(a) * d; if (w.places.edge(L, x, z) < 1.5) shore = [x, z, a + Math.PI]; }
  const z = L.z - L.b * 1.9, c = w.riverCentre(L.k, z); let x = c + 30; while (w.bank(x, z) > 1.4) x -= .25; window.spots = { shore, river: [x, z, Math.atan2(c - x, 0)] };
  const real = g.weather.at.bind(g.weather); window.air = 40; g.weather.at = t => ({ ...real(t), temp: air, cloud: .08, rain: 0, snow: 0, coming: 0, wind: 1.5, fog: 0 }); g.asks = false; g.update = () => {};
});
for (const n in ALL) { if (want.length && !want.includes(n)) continue; const [day, hour, air, zoom, where, season] = ALL[n];
  await page.evaluate(([day, hour, air, zoom, where, season]) => { window.air = air; g.t = day * 1440 + hour * 60; v.zoom = v.zoomTo = zoom; Object.assign(g.season, season); const [x, z, dir] = spots[where]; g.p.x = x; g.p.z = z; g.p.dir = dir; g._cover = null; g.updateEnv(0); v.focus.y = -99; v.look = null; v.year = null; v.lookAt = -1e9; v.sunAim = null; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); step(6, .2); }, [day, hour, air, zoom, where, season]);
  await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); }
await done();
