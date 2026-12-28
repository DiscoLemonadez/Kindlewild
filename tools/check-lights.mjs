// The northern lights and the river's year, without a picture: node tools/check-lights.mjs
import { Game } from '../src/game.js'; import { menuFor } from '../src/actions.js'; import { stepSeason, iceAt, breakup, pans } from '../src/season.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
let clear = 0, seen = 0, strong = 0, day = 0, summer = 0;
for (const seed of [7, 11, 23, 42]) { const w = new Game({ seed, kit: ['axe'] }).weather;
  for (let n = 0; n < 360; n++) { let top = 0, open = false; for (let h = 18; h < 32; h += .25) { const t = n * 1440 + h * 60, l = w.lights(t).level; top = Math.max(top, l); if (w.sun(t).alt < -.22 && w.at(t).cloud < .3) open = true; if (l > 0 && w.sun(t).up) day++; }
    if (n > 280 && n < 340 && top > 0) summer++; if (!open) continue; clear++; if (top > .08) seen++; if (top > .5) strong++; } }
ok(!day, 'never by daylight'); ok(!summer, 'none in the white nights of summer'); ok(seen / clear > .6 && seen / clear < .9, `something to see on ${Math.round(seen / clear * 100)} of 100 nights with a clear spell`); ok(strong / clear > .1 && strong / clear < .6, `a strong one on ${Math.round(strong / clear * 100)} of 100`);
for (const seed of [7, 11, 23]) {
  const g = new Game({ seed, kit: ['axe'] }), w = g.world, L = w.lake, mid = []; for (let i = 0; i < 40; i++) { const z = L.z - L.b * 1.3 - i * 14; mid.push([w.riverCentre(L.k, z), z]); }
  let jump = 0, was = 0, full = null, last = null, drift = 0, wrong = 0, slush = 0;
  for (let d = 30; d < 300; d++) { g.t = d * 1440 + 720; stepSeason(g, 0); const n = mid.filter(([x, z]) => iceAt(g, x, z) >= .1).length, b = breakup(g); jump = Math.max(jump, n - was); was = n; if (n === 40) { full ??= d; last = d; } if (b.run > .02 && b.run < 1) { drift++; if (n) wrong++; } if (pans(g) > .05 && !n) slush++; if (b.run && d < 205) wrong++; }
  ok(full && full < 135 && last > 235, `land ${seed}: the whole river bears him from day ${full} to day ${last}`); ok(jump < 25, `it closes bit by bit, at most ${jump} of 40 places in a day`); ok(slush > 3, `${slush} days of drifting slush first`); ok(drift >= 1 && drift < 12 && !wrong, `${drift} days of floes, and none of them bears him`);
}
{ const g = new Game({ seed: 7, kit: ['axe', 'ferro', 'tarp'] }); g.asks = () => false; let t = 0; for (t = 60 * 1440; t < 200 * 1440; t += 15) if (g.weather.lights(t).level > .6) break; g.t = t; g._cover = null; g.updateEnv(0); stepSeason(g, 0);
  const find = () => menuFor(g, { x: g.p.x + .5, z: g.p.z }, [], []).flatMap(m => m.entries).find(e => e.label === 'Watch the northern lights'), e = find(); ok(e && !e.why, 'he can choose to watch them');
  const mood = g.body.mood = 40; g.order(e); let i = 0, up = 0; while ((g.current || g.queue.length) && i++ < 4000) { g.update(.1); if (g.current && g.current.sky && g.current.phase === 'work') up++; } ok(up > 10, 'and looks up while he does'); ok(g.body.mood > mood, `mood ${mood} to ${g.body.mood.toFixed(0)}`);
  g.t = 300 * 1440 + 720; g._cover = null; g.updateEnv(0); ok(!find(), 'not offered at noon in summer'); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
