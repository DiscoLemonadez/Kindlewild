// Rules of the pack: old saves, room, weight, reach, rain and nothing ever lost.
import { Game } from '../src/game.js'; import { ITEMS } from '../src/items.js'; import { POCKETS, spanOf, sizeOf, allowed, lashed } from '../src/carry.js'; import { menuFor, itemMenu, emptyArms, packDown, price } from '../src/actions.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
// Berries and the like go into a basket if there is one, so what lies in baskets counts too.
const total = g => { const n = {}; for (const s of [...g.pack, ...g.things.flatMap(t => t.items || [])].flatMap(s => [s, ...(s.stuff || [])])) n[s.id] = (n[s.id] || 0) + s.n; return n; };
const sound = g => [g.pack, g.bag ? g.bag.items : []].every(l => l.every((s, i) => { const [w, h] = spanOf(s), P = POCKETS[s.in]; return s.n > 0 && s.n <= sizeOf(s.id).cap && allowed(s.in, s.id) && s.x >= 0 && s.y >= 0 && s.x + w <= P.w && s.y + h <= P.h && l.every((o, j) => j <= i || o.in !== s.in || s.x + w <= o.x || o.x + spanOf(o)[0] <= s.x || s.y + h <= o.y || o.y + spanOf(o)[1] <= s.y); }));
for (const id in ITEMS) if (!sizeOf(id)) ok(false, 'no size for ' + id);
{ const g = new Game({ seed: 7, kit: ['axe', 'ferro', 'tarp'] }), s = g.serialize();
  s.state.pack = [{ id: 'axe', n: 1, wet: 0, dull: 0.4 }, { id: 'ferro', n: 1, wet: 0 }, { id: 'pemmican', n: 37, wet: 0 }, { id: 'bottle', n: 1, wet: 0, water: 0.8, clean: true }, { id: 'bag', n: 1, wet: 0.2 }, { id: 'split', n: 16, wet: 0.1 }, { id: 'round', n: 2, wet: 0.2 }, { id: 'bark', n: 9, wet: 0.1 }, { id: 'boughs', n: 3, wet: 0.1 }];
  const want = total({ pack: s.state.pack, things: [] }), h = new Game({ save: s });
  ok(JSON.stringify(Object.entries(total(h)).sort()) === JSON.stringify(Object.entries(want).sort()), 'an old save keeps every item: ' + h.pack.length + ' stacks carried, ' + h.things.length + ' pile'); ok(sound(h), 'and all of it is laid out right');
  ok(h.stack('axe').dull === 0.4 && h.stack('bottle').water === 0.8 && h.stack('bottle').clean, 'edge and water remembered');
  const k = new Game({ save: h.serialize() }); ok(JSON.stringify(k.pack) === JSON.stringify(h.pack), 'saving and loading again changes nothing'); }
for (const start of [5, 77, 101, 4242]) { const g = new Game({ seed: 7, kit: ['axe', 'ferro', 'pot', 'pemmican'] }), ids = Object.keys(ITEMS); let r = start; const rnd = n => (r = r * 16807 % 2147483647) % n; let made = total(g);
  for (let i = 0; i < 4000; i++) { const k = rnd(9), s = g.goods()[rnd(g.goods().length || 1)];
    if (k < 3) { const id = ids[rnd(ids.length)]; g.give(id, 1 + rnd(3), rnd(10) / 10); made = null; }
    else if (k < 6 && s) { const before = JSON.stringify(Object.entries(total(g)).sort()); g.move(s, Object.keys(POCKETS)[rnd(4)], rnd(2) ? rnd(6) : undefined, rnd(7), !!rnd(2)); if (JSON.stringify(Object.entries(total(g)).sort()) !== before) { ok(false, 'a move lost something ' + s.id); break; } }
    else if (k === 6) { const b = JSON.stringify(Object.entries(total(g)).sort()); g.bag ? g.wearPack() : packDown(g); if (JSON.stringify(Object.entries(total(g)).sort()) !== b) { ok(false, 'the pack lost something'); break; } }
    else if (k === 7 && s) g.take(s.id, 1 + rnd(3)); else if (rnd(6) === 0) { emptyArms(g); g.things = g.things.filter(t => t.type === 'pack'); }
    if (!g.bag && g.pack.some(s => s.in === 'arms')) { ok(false, `something in the arms with the pack on after ${i} steps`); break; }
    if (!sound(g) || g.load() > g.who.maxLb + 0.01 && !g.pack.some(s => s.water)) { ok(false, `bad layout or weight after ${i} steps`); break; } }
  ok(sound(g), '4000 random moves, all laid out right'); }
{ const g = new Game({ seed: 7, kit: ['ferro', 'tarp'] }); g.put('bark', 0.05); g.put('axe'); g.move(g.stack('axe'), 'bag'); packDown(g); const b = g.bag;
  ok(g.has('tarp') && g.has('axe'), 'in reach beside it'); const far = { x: g.p.x + 20, z: g.p.z };
  ok(!/String up/.test(menuFor(g, far, [], []).at(-1).entries.map(e => e.label).join()), 'a job 20 m off cannot use what is in it');
  g.p.x += 20; ok(!g.has('tarp') && g.has('ferro'), 'out of reach after walking off, but pockets stay'); 
  g.weather.at = () => ({ rain: 1, wind: 5, temp: 45, cloud: 1, from: 0, coming: 0 }); g.p.x -= 20; b.canopy = 0.001; 
  g.updateEnv(0); g.put('twigs', 0.05); g.put('debris', 0.05); const deep = g.stack('twigs'), out = { ...deep, id: 'round', x: 5, y: 5 }; b.items.push(out); for (let i = 0; i < 120; i++) g.weatherWood(0.5);
  const fast = { ...deep, wet: 0.05 }; for (let i = 0; i < 120; i++) g.wetItem(fast, 1, 0, 0.5); ok(lashed(out) && !lashed(deep) && out.wet > 0.05 && deep.wet < fast.wet - 0.3, `an hour of rain: twigs inside ${deep.wet.toFixed(2)}, twigs in the open ${fast.wet.toFixed(2)}, a log lashed outside ${out.wet.toFixed(3)}`); }
{ const g = new Game({ seed: 7, kit: ['axe', 'ferro', 'tarp'] }); const got = {}; for (const id of ['round', 'pole', 'boughs', 'debris', 'sticks', 'split', 'twigs', 'stone', 'bark']) { g.give(id, 1, 0.1); got[id] = g.stack(id)?.in; }
  ok(Object.values(got).every(k => k === 'bag'), 'one of everything he gathers fits in the bag: ' + JSON.stringify(got));
  const s = g.serialize(); s.state.pack.push({ id: 'debris', n: 1, wet: 0.1, in: 'arms', x: 0, y: 0, turn: false }); const h = new Game({ save: s }); ok(!h.pack.some(s => s.in === 'arms') && total(h).debris === 2, 'an old load in the arms moves to the bag');
  packDown(g); g.give('round', 1, 0.1); ok(!g.pack.some(s => s.in === 'arms'), 'beside the pack, things go in it'); g.p.x += 20; g.give('split', 1, 0.1); ok(g.stack('split')?.in === 'arms', 'far from the pack, the arms carry'); g.p.x -= 20; g.wearPack(); ok(!g.pack.some(s => s.in === 'arms'), 'putting the pack on empties the arms into it'); }
// Runs saved when the bag had seven pockets: filled to the brim every which way, on the back and set down.
{ const OLD = { belt: [2, 3], pockets: [4, 1], main: [5, 7], lid: [4, 2], front: [4, 3], left: [1, 3], right: [1, 3], hip: [4, 1], straps: [6, 4] }, ids = Object.keys(ITEMS); let r = 11, stacks = 0, spilled = 0; const rnd = n => (r = r * 16807 % 2147483647) % n;
  const brim = () => { const out = []; for (const k in OLD) for (let i = 0; i < 40; i++) { const id = ids[rnd(ids.length)], z = sizeOf(id), turn = !!rnd(2), w = turn ? z.h : z.w, h = turn ? z.w : z.h, [W, H] = OLD[k]; if (w > W || h > H || out.some(o => o.id === id && z.cap === 1 && ITEMS[id].gear)) continue;
      search: for (let y = 0; y + h <= H; y++) for (let x = 0; x + w <= W; x++) if (!out.some(o => { const [a, b] = spanOf(o); return o.in === k && x < o.x + a && o.x < x + w && y < o.y + b && o.y < y + h; })) { out.push({ id, n: 1 + rnd(z.cap), wet: rnd(10) / 10, in: k, x, y, turn, ...(ITEMS[id].holds ? { water: 0.3, clean: true } : {}) }); break search; } } return out; };
  const base = new Game({ seed: 7, kit: [] }).serialize(); let lost = 0, wrong = 0;
  for (let i = 0; i < 60; i++) { const s = JSON.parse(JSON.stringify(base)), all = brim(); if (i % 2) { s.state.pack = all.filter(q => /belt|pockets/.test(q.in)); s.state.things.push({ id: 900, type: 'pack', x: s.state.p.x + 1, z: s.state.p.z, rot: 0, items: all.filter(q => !/belt|pockets/.test(q.in)) }); } else s.state.pack = all;
    const want = total({ pack: all, things: [] }), h = new Game({ save: JSON.parse(JSON.stringify(s)) }); stacks += all.length; spilled += h.things.filter(t => t.type === 'pile').reduce((n, t) => n + t.items.length, 0);
    if (JSON.stringify(Object.entries(total(h)).sort()) !== JSON.stringify(Object.entries(want).sort())) lost++; if (!sound(h)) wrong++; }
  ok(!lost && !wrong, `60 old bags full to the brim: nothing lost, all laid out right. ${spilled} of ${stacks} stacks did not fit and lie beside him`); }
{ const g = new Game({ seed: 7, kit: ['axe', 'knife', 'ferro', 'bottle', 'pemmican'] }), on = k => g.pack.filter(s => s.in === k).map(s => s.id).join(); ok(on('belt') === 'axe,knife' && on('pockets') === 'ferro', 'axe and knife on the belt, ferro rod in a pocket'); ok(g.move(g.stack('pemmican'), 'belt') !== null, 'food does not hang on a belt');
  g.stack('bottle').water = 0.5; const all = g.goods().flatMap(s => { const m = itemMenu(g, s); const out = []; g.on((t, d) => t === 'say' && out.push(d.text)); m.entries[0].done(); return [...out, ...m.entries.map(e => `${e.label} ${e.note || ''} ${price(g, e)}`)]; }).join(' | '); ok(!/kcal|\blb\b|%|\d\.\d|litre|liter/i.test(all), 'no weights, calories or measures in what the items say'); }
console.log(bad ? `${bad} FAILED` : 'all good');
