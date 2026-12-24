// The evening crafts, start to finish, through the menus only. node tools/check-evening.mjs
import { Game } from '../src/game.js';
import { menuFor, itemMenu, selfMenu, makeEntries } from '../src/actions.js';
import { newFire } from '../src/fire.js';
import { ITEMS } from '../src/items.js';
import { sizeOf } from '../src/carry.js';
import { RECIPES, WHERE, missing } from '../src/recipes.js';
import { fitsBasket } from '../src/evening.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const fresh = (kit = ['axe', 'ferro', 'tarp']) => { const g = new Game({ seed: 7, kit }); g.weather.at = (f => t => ({ ...f(t), rain: 0, snow: 0, temp: 60 }))(g.weather.at.bind(g.weather)); g.beasts.list.length = 0; return g; };
const well = g => Object.assign(g.body, { core: 37, quick: 1200, thirst: 0.1, tired: 20, mood: 40, numb: 0 });
const idle = (g, most = 40000) => { let i = 0; while ((g.current || g.queue.length) && i++ < most && !g.over) { well(g); g.update(0.1); } };
const lines = g => makeEntries(g), one = (g, re) => lines(g).find(e => re.test(e.label));
const make = (g, re, once) => { const e = one(g, re); if (!e) return `no line ${re}`; if (e.why) return e.why; if (once) delete e.again; g.order(e); idle(g); return null; };
const blaze = (g, d = 1.4) => g.addThing({ type: 'fire', x: g.p.x + d, z: g.p.z, fire: { ...newFire(), heat: 9, coals: 4, everLit: true, pieces: Array.from({ length: 3 }, () => ({ cls: 'round', wet: 0.05, left: 1, lit: true, warm: 0 })) } });

// Everything new has a size, a place in the lists and a recipe that starts.
for (const id of ['withes', 'weave', 'basket', 'gblank', 'gbody', 'gtop', 'gneck', 'gstrings', 'guitar', 'spoon', 'bowl', 'whistle', 'tally']) ok(ITEMS[id] && sizeOf(id), `${ITEMS[id].name} can be carried`);
{ const g = fresh(); for (const r of RECIPES) for (const id of Object.keys({ ...r.needs, ...r.later })) if (!ITEMS[id]) ok(false, `${r.name} needs an unknown ${id}`); for (const r of RECIPES.filter(r => r.group === 'Long evenings')) ok(typeof missing(g, r) === 'string', `${r.name}: ${missing(g, r)}`); }

// A basket, from the bush to berries.
{ const g = fresh(); let o; for (let r = 5; r < 300 && !o; r += 10) o = [...g.world.near(g.p.x, g.p.z, r)].find(o => o.kind === 'willow' && !o.gone);
  g.p.x = o.x; g.p.z = o.z + 1; const e = menuFor(g, o, [o], [])[0].entries.find(e => /shoots/.test(e.label)); g.order(e); idle(g); ok(g.count('withes') === 6, `one willow gives ${g.count('withes')} bundles`);
  g.give('withes', 6, 0.1); for (const s of g.pack) if (s.id === 'withes') s.wet = 0.1; ok(/dry/.test(one(g, /Start a basket/).why), 'dry shoots snap'); 
  g._cover.bank = 9; ok(/Needs the stream/.test(one(g, /Soak/).why), 'soaking needs water'); g.give('barkpot', 1); g.stack('barkpot').water = 1; ok(!make(g, /Soak/) && g.stack('withes').wet > 0.8, 'soaked');
  const t0 = g.t; for (const re of [/Start a basket/, /Weave/]) { const no = make(g, re); if (no) ok(false, no); } ok(g.stack('weave')?.work === 3, 'sides woven in one go'); ok(/roots or willow/.test(one(g, /rim/).why), 'the rim needs root'); g.give('roots', 1); make(g, /rim/); ok(g.has('basket') && !g.has('weave'), `a basket after ${((g.t - t0) / 60).toFixed(1)} hours`); ok(g.count('withes') === 4, 'eight bundles used');
  const lb = g.load(); g.give('berries', 5); const b = g.stack('basket'); ok(!g.has('berries') && b.stuff[0].n === 5, 'berries go straight in'); ok(Math.abs(g.load() - lb - 5 * ITEMS.berries.lb) < 0.01, 'and still weigh something');
  g.order(itemMenu(g, b).entries.find(e => /Eat from it/.test(e.label))); idle(g); ok(b.stuff[0].n === 4, 'ate one from it');
  g.order(itemMenu(g, b).entries.find(e => /Set it down/.test(e.label))); idle(g); const t = g.things.find(t => t.type === 'wicker'); ok(t && t.items[0].n === 4 && !g.has('basket'), 'set down with its berries');
  g.give('bark', 3); const m = () => menuFor(g, t, [], [t])[0].entries; g.order(m().find(e => e.in === 'Put in it' && /bark/i.test(e.label))); idle(g); ok(t.items.some(s => s.id === 'bark' && s.n === 3), 'put bark in it');
  const h = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }), q = h.things.find(t => t.type === 'wicker'); ok(q.items.length === 2, 'saved and loaded'); h.p.x = q.x; h.p.z = q.z + 0.5; h.order(menuFor(h, q, [], [q])[0].entries.find(e => /Take out the blueb/.test(e.label))); idle(h); ok(h.count('berries') === 4, 'took the berries out'); h.order(menuFor(h, q, [], [q])[0].entries.find(e => /Pick up/.test(e.label))); idle(h); ok(h.stack('basket')?.stuff.length === 1 && !h.things.some(t => t.type === 'wicker'), 'picked it up again');
  ok(!fitsBasket('round') && !fitsBasket('basket') && fitsBasket('cord'), 'only small things fit'); }

// A guitar.
{ const g = fresh(['knife', 'ferro', 'tarp']); g.give('round', 1, 0.2); g.give('split', 2, 0.1); g.give('guts', 2); g.give('cord', 1); const t0 = g.t;
  ok(!make(g, /Rough out a guitar/), 'roughed out'); ok(/fire/.test(one(g, /hollow/).why), 'hollowing needs a fire'); const f = blaze(g); make(g, /hollow/); ok(g.has('gbody') && !g.has('gblank'), 'hollowed in three rounds');
  for (const re of [/thin top/, /neck and pegs/, /Twist guitar strings/]) ok(!make(g, re), String(re)); ok(/dry first/.test(one(g, /Put the guitar/).why), 'strings must dry'); g.removeThing(f);
  let h = 0; blaze(g, 2); while (g.stack('gstrings').wet > 0.25 && h++ < 200) for (let i = 0; i < 60; i++) { well(g); g.simulate(1, 1.2); } console.log(`     strings dry in ${h} hours by a fire`); ok(h > 3 && h < 40, 'they dry in a night or so');
  ok(!make(g, /Put the guitar/), 'put together'); const G = g.stack('guitar'); ok(G && !['gbody', 'gtop', 'gneck', 'gstrings', 'cord'].some(id => g.has(id)), `a guitar, ${((g.t - t0) / 60).toFixed(0)} hours on, sound ${G.q.toFixed(2)}`);
  const n0 = g.stats.played || 0, play = one(g, /Play the guitar/); g.order(play); for (let i = 0; i < 1200 && g.current; i++) { well(g); g.update(0.1); } ok(g.stats.played > n0 + 2 || G.broke, `goes on playing: ${g.stats.played} rounds`); g.stop(true); G.broke = false; if (g.body.skills.music < 0.7) g.gain('music', 0.2); ok(g.body.skills.music > 0.6, `music ${g.body.skills.music.toFixed(2)}`);
  G.broke = false; const tune = G.tune; G.wet = 0.6; g.simulate(1, 1); g.simulate(1, 1); ok(G.tune < tune - 0.3, 'damp puts it out of tune'); G.wet = 0.1; g.simulate(1, 1); g.simulate(1, 1); make(g, /Tune the guitar/); ok(G.tune > 0.75, 'tuned again'); G.broke = true; ok(/string/.test(one(g, /Play/).why), 'no playing with a string gone'); g.give('sinew', 1); make(g, /new string/); ok(!G.broke, 'new string');
  // The same music lifts less each time, and nobody is lifted past the top.
  const m = fresh(); m.give('guitar', 1, 0.05, { q: 0.6, tune: 1, was: 0.05 }); m.body.mood = 40; const lift = []; for (let k = 0; k < 4; k++) { const e = one(m, /Play the guitar/); delete e.again; const a = m.body.mood; m.order(e); while (m.current) { Object.assign(m.body, { core: 37, quick: 1200, thirst: 0.1, tired: 20 }); m.update(0.1); } if (m.stack('guitar').broke) m.stack('guitar').broke = false; lift.push(m.body.mood - a); } console.log('     each round lifts', lift.map(v => v.toFixed(1)).join(', ')); ok(lift[0] > lift[3], 'less each time'); }

// Strings out of sinew, from cleaned kills.
{ const g = fresh(); let n = 0; while (g.count('sinew') < 4 && n++ < 6) { g.give('hare', 1); const e = itemMenu(g, g.stack('hare')).entries.find(e => /Clean the kill/.test(e.label)); g.order(e); idle(g); g.take('guts', g.count('guts')); g.things.filter(t => t.type === 'pile').forEach(t => g.removeThing(t)); }
  const had = g.count('sinew'); ok(had >= 4, `sinew from ${n} hares`); ok(!make(g, /Twist guitar strings/) && g.has('gstrings') && g.count('sinew') === had - 4, 'strings twisted from sinew'); }

// A big carving.
{ const g = fresh(); g.give('round', 2, 0.7); const at = { x: g.p.x + 1.5, z: g.p.z + 1 }, up = () => menuFor(g, at, [], [], true).at(-1).entries.find(e => e.key === 'carving'); g.order(up()); idle(g); const t = g.things.find(t => t.type === 'carving'); ok(!!t, 'log stood up');
  const m = () => menuFor(g, t, [], [t])[0].entries, go = re => { const e = m().find(e => re.test(e.label)); if (!e || e.why) return e ? e.why : `no line ${re}`; g.order(e); idle(g); return null; };
  for (const k in g.said) if (/^saw /.test(k)) delete g.said[k]; g.stats.firsts = {}; if (g.beasts.moose) g.beasts.moose.seen = 0;      // whatever wandered by while he dug
  ok(/really seen/.test(go(/Decide/)), 'nothing seen, nothing to carve'); g.said = { ...g.said, 'saw hare': g.t }; ok(!go(/A hare/) && t.subj === 'hare', 'decided on a hare');
  const e = m().find(e => /Rough out/.test(e.label)); g.order(e); for (let i = 0; i < 40; i++) g.update(0.1); g.stop(true); const part = t.part && Object.values(t.part)[0]; ok(part > 0, `stopped at ${(part * 100).toFixed(0)}%`); go(/Rough out/); ok(t.work === 1, 'and finished later');
  go(/Carve the shape/); go(/detail/); ok(t.work === 3, 'shaped and detailed'); ok(/fat/.test(go(/Smooth/)), 'needs fat'); g.give('fat', 1); ok(!go(/Smooth/) && t.work === 4 && !g.has('fat'), 'finished');
  const near = d => { const h = fresh(), t = h.addThing({ type: 'carving', x: h.p.x + 2, z: h.p.z, subj: 'fox', work: 2, wet: 0.7, check: 0 }); h.addThing({ type: 'fire', x: t.x + d, z: t.z, fire: { ...newFire(), heat: 9 } }); const f = h.things.at(-1); let hrs = 0; while (!t.split && hrs++ < 60) for (let i = 0; i < 60; i++) { well(h); f.fire.heat = 9; f.fire.coals = 4; f.fire.pieces = [{ cls: 'round', wet: 0.05, left: 1, lit: true, warm: 0 }]; h.simulate(1, 1.2); } return t.split ? hrs : 0; }; const a = near(1.2), b = near(3.6); console.log(`     wet wood cracks after ${a} hours a step from a fire, ${b || 'never'} at a few steps`); ok(a > 2 && a < 30 && !b, 'cracks only close to a fire');
  g.body.mood = 40; g.body.cheers = {}; const calm = with_ => { const h = fresh(); if (with_) h.addThing({ type: 'carving', x: h.p.x + 2, z: h.p.z, subj: 'fox', work: 4, wet: 0.2, check: 0 }); h.body.mood = 40; h.sitting = true; h.t += 9 * 60; for (let i = 0; i < 120; i++) { Object.assign(h.body, { core: 37, quick: 1200, thirst: 0.1, tired: 20 }); h.simulate(1, 1.2); } return h.body.mood; }; const y = calm(true), n = calm(false); ok(y > n + 1, `two hours beside it: ${y.toFixed(1)}, without: ${n.toFixed(1)}`); }

// The small things, with stone tools only.
{ const g = fresh(['ferro', 'tarp', 'pot']); g.give('flake', 6); g.give('split', 3, 0.1); g.give('sticks', 2, 0.1); g.give('withes', 1, 0.6); g.give('cord', 1); blaze(g); for (const re of [/^Wooden spoon/, /^Wooden bowl/, /^Willow whistle/, /^Day stick/]) ok(!make(g, re), String(re)); ok(!g.has('cord'), 'whistle bound with cord in August'); ok(!one(g, /Notch/), 'no notch twice in a day'); g.t += 3 * 1440; ok(!make(g, /Notch/) && g.stack('tally').marks === g.day, 'days caught up'); ok(!make(g, /Blow/), 'blown'); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
