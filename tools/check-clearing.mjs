// Clearing ground for a camp, and stripping boughs: node tools/check-clearing.mjs
import { Game } from '../src/game.js'; import { menuFor } from '../src/actions.js'; import { isClear, pulledSpots } from '../src/clearing.js'; import { World } from '../src/world.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); }, S = 1 / 60;
const fine = g => { const at = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...at(t), rain: 0, snow: 0, wind: 3, temp: 55 }); g.t = 1440 + 9 * 60; g.updateEnv(0); };
const lines = (g, x, z, objs = []) => menuFor(g, { x, z }, objs, []).flatMap(m => m.entries), find = (g, x, z, re, o) => lines(g, x, z, o).find(e => re.test(e.label));
const go = (g, e) => { g.order(e); let i = 0; while ((g.current || g.queue.length) && i++ < 60000) g.update(S); return i; };
const brushy = g => { let best = null, most = 0; for (let r = 4; r < 70; r += 3) for (let a = 0; a < 6.2; a += 0.4) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r, l = [...g.world.near(x, z, 2.6)], n = l.filter(o => ['litter', 'stones', 'dwarf', 'willow'].includes(o.kind)).length + (l.some(o => o.kind === 'sapling') ? 1 : 0); if (g.world.bank(x, z) > 4 && g.world.slope(x, z) < 0.3 && n > most) { most = n; best = { x, z }; } } return best; };
for (const [seed, kit] of [[7, ['axe', 'ferro']], [3, ['ferro', 'tarp']], [42, ['knife']]]) {
  const g = new Game({ seed, kit }); fine(g); const c = brushy(g); g.p.x = c.x + 3.2; g.p.z = c.z; const said = []; g.on((t, d) => t === 'say' && said.push(d.text));
  const before = [...g.world.near(c.x, c.z, 2.6)].map(o => o.kind), e = find(g, c.x, c.z, /^Clear the ground/), t0 = g.t; ok(e && !e.why, `seed ${seed}, ${kit}: ${e && e.note}`);
  const steps = go(g, e), pile = g.things.filter(t => t.type === 'pile'), after = [...g.world.near(c.x, c.z, 2.6)].map(o => o.kind);
  ok(steps < 60000 && isClear(g, c.x, c.z), `done in ${Math.round(g.t - t0)} game minutes, ${Math.round(steps / 60)} real seconds. There: ${before} | left: ${after}`);
  ok(!after.some(k => ['litter', 'stones', 'dwarf', 'willow', 'blueberry'].includes(k)) && (g.edge() ? !after.includes('sapling') : true), 'nothing loose is left');
  ok(pile.length === 1 && Math.hypot(pile[0].x - c.x, pile[0].z - c.z) > 2.6, `one pile, at the edge: ${pile[0] && pile[0].items.map(s => s.n + ' ' + s.id)}`);
  ok(/clear already/.test(find(g, c.x, c.z, /clearing the ground|Clear the ground/).why), 'and it cannot be done twice'); console.log('    ', said.join(' / '));
  const s = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }); ok(isClear(s, c.x, c.z), 'still clear after saving'); for (let i = 0; i < 40; i++) s.dawn(); ok(s.marks.wear(c.x, c.z) > 0.2, `still bare after forty days: ${s.marks.wear(c.x, c.z).toFixed(2)}`);
}
{ // A pile where he wants it, and stopping halfway.
  const g = new Game({ seed: 7, kit: ['axe'] }); fine(g); const c = brushy(g), h = { x: c.x - 5, z: c.z + 1 }; g.p.x = c.x + 3; g.p.z = c.z; find(g, h.x, h.z, /^Pile what/).done();
  g.order(find(g, c.x, c.z, /^Clear the ground/)); for (let i = 0; i < 900; i++) g.update(S); g.stop(true); ok(!isClear(g, c.x, c.z) || g.clearings.length === 1, 'stopped partway');
  const e = find(g, c.x + 1, c.z, /^Go on clearing|^Clear the ground/); go(g, e); const p = g.things.filter(t => t.type === 'pile'); ok(p.length === 1 && Math.hypot(p[0].x - h.x, p[0].z - h.z) < 0.4, `${e.label}: all of it where he said`);
  const bed = find(g, c.x, c.z, /Clear a place for a fire/), away = find(g, c.x + 9, c.z + 9, /Clear a place for a fire/); ok(bed.time < away.time, `building goes quicker there: ${bed.time.toFixed(2)} and ${away.time.toFixed(2)}`);
}
{ // Boughs come off from the ground up.
  const g = new Game({ seed: 7, kit: ['axe'] }); fine(g); const o = [...g.world.near(g.p.x, g.p.z, 30)].find(q => q.kind === 'spruce'), wind = g.world.windShelter(o.x + 2, o.z), seen = []; g.on(t => t === 'stripped' && seen.push(World.stripped(o)));
  go(g, find(g, o.x + 1, o.z, /boughs/i, [o])); ok(seen.join() === '4,8,12,16', `rings of branches gone after each armful: ${seen}`); ok(g.world.windShelter(o.x + 2, o.z) < wind, 'a stripped tree lets more wind through');
  const s = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }); ok(World.stripped(s.world.find(o.id)) === 16, 'and it stays stripped after saving');
}
{ // Bushes, one at a time or all within reach.
  const g = new Game({ seed: 7, kit: ['axe'] }); fine(g); const near = k => [...g.world.near(g.p.x, g.p.z, 60)].filter(o => o.kind === k && !o.gone);
  for (const k of ['blueberry', 'dwarf', 'willow']) { const o = near(k)[0]; if (!o) { console.log('     no', k, 'near'); continue; } g.p.x = o.x + 1; g.p.z = o.z; g._cover = null; go(g, find(g, o.x, o.z, /^Pull it out/, [o])); ok(o.gone && !near(k).includes(o), `one ${k} pulled out`); }
  const o = near('dwarf')[0] || near('blueberry')[0]; g.p.x = o.x + 1; g.p.z = o.z; g._cover = null; go(g, find(g, o.x, o.z, /^Pull up the bushes here/)); ok(o.gone && pulledSpots(g).length === 1, 'all within reach at once'); ok(find(g, o.x, o.z, /^Pull up the bushes here/).why, 'and no bushes are left there');
  ok(pulledSpots(new Game({ save: JSON.parse(JSON.stringify(g.serialize())) })).length === 1, 'still gone after saving');
}
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
