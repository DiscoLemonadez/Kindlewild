// Goes to each of the places, does everything there is to do, and measures how dangerous they are. node tools/check-visits.mjs
import { Game } from '../src/game.js'; import { menuFor } from '../src/actions.js'; import { water } from '../src/traps.js'; import { fall } from '../src/visits.js'; import { Places } from '../src/places.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const kit = ['axe', 'ferro', 'tarp', 'pot'], g = new Game({ seed: 7, kit }); g.t += 26 * 1440;          // mid September, when the cranberries are ripe
const all = g.world.places.around(g.p.x, g.p.z, 2600), of = k => all.find(p => p.kind === k);
const go = (g, x, z) => { g.p.x = x; g.p.z = z; g._cover = null; g.updateEnv(0); };
const well = g => Object.assign(g.body, { core: 37, quick: 1200, thirst: 0.2, mood: 80, breath: 100, fear: 0, tired: 10, sick: 0, ill: null, bugs: [], hurts: [] });

// Everything on offer, each done until it runs out.
const met = {}, said = []; g.on((t, d) => t === 'say' && said.push(d.text));
for (const kind of ['pond', 'bog', 'burn', 'ruin', 'cliff']) {
  const p = of(kind), found = {}; go(g, p.x, p.z);
  for (const o of [...g.world.near(p.x, p.z, p.r)]) {
    if (!o.of && o.kind !== 'char' || (met[o.kind + o.variant] || 0) > 2) continue; met[o.kind + o.variant] = (met[o.kind + o.variant] || 0) + 1; go(g, o.x, o.z + 1);
    for (let n = 0; n < 60 && !o.gone; n++) {
      const e = menuFor(g, o, [o], [])[0].entries.find(e => e.done && !e.why && e.time && !/inspect|listen|dig up|sit|check|blaze/i.test(e.label)); if (!e) break;
      g.pack = g.pack.filter(s => kit.includes(s.id) || s.id === 'stone'); if (!g.pack.some(s => s.id === 'stone')) g.give('stone', 1);
      const loose = g.things.length; e.done(); for (const s of [...g.pack, ...g.things.slice(loose).flatMap(t => t.items || [])]) if (!kit.includes(s.id)) found[s.id] = 1; well(g);
    }
  }
  console.log(kind.padEnd(6), Object.keys(found).join(', '));
  if (kind === 'ruin') ok(found.tin && found.split && found.charcoal, 'the cabin gives a tin, dry wood and charcoal');
  if (kind === 'cliff') ok(found.slate || found.chert, 'the cliff gives tool stone'); if (kind === 'bog') ok(found.cranberries && found.peat, 'the bog gives cranberries and moss');
}
for (const s of said) if (!s || /undefined|NaN/.test(s)) { bad++; console.log('FAILED said', s); }

// Water that stands.
const pond = of('pond'), bog = of('bog'), cliff = of('cliff'), burn = of('burn'); go(g, pond.x, pond.z);
let q = water(g, pond.x + 3, pond.z + 2); ok(q.still && q.pool > 0.8 && q.rich > 0.9, 'the pond is the best fishing there is'); const m = menuFor(g, { x: pond.x + 3, z: pond.z + 2 }, [], [])[0]; ok(m.title === 'Beaver pond', `the water there is called ${m.title}`);
m.entries.find(e => /Fill the cooking/.test(e.label)).done(); ok(g.stack('pot').foul > 0.1, 'pond water is remembered as bad water');

// The bog: how far he gets before he goes through.
const runs = 200, dist = []; for (let i = 0; i < runs; i++) { const p = bog; let walked = 0, sank = false; go(g, p.x, p.z); g.shook = undefined; g.body.feet = 0; const a = i / runs * 6.28;
  for (let k = 0; k < 400 && !sank; k++) { well(g); const b = a + Math.sin(k / 40) * 2, x = g.p.x, z = g.p.z; g.body.worn.shirt = 0; g.walk(Math.sin(b) * 10, Math.cos(b) * 10, 0.1); g.t += 0.03; walked += Math.hypot(g.p.x - x, g.p.z - z); if (g.body.worn.shirt > 0.3) sank = true; if (!g.world.places.at(g.p.x, g.p.z)) go(g, p.x, p.z); } dist.push(sank ? walked : 1e9); }
dist.sort((a, b) => a - b); const sunk = dist.filter(d => d < 1e9).length; console.log(`walking 60 m or so across the bog, he went through ${sunk} times in ${runs}`); ok(sunk > 2 && sunk < runs * 0.6, 'the bog is a danger, not a certainty');

// The burn: trees down in an hour of wind, and how often one finds him.
let down = 0, hit = 0; const hours = 60; g.weather.at = (at => t => ({ ...at.call(g.weather, t), wind: 20 }))(g.weather.at);
for (let i = 0; i < hours; i++) { const k = new Game({ seed: 7, kit }); go(k, burn.x + (i % 7) * 3 - 9, burn.z + (i % 5) * 4 - 8); k.weather.at = g.weather.at; k.on((t, d) => { if (t === 'fell') down++; }); k.updateEnv(0); for (let n = 0; n < 60; n++) k.simulate(1, 1.3); hit += (k.body.hurts || []).some(h => h.kind === 'bruise') ? 1 : 0; }
console.log(`an hour in a 20 mph wind: ${(down / hours).toFixed(1)} trees down near him, hurt ${hit} times in ${hours}`); ok(down > 0 && hit < hours * 0.35, 'the wind brings trees down, and seldom on him');
{ const k = new Game({ seed: 7, kit }); go(k, burn.x, burn.z); const o = [...k.world.near(k.p.x, k.p.z, 30)].find(o => o.kind === 'char'); go(k, o.x + 1.5, o.z); fall(k, o, Math.PI / 2); ok(k.body.hurts.length === 1 && !k.body.dead && k.things.at(-1).kind === 'char', 'a tree that hits him hurts him and lies where it fell');
  const s = JSON.parse(JSON.stringify(k.serialize())), r = new Game({ save: s }); ok(r.world.land === 4 && !r.world.find(o.id)?.gone === false || r.world.find(o.id) === null || r.world.find(o.id).gone, 'the save remembers it'); }

// The face of the cliff, tried from below and from above, all along it.
let up = 0, over = 0, tries = 0; const c = Math.cos(cliff.rot), s = Math.sin(cliff.rot);
for (let t = -18; t <= 18; t += 3) for (const dir of [1, -1]) { const from = dir > 0 ? -7 : 11; go(g, cliff.x + t * c - from * s, cliff.z - t * s - from * c); const h0 = g.world.height(g.p.x, g.p.z); tries++; let jump = 0, last = h0;
  for (let k = 0; k < 160; k++) { well(g); g.walk(-s * dir * 9, -c * dir * 9, 0.05); const h = g.world.height(g.p.x, g.p.z); jump = Math.max(jump, Math.abs(h - last)); last = h; } if (jump > 0.35) dir > 0 ? up++ : over++; }
ok(!up && !over, `straight at the rock ${tries} times: ${up} climbed it, ${over} walked off it`);
const top = { x: cliff.x - 6 * s, z: cliff.z - 6 * c }; go(g, top.x, top.z); g.nav.places = {}; g.t = 2 * 1440 + 780; g.updateEnv(0); const look = menuFor(g, top, [], []).at(-1).entries.find(e => /Look out/.test(e.label)); ok(look && !look.why, 'he can look out from the top'); if (look) { look.done(); console.log('   ', said.slice(-2).join(' ')); }
let cave = [...g.world.near(cliff.x, cliff.z, 40)].find(o => o.kind === 'overhang'); ok(g.roofAt(cave.x, cave.z).rain > 0.9, 'it is dry under the overhang'); { const u = Math.sin(cave.rot), v = Math.cos(cave.rot); go(g, cave.x + u * 5, cave.z + v * 5); for (let k = 0; k < 200; k++) well(g), g.walk(cave.x - g.p.x, cave.z - g.p.z, 0.05); ok(Math.hypot(g.p.x - cave.x, g.p.z - cave.z) < 0.8, 'and he can walk in under it'); }
{ const o = [...g.world.near(of('ruin').x, of('ruin').z, 8)].find(o => o.kind === 'cabin'), u = Math.sin(o.rot), v = Math.cos(o.rot); go(g, o.x - u * 5, o.z - v * 5); for (let k = 0; k < 200; k++) well(g), g.walk(o.x - g.p.x, o.z - g.p.z, 0.05); ok(Math.hypot(g.p.x - o.x, g.p.z - o.z) < 1, 'he can walk in at the cabin door'); }
process.exit(bad ? 1 : 0);
