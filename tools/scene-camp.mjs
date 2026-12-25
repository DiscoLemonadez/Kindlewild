// A still of the camp by the fire, drawn by the game with no menus, for the store page and for phones.
// node tools/scene-camp.mjs <out.png> [width] [height] [zoom] [right] [down] [hour] [seed]
import { page, base, done } from './shot.mjs'; import fs from 'fs';
const [out = '/tmp/camp.png', W = 1280, H = 720, zoom = 13, a = 0, c = 0, hour = 22.3, seed = 7] = process.argv.slice(2).map((s, i) => (i ? +s : s));
page.setDefaultTimeout(900000); await page.setViewportSize(W > H ? { width: 1280, height: Math.round(1280 * H / W) } : { width: Math.round(1280 * W / H), height: 1280 });
await page.goto(base + '/test.html?seed=' + seed); await page.waitForFunction('window.ready');
const url = await page.evaluate(async ([W, H, zoom, a, c, hour, turn]) => { window.turn = turn; const S = await import('/tools/scene-camp-page.js'); console.log('camp at', S.make(hour).join(' ')); return S.shoot(W, H, zoom, a, c); }, [W, H, zoom, a, c, hour, +process.env.TURN || undefined]);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await done();
