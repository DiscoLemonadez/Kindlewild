// Clothes hung up in camp. node tools/shots-drying.mjs [day|night|parts|rack|limb|tarp] [zoom]   SCALE=2 QUALITY=high for a picture to show.   Picture: /tmp/drying-<what>.jpg
import { page, done, snap, start } from './ui.mjs';
const what = process.argv[2] || 'day', zoom = +process.argv[3] || 9, quality = process.env.QUALITY || 'low';
if (quality !== 'low') await page.addInitScript(q => localStorage.setItem('boreal-prefs-v1', JSON.stringify({ sound: 0, quality: q })), quality);
await page.setViewportSize({ width: 1200, height: 750 }); await start('7');
const at = await page.evaluate(async ([what, zoom]) => {
  document.querySelectorAll('#hud,#tag,#says').forEach(e => e.style.visibility = 'hidden'); const D = await import('/src/drying.js'), F = await import('/src/fire.js'), g = game, p = g.p;
  const free = (X, Z, r) => ![...g.world.near(X, Z, r)].some(o => ['spruce', 'birch', 'snag', 'log', 'rock', 'boulder', 'sapling', 'alder', 'willow'].includes(o.kind));
  find: for (let r = 0; r < 90; r += 2) for (let a = 0; a < 6.3; a += 0.4) { const X = p.x + Math.sin(a) * r, Z = p.z + Math.cos(a) * r; if (free(X, Z, 4.2) && g.world.bank(X, Z) > 6) { p.x = X; p.z = Z; break find; } }
  g.t = Math.floor(g.t / 1440) * 1440 + (what === 'night' ? 23.5 : what === 'parts' ? 12.5 : 14) * 60; const x = p.x, z = p.z, post = (dx, dz) => g.addThing({ type: 'post', x: x + dx, z: z + dz, rot: 0 });
  const at = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...at(t), rain: 0, wind: 6, cloud: 0.2 }); const put = (t, ...ids) => { t.items = ids.map(([id, wet, cold]) => ({ id, n: 1, wet, ...(cold && { cold: 1 }) })); g.touch(t); };
  const line = (a, b, ...ids) => { const e = D.lineJob(g, a, b); g.give('cord', 2); e.done(); const t = g.things.filter(t => t.type === 'line').pop(); put(t, ...ids); return t; };
  if (what === 'parts') { const row = [[['jacket', 0], ['sweater', 0], ['shirt', 0], ['boots', 0]], [['jacket', 1], ['sweater', 1], ['shirt', 1], ['boots', 1]], [['poncho', 0], ['mitts', 0], ['furmitts', 0], ['hood', 0], ['vest', 0], ['liners', 0]]]; row.forEach((r, i) => { const k = (i - 1) * 1.15; line(post(-1.6 + k, 1.6 + k), post(1.6 + k, -1.6 + k), ...r); }); p.x += 0.4; p.z += 0.4; g.setPackDown(x + 9, z); }
  else {
    line(post(-2.3, 0.1), post(0.9, -2.5), ['jacket', 0.7], ['sweater', 0.5], ['shirt', 0.4]);
    const f = g.addThing({ type: 'fire', x: x + 0.9, z: z + 0.6, fire: { ...F.newFire(), heat: 6, coals: 5, everLit: true, pieces: [1, 2, 3].map(() => ({ cls: 'round', wet: 0.05, left: 1, lit: true, warm: 0 })) } });
    put(g.addThing({ type: 'boots', x: f.x + 0.2, z: f.z + 1.05, rot: 2.4, items: [] }), ['boots', 0.7]);
    if (what === 'tarp') { const S = await import('/src/shelter.js'), l = g.things.find(t => t.type === 'line'); g.addThing({ ...S.between('tarp', l.a, l.b), items: [] }); }
    if (what === 'rack') { put(g.addThing({ type: 'rack', x: x - 1.2, z: z + 1.8, rot: 0.8, items: [] }), ['sweater', 0.2], ['jacket', 0.9]); const o = near('spruce', o => o.scale > 0.8)[0]; }
    for (const k of ['jacket', 'sweater', 'shirt', 'boots']) { g.body.off[k] = true; (g.body.away ||= {})[k] = true; } p.x = x - 0.4; p.z = z + 1.6; p.dir = 1.6; g.setPackDown(x - 2, z + 1.5);
    if (what === 'limb') { const o = near('birch')[0] || near('spruce')[0]; p.x = o.x + 1.6; p.z = o.z + 0.8; const e = []; g.body.off = {}; g.body.away = {}; g.body.worn.jacket = 0.4; D.branchEntries(g, e, o); for (const q of e) if (/canvas jacket/.test(q.label)) q.done(); }
  }
  g.emit('pose'); view.zoomTo = view.zoom = zoom; g.updateEnv(0); return what === 'parts' ? [x, z] : [x - 0.6, z - 1.1];
}, [what, zoom]);
await page.evaluate(async ([x, z]) => { for (let i = 0; i < 14; i++) { view.focus.set(x, game.world.height(x, z) + 0.9, z); await frames(1); } }, what === 'limb' ? await page.evaluate(() => { const t = game.things.find(t => t.type === 'limb'); return t ? [t.x, t.z] : [game.p.x, game.p.z]; }) : at);
await snap('drying-' + what); await done();
