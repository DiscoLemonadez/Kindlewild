// One rock, everything it can do. node tools/check-uses.mjs
import { Game } from '../src/game.js';
import { menuFor, itemMenu } from '../src/actions.js';
import { newFire, stepFire, fireWatts, draft } from '../src/fire.js';
import { quality } from '../src/shelter.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const g = new Game({ seed: 7, kit: ['axe', 'ferro', 'tarp'] }); for (const d of [0, 1]) g.weather.day(d).spells = [];
const idle = () => { let i = 0; while ((g.current || g.queue.length) && i++ < 40000 && !g.over) g.update(0.1); };
const f = g.addThing({ type: 'fire', x: g.p.x + 1.5, z: g.p.z, fire: newFire() });
const tarp = g.addThing({ type: 'tarp', x: g.p.x, z: g.p.z + 3, rot: 0, span: 3, side: 1, a: { id: 'a', x: g.p.x, z: g.p.z + 1.5 }, b: { id: 'b', x: g.p.x, z: g.p.z + 4.5 }, bed: 2, bedWet: 0 });
const load = n => { g.pack = g.pack.filter(s => s.id !== 'stone'); g.give('stone', n, 0); };
const uses = () => itemMenu(g, g.stack('stone')).entries.filter(e => e.in === 'Use it for');
const use = re => { const e = uses().find(e => re.test(e.label)); if (!e || e.why) return console.log('   ', re, e ? e.why : 'missing'); g.order(e); idle(); };
load(9); console.log('    a stone:', uses().map(e => e.label + (e.why ? ` (${e.why})` : '')).join(' | '));
use(/hearth/); ok(f.fire.ring === 1 && g.count('stone') === 4, 'ringed a hearth with five');
const w0 = quality(tarp).wind; use(/Weigh the tarp/); ok(tarp.weights === 4 && quality(tarp).wind > w0, 'weighed the tarp down, and it stops more wind');
load(4); use(/Set four stones/); ok(f.fire.stones === 4, 'set in the fire to heat');
load(3); use(/wall against/); ok(f.fire.wind === 1 && draft(f.fire) < 0.7, 'walled against the wind');
f.fire.stoneHeat = 1; { const e = menuFor(g, f, [], [f]).flatMap(m => m.entries).find(e => /into my bed/.test(e.label)); g.order(e); idle(); } ok(tarp.hot > 0.9, 'hot stones in the bed');
g.lieDown(tarp); g.updateEnv(0); const warm = g.env.cover; tarp.hot = 0; g.updateEnv(0); ok(warm > g.env.cover, 'and they warm the sleeper'); g.getUp();
const heat = ring => { const q = { ...newFire(), ring, heat: 8, pieces: [1, 2, 3].map(() => ({ cls: 'split', wet: 0.05, left: 1, lit: true, warm: 0 })) }; for (let i = 0; i < 270; i++) stepFire(q, 1, { rain: 0, wind: 0 }); return fireWatts(q, 1); };
ok(heat(1) > heat(0) + 5, `four and a half hours on, a hearth still gives ${heat(1).toFixed(0)} W and bare ground ${heat(0).toFixed(0)} W`);
load(5); { const at = { x: g.p.x - 3, z: g.p.z - 3 }, e = menuFor(g, at, [], [], true).flatMap(m => m.entries).find(e => e.key === 'cairn'); if (e.why) console.log(e.why); else { g.order(e); idle(); } } ok(g.things.some(t => t.type === 'cairn'), 'stacked a cairn');
for (const id of ['sticks', 'boughs', 'pole', 'cord', 'round']) { g.give(id, 1, 0.1); const s = g.stack(id); console.log('   ', id + ':', itemMenu(g, s).entries.filter(e => e.in).map(e => e.label).join(' | ')); }
// Every piece of starting gear has to be good for something, and its menu has to say so.
const THEIRS = new Set(['aid', 'slingshot', 'bow', 'mitts', 'poncho']);      // worn, or used by hunting and healing: the menu may have only these to show
{ const { ITEMS } = await import('../src/items.js'), gear = Object.keys(ITEMS).filter(id => ITEMS[id].gear); ok(gear.length === 28, `${gear.length} things to start with`);
  for (const id of gear) { const h = new Game({ seed: 7, kit: [...new Set([id, 'axe', 'ferro'])] }); h.give('fillet', 1); h.give('sticks', 2, 0.1); const at = { x: h.p.x + 2, z: h.p.z + 1 };
    h.addThing({ type: 'fire', ...at, fire: { ...newFire(), heat: 6, coals: 3, pieces: [{ cls: 'split', wet: 0.05, left: 1, lit: true, warm: 0 }] } }); h.addThing({ type: 'rack', x: h.p.x - 2, z: h.p.z, items: [] });
    const list = itemMenu(h, h.stack(id)).entries.filter(e => !/^(Inspect|Move it|Put |Pour)/.test(e.label)), can = list.filter(e => !e.why);
    if (!list.length && THEIRS.has(id)) { console.log('     (nothing listed yet)', id); continue; }
    ok(list.length > 0, `${ITEMS[id].name}: ${[...can, ...list.filter(e => e.why)].slice(0, 4).map(e => e.label + (e.why ? ` (${e.why})` : '')).join(' | ')}`); } }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
