// Dragging out a floor plan, or one line of wall. Press at one corner, pull, and let go. A plain click sets down the usual size.
import * as THREE from 'three';
import { Placing } from './placing.js';
import { STYLES, LEAST, MOST, pieces, baseOf, planWhy, layOut, stepsOf, rafters, covers } from './rooms.js';
import { brushTime, pullBrush, moveOver, brushIn } from './layout.js';
import { clamp } from './rng.js';

export class Laying extends Placing {
  // recipe: { style, line, b }. line: one wall and not four. b: the building it belongs to.
  constructor(view, game, recipe, line, at) { super(view, game, { key: 'plan', name: recipe.line ? STYLES[recipe.style].wall : STYLES[recipe.style].name, ...recipe }, line, at, true); this.faint = 0.4; this.side = 0; this.swap = false; this.now = { x: 0, z: 0 }; this.tell(); }
  words() {
    const p = this.plan, r = this.recipe, S = STYLES[r.style]; if (!p) return ['', ''];
    const need = {}; for (const q of pieces(p)) for (const id of stepsOf({ ...q, style: r.style })) need[id] = (need[id] || 0) + 1; if (!r.line) { need.pole = (need.pole || 0) + rafters(p); need.boughs = (need.boughs || 0) + covers(p); }
    const list = Object.entries(need).map(([id, n]) => `${n} ${{ round: 'log lengths', pole: 'long poles', sticks: 'bundles of sticks', boughs: 'boughs or moss' }[id]}`).join(', ');
    return [r.line ? `${S.wall[0].toUpperCase()}${S.wall.slice(1)}, ${p.w || p.d} paces long` : `${S.name}, ${p.w} by ${p.d} paces`, `Takes ${list}. Drag to size it${r.line ? '' : ', R moves the door'}, Esc to stop`];
  }
  tell() { const [a, b] = this.words(); this.line.hidden = !this.open; const text = (this.why || a) + b; if (this.said === text) return; this.said = text; this.line.classList.toggle('bad', !!this.why); this.line.replaceChildren(this.why || a, Object.assign(document.createElement('small'), { textContent: b })); }
  // Corners lie on whole metres.
  planAt(p) {
    const r = this.recipe, S = STYLES[r.style], c = this.corner;
    if (r.line) {
      const a = c || { x: Math.round(p.x), z: Math.round(p.z) }, dx = p.x - a.x, dz = p.z - a.z, flat = c && Math.hypot(dx, dz) > 0.6 ? Math.abs(dx) >= Math.abs(dz) : !this.swap, n = c ? clamp(Math.round(Math.abs(flat ? dx : dz)), 1, 8) : 1, back = c && (flat ? dx : dz) < 0;
      return flat ? { style: r.style, x0: a.x - (back ? n : 0), z0: a.z, w: n, d: 0 } : { style: r.style, x0: a.x, z0: a.z - (back ? n : 0), w: 0, d: n };
    }
    if (c && Math.hypot(p.x - c.x, p.z - c.z) > 1.2) { const w = clamp(Math.round(Math.abs(p.x - c.x)), LEAST, MOST), d = clamp(Math.round(Math.abs(p.z - c.z)), LEAST, MOST); return { style: r.style, x0: p.x < c.x ? c.x - w : c.x, z0: p.z < c.z ? c.z - d : c.z, w, d, side: this.side }; }
    const [w, d] = S.size, q = c ? c.from : p; return { style: r.style, x0: Math.round(q.x - w / 2), z0: Math.round(q.z - d / 2), w, d, side: this.side };
  }
  look() {
    const at = this.pointer ? this.view.ground(this.pointer.x, this.pointer.y) : this.start; if (!at) return;
    const p = this.planAt(at); this.why = planWhy(this.game, p); this.plan = p; this.aim = p; this.tell();
  }
  turn() { if (!this.open) return false; this.side = (this.side + 1) % 4; this.swap = !this.swap; this.look(); return true; }
  loose() {}
  press(x, y) { this.pointer = { x, y }; const p = this.view.ground(x, y); this.corner = { x: Math.round(p.x), z: Math.round(p.z), from: p }; this.look(); }
  release(x, y) {
    if (!this.corner) return; this.pointer = { x, y }; this.look(); this.corner = null;
    if (this.why) return this.game.say(`${this.why}.`);
    const g = this.game, plan = this.plan, r = this.recipe, box = { x: plan.x0 + plan.w / 2, z: plan.z0 + plan.d / 2, w: Math.max(0.3, plan.w / 2), d: Math.max(0.3, plan.d / 2), rot: 0 }, brush = brushIn(g, box);
    const at = { x: box.x, z: box.z };
    this.job = { label: 'Mark out the walls', time: (0.4 + pieces(plan).length * 0.08) + brushTime(brush), met: 3, at, reach: Math.max(plan.w, plan.d) / 2 + 1, pose: 'kneel', sound: 'wood', can: () => planWhy(g, plan), done: () => { pullBrush(g, brush); layOut(g, plan, r.b); g.say('There. That’s the shape of it.'); } };
    g.order(this.job); this.close();
  }
  click() {}
  breaks() { return pieces(this.aim).map(q => ({ type: 'wall', style: this.aim.style, done: 9, ...q })); }
  // Every piece of wall, built, in the one pale color.
  build() {
    this.empty(); const p = this.aim, base = baseOf(this.game, p), w = this.game.world, list = pieces(p);
    for (const q of list) { const g = this.pale({ type: 'wall', style: p.style, base, done: 9, ...q, x: q.x, z: q.z }); g.position.set(q.x, w.height(q.x, q.z), q.z); this.group.add(g); }
  }
  glide(dt) {
    const p = this.aim, key = [p.x0, p.z0, p.w, p.d, p.side].join(); if (key !== this.drawn) { this.drawn = key; this.build(); }
    const u = this.floor.material.uniforms, k = 1 - Math.exp(-dt * 26), n = this.now, x = p.x0 + p.w / 2, z = p.z0 + p.d / 2, far = Math.hypot(n.x - x, n.z - z) > 6;
    n.x += (x - n.x) * (far ? 1 : k); n.z += (z - n.z) * (far ? 1 : k); u.uBox.value.set(n.x, n.z, p.w / 2 + 0.12, p.d / 2 + 0.12); u.uTurn.value.set(1, 0); this.lay(x, z); this.calm(key);
  }
}
