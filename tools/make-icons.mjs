// The icon in its sizes, and the picture shown when the link is shared: node tools/make-icons.mjs [big icon for a store, 1024 px]
import { page, base, done } from './shot.mjs';
const out = new URL('../assets', import.meta.url).pathname;
const icon = async (px, path) => { await page.setViewportSize({ width: px, height: px }); await page.setContent(`<style>body{margin:0}img{display:block;width:100vw}</style><img src="${base}/assets/icon.svg">`); await page.waitForFunction(() => document.images[0].complete && document.images[0].naturalWidth); await page.screenshot({ path, omitBackground: true }); };
await page.goto(base + '/package.json');                                   // any page of the game's own, so that its files may load
await icon(32, `${out}/icon-32.png`); await icon(180, `${out}/icon-180.png`); if (process.argv[2]) await icon(1024, process.argv[2]);
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<style>body{margin:0;height:630px;background:linear-gradient(90deg,#080b14d9,#080b1499 34%,#080b1400 62%),url(${base}/assets/menu.jpg) 80% 66%/cover}h1{position:absolute;left:56px;top:226px;margin:0;font:400 88px/1 Marcellus,serif;color:#ecebdd;letter-spacing:.09em;text-transform:uppercase}p{position:absolute;left:61px;top:340px;margin:0;font:400 28px/1.3 "Source Serif 4",serif;color:#dcdccf}</style><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Marcellus&family=Source+Serif+4&display=swap"><h1>Fly-In Only</h1><p>Primitive survival in the northern forest</p>`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready); if (!await page.evaluate(() => [...document.fonts].some(f => f.family.includes('Marcellus') && f.status === 'loaded'))) console.log('The lettering did not load; the picture has a stand-in.');
await page.screenshot({ path: `${out}/share.jpg`, type: 'jpeg', quality: 88 });
await done();
