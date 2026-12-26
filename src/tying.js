// Picking the two ends for a tarp or a ridgepole. The game keeps running while the player points.
import * as THREE from 'three';
import { SPAN, anchorsNear, whyNot, noCord, hang, ridgeHeight } from './shelter.js';

const bars = (...q) => whyNot(...q) || noCord(...q);
const REACH = 15, WARM = new THREE.Color(0xffd9a0), DULL = new THREE.Color(0xa8503c), UP = new THREE.Vector3(0, 1, 0);
const ringShape = new THREE.RingGeometry(0.5, 0.62, 40).rotateX(-Math.PI / 2), ropeShape = new THREE.CylinderGeometry(0.03, 0.03, 1, 6);
const glow = () => new THREE.MeshBasicMaterial({ color: WARM.clone(), transparent: true, opacity: 0, depthWrite: false, depthTest: false });

export class Tying {
  // line is the element that tells the player what to do next.
  constructor(view, game, { type, first }, line) {
    Object.assign(this, { view, game, type, first, line, hover: null, why: null, pointer: null, open: true, age: 0 });
    this.group = new THREE.Group(); view.scene.add(this.group);
    this.rings = new Map();
    this.rope = new THREE.Mesh(ropeShape, glow()); this.rope.renderOrder = 8; this.group.add(this.rope);
    this.height = ridgeHeight({ type, side: 0 });
    this.end = null;
    this.survey();
    if (!this.good.size) {
      const lash = first && this.all.some(a => a.id !== first.id && !whyNot(game, type, first, a)) && noCord(game, type, first, {});
      game.say(lash ? lash + '.' : first ? `Nothing in reach of this one to take the other end of ${this.what()}. A long pole set upright as a post would do.` : `No two trees here stand right for ${this.what()}. A long pole set upright as a post would do.`);
      this.close();
    } else this.tell();
  }
  what() { return { tarp: 'the tarp', line: 'the clothesline' }[this.type] || 'a ridgepole'; }
  tell() {
    this.line.hidden = !this.open;
    const text = !this.first ? `Click a tree or post for the first end of ${this.what()}` : this.why ? this.why : this.hover ? `Click to ${{ tarp: 'tie the tarp', line: 'tie the line' }[this.type] || 'lash the pole'} here` : 'Now click the tree or post for the other end';
    const small = 'Esc or right-click to stop';
    if (this.said === text) return;
    this.said = text;
    this.line.classList.toggle('bad', !!this.why);
    this.line.replaceChildren(text, Object.assign(document.createElement('small'), { textContent: small }));
  }

  // Which trees and posts could take the next end.
  survey() {
    const g = this.game, c = this.first || g.p;
    this.from = { x: g.p.x, z: g.p.z, n: g.things.length }; this.age = 0;
    this.all = anchorsNear(g, c.x, c.z, this.first ? SPAN[this.type][1] + 4 : REACH);
    this.good = new Set();
    if (this.first) { for (const a of this.all) if (a.id !== this.first.id && !bars(g, this.type, this.first, a)) this.good.add(a.id); return; }
    const near = SPAN[this.type][1];
    this.all.forEach((a, i) => {
      for (const b of this.all.slice(i + 1)) if (!(this.good.has(a.id) && this.good.has(b.id)) && Math.hypot(a.x - b.x, a.z - b.z) <= near && !bars(g, this.type, a, b)) { this.good.add(a.id); this.good.add(b.id); }
    });
  }

  // The anchor whose lowest two metres are nearest the pointer on screen.
  nearest(px, py) {
    const metre = innerWidth / this.view.zoom, w = this.game.world;
    let best = null, bd = Math.max(26, metre * 0.8);
    for (const a of this.all) {
      if (this.first && a.id === this.first.id) continue;
      const y = w.height(a.x, a.z), p = this.view.toScreen(a.x, y, a.z), q = this.view.toScreen(a.x, y + 2, a.z), dx = q.x - p.x, dy = q.y - p.y;
      const k = Math.max(0, Math.min(1, ((px - p.x) * dx + (py - p.y) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(p.x + dx * k - px, p.y + dy * k - py) + (this.good.has(a.id) ? 0 : metre * 0.25);       // one that works wins a close call
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  // Returns true if the click was used.
  click(px, py) {
    this.pointer = { x: px, y: py }; this.look();
    const a = this.hover;
    if (!a) return;
    if (this.why) { this.game.say(`${this.why}.`); return; }
    if (!this.first) { this.first = a; this.hover = null; this.end = null; this.survey(); this.tell(); return; }
    this.game.order(hang(this.game, this.type, this.first, a));
    this.close();
  }
  look() {
    this.hover = this.pointer && this.nearest(this.pointer.x, this.pointer.y);
    const h = this.hover;
    this.why = !h || this.good.has(h.id) ? null : this.first ? bars(this.game, this.type, this.first, h) : 'Nothing in reach of it for the other end';
  }

  // Stop picking. What is on screen fades away, and frame() then says when it is gone.
  close() { this.open = false; this.hover = null; this.why = null; this.line.hidden = true; }
  remove() { this.close(); this.view.scene.remove(this.group); for (const m of [...this.rings.values(), this.rope]) m.material.dispose(); this.rings.clear(); }

  frame(dt) {
    const g = this.game, v = this.view, ease = 1 - Math.exp(-dt * 9);
    if (this.open) {
      this.age += dt;
      const moved = Math.hypot(this.from.x - g.p.x, this.from.z - g.p.z);
      if (this.from.n !== g.things.length || (this.age > 0.4 && !this.first && moved > 1.5)) this.survey();
      this.look(); this.tell();
    }
    let shown = 0;
    const glowOf = (m, want, bad) => { m.material.opacity += (want - m.material.opacity) * ease; m.material.color.lerp(bad ? DULL : WARM, ease); m.visible = m.material.opacity > 0.01; shown = Math.max(shown, m.material.opacity); };
    if (this.open) for (const a of this.all) if (!this.rings.has(a.id) && (this.good.has(a.id) || a === this.hover || (this.first && a.id === this.first.id))) {
      const m = new THREE.Mesh(ringShape, glow()); m.renderOrder = 7; m.position.set(a.x, g.world.height(a.x, a.z) + 0.08, a.z); m.scale.setScalar(0.8);
      this.group.add(m); this.rings.set(a.id, m);
    }
    for (const [id, m] of this.rings) {
      const on = this.hover && this.hover.id === id, first = this.first && this.first.id === id;
      glowOf(m, !this.open ? 0 : on || first ? 0.95 : this.good.has(id) ? 0.42 : 0, on && this.why);
      m.scale.setScalar(m.scale.x + ((on ? 1.3 : first ? 1.1 : 1) - m.scale.x) * ease);
    }
    if (this.first) {
      const top = p => new THREE.Vector3(p.x, g.world.height(p.x, p.z) + this.height, p.z), a = top(this.first);
      if (this.open) {
        // Over open ground the loose end follows the pointer, no farther than it could stretch.
        let to = this.hover && top(this.hover);
        if (!to && this.pointer) {
          const c = v.ground(this.pointer.x, this.pointer.y), dx = c.x - a.x, dz = c.z - a.z, k = Math.min(1, SPAN[this.type][1] / (Math.hypot(dx, dz) || 1));
          to = top({ x: a.x + dx * k, z: a.z + dz * k });
        }
        if (to) this.end = this.end ? this.end.lerp(to, 1 - Math.exp(-dt * 16)) : a.clone().lerp(to, 0.05);
      }
      if (this.end) {
        const d = this.end.clone().sub(a), L = Math.max(0.01, d.length());
        this.rope.position.copy(a).addScaledVector(d, 0.5); this.rope.quaternion.setFromUnitVectors(UP, d.divideScalar(L));
        const thick = Math.max(1, v.zoom / 30) * (this.type === 'leanto' ? 1.7 : 1); this.rope.scale.set(thick, L, thick);
        glowOf(this.rope, !this.open ? 0 : this.hover ? 0.95 : 0.5, this.why);
      }
    } else this.rope.visible = false;
    return this.open || shown > 0.02;
  }
}
