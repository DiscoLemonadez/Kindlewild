// A hollow dug against something big: a boulder, or the roots of a tree the wind threw over. The rock is one wall, poles lean on it, and one end stays open.
import { KINDS } from './world.js';
import { THINK } from './voice.js';

/** Where a hollow beside o would lie, dug on the side he stands on. Its open end looks away from the wind. Under upturned roots it can only be the side they came out of. */
export function hollowAt(g, o, p) {
  const roots = o.kind === 'roots', a = roots ? o.rot : Math.atan2(p.x - o.x, p.z - o.z), px = Math.sin(a), pz = Math.cos(a), far = roots ? 1.05 : KINDS.boulder.solid * o.scale + 0.72, from = g.weather.at(g.t).from;
  const x = o.x + px * far, z = o.z + pz * far, ahead = pz * Math.sin(from) - px * Math.cos(from), q = ahead >= 0 ? 1 : -1, rot = Math.atan2(pz * q, -px * q);
  // side: whether the rock is at its right (1) or its left (-1), looking out of the open end
  return { x, z, rot, side: -px * Math.cos(rot) + pz * Math.sin(rot) > 0 ? 1 : -1, rock: o.id, stone: roots ? 0 : 1 };
}
export function hollowWhy(g, o, at) {
  const w = g.world; let lo = 1e9, hi = -1e9; for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) { const h = w.height(at.x + i, at.z + k); lo = Math.min(lo, h); hi = Math.max(hi, h); if (w.bank(at.x + i, at.z + k) < 1.2) return 'Too close to the water. It would fill'; }
  if (hi - lo > 0.95) return 'The ground is too uneven on this side';
  for (const q of w.near(at.x, at.z, 3)) if (q !== o && KINDS[q.kind].solid && Math.hypot(q.x - at.x, q.z - at.z) < KINDS[q.kind].solid * q.scale + 0.85) return `A ${KINDS[q.kind].name.toLowerCase()} is in the way`;
  for (const t of g.things) if (!['pile', 'pack', 'blaze', 'trap'].includes(t.type) && Math.hypot(t.x - at.x, t.z - at.z) < (t.type === 'lodge' ? 2.6 : 1.6)) return t.kind === 'hollow' ? 'There is a hollow here already' : 'Something is in the way on this side';
  return null;
}
/** The line in the menu of a boulder or an upturned stump. dig: how fast he digs. */
export function hollowEntry(g, o, digs) {
  const roots = o.kind === 'roots', at = hollowAt(g, o, g.p), mine = g.things.find(t => t.kind === 'hollow' && t.rock === o.id && Math.hypot(t.x - at.x, t.z - at.z) < 1.8); if (mine) return null;
  return { label: roots ? 'Dig out the hole under the roots' : 'Dig out a hollow on this side', time: 1, met: 4, at: { x: at.x, z: at.z }, reach: 0.9, pose: 'kneel', sound: 'dig', why: hollowWhy(g, o, at), note: `${roots ? 'The tree dug half of it when it went over. ' : ''}Then poles leaned on ${roots ? 'the roots' : 'the rock'}, and boughs or moss on top. ${digs}`,
    can: () => (o.gone ? 'That’s gone.' : hollowWhy(g, o, at)), done: () => { const t = g.addThing({ type: 'lodge', kind: 'hollow', ...at, done: roots ? 3 : 0 }); g.say(roots ? THINK.hollowRoots : THINK.hollowStart); g.emit('hollow', t); } };
}
/** Old dry roots catch from a fire set right against them. They smoke for a good while first. */
export function stepRoots(g, dt) {
  if (g.world.land < 6 || g.env.weather.rain > 0.1) return;
  for (const t of g.things) if (t.type === 'fire' && t.fire.heat > 4) for (const o of g.world.large(t.x, t.z, 2.2)) if (o.kind === 'roots' && Math.hypot(o.x - t.x, o.z - t.z) < 1.55) {
    const was = o.smoke || 0, near = Math.hypot(g.p.x - o.x, g.p.z - o.z) < 14; g.world.change(o, { smoke: was + dt }); if (was < 40 && o.smoke >= 40 && near && !g.asleep) g.say(THINK.rootsSmoke, 'bad'); if (o.smoke < 150) continue;
    g.world.change(o, { gone: true }); g.emit('fell', { o }); t.fire.coals = Math.min(14, (t.fire.coals || 0) + 5); if (near) g.say(THINK.rootsBurnt, 'bad'); for (let i = 0; i < 4; i++) g.marks.ash(o.x + (i % 2 - 0.5), o.z + (i > 1 ? 0.4 : -0.4), 0.5);
    for (const q of g.things) if (q.kind === 'hollow' && q.rock === o.id && q.done > 5) { q.done = 5; q.skin = []; g._rooms = null; g.touch(q); }          // what leaned on it goes too, and the hole is left
    return;
  }
}
