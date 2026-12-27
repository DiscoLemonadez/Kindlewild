// The far-off sounds in the running game: the recordings load, a winter night makes them heard, and the wolf card howls. node tools/ui-far.mjs
import { page, done, start } from './ui.mjs';
const ok = (v, what) => { console.log(v ? 'ok  ' : 'FAIL', what); if (!v) process.exitCode = 1; };
await page.addInitScript(() => { window.heardFar = []; });
await start('3');
await page.evaluate(async () => { const { Sound } = await import('./src/audio.js'), was = Sound.prototype.heardFar; Sound.prototype.heardFar = function (e, r) { window.snd = this; const n = this.calling ? this.calling.length : 0; was.call(this, e, r); if (e.what !== 'quiet') window.heardFar.push([e.what, +e.near.toFixed(2), this.calling.length - n]); }; });
await page.evaluate(() => { game.t = (139 + 7) * 1440 + 23 * 60; game.stats.read = 1e9; game.season.ice = 0.4; game.season.snow = 0.2; const at = game.weather.at.bind(game.weather); game.weather.at = t => ({ ...at(t), wind: 1, rain: 0, snow: 0, temp: -25 - (t % 1440) / 200 }); game.updateEnv(0); });
await page.waitForTimeout(700); const on = page.locator('#front >> text=Keep going'); if (await on.count() && await on.isVisible()) await on.click();          // the morning page of the day jumped to
for (let i = 0; i < 25; i++) { await page.evaluate(i => { game.t = 146 * 1440 + 20 * 60 + i * 12; Object.assign(game.body, { core: 37, quick: 1500, thirst: 0.2 }); game.updateEnv(0); }, i); await page.waitForTimeout(250); }
const got = await page.evaluate(() => window.heardFar); console.log(JSON.stringify(got)); ok(got.length > 0, 'something is heard on a hard winter night');
await page.evaluate(async () => { const { open, ALL } = await import('./src/moments.js'); window.heardFar.length = 0; open(game, ALL.find(q => q.id === 'night-wolves'), { id: 'night-wolves' }); });
await page.waitForTimeout(600); const card = await page.evaluate(() => [window.heardFar, window.snd && Object.keys(window.snd.clips).length]); console.log(JSON.stringify(card));
ok(card[0].length === 1 && card[0][0][0] === 'wolves' && card[0][0][2] === 1, 'the wolf card howls'); ok(card[1] === 8, 'all eight recordings loaded');
await done();
