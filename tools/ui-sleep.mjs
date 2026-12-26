// The night on the real screen: into bed, a half-heard sound, woken by something large, back to sleep with one press, and the morning page.
// node tools/ui-sleep.mjs
import { page, done, snap, start, line } from './ui.mjs';
const ok = (v, what) => { console.log(v ? 'ok  ' : 'FAIL', what); if (!v) process.exitCode = 1; };
await start('3');
await page.evaluate(async () => { const s = await import('./src/sleep.js'); window.ODDS = s.ODDS; for (const k in ODDS) ODDS[k] = 0;
  const p = game.p; game.t = 22.6 * 60; game.body.tired = 65; const { newFire, addFuel } = await import('./src/fire.js'), q = newFire(); for (let i = 0; i < 4; i++) { addFuel(q, 'split', 0.08); q.pieces.at(-1).lit = i < 2; } Object.assign(q, { heat: 8, coals: 3, everLit: true });
  game.addThing({ type: 'fire', x: p.x + 2, z: p.z, fire: q }); game.addThing({ type: 'pile', x: p.x + 2, z: p.z + 1.5, stack: true, items: [{ id: 'split', n: 20, wet: 0.08 }] }); game.updateEnv(0); });
await page.waitForTimeout(600); await page.mouse.click(400, 270, { button: 'right' }); const bed = await line(/^Sleep, getting up/); await snap('sleep0'); await bed.click(); await page.waitForFunction(() => game.asleep, null, { timeout: 60000 }); await page.waitForTimeout(400);
ok(await page.evaluate(() => game.asleep && !document.querySelector('#night').hidden), 'asleep'); await page.evaluate(() => { game.night.hear = 0; }); await page.waitForTimeout(1500);
ok((await page.locator('#heard').innerText()).length > 3, `half heard: ${await page.locator('#heard').innerText()}`); await snap('sleep1');
await page.evaluate(() => { while (game.t - game.sleptFrom < 60) game.update(0.1); ODDS.passes = 1e4; }); await page.waitForTimeout(700); await page.evaluate(() => { ODDS.passes = 0; });
ok(await page.locator('#rouse').isVisible(), `woken: ${await page.evaluate(() => said())}`); await snap('sleep2');
await page.click('text=Go back to sleep'); await page.waitForFunction(() => game.asleep && document.querySelector('#rouse').hidden, null, { timeout: 60000 }); ok(await page.evaluate(() => game.asleep && game.sleepMode.fire === true) && !(await page.locator('#rouse').isVisible()), 'back to sleep, still minding the fire');
await page.evaluate(() => { let i = 0; while (game.asleep && !game.over && i++ < 2e4) game.update(0.1); }); await page.waitForTimeout(900);
ok(!(await page.locator('#rouse').isVisible()) && await page.locator('#front .sheet').isVisible(), 'the page comes up in the morning'); const text = (await page.locator('#front').innerText()).replace(/\n+/g, ' / '); ok(/big walked|Heavy steps|size of a horse/.test(text), text); await snap('sleep3');
await done();
