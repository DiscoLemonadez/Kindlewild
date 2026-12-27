// The five places as he would see them: node tools/shots-places.mjs <place or all> [snow] [day dusk wide close ...]
// Places: pond bog burn ruin cliff, and tarn for an ordinary pond (SORT=1 small, 2 middling, 3 large). Pictures go to $OUT, /tmp/places unless said. SCALE=2 for sharp ones, SEED for another land, DX and DZ to stand elsewhere (metres from the middle).
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const [which = 'all', ...rest] = process.argv.slice(2), snow = rest.includes('snow'), out = process.env.OUT || '/tmp/places', want = rest.filter(x => x !== 'snow'); fs.mkdirSync(out, { recursive: true });
const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('console', m => { const t = m.text(); if (!/GPU stall|swiftshader|404/i.test(t)) console.log('[c]', t.slice(0, 1500)); }); page.on('pageerror', e => { console.log('[err]', e.stack); process.exit(1); });
await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 90000 }); await page.evaluate(n => { for (let i = 0; i < n; i++) v.turn(1); v.yaw = v.yawTo; v.aimCamera(); }, +(process.env.TURN || 0));
const HOUR = { day: 13.5, wide: 14, dusk: 20.6, close: 11, night: 24.5 }, ZOOM = { wide: 46, close: 15 };
for (const kind of which === 'all' ? ['pond', 'bog', 'burn', 'ruin', 'cliff'] : [which]) {
  const at = await page.evaluate(([kind, snow, dx, dz, sort]) => {
    const w = g.world, p = w.places.around(g.p.x, g.p.z, 1400).filter(q => q.kind === kind && (!sort || q.sort === sort)).sort((a, c) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(c.x - g.p.x, c.z - g.p.z))[0], c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0);
    const spot = { pond: () => { for (let r = 6; r < 40; r += 0.5) if (w.bank(p.x + r * 0.72, p.z + r * 0.69) > 1) return [p.x + r * 0.72, p.z + r * 0.69]; return [p.x, p.z]; }, bog: () => [p.x + 3, p.z + 3], burn: () => [p.x, p.z], ruin: () => [p.x + 0.4 * c - 3.6 * s, p.z - 0.4 * s - 3.6 * c], tarn: () => { for (let r = 3; r < 70; r += 0.5) if (w.bank(p.x + r * 0.72, p.z + r * 0.69) > 1) return [p.x + r * 0.72, p.z + r * 0.69]; return [p.x, p.z]; }, cliff: () => [p.x + (p.cave + 4) * c + 7 * s, p.z - (p.cave + 4) * s + 7 * c] }[kind]();
    g.p.x = spot[0] + dx; g.p.z = spot[1] + dz; g.p.dir = Math.atan2(p.x - g.p.x, p.z - g.p.z); g._cover = null; g.updateEnv(0); if (!window.real) { window.real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: .15, rain: 0, snow: 0, wind: 2 }); }
    if (snow) { g.update = () => {}; Object.assign(g.season, { snow: .34, leaves: 0, bloom: 0, berries: .4, ice: .2, frost: 0 }); v.snowShown = undefined; v.year = null; }
    v.focus.y = -99; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); return [g.p.x - p.x, g.p.z - p.z];
  }, [kind, snow, +(process.env.DX || 0), +(process.env.DZ || 0), +(process.env.SORT || 0)]);
  for (const look of want.length ? want : ['day', 'dusk', 'wide']) {
    await page.evaluate(([h, z]) => { g.t = h * 60; v.zoom = v.zoomTo = z; v.look = null; v.lookAt = -1e9; step(5, .2); }, [HOUR[look], ZOOM[look] || 25]);
    const cost = await page.evaluate(() => { const i = v.r.info; i.autoReset = false; i.reset(); step(1, .05); const s = `${i.render.calls} draws, ${Math.round(i.render.triangles / 1000)}k triangles`; i.autoReset = true; return s; }), name = `${kind}-${look}${snow ? '-snow' : ''}`; await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); console.log(name, at.map(Math.round), cost);
  }
}
await done();
