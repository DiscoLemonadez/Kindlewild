// Nothing out here is endless: every tree, patch of ground and pile runs out, and nothing comes out of a job twice. node tools/check-counts.mjs
import { Game } from '../src/game.js';
import { menuFor, itemMenu } from '../src/actions.js';
import { World, KINDS } from '../src/world.js';
import { newFire, addFuel, stepFire } from '../src/fire.js';
import { ITEMS } from '../src/items.js';
import { barkOn, logsIn, thinIn, haul } from '../src/yields.js';
import { stoke } from '../src/sleep.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const start = (seed = 7, kit = ['axe', 'ferro', 'knife']) => { const g = new Game({ seed, kit }); for (const d of [0, 1, 2, 3, 4]) g.weather.day(d).spells = []; g.hauls = []; g.on((t, d) => { if (t === 'haul') g.hauls.push(d); }); return g; };
const idle = g => { let i = 0; while ((g.current || g.queue.length) && i++ < 90000 && !g.over) { g.body.breath = 100; g.body.tired = 10; g.body.thirst = 0; g.body.mood = 80; g.body.quick = 2000; g.update(0.2); } };
const lines = (g, at, o, t) => menuFor(g, at, o ? [o] : [], t ? [t] : []).flatMap(m => m.entries);
const all = (g, id) => [...g.pack, ...g.things.flatMap(t => t.items || [])].reduce((n, s) => n + (s.id === id ? s.n : 0), 0);
const go = (g, o) => { g.p.x = o.x + 0.8; g.p.z = o.z + 0.8; g._cover = null; };
// Does every job that matches, over and over, until none is left. Returns how many times it had to ask.
const strip = (g, re, o, t) => { let n = 0; for (; n < 60; n++) { const q = t || o; if (q.gone) break; go(g, q); const e = lines(g, q, o, t).find(e => re.test(e.label) && !e.why && !e.in); if (!e) break; g.order(e); idle(g); } return n; };
const WOODS = ['round', 'thinlog', 'split', 'sticks', 'twigs', 'boughs', 'pole', 'bark'], sum = g => Object.fromEntries(WOODS.map(id => [id, all(g, id)]).filter(q => q[1]));
const PICK = /^(Snap|Break off|Hack|Cut boughs|Peel|Work a long|Gather sticks)/, near = (g, k, f = () => true) => [...g.world.near(g.p.x, g.p.z, 150)].filter(o => o.kind === k && !o.gone && f(o));

for (const kind of ['spruce', 'birch', 'snag']) {
  const seen = new Set();
  for (let v = 0; v < 3; v++) {
    const got = [false, true].map(first => {
      const g = start(), o = near(g, kind, o => o.variant === v)[0], logs = logsIn(o); if (first) strip(g, PICK, o); const n = strip(g, /^Chop it down, steady/, o), t = g.things.find(t => t.type === 'trunk');
      strip(g, /^(Peel|Strip the|Hack|Trim)/, null, t); if (!t.gone) strip(g, /into lengths/, null, t); const s = sum(g); ok(n === 1 && s.round === logs && t.gone, `${kind} ${v}, ${first ? 'picked over first' : 'as it stood'}: ${haul(s)}`); return s;
    });
    seen.add(got[0].round); for (const id of ['boughs', 'bark', 'pole', 'round']) ok((got[0][id] || 0) === (got[1][id] || 0), `  the same ${id} either way: ${got[0][id] || 0}`);
  }
  ok(seen.size > 1, `a bigger ${kind} holds more logs: ${[...seen]}`);
}

{ // small trees
  const g = start(), o = near(g, 'sapling', o => thinIn(o) === 2)[0], big = near(g, 'spruce')[0]; go(g, o); const e = lines(g, o, o).find(e => /for thin logs/.test(e.label)), f = lines(g, big, big).find(e => /^Chop it down, steady/.test(e.label));
  ok(g.cost(e) < g.cost(f) / 3, `a young spruce takes ${g.cost(e).toFixed(1)} minutes and a big one ${g.cost(f).toFixed(1)}, before it is cut up`);
  strip(g, /^Hack/, o); g.order(lines(g, o, o).find(e => /for thin logs/.test(e.label))); idle(g); const s = sum(g); ok(s.thinlog === 2 && s.boughs === 1 && !s.pole && o.gone, `and gives ${haul(s).toLowerCase()}, and no pole`);
}

{ // bark: one job, told out loud, and burned one curl at a time
  const g = start(), o = near(g, 'birch')[0], n = barkOn(o); go(g, o); g.order(lines(g, o, o).find(e => /^Peel/.test(e.label))); let jobs = 0, was = null; for (let i = 0; i < 9000 && (g.current || g.queue.length); i++) { if (g.current !== was && g.current) jobs++; was = g.current; g.update(0.2); }
  ok(jobs === 1 && all(g, 'bark') === n && g.hauls.at(-1) === haul({ bark: n }), `peeled in ${jobs} go: "${g.hauls.at(-1)}"`); ok(lines(g, o, o).find(e => /^Peel/.test(e.label)).why, 'and then there is none left on the tree');
  const saved = JSON.parse(JSON.stringify(g.serialize())), h = new Game({ save: saved }); ok(barkOn(h.world.find(o.id)) === 0 && all(h, 'bark') === n, 'still none after saving and coming back');
  const f = g.addThing({ type: 'fire', x: g.p.x + 1, z: g.p.z, fire: { ...newFire(), coals: 3, heat: 6, everLit: true } }); addFuel(f.fire, 'split', 0.1); f.fire.pieces[0].lit = true;
  g.order(lines(g, f, null, f).find(e => /^Add birch bark/.test(e.label))); idle(g); ok(all(g, 'bark') === n - 1, `one order puts one curl on a burning fire: "${g.hauls.at(-1)}"`);
}

for (const night of [false, true]) { // a pile by the fire
  const g = start(), f = g.addThing({ type: 'fire', x: g.p.x + 1, z: g.p.z, fire: { ...newFire(), coals: 3, heat: 6, everLit: true } }), p = g.addThing({ type: 'pile', stack: true, x: f.x + 1.4, z: f.z, rot: 0, items: [{ id: 'round', n: 3, wet: 0.1 }] });
  g.order(lines(g, p, null, p).find(e => /^Split logs/.test(e.label))); idle(g); ok(all(g, 'split') === 12 && !all(g, 'round') && g.hauls.at(-1) === 'Twelve pieces of split wood', `three logs split: "${g.hauls.at(-1)}"`);
  let laid = 0, asked = 0; while (asked++ < 90) { const had = f.fire.pieces.length; if (night) { if (!stoke(g, f)) { if (!all(g, 'split')) break; } } else { const e = lines(g, f, null, f).find(e => /^(Add|Lay) split wood/.test(e.label) && !e.in); if (!e) break; g.order(e); let i = 0; while ((g.current || g.queue.length) && i++ < 9000) { const k = f.fire.pieces.length, q = new Set(f.fire.pieces); g.update(0.05); laid += f.fire.pieces.filter(p => !q.has(p)).length; } } if (night) laid += f.fire.pieces.length - had; f.fire.pieces = []; f.fire.coals = 3; f.fire.heat = 6; }
  ok(laid === 12 && !all(g, 'split') && !p.gone, `${night ? 'fed asleep' : 'laid by hand'}: twelve go on the fire and the pile is empty (${laid})`);
}

{ // stones and wood come back from a fire once
  const g = start(); g.pack = g.pack.filter(s => s.id === 'axe'); const f = g.addThing({ type: 'fire', x: g.p.x + 1, z: g.p.z, fire: { ...newFire(), ring: 1, wind: 2, stones: 4 } }); addFuel(f.fire, 'split', 0.1); g.order(lines(g, f, null, f).find(e => /^Scatter/.test(e.label))); idle(g);
  ok(all(g, 'stone') === 15 && all(g, 'split') === 1, `a scattered fire gives back its fifteen stones (${all(g, 'stone')})`);
}

{ // the ground
  const g = start(), at = { x: g.p.x, z: g.p.z }; let n = 0, moss = 0; for (; n < 60; n++) { const e = lines(g, at).find(e => /^Rake up moss/.test(e.label)); if (!e || e.why) break; g.order({ ...e, at }); idle(g); moss += all(g, 'debris'); for (const s of g.pack) if (s.id === 'debris') s.n = 0; g.tidy(); for (const t of g.things) if (t.type === 'pile') t.items = []; }
  ok(moss === 24, `moss on one patch is gone after ${moss} armfuls`); const next = lines(g, { x: at.x + 9, z: at.z }).find(e => /^Rake up moss/.test(e.label)); ok(!next.why, 'and there is more a few steps on');
  let stones = 0; for (let i = 0; i < 60; i++) { const e = lines(g, { x: at.x + 0.2, z: at.z }).find(e => /^Dig a hole/.test(e.label) && !e.why); if (!e) break; const was = all(g, 'stone'); g.order({ ...e, again: undefined }); idle(g); stones += all(g, 'stone') - was; const p = g.things.find(t => t.type === 'pit'); if (p) g.removeThing(p); }
  ok(stones <= 8, `digging the same patch sixty times gives ${stones} stones, and no more`);
}

{ // a run saved before any of this: a trunk with no size of its own, a birch half peeled
  const g = start(), o = near(g, 'birch')[0]; g.world.change(o, { left: { bark: 1 } }); g.addThing({ type: 'trunk', kind: 'spruce', x: g.p.x + 2, z: g.p.z, rot: 0, scale: 1, variant: 0, rounds: 3, limbs: 1, poles: 1, boughs: 2, wet: 0.7 });
  const h = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }); h.hauls = []; const t = h.things.find(t => t.type === 'trunk'); strip(h, /^(Strip the|Hack|Trim)/, null, t); strip(h, /into lengths/, null, t);
  ok(all(h, 'round') === 3 && t.gone && barkOn(h.world.find(o.id)) > 0, 'an older run goes on where it was');
}
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
