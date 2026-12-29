// The plane that comes back: where, when, in every season, and what comes of meeting it, missing it and sending it away. node tools/check-pickup.mjs [land]
import { Game } from '../src/game.js'; import { STARTS, dateOf } from '../src/starts.js'; import { menuFor, selfMenu } from '../src/actions.js'; import { diary } from '../src/diary.js';
import { DAYS, door, landing, lying, note, onPlane, planeThing, promise, remindSelf, stayOn } from '../src/pickup.js'; import { findPath } from '../src/path.js'; import { iceAt } from '../src/season.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); }, copy = q => JSON.parse(JSON.stringify(q)), KIT = ['axe', 'ferro', 'tarp'];
const well = g => { Object.assign(g.body, { core: 37, quick: 1300, thirst: 0.2, tired: 20, mood: 70, dead: null, sick: 0, fever: 0, bugs: [] }); g.over = null; g.plight = null; };
const begin = (start, seed = 7) => { const g = new Game({ seed, kit: KIT, start }), said = []; g.on((t, d) => { if (t === 'say') said.push(d.text); if (t === 'plane') said.push('*' + d); }); g.said_ = said; landing(g); return g; };
// The days go by with nothing done, and he is kept well. Then on in small steps.
const until = (g, day, hour) => { while (g.day < day || (g.day === day && g.hour < hour)) { const left = (day - g.day) * 1440 + (hour - g.hour) * 60; if (left > 60) { g.t += 14; g.updateEnv(0); } g.update(0.25); well(g); if (g.lying && !g.asleep) g.getUp(); } };
const run = (g, stop, most = 2000) => { const e = g.t + most; while (!stop() && g.t < e && !g.over) { g.update(0.25); if (!g.over) well(g); } };

console.log('--- where it lands');
let slow = 0, extra = 0; const far = [], tries = process.argv[2] === 'land' ? 60 : 12;
for (const { id } of STARTS) { let across = 0, stuck = 0; for (let seed = 1; seed <= tries; seed++) {
  const g = new Game({ seed, kit: KIT, start: id }), t = performance.now(), p = landing(g), w = g.world; slow = Math.max(slow, performance.now() - t); far.push(Math.hypot(p.edge.x - g.p.x, p.edge.z - g.p.z)); extra = Math.max(extra, far.at(-1) - w.places.edge(w.lake, g.p.x, g.p.z));
  const side = (x, z) => Math.sign(x - w.riverCentre(w.lake.k, z)); if (side(p.edge.x, p.edge.z) !== side(g.p.x, g.p.z)) across++;
  if (seed <= 4) { g.asks = null; let there = 0; for (let k = 0; k < 12 && !there; k++) { g.order({ label: 'Walking', time: 0, at: door(g), reach: 1.5, done() { there = 1; } }); run(g, () => there || !g.current, 900); } if (!there) { stuck++; console.log('     stuck', id, seed, g.log.slice(-4).map(q => q.text).join(' | '), g.stats.walked.toFixed(0), JSON.stringify([g.p.x, g.p.z, p.edge]), Math.hypot(g.p.x - p.edge.x, g.p.z - p.edge.z).toFixed(0), 'm away'); } }
} ok(!across, `${id}: always on his side of the river, ${tries} lands`); ok(!stuck, `${id}: he can walk there from where he came in`); }
far.sort((a, b) => a - b); ok(far.at(-1) < 1700, `${far[0].toFixed(0)} to ${far.at(-1).toFixed(0)} m from the start, half within ${far[far.length >> 1].toFixed(0)}; at most ${extra.toFixed(0)} m more than the nearest shore; found in ${slow.toFixed(0)} ms at most`);

for (const { id } of STARTS) {
  console.log(`--- ${id}`); let g = begin(id); const p = g.pickup; console.log('    ', promise(g)); remindSelf(g); console.log('    ', g.said_.at(-1)); console.log('    ', note(g));
  ok(selfMenu(g).entries.some(e => /plane come in/.test(e.label)), 'he can ask himself which way it comes in'); g.first('fire', ''); ok(/comes back on day thirty/.test(diary(g)[0].text[0]), 'his first page has it');
  until(g, DAYS - 1, 20); ok(!p.state && g.said_.some(t => /One more night|comes tomorrow/.test(t)), 'he thinks of it the evening before'); until(g, DAYS, 8); ok(/today/.test(note(g)), note(g));
  const s = copy(g.serialize()); ok(s.state.pickup.comes === p.comes, 'saved'); const wake = begin(id); Object.assign(wake, { pickup: null });
  const again = () => { const h = new Game({ save: copy(s) }), said = []; h.on((t, d) => { if (t === 'say') said.push(d.text); if (t === 'plane') said.push('*' + d); if (['board', 'stay'].includes(t)) said.push('*' + t); }); h.said_ = said; return h; };
  // Caught.
  g = again(); run(g, () => g.pickup.state); const at = g.hour; ok(at >= 12 && at < 15.6 && g.said_.includes('*comes') && g.said_.some(t => /An engine/.test(t)), `heard at ${at.toFixed(1)} on ${dateOf(g.t)}, on ${g.pickup.feet}, light ${g.env.light.toFixed(2)}, ice ${iceAt(g, g.pickup.at.x, g.pickup.at.z).toFixed(2)}: ${g.said_.at(-1)}`);
  ok(g.pickup.feet === (id === 'winter' ? 'skis' : 'floats') && (g.pickup.feet === 'skis' ? iceAt(g, g.pickup.at.x, g.pickup.at.z) > 0.3 : iceAt(g, g.pickup.at.x, g.pickup.at.z) < 0.01), 'and the lake is fit for it'); ok(!lying(g), 'not at the shore yet'); run(g, () => lying(g), 60); const T = planeThing(g); ok(T && onPlane(g, T.x, T.z), 'then it lies there');
  const m = menuFor(g, { x: T.x, z: T.z }, [], [T], true, [])[0]; ok(m.title === 'The plane' && m.entries.length === 2, m.entries.map(e => e.label).join(', '));
  const from = g.t; g.order({ ...m.entries[0] }); run(g, () => g.said_.includes('*board'), 900); ok(g.said_.includes('*board'), `from where he came in he walks up and is asked, ${(g.t - from).toFixed(0)} minutes later, ${((g.pickup.goes - g.t) / 60).toFixed(1)} hours before it goes`); g.end('plane'); ok(g.over.cause === 'plane' && diary(g).at(-1).text.length, 'and it ends the run: ' + diary(g).at(-1).text.join(' '));
  // Missed, far off.
  g = again(); run(g, () => g.pickup.state === 'gone'); ok(g.pickup.why === 'missed' && !g.over && !lying(g) && !note(g), `missed at ${g.hour.toFixed(1)}, light ${g.env.light.toFixed(2)}: ${g.said_.at(-1)}`); ok(!selfMenu(g).entries.some(e => /plane come in/.test(e.label)), 'nothing more is said of it'); until(g, DAYS + 3, 9); ok(!g.over && g.said_.filter(t => t[0] === '*').length === 2, 'the run goes on, and it does not come again'); console.log('    ', diary(g).find(q => q.day === DAYS).text.join(' '));
  // Sent away.
  g = again(); run(g, () => lying(g)); Object.assign(g.p, door(g)); g.order({ ...menuFor(g, T, [], [T], true, [])[0].entries[1] }); run(g, () => g.said_.includes('*stay'), 60); stayOn(g); ok(g.pickup.why === 'stayed' && !g.over && g.said_.at(-1).length > 5, 'sent away: ' + g.said_.at(-1)); const h = new Game({ save: copy(g.serialize()) }); ok(h.pickup.state === 'gone', 'and it stays gone after a save');
  // Asleep, out cold, and close by when the light goes.
  g = again(); run(g, () => g.t > p.comes - 5); g.lieDown(null); g.sleep({ nap: g.t + 300 }); run(g, () => g.pickup.state); ok(!g.asleep, 'the engine wakes him'); if (g.lying) g.getUp();
  // A limb coming down beside him wakes even a man out cold, and then he may well hear it. That is chance, so such a go is done over.
  for (let k = 0; k < 6; k++) { g = again(); run(g, () => g.t > p.comes - 5); g.lieDown(null); g.sleep({ out: g.t + 1400 }); run(g, () => g.pickup.state === 'gone' || !g.asleep); if (g.asleep) break; console.log('     woken by something else:', g.said_.at(-1)); }
  ok(g.asleep && !g.said_.some(t => /my plane|opening up/.test(t)), 'out cold, he hears none of it' + (g.asleep ? '' : ', but he woke') + ': ' + g.said_.join(' | ')); g.wake(''); g.getUp(); run(g, () => false, 2); ok(g.said_.some(t => /been and gone/.test(t)), 'and finds out later');
  g = again(); run(g, () => lying(g)); g.t = p.goes - 5; Object.assign(g.p, door(g)); g.p.x -= p.out.x * 60; g.p.z -= p.out.z * 60; run(g, () => g.t > p.goes + 3); ok(lying(g) && g.said_.some(t => /holding on/.test(t)), 'it waits a little for a man it can see'); run(g, () => g.pickup.state === 'gone', 60); ok(g.pickup.state === 'gone', 'but not for ever');
}
console.log('--- older runs'); { const g = begin('fall'); const s = copy(g.serialize()); delete s.state.pickup; const h = new Game({ save: s }); until(h, DAYS + 1, 9); ok(!h.pickup && !h.over && !note(h) && !/day thirty/.test(diary(h)[0].text.join()), 'a run from before has no plane, and runs as it did'); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
