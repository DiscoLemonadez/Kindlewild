// The volume sliders in the pause menu: they move the sound, and are kept. node tools/ui-volume.mjs [picture.png]
import { page, done, start } from './ui.mjs'; let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
await page.addInitScript(() => { const G = window.AudioContext; window.AudioContext = class extends G { constructor() { super(); window.ctx = this; } }; });
await start('7'); await page.setViewportSize({ width: 1280, height: 720 }); await page.click('button:has-text("Menu")');
const names = await page.locator('.volumes span').allInnerTexts(); ok(names.join() === 'All sound,River,Wind, rain and birds,Music', names.join(' | '));
const slide = async (n, v) => page.locator('.volumes input').nth(n).evaluate((i, v) => { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, v), kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('boreal-prefs-v1')));
await slide(0, 60); await slide(1, 25); await slide(3, 0); let p = await kept(); ok(p.sound === 0.6 && p.mix.river === 0.25 && p.mix.nature === 0.7 && p.mix.music === 0 && !p.music, 'kept: ' + JSON.stringify(p));
ok((await page.locator('.volumes output').allInnerTexts()).join() === '60%,25%,70%,Off', 'shown beside each'); if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
await page.locator('.volumes input').nth(1).focus(); await page.keyboard.press('ArrowRight'); p = await kept(); ok(p.mix.river === 0.3, 'the arrow keys move one too'); await slide(3, 50); ok((await kept()).music, 'music comes back');
console.log(bad ? bad + ' FAILED' : 'all good'); await done(); process.exit(bad ? 1 : 0);
