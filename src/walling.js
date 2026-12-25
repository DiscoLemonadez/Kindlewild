// Putting up walls one piece at a time, anywhere and at any angle. A piece takes hold of what is near: the edge of a tarp, the end of another wall,
// the back of a fire, the side of a boulder, or else the building grid. Holding Alt lets go of all of it.
import { Placing } from './placing.js';
import { STYLES, TALL, stepsOf, wallKey, buildJob, WORD, many, isUp } from './rooms.js';
import { KINDS } from './world.js';
import { isRoof, footprint, across } from './shelter.js';
import { roomFor } from './drape.js';
import { LOW, LINTEL } from './windows.js';
import { brushTime, pullBrush, brushIn } from './layout.js';

const Q = Math.PI / 2, mod = (a, m) => ((a % m) + m) % m, dirOf = t => [Math.cos(t.rot), -Math.sin(t.rot)], rotOf = (dx, dz) => Math.atan2(-dz, dx);
const twist = (a, b) => { const d = mod(a - b, Math.PI); return Math.min(d, Math.PI - d); };          // a wall looks the same from both ends
const walls = (g, x, z, r) => g.things.filter(t => t.type === 'wall' && Math.hypot(t.x - x, t.z - z) < r);

const tips = t => { const [cx, cz] = dirOf(t); return [[t.x - cx / 2, t.z - cz / 2], [t.x + cx / 2, t.z + cz / 2]]; };
// Two pieces belong together where an end of one comes up against the other.
const reaches = (a, b) => tips(a).some(([x, z]) => { const [cx, cz] = dirOf(b), k = Math.max(-0.5, Math.min(0.5, (x - b.x) * cx + (z - b.z) * cz)); return Math.hypot(b.x + cx * k - x, b.z + cz * k - z) < 0.32; }), touching = (a, b) => reaches(a, b) || reaches(b, a);
/** Drives the stakes of a piece. Where it closes a gap between two walls, they become one building. */
export function setPiece(g, t) {
  const made = g.addThing({ ...t, b: t.b || `p${g.nextId}`, done: 0 });
  for (const q of walls(g, t.x, t.z, 1.4)) if (q !== made && q.b !== made.b && touching(q, made)) { const old = q.b; for (const o of g.things) if (o.b === old && ['wall', 'roof'].includes(o.type)) { o.b = made.b; g.touch(o); } }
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
      const [cx, cz] = dirOf(t);
      for (const e of [-1, 1]) { if (t.free) out.push({ x: t.x + cx * e, z: t.z + cz * e, rot: t.rot, free: true, to: t, off: 0 }); for (const c of [-1, 1]) if (t.free) out.push({ x: t.x + cx * e * 0.5 - cz * c * 0.5, z: t.z + cz * e * 0.5 + cx * c * 0.5, rot: t.rot + Q, free: true, to: t, off: 0.02 }); }
    } else if (t.type === 'fire' && d > 0.35 && d < 2) { const a = Math.round(Math.atan2(x - t.x, z - t.z) / (Math.PI / 4)) * Math.PI / 4; out.push({ x: t.x + Math.sin(a) * 1.0, z: t.z + Math.cos(a) * 1.0, rot: a, free: true, to: t, off: 0.05, any: true }); }
  }
  for (const o of g.world.large(x, z, 4)) { const a = Math.atan2(x - o.x, z - o.z), R = KINDS[o.kind].solid * o.scale + 0.36; out.push({ x: o.x + Math.sin(a) * R, z: o.z + Math.cos(a) * R, rot: rotOf(Math.sin(a), Math.cos(a)), free: true, to: o, off: 0.05, any: true }); }
  return out;
}
/** Where a piece goes when he points at x, z. */
export function pieceAt(g, x, z, turned, loose) {
  if (loose) return { x, z, rot: turned, free: true };
  const list = holdsNear(g, x, z, turned), held = list.some(c => c.to && Math.hypot(c.x - x, c.z - z) < 0.9);          // near a tarp or a free wall the building grid steps back
  let best = null, least = 9; for (const c of list) { const d = Math.hypot(c.x - x, c.z - z) + (c.grid && held ? 0.8 : c.off) + (c.any ? 0 : twist(c.rot, turned) * 0.45); if ((c.grid || d < 1.15) && d < least) { least = d; best = c; } } return best;
}
/** The rest of what is known about a piece at a spot: how high it can go, what it stands level with, and which building it belongs to. */
export function fitPiece(g, at, style, door, { low: short, gap } = {}) {
  const w = g.world, [cx, cz] = dirOf(at), pts = [-0.45, -0.2, 0, 0.2, 0.45].map(k => [at.x + cx * k, at.z + cz * k]), beside = walls(g, at.x, at.z, 1.25).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)), next = beside[0] || (!at.free && g.things.filter(t => t.type === 'wall' && !t.free && Math.hypot(t.x - at.x, t.z - at.z) < 7).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0]);          // walls on the grid may close in a room one day, so they stand level
  const top = Math.max(...pts.map(p => w.height(...p))), base = next && Math.abs(next.base - top) < 0.4 ? next.base : top, low = roomFor(g, { x: at.x, z: at.z, rot: at.rot, base, style }), room = Math.min(TALL, low), tall = short ? Math.min(LOW, room) : room;
  const near = e => walls(g, at.x + cx * e * 0.55, at.z + cz * e * 0.55, 0.6).some(t => twist(t.rot, at.rot) < 0.3);
  const s = Math.sin(at.rot) > 0.5 && !at.free, ends = [!near(-1), !near(1)], own = beside.find(q => touching(q, at));
  return { type: 'wall', style, door: !!door, x: at.x, z: at.z, rot: at.rot, base, b: own ? own.b : null, ends: s ? ends.reverse() : ends, ...(at.free ? { free: true } : {}), ...(tall < TALL - 0.03 ? { tall: Math.round(tall * 100) / 100 } : {}), ...(short ? { low: true, ...(room < TALL - 0.03 ? { full: Math.round(room * 100) / 100 } : {}) } : {}), ...(gap ? { gap: 1 } : {}) };
}
const NAME = { fire: 'The fire', hut: 'The hut', bed: 'The bed', rack: 'The rack', post: 'A post', cairn: 'The cairn', pit: 'The hole', trunk: 'A felled tree', stump: 'A stump', trap: 'My trap', pile: 'The wood pile', lodge: 'The shelter', store: 'The cache', snowwall: 'The snow wall' };
export function pieceWhy(g, t) {
  const w = g.world, [cx, cz] = dirOf(t), pts = [-0.5, 0, 0.5].map(k => [t.x + cx * k, t.z + cz * k]), hs = pts.map(p => w.height(...p));
  if (pts.some(p => w.bank(...p) < 0.6)) return 'Too close to the water'; if (Math.max(...hs) - Math.min(...hs) > 0.6) return 'The ground is too uneven';
  if ((t.tall ?? TALL) < 0.42) return 'The roof comes down too low here'; if (t.door && (t.tall ?? TALL) < 1.3) return 'Too low here for a doorway'; if (t.gap && (t.tall ?? TALL) < LINTEL + 0.06) return 'Too low here for a window';
  const off = (o, r) => { const dx = o.x - t.x, dz = o.z - t.z; return Math.abs(dx * cx + dz * cz) < 0.5 + r * 0.7 && Math.abs(dx * -cz + dz * cx) < r; };
  for (const o of w.near(t.x, t.z, 3)) { const r = KINDS[o.kind].solid * o.scale; if (r && off(o, o.kind === 'boulder' || o.kind === 'roots' ? r - 0.35 : r + 0.08)) return `A ${KINDS[o.kind].name.toLowerCase()} is in the way`; }
  for (const q of g.things) {
    if (Math.hypot(q.x - t.x, q.z - t.z) > 4 || isRoof(q) || ['pack', 'roof', 'slab', 'blaze', 'carcass'].includes(q.type) || (q.type === 'pile' && !q.stack)) continue;
    if (q.type === 'wall') { if ((!t.free && !q.free && wallKey(t) === wallKey(q)) || (Math.hypot(q.x - t.x, q.z - t.z) < 0.55 && twist(q.rot, t.rot) < 0.5) || Math.hypot(q.x - t.x, q.z - t.z) < 0.3) return 'There is a wall here already'; continue; }
    if (off(q, { fire: 0.62, hut: 1.1, bed: 0.5, rack: 0.5, pile: 0.55, lodge: 1.6, store: 0.8, post: 0.12 }[q.type] || 0.3)) return `${NAME[q.type] || 'Something'} is in the way`;
  }
  return null;
}

export class Walling extends Placing {
  // recipe: { style, door }. at: where to begin.
  constructor(view, game, recipe, line, at) {
    super(view, game, { key: 'piece', name: recipe.door ? 'doorway' : `${recipe.low ? 'low ' : ''}${STYLES[recipe.style].wall}${recipe.gap ? ' with a window' : ''}`, ...recipe }, line, at, true); this.faint = 0.45; this.placed = [];
    this.turned = Math.round(view.yaw / Q) * Q + (at && at.rot !== undefined ? at.rot : 0); this.tell();
  }
  tell() {
    const t = this.piece, need = {}; if (t) for (const id of stepsOf(t)) need[id] = (need[id] || 0) + 1; this.line.hidden = !this.open;
    const n = this.placed.length, own = this.over(), a = own ? 'Click to take this piece back' : this.why || `${this.recipe.name[0].toUpperCase()}${this.recipe.name.slice(1)}`, b = own ? `${n} marked. Esc when done, and I’ll start building` : `${t ? `Takes ${Object.entries(need).map(([id, n]) => many(id, n)).join(' and ')}. ` : ''}Click to mark it, R turns it, hold Alt to place it freely${n ? `. ${n} marked, Esc to start building` : ''}`;
    if (this.said === a + b) return; this.said = a + b; this.line.classList.toggle('bad', !!this.why && !own); this.line.replaceChildren(a, Object.assign(document.createElement('small'), { textContent: b }));
  }
  look() {
    const p = this.pointer ? this.view.ground(this.pointer.x, this.pointer.y) : this.start; if (!p) return;
    this.piece = fitPiece(this.game, pieceAt(this.game, p.x, p.z, this.turned, this.free), this.recipe.style, this.recipe.door, this.recipe); this.why = pieceWhy(this.game, this.piece); this.aim = this.piece; this.tell();
  }
  turn() { if (!this.open) return false; this.turned += this.free ? Math.PI / 12 : Q; this.look(); return true; }
  loose(on) { if (this.free === on) return; this.free = on; if (!on) this.turned = Math.round(this.turned / Q) * Q; this.look(); }
  // A click marks a piece, a click on a marked one takes it back. Nobody walks yet, so the ground stays still under the mouse.
  click(x, y) {
    this.pointer = { x, y }; this.look(); const g = this.game, own = this.over();
    if (own) { this.placed = this.placed.filter(t => t !== own); g.removeThing(own); g._rooms = null; }
    else if (this.why) return g.say(`${this.why}.`);
    else {
      const t = this.piece, made = setPiece(g, t); this.placed.push(made);
      for (const q of walls(g, t.x, t.z, 1.25)) if (q !== made && (q.free || !q.done)) { q.ends = fitPiece(g, q, q.style, q.door).ends; g.touch(q); }
    }
    this.said = null; this.look();
  }
  // The marked piece he points at.
  over() { const t = this.piece; return t && this.placed.find(q => !q.done && !q.gone && Math.hypot(q.x - t.x, q.z - t.z) < 0.35 && twist(q.rot, t.rot) < 0.5); }
  // All marked: he clears what grows there, and builds.
  close() {
    const was = this.open, list = (this.placed || []).filter(t => !t.gone && !t.done), g = this.game; super.close(); this.placed = []; if (!was || !list.length || g.over || g.asleep) return;
    const brush = [...new Set(list.flatMap(t => brushIn(g, { x: t.x, z: t.z, w: 0.5, d: 0.25, rot: t.rot })))], t = list.sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0];
    g.order({ label: 'Mark out the walls', time: 0.2 + list.length * 0.08 + brushTime(brush), met: 3, at: { x: t.x, z: t.z }, reach: 1.3, pose: 'kneel', sound: 'wood', done: () => {
      pullBrush(g, brush); const j = !g.queue.length && !t.gone && buildJob(g, t.b); if (j && !j.why) g.queue.push(j); else if (j) g.say(`${j.why.replace('Needs', 'I need')}.`);
    } });
  }
  breaks() { return [{ ...this.piece, done: 9 }]; }
  model() { this.group.add(this.pale({ ...this.piece, done: stepsOf(this.piece).length, x: this.aim.x, z: this.aim.z, rot: 0 })); }
  glide(dt) {
    const p = this.piece, key = [p.tall, p.door, p.gap, p.ends, (p.base - this.game.world.height(p.x, p.z)).toFixed(2)].join(); if (key !== this.drawn) { this.drawn = key; this.empty(); if (this.now) this.model(); }
    if (this.now) p.rot = this.now.rot + (mod(p.rot - this.now.rot + Q, Math.PI) - Q);          // the short way round
    const at = p, w = this.game.world, u = this.floor.material.uniforms, k = 1 - Math.exp(-dt * 26); if (!this.now) { this.now = { x: at.x, z: at.z, rot: at.rot }; this.model(); }
    const n = this.now, far = Math.hypot(at.x - n.x, at.z - n.z) > 6; n.x += (at.x - n.x) * (far ? 1 : k); n.z += (at.z - n.z) * (far ? 1 : k); n.rot += (at.rot - n.rot) * k;
    this.group.position.set(n.x, w.height(at.x, at.z), n.z); this.group.rotation.y = n.rot; u.uBox.value.set(n.x, n.z, 0.55, 0.14); u.uTurn.value.set(Math.cos(n.rot), Math.sin(n.rot)); this.lay(at.x, at.z); this.calm([at.x.toFixed(1), at.z.toFixed(1), at.rot.toFixed(1), this.game.built].join());
  }
}
