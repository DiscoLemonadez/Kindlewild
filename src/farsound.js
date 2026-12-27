// What reaches him from a long way off: wolves, the ice on a lake, trees splitting in the cold, and what the wind has to blow through where he stands.
// It only listens. Nothing here changes the game, wakes him or saves anything. src/audio.js makes the sounds.
// - Wolves call most from dusk to dawn, about four times as often in February as in May, and strangers answer mostly from October to the end of February (Yellowstone, "Why wolves howl"). Wind hides them.
// - Ice booms when it is a hand thick and the air is quickly getting colder, so it shrinks and cracks. Snow on it deadens the sound (Minnesota Sea Grant, "The sounds of ice").
// - Trees split when the sap freezes, near 20 below, with a crack like a rifle.
import { clamp, lerp, smooth } from './rng.js';
import { iceAt } from './season.js';
import { THINK } from './voice.js';

// Howls by month, January to December, against an ordinary month.
const WOLVES = [1.7, 2.4, 1.4, 0.9, 0.6, 0.6, 0.7, 0.9, 1.1, 1.3, 1.3, 1.4];
export const PER_HOUR = { wolves: 0.03, ice: 2.2, tree: 1.6 };          // at their best
const REST = { wolves: 300, ice: 6, tree: 5 };                          // game minutes between two of a kind, at least
const ICE_CARRIES = 1500, TREE_CARRIES = 170;                          // metres

const month = g => ((226 + g.t / 1440) % 365) / 365 * 12;
const R = (lo, hi) => lo + Math.random() * (hi - lo);

/** How likely each is just now, in calls an hour. water: from waterNear, or null. */
export function odds(g, water) {
  const w = g.env.weather, now = g.weather.at(g.t), falling = g.weather.at(g.t - 40).temp - g.weather.at(g.t + 20).temp;          // degrees F lost in an hour
  const m = month(g) - 0.5, i = Math.floor(m), year = lerp(WOLVES[(i + 12) % 12], WOLVES[(i + 13) % 12], m - i), l = g.env.light;
  const still = 1 - smooth(3, 8, w.wind), dry = 1 - smooth(0.05, 0.6, w.rain + (w.snow || 0));
  const dusk = smooth(0.02, 0.2, l) * (1 - smooth(0.5, 0.8, l));
  const trees = g._cover ? smooth(0.1, 0.5, g._cover.rain + g._cover.wind * 0.6) : 0, cold = now.temp - 19 * (g._cover && g._cover.high || 0);
  return {
    wolves: PER_HOUR.wolves * year * still * dry * Math.max(0.04 + 0.96 * (1 - smooth(0.2, 0.6, l)), 1.5 * dusk),
    ice: water ? PER_HOUR.ice * smooth(0.07, 0.16, water.ice) * smooth(0.4, 2.2, falling) * smooth(22, -12, now.temp) * (1 - smooth(5, 11, w.wind)) : 0,
    tree: PER_HOUR.tree * trees * smooth(-12, -32, cold) * (0.45 + 0.55 * smooth(0, 1.8, falling)) * (1 - smooth(5, 11, w.wind)),
  };
}

/** The nearest lake or pond big enough to boom: how far to its edge, which way, and how thick its ice is. Null if there is none in earshot. */
export function waterNear(g) {
  const P = g.world.places, p = g.p; if (!P || !(g.season.ice > 0.03)) return null; let best = null;
  for (const q of P.around(p.x, p.z, ICE_CARRIES, q => q.r || 0)) {
    if (q.kind !== 'lake' && q.kind !== 'pond' && !(q.kind === 'tarn' && q.sort > 1)) continue;
    const d = Math.max(0, P.edge(q, p.x, p.z)), big = q.kind === 'lake' ? 1 : 0.45, loud = big * (1 - d / (ICE_CARRIES * (0.4 + 0.6 * big)));
    if (loud > 0 && (!best || loud > best.loud)) best = { d, loud, big, x: q.x, z: q.z, ice: iceAt(g, q.x, q.z) };
  }
  return best;
}

/** What the wind blows through here, each 0 to 1: needles, leaves, open (nothing at all) and ridge. */
export function windThrough(g) {
  const p = g.p, c = g._cover || {}; let spruce = 0, birch = 0;
  for (const o of g.world.near(p.x, p.z, 22)) { if (o.gone) continue; const k = 1 - Math.hypot(o.x - p.x, o.z - p.z) / 24; if (o.kind === 'spruce') spruce += k; else if (o.kind === 'sapling') spruce += 0.3 * k; else if (o.kind === 'birch') birch += k; else if (o.kind === 'willow') birch += 0.25 * k; }
  const ridge = clamp(c.high || 0, 0, 1);
  return { needles: 1 - Math.exp(-spruce / 6), leaves: (1 - Math.exp(-birch / 4)) * clamp(g.season.leaves ?? 1, 0, 1), open: Math.exp(-(spruce + birch) / 6) * (1 - ridge), ridge };
}

const line = (g, key, hours, text) => { if (!g.asleep && !g.moment && (g.quiet || 0) > 6) g.mull(key, hours, text); };

/** Listens for him. Call listen(g) every frame; it gives back what was heard since the last time: { what, a: the way it came from in radians, near: 0 to 1, answer, dull }. */
export class Far {
  constructor() { this.g = null; }
  listen(g) {
    if (g !== this.g || g.t < this.t) { this.g = g; this.t = g.t; this.look = -1e9; this.last = { wolves: -1e9, ice: -1e9, tree: -1e9 }; }
    const dt = g.t - this.t; if (dt < 0.5) return []; this.t = g.t;
    if (g.t - this.look > 5) { this.look = g.t; this.water = waterNear(g); }
    const k = odds(g, this.water), out = [];
    for (const what in k) if (g.t - this.last[what] > REST[what] && Math.random() < k[what] * Math.min(dt, 20) / 60) { this.last[what] = g.t; out.push(this.make(g, what)); }
    return out;
  }
  make(g, what) {
    if (what === 'wolves') { const m = Math.floor(month(g)), strangers = m >= 9 || m < 2; line(g, 'farwolves', 60, THINK.farWolves); return { what, a: R(0, 6.283), near: R(0.15, 0.75), answer: Math.random() < (strangers ? 0.65 : 0.25) }; }
    if (what === 'ice') { const q = this.water, p = g.p; line(g, 'farice', 72, THINK.farIce); return { what, a: Math.atan2(q.x - p.x, q.z - p.z) + R(-0.5, 0.5), near: clamp(q.loud * R(0.7, 1.1), 0.05, 1), dull: smooth(0.04, 0.35, g.season.snow || 0) }; }
    const d = 12 + (TREE_CARRIES - 12) * Math.sqrt(Math.random()); line(g, 'fartree', 72, THINK.farTree); return { what, a: R(0, 6.283), near: 1 - d / (TREE_CARRIES * 1.1) };
  }
}
