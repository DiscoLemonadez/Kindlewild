// Stretched cloth and the weather: a tarp hung on a line, or one drawn over walls. Snow bellies it down, wind makes it flap, a hard blow
// works the lines loose, and only then does it tear. Stones or logs along the edges, or a side pegged to the ground, let it stand far more.
// Real tarps go the same way: the flapping jerks pegs and ties loose first, and cloth that is free to snap rips from its edge inward.
import { lerp, clamp, smooth } from './rng.js';
import { windAt } from './lee.js';
import { rooms } from './rooms.js';
import { snowOn, clearSnow } from './season.js';
import { useUp } from './gear.js';
import { THINK } from './voice.js';
import { stepDrape } from './drape.js';

/** A tarp in use as a roof, whichever way it is held up. */
export const isCloth = t => t.type === 'tarp' || (t.type === 'roof' && t.skin === 'tarp' && !!t.cover);
/** What the cloth itself remembers when it is taken down and put up again. */
export const wornOf = t => (t.holes > 0 || t.tear > 0 || t.seam > 0 ? { holes: t.holes || 0, tear: t.tear || 0, seam: t.seam || 0 } : undefined);
/** The wind that reaches the cloth, after trees, boulders and any wall but its own. */
export function clothWind(g, t) {
  t.calm ??= g.world.windShelter(t.x, t.z);
  const room = t.type === 'roof' ? rooms(g).find(r => r.roof === t) : null;
  return g.env.weather.wind * (1 - t.calm) * windAt(g, t.x, t.z, { thing: t, room }, 2, 'cloth' + t.id);
}
/** How hard it can blow before the lines start to give. */
export const HOLD = { flat: 9, low: 11, weights: 8 };
export const holdOf = t => (t.type === 'tarp' && !t.side ? HOLD.flat : HOLD.low) + (t.weights ? HOLD.weights : 0);
const LOOSEN = 0.055, RIP = 0.05, MOST = 0.8, GRACE = 90, RIPS = 0.65;          // per hour and per unit of wind too much; minutes between his noticing and the first damage; how loose it is before it can tear
const near = (g, t, r) => Math.hypot(t.x - g.p.x, t.z - g.p.z) < r;

export function stepCanvas(g, dt) {
  stepDrape(g);
  for (const t of g.things) if (isCloth(t)) {
    const over = clothWind(g, t) - holdOf(t); if (over <= 0) continue; const h = dt / 60, was = t.loose || 0, torn = t.tear || 0;
    t.loose = Math.min(1, was + over * LOOSEN * h); if ((was < RIPS) !== (t.loose < RIPS)) g.touch(t);
    if (t.loose > 0.2 && t.told === undefined && near(g, t, 14)) {
      if (g.asleep) { if (near(g, t, 5)) { g.wake(THINK.tarpWake, 'bad'); t.told = g.t; } }
      else { g.mull('tarploose', 3, THINK.tarpLoose, 'bad'); if (g.said.tarploose >= g.t - 180) t.told = g.t; }
    }
    // It never tears before he has had time to do something about it. With nobody there it only flaps.
    if (t.loose < RIPS || t.told === undefined || g.t - t.told < GRACE || torn >= MOST) continue;
    t.tear = Math.min(MOST, torn + over * RIP * h); if (Math.floor(t.tear * 12) !== Math.floor(torn * 12)) g.touch(t);
    if (torn < 0.1 && t.tear >= 0.1 && near(g, t, 20)) { if (g.asleep) { if (near(g, t, 5)) g.wake(THINK.tarpRip, 'bad'); } else g.mull('tarprip', 3, THINK.tarpRip, 'bad'); }
  }
}
/** What sag, slack and a tear let through. Changes the roof's numbers in place. Burn holes are counted for both kinds elsewhere. */
export function weaken(q, t) {
  const sag = t.sag || 0, tear = t.tear || 0, loose = t.loose || 0;
  q.rain *= (1 - 0.35 * sag) * (1 - 0.45 * tear) * (1 - 0.08 * loose); q.wind *= (1 - (t.type === 'tarp' ? 0.4 : 0.1) * sag) * (1 - 0.3 * tear) * (1 - 0.2 * loose); return q;
}
/** Stones and logs go back on the ground when the cloth comes away. */
export function dropWeights(g, t) { if (!t.weights) return; const log = t.weighed === 'round'; t.weights = 0; g.drop(log ? 'round' : 'stone', log ? 2 : 4, 0.1, undefined, t.x, t.z); }

// ---------- its shape, shared by the picture and by the room under it ----------
/** How far snow presses it down: out goes from 0 at the ridge to 1 at the edge or the wall. A side pegged low has less room to belly. */
export const bellied = (t, out) => (t.sag || 0) * (t.type === 'roof' ? 0.24 * Math.sin(Math.PI * out) : t.side ? 0.08 * (1 - out) + 0.08 * Math.sin(Math.PI * out) : 0.09 + 0.25 * Math.sin(Math.PI * Math.min(1, out)));
/** How far the corner that has come untied hangs down. u: -1 to 1 along the ridge. out: 0 at the ridge to 1 at the edge, on that corner's side. */
export const cornerOf = (u, out) => smooth(0.25, 1, u) * smooth(0.35, 1, out);
export const hangs = (t, u, out) => ((t.loose || 0) >= RIPS && !t.side ? 0.34 * cornerOf(u, out) : 0);
export const untied = t => (t.loose || 0) >= RIPS;

// ---------- looking after it ----------
export function clothEntries(g, t, at, job) {
  const by = { reach: t.type === 'roof' ? 1.4 : 1.3, pose: 'reach', sound: 'rustle' }, learn = () => { g.gain('shelter', 0.05); g.touch(t); }, taut = () => { t.loose = 0; t.told = undefined; };
  if (snowOn(g, t) > 0.03) job('Knock the snow off the tarp', 1.2, 3.4, () => { clearSnow(g, t); t.sag = 0; t.bare = true; g.touch(t); g.say(THINK.knocked); }, { ...by, note: (t.sag || 0) > 0.4 ? 'It’s sagging badly' : 'Before the weight builds up' });
  if (t.loose > 0.08) job('Tighten the lines', 1.5, 2.6, () => { taut(); g.gain('knots', 0.05); learn(); g.say(THINK.tarpTight); }, { ...by, note: untied(t) ? 'One corner has come right off' : 'They’ve worked loose in the wind' });
  if (t.tear > 0.01) job('Stitch up the tear', 8, 1.8, () => { mend(g, t); learn(); g.say(THINK.tarpSewn); }, { ...by, why: g.has('sewing') || g.has('cord') ? null : 'Needs a sewing kit, or cord to lace it with', note: g.has('sewing') || !g.has('cord') ? undefined : 'Laced shut with cord' });
  if (!t.weights) {
    const lay = (id, n) => () => { g.take(id, n); t.weights = 4; t.weighed = id; taut(); learn(); g.say(THINK.tarpWeighed); }, note = 'Holds in a hard blow, and keeps more wind and rain out';
    job('Weigh the tarp down with stones', 2, 3, lay('stone', 4), { ...by, pose: t.type === 'roof' ? 'reach' : 'kneel', uses: ['stone'], sound: 'stone', why: g.count('stone') >= 4 ? null : `Needs four stones, I have ${g.count('stone')}`, note });
    if (g.count('round') >= 2) job('Lay two logs along its edges', 2, 4.4, lay('round', 2), { ...by, pose: t.type === 'roof' ? 'reach' : 'kneel', uses: ['round'], sound: 'wood', note });
  }
}
/** Works on a hung tarp and on one lying folded in the pack. */
export function mend(g, t) { if (g.has('sewing')) useUp(g, 'sewing', 0.08); else g.take('cord'); t.seam = Math.max(t.seam || 0, t.tear || 0); t.tear = 0; }
/** Added to what he says when he looks it over. */
export const clothWords = (g, t) => [
  (t.sag || 0) > 0.3 ? 'Snow has it bellied right down.' : '', untied(t) ? 'One corner’s flying loose.' : t.loose > 0.2 ? 'The lines have gone slack.' : '',
  t.tear > 0.01 ? (t.tear > 0.4 ? 'There’s a long tear in it.' : 'There’s a tear in it.') : t.holes > 0 ? 'Sparks have burnt holes in it.' : '', t.weights ? 'The edges are weighed down.' : '',
].filter(Boolean).join(' ');
/** How hard it moves right now, for the picture and the sound: 0 hangs still, 1 snaps. */
export const flapOf = (g, t) => clamp(clothWind(g, t) / 15, 0, 1.3) * (t.weights ? 0.5 : 1) * (1 - 0.7 * (t.sag || 0)) * lerp(0.75, 1.25, t.loose || 0);
