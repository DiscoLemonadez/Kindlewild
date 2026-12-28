// Slopes: what they cost to climb, and what happens when a foot goes on wet moss, ice or loose stone.
import { THINK } from './voice.js';
import { KINDS } from './world.js';
import { tear } from './hurts.js';
import { staff } from './ford.js';
import { asking, dared, fatal, pledged, told, venture } from './risk.js';
import { remember } from './journal.js';
import { clamp, smooth } from './rng.js';

const rnd = () => Math.random();
/** How high up he is, for the weather: 0 anywhere in the forest, 1 on the highest ridges. */
export const heights = (w, x, z) => (w.range && w.crest(x, z) > 0 ? smooth(34, 128, w.height(x, z)) : 0);
// How steep it is over a stride or two, and which way is down. Small bumps do not count.
export function lean(w, x, z, e = 1.1) {
  const dx = (w.height(x + e, z) - w.height(x - e, z)) / (2 * e), dz = (w.height(x, z + e) - w.height(x, z - e)) / (2 * e), s = Math.hypot(dx, dz);
  return { s, x: s ? -dx / s : 0, z: s ? -dz / s : 0 };
}
// How slippery the ground is, from 0.2 on dry moss to about 1.6 on ice in the dark.
export function slippery(g) {
  const w = g.env.weather, s = g.season, white = s.snow || 0;
  return 0.2 + (white < 0.02 ? 0.5 * smooth(0.35, 0.8, g.fuel.fine) + (w.rain > 0.1 ? 0.2 : 0) + 0.45 * (s.frost || 0) : 0.35 + (w.temp > 31 ? 0.35 : 0.1) + 0.2 * smooth(0.3, 0.05, white)) + (g.env.dark && !g.env.lit ? 0.4 : 0) + (g.body.off.boots ? 0.25 : 0);
}
// The chance, for each metre walked, of a foot going. down: true when he is heading downhill.
export const slipRisk = (g, s, down, pace = g.p.pace) => 0.03 * smooth(0.27, 0.85, s) * slippery(g) * (pace === 'run' ? 3 : pace === 'hike' ? 1.2 : 0.5) * (1 + g.load() / 70) * (1 + smooth(70, 100, g.body.tired)) * (down ? 1.5 : 1) * (1 - 0.45 * staff(g));

// What the slope does to his pace. Gentle ground costs nothing. Looks things up only.
export function climb(g) {
  const q = g.incline; if (!q) return { speed: 1, met: 1 };
  return q.up > 0 ? { speed: 1 / (1 + 2 * Math.max(0, q.up - 0.12)), met: 1 + 1.6 * Math.min(1, Math.max(0, q.up - 0.1)) } : { speed: 1 / (1 + 1.3 * Math.max(0, -q.up - 0.22)), met: 1 };
}
// After each step. Looks at the ground again every half metre.
export function onSlope(g, x, z, dx, dz, moved, on) {
  const q = g.incline || (g.incline = { up: 0, s: 0, m: 9 }); q.m += moved;
  if (on) { q.up = q.s = 0; q.m = 9; return; }
  if (q.m < 0.5) return;
  const m = Math.min(1, q.m), n = Math.hypot(dx, dz) || 1, a = lean(g.world, x, z); q.m = 0; q.s = a.s; q.up = -(a.x * dx + a.z * dz) / n * a.s;
  if (a.s < 0.27 || g.world.bank(x, z) < 0) return;
  const risk = slipRisk(g, a.s, q.up < 0, g.movePace);
  if (risk > 0.006) g.mull('steep', 1.5, a.s > 0.9 ? THINK.sheer : slippery(g) > 0.6 ? THINK.slick : THINK.steep);
  // Where a slip would be a real fall, he is asked before he goes on.
  if (risk > 0.012 && a.s > 0.5) { const go = venture(g, 'slope'); if (go === 'wait') { if (!g.moment) g.stop(true); return; } }
  if (rnd() < 1 - Math.exp(-risk * (asking(g) && dared(g, 'slope') === 'slow' ? 0.4 : 1) * m)) { if (asking(g) && dared(g, 'slope')) pledged(g, () => slip(g, x, z)); else slip(g, x, z); }
}
// The way a sliding body goes from here: straight down, until the ground levels out or something stops it.
export function slideFrom(g, x, z) {
  const w = g.world, pts = [], top = w.height(x, z); let hit = null, drop = 0, fell = 0, y = top;
  for (let i = 0; i < 40; i++) {
    const a = lean(w, x, z, 0.5); if (a.s < 0.24 && i > 1) break;
    const nx = x + a.x * 0.4, nz = z + a.z * 0.4; hit = g.obstacles(nx, nz, 0.1)[0] || null; if (hit) break;
    x = nx; z = nz; const h = w.height(x, z); if (h > y + 0.02) break; fell = Math.max(fell, (y - h) / 0.4); y = h; pts.push({ x, z }); drop = top - y;
    if (w.bank(x, z) < -0.3) { hit = 'water'; break; }
  }
  return { pts, drop, hit, sheer: fell };
}
export function slip(g, x, z) {
  const q = slideFrom(g, x, z), b = g.body; b.breath = Math.min(b.breath, 40);
  if (q.drop < 0.6 || !q.pts.length) {                                            // caught himself
    g.say(THINK.stumble); if (g.current && g.current.phase === 'walk') g.current.path = null;
    if (rnd() < 0.12) g.hurt('cut', rnd() < 0.5 ? 'handL' : 'handR', 0.12 + rnd() * 0.15); else if (rnd() < 0.2) g.hurt('bruise', rnd() < 0.5 ? 'legL' : 'legR', 0.15 + rnd() * 0.15);
    return;
  }
  g.stop(true); g.emit('noise'); g.say(THINK.falling, 'bad'); b.fear = Math.min(100, b.fear + 10);
  g.plight = { kind: 'slide', pose: 'slide', pts: q.pts, speed: 1.5, most: q.sheer > 1.4 ? 9 : 5, back: true, end: g.pledged ? h => pledged(h, () => land(h, q)) : h => land(h, q) };
}
// How badly it ends: by how far he came down, how sheer it was, and what stopped him. Only the worst can kill, and hardly ever.
export function land(g, q, luck = rnd()) {
  const bad = clamp((q.drop - 0.6) / 5 * (0.55 + 0.45 * Math.min(1.6, q.sheer)) + (q.hit && q.hit !== 'water' ? 0.18 : 0) + (luck - 0.5) * 0.45, 0, 1), foot = rnd() < 0.5 ? 'footL' : 'footR', side = rnd() < 0.5 ? 'L' : 'R';
  remember(g, 'close', 'fall'); g.emit('noise'); if (g.season.snow > 0.05) g.body.worn.jacket = Math.min(0.6, g.body.worn.jacket + 0.12);
  if (bad >= 0.68 && rnd() < fatal(g, 'fall')) return g.end('fall');
  if (bad < 0.12) return g.say(THINK.slidOk);
  tear(g, 0.15 + bad * 0.3);
  if (bad < 0.38) { g.hurt('bruise', ['legL', 'legR', 'armL', 'armR'][Math.floor(rnd() * 4)], 0.25 + bad); if (rnd() < 0.4) g.hurt('cut', 'hand' + side, 0.15 + bad * 0.6); return g.say(told(g, 'fell'), 'bad'); }
  g.hurt('sprain', foot, bad < 0.68 ? 0.3 + bad * 0.6 : 0.95); g.hurt('bruise', bad < 0.68 ? 'leg' + side : 'chest', 0.3 + bad * 0.5);
  if (bad >= 0.68) { g.hurt('cut', rnd() < 0.5 ? 'head' : 'arm' + side, 0.35 + bad * 0.3); g.body.mood = Math.max(0, g.body.mood - 8); }
  g.say(told(g, bad < 0.68 ? 'fellHard' : 'fellBad'), 'bad');
}
