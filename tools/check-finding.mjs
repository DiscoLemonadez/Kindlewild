// Getting water without a stream, played through the menus: bog moss, dew, rain off a tarp, birch sap, a hole in wet ground, and looking for signs.
// node tools/check-finding.mjs   Lines starting with FAIL need fixing.
import { Game } from '../src/game.js'; import { menuFor, selfMenu, itemMenu } from '../src/actions.js'; import { ITEMS } from '../src/items.js'; import { compass, hang, anchorsNear, whyNot } from '../src/shelter.js';
import { corners, dew, sapRun, signs, seepDepth, nearestWater } from '../src/finding.js'; import { rng } from '../src/rng.js'; import { THINK } from '../src/voice.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', t); };
Math.random = rng(41);
const fresh = (more = {}) => new Game({ seed: 7, kit: ['axe', 'ferro', 'tarp', 'pot', 'bottle'], ...more });
const sky = (g, set) => { const real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), rain: 0, snow: 0, fog: 0, coming: 0, wind: 1, cloud: 0.1, ...set }); g.updateEnv(0); };
const go = (g, x, z) => { g.p.x = x; g.p.z = z; g._cover = null; g.updateEnv(0); }, well = g => Object.assign(g.body, { core: 37, quick: 1200, tired: 10, breath: 100, fear: 0 });
const all = (g, at, o = [], t = []) => menuFor(g, at, o, t, true).flatMap(m => m.entries), find = (es, re) => es.find(e => re.test(e.label));
const run = (g, most = 600) => { const from = g.t; for (let i = 0; g.current && i < 4e4 && g.t - from < most; i++) { well(g); g.moment = null; g.update(0.05); } return g.t - from; };
const pot = g => [...g.pack, ...g.things.flatMap(t => t.items || [])].find(s => s.id === 'pot');
const patch = (g, reach = 300) => { for (let r = 0; r < reach; r += 2) for (let a = 0; a < 6.28; a += Math.max(0.05, 2 / (r + 1))) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r; if (g.world.bogmoss(x, z) > 0.7 && g.world.bank(x, z) > 20) return { x, z, r }; } };

{ const g = fresh(); sky(g, {}); const at = patch(g); go(g, at.x, at.z + 0.5); const e = find(all(g, at), /^Wring the moss out into the cooking/);
  ok(e && !e.why, 'bog moss has a menu of its own'); g.order(e); const min = run(g), s = pot(g); ok(s.water > 0.9 && s.water <= 2 && !s.clean && s.foul === 0.03, `it gives ${s.water.toFixed(2)} l in ${min.toFixed(0)} minutes, and it is raw`);
  ok(/Wrung out/.test(find(all(g, at), /^Squeeze it/).why), 'then the patch is wrung out'); g.t += 4 * 1440; g.updateEnv(0); ok(!find(all(g, at), /^Squeeze it/).why, 'and full again four days later');
  g.body.thirst = 1; g.order(find(all(g, at), /^Squeeze it/)); run(g, 20); ok(g.body.thirst < 0.95, 'he can drink from his hand'); g.season.snow = 0.3; ok(find(all(g, at), /^Squeeze it/)?.why, 'not under the snow'); }

{ const g = fresh(); sky(g, { temp: 45 }); g.t = 1440 + 6 * 60; g.updateEnv(0); const at = { x: g.p.x + 1, z: g.p.z }; ok(dew(g) > 0.5, 'dew on a still, clear morning'); const e = find(all(g, at), /^Mop up dew and wring it into the cooking/); g.order(e); const min = run(g), n = pot(g).water; ok(n > 0.5 && n < 0.9, `one patch gives ${n.toFixed(2)} l in ${min.toFixed(0)} minutes`);
  g.t = 1440 + 13 * 60; g.updateEnv(0); ok(!find(all(g, at), /dew/), 'none by noon'); g.t = 2 * 1440 + 360; sky(g, { wind: 12, temp: 45 }); ok(!find(all(g, at), /dew/), 'none after a windy night'); }

for (const side of [0, 1, -1]) { const g = fresh(); sky(g, {}); let made = null;
  const list = anchorsNear(g, g.p.x, g.p.z, 40); for (const a of list) { for (const b of list) if (!whyNot(g, 'tarp', a, b)) { hang(g, 'tarp', a, b).done(); made = g.things.at(-1); break; } if (made) break; }
  made.side = side; go(g, made.x, made.z); const e = find(all(g, made, [], [made]), /^Set the cooking pot under/); ok(e && !e.why, `a pot can be set under a tarp (${side || 'flat'})`); g.order(e); run(g, 30);
  const p = g.things.find(t => t.items && t.items.some(s => s.id === 'pot')); ok(p && corners(made).some(c => Math.hypot(c.x - p.x, c.z - p.z) < 1), 'it stands under the corner');
  const wait = h => { for (let i = 0; i < h * 60; i++) { well(g); g.moment = null; g.simulate(1, 1.4); } }; wait(1); ok(pot(g).water === 0, 'nothing comes without rain'); sky(g, { rain: 0.6, cloud: 1 }); wait(1); const one = pot(g).water; wait(4); ok(one > 0.3 && pot(g).water > 1.98 && !pot(g).clean, `light rain: ${one.toFixed(2)} l in an hour, and full in five`);
  const save = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }); ok(pot(save).water > 1.9, 'a save keeps it'); }

{ const g = fresh({ start: 'spring' }); sky(g, { temp: 52 }); const o = [...g.world.near(g.p.x, g.p.z, 120)].find(o => o.kind === 'birch' && o.scale > 0.95); go(g, o.x + 1, o.z); console.log('     sap runs', sapRun(g).toFixed(2), 'leaves', g.season.leaves.toFixed(2));
  const e = find(all(g, o, [o]), /^Tap it, and set the cooking/); ok(e && !e.why, 'a birch can be tapped on May 1'); g.order(e); run(g, 60); for (let i = 0; i < 12 * 60; i++) { well(g); g.moment = null; g.simulate(1, 1.4); }
  const s = pot(g); ok(s.water > 0.8 && s.clean && s.brew && s.brew.kind === 'sap', `twelve warm hours give ${s.water.toFixed(2)} l of sap, ${Math.round(s.brew.kcal)} calories`);
  g.body.thirst = 1.5; const near = all(g, o, [], [g.things.find(t => t.items && t.items.includes(s))]); const d = find(near, /^Drink from the cooking/); g.order(d); run(g, 20); ok(g.body.thirst < 1, 'and he can drink it as it is');
  const f = fresh(); sky(f, {}); const q = [...f.world.near(f.p.x, f.p.z, 120)].find(o => o.kind === 'birch'); ok(!find(all(f, q, [q]), /Tap it/), 'no sap in August'); }

{ const g = fresh(); sky(g, {}); const at = patch(g); go(g, at.x, at.z + 0.6); g.order(find(all(g, at), /^Dig a hole/)); run(g, 200); const pit = g.things.find(t => t.type === 'pit'); while (pit.depth < 3 && !pit.seep) { g.order(find(all(g, pit, [], [pit]), /^Dig deeper/)); run(g, 200); }
  ok(pit.seep && pit.brown && pit.depth >= 2, 'a knee deep hole in bog moss fills with brown water'); g.order(find(all(g, pit, [], [pit]), /^Fill the cooking/)); run(g, 20); ok(pot(g).water > 1.9 && pot(g).foul === 0.02, 'and fills the pot');
  let n = 0, dry = 0; for (let i = 0; i < 400; i++) { const x = g.p.x + Math.random() * 400 - 200, z = g.p.z + Math.random() * 400 - 200; if (g.world.bank(x, z) > 20) { n++; if (!seepDepth(g.world, x, z)) dry++; } } ok(dry / n > 0.85, `ordinary ground away from water stays dry (${Math.round(dry / n * 100)} in 100)`); }

// Looking for water at many starts: what he notices, and whether walking that way brings him closer.
{ const tally = {}, wrong = []; let none = 0, total = 0; for (let seed = 1; seed <= 40; seed++) for (const [h, wind] of [[13, 3], [20, 1], [6.5, 9]]) for (const away of [0, 150]) { const g = new Game({ seed, kit: ['pot'] }); sky(g, { wind }); g.t = 1440 + h * 60; go(g, g.p.x + away * Math.sin(seed), g.p.z + away * Math.cos(seed)); total++; const s = signs(g)[0]; if (!s) { none++; continue; } tally[s.sign] = (tally[s.sign] || 0) + 1; if (s.here) continue;
    const d = Math.hypot(s.at.x - g.p.x, s.at.z - g.p.z), k = Math.min(1, 30 / d), near = p => { const q = nearestWater(g.world, p.x, p.z), t = [q.run, q.still].filter(Boolean).map(q => q.d); return Math.min(...t); }; const end = near(s.at); if (end > 16) wrong.push(`${seed} ${s.sign} ${end.toFixed(0)}`); }
  console.log('    ', JSON.stringify(tally), 'nothing', none, 'of', total); ok(!wrong.length, `every sign leads to water ${wrong.join(', ')}`); ok(none < total * 0.15, 'he is seldom left with nothing');
  const g = fresh(), said = []; g.on((k, d) => k === 'say' && said.push(d.text)); sky(g, {}); g.t = 1440 + 13 * 60; g.updateEnv(0); g.order(find(selfMenu(g).entries, /^Look and listen/)); run(g, 10); ok(said.length && !said.some(s => /undefined|\*/.test(s)), said.join(' | ')); const s = signs(g)[0]; if (s && !s.here) ok(said.some(t => t.includes(compass(s.at.x - g.p.x, s.at.z - g.p.z))), 'he says which way'); }
for (const k of Object.keys(THINK)) if (/^(sign|moss[A-Z]|dew|rain[A-Z]|sap|seep)/.test(k) && !THINK[k].every(Boolean)) ok(false, k);
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
