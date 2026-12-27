// Plays through every kind of shelter without drawing. Lines starting with FAIL need fixing.
import { Game } from '../src/game.js'; import { menuFor, itemMenu } from '../src/actions.js'; import * as S from '../src/shelter.js'; import { coreF } from '../src/body.js'; import { KINDS } from '../src/world.js';
let g, bad = 0;
const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', t); };
const run = (max = 9000) => { let i = 0; while ((g.current || g.queue.length) && !g.over && i++ < max * 10) g.update(0.1); if (i >= max * 10) ok(false, 'job hung: ' + (g.current && g.current.label)); };
const pick = (grp, re) => { const e = grp.entries.find(e => re.test(e.label)); if (!e || e.why) { ok(false, `${grp.title}: ${re} ${e ? e.why : 'not offered'}`); return false; } if (e.instant) e.done(); else { g.order(e); run(); } return true; };
const thing = (t, re) => pick(menuFor(g, t, [], [t])[0], re), item = (id, re) => pick(itemMenu(g, g.stack(id)), re);
const ground = (at, re) => pick(menuFor(g, at, [], []).at(-1), re), obj = (o, re) => pick(menuFor(g, o, [o], [])[0], re);
const fresh = seed => { g = new Game({ seed, kit: ['axe', 'ferro', 'tarp'] }); g.weather.day(0).spells = []; g.updateEnv(0); };
const go = (x, z, reach = 0.25, tries = 3) => { g.order({ label: 'Walk', time: 0, at: { x, z }, reach, done() {} }); run(120); if (g.plight && tries) { while (g.plight) g.update(0.1); return go(x, z, reach, tries - 1); } return Math.hypot(g.p.x - x, g.p.z - z) < reach + 0.1; };
const pairs = (type, r = 40) => { const A = S.anchorsNear(g, g.p.x, g.p.z, r), out = []; A.forEach((a, i) => { for (let j = i + 1; j < A.length; j++) if (!S.whyNot(g, type, a, A[j])) out.push([a, A[j]]); }); return out.sort((p, q) => dist(p) - dist(q)); };
const dist = ([a, b]) => Math.hypot((a.x + b.x) / 2 - g.p.x, (a.z + b.z) / 2 - g.p.z);
const hang = (type, a, b) => { g.order(S.hang(g, type, a, b)); run(); return g.things.filter(t => t.type === type).at(-1); };
const free = (t, s) => !S.blockedBy(g, t, s > 0 ? 0.1 : -1.5, s > 0 ? 1.5 : -0.1);
const feed = (id, n = 1) => { while (g.count(id) < n) { if (!g.put(id, 0.1)) break; }; };

for (const seed of [1, 2, 3, 7, 42, 99]) { fresh(seed); const t = pairs('tarp'), l = pairs('leanto'); ok(t.length > 15 && l.length > 5, `seed ${seed}: ${t.length} tarp pairs, ${l.length} lean-to pairs, nearest ${dist(t[0]).toFixed(0)} and ${dist(l[0]).toFixed(0)} m`); }

for (const seed of [7, 42]) {
  console.log('--- tarp, seed', seed); fresh(seed);
  const p = pairs('tarp').find(p => { const t = S.between('tarp', ...p); return free(t, 1) && free(t, -1); });
  const t = hang('tarp', ...p); ok(t && !g.has('tarp'), 'tarp is up');
  for (const s of [0, 1, -1]) {
    if (s) { if (t.side) thing(t, /Lift/); thing(t, new RegExp(`Peg the ${S.sideName(t, s)} side`)); ok(t.side === s, 'pegged ' + S.sideName(t, s)); }
    const b = S.bedSpot(t); ok(go(b.x, b.z), 'walked under'); g.updateEnv(0); const f = S.sheltered(g.env); ok(f && f.word !== 'Poorly sheltered', JSON.stringify(f));
    // out in every direction, and back in from behind the low wall
    let stuck = 0; for (let k = 0; k < 8; k++) { const x = t.x + Math.sin(k * 0.785) * 5, z = t.z + Math.cos(k * 0.785) * 5; if ([...g.world.near(x, z, 1.5)].some(o => KINDS[o.kind].solid) || g.world.bank(x, z) < 0.5) continue; if (!go(x, z, 0.5) || !go(b.x, b.z)) stuck++; } ok(!stuck, `in and out, stuck ${stuck}`);
  }
  feed('boughs', 2); thing(t, /Lay down boughs/); ok(t.bed === 2, 'bed laid, two layers in one go');
  const at = S.bedSpot(t); g.lieDown(t); g.updateEnv(0); ok(g.env.roof.thing === t, 'lying under it'); g.getUp();
  const save = JSON.parse(JSON.stringify(g.serialize())), h = new Game({ save }); ok(h.things.some(q => q.type === 'tarp' && q.a.id === t.a.id), 'saved and loaded');
  g.pack = []; g.drop('split', 3, 0.1, undefined, at.x, at.z); g.drop('split', 3, 0.1, undefined, t.x + 9, t.z);
  const [dry, wet] = g.things.filter(q => q.type === 'pile'); g.env.weather.rain = 1; const real = g.weather.at.bind(g.weather); g.weather.at = q => ({ ...real(q), rain: 1.2 }); for (let i = 0; i < 1200; i++) { g.updateEnv(0); g.weatherWood(0.5); } g.weather.at = real;
  ok(dry.items[0].wet < 0.35 && wet.items[0].wet > dry.items[0].wet * 1.5, `ten hours of rain: wood under it ${dry.items[0].wet.toFixed(2)}, in the open ${wet.items[0].wet.toFixed(2)}`);
  thing(t, /Take the tarp down/); ok(g.has('tarp') && g.things.some(q => q.type === 'bed'), 'taken down, bed stays');

  console.log('--- falling anchor'); const u = hang('tarp', ...p), tree = g.world.find(u.a.id); g.put('axe'); obj(tree, /steady/); ok(!g.things.includes(u) && g.things.some(q => q.type === 'pile' && q.items.some(i => i.id === 'tarp')), 'tarp falls with its tree');

  console.log('--- posts'); let spot; for (let r = 4; r < 30 && !spot; r++) for (let a = 0; a < 6.3 && !spot; a += 0.4) { const mid = q => (Math.floor(q * 2) + 0.5) / 2, x = mid(g.p.x + Math.sin(a) * r), z = mid(g.p.z + Math.cos(a) * r), e = q => !(menuFor(g, q, [], []).at(-1).entries.find(e => /Set a post/.test(e.label)) || { why: 1 }).why; feed('pole'); if (e({ x, z }) && e({ x: x + 3, z }) && [-0.5, 0, 0.5].every(d => [-0.5, 0, 0.5].every(c => !S.whyNot(g, 'tarp', { id: 'p', x, z: z + d }, { id: 'q', x: x + 3, z: z + c })))) spot = { x, z }; }
  for (const x of [0, 3]) { feed('pole'); ground({ x: spot.x + x, z: spot.z }, /Set a post/); } const posts = g.things.filter(q => q.type === 'post'); ok(posts.length === 2, 'two posts');
  let asked; g.on((k, d) => { if (k === 'tie') asked = d; }); if (!g.pack.some(s => s.id === 'tarp')) g.put('tarp', 0.1); thing(posts[0], /Tie one end/); ok(asked && asked.first.id === posts[0].id, 'post offers the tie');
  const v = hang('tarp', ...posts.map(S.anchorOf)); ok(!!v, 'tarp between posts'); ok(menuFor(g, posts[0], [], [posts[0]])[0].entries.find(e => /Pull up/.test(e.label)).why, 'a tied post stays');
}

console.log('--- bough lean-to from nothing but the forest'); fresh(7);
{ const objs = (k, f = () => true) => [...g.world.near(g.p.x, g.p.z, 60)].filter(o => o.kind === k && !o.gone && f(o)).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z));
  const find = (k, re) => { for (const o of objs(k)) { const e = menuFor(g, o, [o], [])[0].entries.find(e => re.test(e.label)); if (e && !e.why) { g.order(e); run(); return true; } } ok(false, `none left: ${k} ${re}`); return false; };
  const from = g.t; find('spruce', /roots/i); item('roots', /cord/i); ok(g.has('cord'), 'cord from roots');
  find('sapling', /Cut it down/); if (!g.has('pole')) { const q = g.things.find(t => t.type === 'pile' && t.items.some(i => i.id === 'pole')); if (q) thing(q, /pole/i); } ok(g.has('pole'), 'a pole');
  const p = pairs('leanto').find(p => { const t = S.between('leanto', ...p); return free(t, 1) || free(t, -1); }), t = hang('leanto', ...p), s = free(t, 1) ? 1 : -1;
  while (t.ribs < 2) { while (g.count('sticks') < 2) if (!find('litter', /Gather/)) break; if (!thing(t, t.ribs ? /Fill in more sticks/ : new RegExp(`the ${S.sideName(t, s)} side`))) break; }
  while (t.thatch < 8) { while (!g.has('boughs')) if (!find('spruce', /boughs/)) break; if (!thing(t, /Thatch/)) break; }
  ok(t.thatch === 8, `finished after ${((g.t - from) / 60).toFixed(1)} hours`); const b = S.bedSpot(t); ok(go(b.x, b.z), 'walked under'); g.updateEnv(0); console.log('    ', JSON.stringify(S.sheltered(g.env)));
  let stuck = 0; for (let k = 0; k < 8; k++) { const x = t.x + Math.sin(k * 0.785) * 5, z = t.z + Math.cos(k * 0.785) * 5; if ([...g.world.near(x, z, 1.5)].some(o => KINDS[o.kind].solid)) continue; if (!go(x, z, 0.5) || !go(b.x, b.z)) stuck++; } ok(!stuck, `in and out, stuck ${stuck}`);
  thing(t, /Look it over/); console.log('    ', g.log.at(-1).text); }

console.log('--- first-version tarp'); fresh(7); { const s = g.serialize(); s.state.things = [{ id: 't1', v: 1, y: 0, type: 'tarp', x: g.p.x, z: g.p.z, rot: 1, bed: 2, bedWet: 0 }]; const h = new Game({ save: JSON.parse(JSON.stringify(s)) }); h.updateEnv(0); ok(h.env.roof.thing && h.things[0].a.kind === 'stick', 'loads and shelters'); const keep = g; g = h; thing(h.things[0], /Take the tarp down/); ok(h.things.some(t => t.type === 'bed'), 'comes down'); g = keep; }

console.log('--- one wet, windy night, 22:00 to 04:00, sweater and jacket, bed of three armfuls');
const night = (name, make) => { fresh(7); g.t = 22 * 60; const real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), temp: 40, rain: 0.9, wind: 14, from: 0, cloud: 1 }); g.world.windShelter = () => 0.2; g.world.canopy = () => 0; g._cover = null;       // wind blows towards +z
  const x = g.p.x, z = g.p.z, t = make && g.addThing({ x, z, rot: Math.PI / 2, span: 3, side: 0, a: { x: x - 1.5, z }, b: { x: x + 1.5, z }, bed: 3, bedWet: 0, ...make }), bed = t || g.addThing({ type: 'bed', x, z, rot: 0, bed: 3, bedWet: 0 });
  if (make && make.fire) g.addThing({ type: 'fire', x, z: z + (make.fire > 0 ? 1.3 : -1.3), fire: { pieces: [], coals: 0, heat: 0, smoke: 0, wind: 0, stones: 0, stoneHeat: 0 } });
  g.body.tired = 60; g.lieDown(bed); let low = 200, felt, warn = 0; const F = 14; g.on(k => { if (k === 'say') warn++; });
  const upd = g.updateEnv.bind(g); if (make && make.fire) g.updateEnv = d => { const e = upd(d), th = g.things.find(q => q.type === 'fire'); e.fireThing = th; e.fire = 90 * (1 + g.roofAt(g.p.x, g.p.z).back); return e; };
  for (let m = 0; m < 360 && !g.over; m += 0.5) { g.t += 0.5; g.simulate(0.5, 0.95); low = Math.min(low, coreF(g.body)); }
  const e = g.env, chill = e.wind > 3 ? 35.74 + 0.6215 * e.temp - 35.75 * e.wind ** 0.16 + 0.4275 * e.temp * e.wind ** 0.16 : e.temp;
  console.log(`${name.padEnd(28)} rain ${e.rain.toFixed(2)} wind ${e.wind.toFixed(1).padStart(4)} air ${e.temp.toFixed(0)}F chill ${chill.toFixed(0)}F  core ${coreF(g.body).toFixed(1)} shiver ${g.body.shiver | 0} burned ${g.body.burned | 0}${g.over ? ' DIED' : ''}`); return coreF(g.body); };
// rot is east-west along x, so across points to -z; the wind comes from -z.
night('open ground'); night('tarp, high', { type: 'tarp' }); night('tarp, pegged to the wind', { type: 'tarp', side: 1 }); night('tarp, pegged away from it', { type: 'tarp', side: -1 });
const L = { type: 'leanto', ribs: 2, thatch: 8, thatchWet: 0 }; night('lean-to, back to the wind', { ...L, side: 1 }); night('lean-to, open to the wind', { ...L, side: -1 }); night('lean-to with a fire', { ...L, side: 1, fire: 1 }); night('half-thatched lean-to', { ...L, thatch: 3, side: 1 });
night('debris hut', { type: 'hut', ribs: 3, lattice: 2, debris: 8, debrisWet: 0, door: 1 });
console.log(bad ? `${bad} FAILED` : 'all good');
