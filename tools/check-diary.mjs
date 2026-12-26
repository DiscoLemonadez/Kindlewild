// The pages he writes: short, long, quiet and broken-off runs, and saves from before he wrote anything. node tools/check-diary.mjs [print]
import { Game } from '../src/game.js'; import { diary, entry } from '../src/diary.js'; import { remember, built, stepJournal, FIRST, BUILT } from '../src/journal.js'; import { selfMenu } from '../src/actions.js'; import { ITEMS } from '../src/items.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); }, copy = x => JSON.parse(JSON.stringify(x)), show = g => { if (process.argv[2]) for (const q of diary(g)) console.log(`\n  Day ${q.day}, ${q.date}\n  ${q.text.join('\n  ')}`); };
const begin = (seed, start) => new Game({ seed, start, kit: ['axe', 'ferro', 'tarp'] }), sound = t => t.length && !/undefined|NaN|null|#|\bI I\b|\.\.|  |[a-z]\s*$/.test(t);
const all = g => diary(g).flatMap(q => q.text);

{ const g = begin(7); g.first('fire', ''); built(g, { type: 'tarp' }); built(g, { type: 'bed' }); built(g, { type: 'line' }); remember(g, 'close', 'cut'); g.body.burned += 3000; while (g.day < 2 && !g.over) g.update(0.25);
  const q = entry(g, 1), t = q.text.join(' '); ok(q.date === 'August 15' && /got a fire going/.test(t) && /strung up the tarp/.test(t) && /cut my hand/i.test(t), 'the first day has what he did'); ok(/clothesline/.test(t) && !/set a line/i.test(t), 'a clothesline is not a fishing line'); ok(!/\d/.test(t), 'no figures in it'); ok(all(g).every(sound), 'and reads clean'); show(g);
  const s = copy(g.serialize()), h = new Game({ save: s }); ok(JSON.stringify(diary(h)) === JSON.stringify(diary(new Game({ save: copy(h.serialize()) }))), 'the same after saving and loading');
  for (const d of Object.values(s.state.journal)) { delete d.q; delete d.o; delete d.h; delete d.l; } const old = new Game({ save: s }); old.update(0.25); ok(all(old).every(sound) && !/food|eat|miles/.test(entry(old, 1).text.join(' ')), 'a save from before the pages claims nothing about food'); }

{ const g = begin(7); g.update(0.25); ok(diary(g).length === 1 && diary(g)[0].text.length === 0, 'a day just begun is an empty page'); g.first('tree', ''); ok(/felled a tree/.test(all(g).join()) && !/slept|Went without/.test(all(g).join()), 'an open day has no night yet'); }

// What must be true, not only well put.
const page = (d, more = {}) => { const g = begin(7); g.journal = { 1: { e: [], r: 0, s: 0, c: 300, m: 1440, q: [3000, 0, 0], h: 60, l: 0, n: { d: 480, f: 0, s: 0, r: {}, c: {} }, ...d } }; g.t += 1440; Object.assign(g, more); return entry(g, 1).text.join(' '); };
{ const g = begin(7); remember(g, 'close', 'fall'); g.end('fall'); ok(!/bones/.test(all(g).join(' ')), 'he doesn’t write about the fall that killed him'); }
ok(!/No food|Nothing to eat|Went without|stomach/.test(page({ e: [[3, 'first', 'food', 1], [3, 'ate', 'berries', 1]], q: [3000, 57, 0] })), 'a handful of berries is something to eat'); ok(/Nothing to eat|Went|No food|stomach/.test(page({ e: [[3, 'first', 'food', 1]] })) && !/given me to eat/.test(page({ e: [[3, 'first', 'food', 1]] })), 'berries picked are not berries eaten');
ok(/hardly got dark/.test(page({ n: undefined, z: 525 })), 'a night without dark still has its sleep'); ok(/thirteen miles/.test(page({ q: [3000, 0, 2092] })), 'thirteen is a word'); ok(/rain/i.test(page({ s: 25, r: 900 })), 'fifteen hours of rain aren’t hidden by a flurry'); ok(!/listened|lay awake/.test(page({ e: [[19, 'built', 'bed', 1]] })) && /small hours|Long after dark/.test(page({ e: [[19, 'built', 'bed', 1]] })), 'a night spent working is told as that'); ok(!/talk to the fire/.test([0, 1, 2, 3, 4].map(k => page({ h: 5 }, { seed: k })).join()), 'no talking to a fire that wasn’t there');
ok(/brought down two spruce grouse and a moose/i.test(page({ e: [[3, 'shot', 'grouse', 2], [3, 'shot', 'moose', 1]] })), 'what he shoots is on the page');
{ const g = begin(7); g.updateEnv(0); g.beasts.down = [{ x: g.p.x + 40, z: g.p.z, t: g.t, kind: 'hare' }]; stepJournal(g, 1); const far = all(g).join(' '); g.p.x += 40; stepJournal(g, 1); stepJournal(g, 1); ok(!/hare/.test(far) && /brought down a snowshoe hare/i.test(all(g).join(' ')), 'one that ran off hurt counts once he finds it, and once'); }
{ const g = begin(7); g.plight = { kind: 'swept' }; ok(!selfMenu(g).entries.some(e => /flare/.test(e.label)), 'no flare from under the water'); }

// Long runs, written straight into the counts.
let seen = 0, most = 0, long = 0; const same = [];
for (const seed of [1, 7, 42, 90210]) {
  const g = begin(seed), foods = Object.keys(ITEMS).filter(k => ITEMS[k].kcal), firsts = Object.keys(FIRST), builts = Object.keys(BUILT); g.journal = {}; let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, any = a => a[Math.floor(rnd() * a.length)];
  for (let d = 1; d <= 120; d++) {
    const e = []; let h = 0; const n = rnd() < 0.25 ? 0 : Math.floor(rnd() * 9); for (let i = 0; i < n; i++) { h += rnd() * 3; const roll = rnd(); e.push(roll < 0.2 && firsts.length ? [h, 'first', firsts.shift(), 1] : roll < 0.7 ? [h, 'built', any(builts), 1 + Math.floor(rnd() * 3)] : roll < 0.8 ? [h, 'caught', any(['hare', 'fish'].filter(k => ITEMS[k])) || 'meat', 1] : roll < 0.88 ? [h, 'close', any(['cut', 'cold', 'fall'])] : [h, 'ate', any(foods), 1]); }
    g.journal[d] = { e, r: rnd() < 0.3 ? rnd() * 900 : 0, s: d > 65 && rnd() < 0.4 ? rnd() * 900 : 0, c: rnd() * 1440, m: 1440, n: { d: 500, f: rnd() * 500, s: rnd() * 480, r: rnd() < 0.5 ? { 'Under the tarp': 480 } : {}, c: { [Math.floor(rnd() * 5)]: 60 } }, q: [3300, rnd() < 0.4 ? 0 : rnd() * 3500, rnd() * 1200], h: rnd() * 100, l: Math.floor(d / 40) };
  }
  g.t += 120 * 1440; const p = diary(g).slice(0, 120); seen += p.length; ok(p.every(q => q.text.every(sound)), `forest ${seed}: a hundred and twenty days read clean${p.flatMap(q => q.text).filter(t => !sound(t)).slice(0, 2).map(t => '\n   ' + t)}`);
  for (let i = 1; i < p.length; i++) { const last = new Set(p[i - 1].text.join(' ').split(/(?<=\.) /)); for (const s of p[i].text.join(' ').split(/(?<=\.) /)) if (last.has(s)) same.push(s); } most = Math.max(most, ...p.map(q => q.text.join(' ').length)); long = Math.max(long, JSON.stringify(g.serialize().state.journal).length);
  if (process.argv[2] && seed === 42) for (const q of p.slice(0, 6)) console.log(`\n  Day ${q.day}, ${q.date}\n  ${q.text.join('\n  ')}`);
}
ok(most < 1500, `the longest page is ${most} letters`); ok(long < 90000, `120 days take ${Math.round(long / 1000)} KB of the save`); console.log(`     the same line two days running: ${same.length} times in ${seen} days`); ok(same.length < seen / 3, 'he seldom writes the same line twice in a row');
{ const g = begin(7); let asked = 0, over = null; g.on((t, d) => { if (t === 'flare') asked++; if (t === 'over') over = d; }); const e = selfMenu(g).entries.find(e => /flare/.test(e.label)); g.order(e); g.update(0.25); ok(asked === 1 && !over, 'the flare asks first'); g.end('flare'); ok(over && over.cause === 'flare', 'and then ends the run'); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
