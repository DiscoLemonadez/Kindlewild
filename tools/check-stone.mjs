// From empty hands to a felled, split tree with nothing but what the land gives. node tools/check-stone.mjs
import { Game } from '../src/game.js';
import { menuFor, makeEntries, itemMenu } from '../src/actions.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
for (const seed of [7, 1, 42]) {
  const g = new Game({ seed, kit: [] }), t0 = g.t, spent = () => ((g.t - t0) / 60).toFixed(1) + ' h';
  for (const d of [0, 1, 2]) g.weather.day(d).spells = [];
  const idle = () => { let i = 0; while ((g.current || g.queue.length) && i++ < 60000 && !g.over) g.update(0.1); };
  const near = (k, f = () => true) => [...g.world.near(g.p.x, g.p.z, 110)].filter(o => o.kind === k && !o.gone && f(o)).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z));
  const go = (x, z) => { g.p.x = x + 0.5; g.p.z = z + 0.5; g._cover = null; };
  const on = (o, re) => { go(o.x, o.z); const e = menuFor(g, { x: o.x, z: o.z }, [o], []).flatMap(m => m.entries).find(e => re.test(e.label)); if (!e || e.why) return e ? e.why : 'no line'; g.order(e); idle(); return ''; };
  const make = label => { const e = makeEntries(g).find(e => e.label === label); if (!e || e.why) return e ? e.why : 'no line'; g.order(e); idle(); return ''; };
  console.log('forest', seed, '|', make('Stone flakes'));
  let searched = 0; for (const o of near('stones')) { if (g.has('chert') && g.has('sandstone') && g.has('slate') && g.has('stone')) break; searched++; on(o, /tool stone/); if (!g.has('stone')) on(o, /Pick up stones/); }
  ok(g.has('chert') && g.has('sandstone') && g.has('slate'), `all three kinds of stone after ${searched} places, ${spent()}`);
  ok(make('Stone flakes') === '' && g.count('flake') === 3 && g.edge() && g.has('stone'), 'three flakes, a cutting edge, and the hammer stone kept');
  for (const o of near('willow')) { if (g.count('strips') + 2 * g.count('cord') >= 8) break; on(o, /Strip the bark/); }
  make('Bark cord'); ok(g.count('cord') >= 3, `cord from willow bark: ${g.count('cord')}`);
  for (const o of near('litter')) { if (g.count('sticks') >= 3) break; on(o, /Gather sticks/); }
  const e1 = make('Stone knife'); ok(g.has('stoneknife'), 'stone knife ' + e1);
  const e2 = make('Slate knife'); ok(g.has('slateknife') && g.has('sandstone'), 'slate knife, sandstone kept ' + e2);
  if (!g.has('stone')) on(near('stones')[0], /Pick up stones/);
  const e3 = make('Stone hatchet'); ok(g.has('hatchet'), `stone hatchet ${e3}, ${spent()}`);
  const o = near('snag').length ? near('snag')[0] : near('spruce')[0], w = on(o, /Chop it down, steady|Knock|Push it over/), t = g.things.find(t => t.type === 'trunk'); ok(t, 'felled with stone ' + w);
  if (t) { const e = menuFor(g, { x: t.x, z: t.z }, [], [t]).flatMap(m => m.entries).find(e => /into lengths/.test(e.label)); g.order(e); idle();
    const p = g.things.find(t => t.type === 'pile' && t.items.some(s => s.id === 'round')); ok(p, 'cut to length');
    const q = menuFor(g, { x: p.x, z: p.z }, [], [p]).flatMap(m => m.entries).find(e => /^Split logs/.test(e.label)); g.order(q); idle(); ok(g.has('split'), 'split, ' + spent()); }
  const h = g.stack('hatchet'); ok(h && h.dull > 0, 'the bit wears: ' + (h && h.dull.toFixed(2)));
  g.order((m => m.entries || m.flatMap(x => x.entries))(itemMenu(g, h)).find(e => /Sharpen/.test(e.label))); idle(); ok(g.stack('hatchet').dull === 0, 'and sharpens again');
}
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
