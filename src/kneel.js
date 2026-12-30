// Getting down to work on the ground. Every job done low ends up here: he steps, lowers himself onto a knee,
// works with both hands on the thing in front of him, and pushes himself back up.
// Feet, knees, seat and hands are given places on the real ground, and the joints are bent to reach them.
import * as THREE from 'three';
import { overhead, bendUnder } from './stoop.js';
import { playSeconds } from './game.js';
import { V, clamp, smooth, part, mix, way, reach, face as turned } from './limbs.js';

const TAU = Math.PI * 2, KNEE = 0.09, SOLE = 0.095, THIGH = 0.44, SHIN = 0.405;

// How he is down. back: how far his thighs lean back over his heels. hip and torso: how far he folds, in radians.
// ankles: [out, forward]. Feet without a place kneel. hands: how high and how far ahead they work.
const STANCE = {
  knee: { back: 0.88, kneeAt: 0.13, hip: 0.3, torso: 0.66, ankleL: [0.21, 0.37], flare: [0.62, 0.06], hands: [0.21, 0.44] },
  squat: { seat: [0.4, -0.27], hip: 0.4, torso: 0.68, ankleL: [0.2, 0.05], ankleR: [0.2, -0.02], flare: [0.85, 0.85], hands: [0.2, 0.36] },
  // Hands and knees, for places too low to stand in.
  crawl: { back: 0.1, kneeAt: -0.1, hip: 0.6, torso: 0.86, flare: [0.1, 0.1], hands: [0.1, 0.42] },
  knees: { back: 0.62, kneeAt: 0.1, hip: 0.5, torso: 0.82, flare: [0.12, 0.12], hands: [0.13, 0.5] },
};
const LOW = /^(blow)$/, MOUTH = /^(Drink|Wash)/;

// What the hands do, for each kind of job. Each gives where the left and the right hand are off their resting place:
// [out to his left, up, ahead]. t runs in seconds.
const wave = (t, speed, at = 0) => Math.sin(t * speed + at), pull = u => { u = ((u % 1) + 1) % 1; return u < 0.6 ? smooth(u / 0.6) : 1 - smooth((u - 0.6) / 0.4); };          // slow one way, quick the other
export const HANDS = {
  // One hand picks while the other brings back what it found.
  rustle: t => { const a = pull(t * 0.75), b = pull(t * 0.75 + 0.5); return [[0.05 * a - 0.02, 0.1 * (1 - a), 0.12 * a - 0.05], [-0.05 * b + 0.02, 0.1 * (1 - b), 0.12 * b - 0.05]]; },
  // Bend it until it gives.
  snap: t => { const u = (t * 0.7) % 1, k = smooth(u / 0.55), go = part(u, 0.55, 0.62), back = part(u, 0.72, 1); const o = (0.05 + 0.02 * k + 0.09 * go) * (1 - back) + 0.05 * back, up = 0.08 + 0.05 * k * (1 - back) + 0.05 * go * (1 - back); return [[o - 0.02, up, 0], [0.02 - o, up, 0]]; },
  // Lift it, set it down, shift it.
  stone: t => { const u = (t * 0.45) % 1, k = part(u, 0.1, 0.45) - part(u, 0.7, 1), up = Math.sin(Math.PI * part(u, 0.08, 0.5)) * 0.16; return [[-0.03, up, 0.13 * k - 0.06], [0.03, up, 0.13 * k - 0.06]]; },
  // Long pulls toward himself, one hand and then the other.
  dig: t => { const a = pull(t * 0.85), b = pull(t * 0.85 + 0.5), row = (k, s) => [0.02 * s, k > 0.98 ? 0 : 0.07 * (1 - k), 0.17 * k - 0.09]; return [row(a, -1), row(b, 1)]; },
  // The left hand holds the work, the right draws the knife away from him.
  carve: t => { const k = pull(t * 1.05); return [[-0.04, 0.2, -0.07], [0.01 - 0.05 * k, 0.24 - 0.09 * k, 0.12 * (1 - k) - 0.06]]; },
  peel: t => { const k = pull(t * 0.8); return [[0.02, 0.1, 0.04], [0.02, 0.16 * k + 0.03, 0.13 * k - 0.05]]; },
  // Short, sharp strokes down the rod.
  strike: t => { const u = (t * 1.5) % 1, k = part(u, 0, 0.4) - part(u, 0.45, 0.62); return [[-0.05, 0.05, 0.03], [0, 0.05 + 0.15 * k, 0.03 - 0.12 * k]]; },
  // The bow goes back and forth while the other hand bears down on the drill.
  saw: t => [[-0.06, 0.18, 0.02], [-0.03, 0.03, 0.11 * wave(t, 7.5) - 0.04]],
  boil: t => [[0.05, 0.1, -0.12], [0.06 + 0.045 * wave(t, 2.4), 0.12, 0.05 + 0.045 * wave(t, 2.4, 1.57)]],
  blow: () => [[0.07, 0, 0.02], [-0.07, 0, 0.02]],
  // Scoop, and lift.
  water: t => { const u = (t * 0.42) % 1, k = part(u, 0.2, 0.45) - part(u, 0.72, 0.95); return [[-0.07, 0.13 * k - 0.05, 0.05 - 0.12 * k], [0.07, 0.13 * k - 0.05, 0.05 - 0.12 * k]]; },
};
// Long strokes of the saw, while the other hand holds the wood still.
HANDS.sawing = t => [[0.02, 0.2, -0.02], [0.02, 0.22, 0.12 * wave(t, 5.4) - 0.05]];
HANDS.wood = HANDS.stone;
const UPRIGHT = { carve: 0.2, snap: 0.14, saw: 0.1, sawing: 0.22, strike: 0.06, boil: 0.1 };          // work held up off the ground lets him straighten his back
// Cupped hands come up to his mouth.
const sip = t => { const u = (t * 0.42) % 1, k = part(u, 0.15, 0.42) - part(u, 0.75, 0.97); return { k, hands: [[-0.1 - 0.02 * k, 0, 0.05], [0.1 + 0.02 * k, 0, 0.05]] }; };

const E = new THREE.Euler();

export class Kneeling {
  constructor(who) { this.who = who; this.u = 0; this.linger = 0; this.as = 'knee'; this.t = 0; this.fold = 0; this.lead = 0; this.arm = 0; this.push = 0; this.hands = [V(), V()]; this.busy = 0; this.sipped = 0; }

  /** Everything this turns that the poses on his feet do not, back as it was. */
  clear() { const P = this.who, hips = P.legL[0].parent; hips.rotation.x = 0; hips.position.z = this.home ??= hips.position.z; for (const o of [...P.feet, ...P.hands]) o.rotation.set(0, 0, 0); }

  /** Called when the joints already stand as they would on his feet. want: he has work to do down there. */
  update(g, y, dt, want, low = false) {
    const a = g.current || {}; this.crawls = low && g.moving ? (this.crawls || 0) + dt * (0.8 + g.moving * 0.35) : 0; this.soft = Math.max(0, (this.soft || 0) - dt);
    if (want) {
      const secs = a.time > 0 ? playSeconds(g.cost ? Math.max(0.01, g.cost(a)) : a.time) : 3, as = low ? 'crawl' : LOW.test(a.sound || '') ? 'knees' : secs < 1.65 && a.pose !== 'saw' ? 'squat' : 'knee';
      if (!this.u) {          // which way he gets down is settled before he starts
        this.as = as; this.time = clamp(secs * 0.34, 0.36, 0.85); this.t = 0;
        this.lead = a.at && (this.as === 'knee' || this.as === 'squat') ? clamp(Math.hypot(a.at.x - g.p.x, a.at.z - g.p.z) - 0.85, 0, 0.22) : 0; this.kept = null;
      } else { if (this.job !== a) this.time = 0.7; if (as !== this.as && (low || this.as === 'crawl')) this.as = as, this.soft = 0.6; }          // from his knees to all fours, or back
      this.job = a; this.kind = a.pose === 'saw' ? 'sawing' : low && !(a.phase === 'work' && a.time > 0) ? 'blow' : a.sound; this.mouth = MOUTH.test(a.label || ''); this.linger = 0.12;
    } else this.linger -= dt;
    const down = want || (this.linger > 0 && !g.moving && this.u > 0 && !g.lying && !g.sitting);
    this.rising = !down; this.push = clamp(this.push + (down ? -dt : dt) / 0.3); this.u = clamp(this.u + (down ? dt / (this.time || 0.8) : -dt / (g.moving || g.lying || g.sitting ? 0.32 : this.as === 'squat' ? 0.45 : 0.72)));
    if (!this.u) { this.was = null; this.fold = this.busy = this.arm = this.push = 0; return; }
    this.t += dt; this.busy = clamp(this.busy + (want && this.u > 0.8 ? dt / 0.35 : -dt / 0.25));
    this.now(g, y, dt);
  }

  now(g, y, dt) {
    const P = this.who, S = STANCE[this.as], u = this.u, body = P.body, hips = P.legL[0].parent, torso = P.torso, p = g.p, sin = Math.sin(p.dir), cos = Math.cos(p.dir), at = P.group.position;
    const big = P.size, land = (x, z) => (g.world.height(at.x + (x * cos + z * sin) * big, at.z + (z * cos - x * sin) * big) - at.y) / big, from = this.lead;
    // Where his feet, hands and hips are while he is still on his feet.
    body.updateMatrix(); hips.updateMatrix(); const base = new THREE.Matrix4().multiplyMatrices(body.matrix, hips.matrix), legs = [P.legL, P.legR], up = legs.map(([thigh, shin], i) => { thigh.updateMatrix(); shin.updateMatrix(); const m = base.clone().multiply(thigh.matrix).multiply(shin.matrix); const foot = P.feet[i].position.clone().applyMatrix4(m); return { foot, knee: shin.position.clone().applyMatrix4(base.clone().multiply(thigh.matrix)), pitch: thigh.rotation.x + shin.rotation.x + P.feet[i].rotation.x }; });
    const stood = { y: body.position.y + hips.position.y, lean: torso.rotation.x, turn: torso.rotation.y, roll: torso.rotation.z, nod: P.head.rotation.x };

    // Where all of that is when he is down.
    const side = [1, -1], plan = side.map((s, i) => {
      const spot = i ? S.ankleR : S.ankleL; if (spot) { const x = s * spot[0], z = spot[1] + from; return { foot: V(x, land(x, z) + SOLE, z), pitch: 0, flat: true, yaw: s * (S.seat ? 0.45 : 0.22) }; }
      const go = this.crawls ? Math.sin(this.crawls * TAU + i * Math.PI) : 0, up = this.crawls ? Math.max(0, Math.cos(this.crawls * TAU + i * Math.PI)) * 0.04 : 0;          // one knee and the other hand at a time
      const x = s * 0.115, z = S.kneeAt + from + go * 0.13, k = land(x, z) + KNEE + up, tip = 1.2, toes = SOLE * Math.cos(tip) + 0.2 * Math.sin(tip); let zf = z - SHIN * 0.95; for (let n = 0; n < 3; n++) zf = z - Math.sqrt(Math.max(0.02, SHIN * SHIN - (land(x, zf) + toes - k) ** 2));          // his shin is as long as it is, on a slope too
      const rise = Math.atan2(land(x, zf) - land(x, z), z - zf); return { rise, knee: V(x, k, z), foot: V(x, land(x, zf) + toes, zf), pitch: tip, yaw: 0 };
    });
    // Down on his knees his weight rides on them. In a squat the seat hangs over his heels.
    const rest = k => { const kn = plan[1].knee, back = kn ? mix(S.back, 1.12, k) - 1.4 * Math.max(0, kn && plan[1].rise) : 0; return kn ? [Math.max(kn.y, plan[0].knee ? plan[0].knee.y : -9) + THIGH * Math.cos(back) + 0.03, kn.z - THIGH * Math.sin(back)] : [mix(S.seat[0], 0.33, k) + (plan[0].foot.y + plan[1].foot.y) / 2 - SOLE + 0.03, S.seat[1] + from]; };

    // He steps, then sinks: one foot goes back, the other forward, and the hips come down last and slowest.
    const step = [part(u, 0.18, 0.62), part(u, 0, 0.45)], sink = part(u, 0.1, 1), bow = part(u, 0.02, 0.8), arm = this.arm = mix(this.arm, this.rising ? part(u, 0, 0.6) : part(u, 0.3, 0.95), 1 - Math.exp(-dt * 25)), feet = plan.map((q, i) => { const k = this.as === 'squat' ? part(u, 0, 0.5) : step[i], f = up[i].foot.clone().lerp(q.foot, k); f.y += Math.sin(Math.PI * k) * (this.as === 'squat' ? 0.02 : 0.05); return f; });
    if (this.soft && this.was) feet.forEach((f, i) => f.lerp(this.was.feet[i], Math.exp(-dt * 10))); const ways = [rest(0)[0], rest(0)[1], S.hip, S.torso], ease = this.soft && this.was ? ways.map((v, i) => mix(this.was.ways[i], v, 1 - Math.exp(-dt * 10))) : ways; this.was = { feet: feet.map(f => f.clone()), ways: ease };
    const set = k => {
      const [ry, rz] = rest(k), hy = ry - ways[0] + ease[0], hz = rz - ways[1] + ease[1], h = this.who.cold || 0, breath = Math.sin(this.t * 1.7) * 0.012, dip = this.busy * (this.kind === 'dig' ? 0.05 : 0.025) * Math.sin(this.t * 2.9);
      const hip = mix(ease[2], 0.55, k), tip = ease[3] + 0.45 * Math.max(0, plan[1].rise || 0) + 0.42 * k + h * 0.08 - (UPRIGHT[this.kind] || 0) * this.busy - (this.mouth ? 0.32 * this.sipped : 0) + breath + dip;
      body.position.y = mix(stood.y, hy, sink) - hips.position.y; hips.position.z = mix(this.home, hz, part(u, 0.05, 0.95)); hips.rotation.x = hip * bow;
      torso.rotation.set(mix(stood.lean, tip, bow), stood.turn * (1 - bow) + this.busy * 0.05 * Math.sin(this.t * 2.1), stood.roll * (1 - bow));
      // He looks at his hands.
      const head = clamp(this.as === 'crawl' ? 0.7 - hip - tip : this.as === 'knees' ? 1.0 - hip - tip : 1.12 - hip - tip, -0.75, 0.4); P.head.rotation.x = mix(stood.nod, head + 0.05 * Math.sin(this.t * 0.9), part(u, 0, 0.6));
      return hip + tip;
    };
    // Under a low roof he folds further, until head and pack are clear of it.
    const over = overhead(g, p.x, p.z); let want = 0; if (over.length) want = bendUnder(g, over, k => { set(k); return P.tops(); }, 1);
    this.fold += (want - this.fold) * (1 - Math.exp(-dt * (want > this.fold ? 16 : 7))); set(this.fold); hips.updateMatrix(); body.updateMatrix(); base.multiplyMatrices(body.matrix, hips.matrix);

    const inv = base.clone().invert(), turnIn = way(inv);
    legs.forEach(([thigh, shin], i) => {
      const s = side[i], q = plan[i], k = this.as === 'squat' ? part(u, 0, 0.5) : step[i], flare = S.flare[i];
      // A knee that is to kneel leads toward its place on the ground; the other opens outward and leaves room for his arms.
      const hipAt = thigh.position.clone().applyMatrix4(base), aim = q.knee ? q.knee.clone().sub(hipAt).lerp(V(0, 0, 1), 0.02) : V(s * flare, 0.25, 1), pole = V(0, 0, 1).lerp(aim, Math.max(0.15, sink));
      reach(thigh, shin, P.feet[i], feet[i].clone().applyMatrix4(inv), pole.applyMatrix4(turnIn), 1, 1);
      // The sole: flat on the ground, or up on the toes behind him.
      const lie = q.flat ? -Math.atan2(land(feet[i].x, feet[i].z + 0.12) - land(feet[i].x, feet[i].z - 0.06), 0.18) : 0, turn = new THREE.Quaternion().setFromEuler(E.set(mix(up[i].pitch, q.pitch + lie, q.flat ? k : part(u, 0.05, 0.75)), q.yaw * k, 0, 'YXZ'));
      thigh.updateMatrix(); shin.updateMatrix(); const hung = new THREE.Quaternion().setFromRotationMatrix(way(base.clone().multiply(thigh.matrix).multiply(shin.matrix))); P.feet[i].quaternion.copy(hung.invert().multiply(turn));
    });

    // Hands on the work.
    torso.updateMatrix(); const chest = base.clone().multiply(torso.matrix), into = chest.clone().invert(), round = way(into), sips = this.mouth ? sip(this.t) : null, moves = sips ? sips.hands : (HANDS[this.kind] || HANDS.rustle)(this.t), [hy, hz] = S.hands;
    this.sipped = mix(this.sipped, sips ? sips.k * this.busy : 0, 1 - Math.exp(-dt * 14)); const face = V(0, 0.5, 0.2).applyMatrix4(chest);
    [P.armL, P.armR].forEach(([upper, fore], i) => {
      const s = side[i], step = this.crawls ? Math.sin(this.crawls * TAU + (1 - i) * Math.PI) : 0, m = this.crawls ? [0, Math.max(0, Math.cos(this.crawls * TAU + (1 - i) * Math.PI)) * 0.07, step * 0.15] : moves[i], x = s * (this.as === 'crawl' ? 0.19 : 0.13) + m[0] * this.busy, z = hz + from + m[2] * this.busy, to = V(x, land(x, z) + hy + m[1] * this.busy, z); if (sips) to.lerp(face.clone().add(V(s * 0.035, 0, 0)), this.sipped * 0.92);
      // Getting up he puts a hand on his knee and pushes.
      if (this.push && this.as !== 'knees') {
        const [thigh, shin] = legs[i], own = !i || this.as === 'squat' ? shin.position.clone().applyMatrix4(thigh.matrix).applyMatrix4(base).add(V(-s * 0.03, 0.12, -0.06)) : V(s * 0.2, Math.max(to.y, face.y - 0.55), from + 0.25);
        to.lerp(own, smooth(this.push));
      }
      const hand = P.hands[i]; this.hands[i].lerp(to, this.kept ? 1 - Math.exp(-dt * 22) : 1);
      reach(upper, fore, hand, this.hands[i].clone().applyMatrix4(into), V(this.as === 'squat' || (this.as === 'knee' && !i) ? s * 0.12 : s * 0.6, -0.4, -0.6).applyMatrix4(round), -1, arm);
      hand.rotation.x = 0.3 * arm * (1 - this.sipped); if (i && P.toolAs) turned(chest, upper, fore, hand, new THREE.Quaternion().setFromEuler(E.set(0.22, P.toolAs === 'saw' ? 0 : 0.5, 0, 'YXZ')), arm); else if (this.as === 'crawl') turned(chest, upper, fore, hand, new THREE.Quaternion().setFromEuler(E.set(-1.25, 0, 0, 'YXZ')), arm);
    });
    this.kept = true;
  }
}
