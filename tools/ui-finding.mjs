// Getting water without a stream, with the real mouse and menus: node tools/ui-finding.mjs [moss look rain sap dew]. Pictures in $OUT, /tmp/finding unless said. SCALE=2 for sharp ones.
import { page, done, start, act, more } from './ui.mjs'; import fs from 'fs';
const want = process.argv.slice(2), out = process.env.OUT || '/tmp/finding'; fs.mkdirSync(out, { recursive: true });
const snap = n => page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90, timeout: 120000 });
if (process.env.FINE) await page.addInitScript(() => localStorage.setItem('boreal-prefs-v1', '{"sound":0,"quality":"high"}'));
await start('7'); await page.setViewportSize({ width: 1280, height: 720 });
const sky = o => page.evaluate(o => { window.realSky ||= game.weather.at.bind(game.weather); game.weather.at = t => ({ ...realSky(t), rain: 0, snow: 0, fog: 0, coming: 0, wind: 1, cloud: 0.1, ...o }); game.updateEnv(0); }, o);
const stand = (x, z, zoom) => page.evaluate(async ([x, z, zoom]) => { game.stop(); game.p.x = x; game.p.z = z; game._cover = null; game.updateEnv(0); view.zoom = view.zoomTo = zoom; view.focus.set(x, game.world.height(x, z) + 0.6, z); await frames(8); }, [x, z, zoom]);
const right = async (x, z) => { const q = await page.evaluate(([x, z]) => view.toScreen(x, game.world.height(x, z), z), [x, z]); await page.mouse.click(q.x, q.y, { button: 'right' }); await page.waitForTimeout(500); };
const close = async () => { if (await page.locator('#ctx .col').count()) await page.keyboard.press('Escape'); await page.waitForTimeout(200); }, on = async () => { const b = page.locator('button:has-text("Keep going")'); if (await b.isVisible().catch(() => false)) await b.click(); };
const jump = async t => { await page.evaluate(t => { game.t = t; game.season.leaves = t > 3e5 ? 0 : game.season.leaves; }, t); await page.waitForTimeout(900); await on(); await page.waitForTimeout(300); };
const shelf = async name => { await more(); const b = page.locator('#ctx button.sub', { hasText: name }); if (!await b.count()) await page.locator('#ctx button.sub', { hasText: 'Ground' }).first().click(); await b.last().click(); };
const doing = !want.length ? ['moss', 'look', 'rain', 'sap', 'dew'] : want;
for (const k of doing) {
  await close(); await sky({}); await jump(780);
  if (k === 'moss') { const at = await page.evaluate(() => { const p = game.p, w = game.world; let best; for (let r = 4; r < 120; r += 1.5) for (let a = 0; a < 6.28; a += 0.1) { const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (w.bogmoss(x, z) > 0.85 && w.canopy(x, z) < 0.3 && w.canopy(x + 2, z + 2) < 0.3) return { x, z }; } });
    await stand(at.x + 0.9, at.z + 0.9, 17); await page.waitForTimeout(2500); await snap('moss-ground'); await right(at.x, at.z); await snap('moss-menu'); }
  if (k === 'look') { await page.evaluate(() => { game.order({ label: 'x', time: 0, done() {} }); }); const p = await page.evaluate(() => [game.p.x, game.p.z]); await stand(p[0], p[1], 20); await right(p[0] + 2, p[1] + 1); await shelf('Look around'); await page.waitForTimeout(400); await snap('look-menu'); await page.locator('#ctx button', { hasText: 'Look and listen for water' }).first().click(); await page.waitForTimeout(7000); await snap('look-said'); }
  if (k === 'rain') { const at = await page.evaluate(async () => { const S = await import('/src/shelter.js'); const l = S.anchorsNear(game, game.p.x, game.p.z, 40); for (const a of l) for (const b of l) if (!S.whyNot(game, 'tarp', a, b)) { if (!game.has('tarp')) game.give('tarp', 1); S.hang(game, 'tarp', a, b).done(); const t = game.things.at(-1); t.side = 1; game.touch(t); if (!game.has('pot')) game.give('pot', 1); return { x: t.x, z: t.z }; } });
    await stand(at.x + 1.6, at.z + 1.6, 14); await right(at.x, at.z); await snap('rain-menu'); await close(); await sky({ rain: 1.2, cloud: 1 });
    await page.evaluate(async () => { const { menuFor } = await import('/src/actions.js'); const t = game.things.find(t => t.type === 'tarp'); game.order(menuFor(game, t, [], [t], true).flatMap(m => m.entries).find(e => /^Set the cooking pot/.test(e.label))); }); await page.waitForTimeout(6000); const pot = await page.evaluate(() => { const p = game.things.find(t => t.type === 'pile' && t.items.some(s => s.id === 'pot')); return p && [p.x, p.z]; }); if (pot) await stand(pot[0] + 1.2, pot[1] + 1.6, 10); await page.waitForTimeout(1500); await snap('rain-pot');
    console.log(await page.evaluate(() => JSON.stringify(game.things.filter(t => t.type === 'pile').flatMap(t => t.items)))); }
  if (k === 'sap') { await jump(259 * 1440 + 780); await page.evaluate(() => { if (!game.has('bottle')) game.give('bottle', 1); }); await sky({ temp: 52 }); const o = await page.evaluate(() => { const o = [...game.world.near(game.p.x, game.p.z, 90)].filter(o => o.kind === 'birch' && o.scale > 0.95)[0]; return [o.x, o.z]; });
    await stand(o[0] + 1, o[1] + 1, 14); await right(o[0], o[1]); await snap('sap-menu'); }
  if (k === 'dew') { await jump(2 * 1440 + 390); await sky({ temp: 45 }); const p = await page.evaluate(() => [game.p.x, game.p.z]); await stand(p[0], p[1], 17); await right(p[0] + 1.5, p[1] + 1.5); await shelf('Gather'); await page.waitForTimeout(400); await snap('dew-menu'); }
  console.log('done', k);
}
await done();
