// Finding the way: when he is sure, when he is lost, and that marks, the sky and the map do what they say. node tools/check-nav.mjs
import { Game } from '../src/game.js'; import { World } from '../src/world.js'; import { Weather } from '../src/weather.js'; import { menuFor, selfMenu, itemMenu, makeEntries } from '../src/actions.js';
import { newFire } from '../src/fire.js'; import * as N from '../src/nav.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const SKY = { temp: 50, rain: 0, snow: 0, coming: 0, cloud: 0.2, wind: 2, from: 0, fog: 0 }, idle = g => { let i = 0; while ((g.current || g.queue.length) && i++ < 40000 && !g.over) g.update(0.1); };
const game = (hour, sky = {}, land, moon = 0) => {
  const g = new Game({ seed: 7, kit: ['axe', 'ferro', 'tarp'] }); if (land) { const s = g.serialize(); s.land = land; delete s.state.nav; const h = new Game({ save: s }); return set(h, hour, sky, moon); } return set(g, hour, sky, moon);
};
const set = (g, hour, sky, moon) => { g.t = hour * 60; g.weather.at = () => ({ ...SKY, ...sky }); const m = g.weather.moon.bind(g.weather); g.weather.moon = t => ({ ...m(t), light: moon }); g.updateEnv(0); return g; };
// Walks away from camp in one direction, round what is in the way, for so many game minutes.
const well = g => Object.assign(g.body, { core: 37, quick: 1500, thirst: 0, breath: 100, tired: 10, mood: 70 });
const walk = (g, min, a, each) => { const end = g.t + min; let from = [g.p.x, g.p.z], n = 0, turn = 0; while (g.t < end && !g.over) { well(g); if (++n % 30 === 0) { turn = Math.hypot(g.p.x - from[0], g.p.z - from[1]) < 1.5 ? turn + 1 : 0; from = [g.p.x, g.p.z]; } g.input = { x: Math.sin(a + turn), z: Math.cos(a + turn) }; g.update(0.1); each && each(g); } g.input = { x: 0, z: 0 }; };
// Sets him down on land he does not know, well away from camp, water and marks.
const away = g => { for (let r = 300; r < 900; r += 20) for (let a = 0; a < 6.2; a += 0.4) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r; if (g.world.bank(x, z) > 70 && g.world.open(x, z) < 0.3) { g.p.x = x; g.p.z = z; g._cover = null; g.updateEnv(0); return; } } };

// ---------- balance ----------
const run = (name, hour, sky, min, land, moon) => { const low = [], end = []; for (let k = 0; k < 6; k++) { const g = game(hour, sky, land, moon); away(g); let m = 1; walk(g, min, k * 1.05, () => (m = Math.min(m, g.nav.sure))); low.push(m); end.push(g.nav.sure); } const mid = l => l.sort((a, b) => a - b)[3]; console.log(`     ${name}: lowest ${low[0].toFixed(2)}, usually ${mid(low).toFixed(2)}, at the end ${mid(end).toFixed(2)}`); return { low: low[0], mid: mid(low) }; };
ok(run('3 hours, clear day', 11, {}, 180).low > 0.6, 'a clear day never leaves him unsure');
ok(run('3 hours, grey day', 11, { cloud: 1 }, 180).low > 0.6, 'nor does a grey one');
{ const q = run('12 minutes, black night', 24.5, { cloud: 1 }, 12); ok(q.low > 0.5, 'a few minutes in the dark do no harm'); }
{ const q = run('25 minutes, black night', 24.5, { cloud: 1 }, 25); ok(q.mid < 0.6 && q.low > 0.2, 'twenty-five in the dark, and he is unsure'); }
ok(run('45 minutes, black night', 24.5, { cloud: 1 }, 45).mid < N.LOST_AT, 'three quarters of an hour, and he is lost');
ok(run('60 minutes, full moon', 24.5, {}, 60, 0, 1).low > 0.4, 'a bright moon keeps him from getting lost');
ok(run('45 minutes, thick fog', 8, { fog: 0.9 }, 45).mid < 0.6, 'fog does it too');
ok(run('45 minutes, light fog', 8, { fog: 0.3 }, 45).low > 0.6, 'thin fog does not');
ok(run('60 minutes, heavy snow', 12, { snow: 1.8, temp: 20, cloud: 1 }, 60).mid < 0.6, 'and heavy snow');
ok(run('25 minutes, black night, old land', 24.5, { cloud: 1 }, 25, 2).mid < 0.6, 'the same on land from before');
{ const g = game(24.5, { cloud: 1 }), s = { x: g.p.x, z: g.p.z }; let low = 1; for (let k = 0; k < 40; k++) { walk(g, 2, Math.atan2(s.x - g.p.x, s.z - g.p.z) + (k % 5) * 0.5, () => (low = Math.min(low, g.nav.sure))); } ok(low > 0.6, `eighty minutes of chores round camp in the dark: never below ${low.toFixed(2)}`); }
{ const g = game(24.5, { cloud: 1 }); away(g); walk(g, 30, 1); const a = g.nav.sure; g.t += 0; for (let i = 0; i < 300; i++) g.update(0.1); ok(Math.abs(g.nav.sure - a) < 0.02, 'standing still, it gets no worse'); }

// ---------- what being lost does, and what helps ----------
{ const g = game(24.5, { cloud: 1 }); away(g); const said = []; g.on((t, d) => t === 'say' && said.push(d.text)); walk(g, 60, 0.5);
  ok(N.word(g).word === 'Lost' && Math.hypot(...g.nav.err) > 5, `lost, and ${Math.round(Math.hypot(...g.nav.err))} m off in his own mind`); ok(said.some(t => /lost|where I am|familiar|Find water/.test(t)), 'and he says so');
  let most = 0; for (let i = 0; i < 400; i++) { g.stats.walked += 1; const [x, z] = N.veer(g, 0, 1, 100); most = Math.max(most, Math.abs(Math.atan2(x, z))); } ok(most > 0.15 && most < 0.47, `his line bends by up to ${Math.round(most * 57)} degrees`);
  g.weather.at = () => ({ ...SKY }); g.t = 36 * 60; g.updateEnv(0); const was = g.nav.sure, e = menuFor(g, g.p, [], []).at(-1).entries.find(q => q.label === 'Check the sky'); g.order(e); idle(g); ok(g.nav.sure > was + 0.25, `the sun helps: ${was.toFixed(2)} to ${g.nav.sure.toFixed(2)}`);
  walk(g, 90, 0.5); ok(g.nav.sure > 0.75, 'and by daylight he finds himself again'); }
{ const g = game(13), h = N.home(g); ok(!h.camp && selfMenu(g).entries.some(e => e.label === 'Which way is camp?'), 'with no camp yet, home is where he came in');
  g.addThing({ type: 'hut', x: g.p.x, z: g.p.z + 100, rot: 0, ribs: 1, debris: 8, bed: 1 }); ok(N.home(g).camp && /south/.test(N.wayHome(g)), `sure of it: ${N.wayHome(g)}`);
  g.nav.sure = 0.5; const near = []; for (let i = 0; i < 40; i++) { g.t += 45; near.push(Math.cos(N.guess(g, N.home(g)).a)); } g.nav.sure = 0.05; const wild = []; for (let i = 0; i < 40; i++) { g.t += 45; wild.push(Math.cos(N.guess(g, N.home(g)).a)); } ok(near.every(c => c > 0.9) && wild.some(c => c < 0.2), 'unsure he points nearly right, lost he may point anywhere'); }

// ---------- marks ----------
for (const land of [4, 2, 1]) {
  const g = game(13, {}, land), o = [...g.world.near(g.p.x, g.p.z, 40)].find(o => o.kind === 'spruce' && !o.gone); g.p.x = o.x + 1; g.p.z = o.z; const line = () => menuFor(g, o, [o], g.things.filter(t => t.type === 'blaze')).flatMap(m => m.entries.map(e => ({ ...e, title: m.title })));
  g.order(line().find(e => e.label === 'Cut a blaze')); idle(g); const b = g.things.find(t => t.type === 'blaze'); ok(b && !line().some(e => e.label === 'Cut a blaze'), `land ${land}: a blaze is cut, once`);
  g.nav.sure = 0.2; g.order(line().find(e => /Which way/.test(e.label) && e.title === 'Blazed tree')); idle(g); ok(g.nav.sure > 0.75, 'reading it sets him right');
  const again = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }); ok(again.things.some(t => t.type === 'blaze') && again.nav.sure > 0.7, 'it is saved with the run');
  g.world.change(o, { gone: true }); g.untie(o.id); ok(!g.things.some(t => t.type === 'blaze'), 'and goes when the tree does');
}
{ const g = game(24.5, { cloud: 1 }); g.addThing({ type: 'cairn', x: g.p.x + 60, z: g.p.z }); g.nav.start = [9999, 9999]; g.nav.sure = 0.1; const m = menuFor(g, g.p, [], g.things)[0]; ok(m.title === 'Cairn' && m.entries.some(e => /Which way/.test(e.label)), 'stones can be asked too'); }
{ const g = game(13); g.nav.sure = 0.2; g.addThing({ type: 'cairn', x: g.p.x, z: g.p.z }); const t = g.things[0], e = []; N.markMenu(g, t, t, e, () => {}); e[0].done(); ok(t.astray && g.nav.sure < 0.3, 'a mark made while lost is no help'); }

// ---------- the map ----------
{ const g = game(13); const map = () => itemMenu(g, g.stack('map')).entries, make = () => makeEntries(g).find(e => e.label === 'Bark map');
  ok(/bark/.test(make().why), `without bark: ${make().why}`); g.give('bark', 1, 0.05); ok(/charcoal/.test(make().why), `without charcoal: ${make().why}`);
  const f = g.addThing({ type: 'fire', x: g.p.x + 1, z: g.p.z, fire: { ...newFire(), everLit: true } }), pick = menuFor(g, f, [], [f])[0].entries.find(e => /charcoal/.test(e.label)); g.order(pick); idle(g); ok(g.count('charcoal') === 2, 'charcoal from a dead fire');
  walk(g, 25, 2); g.order(make()); idle(g); const s = g.stack('map'), c = N.chartOf(g, s); ok(c && c.lines.flat().length > 4 && c.camp, `a map with ${c.lines.flat().length / 2} points walked and camp on it`); ok(/Everything/.test(map().find(e => e.label === 'Add to the map').why), 'nothing new to add yet');
  const before = c.lines.flat().length; g.t = 13 * 60; walk(g, 40, 2); ok(c.lines.flat().length === before, 'it does not draw itself'); g.t = 13 * 60; g.updateEnv(0); g.give('charcoal', 4); const add = map().find(e => e.label === 'Add to the map'); ok(!add.why, 'then there is'); g.order(add); idle(g); ok(c.lines.flat().length > before, 'drawn in by hand');
  ok(!/\d/.test(N.whereWords(g, c)), N.whereWords(g, c)); g.nav.sure = 0.1; ok(/can’t find/.test(N.whereWords(g, c)) && /lost/.test(N.addToMap(g, s).why), 'lost, the map cannot be read or drawn on');
  g.nav.sure = 1; g.t = 24.5 * 60; g.weather.at = () => ({ ...SKY, cloud: 1 }); for (const t of g.things) g.removeThing(t); g.updateEnv(0); ok(/dark/.test(N.addToMap(g, s).why), 'nor in the dark');
  const again = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }); ok(N.chartOf(again).lines.flat().length === c.lines.flat().length, 'the map is saved with the run'); }
if (new World(7).places) { const g = game(13), p = g.world.places.around(g.p.x, g.p.z, 700).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0]; const c = { lines: [], water: {}, places: {}, marks: [], upTo: 0 }; N.drawOn(g, c); ok(!c.places[p.id], 'a place he has not seen is not on it'); g.p.x = p.x + p.r + 6; g.p.z = p.z; g._cover = null; g.updateEnv(0); walk(g, 2, 0); N.drawOn(g, c); ok(c.places[p.id], `having stood by it, it is: ${N.whereWords(g, { ...c, camp: null, marks: [] })}`); }

// ---------- a long run ----------
{ const g = game(8); for (let i = 0; i < 40; i++) { g.t = (24 * i + 8) * 60; walk(g, 120, hash(i) * 6.28); } const s = JSON.stringify(g.serialize().state.nav).length; ok(s < 90000, `forty long walks take ${Math.round(s / 1024)} KB of the save`); }
function hash(i) { const s = Math.sin(i * 78.233) * 43758.5453; return s - Math.floor(s); }
{ let days = 0, n = 0, noon = 0, bare = 0; for (let seed = 1; seed <= 12; seed++) { const w = new Weather(seed), old = new Weather(seed); for (let d = 0; d < 60; d++) { n++; let f = 0; for (let h = 0; h < 24; h += 0.5) { const q = w.at((d * 24 + h) * 60); f = Math.max(f, q.fog); if (h > 13) noon = Math.max(noon, q.fog); } if (f > 0.35) days++; } bare += w.days.length === old.days.length ? 1 : 0; } ok(days / n > 0.08 && days / n < 0.35 && noon === 0, `fog on ${Math.round(days / n * 100)}% of mornings, never after midday`); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
