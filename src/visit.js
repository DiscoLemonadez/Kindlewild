// The plane that comes back for him, drawn in the run itself: it comes in, lies at the shore, and goes, with or without him.
// The rules are in src/pickup.js, and the way it flies and what it stirs up are the opening's (src/opening.js).
import * as THREE from 'three';
import { makePlane } from './plane.js';
import { Spray, Trail, coming, foam, going, putPlane } from './opening.js';
import { MINUTES_PER_SECOND } from './pace.js';
import { STILL, TOUCH } from './pickup.js';
import { along } from './landing.js';
import { clamp, lerp, smooth } from './rng.js';

const START = 2.6, GONE = 50, HOME = 17, FIRST = 4.2;          // seconds: the engine catching before it moves, until it can't be heard, the flight home, and how far into its recording the plane touches down
export class Visit {
  constructor(view) { this.view = view; this.sound = null; this.on = false; this.home = null; }
  forget() { this.clear(); this.asked = false; this.home = null; if (this.view.person) this.view.person.group.visible = true; }
  clear() {
    if (this.on) { const s = this.view.scene; s.remove(this.plane.group); this.plane.dispose(); for (const t of this.trails) t.dispose(); this.spray.dispose(); this.foam.dispose(); if (this.sound) this.sound.flown(); }
    this.on = false; this.phase = null; this.trails = [];
  }
  get group() { return this.on ? this.plane.group : null; }
  ground(p) { return this.feet === 'tyres' ? Math.max(0, this.view.g.world.height(p.x, p.z)) : this.feet === 'skis' ? 0.03 : 0.02; }
  begin(p) {
    const v = this.view; this.place = p; this.feet = p.feet; this.k = p.side || 1; this.on = true; this.level = undefined; this.trails = [];
    this.plane = makePlane({ feet: p.feet, livery: 'red' }); this.plane.group.rotation.order = 'YXZ'; v.scene.add(this.plane.group); this.foam = foam(); this.spray = new Spray(v.scene, v.puff, p.feet); this.tone = this.spray.list[0].s.material.color.clone();
  }
  // A new part of the visit, u seconds in. What was heard before that is not played again.
  turn(phase, u) {
    this.phase = phase; this.u = u; this.fresh = true; this.did = { in: u > TOUCH, down: u > TOUCH + 1, crank: u > 1, out: u > 3 };
    if (this.feet !== 'tyres' && u < 20) this.trails.push(new Trail(this.view.scene, along(this.place.at, this.place.out, 0), this.place.out, this.feet, this.foam));
  }
  frame(dt) {
    const v = this.view, g = v.g, p = g.pickup, S = this.sound, secs = t => (g.t - t) / MINUTES_PER_SECOND;
    const here = !!(p && p.at && p.state === 'here'), off = !!(p && p.at && p.state === 'gone' && secs(p.left) < GONE);
    if (S && !this.asked && p && p.comes && !p.state) { this.asked = true; S.flight(); }          // the recordings are fetched that morning
    if (!here && !off) { if (this.on) this.clear(); return; }
    if (!this.on) { this.begin(p); if (S && !this.asked) { this.asked = true; S.flight(); } }
    const phase = this.home !== null ? 'home' : here ? 'in' : 'out', want = phase === 'home' ? this.home : phase === 'in' ? Math.min(STILL, secs(p.comes)) : secs(p.left);
    if (phase !== this.phase) this.turn(phase, want); else { const gap = want - this.u; this.u = gap < 0 ? want : this.u + Math.min(gap, dt * Math.max(v.speed || 1, gap / 2)); }          // it flies at its own pace, and catches up when the hours run ahead
    const u = this.u, o = p.out, trail = this.trails.at(-1), D = this.did, away = Math.hypot(p.at.x - g.p.x, p.at.z - g.p.z), loud = phase === 'home' ? 1 : clamp(1 - away / 1500, 0.14, 1), on = f => { if (S) f(S); };
    this.time = u; let fast = 0, at;
    if (phase === 'in') {
      const q = u < STILL ? coming(u - TOUCH, this.feet) : { s: 0, y: 0, v: 0, nose: this.feet === 'floats' ? 0.02 : 0.19 }; at = putPlane(this, q, u < STILL ? -1 : 1, dt); fast = q.y > 0.02 ? 0 : smooth(2, 13, q.v); if (trail) trail.pass(q.s, u, fast);
      if (!D.in && u > TOUCH - FIRST) { D.in = 1; on(S => S.arrive(loud)); } if (!D.down && u > TOUCH) { D.down = 1; if (away < 260) on(S => S.touchdown(this.feet)); }
      on(S => S.engine({ power: 0.16 * loud * (u < TOUCH - 3 ? 0.55 * smooth(0, 6, u) : u < STILL - 3 ? 0.6 : smooth(STILL - 0.5, STILL - 3, u)) }));
      this.plane.run(u < STILL - 1.5);
    } else {
      const q = going(u - START, this.feet); at = putPlane(this, q, 1, dt); fast = q.y > 0.05 ? 0 : smooth(1.5, 12, q.v); if (trail) trail.pass(q.s, u, fast);
      if (!D.crank && u > 0.2) { D.crank = 1; if (away < 200) on(S => S.crank()); } if (!D.out && u > 1.8) { D.out = 1; on(S => S.leave(false, loud)); }
      on(S => S.engine({ power: 0.22 * loud * smooth(0.2, 1.4, u) * smooth(6, 3, u), turn: smooth(0.2, 1.6, u) })); this.plane.run(u > 1.3); if (u <= 1.3) this.plane.prop.rotation.z += dt * lerp(3, 26, u / 1.3);
      this.plane.group.visible = q.y < 60;
    }
    if (trail) trail.step(u); if (fast > 0.05 && dt) this.spray.throw(at.p, at.d, this.level, fast * (phase === 'in' && u < TOUCH + 0.4 ? 1.5 : 1), dt);
    { const k = lerp(0.42, 1, smooth(0.3, 0.95, g.env.light)); for (const q of this.spray.list) q.s.material.color.copy(this.tone).multiplyScalar(k); }          // on a dim day it does not shine
    this.spray.step(dt); this.fresh = false; this.at = at.p;
  }
}

/** He is aboard: the last thing the run shows is the lake falling away under the plane. Then done. It answers to the same calls as the opening. */
export class FlyHome {
  constructor(view, sound, done) {
    const v = this.view = view; this.sound = sound; this.done = done; this.t = 0; this.wait = false; this.visit = v.visit; this.visit.home = 0;
    this.kept = { backdrop: v.backdrop, zoom: v.zoomTo, speed: v.speed }; v.speed = 1; v.backdrop = v.g; this.lean = new THREE.Vector3(); v.leanTo = () => this.lean;
    this.box = document.createElement('div'); this.box.id = 'scene'; this.skipper = document.createElement('button'); this.skipper.textContent = 'Skip'; this.skipper.title = 'Esc'; this.skipper.onclick = () => this.skip(); this.dark = document.createElement('i'); this.dark.style.opacity = 0; this.box.append(this.dark, this.skipper); document.body.append(this.box);
  }
  skip() { this.leaving ??= 0; }
  frame(dt) {
    if (this.over) return; const v = this.view, p = v.g.pickup, me = v.g.p; this.t += dt; this.visit.home = this.t; v.person.group.visible = false; v.slideTo = 0;
    const s = Math.max(0, going(this.t - START, p.feet).s), c = along(p.at, p.out, 3 + s), k = smooth(0, 2.2, this.t); this.lean.set((c.x - me.x) * k, 0.4 * k, (c.z - me.z) * k); v.zoomTo = lerp(v.zoomTo, lerp(27, 50, smooth(3, 12, this.t)), 1 - Math.exp(-dt * 3));
    if (this.leaving !== undefined) this.leaving += dt; this.dark.style.opacity = Math.max(smooth(HOME - 3, HOME - 0.3, this.t), smooth(0, 0.4, this.leaving ?? 0)).toFixed(3);
    if (this.t >= HOME || this.leaving >= 0.5) this.end();
  }
  end() {
    this.over = true; const v = this.view; delete v.leanTo; v.backdrop = this.kept.backdrop; v.zoom = v.zoomTo = this.kept.zoom; v.speed = this.kept.speed; Object.assign(v.g.pickup, { state: 'gone', left: -1e9 });          // the shore behind the last page is empty: he and the plane are gone
    this.done(); this.skipper.remove(); this.box.classList.add('gone'); setTimeout(() => this.box.remove(), 1500);
  }
}
