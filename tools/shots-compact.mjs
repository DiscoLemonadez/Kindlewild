// Pictures of the screen and the right-click menus: open ground, a birch, a fire. node tools/shots-compact.mjs <name>
import { page, done, snap, start } from './ui.mjs';
const name = process.argv[2] || 'now', run = (f, a) => page.evaluate(f, a), wait = n => page.waitForTimeout(n);
await page.addInitScript(q => localStorage.setItem('boreal-prefs-v1', `{"sound":0,"quality":"${q}"}`), process.env.Q || 'low'); await page.setViewportSize({ width: 1280, height: 720 }); await start('7');
await run(async () => { const o = near('birch')[0]; game.p.x = o.x + 1.6; game.p.z = o.z + 1.4; view.yaw = view.yawTo; await frames(20); });
const at = (x, z) => run(([x, z]) => view.toScreen(x, game.world.height(x, z) + 0.4, z), [x, z]);
const shut = async () => { if (await page.locator('#ctx .col').count()) await page.keyboard.press('Escape'); };
const open = async (x, z, all) => { await shut(); const s = await at(x, z); await page.mouse.click(s.x, s.y, { button: 'right' }); await wait(400); if (all && await page.locator('#ctx .more').count()) { await page.locator('#ctx .more').click(); await wait(300); } };
await wait(1500); await snap(`${name}-screen`);
const o = await run(() => { const o = near('birch')[0]; return [o.x, o.z]; }); await open(...o); await snap(`${name}-birch`); await open(...o, 1); await snap(`${name}-birch-more`);
const g = await run(() => [game.p.x + 2.2, game.p.z + 1.6]); await shut(); await open(...g); await snap(`${name}-ground`); await open(...g, 1); await snap(`${name}-ground-more`);
// A small fire in the evening, tired, damp and hungry, with wood in the pack.
await shut();
await run(async () => { ff(6 * 60); game.weather.at = (f => t => ({ ...f(t), rain: 0 }))(game.weather.at.bind(game.weather));
  for (const [id, n] of [['sticks', 6], ['split', 4], ['twigs', 3], ['bark', 3]]) game.drop(id, n, 0.1, undefined, game.p.x - 0.5, game.p.z + 0.6);
  const { newFire, addFuel } = await import('/src/fire.js'), f = newFire(); const t = game.addThing({ type: 'fire', x: game.p.x + 1.3, z: game.p.z + 0.9, fire: f }); addFuel(f, 'tinder', 0.05, true); addFuel(f, 'twigs', 0.05); addFuel(f, 'twigs', 0.05); addFuel(f, 'sticks', 0.05); addFuel(f, 'sticks', 0.05); f.pieces[0].lit = true; window.fire = t; ff(9);
  Object.assign(game.body, { thirst: 1.5, wet: 0.45, fatigue: 0.6 }); await frames(20); });
await wait(1500); await snap(`${name}-evening`); await open(...await run(() => [fire.x, fire.z])); await snap(`${name}-fire`); await shut(); const f = await at(...await run(() => [fire.x, fire.z])); await page.mouse.move(f.x, f.y - 6); await wait(1200); await snap(`${name}-hover`);
console.log(await run(() => [...document.querySelectorAll('#ctx .col')].map(c => c.innerText).join('\n---\n'))); await done();
