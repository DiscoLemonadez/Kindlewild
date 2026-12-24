// The whole animal: fur, smoked hide, winter clothes, marrow, the stone lamp. Everything is done through the menus. node tools/check-whole.mjs
import { Game } from '../src/game.js'; import { menuFor, itemMenu, makeEntries, selfMenu } from '../src/actions.js'; import { newFire, isLit } from '../src/fire.js'; import { icon } from '../src/icons.js'; import { RECIPES, missing } from '../src/recipes.js'; import { foodWord } from '../src/items.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
let sky; const start = () => { const g = new Game({ seed: 7, kit: ['axe', 'knife', 'ferro', 'pot'] }), at = g.weather.at.bind(g.weather); sky = { temp: 50, wind: 2, rain: 0, snow: 0, cloud: 0.4 }; g.weather.at = t => ({ ...at(t), ...sky }); return g; };
const well = g => Object.assign(g.body, { core: 37, quick: 1400, gut: 200, thirst: 0.2, tired: 10, mood: 60, breath: 100 });
const run = (g, e) => { g.order(e); let i = 0; while ((g.current || g.queue.length) && i++ < 60000 && !g.over) { g.update(1 / 20); if (i % 200 === 0) well(g); } };
const tries = (g, list, re) => { const e = list.find(e => re.test(e.label)); if (!e) return 'missing'; if (e.why) return e.why; const a = { ...e, again: undefined, rep: undefined }; run(g, a); return 'done'; };
const make = (g, re) => tries(g, makeEntries(g), re), me = (g, re) => tries(g, selfMenu(g).entries, re);
const fireBy = g => g.addThing({ type: 'fire', x: g.p.x + 1.4, z: g.p.z, fire: { ...newFire(), heat: 4, coals: 4, everLit: true, pieces: [1, 2].map(() => ({ cls: 'round', wet: 0.05, left: 1, lit: true, warm: 0 })) } });
const at = (g, t, re) => tries(g, menuFor(g, t, [], [t]).flatMap(m => m.entries), re), hours = (g, h, met = 1.2) => { for (let i = 0; i < h * 60; i++) { if (i % 30 === 0) well(g); g.simulate(1, met); g.t += 1; } };

{ console.log('--- fur');
  const g = start(); g.give('hide', 2, 0.6); g.give('tallow', 1); g.give('fat', 1);
  ok(/dry first|scraped pelt/.test(make(g, /Work the pelt/)), 'no fur without scraping'); ok(make(g, /fur left on/) === 'done' && make(g, /fur left on/) === 'done' && g.count('pelt') === 2, 'two hides scraped, fur left on');
  ok(/dry first/.test(make(g, /Work the pelt/)), 'a wet pelt cannot be worked'); hours(g, 40); ok(make(g, /Work the pelt/) === 'done' && make(g, /Work the pelt/) === 'done' && g.count('fur') === 2, 'dry and greased, it comes out soft');
  ok(!g.has('fat') && !g.has('tallow'), 'each took a piece of fat'); ok(/needle/.test(make(g, /^Hide mittens/)), 'no needle, no mittens');
  g.give('bone', 1); g.give('sinew', 1); ok(make(g, /Bone awl/) === 'done' && make(g, /^Hide mittens/) === 'done' && g.has('furmitts') && !g.has('sinew'), 'an awl and sinew sew the mittens');
  const o = start(); sky.temp = 65; o.give('hide', 1, 0.6); hours(o, 24 * 6); ok(/slipping/.test(make(o, /fur left on/)) && make(o, /^Scrape the hide$/) === 'done', `left for six warm days the hair slips (${foodWord({ id: 'hide', age: 0.8 })}), and bare hide still works`); }

{ console.log('--- smoke and wet');
  const g = start(), f = fireBy(g); g.give('fur', 4); ok(at(g, f, /Smoke the soft fur/) === 'done', 'one fur smoked'); ok(/Too hot/.test(at(g, f, /Smoke the soft fur/)), 'a roaring fire is too hot for it'); for (let i = 0; i < 3; i++) { f.fire.heat = 4; at(g, f, /Smoke the soft fur/); } ok(g.goods().filter(s => s.id === 'fur').every(s => s.smoke > 0.5) && g.count('fur') === 4, 'all four smoked, none lost');
  g.give('sewing', 1); make(g, /^Fur hood/); const smoked = g.stack('hood'); g.give('fur', 2); for (const s of g.goods()) if (s.id === 'fur') delete s.smoke; make(g, /^Hide mittens/);
  ok(smoked && smoked.smoke, 'smoked fur makes a smoked hood'); g.removeThing(f); me(g, /Put on the fur hood/); me(g, /Put on the hide mittens/); ok(g.body.wear.hood && g.body.wear.furmitts && g.body.wear.hood.smoke, 'both on');
  sky.rain = 1.5; g._cover = null; g.p.x += 0; for (let i = 0; i < 60 * 30 && !(g.body.wear.furmitts.wet > 0.7); i++) { well(g); g.simulate(1, 1.2); g.env.rain = 1.5; }
  ok(g.body.wear.furmitts.stiff === 1 && !g.body.wear.hood.stiff, `soaked: the mittens stiffen, the smoked hood does not (${g.body.wear.furmitts.wet.toFixed(2)}, ${g.body.wear.hood.wet.toFixed(2)})`);
  sky.rain = 0; hours(g, 60); me(g, /Take off the hide mittens/); ok(g.stack('furmitts').stiff === 1, 'still stiff in the pack'); ok(make(g, /soft again/) === 'done' && !g.stack('furmitts').stiff, 'worked soft again'); }

{ console.log('--- what winter clothes are worth');
  // Two hours of standing about in the cold, and the time until fingers and toes are at risk.
  const cold = (wear, temp) => { const g = start(); sky.temp = temp; sky.wind = 4; g.body.wear = Object.fromEntries(wear.map(k => [k, { wet: 0 }])); g._cover = null; Object.assign(g.body, { quick: 1400 }); let lost = 0; for (let i = 0; i < 180; i++) { g.body.quick = 1400; g.body.tired = 10; g.simulate(1, 1.4); lost += g.body.shiver; } return { core: g.body.core, shiver: lost / 180, numb: g.body.numb, nip: (g.body.hurts || []).filter(q => q.kind === 'frost').map(q => q.part) }; };
  const all = ['furmitts', 'hood', 'vest', 'liners'], show = r => `core ${r.core.toFixed(1)}, shivering ${r.shiver.toFixed(0)} W, numb ${r.numb.toFixed(2)}, frostnip ${r.nip.join(' ') || 'none'}`;
  const a = cold([], 5), m = cold(['mitts'], 5), b = cold(all, 5), c = cold([], -20), d = cold(all, -20); console.log(`    at 5 F for three hours\n      nothing extra: ${show(a)}\n      wool hat and mitts: ${show(m)}\n      all the furs: ${show(b)}\n    at -20 F\n      nothing extra: ${show(c)}\n      all the furs: ${show(d)}`);
  ok(b.shiver < a.shiver * 0.75 && b.numb < a.numb, 'furs save a good part of the shivering'); ok(d.shiver > 15, 'and they are no magic: standing still at -20 F is still cold'); ok(d.nip.length < c.nip.length || (c.nip.length && !d.nip.length), 'toes and fingers last longer');
  const feet = k => { const g = start(); g.body.grease = k; g._cover = { ...g._cover, bank: 9 }; return import('../src/furs.js').then(m => m.bootLeak(g.body)); }; ok(await feet(1) < 0.5 && await feet(0) === 1, 'greased boots let in less than half the water'); }

{ console.log('--- marrow, cord, candles, boots');
  const g = start(); g.give('legbone', 1); g.give('stone', 1); ok(make(g, /leg bone/) === 'done' && g.count('marrow') === 1 && g.count('bone') === 2, 'marrow and two pieces of bone'); const was = g.body.eaten; run(g, itemMenu(g, g.stack('marrow')).entries.find(e => e.label === 'Eat')); ok(g.body.eaten - was === 250, '250 kcal of it');
  g.give('scraped', 1); ok(make(g, /Rawhide/) === 'done' && g.count('cord') === 3, 'three lengths of rawhide'); const f = fireBy(g); g.give('tallow', 4); ok(at(g, f, /candles/) === 'done' && g.count('candle') === 2 && g.count('tallow') === 1, 'two candles'); ok(make(g, /boots/) === 'done' && g.body.grease > 0.9 && !g.has('tallow'), 'boots greased'); hours(g, 24 * 7); ok(!g.body.grease, 'worn off after a week');
  const k = g.addThing({ type: 'carcass', kind: 'moose', x: g.p.x + 2, z: g.p.z, rot: 0, left: 8, meat: 60 }); let sac = 0; for (let i = 0; i < 12 && !k.gone; i++) { well(g); if (!sac && k.left <= 6) { sac = at(g, k, /bladder/) === 'done'; } const e = menuFor(g, k, [], [k])[0].entries.find(e => /Clean the kill/.test(e.label)); run(g, { ...e, again: undefined, rep: undefined }); }
  const n = id => g.things.filter(t => t.type === 'pile').reduce((s, t) => s + t.items.reduce((q, i) => q + (i.id === id ? i.n : 0), 0), 0) + g.pack.reduce((s, i) => s + (i.id === id ? i.n : 0), 0); ok(k.gone && n('legbone') === 4 && n('waterskin') === 1, `a moose: ${['hide', 'legbone', 'bone', 'sinew', 'fat', 'waterskin'].map(i => `${n(i)} ${i}`).join(', ')}`); }

{ console.log('--- the lamp');
  const g = start(); g.give('sandstone', 1); g.give('stone', 1); ok(make(g, /Stone lamp/) === 'done', 'pecked out'); run(g, itemMenu(g, g.stack('fatlamp')).entries.find(e => /Set it down/.test(e.label))); const t = g.things.find(t => t.type === 'fatlamp'); ok(t && !g.has('fatlamp'), 'set down');
  ok(/no fat/.test(at(g, t, /^Light the lamp/)), 'dry, it will not light'); g.give('tallow', 3); g.give('bark', 2, 0.05); at(g, t, /rendered fat/); g.t = Math.ceil(g.t / 1440) * 1440 + 60; ok(at(g, t, /^Light the lamp/) === 'done' && t.lit, 'fed and lit'); g.updateEnv(0); ok(g.env.dark && g.env.lit, 'and it lights the night'); hours(g, 6); ok(t.lit && t.fuel > 5 && t.fuel < 6.5, `half gone after six hours: ${t.fuel.toFixed(1)}`);
  const s = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }), q = s.things.find(t => t.type === 'fatlamp'); s.updateEnv(0); ok(q.lit && s.glow === q, 'saved and loaded, still burning'); hours(g, 7); ok(!t.lit, 'then it burns dry');
  g.p.x = t.x + 0.5; g.p.z = t.z; ok(me(g, /rendered fat/) === 'done', 'fed again without the pointer'); me(g, /^Light the lamp/); sky.wind = 45; t.still = 0; g.updateEnv(0); g.simulate(1, 1); ok(!t.lit, 'a gale puts it out');
  sky.wind = 2; const hut = g.addThing({ type: 'hut', x: t.x, z: t.z, rot: 0, ribs: 6, lattice: 4, debris: 8, debrisWet: 0, bed: 2, bedWet: 0, door: 1 }); g.lieDown(hut); g.updateEnv(0); const dull = g.env.temp; t.lit = true; t.fuel = 5; g.updateEnv(0); ok(g.env.temp > dull + 3, `in a hut it is ${(g.env.temp - dull).toFixed(0)} degrees warmer`); }

ok(RECIPES.filter(r => ['Winter clothes', 'Fat and bone'].includes(r.group)).every(r => { const g = start(); return missing(g, r) !== undefined && !/I have one/.test(missing(g, r) || ''); }), 'every new recipe says what it needs'); for (const id of ['pelt', 'fur', 'furmitts', 'hood', 'vest', 'liners', 'robe', 'awl', 'legbone', 'marrow', 'fatlamp', 'waterskin']) if (/7d7350/.test(icon(id))) ok(false, `${id} has no picture`);
{ const g = start(); g.give('fur', 8); g.give('sewing', 1); g.updateEnv(0); g.lying = true; ok(make(g, /^Fur robe/) === 'done', 'a robe from eight furs'); g.lying = true; g.updateEnv(0); ok(g.env.cover > 2, `it covers him as well as a good blanket and more: ${g.env.cover.toFixed(1)}`); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
