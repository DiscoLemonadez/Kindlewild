// Roofs: what they hang from, what ground they cover, and how much weather each one really stops.
// A tarp or a bough lean-to hangs on a line between two anchors, a and b: trees or posts the player picks.
// Along the line is u, across it is v, both in metres from the middle. `side` is the side that reaches the ground (0 if neither does).
import { THINK } from './voice.js';
import { KINDS } from './world.js';
import { wornOf } from './canvas.js';
import { clamp, lerp } from './rng.js';
import { lineWhy, lineJob } from './drying.js';

export const SPAN = { tarp: [2.2, 6.5], leanto: [1.9, 3.7], line: [1.6, 7] };        // how far apart the anchors can stand
const TIES = { spruce: 1, birch: 1, snag: 1 };                       // young spruces bend, so they do not count
const RIDGE = { tarp: 2.1, tarpDown: 1.95, leanto: 1.85, line: 1.72 };
const COMPASS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const compass = (x, z) => COMPASS[(Math.round(Math.atan2(x, -z) / (Math.PI / 4)) + 8) % 8];     // north is -z, east is +x

export const isRoof = t => t.type === 'tarp' || t.type === 'leanto';
export const across = t => ({ x: Math.cos(t.rot), z: -Math.sin(t.rot) });
export const sideName = (t, s) => { const v = across(t); return compass(v.x * s, v.z * s); };
export const ridgeHeight = t => (t.type === 'tarp' && t.side ? RIDGE.tarpDown : RIDGE[t.type]);
// The covered ground: half its length along the line, and from where to where across it.
export function footprint(t) {
  const half = Math.min(1.45, t.span / 2 - 0.1);
  return t.type === 'tarp' && !t.side ? { half, from: -1.05, to: 1.05 } : { half: t.type === 'tarp' ? half : t.span / 2, from: -0.1, to: t.type === 'tarp' ? 1.55 : 1.6 };
}
export function local(t, x, z) {
  const dx = x - t.x, dz = z - t.z, v = across(t);
  return { u: dx * Math.sin(t.rot) + dz * Math.cos(t.rot), v: (dx * v.x + dz * v.z) * (t.side || 1) };
}
export function under(t, x, z, pad = 0) {
  const f = footprint(t), p = local(t, x, z);
  return Math.abs(p.u) < f.half + pad && p.v > f.from - pad && p.v < f.to + pad;
}
// Room to stand at this spot.
export function headroom(t, x, z) {
  const f = footprint(t), v = local(t, x, z).v, top = ridgeHeight(t);
  return t.side ? top * (1 - clamp(v / (f.to + 0.05), 0, 1)) : top - Math.abs(v) * 0.6;
}
// Where the bed goes: in the middle of the covered ground.
export function bedSpot(t) {
  if (!isRoof(t) || !t.side) return { x: t.x, z: t.z };
  const v = across(t);
  return { x: t.x + v.x * 0.7 * t.side, z: t.z + v.z * 0.7 * t.side };
}

/* What a roof stops, as shares from 0 to 1, for wind blowing towards (windX, windZ).
   warm is degrees F kept in at night; back is how much of a fire's heat the wall throws back. */
export function quality(t, skill = 5, windX = 0, windZ = 0) {
  const v = across(t), s = t.side || 0, facing = Math.max(0, -(windX * v.x + windZ * v.z) * s);      // 1 when the wind hits the closed side
  if (t.type === 'tarp') { const w = t.weights ? 0.14 : 0; return s ? { rain: 0.92 + w * 0.3, wind: lerp(0.18, 0.62, facing) + w, warm: 1.5 + w * 4, back: 0.12 } : { rain: 0.9 + w * 0.2, wind: 0.12 + w * 0.6, warm: 1, back: 0 }; }
  const full = t.thatch / 8, dry = 1 - 0.4 * (t.thatchWet || 0);
  const rain = clamp(Math.pow(full, 0.8) * (0.88 + skill * 0.01), 0, 0.96) * (1 - 0.25 * clamp(((t.thatchWet || 0) - 0.5) / 0.5, 0, 1)), moss = (t.moss || 0) / COAT, mud = (t.mud || 0) / COAT;
  // Moss lets the rain run down over it, and mud fills what is left. Each stops a share of what still came through, and the wind that found its way in.
  return { rain: 1 - (1 - rain) * (1 - 0.6 * moss) * (1 - 0.65 * mud), wind: full * lerp(0.25, 0.85 + 0.06 * moss + 0.05 * mud, facing), warm: 4 * full * dry + 1.6 * moss + 0.9 * mud, back: 0.3 * full + 0.06 * mud };
}

export const COAT = 4;          // layers of moss, and of mud over it, on a sloped wall
// Moss packs down and blows off, and boughs drop their needles, so a roof wants another armful every few days. Rain hurries it. The last few layers are held by the ribs.
const LAST = { hut: ['debris', 3, 34], leanto: ['thatch', 2, 60] };      // which layer, how few it stops at, and dry hours to lose one
export function settle(g, t, rain, dt) {
  if (t.type === 'leanto') weather(g, t, rain, dt);
  const L = LAST[t.type]; if (!L || !(t[L[0]] > L[1])) return;
  t.settled = (t.settled || 0) + dt / 60 / L[2] * (1 + Math.min(2, rain) * 1.5) * (1 - 0.15 * (t.moss || 0));          // moss on top holds the boughs in place
  if (t.settled >= 1) { t.settled = 0; t[L[0]]--; g.touch(t); if (Math.hypot(t.x - g.p.x, t.z - g.p.z) < 12) g.mull('settled', 30, THINK.settled); }
}

// Rain washes mud away a little at a time, and moss dries, slides and blows off, far slower while there is mud on it. Hours of steady rain, and hours of any weather, for one layer.
const MUD = 16, MOSS = 90;
function weather(g, t, rain, dt) {
  const near = Math.hypot(t.x - g.p.x, t.z - g.p.z) < 12, off = (key, by, least, say) => { if (!(t[key] > least)) return; t[key + 'Worn'] = (t[key + 'Worn'] || 0) + by; if (t[key + 'Worn'] < 1) return; t[key + 'Worn'] = 0; t[key]--; g.touch(t); if (near) g.mull(say, 30, THINK[say]); };
  off('mud', dt / 60 * (Math.min(2.5, rain) / MUD + 1 / 400), 0, 'mudRuns'); off('moss', dt / 60 / MOSS * (1 + Math.min(2, rain)) * (t.mud ? 0.35 : 1), 1, 'mossSlid');
}
/** What a lean-to was made of, back on the ground. The mud crumbles and is only earth again. */
export function scraps(g, t) { g.drop('pole', 1, 0.2, undefined, t.x, t.z); if (t.ribs) g.drop('sticks', t.ribs * 2, 0.2, undefined, t.x, t.z); if (t.thatch) g.drop('boughs', t.thatch, t.thatchWet || 0, undefined, t.x, t.z); if (t.moss) g.drop('debris', t.moss, 0.5, undefined, t.x, t.z); }

// How a felled trunk of this length lies on the land: its tilt, and how far to lift it so no part sinks in.
export function lie(world, t, L) {
  const base = world.height(t.x, t.z), h = k => world.height(t.x + Math.sin(t.rot) * k, t.z + Math.cos(t.rot) * k) - base, tilt = Math.atan2(h(L + 0.5) - h(0.5), L);
  let lift = -1; for (let k = 0.5; k <= L + 0.51; k += L / 8) lift = Math.max(lift, h(k) - Math.tan(tilt) * k);
  return { tilt, lift };
}

// ---------- choosing where to tie ----------
export const anchorOf = o => ({ id: o.id, kind: o.kind || o.type, x: o.x, z: o.z, ...(o.fork ? { fork: 1 } : {}) });
export function canTie(o) { return !o.gone && (o.type === 'post' || !!TIES[o.kind]) && !(o.kind && o.scale < 0.55); }
export function anchorsNear(g, x, z, r) {
  const out = [];
  for (const o of g.world.near(x, z, r)) if (canTie(o) && Math.hypot(o.x - x, o.z - z) <= r) out.push(anchorOf(o));
  for (const t of g.thingsNear(x, z, r, 'post')) out.push(anchorOf(t));
  return out;
}
export function between(type, a, b) {
  return { type, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, rot: Math.atan2(b.x - a.x, b.z - a.z), span: Math.hypot(b.x - a.x, b.z - a.z), side: 0, a, b };
}
// Is anything standing in the strip of ground from v = lo to hi?
export function blockedBy(g, t, lo, hi) {
  const half = Math.min(1.45, t.span / 2);
  const hit = o => { const p = local({ ...t, side: 0 }, o.x, o.z); return Math.abs(p.u) < half + 0.1 && p.v > lo && p.v < hi; };
  for (const o of g.world.near(t.x, t.z, 4)) if (KINDS[o.kind].solid && o.kind !== 'willow' && !o.gone && o.id !== t.a.id && o.id !== t.b.id && hit(o)) return `A ${KINDS[o.kind].name.toLowerCase()} is in the way`;
  for (const o of g.things) if (o !== t && !['pile', 'bed', 'stump', 'pack'].includes(o.type) && o.id !== t.a.id && o.id !== t.b.id && hit(o)) return { fire: 'The fire is right underneath', hut: 'The hut is in the way', trunk: 'A felled tree is in the way', post: 'A post is in the way', pit: 'The hole is right underneath' }[o.type] || 'Another shelter is in the way';
  return null;
}
/** A pole lies in a fork by itself. Any other end has to be lashed. */
export const noCord = (g, type, a, b) => (type === 'leanto' && !(a.fork && b.fork) && !g.has('cord') ? 'Needs cord to lash the end that has no fork' : null);
// Why these two will not do, or null if they will.
export function whyNot(g, type, a, b) {
  if (type === 'line') return a.id === b.id ? 'Pick a second one' : g.world.bank((a.x + b.x) / 2, (a.z + b.z) / 2) < 0.5 ? 'That’s over the water' : lineWhy(g, a, b);
  const [lo, most] = SPAN[type], hi = most + (type === 'tarp' && g.has('rope') ? 2.5 : 0), d = Math.hypot(a.x - b.x, a.z - b.z);
  if (a.id === b.id) return 'Pick a second one';
  if (d < lo) return 'Too close together';
  if (d > hi) return type === 'tarp' ? 'Too far for the ropes' : 'Too far for one pole';
  if (Math.abs(g.world.height(a.x, a.z) - g.world.height(b.x, b.z)) > 1) return 'The ground is too steep here';
  if (g.world.bank((a.x + b.x) / 2, (a.z + b.z) / 2) < 0.5) return 'That’s over the water';
  const t = between(type, a, b);
  return type === 'tarp' ? blockedBy(g, t, -0.85, 0.85) : blockedBy(g, t, -0.4, 0.4);
}
/** Turns a forked post so that the pole lies in it and the short arm holds it from the open side. */
export function faceFork(g, t) { for (const e of [t.a, t.b]) if (e.fork) { const post = g.things.find(q => q.id === e.id); if (post) { post.turn = t.rot + (t.side < 0 ? Math.PI : 0); g.touch(post); } } }
// The job of hanging it, once both ends are chosen.
export function hang(g, type, a, b) {
  if (type === 'line') return lineJob(g, a, b);
  const t = between(type, a, b), sk = (1.2 - g.body.skills.shelter * 0.05) * (1.1 - g.body.skills.knots * 0.04), tarp = type === 'tarp', forks = !!a.fork + !!b.fork;
  return {
    label: tarp ? 'String up the tarp' : forks ? 'Lay the ridgepole in the fork' : 'Lash up a ridgepole', time: (tarp ? 3.5 : 5 - forks * 1.5) * sk, met: tarp ? 2.8 : 3.8, at: { x: t.x, z: t.z }, reach: 1.4, pose: 'reach', sound: tarp ? 'rustle' : 'wood',
    can: () => (tarp ? (g.has('tarp') ? null : 'I no longer have the tarp.') : g.has('pole') ? null : 'I need a long pole for that.') || noCord(g, type, a, b) || whyNot(g, type, a, b),
    done: () => {
      const old = tarp && g.take('tarp'); if (!tarp) { g.take('pole'); if (forks < 2) g.take('cord'); }
      const long = tarp && t.span > SPAN.tarp[1] && g.stack('rope'); if (long) { t.rope = { used: long.used || 0 }; g.take('rope', 1, long); }      // a rope makes a longer ridge line
      const made = g.addThing({ ...t, bed: 0, bedWet: 0, ...(tarp ? wornOf(old) : { ribs: 0, thatch: 0, thatchWet: 0 }) });
      if (!tarp) faceFork(g, made);
      g.gain('shelter', tarp ? 0.05 : 0.12); g.gain('knots', tarp ? 0.06 : 0.1);
      g.say(tarp ? THINK.tarpUp : forks ? THINK.poleLaid : THINK.poleUp);
      if (tarp) g.first('roof', '');
    },
  };
}

// ---------- in words ----------
const share = k => (k > 0.88 ? 'nearly all' : k > 0.6 ? 'most' : k > 0.3 ? 'some' : k > 0.08 ? 'a little' : 'none');
// What is over the character's head now: { level, word, note }, or null in the open.
export function sheltered(env) {
  const c = env.roof;
  if (!c.name) return env.shelter.rain > 0.45 && env.weather.rain > 0.05 ? { level: 0, word: 'Under the branches', note: `They catch ${share(env.shelter.rain)} of the rain.` } : null;
  const note = `${c.name}. Stops ${share(c.rain)} of the rain and ${share(c.wind)} of the wind. ${c.warm > 6 ? 'Holds warmth well.' : c.warm > 2.4 ? 'Holds some warmth.' : 'Holds almost no warmth.'}`;
  const good = c.rain * 0.5 + c.wind * 0.3 + Math.min(1, c.warm / 8) * 0.2;
  return good > 0.8 ? { level: -1, word: 'Well sheltered', note } : c.rain > 0.55 ? { level: -1, word: 'Sheltered', note } : { level: 0, word: 'Poorly sheltered', note: note + ' It needs more on it.' };
}
