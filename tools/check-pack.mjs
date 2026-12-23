// Rules of the pack: old saves, room, weight, reach, rain and nothing ever lost.
import { Game } from '../src/game.js'; import { ITEMS } from '../src/items.js'; import { POCKETS, spanOf, sizeOf, allowed } from '../src/carry.js'; import { menuFor, itemMenu, emptyArms, packDown } from '../src/actions.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const total = g => { const n = {}; for (const s of [...g.pack, ...g.things.flatMap(t => t.items || [])]) n[s.id] = (n[s.id] || 0) + s.n; return n; };
const sound = g => [g.pack, g.bag ? g.bag.items : []].every(l => l.every((s, i) => { const [w, h] = spanOf(s), P = POCKETS[s.in]; return s.n > 0 && s.n <= sizeOf(s.id).cap && allowed(s.in, s.id) && s.x >= 0 && s.y >= 0 && s.x + w <= P.w && s.y + h <= P.h && l.every((o, j) => j <= i || o.in !== s.in || s.x + w <= o.x || o.x + spanOf(o)[0] <= s.x || s.y + h <= o.y || o.y + spanOf(o)[1] <= s.y); }));
for (const id in ITEMS) if (!sizeOf(id)) ok(false, 'no size for ' + id);
{ const g = new Game({ seed: 7, kit: ['axe', 'ferro', 'tarp'] }), s = g.serialize();
  s.state.pack = [{ id: 'axe', n: 1, wet: 0, dull: 0.4 }, { id: 'ferro', n: 1, wet: 0 }, { id: 'pemmican', n: 37, wet: 0 }, { id: 'bottle', n: 1, wet: 0, water: 0.8, clean: true }, { id: 'bag', n: 1, wet: 0.2 }, { id: 'split', n: 16, wet: 0.1 }, { id: 'round', n: 2, wet: 0.2 }, { id: 'bark', n: 9, wet: 0.1 }, { id: 'boughs', n: 3, wet: 0.1 }];
  const want = total({ pack: s.state.pack, things: [] }), h = new Game({ save: s });
  ok(JSON.stringify(Object.entries(total(h)).sort()) === JSON.stringify(Object.entries(want).sort()), 'an old save keeps every item: ' + h.pack.length + ' stacks carried, ' + h.things.length + ' pile'); ok(sound(h), 'and all of it is laid out right');
  ok(h.stack('axe').dull === 0.4 && h.stack('bottle').water === 0.8 && h.stack('bottle').clean, 'edge and water remembered');
  const k = new Game({ save: h.serialize() }); ok(JSON.stringify(k.pack) === JSON.stringify(h.pack), 'saving and loading again changes nothing'); }
{ const g = new Game({ seed: 7, kit: ['axe', 'ferro', 'pot', 'pemmican'] }), ids = Object.keys(ITEMS); let r = 5; const rnd = n => (r = r * 16807 % 2147483647) % n; let made = total(g);
  for (let i = 0; i < 4000; i++) { const k = rnd(9), s = g.goods()[rnd(g.goods().length || 1)];
    if (k < 3) { const id = ids[rnd(ids.length)]; g.give(id, 1 + rnd(3), rnd(10) / 10); made = null; }
    else if (k < 6 && s) { const before = JSON.stringify(Object.entries(total(g)).sort()); g.move(s, Object.keys(POCKETS)[rnd(10)], rnd(2) ? rnd(6) : undefined, rnd(7), !!rnd(2)); if (JSON.stringify(Object.entries(total(g)).sort()) !== before) { ok(false, 'a move lost something ' + s.id); break; } }
    else if (k === 6) { const b = JSON.stringify(Object.entries(total(g)).sort()); g.bag ? g.wearPack() : packDown(g); if (JSON.stringify(Object.entries(total(g)).sort()) !== b) { ok(false, 'the pack lost something'); break; } }
    else if (k === 7 && s) g.take(s.id, 1 + rnd(3)); else if (rnd(6) === 0) { emptyArms(g); g.things = g.things.filter(t => t.type === 'pack'); }
    if (!g.bag && g.pack.some(s => s.in === 'arms')) { ok(false, `something in the arms with the pack on after ${i} steps`); break; }
    if (!sound(g) || g.load() > g.who.maxLb + 0.01 && !g.pack.some(s => s.water)) { ok(false, `bad layout or weight after ${i} steps`); break; } }
  ok(sound(g), '4000 random moves, all laid out right'); }
{ const g = new Game({ seed: 7, kit: ['ferro', 'tarp'] }); g.put('bark', 0.05); g.put('axe'); g.move(g.stack('axe'), 'main'); packDown(g); const b = g.bag;
  ok(g.has('tarp') && g.has('axe'), 'in reach beside it'); const far = { x: g.p.x + 20, z: g.p.z };
  ok(!/String up/.test(menuFor(g, far, [], []).at(-1).entries.map(e => e.label).join()), 'a job 20 m off cannot use what is in it');
  g.p.x += 20; ok(!g.has('tarp') && g.has('ferro'), 'out of reach after walking off, but pockets stay'); 
  g.weather.at = () => ({ rain: 1, wind: 5, temp: 45, cloud: 1, from: 0, coming: 0 }); g.p.x -= 20; b.canopy = 0.001; const put = (id, k) => { g.put(id, 0.05); const s = g.stack(id); g.move(s, k); return s; };
  g.updateEnv(0); const main = put('grass', 'main'), out = { id: 'curls', n: 1, wet: 0.05, in: 'front', x: 0, y: 0, turn: false }; b.items.push(out); for (let i = 0; i < 120; i++) g.weatherWood(0.5);
  ok(main.wet < 0.2 && out.wet > main.wet + 0.1, `an hour of rain: main ${main.wet.toFixed(2)}, front ${out.wet.toFixed(2)}`); }
{ const g = new Game({ seed: 7, kit: ['axe', 'ferro', 'tarp'] }); const got = {}; for (const id of ['round', 'pole', 'boughs', 'debris', 'sticks', 'split', 'twigs', 'stone', 'bark']) { g.give(id, 1, 0.1); got[id] = g.stack(id)?.in; }
  ok(Object.values(got).every(k => ['main', 'straps', 'front', 'lid'].includes(k)), 'one of everything he gathers fits in the bag: ' + JSON.stringify(got));
  const s = g.serialize(); s.state.pack.push({ id: 'debris', n: 1, wet: 0.1, in: 'arms', x: 0, y: 0, turn: false }); const h = new Game({ save: s }); ok(!h.pack.some(s => s.in === 'arms') && total(h).debris === 2, 'an old load in the arms moves to the bag');
  packDown(g); g.give('round', 1, 0.1); ok(!g.pack.some(s => s.in === 'arms'), 'beside the pack, things go in it'); g.p.x += 20; g.give('split', 1, 0.1); ok(g.stack('split')?.in === 'arms', 'far from the pack, the arms carry'); g.p.x -= 20; g.wearPack(); ok(!g.pack.some(s => s.in === 'arms'), 'putting the pack on empties the arms into it'); }
console.log(bad ? `${bad} FAILED` : 'all good');
