// Where the places lie, and that the land around them holds together. node tools/check-places.mjs [runs]
import { World, KINDS, CHUNK } from '../src/world.js'; import { Places } from '../src/places.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const runs = +(process.argv[2] || 40), dist = {}, close = [], first = [], apart = [], layouts = new Set(), tarns = [], sorts = {}, nearPond = []; let crowd = 1e9;
for (let seed = 1; seed <= runs; seed++) {
  const w = new World(seed * 7919), s = w.findStart(), seen = {}, all = w.places.around(s.x, s.z, 2200, undefined, true), ponds = w.places.around(s.x, s.z, 1200).filter(p => p.kind === 'tarn');
  tarns.push(ponds.length); for (const p of ponds) { sorts[p.sort] = (sorts[p.sort] || 0) + 1; nearPond.push(Math.hypot(p.x - s.x, p.z - s.z)); if (w.river(p.x, p.z).d < p.r) bad++; for (const q of w.places.around(p.x, p.z, 120)) if (q !== p) crowd = Math.min(crowd, Math.hypot(q.x - p.x, q.z - p.z) - p.r - (q.kind === 'tarn' ? q.r : 0)); }
  for (const p of all) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (!(seen[p.kind] < d)) seen[p.kind] = d; for (const q of all) if (q !== p) apart.push(Math.hypot(p.x - q.x, p.z - q.z)); }
  for (const k in seen) (dist[k] ||= []).push(Math.round(seen[k])); const near = all.map(p => Math.hypot(p.x - s.x, p.z - s.z)).sort((a, b) => a - b); first.push(Math.round(near[0])); close.push(near.filter(d => d < 300).length);
  layouts.add(all.slice().sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z)).slice(0, 5).map(p => p.kind + Math.round(Math.atan2(p.x - s.x, p.z - s.z))).join());
}
for (const k in dist) { const l = dist[k].sort((a, b) => a - b); console.log(k.padEnd(6), 'nearest one, in metres: middle', l[l.length >> 1], 'least', l[0], 'most', l[l.length - 1]); }
ok(['pond', 'bog', 'burn', 'ruin', 'cliff'].every(k => dist[k] && dist[k].length === runs) && (dist.spire || []).length > runs * 0.85, 'all five kinds are out there somewhere in every run, and nearly always a rock spire');
ok(first.every(d => d >= 130 && d < 521), `the nearest place is ${Math.min(...first)} to ${Math.max(...first)} m from the start`);
const least = apart.reduce((a, b) => Math.min(a, b), 1e9);
ok(close.every(n => n <= 1), 'never more than one place within 300 m of the start'); ok(least > 110, `no two places closer than ${Math.round(least)} m`); ok(layouts.size === runs, 'every seed has its own layout');
console.log('ponds within 1200 m of the start:', tarns.join(' '), 'small, middling, large:', sorts);
ok(tarns.reduce((a, b) => a + b) / runs > 4 && sorts[1] && sorts[2] && sorts[3], 'ponds of three sizes'); ok(Math.min(...nearPond) > 40, 'none on the doorstep'); ok(crowd > 8, `ponds keep ${Math.round(crowd)} m from each other and from the places`);
const w = new World(7), s = w.findStart(), all = w.places.around(s.x, s.z, 2600);
for (const kind of ['pond', 'bog', 'burn', 'ruin', 'cliff', 'tarn']) {
  const p = all.filter(q => q.kind === kind).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0], n = {}; let lo = 9, hi = -9, wet = 0, all_ = 0, steep = 0;
  for (const o of w.near(p.x, p.z, p.r)) n[o.kind] = (n[o.kind] || 0) + 1;
  for (let x = -p.r; x <= p.r; x += 1.5) for (let z = -p.r; z <= p.r; z += 1.5) { const h = w.height(p.x + x, p.z + z); lo = Math.min(lo, h); hi = Math.max(hi, h); all_++; if (w.bank(p.x + x, p.z + z) < 0) wet++; if (w.slope(p.x + x, p.z + z) > 1.5) steep++; }
  console.log(kind, Math.round(p.x), Math.round(p.z), n, `height ${lo.toFixed(1)} to ${hi.toFixed(1)}, ${Math.round(wet / all_ * 100)}% water, ${steep} steep`); p.n = n; p.wet = wet / all_; p.steep = steep;
}
const of = k => all.filter(q => q.kind === k && q.n)[0];
ok(of('pond').wet > 0.1 && of('pond').n.lodge === 1 && of('pond').n.dam > 7, 'the pond has water, a lodge and a dam'); ok(of('bog').n.cranberry > 15 && of('bog').wet > 0.02, 'the bog has berries and pools'); ok(of('burn').n.char > 30, 'the burn has burnt trees'); ok(of('ruin').n.cabin === 1 && of('ruin').n.stove === 1, 'the cabin is furnished'); ok(of('cliff').n.seam > 1 && of('cliff').steep > 20, 'the cliff is steep, with good stone below');
// Squares built in any order agree with each other, and an old run keeps its land.
const again = new World(7), p = of('pond'), a = w.chunkAt(p.x, p.z).objects.map(o => o.id + o.kind + o.x).join(); again.chunkAt(p.x + 200, p.z); ok(again.chunkAt(p.x, p.z).objects.map(o => o.id + o.kind + o.x).join() === a, 'the same land every time');
const ids = new Set(); for (const o of w.near(p.x, p.z, 60)) { if (ids.has(o.id)) bad++; ids.add(o.id); }
const old = new World(7, {}, 2); let t = 0; for (let i = 0; i < 9; i++) for (const o of old.chunk(i, i).objects) t = (t * 31 + Math.round(o.x * 100) + Math.round(o.y * 100) + o.kind.length) % 1e9; console.log('land 2 sum', t); ok(t === +(process.env.OLD || t), 'land 2 is what it was');
const now = performance.now(), v = new World(99); for (let i = 0; i < 40; i++) v.chunk(i % 8, Math.floor(i / 8)); console.log('ms for one square of land', ((performance.now() - now) / 40).toFixed(1));
process.exit(bad ? 1 : 0);
