// Cooking: every way to do it, and that no food is ever lost on the way. node tools/check-cooking.mjs
import { Game } from '../src/game.js'; import { ITEMS } from '../src/items.js'; import { menuFor, itemMenu } from '../src/actions.js'; import { newFire } from '../src/fire.js'; import { stepFood } from '../src/food.js';
import { BAKE } from '../src/cooking.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const idle = g => { let i = 0; while ((g.current || g.queue.length) && i++ < 60000) g.update(0.1); };
const wood = () => [1, 2, 3].map(() => ({ cls: 'split', wet: 0.05, left: 1, lit: true, warm: 0 }));
function camp(give = {}, kit = ['axe', 'knife', 'pot']) {
  const g = new Game({ seed: 7, kit }), sky = { temp: 55, rain: 0, coming: 0, cloud: 0.4, wind: 2, from: 0 }; g.weather.at = () => sky; g.updateEnv(0); g.said = []; g.on((t, d) => { if (t === 'say') g.said.push(d.text); if (t === 'haul' && d) g.said.push(d); });
  const f = g.addThing({ type: 'fire', x: g.p.x + 1.2, z: g.p.z, fire: { ...newFire(), heat: 6, coals: 4, pieces: wood() } });
  for (const k in give) g.give(k, give[k]); return { g, f, pot: g.stack('pot') };
}
const list = (g, t) => menuFor(g, t, [], [t], true)[0].entries, line = (g, t, re) => list(g, t).find(e => re.test(e.label));
const act = (g, t, re) => { if (t.fire) { t.fire.heat = 6; t.fire.coals = 4; t.fire.pieces = wood(); } const e = line(g, t, re); if (!e || e.why) { console.log('    ', String(re), e ? e.why : 'missing'); return false; } g.order(e); idle(g); return true; };
const all = (g, id) => g.count(id) + g.things.flatMap(t => t.items || []).filter(s => s.id === id && !g.atHand().includes(s)).reduce((n, s) => n + s.n, 0);
const down = (g, s) => { itemMenu(g, s).entries.find(e => e.label === 'Put it down').done(); return g.things.find(t => t.type === 'pile' && t.items.some(q => q.id === 'pot')); };

// The run that started this: a squirrel, and a pot that stands on the ground.
{ const { g, f, pot } = camp({ squirrel: 1 }); pot.water = 1.5; const pile = down(g, pot), v = pile.items.find(s => s.id === 'pot');
  g.order(itemMenu(g, g.stack('squirrel')).entries.find(e => e.label === 'Clean the kill')); idle(g); ok(g.count('meat') === 1, 'a squirrel cleaned');
  ok(/on the ground/.test(line(g, f, /^Make meat soup/).note), 'the menu says the pot is on the ground'); ok(act(g, f, /^Make meat soup/) && v.brew && !g.has('meat'), 'soup in it'); ok(g.said.some(s => /Meat soup, in the cooking pot on the ground/.test(s)), 'and he says where it went');
  ok(/meat soup/.test(line(g, pile, /^Pick up cooking pot/).label), 'the pot on the ground says what is in it'); ok(list(g, f)[0].label === 'Eat the meat soup', 'eating it is on top of the fire menu'); ok(!!line(g, pile, /^Eat the meat soup/), 'and in the menu of the pot');
  const e0 = g.body.eaten; act(g, pile, /^Eat the meat soup/); act(g, f, /^Eat the meat soup/); ok(Math.abs(g.body.eaten - e0 - 285) < 2 && !v.brew && v.water === 0, `two helpings, ${Math.round(g.body.eaten - e0)} kcal, and it is empty`); }

// Nothing washes it away.
{ const { g, f, pot } = camp({ meat: 2, barkpot: 1 }); pot.water = 1; act(g, f, /^Make meat soup in the cooking pot/); const b = g.stack('barkpot'), k = pot.brew.kcal; b.water = 0.5; b.clean = false;
  let w = null; for (let r = 2; r < 120 && !w; r += 2) for (let a = 0; a < 6.3; a += 0.2) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r; if (g.world.bank(x, z) < 0) { w = { x, z }; break; } }
  ok(/eaten first/.test(menuFor(g, w, [], []).flatMap(m => m.entries).find(e => /^Fill the cooking pot/.test(e.label)).why), 'it is not filled over at the stream');
  ok(/spoil/.test(itemMenu(g, b).entries.find(e => /^Pour it into the cooking/.test(e.label)).why) && /spoil/.test(itemMenu(g, pot).entries.find(e => /^Pour it into the bark/.test(e.label)).why), 'no raw water in it, either way');
  b.water = 0; itemMenu(g, pot).entries.find(e => /^Pour it into the bark/.test(e.label)).done(); ok(Math.abs((pot.brew ? pot.brew.kcal : 0) + b.brew.kcal - k) < 1 && b.clean, 'poured over, all of it is still there'); stepFood(g, 2); ok(!!b.brew, 'and stays'); }
// The pot is taken away while he walks over.
{ const { g, f, pot } = camp({ meat: 1 }); pot.water = 1; const pile = down(g, pot), e = line(g, f, /^Make meat soup/); g.removeThing(pile); g.order(e); idle(g); ok(g.count('meat') === 1, 'no pot, and the meat is still in hand'); e.done(); ok(g.count('meat') === 1, 'even at the last moment'); }

// Roast, grill, stone.
for (const raw of ['meat', 'fillet']) { const { g, f } = camp({ [raw]: 9, sticks: 4, slate: 1 }), out = ITEMS[raw].raw, name = ITEMS[raw].name.toLowerCase(), sum = () => all(g, raw) + all(g, out);
  const one = line(g, f, new RegExp(`^Roast the ${name}`)); one.done(); ok(g.count(out) === 1 && sum() === 9, `${raw}: one roasted`);
  ok(act(g, f, /^Lay a grill/) && f.fire.grill === 8 && !g.has('sticks'), 'a grill of four sticks'); const t0 = g.t; line(g, f, new RegExp(`^Grill the ${name}`)).done(); ok(g.count(out) === 5 && sum() === 9, 'four grilled at once');
  line(g, f, new RegExp(`^Fry the ${name}`)).done(); ok(g.count(out) === 8 && g.has('slate') && sum() === 9, 'three on the stone, and the stone is kept');
  f.fire.grill = 1; act(g, f, new RegExp(`^Grill the ${name}`)); ok(!f.fire.grill && sum() === 9 && g.count(out) === 9, 'the last use chars it through'); }
{ const { g, f } = camp({ meat: 7 }); act(g, f, /^Roast/); ok(g.count('cooked') === 7, 'roasting goes on until all of it is done'); }
// A bag with no room left: it lies on the ground, not nowhere.
{ const { g, f } = camp({ meat: 6, sticks: 4 }); act(g, f, /^Lay a grill/); g.who = { ...g.who, maxLb: 0 }; act(g, f, /^Grill/); act(g, f, /^Grill/); ok(all(g, 'cooked') + all(g, 'meat') === 6, 'with no room for it, it is on the ground'); }

// Clay in the coals.
{ const { g, f } = camp({ meat: 3, mud: 1 }); ok(act(g, f, /^Bake the raw meat in clay/) && !g.has('meat') && !g.has('mud') && f.fire.bake.items[0].n === 3, 'three pieces in clay');
  ok(/early \(3\)/.test(line(g, f, /out of the coals early/).label), 'the fire says what is in it'); const h = new Game({ save: g.serialize() }); ok(h.things.find(t => t.fire).fire.bake.items[0].n === 3, 'it is there after loading');
  f.fire.heat = f.fire.coals = 0; stepFood(g, 30); ok(!f.fire.bake.done || f.fire.bake.done < 15, 'dead coals cook nothing'); f.fire.coals = 4; for (let i = 0; i < BAKE; i++) stepFood(g, 1); ok(list(g, f)[0].label.startsWith('Break the clay open'), 'done, and first in the menu');
  act(g, f, /^Break the clay/); ok(g.count('cooked') === 3 && !f.fire.bake, 'three pieces out of it');
  g.give('meat', 2); g.give('mud', 1); act(g, f, /^Bake/); act(g, f, /early/); ok(g.count('meat') === 2, 'dug out early, it is still raw'); g.give('mud', 1); act(g, f, /^Bake/); g.removeThing(f); ok(all(g, 'meat') === 2, 'a fire cleared away leaves it on the ground'); }

// Soup grows into stew.
{ const { g, f, pot } = camp({ meat: 2, fillet: 1, tallow: 1, cranberries: 1, bone: 1, marrow: 1 }); pot.water = 2; act(g, f, /^Make meat soup/); act(g, f, /^Add raw meat/); ok(pot.brew.name === 'meat soup', 'two pieces'); act(g, f, /^Add raw fish/); ok(pot.brew.name === 'meat and fish stew', pot.brew.name);
  const k = pot.brew.kcal, l = pot.brew.lean; act(g, f, /^Add rendered fat/); ok(Math.abs(pot.brew.kcal - k - 860) < 1 && pot.brew.lean < l, 'fat makes it rich, and less of it lean'); act(g, f, /^Add lowbush/); act(g, f, /^Add marrow/); ok(/thick/.test(line(g, f, /^Add bone/).why), 'then the pot is full'); 
  g.t += 3 * 1440; stepFood(g, 2); ok(pot.brew.sour && /sour/.test(itemMenu(g, pot).entries.find(e => /^Eat the/.test(e.label)).note), 'three warm days, and it says that it is sour'); ok(!!line(g, f, /^Heat/).why, 'heating it won’t help'); }
{ const { g, f, pot } = camp({ meat: 1 }); pot.water = 1; act(g, f, /^Make meat soup/); g.t += 1440; act(g, f, /^Heat/); g.t += 1.5 * 1440; stepFood(g, 2); ok(!pot.brew.sour, 'boiled again each day, it keeps'); pot.brew = { kind: 'broth', name: 'meat broth', kcal: 285, made: g.t, hot: g.t, lean: 0.75 }; const h = new Game({ save: g.serialize() }); ok(!!line(h, h.things.find(t => t.fire), /^Eat|^Drink the meat broth/), 'broth from an old save can still be had'); }
{ const { g } = camp({ meat: 1 }); g.things = []; ok(/Needs a fire/.test(itemMenu(g, g.stack('meat')).entries.find(e => e.label === 'Cook it').why), 'with no fire, raw meat says what it needs'); }
console.log(bad ? `${bad} FAILED` : 'all well'); process.exit(bad ? 1 : 0);
