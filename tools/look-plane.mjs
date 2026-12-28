// The bush plane by itself, on every kind of feet and in every paint, in the game's own light. node tools/look-plane.mjs <out folder> [zoom]
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/plane', zoom = +process.argv[3] || 19; fs.mkdirSync(out, { recursive: true });
const page = await b.newPage({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('pageerror', e => { console.log('[err]', e.stack); process.exit(1); }); page.on('console', m => /error/i.test(m.text()) && console.log(m.text().slice(0, 900)));
await page.goto(base + '/test.html?seed=7'); await page.waitForFunction('window.ready', null, { timeout: 90000 });
await page.evaluate(async zoom => {
  const real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: .15, rain: 0, snow: 0, wind: 2 }); g.asks = false; g.update = () => {}; v.backdrop = g; const w = g.world, L = w.lake; window.P = await import('/src/plane.js');
  v.footing = () => 0; g.p.x = L.x; g.p.z = L.z + L.b * .62; g.t = 14 * 60; g.updateEnv(0); v.person.group.visible = false; v.zoom = v.zoomTo = zoom; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); v.focus.y = 99; step(5, .2);
  window.show = (feet, livery, turn, hold) => { if (window.now) { v.scene.remove(now.group); now.dispose(); } window.now = P.makePlane({ feet, livery }); now.group.position.set(g.p.x, feet === 'floats' ? 0 : .02, g.p.z); now.group.rotation.y = turn; v.scene.add(now.group); step(2, .02); };
}, zoom);
const jobs = (process.argv[4] || 'floats:red:0.3,floats:red:2.2,floats:red:3.9,floats:red:5.5,skis:red:0.3,tyres:red:2.2,floats:yellow:0.3,floats:green:0.3').split(',');
for (const j of jobs) { const [f, l, t] = j.split(':'); await page.evaluate(([f, l, t]) => show(f, l, +t), [f, l, t]); await page.screenshot({ path: `${out}/${f}-${l}-${t}.jpg`, type: 'jpeg', quality: 92 }); }
await done();
