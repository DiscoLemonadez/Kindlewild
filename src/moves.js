// How he moves on his feet, and what his hands do when he is not kneeling. His feet stay where they are set down while
// he walks over them, and his hands go to real places: the handle of the axe, the thing he reaches for, his own knees.
import * as THREE from 'three';
import { isLit } from './fire.js';
import { HANDS } from './kneel.js';
import { V, clamp, smooth, part, mix, way, reach, face, endOf } from './limbs.js';

const SOLE = 0.095, TOE = 0.125, LEG = 0.822, TAU = Math.PI * 2, E = new THREE.Euler(), Q = new THREE.Quaternion();
const turnOf = (pitch, yaw = 0) => new THREE.Quaternion().setFromEuler(E.set(pitch, yaw, 0, 'YXZ'));
/** Steps a second (left and right together), and the share of each that a foot is on the ground, at a speed in metres a second. */
export const cadence = v => 0.7 + 0.25 * v;
const grounded = v => (v < 2.2 ? mix(0.62, 0.56, clamp((v - 1) / 1.2)) : v < 3.2 ? mix(0.56, 0.44, v - 2.2) : mix(0.44, 0.35, clamp((v - 3.2) / 0.9)));

/** The upper body for one moment of a walk. at: where in the stride he is, 0 as the left heel lands. */
export function stride(at, v, load, crush) {
  const c = Math.cos(at * TAU), s = Math.sin(at * TAU), run = clamp((v - 2.2) / 1.9), arms = smooth((v - 3) / 1), free = 1 - load * 0.35, swing = mix(mix(0.4, 0.52, run), 0.66, arms) * clamp(v / 1.6, 0.4, 1) * free, L = -c * swing, R = c * swing;
  return {
    y: -0.035 - 0.05 * crush - 0.015 * load + mix(-0.02, 0.032, run) * Math.cos(at * TAU * 2 - mix(0.5, 1.3, run)), lean: mix(0.06, 0.22, run) + load * load * 0.3 + crush * 0.22, head: -mix(0.01, 0.12, run) - load * 0.1 - crush * 0.1, twist: c * mix(0.1, 0.17, run) * free, roll: -s * (0.025 + load * 0.03),
    aL: L - 0.02 - 0.12 * arms, aR: R - 0.02 - 0.12 * arms, eL: mix(0.2 + 0.25 * run, 1.55, arms) + Math.max(0, L) * 0.55, eR: mix(0.2 + 0.25 * run, 1.55, arms) + Math.max(0, R) * 0.55, sL: mix(0.03, -0.14, arms), sR: mix(-0.03, 0.14, arms),
    lL: 0.05, lR: -0.05, kL: 0.1, kR: 0.1,
  };
}

// Where he plants his feet for work he does standing: [out, ahead, turned out], left and right.
const STAND = {
  chop: [[0.17, 0.2, 0.15], [0.2, -0.22, 0.5]], reach: [[0.13, 0.13, 0.12], [0.14, -0.13, 0.35]], throw: [[0.12, 0.27, 0.1], [0.16, -0.24, 0.8]], draw: [[0.14, 0.2, 0.2], [0.17, -0.18, 0.9]], look: [[0.12, 0.06, 0.15], [0.13, -0.05, 0.3]],
};
// A flat hand over his eyes: fingers across his brow, palm down.
const SHADE = (() => { const y = V(-0.86, -0.02, -0.5).normalize(), x = V(0, -1, 0).addScaledVector(y, y.y).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); })();
const AT_TREE = /down|across|doorway|mark|stub/i;

/** One swing of the axe. u runs 0 to 1; h is 0 where it bites and 1 where it is highest. */
export function swing(u) { const h = u < 0.6 ? smooth(u / 0.6) : u < 0.65 ? 1 : u < 0.75 ? 1 - ((u - 0.65) / 0.1) ** 2 : 0; return { h, jolt: u >= 0.75 ? Math.exp(-(u - 0.75) * 22) : 0 }; }

export class Moves {
  constructor(who) { this.who = who; this.at = 0; this.legs = 0; this.arms = 0; this.spots = [V(), V()]; this.poles = [V(1, -1, -1), V(-1, -1, -1)]; this.feet = null; this.t = 0; this.drop = 0; this.last = ''; this.gone = 0; }

  /** Moves the stride on. True in the moment a foot lands. */
  walk(v, dt) {
    if (!v) { this.at = 0.02; this.landed = false; return; }
    const was = this.at; this.at = (was + dt * cadence(v)) % 1; this.landed = Math.floor(was * 2) !== Math.floor(this.at * 2);
  }

  update(g, y, dt, what, seat) {
    const P = this.who, p = g.p, at = P.group.position, sin = Math.sin(p.dir), cos = Math.cos(p.dir), a = g.current, big = P.size, land = (x, z) => (g.world.height(at.x + (x * cos + z * sin) * big, at.z + (z * cos - x * sin) * big) - at.y) / big;
    if (what !== this.last) { this.last = what; this.t = 0; this.fire = undefined; } this.t += dt;
    const body = P.body, hips = P.legL[0].parent; P.gripped = false; body.position.x = 0;

    // Feet.
    const plan = STAND[what], onFeet = what === 'walk' || !!plan; if (onFeet) this.plan = plan || null;
    this.legs = clamp(this.legs + (onFeet ? dt / 0.16 : -dt / 0.2)); const w = smooth(this.legs);
    if (w) {
      const spots = this.plan ? this.stood(this.plan, land) : what === 'walk' || !this.feet ? this.stepped((g.moving || 1.2) / P.size, land) : this.feet; this.feet = spots;
      // The hips come down until the leg he stands on reaches its foot.
      if (what === 'walk') { body.position.x = Math.sin(this.at * TAU) * 0.018 * w; }
      const hy = body.position.y + hips.position.y - 0.03; let most = 9; spots.forEach((f, i) => { if (f.held) most = Math.min(most, f.to.y + Math.sqrt(Math.max(0.05, LEG * LEG - (f.to.z - hips.position.z) ** 2 - (Math.abs(f.to.x) - 0.1) ** 2))); });
      this.drop += (Math.max(0, hy - most) - this.drop) * (1 - Math.exp(-dt * 26)); body.position.y -= this.drop * w;
      const base = this.under(); spots.forEach((f, i) => {
        const [thigh, shin] = i ? P.legR : P.legL, inv = base.clone().invert(), was = endOf(base, thigh, shin, P.feet[i]), to = was.lerp(f.to, w);
        // A knee never quite locks: near full stretch it gives a little, so it does not snap.
        { const hip = thigh.position.clone().applyMatrix4(base), d = to.clone().sub(hip), l = d.length(); if (l > 0.795) to.copy(hip).addScaledVector(d, (0.795 + 0.045 * (1 - Math.exp((0.795 - l) / 0.045))) / l); }
        reach(thigh, shin, P.feet[i], to.applyMatrix4(inv), V((i ? -1 : 1) * (this.plan ? 0.22 : 0.05), 0.1, 1).applyMatrix4(way(inv)), 1, w); face(base, thigh, shin, P.feet[i], f.turn, w);
      });
    } else { this.drop = 0; this.feet = null; }

    // Hands. Their places are in the space of the whole man.
    const base = this.under(); P.torso.updateMatrix(); const chest = base.clone().multiply(P.torso.matrix), into = chest.clone().invert(), h = this.hands(g, what, a, seat, chest, land);
    if (h && (!this.arms || this.what !== what)) { this.gone = 0; this.what = what; } if (!h !== !!this.idle) { this.idle = !h; this.gone = 0; } this.gone += dt;
    const fresh = !this.arms, was = this.holds; this.arms = clamp(this.arms + (h ? dt / 0.22 : -dt / 0.5)); const k = smooth(h ? this.arms : this.arms * 2); if (h) this.holds = h; if (!k) return;
    // Hands set off gently, and when the work is done they come down by themselves before he lets them hang.
    const soft = smooth(this.gone / 0.3), quick = mix((1 - Math.exp(-dt * 14)) * soft, 1, h && h.sharp ? smooth((this.gone - 0.25) / 0.35) : 0), round = way(into);
    [P.armL, P.armR].forEach(([upper, fore], i) => {
      const own = fresh || !h || (h.at[i] && was && !was.at[i]) ? endOf(chest, upper, fore, P.hands[i]) : null; if (fresh || (h && was && h.at[i] && !was.at[i])) { this.spots[i].copy(own); this.poles[i].set(i ? -0.3 : 0.3, -0.3, -1); }
      if (h && h.at[i]) { this.spots[i].lerp(h.at[i], quick); this.poles[i].lerp(h.pole ? h.pole[i] : V(i ? -0.6 : 0.6, -0.6, -0.5), quick); } else if (!h) { this.spots[i].lerp(own, quick); this.poles[i].lerp(V(i ? -0.5 : 0.5, -0.4, -0.8), quick); }
      if (!this.holds.at[i]) return;
      reach(upper, fore, P.hands[i], this.spots[i].clone().applyMatrix4(into), this.poles[i].clone().applyMatrix4(round), -1, k);
      const turn = this.holds.turn && this.holds.turn[i]; if (turn) face(chest, upper, fore, P.hands[i], turn, k * (h ? smooth(this.gone / 0.35) : 1)); else P.hands[i].rotation.x = (this.holds.curl || 0) * k;
    });
    P.gripped = !!this.holds.slide && !!h; if (h && h.slide !== undefined) P.axe.matrix.setPosition(0, -0.075, -h.slide);
  }

  /** Is it a standing thing he swings at, or something that lies on the ground? */
  tree(a) { return AT_TREE.test(a.label || ''); }

  under() { const P = this.who, hips = P.legL[0].parent; P.body.updateMatrix(); hips.updateMatrix(); return new THREE.Matrix4().multiplyMatrices(P.body.matrix, hips.matrix); }

  /** Feet that stay where they are, flat on the ground they are on. */
  stood(plan, land) { return plan.map(([out, z, yaw], i) => { const s = i ? -1 : 1, x = s * out, pitch = -Math.atan2(land(x, z + 0.12) - land(x, z - 0.06), 0.18); return { to: V(x, land(x, z) + SOLE, z), turn: turnOf(pitch, s * yaw), held: true }; }); }

  /** Both feet for this moment of the stride. A foot on the ground goes back exactly as fast as he goes forward. */
  stepped(v, land) {
    const f = cadence(v), hold = grounded(v), run = clamp((v - 2.2) / 1.9), long = v * hold / f, front = long * 0.45, back = front - long;
    return [0, 0.5].map((off, i) => {
      const s = i ? -1 : 1, u = (this.at + off) % 1, x = s * mix(0.085, 0.06, run), on = u < hold; let z, up = 0, pitch;
      // On the ground: heel first, then flat, then up on the toes. The toes stay where they are.
      const lifted = mix(0.62, 0.95, run), strike = -mix(0.3, 0.08, run);
      if (on) { const k = u / hold; z = mix(front, back, k); pitch = strike * (1 - part(k, 0, 0.18)) + lifted * smooth((k - 0.62) / 0.38) ** 1.3; if (pitch > 0) z += TOE * (1 - Math.cos(pitch)); }
      else { const k = (u - hold) / (1 - hold), z0 = back + TOE * (1 - Math.cos(lifted)), pace = -v * (1 - hold) / f * 0.8; z = z0 + pace * k * (1 - k) * (1 - 2 * k) + (front - z0) * smooth(k); up = Math.sin(Math.PI * k ** 0.85) ** 1.5 * mix(0.06, 0.2, run); pitch = mix(lifted + mix(0.12, 0.5, run) * Math.sin(Math.PI * Math.min(1, k * 1.8)), strike, part(k, 0.1, 0.85)); }
      const lie = -Math.atan2(land(x, z + 0.12) - land(x, z - 0.06), 0.18), low = pitch > 0 ? SOLE * Math.cos(pitch) + TOE * Math.sin(pitch) : SOLE * Math.cos(pitch) - 0.07 * Math.sin(pitch);
      return { to: V(x, land(x, z) + low + up, z), turn: turnOf(pitch + lie, s * 0.08), held: on && u < hold * 0.8 };
    });
  }

  hands(g, what, a, seat, chest, land) {
    const t = this.t, P = this.who;
    if (what === 'chop') return this.axe(g, a, land);
    if (what === 'reach') {
      // The same small jobs as on his knees, at the height of his chest and head.
      const m = (HANDS[a.sound] || HANDS.wood)(t), top = Math.max(0.45, Math.min(1.42, (this.free ?? 9) - 0.42)), wide = 1.15;
      return { at: [0, 1].map(i => V((i ? -0.18 : 0.18) + m[i][0], top + (m[i][1] - 0.04) * wide, 0.47 + m[i][2] * 0.8)), curl: -0.35, pole: [V(0.7, -0.8, -0.2), V(-0.7, -0.8, -0.2)] };
    }
    if (what === 'look') { const brow = V(-0.145, 0.205, 0.06).applyMatrix4(this.head(chest)); return { at: [null, brow], pole: [V(1, -1, 0), V(-0.9, -0.35, 0.15)], turn: [null, SHADE] }; }
    if (what === 'sit' && !seat) {
      const seatY = P.body.position.y + P.legL[0].parent.position.y - 0.03, logged = P.pose.cross < 0.5;
      if (this.fire === undefined || Math.floor(t) !== Math.floor(t - 0.02)) this.fire = (g.things || []).some(f => f.fire && isLit(f.fire) && Math.hypot(f.x - g.p.x, f.z - g.p.z) < 2.4 && Math.sin(g.p.dir) * (f.x - g.p.x) + Math.cos(g.p.dir) * (f.z - g.p.z) > 0.4);
      // By a fire he holds his hands out to it now and then.
      const warm = this.fire ? part(Math.sin(t * 0.35 + 1.1), -0.25, 0.25) : 0, rub = Math.sin(t * 5.2) * 0.012 * warm;
      return { at: [1, -1].map(s => V(s * (logged ? 0.09 : 0.075), seatY + (logged ? 0.13 : 0.11), logged ? 0.4 : 0.33).lerp(V(s * 0.085, seatY + 0.3, 0.5 + s * rub), warm)), curl: mix(0.35, -0.55, warm), pole: [V(0.9, -0.5, -0.4), V(-0.9, -0.5, -0.4)] };
    }
    if (seat && a.pose === 'craft') { const m = HANDS.carve(t); return { at: [0, 1].map(i => V((i ? -0.1 : 0.1) + m[i][0] * 0.8, 0.13 + (m[i][1] - 0.2) * 0.5, 0.39 + m[i][2] * 0.6).applyMatrix4(chest)), curl: 0.2, pole: [V(0.9, -0.6, -0.4), V(-0.9, -0.6, -0.4)] }; }
    return null;
  }

  head(chest) { const h = this.who.head; h.updateMatrix(); return chest.clone().multiply(h.matrix); }

  // Both hands on the handle. The left stays at its end; the right slides up as he lifts and back down as he strikes.
  axe(g, a, land) {
    const tree = this.tree(a), { h, jolt } = swing(this.beat ?? 0), F = land(0, 0.8) * 0.6, slide = mix(0.13, 0.3, h), D = V(), B = V(), G = V();
    if (tree) {          // from over his shoulder, slanting down into the trunk
      const k = h; D.set(-0.12, -0.06, 0.99).normalize(); const q = Q.setFromUnitVectors(D, V(-0.62, 0.6, -0.5).normalize()), half = new THREE.Quaternion().slerp(q.clone(), k); D.applyQuaternion(half); B.set(0.88, -0.46, 0.08).applyQuaternion(half);
      G.set(mix(0.13, -0.04, h), mix(0.84, 1.36, h) + F, 0.44 + 0.1 * Math.sin(Math.PI * h) - 0.22 * h);
    } else {              // up over his head and straight down
      const turn = mix(-0.52, 2.55, h); D.set(0, Math.sin(turn), Math.cos(turn)); B.set(0, -D.z, D.y); G.set(0, mix(0.67, 1.68, h) + F, 0.4 + 0.17 * Math.sin(Math.PI * h) - 0.25 * h);
    }
    G.y += jolt * 0.02; const z = D.clone(), up = B.clone().negate().addScaledVector(z, B.dot(z)).normalize(), turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(up, z), up, z));
    // The palm is a little below the wrist, so the wrists sit above the handle.
    const palm = up.clone().multiplyScalar(0.075);
    return { sharp: true, slide, at: [G.clone().addScaledVector(D, 0.045).add(palm), G.clone().addScaledVector(D, slide).add(palm)], turn: [turn, turn], pole: [V(0.8, -0.7, -0.2), V(-0.8, -0.7, -0.2)] };
  }
}
