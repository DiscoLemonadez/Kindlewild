// His journal on screen: the morning page, the panel, the flare and the end of a run. node tools/shots-diary.mjs <out folder>
import { page, done, start } from './ui.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/diary'; fs.mkdirSync(out, { recursive: true }); const wait = n => page.waitForTimeout(n), shot = n => page.screenshot({ path: `${out}/${n}.png` });
const press = t => page.evaluate(t => [...document.querySelectorAll('button')].find(b => b.textContent === t).click(), t);          // sharp pictures draw too slowly here for a real click
page.setDefaultTimeout(120000);
await page.setViewportSize({ width: 1600, height: 900 }); await start('7');
// A few real days: a camp, a fire, a hare, and the clock run on.
await page.evaluate(async () => {
  const F = await import('./src/fire.js'), J = await import('./src/journal.js'), g = game; g.t += 60; g.first('tree', ''); g.t += 40;
  const fire = g.addThing({ type: 'fire', x: g.p.x + 1.5, z: g.p.z, fire: { ...F.newFire(), pieces: [1, 2, 3, 4].map(() => ({ cls: 'split', wet: .05, left: 1, lit: true, warm: 0 })), coals: 4, heat: 8, everLit: true } }); g.first('fire', ''); J.remember(g, 'built', 'tarp'); J.remember(g, 'built', 'bed'); g.t += 200; g.stats.walked += 520; g.sitting = true;
  window.onward = day => { while (g.day < day && !g.over) { g.update(.25); if (g.hour > 20 || g.hour < 1) fire.fire.pieces.forEach(p => p.left = 1); Object.assign(g.body, { quick: 900, thirst: .4 }); if (g.day === 2 && g.hour > 12 && !g.stats.firsts.food) { g.first('food', ''); J.remember(g, 'ate', 'berries'); g.body.eaten += 300; J.remember(g, 'caught', 'hare'); g.stats.walked += 700; } } };
  onward(2);
});
await wait(700); await shot('morning'); await page.keyboard.press('Escape');
await page.evaluate(() => onward(4)); await wait(700); await page.keyboard.press('Escape'); await page.keyboard.press('j'); await wait(500); await press('Day before'); await wait(200); await press('Day before'); await wait(200); await shot('panel'); await page.keyboard.press('j');
await page.evaluate(() => game.emit('flare')); await wait(300); await shot('flare'); await press('Fire it and go home'); await wait(700); await shot('end'); await done();
