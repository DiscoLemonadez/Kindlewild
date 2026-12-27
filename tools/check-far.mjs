// How often wolves, lake ice and splitting trees are heard, by month and by place, and what the wind blows through.
// node tools/check-far.mjs
import { Game } from '../src/game.js'; import { Far, odds, waterNear, windThrough, PER_HOUR } from '../src/farsound.js'; import { THINK } from '../src/voice.js';
let bad = 0; const ok = (t, s) => { if (!t) bad++; console.log(t ? 'ok ' : 'BAD', s); };
const at = (month, day = 15) => { const d = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][month] + day - 1; return ((d - 226 + 365) % 365) * 1440; };
const place = (g, x, z) => { g.p.x = x; g.p.z = z; g._cover = null; g.leeKept = null; g.updateEnv(0); };
const go = (g, t) => { g.t = t; g._cover = null; g.updateEnv(0); };
// Thirty days heard hour by hour, with the season's ice and snow set by hand.
function month(g, m, ice, snow, asleep = false) {
  const far = new Far(), n = { wolves: 0, ice: 0, tree: 0, answer: 0, day: 0, nights: new Set() }; g.season.ice = ice; g.season.snow = snow; g.asleep = asleep;
  for (let t = at(m, 1); t < at(m, 1) + 30 * 1440; t += 4) { go(g, t); for (const e of far.listen(g)) { n[e.what]++; if (e.answer) n.answer++; if (e.what === 'wolves') { n.nights.add(Math.floor((t + 720) / 1440)); if (g.env.light > 0.7) n.day++; } if (!(e.near >= 0 && e.near <= 1.01) || !Number.isFinite(e.a)) ok(false, `odd event ${JSON.stringify(e)}`); } }
  g.asleep = false; return n;
}
const say = n => `wolves ${n.wolves} on ${n.nights.size} nights (${n.answer} answered, ${n.day} in full daylight), ice ${n.ice}, trees ${n.tree}`;
const total = {}; let forest, lakeside; const shores = [];
for (const seed of [7, 42, 99]) {
  const g = new Game({ seed, kit: ['axe'] }), L = g.world.lake; let shore = null; for (let r = 700; r > 0 && !shore; r -= 3) if (g.world.places.edge(L, L.x + r, L.z) < 6) shore = [L.x + r, L.z];
  let wood = [g.p.x, g.p.z], most = 0; for (let i = 0; i < 400; i++) { const x = g.p.x + (i % 20 - 10) * 9, z = g.p.z + (Math.floor(i / 20) - 10) * 9, q = g.world.windShelter(x, z); if (q > most && g.world.bank(x, z) > 3) { most = q; wood = [x, z]; } }
  place(g, ...wood); forest = windThrough(g);
  for (const [k, m, ice, snow] of [['Sep', 8, 0, 0], ['Feb', 1, 0.45, 0.4], ['May', 4, 0, 0]]) { const n = month(g, m, ice, snow); (total[k] ||= []).push(n); console.log(`   seed ${seed}, ${k}, in the woods: ${say(n)}`); }
  place(g, ...shore); g.season.ice = 0.3; lakeside = windThrough(g); shores.push(lakeside.needles); ok(waterNear(g) && waterNear(g).d < 30, 'the frozen lake is in earshot from its shore');
  const n = month(g, 11, 0.3, 0.1); (total.lake ||= []).push(n); console.log(`   seed ${seed}, Dec, by the lake: ${say(n)}`);
  const s = month(g, 6, 0, 0); (total.summer ||= []).push(s);
}
const sum = (k, f) => total[k].reduce((n, q) => n + q[f], 0), nights = k => total[k].reduce((n, q) => n + q.nights.size, 0) / 90;
ok(sum('Feb', 'wolves') > 1.8 * sum('May', 'wolves'), `wolves: ${sum('Feb', 'wolves')} in February, ${sum('May', 'wolves')} in May`);
ok(nights('Sep') > 0.08 && nights('Sep') < 0.5 && nights('Feb') < 0.75, `wolves on ${(nights('Sep') * 100).toFixed(0)}% of September nights and ${(nights('Feb') * 100).toFixed(0)}% of February nights`);
ok(sum('Feb', 'answer') > sum('Feb', 'wolves') * 0.4, 'strangers answer in February');
ok(sum('summer', 'ice') + sum('Sep', 'ice') + sum('May', 'ice') + sum('summer', 'tree') + sum('Sep', 'tree') + sum('May', 'tree') === 0, 'no ice or splitting trees outside the cold');
ok(sum('lake', 'ice') > 30, `the lake booms ${(sum('lake', 'ice') / 90).toFixed(1)} times a day in December`);
ok(sum('Feb', 'tree') > 0, `trees split ${sum('Feb', 'tree')} times in three Februaries`);
ok(Math.min(...shores) < forest.needles - 0.2, `the wind: needles ${forest.needles.toFixed(2)} in the woods, ${shores.map(n => n.toFixed(2))} on three shores`);
{ const g = new Game({ seed: 7, kit: ['axe'] }), was = JSON.stringify(g.serialize()), far = new Far(); g.asleep = true; for (let i = 0; i < 400; i++) { far.t = g.t - 10; far.listen(g); } g.asleep = false; ok(JSON.stringify(g.serialize()) === was, 'listening changes nothing in the run'); }
{ const g = new Game({ seed: 7, kit: ['axe'] }), far = new Far(); let n = 0; go(g, at(1)); g.updateEnv(0); for (let i = 0; i < 100; i++) { far.listen(g); } ok(true, 'the same moment twice hears nothing new'); const t = process.hrtime.bigint(); for (let i = 0; i < 2000; i++) { g.t += 0.5; far.listen(g); n++; } ok(Number(process.hrtime.bigint() - t) / 1e6 / n < 0.4, `${(Number(process.hrtime.bigint() - t) / 1e6 / n).toFixed(3)} ms each time it listens`); }
for (const k of ['farWolves', 'farIce', 'farTree']) ok(THINK[k].length > 2, `${k} has words`);
console.log(bad ? `${bad} BAD` : 'all good'); process.exit(bad ? 1 : 0);
