// What stands between a spot and the wind, worked out at the spot itself. Anything solid counts, whoever put it there: a wall on its own, a boulder,
// a snow wall, the low side of a tarp, stacked wood. The same goes for heat: what stands in its way, and what throws it back.
// Wind behind a wall is weakest close in, comes back over a dozen wall heights, and leaks in round the ends (University of Nebraska, "How windbreaks work").
import { KINDS, tall } from './world.js';
import { STYLES, heightOf, halfOf, roomAt } from './rooms.js';
import { isRoof, across, footprint, quality, compass } from './shelter.js';
import { LODGES } from './lodges.js';
import { windowStop, isOpen } from './windows.js';
import { clamp, smooth } from './rng.js';
import { THINK, pick } from './voice.js';

const REACH = 18;
/** One thing as something in the wind's way: { x, z, h, stop, solid } with either r (round) or c, s, half (a straight piece). solid: how well it stops and returns heat. null if it stops nothing. */
export function barrier(t) {
  const straight = (half, h, stop, solid, s = -Math.sin(t.rot)) => ({ of: t, x: t.x, z: t.z, c: Math.cos(t.rot), s, half, h, stop, solid }), round = (r, h, stop, solid) => ({ of: t, x: t.x, z: t.z, r, h, stop, solid });
  if (t.type === 'wall') return t.done ? straight(halfOf(t), heightOf(t), Math.min(0.97, STYLES[t.style].wind + (t.chink ? 0.11 : 0)) * (t.door ? 0.6 : windowStop(t)), (t.style === 'brush' ? 0.4 : 1) * (isOpen(t) ? 0.8 : 1)) : null;
  if (t.type === 'snowwall') return straight(0.95, t.h, 0.86, 0.7);
  if (isRoof(t)) {
    if (!t.side) return null; const v = across(t), full = t.type === 'tarp' ? 0.85 : 0.85 * t.thatch / 8;          // the side that comes down to the ground
    return full > 0.05 ? { of: t, x: t.x + v.x * t.side * 0.75, z: t.z + v.z * t.side * 0.75, c: v.z, s: -v.x, half: footprint(t).half, h: 1.35, stop: full, solid: 0 } : null;
  }
  if (t.type === 'lodge') { const K = LODGES[t.kind]; return t.done ? round(Math.min(...K.size) / 4, 1.5, K.wind * Math.min(1, t.done / 6), 0.8) : null; }
  if (t.type === 'hut') return t.debris > 1 ? round(0.9, 0.9, 0.95 * Math.min(1, t.debris / 6), 0.6) : null;
  if (t.type === 'pile' && t.stack) { const n = t.items.reduce((n, s) => n + s.n * ({ round: 3, thinlog: 1.2, split: 1, pole: 1.5 }[s.id] || 0.6), 0); return n > 8 ? straight(0.7, Math.min(0.95, 0.3 + n / 40), 0.8, 0.8) : null; }
  return null;
}
/** Everything near a spot that can stop wind. */
export function barriers(g, x, z, reach = REACH) {
  const out = []; for (const t of g.things) if (Math.hypot(t.x - x, t.z - z) < reach) { const b = barrier(t); if (b) out.push(b); }
  for (const o of g.world.large(x, z, reach)) out.push({ of: o, x: o.x, z: o.z, r: KINDS[o.kind].solid * o.scale, h: tall(o), stop: 0.96, solid: 1 });
  return out;
}
// How far along a line of sight (from x, z towards dx, dz) a barrier is met, or -1.
function hit(b, x, z, dx, dz) {
  const px = b.x - x, pz = b.z - z;
  if (b.r) { const a = px * dx + pz * dz, off = Math.abs(px * dz - pz * dx); if (off > b.r) return -1; const back = Math.sqrt(b.r * b.r - off * off); return a + back < 0 ? -1 : Math.max(0, a - back) || 0; }
  const cross = dx * b.s - dz * b.c; if (Math.abs(cross) < 1e-4) return -1;
  const far = (px * b.s - pz * b.c) / cross, on = (px * dz - pz * dx) / cross; return far > 0 && Math.abs(on) < b.half + 0.03 ? far : -1;
}
// The wind swings from side to side as it blows, so a short wall helps less than a long one.
const FAN = []; for (let k = -5; k <= 5; k++) FAN.push([k * 0.13, Math.exp(-((k / 3.1) ** 2))]);
const WHOLE = FAN.reduce((n, q) => n + q[1], 0);
/** The share of the wind that still gets to a spot, 1 in the open. high: how far up it matters, in metres. skip: what is already counted another way. */
export function passes(g, x, z, from, { high = 1.5, skip = null, list = barriers(g, x, z) } = {}) {
  if (!list.length) return 1; let sum = 0;
  for (const [a, w] of FAN) {
    const dx = -Math.sin(from + a), dz = -Math.cos(from + a); let left = 1;
    for (const b of list) { if (skip && skip(b.of)) continue; const d = hit(b, x, z, dx, dz); if (d < 0) continue; left *= 1 - b.stop * Math.min(1, b.h / high) * (1 - smooth(3, 13, d / b.h)); }
    sum += left * w;
  }
  return Math.max(0.05, sum / WHOLE);
}
/** Left out because the roof he is under, or the room he is in, already answers for it. */
export const ownWalls = roof => of => of === roof.thing || !!(roof.room && roof.room.walls && roof.room.walls.includes(of));
/** The same for him or for a fire, whichever `who` is. Worked out again when that has moved, something was built, or a minute has passed. */
export function windAt(g, x, z, roof, high, who) {
  const kept = who && (g.leeKept ||= new Map()).get(who), from = g.weather.at(g.t).from; if (kept && kept.x === x && kept.z === z && kept.from === from && kept.high === high && kept.roof === roof.thing && kept.built === g.built && g.t - kept.t < 1 && g.t >= kept.t) return kept.k;
  const k = passes(g, x, z, from, { high, skip: ownWalls(roof) }); if (who) g.leeKept.set(who, { x, z, from, high, roof: roof.thing, built: g.built, t: g.t, k }); return k;
}

/** How much of the way round a spot is closed in by walls close by, 0 to 1. Walls set under a tarp keep in what warmth there is. */
export function closedIn(g, x, z, list = barriers(g, x, z, 5)) {
  if (!list.length) return 0; let n = 0; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + 0.1; let k = 0; for (const b of list) { const d = hit(b, x, z, Math.sin(a), Math.cos(a)); if (d >= 0 && d < 3.4) k = Math.max(k, b.stop * smooth(0.35, 1.2, b.h)); } n += k / 16; } return n;
}

// ---------- heat ----------
/** What becomes of a fire's heat on the way to a spot: a wall between them stops it, and one behind the fire or behind him gives some back. */
export function heatShare(g, fire, at, roof) {
  const list = barriers(g, fire.x, fire.z, 6), d = Math.hypot(at.x - fire.x, at.z - fire.z) || 0.01, dx = (at.x - fire.x) / d, dz = (at.z - fire.z) / d, skip = ownWalls(roof); let share = 1, back = 0;
  for (const b of list) if (b.solid && b.h > 0.6 && !skip(b.of)) { const k = hit(b, fire.x, fire.z, dx, dz); if (k >= 0 && k < d - 0.05 && !(b.r && Math.hypot(at.x - b.x, at.z - b.z) < b.r)) share = Math.min(share, 1 - 0.9 * Math.max(0.6, b.solid)); }
  const gives = (x, z, ax, az, near, most) => { let best = 0; for (const a of [-0.5, 0, 0.5]) { const c = Math.cos(a), s = Math.sin(a), ux = ax * c - az * s, uz = ax * s + az * c; let k = 0; for (const b of list) if (b.solid && !skip(b.of)) { const q = hit(b, x, z, ux, uz); if (q >= 0) k = Math.max(k, b.solid * Math.min(1, b.h / 0.9) * smooth(near, near * 0.45, q)); } best += k / 3; } return best * most; };
  back = gives(fire.x, fire.z, -dx, -dz, 2.4, 0.26) + gives(at.x, at.z, dx, dz, 1.8, 0.14);
  return share * (1 + Math.min(0.5, back));
}

/* A boulder beside a fire. In two or three hours the warmth goes about a hand's width into the granite, a couple of hundred kilos of it,
   and it takes most of a night to come out again. g.rocks keeps how warm each one is, 0 to 1, and which way its warm face looks. */
const WARM = 170, COOL = 290;           // minutes
export function stepRocks(g, dt, rain) {
  const R = g.rocks, fed = new Set(); for (const id in R) R[id].w *= Math.exp(-dt / COOL * (1 + rain * 1.5));
  for (const t of g.things) if (t.type === 'fire' && t.fire.heat > 1) for (const o of g.world.boulders(t.x, t.z, 4)) {
    const gap = Math.hypot(o.x - t.x, o.z - t.z) - KINDS.boulder.solid * o.scale; if (gap > 1.5) continue;
    const r = R[o.id] ||= { w: 0, a: 0 }, k = Math.min(1.3, t.fire.heat / 8) * smooth(1.5, 0.5, gap); r.w += (1 - r.w) * (1 - Math.exp(-dt / WARM * k)); r.a = Math.atan2(t.x - o.x, t.z - o.z); fed.add(o.id);
  }
  for (const id in R) if (R[id].w < 0.01 && !fed.has(id)) delete R[id];
}
/** Watts from the warm face of a boulder on someone near it, and which boulder that is. */
export function rockWatts(g, x, z) {
  let watts = 0, rock = null; if (Object.keys(g.rocks).length) for (const o of g.world.boulders(x, z, 5)) {
    const r = g.rocks[o.id]; if (!r) continue; const gap = Math.max(0.2, Math.hypot(o.x - x, o.z - z) - KINDS.boulder.solid * o.scale), side = Math.cos(Math.atan2(x - o.x, z - o.z) - r.a);
    const k = 85 * r.w * smooth(-0.1, 0.6, side) / (1 + (gap / 1.1) ** 2); if (k > watts) { watts = k; rock = o; }
  }
  return { watts, rock };
}

// ---------- in his own words ----------
const NAME = o => (o.kind === 'boulder' ? 'rock' : o.kind === 'roots' ? 'old stump' : { wall: 'wall', snowwall: 'snow wall', tarp: 'tarp', leanto: 'sloped wall', hut: 'hut', pile: 'wood stack', lodge: 'shelter' }[o.type]);
/** What stops the most wind at a spot, or null. */
export function mainBreak(g, x, z, from) { const list = barriers(g, x, z); let best = 0.12, of = null; for (const b of list) { const k = 1 - passes(g, x, z, from, { list: [b] }); if (k > best) { best = k; of = b.of; } } return of; }
export function windWords(g) {
  const w = g.weather.at(g.t), p = g.p, s = Math.sin(w.from), c = Math.cos(w.from), at = compass(-s, -c), say = l => pick(l, g.heard ||= {}), trees = g.world.windShelter(p.x, p.z), room = roomAt(g, p.x, p.z);
  if (w.wind < 1.2) return say(THINK.windNone);
  const force = say(w.wind < 4 ? THINK.windLight : w.wind < 9 ? THINK.windSome : THINK.windHard).replace('#', at);
  if (room) return `${force} ${say(THINK.windIndoors)}`;
  const by = mainBreak(g, p.x, p.z, w.from), left = windAt(g, p.x, p.z, { thing: null });
  return `${force} ${by ? say(left < 0.45 ? THINK.windStopped : THINK.windPartly).replace('#', NAME(by)) : say(trees > 0.55 ? THINK.windTrees : THINK.windOpen)}`;
}
