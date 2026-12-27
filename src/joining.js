// Walls that run up against something rooted: a tree, a post, a boulder, an upturned stump. Logs are cut to the length that is left, so nothing stays open.
// The ends go right up to it: into the bark of a tree, and to the face of the rock, each log as far as the rock lets it (drawn in roomart.js).
import { KINDS } from './world.js';
import { halfOf } from './rooms.js';
import { isRoof, footprint, across } from './shelter.js';

const TREES = { spruce: 0.05, birch: 0.05, snag: 0.05, char: 0.05 };          // how near the middle of the trunk a wall ends
const NAME = { spruce: 'spruce', birch: 'birch', snag: 'dead spruce', char: 'burnt spruce', boulder: 'boulder', roots: 'upturned stump', post: 'post' };
export const FAR = 4.3;          // the widest gap one order closes
const LEAST = 0.36;              // narrower than this, the piece beside it is stretched instead
const rotOf = (dx, dz) => Math.atan2(-dz, dx), dirOf = t => [Math.cos(t.rot), -Math.sin(t.rot)];

/** The corners of the ground under a tarp or a sloped wall, as [along, out], and the lines a wall can stand on between them. */
function plan(t) {
  const f = footprint(t), half = f.half - 0.03, end = t.span / 2 - half < 0.5 ? t.span / 2 : half, open = !t.side, u = [Math.sin(t.rot), Math.cos(t.rot)], v = across(t), s = t.side || 1, P = (a, b) => [t.x + u[0] * a + v.x * s * b, t.z + u[1] * a + v.z * s * b];
  // One pegged down has its high side open and two ends that slope to the ground. One hung high has two long sides, and two ends that rise to the ridge.
  return open ? { P, corners: [[-half, -0.98], [half, -0.98], [-half, 0.98], [half, 0.98]], lines: [-1, 1].flatMap(k => [[[-half, k * 0.98], [half, k * 0.98]], [[k * half, -0.98], [k * half, 0]], [[k * half, 0], [k * half, 0.98]]]) }
    : { P, corners: [[-end, -0.18], [end, -0.18], [-half, 1.42], [half, 1.42]], lines: [[[-end, -0.18], [end, -0.18]], [[-half, -0.18], [-half, 1.42]], [[half, -0.18], [half, 1.42]]] };
}
/** The pieces that close each side of a roof. */
export function edges(t) {
  const { P, lines } = plan(t); return lines.flatMap(([a, b]) => { const p = P(...a), q = P(...b), dx = q[0] - p[0], dz = q[1] - p[1], gap = Math.hypot(dx, dz); return cut(p[0], p[1], { dx: dx / gap, dz: dz / gap, gap }, t.id, t.id); });
}
/** What a wall can end against near a spot: { id, x, z, r, name, rock }. r: how far from its middle the wall stops. */
export function rooted(g, x, z, reach) {
  const out = [];
  for (const o of g.world.near(x, z, reach)) if (!o.gone && Math.hypot(o.x - x, o.z - z) < reach + 1) {
    if (o.kind in TREES && o.scale >= 0.55) out.push({ id: o.id, x: o.x, z: o.z, r: TREES[o.kind], name: NAME[o.kind], tree: true });
    else if (o.kind === 'boulder' || o.kind === 'roots') out.push({ id: o.id, x: o.x, z: o.z, r: KINDS[o.kind].solid * o.scale - 0.05, name: NAME[o.kind], rock: true });
  }
  for (const t of g.things) if (t.type === 'post' && Math.hypot(t.x - x, t.z - z) < reach) out.push({ id: t.id, x: t.x, z: t.z, r: 0.03, name: NAME.post, tree: true });
  for (const t of g.things) if (isRoof(t) && Math.hypot(t.x - x, t.z - z) < reach + 2) {
    const { P, corners } = plan(t); for (const [a, b] of corners) { const p = P(a, b), q = P(a + Math.sign(a), b); out.push({ id: t.id, x: p[0], z: p[1], r: 0, name: t.type === 'tarp' ? 'tarp' : 'sloped wall', corner: true, own: [t.a.id, t.b.id], out: [q[0] - p[0], q[1] - p[1]] }); }
  }
  // The tree or post that holds up the corner of a tarp is met by meeting that corner.
  return out.filter(o => o.corner || !out.some(q => q.corner && q.own.includes(o.id) && Math.hypot(q.x - o.x, q.z - o.z) < 0.3));
}
// The line from a point to where a wall going that way would meet it. Straight on, if that still meets it well, or else to its middle.
function meet(x, z, s, dx, dz) {
  const px = s.x - x, pz = s.z - z, d = Math.hypot(px, pz); if (d < s.r + 0.02) return null;
  if (dx !== undefined) { const on = px * dx + pz * dz, off = Math.abs(px * dz - pz * dx); if (on > 0 && off < (s.rock ? s.r * 0.6 : 0.09)) return { dx, dz, gap: on - Math.sqrt(Math.max(0, s.r * s.r - off * off)), bend: 0 }; }
  return { dx: px / d, dz: pz / d, gap: d - s.r, bend: dx === undefined ? 0 : Math.acos(Math.max(-1, Math.min(1, (px * dx + pz * dz) / d))) };
}
// A gap cut into equal pieces, none longer than a man would carry.
function cut(x, z, m, from, to) {
  const n = Math.max(1, Math.round(m.gap / 1.1)), len = m.gap / n, rot = rotOf(m.dx, m.dz);
  return Array.from({ length: n }, (_, i) => ({ x: x + m.dx * len * (i + 0.5), z: z + m.dz * len * (i + 0.5), rot, len, free: true, grip: [i ? null : from, i === n - 1 ? to : null] }));
}
/** The two ends of a wall that nothing has been joined to yet: { x, z, dx, dz, e }, the way it points and which end it is. */
export function openEnds(g, t) {
  const [cx, cz] = dirOf(t), h = halfOf(t), out = [];
  for (const e of [-1, 1]) {
    const id = t.grip && t.grip[e < 0 ? 0 : 1]; if (id && (!String(id).startsWith('t') || g.things.some(q => q.id === id))) continue; const x = t.x + cx * h * e, z = t.z + cz * h * e;
    if (g.things.some(q => { if (q === t || q.type !== 'wall') return false; const [a, b] = dirOf(q), l = halfOf(q), k = Math.max(-l, Math.min(l, (x - q.x) * a + (z - q.z) * b)); return Math.hypot(q.x + a * k - x, q.z + b * k - z) < 0.25; })) continue;
    out.push({ x, z, dx: cx * e, dz: cz * e, e });
  }
  return out;
}
/** Everywhere near a point where a piece would stand against something rooted, in the form pieces.js wants. */
export function against(g, x, z) {
  const out = [], near = rooted(g, x, z, 6), give = (list, s, off, lone) => { for (const q of list) if (Math.hypot(q.x - x, q.z - z) < 1.6) out.push({ ...q, to: s, off, near: 0.95, lone }); };
  // from the end of a wall, all the way across
  for (const t of g.things) if (t.type === 'wall' && Math.hypot(t.x - x, t.z - z) < 6) for (const q of openEnds(g, t)) for (const s of near) {
    const m = meet(q.x, q.z, s, q.dx, q.dz); if (m && m.gap >= LEAST && m.gap < FAR && m.bend < 1.9) give(cut(q.x, q.z, m, null, s.id), s, (!t.free && m.gap > 1.3 ? 0.45 : -0.1) + m.bend * 0.1, !t.free);          // a building on the grid stays on it, unless the next piece already meets something
  }
  // from one of them to the other
  near.forEach((a, i) => { for (const b of near.slice(i + 1)) { if ((a.corner && b.corner) || near.some(q => q.own && q.own.includes(a.id) && q.own.includes(b.id)) || (a.own && a.own.includes(b.id)) || (b.own && b.own.includes(a.id))) continue; const d = Math.hypot(b.x - a.x, b.z - a.z), gap = d - a.r - b.r; if (gap < LEAST || gap > FAR + 1) continue; const dx = (b.x - a.x) / d, dz = (b.z - a.z) / d; give(cut(a.x + dx * a.r, a.z + dz * a.r, { dx, dz, gap }, a.id, b.id), b, 0); } });
  // out from one, whichever way he points
  for (const s of near) { if (s.corner) { const [dx, dz] = s.out; give([{ x: s.x + dx * 0.5, z: s.z + dz * 0.5, rot: rotOf(dx, dz), free: true, len: 1, grip: [s.id, null] }], s, 0.05, true); continue; } const d = Math.hypot(x - s.x, z - s.z); if (d < 0.05 || d > s.r + 1.7) continue; const dx = (x - s.x) / d, dz = (z - s.z) / d; out.push({ x: s.x + dx * (s.r + 0.5), z: s.z + dz * (s.r + 0.5), rot: rotOf(dx, dz), free: true, len: 1, grip: [s.id, null], to: s, off: 0.05, any: true, near: s.rock ? 1.1 : 0.7, lone: !s.rock }); }
  return out;
}

/** What would close the gap between a wall and whatever rooted stands beyond its ends: [{ s, list }] with the pieces to add, or { s, slide } where the last piece only has to be longer. */
export function gapsOf(g, t) {
  const out = [];
  for (const q of openEnds(g, t)) {
    let best = null, least = 9; for (const s of rooted(g, q.x, q.z, FAR + 1.6)) { const m = meet(q.x, q.z, s, q.dx, q.dz); if (!m || m.gap > FAR || m.bend > 0.95) continue; const d = m.gap + m.bend * 1.5; if (d < least) { least = d; best = { s, m }; } }
    if (!best) continue; const { s, m } = best;
    if (m.gap < LEAST) { if (m.bend < 0.3 && (!s.corner || m.gap > 0.06)) out.push({ s, slide: { e: q.e, by: Math.max(0, m.gap) } }); } else out.push({ s, list: cut(q.x, q.z, m, null, s.id) });
  }
  return out;
}
/** The last piece made longer, so that its end reaches. */
export function stretch(t, { e, by }, id) { const [cx, cz] = dirOf(t); t.len = Math.round((halfOf(t) * 2 + by) * 1000) / 1000; t.x += cx * e * by / 2; t.z += cz * e * by / 2; t.grip = t.grip ? [...t.grip] : [null, null]; t.grip[e < 0 ? 0 : 1] = id; }
