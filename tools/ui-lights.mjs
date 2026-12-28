// Looking up at the northern lights on the real page: node tools/ui-lights.mjs. Pictures go to /tmp/lights-*.jpg
import { page, done, snap, start, line } from './ui.mjs';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); }, wait = ms => page.waitForTimeout(ms);
await start('7'); await page.setViewportSize({ width: 960, height: 540 });
const wake = await page.evaluate(async () => { const at = game.weather.at.bind(game.weather); game.weather.at = t => ({ ...at(t), rain: 0, snow: 0, wind: 2, cloud: 0.05, fog: 0 }); let t = 40 * 1440; while (game.weather.lights(t).level < 0.7) t += 10; game.t = t + 10; game.body.core = 37; game._cover = null; game.updateEnv(0);
  let best = null; for (let r = 0; r < 120; r += 3) for (let q = 0; q < 6.3; q += 0.4) { const x = game.p.x + Math.sin(q) * r, z = game.p.z + Math.cos(q) * r, o = game.world.open(x, z); if (game.world.bank(x, z) > 8 && (!best || o > best[2])) best = [x, z, o]; } game.p.x = best[0]; game.p.z = best[1]; game._cover = null; view.focus.y = -99; await frames(8); return game.weather.lights(game.t).level; });
ok(wake > 0.6, `a strong night, ${wake.toFixed(2)}`); await wait(800); if (await page.locator('text=Keep going').isVisible()) { await page.click('text=Keep going'); await wait(800); } await snap('lights-down');
await page.mouse.click(560, 330, { button: 'right' }); await wait(300); const pick = await line('Watch the northern lights'); ok(pick, 'the right-click list offers it'); await pick.click();
for (let i = 0; i < 40 && !(await page.evaluate(() => !!view.gaze && view.blink === 0)); i++) await wait(400); ok(await page.evaluate(() => !!view.gaze), 'the view lifts to the sky'); await snap('lights-up');
await page.mouse.move(300, 300); await wait(300); ok(await page.evaluate(() => !!view.gaze), 'moving the mouse does not disturb it');
await page.evaluate(() => game.stop(true)); for (let i = 0; i < 30 && await page.evaluate(() => !!view.gaze || view.blink > 0); i++) await wait(400); ok(await page.evaluate(() => !view.gaze && !(view.blink > 0)), 'stopping brings the camp back'); await snap('lights-back');
console.log(bad ? `${bad} FAILED` : 'all good'); await done(); process.exit(bad ? 1 : 0);
