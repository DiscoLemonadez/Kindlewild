// Pictures of rivers, ice, slopes and burning shelters. node tools/shots-dangers.mjs <folder> <set: river|ice|slope|fire|cabin|wigwam>
const out = process.argv[2] || '/tmp', set = process.argv[3] || 'river'; const { page, done, start, line } = await import('./ui.mjs');
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
await start('7'); await page.evaluate(() => { view.quality = 0.12; view.size(); }); await page.setViewportSize({ width: 1280, height: 720 });
await page.evaluate(async set => {
  const g = game, real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: 0.2, rain: 0, snow: 0, coming: 0, wind: 2 }); g.t = (set === 'fire' || set === 'cabin' || set === 'wigwam' ? 21.8 : 13) * 60; g.updateEnv(0);
  window.F = await import('./src/ford.js'); window.B = await import('./src/blaze.js'); window.Ice = await import('./src/icefall.js'); window.Sl = await import('./src/steep.js'); window.Se = await import('./src/season.js'); window.Rm = await import('./src/rooms.js');
  window.stand = (x, z, dir) => { g.p.x = x; g.p.z = z; if (dir != null) g.p.dir = dir; g._cover = null; g.updateEnv(0); view.zoom = view.zoomTo = 11; view.focus.y = -99; };
  // The page's own clock is held still, so that the pictures show the moment asked for.
  g.update = () => {}; window.tick = dt => Object.getPrototypeOf(g).update.call(g, dt); window.until = (f, n = 4000, dt = 0.05) => { let i = 0; while (!f() && !g.over && i++ < n) tick(dt); return i < n; };
}, set);
const shot = async name => {
  await page.waitForTimeout(700); await page.evaluate(async () => { const v = view; v.quality = 1; v.size(); v.lastFill = null; await frames(3); v.R = v.r.render; v.C = v.r.clear; v.r.render = v.r.clear = () => {}; });
  await page.screenshot({ path: `${out}/dangers-${set}-${name}.png`, timeout: 60000 }); await page.evaluate(() => { const v = view; v.r.render = v.R; v.r.clear = v.C; v.quality = 0.12; v.size(); });
};
const menu = async (at, label) => { const s = await page.evaluate(([x, z]) => { const p = game.p, k = Math.min(1, 3 / (Math.hypot(x - p.x, z - p.z) || 1)); x = p.x + (x - p.x) * k; z = p.z + (z - p.z) * k; const s = view.toScreen(x, game.world.height(x, z), z); return [s.x, s.y]; }, at); await page.mouse.move(...s); await page.waitForTimeout(300); await page.mouse.click(...s, { button: 'right' }); const b = await line(label); ok(!!b, `${label} is offered: ` + (b ? (await b.innerText()).replace(/\n/g, ' | ') : (await page.locator('#ctx').innerText().catch(() => 'no menu')).replace(/\n/g, ' | ').slice(0, 500))); return b; };
// The strongest wide water within a few minutes' walk.
const river = () => page.evaluate(() => { const g = game, w = g.world, z0 = g.p.z; let best = null, most = 0; for (let z = z0 - 100; z < z0 + 100; z += 3) for (const k of [-1, 0, 1]) { const x = w.riverCentre(k, z), q = F.crossing(g, x, z); if (!q) continue; const r = F.reading(g, q); if (r.risk + r.wet * 0.05 > most) { most = r.risk + r.wet * 0.05; best = [x, z]; } } return best; });
if (set === 'river') {
  const at = await page.evaluate(() => { Object.defineProperty(game.season, 'high', { get: () => 1.2, set() {}, enumerable: true }); }) || await river(); await page.evaluate(([x, z]) => { const q = F.reading(game, F.crossing(game, x, z)); window.Q = F.crossing(game, x, z); console.log(F.fordWords(game, q)); stand(Q.from.x, Q.from.z); }, at); await page.waitForTimeout(900);
  const b = await menu(at, /Wade straight across/); await shot('menu'); if (b) await b.click();
  await page.evaluate(() => until(() => F.depthAt(game, game.p.x, game.p.z) > 0.4)); await shot('wading');
  ok(await page.evaluate(() => { until(() => !game.current); return F.depthAt(game, game.p.x, game.p.z) > 0.3; }), 'stops where it pulls hard'); await page.waitForTimeout(900); const on = await menu(at, /Keep going/); await shot('halfway'); if (on) await on.click();
  await page.evaluate(() => { const r = Math.random; Math.random = () => 0.0001; until(() => game.plight); Math.random = r; for (let i = 0; i < 12; i++) tick(0.05); }); ok(await page.evaluate(() => !!game.plight), 'swept off his feet'); await shot('swept');
  await page.evaluate(() => { until(() => !game.plight); }); await shot('out'); console.log(await page.evaluate(() => said()));
  ok(await page.evaluate(() => { const g = game, w = g.world; for (const o of w.near(Q.from.x, Q.from.z, 60)) { if (!/spruce|birch|aspen/.test(o.kind) || o.gone) continue; const a = F.fallAcross(g, o, 14); if (!a) continue; w.change(o, { gone: true }); return true; } return false; }), 'a tree that could bridge it');
  await page.evaluate(() => { const g = game; g.stop(true); g.queue.length = 0; const d = Math.atan2(Q.to.x - Q.from.x, Q.to.z - Q.from.z), t = g.addThing({ type: 'trunk', kind: 'spruce', x: Q.from.x - Math.sin(d) * 1.6, z: Q.from.z - Math.cos(d) * 1.6, rot: d, scale: 1.2, rounds: 14, limbs: 0 }); window.T = t; const e = F.logEntry(g, t); console.log(JSON.stringify([!!e, e && e.why, e && e.note])); stand(t.x, t.z); if (e && !e.why) { g.order(e); until(() => g.onLog && g.world.bank(g.p.x, g.p.z) < -0.7); } }); await shot('log');
}
if (set === 'ice') {
  const at = await river(); await page.evaluate(([x, z]) => { const g = game; for (const [k, v] of Object.entries({ snow: 0.18, leaves: 0, bloom: 0, berries: 0, ice: 0.1, frost: 0 })) Object.defineProperty(g.season, k, { get: () => v, set() {}, enumerable: true }); g.t += 72 * 1440; view.snowShown = undefined; view.year = null; g.updateEnv(0); window.Q = F.banks(g, x, z); stand(Q.from.x, Q.from.z); }, at); await page.waitForTimeout(1500);
  await menu(at, /Pound the ice|Try the ice/); await shot('menu'); await page.keyboard.press('Escape');
  await page.evaluate(([x, z]) => { for (let u = x - 6, m = 0; u < x + 6; u += 0.3) { const d = F.depthAt(game, u, z); if (d > m) { m = d; window.U = u; } } x = U; stand(x, z); Se.breakThrough(game, x, z, game.world.bank(x, z)); for (let i = 0; i < 20; i++) tick(0.05); }, at); await shot('hole'); await page.evaluate(() => { until(() => !game.plight || game.plight.kind !== 'hole'); for (let i = 0; i < 6; i++) tick(0.05); }); await shot('crawl'); console.log(await page.evaluate(() => said()));
}
if (set === 'slope') {
  await page.evaluate(() => { const g = game, w = g.world; let best = null; for (let r = 10; r < 700 && !best; r += 6) for (let a = 0; a < 6.3; a += 0.1) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r; if (w.bank(x, z) < 4) continue; const q = Sl.slideFrom(g, x, z); if (q.drop > 1.6 && q.pts.length > 5) { best = [x, z, q.drop, w.slope(x, z)]; break; } } console.log(JSON.stringify(best)); stand(best[0], best[1]); Sl.slip(g, best[0], best[1]); until(() => !game.plight || game.plight.pts.length < 4 , 200); }); await shot('slide'); await page.evaluate(() => { until(() => !game.plight); }); await shot('after'); console.log(await page.evaluate(() => said() + ' ' + JSON.stringify(game.body.hurts || game.hurts)));
}
if (set === 'fire' || set === 'cabin' || set === 'wigwam') {
  await page.evaluate(set => { const g = game, w = g.world; let at, most = 1e9; for (let r = 0; r < 150; r += 3) for (let a = 0; a < 6.3; a += 0.3) { const x = Math.round(g.p.x + Math.sin(a) * r), z = Math.round(g.p.z + Math.cos(a) * r); if (w.bank(x, z) < 8) continue; const n = [...w.near(x, z, 8)].filter(o => !o.gone).length + w.slope(x, z) * 60 + r * 0.02; if (n < most) { most = n; at = [x, z]; } } const [x, z] = at; for (const o of [...w.near(x, z, 7)]) w.change(o, { gone: true });
    if (set === 'cabin') { const b = Rm.layOut(g, { style: 'pole', x0: x - 2, z0: z - 2, w: 4, d: 3, side: 0 }), P = Rm.parts(g, b); for (const q of P.walls) { q.done = Rm.stepsOf(q).length; g.touch(q); } for (const q of P.roofs) { q.rafters = Rm.rafters(q); q.cover = Rm.covers(q); g.touch(q); } window.S = P.roofs[0]; }
    else if (set === 'wigwam') window.S = g.addThing({ type: 'lodge', kind: 'wigwam', x, z, rot: 0.6, done: 23, skin: Array(12).fill('bark') });
    else window.S = g.addThing({ type: 'hut', x, z, rot: 0.4, ribs: 16, debris: 5, debrisWet: 0, bed: 2, bedWet: 0 });
    const L = (cls, left) => ({ cls, wet: 0.1, left, lit: true, warm: 0 }); window.Fi = g.addThing({ type: 'fire', x: x + 1, z: z + 2.6, fire: { pieces: [L('twigs', 0.6), L('split', 0.7), L('split', 0.7), L('split', 0.7)], coals: 3, heat: 14, smoke: 1, wind: 0, ring: false, banked: false, stones: 0, stoneHeat: 0, everLit: true } }); stand(x + 2.6, z + 2.4, 3.6); view.zoom = view.zoomTo = 13; }, set);
  await page.evaluate(() => { const g = game; S.smolder = 0.05; S.from = Fi; until(() => S.told, 4000, 0.02); }); await shot('smolder');
  await page.evaluate(set => { stand(S.x + (set === 'cabin' ? S.w / 2 + 1.4 : 2.2), S.z + 2); }, set); await page.waitForTimeout(900); const c = await page.evaluate(() => [S.x, S.z + (S.d ? S.d / 2 : 0)]), b = await menu(c, /Beat it out/); await shot('menu'); await page.keyboard.press('Escape');
  await page.evaluate(() => { until(() => S.blaze && S.ate > 0.7, 9000, 0.05); for (let i = 0; i < 10; i++) tick(0.05); }); await page.waitForTimeout(6000); await shot('blaze'); await page.evaluate(() => { until(() => !game.things.includes(S), 20000, 0.1); }); await shot('ash'); console.log(await page.evaluate(() => said() + (game.over ? ' OVER' : '')));
}
console.log(bad ? bad + ' FAILED' : 'all good'); await done();
