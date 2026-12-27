// Ponds of three sizes: what lives in them, how they are fished, waded, frozen over and mapped, and the ducks and moose that come. node tools/check-ponds.mjs [water | wade | ice | ducks | bow | stone | moose | old]
import { Game } from '../src/game.js'; import { menuFor } from '../src/actions.js'; import { water } from '../src/traps.js'; import { World } from '../src/world.js';
import { homes, ducksHere, newOne, flee, stepBeasts } from '../src/animals.js'; import { hunting, odds } from '../src/hunt.js'; import { iceAt } from '../src/season.js'; import { depthAt } from '../src/ford.js'; import { findPath } from '../src/path.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const DAY = 1440, S = 0.05, go = (g, x, z) => { g.p.x = x; g.p.z = z; g._cover = null; g._wild = null; g.updateEnv(0); };
const well = g => Object.assign(g.body, { core: 37, quick: 1200, thirst: 0.2, mood: 80, breath: 100, fear: 0, tired: 10, sick: 0, ill: null, bugs: [], hurts: [], numb: 0, feet: 0 });
const calm = g => { const real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: 0.2, rain: 0, snow: 0, wind: 1.5, temp: 55, fog: 0 }); };
const game = (seed, kit = ['axe', 'ferro', 'bow', 'pot']) => { const g = new Game({ seed, kit }); calm(g); g.asks = false; return g; };
const pondOf = (g, sort, r = 2500) => g.world.places.around(g.p.x, g.p.z, r).filter(p => p.kind === 'tarn' && p.sort === sort).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0];
const shoreOf = (g, p, a = 0.8, d = 0.6) => { for (let r = 0; r < 90; r += 0.25) { const q = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; if (r > 3 && g.world.bank(q.x, q.z) > d) return q; } };

const only = process.argv[2], part = n => !only || only === n;      // water, wade, ice, ducks, bow, stone, moose, old
// ---------- the water ----------
if (part('water')) {
  const g = game(7), f = {};
  for (const sort of [1, 2, 3]) {
    const p = pondOf(g, sort); let low = 0, n = 0; for (let x = -p.r; x < p.r; x += 1) for (let z = -p.r; z < p.r; z += 1) if (g.world.bank(p.x + x, p.z + z) < 0) { n++; low = Math.min(low, g.world.height(p.x + x, p.z + z)); }
    const s = shoreOf(g, p, 0.8, -1.2), q = water(g, s.x, s.z); go(g, ...Object.values(shoreOf(g, p))); const m = menuFor(g, s, [], [])[0]; f[sort] = q.rich; let said = ''; g.on((t, d) => t === 'say' && (said = d.text)); m.entries.find(e => /Watch the water/.test(e.label)).done();
    console.log(`    size ${sort}: ${n} square metres, ${(-low).toFixed(1)} m deep, fish ${q.rich.toFixed(2)}, "${said}"`); ok(m.title === 'Pond' && q.still, 'its menu says Pond');
    if (sort === 1) m.entries.find(e => /Fill the cooking/.test(e.label)).done();
  }
  ok(f[1] === 0 && f[2] > 0 && f[3] > f[2], 'no fish in a small one, a few in a middling one, most in a large one'); ok(g.stack('pot').foul > 0.05, 'pond water is remembered as water to boil');
}
// ---------- wading ----------
if (part('wade')) {
  const g = game(7), p = pondOf(g, 3), s = shoreOf(g, p); go(g, s.x, s.z); const said = []; g.on((t, d) => t === 'say' && said.push(d.text)); let deep = 0;
  g.input = { x: Math.sign(p.x - s.x) * Math.abs(p.x - s.x), z: p.z - s.z }; const L = Math.hypot(g.input.x, g.input.z); g.input.x /= L; g.input.z /= L; for (let i = 0; i < 1200; i++) { well(g); g.update(S); deep = Math.max(deep, depthAt(g, g.p.x, g.p.z)); } g.input = { x: 0, z: 0 };
  ok(deep > 0.9 && deep < 1.45, `straight in, he stops when it is ${deep.toFixed(2)} m deep`); ok(said.some(t => /over my head|No farther|swimming/.test(t)), 'and says why');
  const far = shoreOf(g, p, 0.8 + Math.PI); go(g, s.x, s.z); g.order({ label: 'Walk here', time: 0, at: far, reach: 0.5, done: () => {} }); let i = 0; for (; i < 9000 && (g.current || g.queue.length); i++) { well(g); g.update(S); }
  const left = Math.hypot(g.p.x - far.x, g.p.z - far.z); console.log(`    told to walk to the far shore: ended ${left.toFixed(0)} m from it, after ${(i * S).toFixed(0)} s`); ok(left < 2, 'he goes round it');
}
// ---------- ice ----------
if (part('ice')) {
  const g = game(7), p = pondOf(g, 2), a = shoreOf(g, p, 0.8, -2.5), w = g.world; let r = null; for (let x = -200; x < 200 && !r; x += 0.5) { const at = w.river(g.p.x + x, g.p.z); if (at.d < -1.7 && w.bank(g.p.x + x, g.p.z) < -1.7) r = { x: g.p.x + x, z: g.p.z }; }
  for (let z = -300; z < 300 && !r; z += 3) for (let x = -200; x < 200 && !r; x += 0.5) if (w.river(g.p.x + x, g.p.z + z).d < -1.9) r = { x: g.p.x + x, z: g.p.z + z };
  for (const ice of [0.01, 0.05, 0.08, 0.3]) { g.season.ice = ice; console.log(`    stream ice ${ice}: midstream ${iceAt(g, r.x, r.z).toFixed(3)}, pond ${iceAt(g, a.x, a.z).toFixed(3)}`); }
  g.season.ice = 0.08; ok(iceAt(g, a.x, a.z) > 0.1 && iceAt(g, r.x, r.z) < 0.05, 'a pond bears him while the stream is still thin');
}
// ---------- ducks ----------
if (part('ducks')) {
  let n = 0, wet = 0, ponds = 0; for (const seed of [7, 11, 42]) { const g = game(seed), all = [...homes(g, g.p.x, g.p.z, 900, 'duck')]; n += all.length; wet += all.filter(h => g.world.still(h.x, h.z) && depthAt(g, h.x, h.z) < 1.4).length; ponds += g.world.places.around(g.p.x, g.p.z, 900).filter(p => p.kind === 'tarn' || p.kind === 'pond').length; }
  ok(n > 5 && n === wet, `${n} flocks on ${ponds} ponds, all on shallow still water`);
  const g = game(7), days = []; for (let d = 0; d < 365; d += 5) { g.t = d * DAY; g.season.ice = 0; if (ducksHere(g)) days.push(d); } console.log(`    here on days ${days[0]} to ${days.filter(d => d < 150).at(-1)}, and again from day ${days.find(d => d > 150)}`); g.t = 60 * DAY; ok(!ducksHere(g) && (g.t = 5 * DAY, ducksHere(g)), 'gone in October, back in spring');
}
const tally = { tries: 0, near: 0, shots: 0, hits: 0, down: 0, got: 0, odd: 0 }, arms = { bow: ['arrow', 6, /arrow/], stone: ['stone', 3, /Throw a stone/] };
for (const arm of ['bow', 'stone'].filter(part)) {
  const T = { ...tally };
  for (let k = +(process.argv[3] || 0); k < +(process.argv[4] || 40); k++) {
    const g = game([7, 11, 42, 5][k % 4]); g.t = 3 * DAY + 8 * 60; g.updateEnv(0); g.body.skills.hunt = 2; const h = [...homes(g, g.p.x, g.p.z, 600, 'duck')][(k >> 2) % 3]; if (!h) continue; g.give(arms[arm][0], arms[arm][1]);
    let s = null; for (let a = 0; a < 6.3 && !s; a += 0.3) for (let r = 12; r < 26; r += 2) { const q = { x: h.x + Math.sin(a + k) * r, z: h.z + Math.cos(a + k) * r }; if (g.world.bank(q.x, q.z) > 1 && !g.obstacles(q.x, q.z, 0.4).length) { s = q; break; } } if (!s) continue;
    go(g, s.x, s.z); g.p.dir = Math.atan2(h.x - s.x, h.z - s.z); g.sees = () => 1; g.shows = () => true; g.update(S); let a = g.beasts.list.find(q => q.kind === 'duck'); if (!a) { a = newOne(g, 'duck', h.x, h.z, { home: h.id, home0: { x: h.x, z: h.z } }); newOne(g, 'duck', h.x + 0.6, h.z, { home: h.id, home0: { x: h.x, z: h.z } }); } a.spotted = true; T.tries++;
    let shot = false; g.on((t, d) => { if (t === 'shot') { shot = true; T.shots++; if (d.hit) T.hits++; } });
    for (let n = 0; n < 3 && !shot; n++) { const l = hunting(g, a), e = l.find(q => !q.why && arms[arm][2].test(q.label)) || l.find(q => !q.why && q.key === 'stalk'); if (!e) break; if (e.shotAt) T.near++; g.order(e); for (let i = 0; i < 1500 && (g.current || g.queue.length); i++) { well(g); g.update(S); if (g.world.bank(g.p.x, g.p.z) < -0.4) T.odd++; } if (!g.beasts.list.includes(a) && !shot) break; }
    for (let i = 0; i < 40; i++) g.update(S);
    const pile = g.things.find(t => t.type === 'pile' && t.items.some(q => q.id === 'duck')); if (pile) { T.down++; if (g.world.bank(pile.x, pile.z) > -0.2) T.got++; } if (shot && g.beasts.hunt) { bad++; console.log('FAILED a duck left a trail on the ground'); }
    for (const q of g.beasts.list.filter(q => q.kind === 'duck' && q.state !== 'flee')) if (g.world.bank(q.x, q.z) > -0.6) { bad++; console.log('FAILED a duck on dry land'); }
  }
  console.log(`    ${arm}:`, JSON.stringify(T)); ok(T.tries > 0 && T.down < Math.max(3, T.tries * 0.7) && T.got === T.down, `with a ${arm} he gets ${T.down} in ${T.tries} tries, and every one drifts in to the bank`); ok(!T.odd, 'he never wades out to stalk one');
}
if (part('ducks')) {
  const g = game(7), h = [...homes(g, g.p.x, g.p.z, 1500, 'duck')][0]; go(g, h.x + 12, h.z); const a = newOne(g, 'duck', h.x, h.z, { home: h.id, home0: h }), b = newOne(g, 'duck', h.x + 1, h.z, { home: h.id, home0: h }); flee(g, a); ok(b.state === 'flee', 'one goes up and they all go up'); let top = 0; for (let i = 0; i < 240; i++) { g.update(S); top = Math.max(top, b.up); } ok(top > 5 && !g.beasts.list.includes(a) && g.beasts.shy[h.id] > g.t + 120, `up to ${top.toFixed(0)} m, away over the trees, and gone for hours`);
}
// ---------- the moose ----------
if (part('moose')) {
  let near = 0, all = 0, days = 0, wade = 0, there = 0; for (let k = 0; k < 10; k++) {
    const g = game(7), p = pondOf(g, 3), s = shoreOf(g, p, 0.8, 8); go(g, s.x, s.z); g.t = 3.5 * DAY; for (let i = 0; i < 40 * 48; i++) { g.t += 30; if (g.t > 45 * DAY) break; days += 30 / DAY; const was = g.beasts.moose; stepBeasts(g, 30); if (!was && g.beasts.moose) { all++; if (Math.hypot(g.beasts.moose.x - p.x, g.beasts.moose.z - p.z) < p.r + 12) near++; } }
    const m = shoreOf(g, p, 0.8, 1.5); g.t = 5 * DAY + 14 * 60; g.beasts.list = []; go(g, m.x + 25, m.z + 25); g.beasts.moose = { id: 77, x: m.x, z: m.z, since: g.t - 10, ends: g.t + 4000, wound: 0, blood: 1, next: g.t + 9999 }; for (let i = 0; i < 1200; i++) { well(g); g.update(S); const a = g.beasts.list.find(a => a.kind === 'moose'); if (a) { there++; if (g.world.bank(a.x, a.z) < -0.4) wade++; } }
  }
  console.log(`    living by a large pond: a moose every ${(days / all).toFixed(0)} days, ${near} of ${all} right at the pond, in the water ${Math.round(100 * wade / there)}% of the time`); ok(days / all > 10 && near > all * 0.4 && wade > 0, 'moose come to a pond, not too often, and wade in it');
}
// ---------- an older run ----------
if (part('old')) { const old = new World(7, {}, 6), s = old.findStart(); ok(!old.places.around(s.x, s.z, 2000).some(p => p.kind === 'tarn'), 'a run begun before keeps the land it had'); let t = 0; for (let i = 0; i < 9; i++) for (const o of old.chunk(i, -i).objects) t = (t * 31 + Math.round(o.x * 100) + Math.round(o.y * 100) + o.kind.length) % 1e9; console.log('    land 6 sum', t); if (process.env.OLD) ok(t === +process.env.OLD, 'to the last tree'); }
console.log(bad ? `${bad} wrong` : 'all good'); process.exit(bad ? 1 : 0);
