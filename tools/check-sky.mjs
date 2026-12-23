// Prints where the sun and moon stand and what the character says about it.
// Real Fairbanks times (gaisma.com, timeanddate.com): Aug 21 5:58 (58°) to 21:48 (300°), Sep 21 7:35 (88°) to 19:51 (271°),
// Dec 21 10:58 (154°) to 14:40 (205°) in standard time, an hour later here, Jun 21 2:58 (14°) to 0:47 (345°).
import { Weather } from '../src/weather.js'; import { compass } from '../src/shelter.js';
const w = new Weather(7), clock = m => `${(m / 60 | 0) % 24}:${String(m % 60 | 0).padStart(2, 0)}`, way = az => compass(-Math.sin(az), Math.cos(az)), deg = r => (r * 57.2958).toFixed(0);
for (const [name, day] of [['Aug 15', 0], ['Aug 21', 6], ['Sep 21', 37], ['Dec 21', 128], ['Jun 21', 310]]) {
  const out = []; let top = -9;
  for (let m = 0; m < 1440; m++) { const a = w.sun(day * 1440 + m), b = w.sun(day * 1440 + m + 1); top = Math.max(top, a.alt); if (a.alt < -0.0145 !== b.alt < -0.0145) out.push(`${b.alt > a.alt ? 'rises' : 'sets'} ${clock(m + 1)} (${(180 + a.az * 57.2958).toFixed(0)}°, ${way(a.az)})`); }
  console.log(name, out.join(', '), 'highest', deg(top) + '°');
}
console.log('shadows, Aug 15:', [7, 9, 11, 14, 17, 19, 21].map(h => { const s = w.sun(h * 60); return `${h}:00 ${way(s.az + Math.PI)} ×${(1 / Math.tan(s.alt)).toFixed(1)}`; }).join(', '));
for (let d = 0; d < 30; d += 3) { let up = 'none', dn = 'none'; for (let m = 0; m < 1440; m++) { const a = w.moon(d * 1440 + m).alt, b = w.moon(d * 1440 + m + 1).alt; if (a < 0 && b >= 0) up = clock(m); if (a >= 0 && b < 0) dn = clock(m); } const q = w.moon(d * 1440); console.log(`moon day ${d + 1}: age ${q.phase.toFixed(2)}, lit ${(q.full * 100).toFixed(0)}%, rises ${up}, sets ${dn}`); }
const real = w.at.bind(w);
for (const [name, cloud] of [['clear', 0.1], ['broken cloud', 0.8], ['grey', 1]]) { console.log('---', name); w.at = t => ({ ...real(t), cloud, rain: 0, coming: 0 }); for (let h = 5; h < 30; h += cloud === 0.1 ? 1 : 3) console.log(clock(h * 60), w.clock(15 * 1440 + h * 60, 4)); }
