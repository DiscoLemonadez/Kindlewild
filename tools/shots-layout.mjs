// Pictures and a hands-on check of the building grid. node tools/shots-layout.mjs <folder> [day|night|snow]
const out = process.argv[2] || '/tmp', mode = process.argv[3] || 'day'; const { page, done, start } = await import('./ui.mjs');
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
await start('7'); await page.evaluate(() => { view.quality = 0.12; view.size(); }); await page.setViewportSize({ width: 1280, height: 720 });
const [x, z] = await page.evaluate(async mode => {
  const g = game, w = g.world, real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: 0.1, rain: 0, snow: 0, coming: 0, wind: 2 }); const { KINDS } = await import('./src/world.js');
  let at; for (let r = 0; r < 200 && !at; r += 2) for (let a = 0; a < 6.3 && !at; a += 0.2) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r; if (w.bank(x, z) > 6 && w.slope(x, z) < 0.2 && ![...w.near(x, z, 4.5)].some(o => KINDS[o.kind].solid)) at = [Math.round(x), Math.round(z)]; }
  const [x, z] = at, L = (cls, left) => ({ cls, wet: 0.1, left, lit: true, warm: 0 }); g.p.x = x; g.p.z = z; g._cover = null;
  g.addThing({ type: 'fire', x: x + 2, z: z - 1, fire: { pieces: [L('twigs', 0.6), L('sticks', 0.7), L('split', 0.7), L('split', 0.7)], coals: 3, heat: 11, smoke: 1, wind: 2, banked: false, stones: 0, stoneHeat: 0, everLit: true } });
  g.addThing({ type: 'pile', stack: true, x: x + 0.25, z: z - 2.75, rot: 0, items: [{ id: 'round', n: 8, wet: 0.1 }, { id: 'split', n: 12, wet: 0.1 }] }); g.addThing({ type: 'pile', stack: true, x: x + 1.75, z: z - 2.75, rot: 0, items: [{ id: 'split', n: 26, wet: 0.1 }, { id: 'sticks', n: 3, wet: 0.1 }] });
  g.addThing({ type: 'pile', stack: true, x: x - 1.25, z: z - 2.75, rot: 0, items: [] });
  g.addThing({ type: 'pile', x: x - 2.75, z: z + 0.75, items: [{ id: 'sticks', n: 3, wet: 0.1 }] }); g.addThing({ type: 'pile', x: x - 3.25, z: z - 1.25, items: [{ id: 'round', n: 4, wet: 0.1 }] });
  g.addThing({ type: 'bed', x: x - 1, z: z - 0.5, rot: Math.PI / 2, bed: 3, bedWet: 0 });
  for (const [id, n] of [['round', 4], ['sticks', 3], ['pole', 2], ['boughs', 4], ['stone', 6]]) g.pack.push({ id, n, wet: 0.1, in: 'arms' });
  g.t = (mode === 'night' ? 22.6 : mode === 'snow' ? 14 + 75 * 24 : 13) * 60; g.updateEnv(0); if (mode === 'snow') { const white = () => Object.assign(g.season, { snow: 0.38, leaves: 0, bloom: 0, berries: 0, ice: 0.2 }), real = g.updateEnv.bind(g); white(); g.updateEnv = (...a) => { const r = real(...a); white(); return r; }; }
  g.p.dir = 0.9; view.zoom = view.zoomTo = 13; view.focus.y = -99; view.snowShown = undefined; view.year = null; view.sunAim = null; return at;
}, mode);
await page.waitForTimeout(4000);
const S = (dx, dz) => page.evaluate(([x, z]) => { const s = view.toScreen(x, game.world.height(x, z), z); return [s.x, s.y]; }, [x + dx, z + dz]);
const { line } = await import('./ui.mjs');
const shot = async name => {
  await page.evaluate(async () => { const v = view; v.quality = 1; v.size(); v.lastFill = null; v.scene.traverse(o => { if (o.isDirectionalLight && o.shadow && !v.big) { v.big = 1; o.shadow.mapSize.set(2048, 2048); if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } } }); await frames(3); v.R = v.r.render; v.C = v.r.clear; v.r.render = v.r.clear = () => {}; });
  await page.screenshot({ path: `${out}/layout-${mode}-${name}.png`, timeout: 60000 }); await page.evaluate(() => { const v = view; v.r.render = v.R; v.r.clear = v.C; v.quality = 0.12; v.size(); });
};
const begin = async (label, dx, dz) => { const s = await S(dx, dz); await page.mouse.move(...s); await page.mouse.click(...s, { button: 'right' }); const b = await line(label); if (!b) return ok(false, 'no line ' + label); await b.click(); await page.waitForTimeout(300); ok(await page.locator('#tie').isVisible(), 'pointing out: ' + (await page.locator('#tie').innerText()).replace(/\n/g, ' | ')); };
const move = async (dx, dz) => { await page.mouse.move(...await S(dx, dz)); await page.waitForTimeout(700); };
await begin(/Lay a bough bed/, 1, 1.6); await move(1.5, 1.6); await shot('bed');
await page.keyboard.press('r'); await move(1.5, 1.7); await shot('turned');
await move(1.75, -1); ok(await page.locator('#tie.bad').count(), 'blocked over the fire: ' + (await page.locator('#tie').innerText()).split('\n')[0]); await shot('blocked');
await move(1.5, 1.8); await page.keyboard.down('Alt'); await page.keyboard.press('r'); await page.waitForTimeout(600); await shot('free'); await page.keyboard.up('Alt'); await page.waitForTimeout(200);
await page.mouse.click(...await S(1.5, 1.8)); await page.evaluate(() => idle()); const bed = await page.evaluate(() => { const t = game.things.filter(t => t.type === 'bed').at(-1); return [t.x, t.z, t.rot]; }); ok(bed.slice(0, 2).every(v => Number.isInteger(v * 4)), 'the bed is on the grid ' + bed);
await page.waitForTimeout(900); ok(await page.locator('#tie').isHidden(), 'the line has gone');
await begin(/ridgepole/, -3, 1.5); await move(-2.6, 2); await shot('hut'); await page.keyboard.press('Escape'); await page.waitForTimeout(600); ok(await page.evaluate(() => !view.scene.children.some(o => o.material && o.material.uniforms && o.material.uniforms.uBox)), 'Esc takes it all away');
await begin(/Start a wood pile/, -1, 2); await shot('stack'); await page.keyboard.press('Escape'); await page.waitForTimeout(700); await shot('camp');
console.log(bad ? bad + ' FAILED' : 'all good'); await done();
