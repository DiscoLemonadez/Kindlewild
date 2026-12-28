// What the land remembers, in both modes: where the bear feeds, where the wolves travel, and which thieves have learned the way to his food.
// It never decides anything. It only makes things more or less likely, and he works it out from the signs.
// g.tales.land (saved): { bear: { x, z, r, bold, t, seen }, wolves: { x, z, r, seen } }. g.beasts.habit (saved): { fox: { n, t }, ... }.
import { hash2, smooth, clamp } from './rng.js';
import { reeks } from './animals.js';

const DAY = 1440, dayOfYear = g => ((g.t / DAY) + 226) % 365;
/** Bears are up from the middle of April to the middle of October. The rest of the year they sleep. */
export const bearsUp = g => { const d = dayOfYear(g); return d > 105 && d < 288; };
/** Bull moose in the rut: the last days of September and the first weeks of October. */
export const rut = g => { const d = dayOfYear(g); return d > 262 && d < 292; };
// A dry place at some distance from where he was set down, the same for the same forest.
function ground(g, n, lo, hi, r) {
  const s = g.nav && g.nav.start, at = s ? { x: s[0], z: s[1] } : g.p, w = g.world; let best = null;
  for (let i = 0; i < 24; i++) { const a = hash2(i, n, w.seed + 8100) * 6.283, d = lo + (hi - lo) * hash2(i, n + 1, w.seed + 8200), x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d; if (w.bank(x, z) > 4) return { x: Math.round(x), z: Math.round(z), r, seen: 0 }; best ||= { x: Math.round(x), z: Math.round(z), r, seen: 0 }; }
  return best;
}
export const land = g => (g.tales.land ||= { bear: { ...ground(g, 1, 90, 220, 130), bold: 0, t: g.t }, wolves: ground(g, 5, 160, 380, 260) });
/** How much this spot belongs to it, 0 to 1. */
export const within = (g, who, p = g.p) => { const q = land(g)[who]; return smooth(q.r * 1.5, q.r * 0.6, Math.hypot(p.x - q.x, p.z - q.z)); };
/** How sure the bear is that his camp means food, 0 to 3. It forgets in a couple of weeks. */
export const bold = g => { const q = land(g).bear; return clamp(q.bold * Math.exp(-(g.t - q.t) / DAY / 9), 0, 3); };
export function embolden(g, n) { const q = land(g).bear; q.bold = clamp(bold(g) + n, 0, 3); q.t = Math.round(g.t); }
/** He has read another sign of it. After a few he knows its ground, and can go round it. Returns true the moment he works it out. */
export function learnt(g, who, n = 1) { const q = land(g)[who], was = q.seen; q.seen = Math.min(9, q.seen + n); return was < 3 && q.seen >= 3; }
/** Food that can be smelled, lying about within reach of where he is. */
export function smellHere(g, r = 16) { let s = 0; for (const t of g.things) if (Math.hypot(t.x - g.p.x, t.z - g.p.z) < r) { if (t.type === 'carcass') s += 3; for (const i of t.items || []) if (t.kind !== 'cache' && t.kind !== 'hoist') s += reeks(i.id) * Math.min(6, i.n) * 0.3; } return Math.min(4, s); }
/** The big dead animal nearest to him, if there is one. */
export const carcassNear = (g, r = 45) => g.things.filter(t => t.type === 'carcass' && Math.hypot(t.x - g.p.x, t.z - g.p.z) < r)[0] || null;
/** How much likelier one kind of moment is here, given whose ground it is and what he has left lying about. */
export function pull(g, q) {
  if (q.of === 'bear') return (0.35 + 1.4 * within(g, 'bear')) * (1 + 0.45 * bold(g)) * (q.hard ? 1.6 + 0.5 * smellHere(g) : 1);
  if (q.of === 'wolves') return (0.35 + 1.4 * within(g, 'wolves')) * (q.hard ? (carcassNear(g) ? 3 : 1.6) : 1);
  return q.hard ? 1.6 : 1;
}

// ---------- thieves that have learned the way ----------
/** It got away with something. */
export function learned(g, kind) { const h = (g.beasts.habit ||= {}), q = h[kind]; h[kind] = { n: Math.min(3, (q ? q.n * Math.exp(-(g.t - q.t) / DAY / 7) : 0) + 1), t: Math.round(g.t) }; }
/** How much likelier it is to come by again, 1 to about 2.5. Two weeks without a meal and it has given up. */
export const comesBack = (g, kind) => { const q = (g.beasts.habit || {})[kind]; return q ? 1 + 0.5 * q.n * Math.exp(-(g.t - q.t) / DAY / 7) : 1; };
