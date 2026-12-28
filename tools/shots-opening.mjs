// The opening, as a run of stills: node tools/shots-opening.mjs <out folder> [season ...]   SEED, SCALE, AT=seconds,seconds
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/opening', seasons = process.argv.length > 3 ? process.argv.slice(3) : ['fall', 'winter', 'spring'], at = (process.env.AT || '2.5,4.6,7,12,16,19.5,23,25.5,28,34').split(',').map(Number); fs.mkdirSync(out, { recursive: true });
for (const season of seasons) {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('pageerror', e => { console.log('[err]', e.stack); process.exit(1); });
  await page.goto(base + '/test.html?seed=1'); await page.waitForFunction('window.ready', null, { timeout: 90000 });
  console.log(season, await page.evaluate(async ([seed, start]) => {
    document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="style.css">'); const { Opening } = await import('/src/opening.js'), none = new Proxy({ ready: true }, { get: (o, k) => (k in o ? o[k] : () => {}) }), t = performance.now();
    window.O = new Opening(v, none, { seed, start, kit: ['axe', 'ferro', 'tarp'] }, () => {}); const P = O.place;
    // To a moment without drawing every picture on the way: what is drawn is only the last one.
    window.to = s => { const r = v.r.render; v.r.render = () => {}; while (O.t < s - 1e-6) { const h = Math.min(0.05, s - O.t); O.frame(h); v.frame(h); } for (let i = 0; i < 14; i++) v.frame(0.0001); v.r.render = r; v.frame(0.0001); };
    return `${Math.round(performance.now() - t)} ms, ${P.bar ? 'bar' : 'beach'} ${P.at.x.toFixed(0)},${P.at.z.toFixed(0)} score ${P.bad.toFixed(1)}`;
  }, [+(process.env.SEED || 7), season]));
  for (const s of at) { await page.evaluate(s => to(s), s); await page.screenshot({ path: `${out}/${season}-${s.toFixed(1).padStart(4, "0")}.jpg`, type: 'jpeg', quality: 90, timeout: 120000 }); }
  await page.close();
}
await done();
