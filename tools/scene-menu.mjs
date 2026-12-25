// Makes the still picture behind the main menu: node tools/scene-menu.mjs <out.png> [width] [hero]. With 'hero' it makes the very wide Steam library picture (3840x1240). The picture itself is laid out in scene-menu-page.js.
import { page, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/menu.png', W = +process.argv[3] || 3840, wide = process.argv[4] === 'hero', H = Math.round(W * (wide ? 1240 / 3840 : 9 / 16));
page.setDefaultTimeout(900000); await page.setViewportSize({ width: 640, height: 360 });
await page.goto(base + '/test.html?seed=7'); await page.waitForFunction('window.ready');
const url = await page.evaluate(async ([W, H, wide]) => { const S = await import('/tools/scene-menu-page.js'); S.make(v, g); window.S = S; return S.shoot(v, W, H, wide); }, [W, H, wide]);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await done();
