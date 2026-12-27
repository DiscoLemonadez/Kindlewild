// Proves that drinking keeps him going: hard work on a few pots a day, one drink that empties a pot, sleeping thirsty, and how long he lasts with nothing.
// node tools/check-water.mjs   Lines starting with FAIL need fixing.
import { Game } from '../src/game.js'; import { itemMenu } from '../src/actions.js'; import * as B from '../src/body.js'; import { rng } from '../src/rng.js'; import { THINK } from '../src/voice.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', t); };
const fresh = () => { Math.random = rng(222); return new Game({ seed: 7, kit: ['axe', 'ferro', 'tarp', 'pot'] }); };
const HARD = [5, 4.2, 6, 3.7, 1.4], LIGHT = [2.4, 1.4, 2.8, 1.2];

// Days of 12 hours' work, an evening by the fire and a night's sleep, with so many litres drunk through the day. Food and warmth are taken care of.
function days(litres, work, most, temp = 58) {
  const g = fresh(), b = B.newBody(B.BUILDER), peak = [], base = { ...g.env, rain: 0, wind: 2, sun: 0, load: 20 }; let m = 0;
  for (; m < most * 1440 && !b.dead; m++) {
    const h = m / 60 % 24, asleep = h >= 15, fire = h >= 12 && !asleep, met = asleep ? 0.95 : fire ? 1.2 : work ? work[(m / 15 | 0) % work.length] : 1.2;
    Object.assign(b, { quick: 1200, gut: 100 }); if (b.core < 37) b.core = 37;
    B.stepBody(b, { ...base, temp: h < 12 ? temp : temp - 15, fire: fire ? 90 : 0, bed: asleep ? 2 : 0, cover: asleep ? 3 : 0, lying: asleep }, met, 1, asleep);
    if (h < 15 && m % 180 === 179) b.thirst = Math.max(0, b.thirst - litres / 5);
    const d = m / 1440 | 0; peak[d] = Math.max(peak[d] || 0, B.waterShare(b));
  }
  return { days: m / 1440, dead: b.dead, peak };
}
const pct = r => r.peak.map(p => (p * 100).toFixed(1)).join(' ');
const three = days(3.6, HARD, 6); ok(Math.max(...three.peak) < 0.03, `hard work on three bark pots a day, short by at most (% of weight): ${pct(three)}`);
const two = days(2.4, HARD, 3); ok(Math.max(...two.peak) < B.DRY.ache, `on two bark pots: ${pct(two)}, no headache in three days`);
const one = days(1, HARD, 12); ok(one.dead === 'thirst' && one.peak[1] > B.DRY.ache, `on one litre a day: ${pct(one)}, a headache by day two and dead on day ${one.days.toFixed(1)}`);
const none = [['resting', null, 7, 10.5], ['light work', LIGHT, 4, 6], ['hard work', HARD, 2.4, 3.5]];
for (const [name, work, lo, hi] of none) { const r = days(0, work, 20); ok(r.dead === 'thirst' && r.days >= lo && r.days <= hi, `no water, ${name}: ${r.days.toFixed(1)} days`); }
const hot = days(0, HARD, 20, 75); ok(hot.days >= 1.6 && hot.days < 2.8, `no water, hard work in warmth: ${hot.days.toFixed(1)} days`);

{ const g = fresh(), s = g.stack('pot'), drink = () => { g.order(itemMenu(g, s).entries.find(e => e.label === 'Drink')); let i = 0; while (g.current && i++ < 1e4) g.update(0.05); };
  s.water = 2; s.clean = true; g.body.thirst = 3; drink(); ok(s.water < 0.01 && g.body.thirst < 1.1, `one drink empties the pot when he is dry: ${s.water.toFixed(2)} l left`);
  s.water = 2; g.body.thirst = 0.6; drink(); ok(s.water > 1.3 && g.body.thirst < 0.05, `and only takes what he needs when he isn’t: ${s.water.toFixed(2)} l left`); }

{ const night = share => { const g = fresh(); let dry = 0; g.on((k, d) => { if (k === 'say' && THINK.dryWake.includes(d.text)) dry++; }); g.t = 22 * 60; g.updateEnv(0); g.body.tired = 70; g.body.thirst = share * g.body.startKg; let slept = 0;
    while (g.t < 29 * 60 && !g.over) { if (!g.lying) g.lieDown({ type: 'ground', x: g.p.x, z: g.p.z }); if (!g.asleep) g.sleep({}); Object.assign(g.body, { core: 37, quick: 1200, fear: 0 }); const t = g.t; g.update(1 / 20); if (g.asleep) slept += g.t - t; }
    return { dry, slept: slept / 60 }; };
  const a = night(0.05), c = night(0.09); ok(!a.dry && a.slept > 6, `thirsty at bedtime: sleeps ${a.slept.toFixed(1)} hours`); ok(c.dry === 1 && c.slept > 6, `badly dried out: woken ${c.dry} time, then sleeps`); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
