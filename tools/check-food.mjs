// Food: spoiling, drying, storing, fishing and berries, at the game's real frame steps where it matters. node tools/check-food.mjs [days]
// With days, also plays a decent fisherman through that many days and prints what he ate.
import { Game } from '../src/game.js'; import { ITEMS, aging } from '../src/items.js'; import { menuFor, itemMenu, makeEntries } from '../src/actions.js';
import { stepFood, foodSafe, berriesOn } from '../src/food.js'; import { water, stock, stepTraps, TRAPS } from '../src/traps.js'; import { depthAt, bankBy } from '../src/ford.js'; import { newFire } from '../src/fire.js'; import { stepSeason } from '../src/season.js'; import { FISH, landFish, fishRun, cranberries, roseHips } from '../src/forage.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const sky = (g, o = {}) => { const s = { temp: 55, rain: 0, coming: 0, cloud: 0.4, wind: 4, from: 0, ...o }; g.weather.at = () => s; g.updateEnv(0); return s; };
const pass = (g, hours, step = 0.5) => { for (let m = 0; m < hours * 60; m += step) { g.t += step; g.updateEnv(0); stepFood(g, step); stepTraps(g, step); } };
const idle = g => { let i = 0; while ((g.current || g.queue.length) && i++ < 60000 && !g.over) g.update(0.1); };
const lines = (g, at, o = [], t = []) => menuFor(g, at, o, t, true).flatMap(m => m.entries), find = (g, re, at, o, t) => lines(g, at, o, t).find(e => re.test(e.label));
const doIt = (g, re, at, o, t) => { const e = find(g, re, at, o, t); if (!e || e.why || !e.done) return console.log('    ', String(re), e ? e.why : 'missing') || false; g.order(e); idle(g); return true; };
const spot = (g, best, r = 330) => { let b = null, m = -1e9; for (let z = g.p.z - r; z < g.p.z + r; z += 2) for (let x = g.p.x - 250; x < g.p.x + 250; x += 2) if (g.world.bank(x, z) < -0.5 && !g.world.still(x, z) && !g.world.isRiver(g.world.nearest(x, z), z)) { const q = water(g, x, z), v = best(q); if (v > m) { m = v; b = { x, z, q }; } } return b; };
const stand = (g, s) => { for (let a = 0; a < 6.3; a += 0.3) for (let d = 1; d < 7; d += 0.5) { const x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d, b = g.world.bank(x, z); if (b > 0.2 && b < 1.6) { g.p.x = x; g.p.z = z; g._cover = null; g.updateEnv(0); return; } } };

// ---- spoiling ----
const days = (id, T, o = {}) => { const g = new Game({ seed: 7, kit: ['axe'] }); sky(g, { temp: T }); const p = g.drop(id, 1, 0.05, { ...o }, g.p.x + 5, g.p.z); let h = 0; while (h < 24 * 60 && (p.items[0].age || 0) < 0.75) { pass(g, 2, 1); h += 2; } return h / 24; };
{ const warm = days('meat', 68), cool = days('meat', 48), fr = days('meat', 15), salt = days('meat', 55, { salt: 1 }), plain = days('meat', 55), dry = days('drymeat', 55);
  ok(warm > 0.5 && warm < 1.3, `raw meat turns in ${warm.toFixed(1)} days in warmth`); ok(cool > 1.8 && cool < 4, `${cool.toFixed(1)} days in cool weather`); ok(fr > 40, 'and hardly at all when frozen');
  ok(salt > plain * 2, `salted ${salt.toFixed(1)} days against ${plain.toFixed(1)}`); ok(dry >= 60, 'dried meat keeps for months'); }
{ const run = dt => { const g = new Game({ seed: 7, kit: ['axe'] }); sky(g, { temp: 60 }); g.give('meat', 1); for (let i = 0, n = Math.round(300 / dt); i < n; i++) { g.t += dt; stepFood(g, dt); } return g.stack('meat').age; }, a = run(0.0044), b = run(0.5); ok(a > 0.05 && Math.abs(a - b) < a * 0.02, `the smallest steps add up: ${a.toFixed(4)} and ${b.toFixed(4)}`); }
{ const g = new Game({ seed: 7, kit: ['axe'] }); g.give('meat', 2, 0, { age: 0.1 }); g.give('meat', 1, 0, { age: 0.25 }); ok(g.pack.filter(s => s.id === 'meat').length === 1 && Math.abs(g.stack('meat').age - 0.15) < 0.001, 'stacks of the same age share it out');
  g.give('meat', 1, 0, { age: 0.9 }); ok(g.pack.filter(s => s.id === 'meat').length === 2, 'fresh does not go in with rotten'); const n = g.count('meat'); g.setPackDown(g.p.x + 1, g.p.z); g.wearPack(); ok(g.count('meat') === n && g.pack.some(s => s.age > 0.8), 'and age survives a trip in the pack');
  const e = itemMenu(g, g.pack.find(s => s.age > 0.8)); let sick = 0; for (let i = 0; i < 20; i++) { g.body.bugs = []; g.body.gut = 0; g.give('cooked', 1, 0, { age: 1 }); const s = g.pack.find(q => q.id === 'cooked'); itemMenu(g, s).entries.find(q => q.label === 'Eat').done(); if (g.body.bugs.some(q => q.dose > 0.3)) sick++; } ok(sick > 10, `rotten food makes him sick, ${sick} times in 20`); ok(!/%|\d\.\d/.test(e.entries.map(q => q.label).join()), 'no numbers for it in the menu'); }

// ---- drying ----
const rack = (o, { fire, salt, cover, id = 'meat' } = {}, hours = 72) => { const g = new Game({ seed: 7, kit: ['axe'] }); sky(g, o); g.season.frost = 0; const t = g.addThing({ type: 'rack', x: g.p.x + 3, z: g.p.z, items: [{ id, n: 4, wet: 0.1, age: 0.05, salt: salt ? 1 : 0 }], cover }); t.open = 0.8; t.canopy = 0; t.still = 0.3;
  if (fire) g.addThing({ type: 'fire', x: g.p.x + 3, z: g.p.z + 1.8, fire: { ...newFire(), heat: fire, coals: 2, pieces: [{ cls: 'sticks', wet: 0.3, left: 1, lit: true, warm: 0 }] } });
  let h = 0; while (h < hours && t.items[0].id === id) { pass(g, 1, 1); h++; } return { h, s: t.items[0], g, t }; };
{ const air = rack({ cloud: 0.4 }), smoke = rack({ cloud: 0.4 }, { fire: 3 }), wet = rack({ rain: 0.5, cloud: 1 }), hot = rack({}, { fire: 10 }), salted = rack({}, { salt: true });
  ok(air.s.id === 'drymeat' && air.h > 20 && air.h < 72, `dry in ${air.h} h of fair weather`); ok(smoke.s.id === 'drymeat' && smoke.h > 7 && smoke.h < air.h * 0.55, `${smoke.h} h over a small fire`); ok(smoke.s.age < air.s.age, 'and fresher for it');
  ok(wet.s.id === 'meat' && !(wet.s.dry > 0), 'nothing dries in the rain'); ok(hot.s.id === 'cooked', 'a big fire cooks it instead'); ok(salted.h < air.h && salted.s.age < air.s.age, `salted: ${salted.h} h`);
  ok(foodSafe(air.g, { ...air.t, cover: 'netting' }) > foodSafe(air.g, air.t), 'netting keeps birds off'); }

// ---- the hoist, the cache, the stream ----
{ const g = new Game({ seed: 7, kit: ['axe', 'rope', 'netting', 'pot', 'salt', 'candle'] }); sky(g); g.give('meat', 5); g.give('fillet', 2); const tree = [...g.world.near(g.p.x, g.p.z, 40)].filter(o => o.kind === 'spruce').sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0];
  ok(doIt(g, /Hang food/, tree, [tree]), 'hung up with rope'); const t = g.things.find(t => t.kind === 'hoist'); ok(t && t.items.reduce((n, s) => n + s.n, 0) === 7 && !g.has('meat') && !g.has('rope'), 'all of it'); ok(foodSafe(g, t) > 0.9 && foodSafe(g, { type: 'pile', x: 0, z: 0 }) === 0, 'out of reach');
  const h = new Game({ save: g.serialize() }); ok(h.things.find(t => t.kind === 'hoist').items.length === 2, 'and still there after loading'); ok(doIt(g, /Lower it for the raw fish/, t, [], [t]) && g.count('fillet') === 2, 'lowered for the fish');
  g.untie(tree.id); ok(g.things.some(t => t.type === 'pile' && t.items.some(s => s.id === 'meat')) && !g.things.includes(t), 'the tree comes down and so does the food');
  const p = g.addThing({ type: 'pit', x: g.p.x + 2, z: g.p.z, depth: 2 }); g.drop('stone', 4, 0, undefined, p.x, p.z + 0.5); ok(doIt(g, /cold cache/, p, [], [p]), 'a cache under stones'); const c = g.things.find(t => t.kind === 'pit'); g.give('meat', 1); ok(doIt(g, /Put in all/, c, [], [c]) && c.items.some(s => s.id === 'meat'), 'filled');
  c.items.forEach(s => (s.age = 0)); g.drop('meat', 1, 0, undefined, c.x + 9, c.z); sky(g, { temp: 65 }); pass(g, 24, 1); const out = g.things.find(t => t.type === 'pile' && Math.hypot(t.x - c.x - 9, t.z - c.z) < 1).items[0]; ok(c.items[0].age < out.age * 0.45, `a warm day: ${c.items[0].age.toFixed(2)} in the ground, ${out.age.toFixed(2)} on top`);
  // in the pot
  const f = g.addThing({ type: 'fire', x: g.p.x + 1.2, z: g.p.z, fire: { ...newFire(), heat: 6, coals: 4, pieces: [1, 2, 3].map(() => ({ cls: 'split', wet: 0.05, left: 1, lit: true, warm: 0 })) } }), pot = g.stack('pot'); g.has('fillet') || g.give('fillet', 1); pot.water = 1.5; ok(doIt(g, /Make fish soup/, f, [], [f]) && pot.brew && pot.clean, 'fish soup'); const e0 = g.body.eaten; for (let i = 0; i < 3; i++) itemMenu(g, pot).entries.find(q => /^(Drink|Eat the)/.test(q.label)).done(); ok(g.body.eaten - e0 > 250, `three drinks of it: ${Math.round(g.body.eaten - e0)} kcal`);
  g.give('boughs', 1); pot.water = 1; pot.clean = false; pass(g, 0.1); f.fire.heat = 6; ok(!pot.brew && doIt(g, /spruce needles/, f, [], [f]) && pot.brew.kind === 'tea', 'spruce tea'); pot.water = 0; g.give('fat', 1); f.fire.heat = 6; ok(doIt(g, /Render the fat/, f, [], [f]) && g.has('tallow'), 'fat rendered'); }

// ---- the stream ----
for (const seed of [7, 42]) { const g = new Game({ seed, kit: ['axe', 'gillnet', 'hooks', 'netting'] }); sky(g); const pool = spot(g, q => q.pool * q.rich), run = spot(g, q => -q.pool); ok(pool.q.pool > 0.6 && run.q.pool < 0.15, `seed ${seed}: pools (${pool.q.pool.toFixed(2)}) and riffles (${run.q.pool.toFixed(2)})`);
  const catches = (s, kind, n, more = {}) => { let all = 0; for (let i = 0; i < 60; i++) { g.stats.spots = {}; const t = { type: 'trap', trap: kind, x: s.x, z: s.z, n: 0, sign: 1, work: 4, ...more }; g.things = [t]; for (let d = 0; d < n; d++) { pass(g, 24, 10); all += t.n; t.n = 0; if (kind === 'line') { t.bait = 'guts'; t.baited = g.t; t.broken = false; } } } return all / 60; };
  const net = catches(pool, 'gillnet', 1), riff = catches(run, 'gillnet', 1), ten = catches(pool, 'gillnet', 10), knot = catches(pool, 'net', 10), line = catches(pool, 'line', 10, { bait: 'guts', baited: g.t });
  console.log(`     fish from the best pool, never tended: net ${net.toFixed(2)} the first day, ${ten.toFixed(1)} in ten; knotted ${knot.toFixed(1)}; one line ${line.toFixed(1)}; net in a riffle ${riff.toFixed(2)} a day`);
  ok(net > riff * 3, 'pools beat riffles'); ok(ten < net * 7 && ten > 1.2 && ten < 13, 'the pool fishes out'); ok(knot < ten, 'the bought net is better');
  g.things = []; g.stats.spots = { [pool.q.key]: { left: 0.1, t: g.t } }; g.t += 28 * 1440; ok(stock(g, pool.q.key) > 0.85, 'and fills again in weeks'); g.t -= 28 * 1440; }
{ const g = new Game({ seed: 7, kit: ['axe', 'gillnet', 'hooks', 'wire', 'netting', 'sewing'] }); sky(g); const s = spot(g, q => q.pool * q.rich); stand(g, s); g.give('grubs', 6);
  ok(doIt(g, /^Set the gill net/, s), 'net set'); let t = g.things.find(t => t.trap === 'gillnet'); t.n = 2; t.caught = 'fish'; t.wear = 0.4; ok(doIt(g, /Take the net up/, t, [], [t]) && FISH.reduce((k, id) => k + g.count(id), 0) === 2 && g.has('gillnet'), 'taken up with two fish in it, and nothing lost'); ok(g.stack('gillnet').wear > 0.35, 'its wear goes with it'); { const e = itemMenu(g, g.stack('sewing')).entries.find(e => /Mend the gill/.test(e.label)); g.order(e); idle(g); } ok(g.stack('gillnet').wear < 0.1, 'mended with thread');
  ok(doIt(g, /baited line/, s), 'line set'); t = g.things.find(t => t.trap === 'line'); ok(t.bait === 'grubs' && Math.abs(g.stack('hooks').used - 0.125) < 0.01, 'one hook and one grub'); ok(doIt(g, /Take it apart/, t, [], [t]) && g.stack('hooks').used < 0.01, 'and the hook comes back'); ok(doIt(g, /hand line/, s), 'fished by hand');
  g.season.ice = 0.1; { const e = lines(g, s); ok(!e.some(q => /^Set the gill net/.test(q.label)) && e.some(q => /^Chop a hole/.test(q.label)), 'no nets through ice, only a hole to chop'); } g.season.ice = 0;
  const old = g.addThing({ type: 'trap', trap: 'net', x: s.x, z: s.z, rot: 0, sign: 1, caught: 'fish', n: 1 }); pass(g, 3, 1); g.lampOn = false; ok(doIt(g, /Check it/, old, [], [old]) && old.n === 0, 'a net from an old save still works'); }

// ---- from the bank ----
// Nets, fish traps and lines are set, looked after and taken up without wading, even in the deepest pools.
{ let deep = 0, wet = 0, jobs = 0, tied = 0, sets = 0; const why = [];
  for (const seed of [1, 7, 42, 99]) for (const how of [q => q.here, q => -Math.abs(q.here - 0.3)]) for (const [kind, set] of [['gillnet', /^Set the gill net/], ['basket', /^Weave and set/], ['net', /^Knot and set/], ['line', /^Set a baited line/]]) {
    const g = new Game({ seed, kit: ['axe', 'gillnet', 'hooks', 'sewing'] }); sky(g); const s = spot(g, how); stand(g, s); g.give('twigs', 3); g.give('cord', 5); g.give('stone', 2); g.give('grubs', 4); g.body.feet = 0;
    const go = (re, at, t) => { const e = find(g, re, at, [], t); if (!e || e.why) return why.push(`${seed} ${kind} ${re} ${e ? e.why : 'missing'}`); jobs++; g.order(e); let i = 0; while (g.current && i++ < 60000) { g.update(0.1); deep = Math.max(deep, depthAt(g, g.p.x, g.p.z)); if (g.current && g.current.phase === 'work') wet = Math.min(wet, g.world.bank(g.p.x, g.p.z)); } };
    go(set, s); const t = g.things.find(t => t.trap === kind); if (!t) { why.push(`${seed} ${kind} not set`); continue; } sets++; if (t.tie && g.world.bank(t.tie.x, t.tie.z) > -0.25) tied++;
    // From wherever he comes back, the far bank too.
    for (const a of [1, 4]) { g.p.x = t.x + Math.sin(a) * 9; g.p.z = t.z + Math.cos(a) * 9; if (g.world.bank(g.p.x, g.p.z) < 0.3) stand(g, s); t.weed = 0.6; t.wear = kind === 'line' ? 0 : 0.5; go(/^Check it/, t, [t]); if (TRAPS[kind].mesh) go(/^Pick the weed/, t, [t]); }
    go(/^Take/, t, [t]); }
  // Coming along the bank from up or down the stream, he stays on his own side of it.
  let over = 0, came = 0; for (const seed of [1, 7, 21, 42]) { const g = new Game({ seed, kit: ['axe'] }), w = g.world; sky(g); const s = spot(g, q => q.here), k = Math.round(s.x / 420), mid = z => { let b = k; for (const i of [k - 1, k + 1]) if (Math.abs(w.riverCentre(i, z) - s.x) < Math.abs(w.riverCentre(b, z) - s.x)) b = i; return w.riverCentre(b, z); };
    if (Math.abs(mid(s.z) - s.x) > 6) continue; for (const up of [-30, -15, 15, 30]) for (const way of [-1, 1]) { const z = s.z + up; let x = mid(z); while (w.bank(x, z) < 1) x += way * 0.3; g.p.x = x; g.p.z = z; const b = bankBy(g, s); came++; if (Math.sign(b.x - mid(b.z)) !== way) { over++; console.log('     crosses:', seed, up, way, w.bank(b.x, b.z).toFixed(2), w.riverWidth(k, s.z).toFixed(1)); } } }
  ok(came > 15 && over < 2, `coming along the stream he crosses it ${over} times in ${came}`);
  ok(!why.length && deep < 0.5 && wet > -0.3 && tied === sets, `${jobs} jobs on nets, traps and lines, all from the bank, never wading deeper than ${Math.round(deep * 100)} cm on the way, ${tied} of ${sets} tied to the bank ${why.slice(0, 4).join('; ')}`); }

// ---- berries ----
{ const eaten = []; for (const seed of [7, 1, 42]) { const g = new Game({ seed, kit: ['axe'] }); sky(g); const t0 = g.t, b0 = g.body.burned; let got = 0, none = 0, bushes = [...g.world.near(g.p.x, g.p.z, 90)].filter(o => o.kind === 'blueberry'); const all = bushes.length;
    while (g.t - t0 < 240 && bushes.length) { bushes.sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z)); const o = bushes.shift(), e = menuFor(g, o, [o], [])[0].entries.find(e => /Pick berries/.test(e.label)); if (!e || e.why) { none++; continue; } const n = g.count('berries'); g.order(e); idle(g); got += g.count('berries') - n; for (const s of g.pack) if (s.id === 'berries') s.n = 0; g.tidy(); g.things = []; }
    eaten.push(got * ITEMS.berries.kcal); console.log(`     seed ${seed}: ${got * ITEMS.berries.kcal} kcal of berries in four hours, ${Math.round(g.body.burned - b0)} burned, ${none} of ${all - bushes.length} bushes bare`); }
  ok(Math.max(...eaten) < 2200 && Math.min(...eaten) > 350, 'berries help, and are no living'); const g = new Game({ seed: 7, kit: ['axe'] }); g.season.berries = 0; ok([...g.world.near(g.p.x, g.p.z, 60)].filter(o => o.kind === 'blueberry').every(o => berriesOn(g, o) < 1), 'none once the season is over'); }
{ const g = new Game({ seed: 7, kit: ['axe'] }); g.stats.spots = {}; let n = 0; const N = 3000; sky(g); g.things = Array.from({ length: N }, () => ({ type: 'trap', trap: 'snare', x: g.p.x, z: g.p.z, sign: 2, n: 0 })); pass(g, 24, 5); n = g.things.filter(t => t.n || t.broken).length / N; ok(n > 0.04 && n < 0.12, `a snare on the best run: ${n.toFixed(2)} a day`); }

// ---- other wild food, lean meat, sizes of fish and the fall run ----
{ const g = new Game({ seed: 7, kit: ['axe', 'knife'] }), eat = id => { g.give(id, 1); g.body.gut = 0; const e = g.body.eaten; itemMenu(g, g.stack(id)).entries.find(q => q.label === 'Eat').done(); return g.body.eaten - e; };
  let lean = 0; for (let i = 0; i < 20; i++) lean += eat('cooked'); ok(lean > 1200 && lean < 1900, `twenty pieces of lean meat in one sitting count for ${Math.round(lean)} of 5000 kcal`); ok(eat('cookfish') === 245 && eat('fat') === 900, 'fish and fat still count in full');
  g.body.lean = 0; g.body.fruit = 0; ok(eat('cooked') === 250, 'and meat does again after a day or so');
  const n = {}; for (let i = 0; i < 400; i++) { landFish({ give: id => { n[id] = (n[id] || 0) + 1; } }, 1, 0); } ok(n.grayling > n.fish && n.fish > n.bigfish && n.bigfish > 10, `400 fish: ${JSON.stringify(n)}`); }
{ const on = [], red = [], hip = []; const g = new Game({ seed: 7, kit: ['axe'] }); for (let d = 1; d < 120; d++) { g.t = d * 1440 + 720; stepSeason(g, 0); if (fishRun(g) > 0.5) on.push(d); if (cranberries(g) > 0.5) red.push(d); if (roseHips(g) > 0.3) hip.push(d); }
  ok(on.length >= 7 && on.length <= 24, `the fall run: days ${on[0]} to ${on.at(-1)}`); ok(red[0] > 12 && red.at(-1) === 119 && hip.at(-1) === 119, `cranberries from day ${red[0]}, hips from day ${hip[0]}, both into winter`); }
{ const g = new Game({ seed: 7, kit: ['axe', 'knife'] }); g.t = 40 * 1440 + 720; g.updateEnv(0); stepSeason(g, 0); let got = 0, tried = 0; for (let i = 0; i < 40; i++) { const at = { x: g.p.x + (i % 8) * 8 - 28, z: g.p.z + Math.floor(i / 8) * 8 - 16 }, e = find(g, /Look for cranberries/, at); if (!e || e.why) continue; tried++; const b = g.count('cranberries'); e.done(); got += g.count('cranberries') - b; } ok(tried > 8 && got > 3, `${tried} patches searched in fall, ${got} handfuls of cranberries`);
  const o = [...g.world.near(g.p.x, g.p.z, 40)].find(o => o.kind === 'spruce'), e = find(g, /inner bark/, o, [o]); ok(e && !e.why, 'inner bark off a spruce'); e.done(); ok(g.count('innerbark') === 2, 'two pieces of it'); }

// ---- ten days, played ----
const DAYS = +process.argv[2] || 0;
if (DAYS) for (const seed of [7, 1, 42]) for (const [name, kit] of [['net left in one pool', ['axe', 'ferro', 'gillnet']], ['net moved every 3 days', ['axe', 'ferro', 'gillnet', 'moves']], ['hooks and line', ['axe', 'ferro', 'hooks']], ['only a woven trap', ['axe', 'ferro', 'tarp']]]) {
  const g = new Game({ seed, kit: kit.filter(k => ITEMS[k]) }), b = g.body, best = q => q.pool * q.rich * stock(g, q.key); let s = spot(g, best), moved = 1; let fish = 0; g.on((t, d) => {}); const kg0 = b.fatKg + b.leanKg;
  stand(g, s); g.give('cord', 4); g.give('twigs', 6); g.give('grubs', 6); const dt = 1 / 60;
  const work = () => { let i = 0; while ((g.current || g.queue.length) && i++ < 1e6 && !g.over) g.update(dt); };
  const go = (re, at, o, t) => { const e = find(g, re, at, o, t); if (!e || e.why || !e.done) return false; g.order(e); work(); return true; };
  if (kit.includes('gillnet')) go(/^Set the gill net/, s); else if (!kit.includes('hooks')) go(/fish trap/, s);
  let i = 0; while (g.day <= DAYS && !g.over) {
    Object.assign(b, { core: 37, thirst: 0.3, tired: 20, breath: 100, germs: 0, sick: 0 }); stand(g, s);      // his shelter, water and sleep are taken care of: only food is counted
    const h = g.hour; if (h < 6 || h > 21.5) { g.lying = true; for (let k = 0; k < 400; k++) g.update(0.05); g.lying = false; g.t += 30; pass(g, 0); continue; }
    if (kit.includes('moves') && g.day >= moved + 3) { moved = g.day; const t = g.things.find(t => t.trap === 'gillnet'); go(/Take the net up/, t, [], [t]); s = spot(g, best); stand(g, s); go(/^Set the gill net/, s); }
    i++; for (const t of g.things.filter(t => t.trap)) { if (i % 6 === 0) { go(/Check it/, t, [], [t]); go(/Pick the weed/, t, [], [t]); go(/Mend/, t, [], [t]); go(/^Bait it/, t, [], [t]); } }
    if (kit.includes('hooks')) { if (g.things.filter(t => t.trap === 'line').length < 3) go(/baited line/, { x: s.x, z: s.z + g.things.length * 2.2 }); if (h > 18 || h < 9) go(/hand line/, s); if (!g.has('guts') && !g.has('grubs') && i % 8 === 0) g.give('grubs', 3); }
    for (const id of [...FISH, 'fillet', 'cookfish', 'berries']) { const q = g.stack(id); if (!q) continue; if (FISH.includes(id)) { fish += g.count(id); while (g.has(id)) { const n = g.count(id); itemMenu(g, g.stack(id)).entries.find(e => e.label === 'Clean the kill').done(); if (g.count(id) === n) break; } } else if (id === 'fillet') { while (g.has('fillet')) { const x = g.take('fillet'); g.give('cookfish', 1, 0, aging(x)); } } else while (g.has(id) && b.gut < 900) { const e = itemMenu(g, g.stack(id)).entries.find(e => e.label === 'Eat'); if (e.why) break; e.done(); } }
    if (i % 3 === 0) { const o = [...g.world.near(g.p.x, g.p.z, 40)].filter(o => o.kind === 'blueberry' && !(o.left.berries >= berriesOn(g, o)))[0]; if (o) { go(/Pick berries/, o, [o]); } }
    g.order({ label: 'camp work', time: 30, met: 2.4, at: null, done() {} }); work();
  }
  console.log(`     seed ${seed}, ${name}: ${DAYS} days, ${fish} fish, ate ${Math.round(b.eaten / DAYS)} kcal a day, burned ${Math.round(b.burned / DAYS)}, lost ${((kg0 - b.fatKg - b.leanKg) * 2.2).toFixed(1)} lb${g.over ? ', died of ' + g.over.cause : ''}`);
  if (seed === 7) ok(b.eaten < b.burned, 'still a slow loss');
}
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
