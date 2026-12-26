// Makes the still picture behind the main menu: node tools/scene-menu.mjs <out.png> [width] [hero]. With 'hero' it makes the very wide Steam library picture (3840x1240). The picture itself is laid out in scene-menu-page.js.
import { page, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/menu.png', W = +process.argv[3] || 3840, wide = process.argv[4] === 'hero', H = Math.round(W * (wide ? 1240 / 3840 : 9 / 16));
page.setDefaultTimeout(900000);
// The approved picture keeps the leaves it was painted with (?look=now), and he is drawn as he is in the game. Seen from this low his line has to sit closer behind him, and be thinner.
const swap = (file, change) => page.route('**/src/' + file, async r => { const q = await r.fetch(), t = await q.text(), n = change(t); if (n === t) throw new Error(file + ' changed: look at scene-menu.mjs'); await r.fulfill({ response: q, body: n }); });
await swap('style.js', t => t + "\nif (STYLE.name === 'now') Object.assign(STYLE, { body: 0.7, smooth: 0.25, detail: 0.12 });");
await swap('figure.js', t => t.replace('[2][2] * 0.11;', '[2][2] * 0.008;').replace('Math.min(0.022,', 'Math.min(0.009,'));
await page.setViewportSize({ width: 640, height: 360 });
await page.goto(base + '/test.html?seed=7&look=now'); await page.waitForFunction('window.ready');
const url = await page.evaluate(async ([W, H, wide]) => { const S = await import('/tools/scene-menu-page.js'); S.make(v, g); window.S = S; return S.shoot(v, W, H, wide); }, [W, H, wide]);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await done();
