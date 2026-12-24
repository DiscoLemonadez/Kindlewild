// Pictures of a cleared camp and stripped spruces: node tools/shots-clearing.mjs <out folder> clear|trees
import { page, done, start, line } from './ui.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/clearing', part = process.argv[3]; fs.mkdirSync(out, { recursive: true });
await page.setViewportSize({ width: 1280, height: 800 }); await start('7');
await page.evaluate(() => { const at = game.weather.at.bind(game.weather); game.weather.at = t => ({ ...at(t), rain: 0, cloud: .15, wind: 2 }); game.t = 13 * 60; game.give('axe', 1, 0); });
const snap = async (n, zoom) => { await page.evaluate(async z => { view.zoom = view.zoomTo = z; view.lastFill = null; await frames(20); }, zoom); await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92 }); };
const put = (x, z) => page.evaluate(async ([x, z]) => { game.p.x = x; game.p.z = z; game._cover = null; view.focus.y = -99; await frames(20); }, [x, z]);
if (part === 'clear') {
  const c = await page.evaluate(() => { let best, most = 0; const w = game.world; for (let r = 3; r < 110; r += 2) for (let a = 0; a < 6.2; a += .3) { const x = game.p.x + Math.sin(a) * r, z = game.p.z + Math.cos(a) * r, l = [...w.near(x, z, 2.6)], n = l.filter(o => /litter|stones|sapling/.test(o.kind)).length + 1 - 3 * l.filter(o => /spruce|birch|snag|rock|log/.test(o.kind)).length; if (w.bank(x, z) > 4 && w.slope(x, z) < .25 && w.open(x, z) > .5 && ![...w.near(x, z, 6)].some(o => /spruce|birch/.test(o.kind)) && n > most) { most = n; best = [x, z]; } } return best; });
  await put(c[0] + 3, c[1]); await snap('ground-before', 14);
  const s = await page.evaluate(([x, z]) => view.toScreen(x, game.world.height(x, z), z), c); await page.mouse.move(s.x, s.y); await page.mouse.click(s.x, s.y, { button: 'right' }); const b = await line('Clear the ground for a camp', /Ground/); await b.hover(); await page.waitForTimeout(150); await page.screenshot({ path: out + '/ground-menu.jpg', type: 'jpeg', quality: 92 });
  await b.click(); await page.evaluate(() => idle()); await page.mouse.move(5, 5); await snap('ground-after', 14); await snap('ground-after-far', 24); await page.evaluate(() => { const p = game.things.find(t => t.type === 'pile'); game.p.dir = Math.atan2(p.x - game.p.x, p.z - game.p.z); view.look = null; }); await snap('pile', 8);
} else {
  const o = await page.evaluate(() => { const l = [...game.world.near(game.p.x, game.p.z, 45)].filter(o => o.kind === 'spruce' && game.world.open(o.x, o.z) > .15).sort((a, b) => [...game.world.near(a.x, a.z, 4)].length - [...game.world.near(b.x, b.z, 4)].length)[0]; window.o = l; return [l.x, l.z]; });
  await put(o[0] + 1.5, o[1] + 2.4);
  for (const n of [0, 2, 4]) { await page.evaluate(n => { o.left.boughs = n; game.emit('stripped', o); }, n); await snap('tree-' + n, 13); }
  await snap('tree-far', 40); await page.evaluate(() => { for (const q of game.world.near(game.p.x, game.p.z, 12)) if (/spruce|sapling/.test(q.kind)) { q.left.boughs = q.kind === 'spruce' ? 4 : 1; } }); await snap('tree-all', 24);
}
await done();
