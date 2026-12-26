// What stands under or beside a hung tarp, and how the two give way to each other. A wall is cut off below the cloth,
// and where snow or a slack corner still brings the cloth down onto something, it lies over the top of it and never goes through.
import { isRoof, footprint, local } from './shelter.js';
import { TALL, stepsOf, isUp, laidIn } from './rooms.js';
import { clearOver } from './stoop.js';
import { LINTEL } from './windows.js';

/** The boxes that whatever may stand tall enough to reach a roof fills: half its length, half its depth and its height. None for the rest. */
const SIZE = {
  wall: t => (t.done ? [[(t.style === 'log' ? 0.32 : t.style === 'brush' ? 0.3 : 0.1) + (t.len || 1) / 2, t.style === 'brush' ? 0.5 : 0.27, (t.tall || TALL) + (t.style === 'brush' ? 0.32 : 0.13)]] : null), rack: t => (t.loft ? null : [[0.98, 0.44, 1.3]]), post: () => [[0.12, 0.12, 2.36]],
  line: t => [[0.12, t.span / 2, 1.8]], limb: () => [[0.12, 0.62, 1.85]],          // both run along their own z
  pile: t => (t.stack ? [[0.6, 0.84, 1.16], ...(t.items.some(s => s.id === 'pole') ? [[1.5, 0.45, 0.95]] : [])] : null), bed: t => [[0.8, 1.3, t.logs ? 0.85 : 0.57]],
};
const boxes = t => (SIZE[t.type] ? SIZE[t.type](t) : null), PAD = 0.2;          // the cloth is drawn in patches about this wide
/** The things a hung tarp could come to rest on. */
export const restsOn = (g, t) => g.things.filter(q => q !== t && q.id !== t.a.id && q.id !== t.b.id && Math.hypot(q.x - t.x, q.z - t.z) < 3.6 + (q.span || 0) / 2 && boxes(q));
/** For drawing: how high the cloth has to stay at a spot in the world, or -99. */
export function restAt(g, list, x, z) {
  let y = -99; for (const q of list) {
    const c = Math.cos(q.rot || 0), s = Math.sin(q.rot || 0), dx = x - q.x, dz = z - q.z, u = Math.abs(dx * c - dz * s), v = Math.abs(dx * s + dz * c), base = q.type === 'wall' ? q.base : g.world.height(q.x, q.z);
    for (const [hx, hz, top] of boxes(q)) if (u < hx + PAD && v < hz + PAD) y = Math.max(y, base + top + 0.03);
  } return y;
}
/** How high a wall may stand here before it meets a roof above it, from its own base. Boughs stand out over the top of a brush wall. */
export const roomFor = (g, t) => clearOver(g, t) - t.base - (t.style === 'brush' ? 0.2 : 0.06);

/** Walls that reach into the cloth are cut down to fit under it, and the wood that comes off lies beside them. */
function cutBack(g) {
  for (const t of g.things) if (t.type === 'wall' && t.done && g.things.some(q => isRoof(q) && Math.hypot(q.x - t.x, q.z - t.z) < 3.4)) {
    const least = t.door ? 1.3 : t.gap ? LINTEL + 0.06 : 0.42, room = Math.round(Math.max(least, roomFor(g, t)) * 100) / 100; if (room > (t.tall || TALL) - 0.04) continue;
    const up = isUp(t), had = laidIn(t); t.tall = room; const all = stepsOf(t); t.done = up ? all.length : Math.min(t.done, all.length); if (t.thin) t.thin = t.thin.filter(i => i < t.done); const left = laidIn(t);
    for (const id of had) { const i = left.indexOf(id); if (i < 0) g.drop(id, 1, 0.2, undefined, t.x, t.z); else left.splice(i, 1); }
    g.touch(t);
  }
}
/** Whenever something has been put up, moved or taken down. */
export function stepDrape(g) {
  if ((g.built || 0) === g._draped) return; cutBack(g);
  for (const t of g.things) if (t.type === 'tarp') { const now = restsOn(g, t).map(q => q.id + q.v).join(); if (now !== (g._rests ||= new Map()).get(t.id)) { g._rests.set(t.id, now); g.touch(t); } }
  g._draped = g.built || 0;
}
