// The year: when frost, snow and ice come and go, whether it comes out the same at every speed, and what it does to camp.
// node tools/check-season.mjs
import { Game } from '../src/game.js'; import { menuFor, itemMenu } from '../src/actions.js'; import { Weather } from '../src/weather.js';
import { newSeason, stepSeason, snowAt, iceAt, lid, wade, holeAt, clearPatch, closed, packedAt } from '../src/season.js'; import { newFire, addFuel, isLit } from '../src/fire.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const land = (seed, days) => ({ season: newSeason(), weather: new Weather(seed, days), seed, t: 780, things: [], pack: [], body: { off: {}, worn: {} }, p: { x: 0, z: 0 }, env: { temp: 40, weather: { temp: 40, rain: 0, snow: 0 } } });
const at = (g, day) => { g.t = day * 1440; stepSeason(g, 1); return g.season; };

console.log('--- the year, by forest'); const all = [];
for (const seed of [7, 1, 42, 99, 5, 11, 23, 3]) {
  const g = land(seed), m = {}; let peak = 0, thick = 0;
  for (let h = 13; h < 290 * 24; h++) {
    g.t = h * 60; stepSeason(g, 1); const s = g.season, d = Math.floor(h / 24) + 1; peak = Math.max(peak, s.snow); thick = Math.max(thick, s.ice);
    if (s.frost > 0.3) m.frost ??= d; if (s.snow > 0.03) m.snow ??= d; if (s.snow < 0.005 && d < 150) m.snow = undefined;
    if (closed(g)) m.closed ??= d; if (d > 180 && s.snow < 0.005) m.melt ??= d; if (d > 180 && s.ice < 0.02) m.open ??= d; if (s.leaves < 0.1) m.bare ??= d; if (s.berries < 0.12) m.berries ??= d;
  }
  all.push({ ...m, peak, thick }); console.log(`forest ${seed}: first frost ${m.frost}, berries gone ${m.berries}, bare trees ${m.bare}, stream closed ${m.closed}, lasting snow ${m.snow}, snow gone ${m.melt}, ice out ${m.open}, deepest ${(peak * 100).toFixed(0)} cm, ice ${(thick * 100).toFixed(0)} cm`);
}
const mid = k => all.map(a => a[k]).sort((a, b) => a - b)[4], span = (k, lo, hi, a, b) => ok(mid(k) >= lo && mid(k) <= hi && all.every(q => q[k] >= a && q[k] <= b), `${k}: middle ${mid(k)}, all between ${a} and ${b}`);
span('frost', 16, 36, 8, 45); span('bare', 40, 52, 36, 58); span('snow', 58, 80, 45, 95); span('closed', 55, 78, 45, 88); span('melt', 238, 262, 225, 272); span('peak', 0.35, 0.8, 0.2, 1); span('thick', 0.4, 0.8, 0.3, 1);

console.log('--- the same at every speed');
{ const end = 72, run = step => { const g = land(7); while (g.t < end * 1440) { g.t = Math.min(end * 1440, g.t + step); stepSeason(g, step); } return g.season; }, KEYS = ['frost', 'snow', 'ice', 'leaves', 'bloom', 'berries', 'fallen', 'fdd'];
  const a = run(7), b = run(200), c = at(land(7), end); const near = (p, q) => KEYS.every(k => Math.abs(p[k] - q[k]) < 1e-9); ok(near(a, b) && near(a, c), `steps of 7 minutes, 200 minutes and one leap of ${end} days agree`);
  const g = land(7); at(g, 71.9); while (g.t < end * 1440) { g.t += 0.0044; stepSeason(g, 0.0044); } g.t = end * 1440; stepSeason(g, 0); ok(near(g.season, c), 'and real frames of 0.0044 minutes'); }

console.log('--- old saves');
{ const g = new Game({ seed: 7, kit: ['axe', 'ferro'] }); g.t = 40 * 1440 + 700; const s = JSON.parse(JSON.stringify(g.serialize())); delete s.state.season; const h = new Game({ save: s }), l = at(land(7), 40 + 700 / 1440);
  ok(Math.abs(h.season.leaves - l.leaves) < 1e-9 && h.season.leaves < 0.6, `saved on day 41 without a season: ${(h.season.leaves * 100).toFixed(0)}% of the leaves left, berries ${(h.season.berries * 100).toFixed(0)}%`);
  s.state.season = newSeason(); ok(Math.abs(new Game({ save: s }).season.leaves - l.leaves) < 1e-9, 'with the first default season too');
  const said = []; h.on((t, d) => t === 'say' && said.push(d.text)); for (let i = 0; i < 300; i++) h.update(0.1); ok(!said.some(t => /first frost/i.test(t)), 'and long-past moments are not news');
  const w = new Weather(7); w.day(40); const v = new Weather(7, JSON.parse(JSON.stringify(w.days.slice(0, 20)))); v.day(40); ok(JSON.stringify(v.days) === JSON.stringify(w.days), 'saved weather goes on as before'); }
{ const w = new Weather(7); let both = 0, warm = 0, cold = 0; for (let t = 780; t < 365 * 1440; t += 47) { const q = w.at(t); if (q.temp < 31 && q.rain > 0) cold++; if (q.temp > 36 && q.snow > 0) warm++; if (q.snow > 0.05) both++; } ok(!cold && !warm && both > 100, `never rain below freezing, never snow when warm (${both} snowy moments)`); }

// ---- a winter camp ----
const winter = (day, kit = ['axe', 'ferro', 'tarp', 'pot']) => { const g = new Game({ seed: 7, kit }); g.t = day * 1440 + 14 * 60; g.updateEnv(0); stepSeason(g, 0); return g; };
const run = (g, max = 9000) => { let i = 0; while ((g.current || g.queue.length) && !g.over && i++ < max) g.update(0.1); };
const line = (g, spot, re, things = []) => menuFor(g, spot, [], things).flatMap(m => m.entries).find(e => re.test(e.label));
const go = (g, spot, re, things) => { const e = line(g, spot, re, things); if (!e || e.why) { ok(false, `${re}: ${e ? e.why : 'not offered'}`); return false; } g.order(e); run(g); return true; };
const flat = g => { for (let r = 2; r < 40; r += 1.5) for (let a = 0; a < 6.3; a += 0.5) { const q = { x: g.p.x + Math.sin(a) * r, z: g.p.z + Math.cos(a) * r }; const e = line(g, q, /Stamp the snow/) || line(g, q, /Clear a place/); if (e && !e.why && g.world.canopy(q.x, q.z) < 0.05 && !g.thingsNear(q.x, q.z, 4).length) return q; } };
const water = (g, deep) => { for (let r = 2; r < 160; r += 2) for (let a = 0; a < 6.3; a += 0.1) { const q = { x: g.p.x + Math.sin(a) * r, z: g.p.z + Math.cos(a) * r }, b = g.world.bank(q.x, q.z); if (b < deep && b > deep - 0.4) return q; } };

console.log('--- snow');
{ const g = winter(130), q = flat(g), d = snowAt(g, q.x, q.z); ok(d > 0.1, `day 131, ${(d * 100).toFixed(0)} cm lying`);
  ok(/Clear the snow/.test(line(g, q, /Clear a place for a fire/).why), 'no fire on it until it is cleared'); const moss = line(g, q, /Rake up/).time;
  go(g, q, /Clear the snow here/); ok(snowAt(g, q.x, q.z) < 0.01 && !line(g, q, /Clear a place for a fire/).why, 'cleared down to the moss'); ok(line(g, q, /Rake up/).time < moss * 0.75, 'and the moss is quicker to reach');
  const litter = [...g.world.near(g.p.x, g.p.z, 80)].find(o => o.kind === 'litter' && !g.world.canopy(o.x, o.z)), snag = [...g.world.near(g.p.x, g.p.z, 80)].find(o => o.kind === 'snag'), t = (o, re) => menuFor(g, o, [o], [])[0].entries.find(e => re.test(e.label)).time; ok(t(litter, /Gather/) > 1.6 * 2 && t(snag, /thicker/) === 2.5, `sticks on the ground take ${(t(litter, /Gather/) / 1.6).toFixed(1)} times as long, dead wood standing does not`);
  const bush = [...g.world.near(g.p.x, g.p.z, 80)].find(o => o.kind === 'blueberry'); ok(/frost/.test(menuFor(g, bush, [bush], [])[0].entries.find(e => /Pick/.test(e.label)).why), 'no berries in January');
}
{ const g = winter(200), p = flat(g), walk = () => { g.p.x = p.x; g.p.z = p.z; g._cover = null; g.updateEnv(0); return g.speedNow(); }, a = walk(); g._trod = ''; for (let i = 0; i < 6; i++) { g._trod = ''; g.p.x = p.x; g.p.z = p.z; g.walk(0.001, 0, 0.0001); } const b = walk(); ok(b.speed > a.speed * 1.15 && b.met < a.met, `walking: ${a.speed.toFixed(2)} m/s in fresh snow, ${b.speed.toFixed(2)} on his own trail`); }
{ const g = winter(130), q = flat(g); go(g, q, /Stamp the snow flat/); const f = g.things.find(t => t.type === 'fire'); for (const c of ['sticks', 'sticks', 'split']) addFuel(f.fire, c, 0.1); for (const p of f.fire.pieces) p.lit = true; f.fire.heat = 9; const t0 = g.t; while (isLit(f.fire) && g.t < t0 + 300) g.update(0.1); ok(g.t - t0 > 15 && g.t - t0 < 100, `a fire right on the snow drowns after ${(g.t - t0).toFixed(0)} minutes`);
  const r = flat(g); g.drop('round', 2, 0.2, undefined, r.x + 1, r.z); g.p.x = r.x + 1; g.p.z = r.z; go(g, r, /two logs on the snow/); const h = g.things.filter(t => t.type === 'fire').at(-1); for (const c of ['sticks', 'sticks', 'split', 'split']) addFuel(h.fire, c, 0.1); h.fire.pieces[0].lit = h.fire.pieces[1].lit = true; h.fire.heat = 9; g.t += 0; const t1 = g.t; while (g.t < t1 + 110) g.update(0.1); ok(h.base && isLit(h.fire), 'one on two logs keeps burning'); ok(snowAt(g, h.x + 1.5, h.z) < 0.05 || h.thaw > 0.2, 'and melts back the snow around it'); }
{ const g = winter(100), x = g.p.x, z = g.p.z, t = g.addThing({ type: 'tarp', x, z, rot: 0, span: 3, side: 0, a: { id: 'a', x, z: z - 1.5 }, b: { id: 'b', x, z: z + 1.5 }, bed: 0, bedWet: 0, canopy: 0.001 }); stepSeason(g, 0); g.season.b.fallen += 0.25; g.season.a.fallen += 0.25; g.season.a.swe += 0.03; g.season.b.swe += 0.03; g.season.a.snow += 0.2; g.season.b.snow += 0.2; stepSeason(g, 0); const sag = t.sag; go(g, t, /Knock the snow/, [t]); ok(sag > 0.3 && !t.sag, `a tarp bellies down under new snow (${sag.toFixed(2)}) until it is knocked off`);
  g.season.a.fallen += 0.6; g.season.b.fallen += 0.6; g.season.a.snow += 0.4; g.season.b.snow += 0.4; stepSeason(g, 0); ok(!g.things.includes(t) && g.things.some(q => q.type === 'pile' && q.items.some(i => i.id === 'tarp')), 'and comes down if it never is'); }
{ const g = winter(130), h = { type: 'hut', x: g.p.x, z: g.p.z, ribs: 3, lattice: 2, debris: 8, debrisWet: 0, door: 1, bed: 4, f0: 0, canopy: 0.001 }, a = g.hutQuality(h).warm; ok(a > g.hutQuality({ ...h, f0: 99 }).warm + 2, 'snow on a debris hut keeps heat in');
  const q = flat(g); go(g, q, /snow wall/); const w = g.things.find(t => t.type === 'snowwall'), from = g.weather.at(g.t).from, wind = k => { g.p.x = w.x + Math.sin(from) * k; g.p.z = w.z + Math.cos(from) * k; g._cover = null; g.updateEnv(0); return g.env.wind / (1 - g.world.windShelter(g.p.x, g.p.z)); }; ok(wind(1.2) < wind(-3) * 0.6, 'a snow wall stops most of the wind behind it'); }

console.log('--- ice');
{ const g = winter(130), q = water(g, -0.3), f = g.addThing({ type: 'fire', x: g.p.x + 1.5, z: g.p.z, fire: newFire() }); clearPatch(g, f.x, f.z, 1); const thick = lid(g, q.x, q.z); ok(thick > 0.2 && !line(g, q, /Drink from/), `closed, ${(thick * 100).toFixed(0)} cm`);
  const e = line(g, q, /Chop a hole/); g.pack = g.pack.filter(s => s.id !== 'axe'); const slow = line(g, q, /Chop a hole/); g.put('stone'); const rock = line(g, q, /Chop a hole/); ok(slow.why && !rock.why && rock.time > e.time * 2, `chopping: ${e.time.toFixed(0)} minutes with the axe, ${rock.time.toFixed(0)} with a stone`); g.put('axe');
  go(g, q, /Chop a hole/); const h = holeAt(g, q.x, q.z); ok(h && !line(g, h, /Drink from/, [h]).why, 'open, and there is water'); go(g, h, /Fill the cooking pot/, [h]); ok(g.stack('pot').water > 1, 'the pot is full');
  g.t += 11 * 60; g.updateEnv(0); stepSeason(g, 0); const skin = lid(g, h.x, h.z), re = line(g, h, /open again/, [h]); ok(skin > 0.008 && skin < 0.1 && re && re.time < e.time * 0.6, `by morning it has ${(skin * 100).toFixed(1)} cm on it, ${re && re.time.toFixed(1)} minutes to reopen`);
  g.p.x = f.x - 1.4; g.p.z = f.z; g._cover = null; const pot = g.stack('pot'); pot.water = 0.1; pot.clean = false; for (const c of ['split', 'split', 'sticks']) addFuel(f.fire, c, 0.1); for (const p of f.fire.pieces) p.lit = true; f.fire.heat = 12; g.updateEnv(0); const t0 = g.t; go(g, f, /Melt snow in the cooking pot/, [f]); ok(pot.water > 1, `snow melted: ${pot.water.toFixed(1)} litres in ${(g.t - t0).toFixed(0)} minutes`);
  const n = g.body.core; go(g, flat(g), /Eat some snow/); ok(g.body.core < n, 'eating snow cools him'); }
{ let fell = 0, dead = 0, held = 0; for (let i = 0; i < 30; i++) { const g = winter(66); g.season.a.ice = g.season.b.ice = 0.085; g.season.a.fdd = 0; stepSeason(g, 0); const q = water(g, -1.4); if (!q) break; g.p.x = q.x; g.p.z = q.z; g._cover = null; const said = []; g.on((t, d) => t === 'say' && said.push(d.text)); for (let k = 0; k < 40 && !g.things.some(t => t.type === 'icehole'); k++) { g.input = { x: k & 8 ? 1 : -1, z: 0 }; g.update(0.1); } g.input = { x: 0, z: 0 }; if (g.things.some(t => t.type === 'icehole')) { fell++; if (g.body.worn.shirt < 0.2 || g.body.feet < 0.9 || said.length < 2) ok(false, 'fell in dry, or unwarned'); } if (g.over) dead++; }
  ok(fell > 8 && !dead, `thin ice midstream: broke through ${fell} of 30 times, always warned first, none died of it at once`);
  for (let i = 0; i < 10; i++) { const g = winter(130), q = water(g, -1.4); g.p.x = q.x; g.p.z = q.z; g._cover = null; for (let k = 0; k < 40; k++) { g.input = { x: k & 8 ? 1 : -1, z: 0 }; g.update(0.1); } if (!g.things.some(t => t.type === 'icehole') && g.body.feet < 0.1) held++; } ok(held === 10, 'in January it holds, and his boots stay dry'); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
