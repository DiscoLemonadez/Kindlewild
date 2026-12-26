// Putting up walls one piece at a time, anywhere and at any angle. A piece takes hold of what is near: the edge of a tarp, the end of another wall,
// the back of a fire, a tree, a boulder, or else the building grid. Holding Alt lets go of all of it. What a piece is and where it fits is in pieces.js.
import { Placing } from './placing.js';
import { STYLES, stepsOf, buildJob, many, halfOf } from './rooms.js';
import { brushTime, pullBrush, brushIn } from './layout.js';
import { walls, twist, setPiece, pieceAt, fitPiece, pieceWhy } from './pieces.js';
export * from './pieces.js';

const Q = Math.PI / 2, mod = (a, m) => ((a % m) + m) % m;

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
      for (const q of walls(g, t.x, t.z, 2)) if (q !== made && (q.free || !q.done)) { q.ends = fitPiece(g, q, q.style, q.door).ends; g.touch(q); }
    }
    this.said = null; this.look();
  }
  // The marked piece he points at.
  over() { const t = this.piece; return t && this.placed.find(q => !q.done && !q.gone && Math.hypot(q.x - t.x, q.z - t.z) < 0.35 && twist(q.rot, t.rot) < 0.5); }
  // All marked: he clears what grows there, and builds.
  close() {
    const was = this.open, list = (this.placed || []).filter(t => !t.gone && !t.done), g = this.game; super.close(); this.placed = []; if (!was || !list.length || g.over || g.asleep) return;
    const brush = [...new Set(list.flatMap(t => brushIn(g, { x: t.x, z: t.z, w: halfOf(t), d: 0.25, rot: t.rot })))], t = list.sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0];
    g.order({ label: 'Mark out the walls', time: 0.2 + list.length * 0.08 + brushTime(brush), met: 3, at: { x: t.x, z: t.z }, reach: 1.3, pose: 'kneel', sound: 'wood', done: () => {
      pullBrush(g, brush); if (g.queue.length) return;
      // Pieces that do not touch, like the two ends of a tarp, are put up one after the other.
      for (const b of new Set(list.filter(q => !q.gone).map(q => q.b))) { const j = buildJob(g, b); if (j && !j.why) g.queue.push(j); else if (j) { g.say(`${j.why.replace('Needs', 'I need')}.`); break; } }
    } });
  }
  breaks() { return [{ ...this.piece, done: 9 }]; }
  model() { this.group.add(this.pale({ ...this.piece, done: stepsOf(this.piece).length, x: this.aim.x, z: this.aim.z, rot: 0 })); }
  glide(dt) {
    const p = this.piece, key = [p.len, p.grip, p.tall, p.tops, p.door, p.gap, p.ends, (p.base - this.game.world.height(p.x, p.z)).toFixed(2)].join(); if (key !== this.drawn) { this.drawn = key; this.empty(); if (this.now) this.model(); }
    if (this.now) p.rot = this.now.rot + (mod(p.rot - this.now.rot + Q, Math.PI) - Q);          // the short way round
    const at = p, w = this.game.world, u = this.floor.material.uniforms, k = 1 - Math.exp(-dt * 26); if (!this.now) { this.now = { x: at.x, z: at.z, rot: at.rot }; this.model(); }
    const n = this.now, far = Math.hypot(at.x - n.x, at.z - n.z) > 6; n.x += (at.x - n.x) * (far ? 1 : k); n.z += (at.z - n.z) * (far ? 1 : k); n.rot += (at.rot - n.rot) * k;
    this.group.position.set(n.x, w.height(at.x, at.z), n.z); this.group.rotation.y = n.rot; u.uBox.value.set(n.x, n.z, halfOf(p) + 0.05, 0.14); u.uTurn.value.set(Math.cos(n.rot), Math.sin(n.rot)); this.lay(at.x, at.z); this.calm([at.x.toFixed(1), at.z.toFixed(1), at.rot.toFixed(1), this.game.built].join());
  }
}
