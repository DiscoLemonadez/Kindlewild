// Can one person keep a fire going? Gathers wood by hand for an hour, feeds it, and sees how long it lasts. node tools/check-fire.mjs
import { Game } from '../src/game.js';
import { menuFor } from '../src/actions.js';
import { newFire, stepFire, addFuel, flames, lasts, lastWords, life } from '../src/fire.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const burn = load => { const f = newFire(); for (const c of ['sticks', 'sticks']) addFuel(f, c, 0.1); for (const p of f.pieces) p.lit = true; f.coals = 1; f.heat = 6; for (const c of load) addFuel(f, c, 0.12); const said = lasts(f); let t = 0; while (t < 1500 && flames(f) && (f.heat > 2.6 || t < 5)) { stepFire(f, 0.1, { rain: 0, wind: 2 }); t += 0.1; } return [t / 60, said, f.pieces.length]; };
const four = burn(Array(4).fill('sticks')), eight = burn(Array(8).fill('sticks')), split = burn(Array(8).fill('split')), logs = burn([...Array(6).fill('split'), 'round', 'round']);
ok(eight[0] > four[0] * 1.4, `twice the sticks burns longer, not just hotter: ${four[0].toFixed(1)} h, then ${eight[0].toFixed(1)} h`);
ok(split[0] > 5, `eight pieces of split wood last ${split[0].toFixed(1)} h`); ok(logs[2] === 0 && logs[0] > split[0], `whole logs catch and burn through: ${logs[0].toFixed(1)} h`);
ok([four, eight, split, logs].every(b => Math.abs(b[0] - b[1]) < 0.8), 'the menu tells the hours truly');
for (const seed of [7, 1, 42]) for (const kit of [['axe', 'ferro'], ['ferro']]) {
  const g = new Game({ seed, kit }); for (const d of [0, 1]) g.weather.day(d).spells = [];
  const idle = () => { let i = 0; while ((g.current || g.queue.length) && i++ < 90000 && !g.over) g.update(0.1); };
  const x = g.p.x, z = g.p.z, t0 = g.t; let real = 0; const up = g.update.bind(g); g.update = d => { real += d; up(d); };
  // sticks only, carried back on foot in three trips
  for (let trip = 0; trip < 3; trip++) {
    for (const o of [...g.world.near(x, z, 45)].filter(o => ['litter', 'snag', 'spruce'].includes(o.kind) && !o.gone).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z)).slice(0, 4)) { const e = menuFor(g, o, [o], []).flatMap(m => m.entries).find(e => /Gather sticks|Break off (thicker|dead) branches/.test(e.label) && !e.why); if (e) { g.order(e); idle(); } }
    g.order({ label: 'back', time: 0, at: { x, z }, reach: 1.2, done() {} }); idle();
    for (const s of g.pack.filter(s => s.id === 'sticks')) { g.drop('sticks', s.n, s.wet, undefined, x + 1.5, z); s.n = 0; } g.tidy();
  }
  const n = g.things.filter(t => t.type === 'pile').flatMap(t => t.items).filter(s => s.id === 'sticks').reduce((a, s) => a + s.n, 0), mins = g.t - t0;
  const f = g.addThing({ type: 'fire', x, z, fire: { ...newFire(), coals: 2, heat: 6, everLit: true } }); addFuel(f.fire, 'sticks', 0.1); f.fire.pieces[0].lit = true;
  g.p.x = x - 1; g.p.z = z; const e = menuFor(g, f, [], [f]).flatMap(m => m.entries).find(e => /last the night/.test(e.label)); g.order(e); idle();
  ok(lasts(f.fire) > mins / 60 * 5, `forest ${seed}, ${kit.join(' and ')}: ${n} bundles in ${mins.toFixed(0)} game minutes, ${(real / 60).toFixed(1)} real minutes. ${lastWords(f.fire)}`);
}
// A whole real night, with its own wind, asleep beside it.
for (const seed of [7, 1, 42]) {
  const g = new Game({ seed, kit: ['axe'] }); for (const d of [0, 1]) g.weather.day(d).spells = []; g.t = 22 * 60; g.body.tired = 70;
  const f = g.addThing({ type: 'fire', x: g.p.x + 1.2, z: g.p.z, fire: { ...newFire(), coals: 2, heat: 6, everLit: true } }); addFuel(f.fire, 'sticks', 0.1); f.fire.pieces[0].lit = true;
  g.drop('split', 10, 0.12, undefined, g.p.x + 1.5, g.p.z + 1); g.drop('round', 2, 0.15, undefined, g.p.x + 1.5, g.p.z + 1);
  const go = re => { const e = menuFor(g, f, [], [f]).flatMap(m => m.entries).find(e => re.test(e.label)); g.order(e); let i = 0; while ((g.current || g.queue.length) && i++ < 9000) g.update(0.1); }; go(/last the night/);
  const t0 = g.t; let out = 0; while (g.t < t0 + 420 && !g.over) { g.update(0.1); if (!out && f.fire.heat < 2.6 && g.t > t0 + 5) out = g.t - t0; }
  ok(!out && !g.over, `forest ${seed}: still burning after seven hours` + (out ? `, low at ${(out / 60).toFixed(1)} h` : ''));
}
// What a player really lays: bark, a few twigs, then whatever is at hand. Lit, then left alone, in real wind.
const wood = { t: 'twigs', s: 'sticks', w: 'split', r: 'round' };
for (const [load, mins] of [['ts', 35], ['ttss', 50], ['ttssss', 75], ['ttwwww', 120], ['ttsswwww', 150], ['ttsssrr', 180]]) for (const wet of [0.12, 0.25]) {
  const t = Array.from({ length: 40 }, () => { const f = newFire(); addFuel(f, 'tinder', 0.1, true); f.pieces[0].lit = true; for (const c of load) addFuel(f, wood[c], wet); let t = 0; while (t < 900 && flames(f)) { stepFire(f, 0.1, { rain: 0, wind: 3 + 5 * Math.sin(t / 9) }); t += 0.1; } return t; }).sort((a, b) => a - b)[3];
  ok(t > mins, `bark and ${[...load].map(c => wood[c]).join(', ')}, ${wet > 0.2 ? 'damp' : 'dry'}: burns ${t.toFixed(0)} game minutes, ${(t / 16).toFixed(1)} real minutes`);
}
{ // back late: flames gone, coals left. Wood laid on them must catch without tinder.
  const f = newFire(); addFuel(f, 'tinder', 0.1, true); f.pieces[0].lit = true; for (const c of 'ttssss') addFuel(f, wood[c], 0.15); let heard = 0, t = 0;
  const go = m => { for (let i = 0; i < m * 10; i++) { stepFire(f, 0.1, { rain: 0, wind: 2 }); t += 0.1; if (!heard && t > 30 && life(f) < 0.9) heard = t; } };
  while (flames(f)) go(0.1); ok(heard && t - heard > 8, `it sounds and looks low ${(t - heard).toFixed(0)} game minutes before the flames go`);
  go(40); for (const c of 'tts') addFuel(f, wood[c], 0.2); go(12); ok(flames(f), 'forty minutes after the flames, twigs and sticks on the coals still catch');
}
// The evening Zack lost: fire lit near sunset, a walk for water, the pot boiled, then an hour on a lean-to.
for (const seed of [7, 1, 42, 5, 11, 23]) {
  const g = new Game({ seed, kit: ['axe', 'ferro'] }); g.t = 19.5 * 60; const f = g.addThing({ type: 'fire', x: g.p.x + 1.2, z: g.p.z, fire: newFire() }).fire;
  addFuel(f, 'tinder', 0.1, true); f.pieces[0].lit = true; for (const c of 'ttssss') addFuel(f, wood[c], 0.2);
  const run = m => { const e = g.t + m; while (g.t < e && !g.over) g.update(0.1); }; g.p.x -= 60; run(25); const back = f.heat; for (let i = 0; i < 2; i++) addFuel(f, 'split', 0.15); g.p.x += 60; run(9); const pot = f.heat; run(60);
  ok(back > 3.5 && pot > 3.5 && flames(f), `forest ${seed}: water fetched (heat ${back.toFixed(1)}), pot boiled (${pot.toFixed(1)}), lean-to built (${f.heat.toFixed(1)}), still burning`);
}
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
