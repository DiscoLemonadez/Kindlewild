// The live half of check-moments: how often they come, meetings with animals that are really there, and saving. It is loaded by check-moments.mjs.
import { MOST, choose, note, spotEntries, today } from '../src/moments.js'; import { meet, heardMoose } from '../src/encounter.js'; import { newOne } from '../src/animals.js'; import { hunting, beastMenu } from '../src/hunt.js'; import { ITEMS } from '../src/items.js'; import { Game } from '../src/game.js';
const { ok, well } = globalThis.TOOLS, part = process.argv[2], S = 1 / 30, R = n => Math.floor(Math.random() * n);
const say = (g, i) => { const q = g.moment.scene.choices[i]; choose(g, i); return q; };
const run = g => { let n = 0; while (g.moment && !g.moment.scene && n++ < 20000 && !g.over) g.update(S); return n < 20000; };
// What something is worth once it is cleaned, in kcal.
const worth = id => { const q = ITEMS[id]; return id === 'legbone' ? 250 : q.kcal || (q.kill ? q.kill[1] * (ITEMS[q.kill[0]].kcal || 0) : 0); };
const larder = g => g.pack.reduce((s, q) => s + q.n * worth(q.id), 0);
// Days of walking and working in the woods. hungry: he always takes the answer that could feed him, which is the most these can ever bring in.
// node tools/check-moments.mjs pace [hungry] [first seed]
if (!part || part === 'pace') {
  const perDay = [], ids = {}, meals = [], hungry = process.argv[3] === 'hungry', from = +process.argv[4] || 3; let hung = 0, dead = 0, bad = 0;
  const feeds = q => /give\('(fish|grayling|hare|grouse|squirrel|meat|berries|hips|cranberries|legbone|grubs)'|c\.eat\((\d{2,})/.test(String(q.then) + String(q.yes && (q.yes.do || JSON.stringify(q.yes))));
  const best = l => { const at = f => l.findIndex(f); return [at(q => /pick it up/.test(q.label)), at(q => q.job && q.job.shotAt), at(feeds), at(q => /Follow|Go after|track it/.test(q.label)), at(q => /closer|Stalk/.test(q.label))].find(i => i >= 0); };
  for (const [k, start] of ['fall', 'summer', 'winter', 'spring'].entries()) {
    const g = new Game({ seed: from + k * 4, start, kit: ['axe', 'ferro', 'pot', 'bow', 'knife'] }); g.asks = () => true; const count = {}, got = {}; for (let d = g.day; d < g.day + 14; d++) count[d] = got[d] = 0;
    const first = g.day, end = g.t + 11 * 1440; let steps = 0, last = null, had = 0;
    while (g.t < end && !g.over && steps++ < 6e5) {
      if (g.moment) { const m = g.moment; if (m !== last) { last = m; ids[m.title] = (ids[m.title] || 0) + 1; had = larder(g); m.gut = g.body.eaten; } if (m.scene) { const n = today(g); count[g.day] = Math.max(count[g.day], n); if (n > MOST) bad++; const i = hungry ? best(m.scene.choices) : undefined, turns = m.turns = (m.turns || 0) + 1; say(g, i === undefined || turns > 25 ? hungry ? m.scene.choices.length - 1 : R(m.scene.choices.length) : i); } if (!run(g)) hung++;
        if (!g.moment) { const v = Math.max(0, larder(g) - had + Math.max(0, g.body.eaten - m.gut)); got[g.day] += v; for (const q of [...g.pack]) if (worth(q.id)) g.take(q.id, q.n); g.give('arrow', 1); } continue; }
      if (!g.current && !g.queue.length) { well(g); g.body.tired = 20; const h = g.hour; if (h > 22 || h < 6) g.t += 20; const a = Math.random() * 6.3, x = g.p.x + Math.sin(a) * 14, z = g.p.z + Math.cos(a) * 14; if (g.world.bank(x, z) > 1) g.order({ label: 'Walking', time: R(2) * 25, met: 2, at: { x, z }, reach: 1, pose: 'look', done() {} }); }
      g.body.core = Math.max(36.6, g.body.core); g.update(0.1);
    }
    if (g.over) dead++; for (let d = first + 1; d < first + 11; d++) { perDay.push(count[d]); meals.push(Math.round(got[d]));  }
  }
  const mean = l => l.reduce((s, n) => s + n, 0) / l.length;
  ok(!hung, 'every one that opens ends'); ok(!bad && Math.max(...perDay) <= MOST, `never more than the most in a day: ${perDay.join(' ')}`); ok(!dead, 'none of them ended a run');
  ok(mean(perDay) > 1.2 && mean(perDay) < 2.7, `about ${mean(perDay).toFixed(2)} a day for a man who is out and about`); ok(mean(meals) < 350, `${hungry ? 'always going for the food' : 'answering at random'}, they bring in ${Math.round(mean(meals))} kcal a day of the 3,300 or so he burns: ${meals.join(' ')}`); console.log('   ', Object.entries(ids).map(([k, n]) => `${k} ${n}`).join(', '));
}
const field = (kit = ['axe', 'ferro', 'pot', 'bow']) => { const g = new Game({ seed: 7, start: 'fall', kit }); g.t = Math.floor(g.t / 1440) * 1440 + 14 * 60; let best = null; for (let r = 4; r < 90; r += 4) for (let a = 0; a < 6.3; a += 0.5) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r, o = g.world.open(x, z); if (g.world.bank(x, z) > 9 && (!best || o > best.o)) best = { x, z, o }; } g.p.x = best.x; g.p.z = best.z; g._cover = null; const w = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...w(t), rain: 0, fog: 0, wind: 2, cloud: 0.3 }); g.beasts.list = []; g._wild = { scan: 9e9, first: false, quiet: 0, x: g.p.x, z: g.p.z }; well(g); g.updateEnv(0); g.asks = () => true; g.give('stone', 3); return g; };
const put = (g, kind, d) => { const x = g.p.x + d, z = g.p.z, a = newOne(g, kind, x, z, { home: 'x', home0: { x, z }, state: 'feed', spotted: true }); g.beasts.list = [a]; if (kind === 'moose') g.beasts.moose = { id: a.id, x, z, since: g.t, ends: g.t + 9000, wound: 0, blood: 1, next: 9e9, seen: 1 }; return a; };
if (!part || part === 'animals') {
  const ends = {}; let hung = 0, broken = 0;
  for (const kind of ['grouse', 'hare', 'squirrel', 'fox', 'marten', 'wolverine', 'jay', 'moose']) { ends[kind] = { got: 0, n: 0, most: 0 };
    for (let k = 0; k < 40; k++) { const g = field(); const a = put(g, kind, kind === 'moose' ? 22 : 6 + R(6)); const had = g.count(kind); if (!meet(g, a)) { broken++; continue; } let turns = 0; ends[kind].n++;
      while (g.moment && turns++ < 30 && !g.over) { if (g.moment.scene) { const sc = g.moment.scene; if (!sc.text && !sc.kept || sc.choices.some(c => !c.label) || /undefined|NaN|\[object|null/.test(sc.text + sc.choices.map(c => c.label))) { broken++; console.log('broken', kind, JSON.stringify(sc.text), sc.choices.map(c => c.label)); } say(g, R(sc.choices.length)); } if (!run(g)) hung++; }
      if (turns >= 30) hung++; ends[kind].most = Math.max(ends[kind].most, turns); if (g.count(kind) > had) ends[kind].got++; } }
  ok(!hung, 'meeting an animal always comes to an end'); ok(!broken, 'and every card has words and answers'); console.log('   ', JSON.stringify(ends));
  // Someone who shoots, follows and fetches brings something home.
  { let won = 0; for (let k = 0; k < 40; k++) { const g = field(), a = put(g, 'grouse', 6), had = g.count('grouse'); meet(g, a); let n = 0; while (g.moment && n++ < 20) { if (g.moment.scene) { const l = g.moment.scene.choices, at = f => l.findIndex(f), i = [at(q => /pick it up/.test(q.label)), at(q => q.job && q.job.shotAt), at(q => /Follow|Go after/.test(q.label))].find(i => i >= 0); say(g, i ?? l.length - 1); } run(g); } if (g.count('grouse') > had) won++; } ok(won > 6 && won < 38, `with a bow and patience, a grouse in the bag ${won} times in 40`); }
  // Both ways: the right-click list is whole, and has the same odds as the card.
  { const g = field(['axe', 'ferro', 'pot']), a = put(g, 'grouse', 5), l = beastMenu(g, a).entries; ok(l.some(e => /stone/i.test(e.label) && !e.why) && l.some(e => /Watch/.test(e.label)), 'right-click still offers a throw: ' + l.filter(e => !e.why).map(e => e.label).join(', '));
    const shot = hunting(g, a).find(q => q.shotAt && !q.why); meet(g, a); const c = g.moment.scene.choices.find(q => q.label === shot.label); ok(c && c.note === shot.note, `the same odds either way: ${shot.note}`);
    const job = hunting(g, a).find(q => q.shotAt && !q.why); const i = g.moment.scene.choices.findIndex(q => /Keep still/.test(q.label)); say(g, i); g.update(S); g.order({ ...job }); g.update(S); ok(!g.moment, 'a shot from the menu ends the card'); let n = 0; while (g.current && n++ < 5000) g.update(S); ok(n < 5000 && !(g.moment && g.moment.scene && g.moment.job === job), 'and the shot is taken once'); }
  { const g = field(); put(g, 'grouse', 9); const slow = hunting(g, g.beasts.list[0]).find(q => q.key === 'stalk'); g.order(slow); g.update(S); g.sighting = { a: g.beasts.list[0], t: g.t }; for (let i = 0; i < 20; i++) g.update(S); ok(!g.moment, 'no card about an animal he is already after'); }
  // A moose far off: really there, and its trail leads to it.
  { let opened = 0, trail = 0, met = 0; for (let k = 0; k < 30; k++) { const g = field(); g.beasts.moose = { id: g.beasts.next++, x: g.p.x + 90, z: g.p.z + 20, since: g.t, ends: g.t + 9000, wound: 0, blood: 1, next: 9e9 }; g.called = { t: g.t, x: g.p.x + 90, z: g.p.z + 20 }; if (!heardMoose(g)) continue; opened++; say(g, 0); run(g); if (g.beasts.hunt) trail++; let n = 0; while (g.moment && n++ < 25) { if (g.moment.scene) say(g, 0); run(g); if (g.beasts.hunt && g.beasts.hunt.close) { met++; break; } } } ok(opened > 10 && trail > 3 && met > 0, `a moose heard far off: ${opened} asked, ${trail} found the trail, ${met} came up to it`); }
}
if (!part || part === 'animals') {
  const g = field(); note(g, 'pool', 'The pool with the big fish'); g.tales.n = 3; g.tales.day = g.day; const h = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }); ok(h.tales.n === 3 && h.tales.spots.length === 1, 'the count and the remembered places are saved'); g.p.x += 30; ok(spotEntries(g).some(e => e.label === 'The pool with the big fish' && !e.why), 'and he can go back to one');
  const old = g.serialize(); delete old.tales; let fine = true; try { const o = new Game({ save: JSON.parse(JSON.stringify(old)) }); o.asks = () => true; for (let i = 0; i < 50; i++) o.update(S); } catch (e) { fine = e.message; } ok(fine === true, `a run saved before this still opens ${fine === true ? '' : fine}`);
  const q = new Game({ seed: 7, start: 'fall', kit: ['axe'] }); for (let i = 0; i < 3000; i++) q.update(0.1); ok(!q.moment, 'nothing is asked when no one can answer');
}
