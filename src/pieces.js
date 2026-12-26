// One piece of wall: where it can take hold, how it fits there, and why it may not. A piece takes hold of what is near: the edge of a tarp, the end of
// another wall, the back of a fire, the building grid, or anything rooted: a tree, a post, a boulder (joining.js). Used by walling.js and the menus.
import { TALL, COURSE, wallKey, isUp, halfOf } from './rooms.js';
import { KINDS } from './world.js';
import { isRoof, footprint, across } from './shelter.js';
import { roomFor } from './drape.js';
import { LOW, LINTEL } from './windows.js';
import { against } from './joining.js';

const Q = Math.PI / 2, mod = (a, m) => ((a % m) + m) % m, dirOf = t => [Math.cos(t.rot), -Math.sin(t.rot)], rotOf = (dx, dz) => Math.atan2(-dz, dx);
export const twist = (a, b) => { const d = mod(a - b, Math.PI); return Math.min(d, Math.PI - d); };          // a wall looks the same from both ends
export const walls = (g, x, z, r) => g.things.filter(t => t.type === 'wall' && Math.hypot(t.x - x, t.z - z) < r);

export const tips = t => { const [cx, cz] = dirOf(t), h = halfOf(t); return [[t.x - cx * h, t.z - cz * h], [t.x + cx * h, t.z + cz * h]]; };
// Two pieces belong together where an end of one comes up against the other.
const reaches = (a, b) => tips(a).some(([x, z]) => { const [cx, cz] = dirOf(b), h = halfOf(b), k = Math.max(-h, Math.min(h, (x - b.x) * cx + (z - b.z) * cz)); return Math.hypot(b.x + cx * k - x, b.z + cz * k - z) < 0.32; }), touching = (a, b) => reaches(a, b) || reaches(b, a);
/** Drives the stakes of a piece. Where it closes a gap between two walls, they become one building. */
export function setPiece(g, t) {
  const made = g.addThing({ ...t, b: t.b || `p${g.nextId}`, done: 0 });
  for (const q of walls(g, t.x, t.z, 3)) if (q !== made && q.b !== made.b && touching(q, made)) { const old = q.b; for (const o of g.things) if (o.b === old && ['wall', 'roof'].includes(o.type)) { o.b = made.b; g.touch(o); } }
  g._rooms = null; return made;
}

/** Every place near a point where a piece would line up with something, best first is up to the caller. off: how much it is held back. */
export function holdsNear(g, x, z, turned) {
  const out = [], q = Math.round(turned / Q) * Q, flat = Math.abs(Math.sin(q)) < 0.5;
  out.push({ x: flat ? Math.floor(x) + 0.5 : Math.round(x), z: flat ? Math.round(z) : Math.floor(z) + 0.5, rot: flat ? 0 : Q, grid: true, off: 0.22 });
  for (const t of g.things) {
    const d = Math.hypot(t.x - x, t.z - z); if (d > 5) continue;
    if (isRoof(t)) {          // along its edges, just inside them, so the roof hangs over the wall
      const u = [Math.sin(t.rot), Math.cos(t.rot)], v = across(t), s = t.side || 1, f = footprint(t), put = (a, b, along) => out.push({ x: t.x + u[0] * a + v.x * s * b, z: t.z + u[1] * a + v.z * s * b, rot: along ? rotOf(...u) : rotOf(v.x, v.z), free: true, to: t, off: 0 });
      const n = Math.max(1, Math.round(f.half * 2)), at = i => (i - (n - 1) / 2) * Math.min(1, f.half * 2 / n);
      for (let i = 0; i < n; i++) { if (!t.side) put(at(i), -0.98, true); put(at(i), t.side ? 0.02 : 0.98, true); }
      for (const e of [-1, 1]) for (const b of t.side ? [0.5] : [-0.5, 0.5]) put(e * (f.half - 0.05), b, false);
    } else if (t.type === 'wall') {          // on from its end, or round the corner
      const [cx, cz] = dirOf(t), h = halfOf(t);
      for (const e of [-1, 1]) { if (t.free) out.push({ x: t.x + cx * e * (h + 0.5), z: t.z + cz * e * (h + 0.5), rot: t.rot, free: true, to: t, off: 0 }); for (const c of [-1, 1]) if (t.free) out.push({ x: t.x + cx * e * h - cz * c * 0.5, z: t.z + cz * e * h + cx * c * 0.5, rot: t.rot + Q, free: true, to: t, off: 0.02 }); }
    } else if (t.type === 'fire' && d > 0.35 && d < 2) { const a = Math.round(Math.atan2(x - t.x, z - t.z) / (Math.PI / 4)) * Math.PI / 4; out.push({ x: t.x + Math.sin(a) * 1.0, z: t.z + Math.cos(a) * 1.0, rot: a, free: true, to: t, off: 0.05, any: true }); }
  }
  out.push(...against(g, x, z));
  return out;
}
/** Where a piece goes when he points at x, z. */
export function pieceAt(g, x, z, turned, loose) {
  if (loose) return { x, z, rot: turned, free: true };
  const list = holdsNear(g, x, z, turned), held = list.some(c => c.to && !c.lone && Math.hypot(c.x - x, c.z - z) < 0.9);          // near a tarp or a free wall the building grid steps back
  let best = null, least = 9; for (const c of list) { const d = Math.hypot(c.x - x, c.z - z) + (c.grid && held ? 0.8 : c.off) + (c.any ? 0 : twist(c.rot, turned) * 0.45); if ((c.grid || d < (c.near || 1.15) + (c.near ? c.off : 0)) && d < least) { least = d; best = c; } } return best;
}
/** The rest of what is known about a piece at a spot: how high it can go, what it stands level with, and which building it belongs to. */
export function fitPiece(g, at, style, door, { low: short, gap } = {}) {
  const w = g.world, [cx, cz] = dirOf(at), h = halfOf(at), pts = [-0.9, -0.4, 0, 0.4, 0.9].map(k => [at.x + cx * k * h, at.z + cz * k * h]), beside = walls(g, at.x, at.z, 0.75 + h).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)), next = beside[0] || (!at.free && g.things.filter(t => t.type === 'wall' && !t.free && Math.hypot(t.x - at.x, t.z - at.z) < 7).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0]);          // walls on the grid may close in a room one day, so they stand level
  const top = Math.max(...pts.map(p => w.height(...p))), step = next ? top - next.base : 0, base = !next ? top : Math.abs(step) < 0.4 ? next.base : style === 'stack' && Math.abs(step) < 1.2 ? next.base + Math.round(step / (COURSE / 2)) * COURSE / 2 : top, low = roomFor(g, { x: at.x, z: at.z, rot: at.rot, len: at.len, base, style }), room = Math.min(TALL, low), tall = short ? Math.min(LOW, room) : room;
  const near = e => walls(g, at.x + cx * e * (h + 0.05), at.z + cz * e * (h + 0.05), 0.6).some(t => twist(t.rot, at.rot) < 0.3);
  const s = Math.sin(at.rot) > 0.5 && !at.free, ends = [!near(-1), !near(1)], own = beside.find(q => touching(q, at));
  return { type: 'wall', style, door: !!door, x: at.x, z: at.z, rot: at.rot, base, b: own ? own.b : null, ends: s ? ends.reverse() : ends, ...(at.free ? { free: true } : {}), ...(tall < TALL - 0.03 ? { tall: Math.round(tall * 100) / 100 } : {}), ...(short ? { low: true, ...(room < TALL - 0.03 ? { full: Math.round(room * 100) / 100 } : {}) } : {}), ...(gap ? { gap: 1 } : {}), ...(at.len && Math.abs(at.len - 1) > 0.005 ? { len: Math.round(at.len * 1000) / 1000 } : {}), ...(at.grip && at.grip.some(q => q) ? { grip: at.grip } : {}) };
}
const NAME = { fire: 'The fire', hut: 'The hut', bed: 'The bed', rack: 'The rack', post: 'A post', cairn: 'The cairn', pit: 'The hole', trunk: 'A felled tree', stump: 'A stump', trap: 'My trap', pile: 'The wood pile', lodge: 'The shelter', store: 'The cache', snowwall: 'The snow wall' };
export function pieceWhy(g, t) {
  const w = g.world, [cx, cz] = dirOf(t), h = halfOf(t), pts = [-h, 0, h].map(k => [t.x + cx * k, t.z + cz * k]), hs = pts.map(p => w.height(...p));
  if (pts.some(p => w.bank(...p) < 0.6)) return 'Too close to the water'; if (Math.max(...hs) - Math.min(...hs) > 0.6) return 'The ground is too uneven';
  if ((t.tall ?? TALL) < 0.42) return 'The roof comes down too low here'; if ((t.door || t.gap) && h < 0.48) return 'Too narrow here for that'; if (t.door && (t.tall ?? TALL) < 1.3) return 'Too low here for a doorway'; if (t.gap && (t.tall ?? TALL) < LINTEL + 0.06) return 'Too low here for a window';
  const off = (o, r) => { const dx = o.x - t.x, dz = o.z - t.z; return Math.abs(dx * cx + dz * cz) < h + r * 0.7 && Math.abs(dx * -cz + dz * cx) < r; };
  for (const o of w.near(t.x, t.z, 3)) { if (t.grip && t.grip.includes(o.id)) continue; const r = KINDS[o.kind].solid * o.scale; if (r && off(o, o.kind === 'boulder' || o.kind === 'roots' ? r - 0.35 : r + 0.08)) return `A ${KINDS[o.kind].name.toLowerCase()} is in the way`; }
  for (const q of g.things) {
    if (Math.hypot(q.x - t.x, q.z - t.z) > 4 || (t.grip && t.grip.includes(q.id)) || isRoof(q) || ['pack', 'roof', 'slab', 'blaze', 'carcass'].includes(q.type) || (q.type === 'pile' && !q.stack)) continue;
    if (q.type === 'wall') { if ((!t.free && !q.free && wallKey(t) === wallKey(q)) || (Math.hypot(q.x - t.x, q.z - t.z) < 0.55 && twist(q.rot, t.rot) < 0.5) || Math.hypot(q.x - t.x, q.z - t.z) < 0.3) return 'There is a wall here already'; continue; }
    if (off(q, { fire: 0.62, hut: 1.1, bed: 0.5, rack: 0.5, pile: 0.55, lodge: 1.6, store: 0.8, post: 0.12 }[q.type] || 0.3)) return `${NAME[q.type] || 'Something'} is in the way`;
  }
  return null;
}

