// The plane that comes back, as stills in the run itself: node tools/shots-pickup.mjs <out folder> [season ...]   SEED, SCALE
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/pickup', seasons = process.argv.length > 3 ? process.argv.slice(3) : ['fall', 'winter', 'spring', 'summer']; fs.mkdirSync(out, { recursive: true });
await Promise.all(seasons.map(async season => {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('pageerror', e => { console.log('[err]', season, e.stack); process.exit(1); });
  await page.goto(base + '/test.html?seed=1'); await page.waitForFunction('window.ready', null, { timeout: 120000 });
  const snap = async n => { await page.evaluate(() => { for (let i = 0; i < 12; i++) v.frame(0.0001); }); await page.screenshot({ path: `${out}/${season}-${n}.jpg`, type: 'jpeg', quality: 88, timeout: 120000 }); };
  console.log(season, await page.evaluate(async ([seed, start]) => {
    document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="style.css">'); const { Game } = await import('/src/game.js'), P = await import('/src/pickup.js'), { along } = await import('/src/landing.js'); window.P = P;
    const g = window.g = new Game({ seed, start, kit: ['axe', 'ferro', 'tarp'] }), p = P.landing(g), well = () => { Object.assign(g.body, { core: 37, quick: 1300, thirst: 0.2, tired: 20, mood: 70, dead: null }); g.over = null; g.plight = null; };
    while (g.day < P.DAYS || g.hour < 11.9 || g.hour > 23) { if (g.day < P.DAYS || g.hour < 11.5) { g.t += 14; g.updateEnv(0); } g.update(0.25); well(); }
    Object.assign(g.p, along(p.edge, p.out, -2.2, -4)); g._cover = null; g.updateEnv(0); v.setGame(g); v.zoom = v.zoomTo = 34; while (!p.state) { g.update(0.25); well(); }
    window.to = s => { const r = v.r.render, k = v.grading && v.grading.render; v.r.render = () => {}; while ((g.t - p.comes) * 60 / 16 < s) { g.update(0.05); well(); g.p.dir = Math.atan2(p.at.x - g.p.x, p.at.z - g.p.z); v.frame(0.05); } v.r.render = r; };
    return `${p.feet} at ${p.at.x},${p.at.z}, heard ${g.hour.toFixed(1)}`;
  }, [+(process.env.SEED || 7), season]));
  await page.evaluate(() => to(13.2)); await snap('1-coming'); await page.evaluate(() => to(16)); await snap('2-touch'); await page.evaluate(() => to(29)); await snap('3-lying');
  console.log(season, 'under the pointer:', await page.evaluate(() => { const t = P.planeThing(g), q = v.toScreen(t.x, 1.2, t.z), k = v.pick(q.x, q.y); v.point(k.things[0]); return k.things.map(t => t.type).join(); })); await snap('4-pointed');
  await page.evaluate(async () => { v.point(null); const { FlyHome } = await import('/src/visit.js'); g.end('plane'); window.F = new FlyHome(v, null, () => {}); window.fly = s => { const r = v.r.render; v.r.render = () => {}; while (F.t < s) { F.frame(0.05); v.frame(0.05); } v.r.render = r; }; });
  for (const s of [1, 6, 11, 14.5]) { await page.evaluate(s => fly(s), s); await snap('5-home-' + s); } await page.close();
}));
await done();
