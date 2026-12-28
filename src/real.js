// How he walks, stands and swings an axe, from recordings of real people (recorded.js). His back bends in three places,
// no two strides are the same, his feet stay where he puts them, and his weight carries on for a moment when he starts, stops or turns.
import * as THREE from 'three';
import { WALKS, CHOP } from './recorded.js';
import { V, clamp, smooth, part, mix, way, reach, face, endOf } from './limbs.js';

const TAU = Math.PI * 2, N = 48, SOLE = 0.095, TOE = 0.125, HEEL = -0.06, LEG = 0.832, UPPER = 0.318, FORE = 0.278, BEND = 0.205;
const E = new THREE.Euler(), Q = new THREE.Quaternion(), turnOf = (pitch, yaw) => new THREE.Quaternion().setFromEuler(E.set(pitch, yaw, 0, 'YXZ'));
const near = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Strides a second at a speed. */
export const pace = v => 0.92 + 0.245 * v;
/** Slow, never quite repeating. */
const drift = (t, at = 0) => (Math.sin(t * 0.61 + at) + Math.sin(t * 0.97 + at * 2.3 + 1) * 0.7 + Math.sin(t * 1.73 + at * 1.7 + 2) * 0.35) / 2.05;

// One row of a recording between two of its frames.
const row = (list, x, n, size = 3) => { x = clamp(x, 0, n); const i = Math.min(n - 1, Math.floor(x)), k = x - i, out = []; for (let j = 0; j < size; j++) out.push(((list[i * size + j] || 0) * (1 - k) + (list[(i + 1) * size + j] || 0) * k) / 1000); return out; };
const PARTS = ['hip', 'rh', 'rt', 'rc', 'rn', 'uL', 'uR', 'fL', 'fR', 'sL', 'sR'], FEET = ['footL', 'footR'], ONE = ['pitL', 'pitR', 'yawL', 'yawR'];

export class Real {
  constructor(who) {
    this.who = who; this.t = 0; this.at = 0.55; this.k = 0; this.seen = [0, 0, 0]; this.stride = WALKS[0]; this.last = null; this.gap = null; this.w = { walk: 0, chop: 0 }; this.beat = 0; this.quick = 1;
    this.feet = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, off: V(), left: V(), turn: 0, leftTurn: 0, down: true, was: null, step: null })); this.drop = 0; this.pack = { y: 0, v: 0 }; this.fresh = true;
    let s = 5; this.chance = () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  // The next stride is another one, and it starts from where the last one ended.
  next() {
    const from = this.sample(this.stride, 1), was = this.stride; let to; do to = WALKS[Math.floor(this.chance() * WALKS.length)]; while (to === was); this.stride = to; const a = this.sample(to, 0); this.gap = {};
    for (const n in from) this.gap[n] = from[n].map((v, i) => v - a[n][i]);
  }
  sample(s, u) { const o = {}; for (const n of [...PARTS, ...FEET]) o[n] = row(s[n], u * N, N); for (const n of ONE) o[n] = row(s[n], u * N, N, 1); return o; }
  walking(u) { const o = this.sample(this.stride, u); if (this.gap) { const k = 1 - smooth(u / 0.45); for (const n in o) o[n] = o[n].map((v, i) => v + this.gap[n][i] * k); } return o; }

  standing() {
    const t = this.t, b = Math.sin(t * 1.5) * 0.012, s = drift(t * 0.55), r = [0.05, 0, 0];
    return { hip: [s * 0.022, -0.008 * Math.abs(s), 0], rh: [r[0], drift(t * 0.4, 3) * 0.03, s * 0.022], rt: [-0.02 + b, 0, -s * 0.02], rc: [-0.02 + b, drift(t * 0.45, 1) * 0.03, -s * 0.012], rn: [-0.04, drift(t * 0.5, 5) * 0.22, 0], uL: [0.13, -0.985, -0.06], uR: [-0.13, -0.985, -0.06], fL: [0.04, -0.95, 0.27], fR: [-0.04, -0.95, 0.27], sL: [0, b * 0.4, 0], sR: [0, b * 0.4, 0] };
  }

  chopping() { const o = {}, x = this.beat; for (const n of [...PARTS, 'wL', 'wR']) o[n] = CHOP[n] ? row(CHOP[n], x, CHOP.n - 1) : [0, 0, 0]; o.theta = row(CHOP.theta, x, CHOP.n - 1, 1)[0]; o.slide = row(CHOP.slide, x, CHOP.n - 1, 1)[0]; o.clear = CHOP.clear ? row(CHOP.clear, x, CHOP.n - 1, 4) : [0, 0, 0, 0]; return o; }

  update(g, y, dt, what, load, crush) {
    const P = this.who, p = g.p; dt = Math.min(dt, 0.05); this.t += dt; const step = dt;
    // His body follows where the game puts him with a weight of its own.
    if (this.fresh || Math.hypot(p.x - this.x, p.z - this.z) > 1.5) { this.x = p.x; this.z = p.z; this.vx = this.vz = 0; this.dir = p.dir; this.spin = 0; this.ax = this.az = 0; }
    if (dt > 0) {
      const w = 12, ax = w * w * (p.x - this.x) - 2 * w * this.vx, az = w * w * (p.z - this.z) - 2 * w * this.vz; this.vx += ax * dt; this.vz += az * dt; this.x += this.vx * dt; this.z += this.vz * dt;
      this.ax += (ax - this.ax) * (1 - Math.exp(-dt * 9)); this.az += (az - this.az) * (1 - Math.exp(-dt * 9));
      const r = 7, turn = near(p.dir - this.dir); this.spin += (r * r * turn - 2 * r * this.spin) * dt; this.dir += this.spin * dt; this.ahead = turn;
    }
    const sin = Math.sin(this.dir), cos = Math.cos(this.dir), v = Math.hypot(this.vx, this.vz), go = this.ax * sin + this.az * cos, W = g.world, G = P.group; G.position.set(this.x, y, this.z); G.rotation.y = this.dir; P.body.position.set(0, 0, 0); P.body.rotation.set(0, 0, 0);
    const world = (x, z) => [this.x + x * cos + z * sin, this.z - x * sin + z * cos], own = (X, Z) => [(X - this.x) * cos - (Z - this.z) * sin, (X - this.x) * sin + (Z - this.z) * cos];

    // Where he is in his stride. When he stops he finishes the step he is in.
    const moving = v > 0.25 || what === 'walk'; let strode = false; this.step = false;
    if (moving && !this.legs) { this.legs = 1; this.at = this.feet[0].off.dot(V(sin, 0, cos)) > this.feet[1].off.dot(V(sin, 0, cos)) ? 0.1 : 0.6; this.gap = null; }
    const f = pace(v) * (1 + 0.035 * drift(this.t * 1.3, 9));
    if (this.legs) { const was = this.at; this.at += dt * f; if (this.at >= 1) { this.at -= 1; this.next(); strode = true; } this.step = strode || (was < 0.5 && this.at >= 0.5); if (!moving && this.feet.every(q => q.down) && v < 0.12) this.legs = 0; }
    const near1 = 1 - Math.exp(-dt * 7); this.w.walk += ((this.legs ? clamp(v / 1.3, 0, 1) : 0) - this.w.walk) * near1; const chop = what === 'chop';
    this.w.chop = clamp(this.w.chop + (chop ? dt / 0.45 : -dt / 0.4)); const wc = smooth(this.w.chop), ww = this.w.walk * (1 - wc);

    P.strike = false;
    if (chop) {          // no two swings take quite the same time
      const n = CHOP.each; if (this.was !== 'chop') { this.beat = 14; this.quick = 1; } const b = this.beat; this.beat += dt * CHOP.fps * this.quick;
      P.strike = Math.floor((b + 1) / n) !== Math.floor((this.beat + 1) / n); if (this.beat >= CHOP.n - 1) this.beat -= CHOP.n - 1;
      if (P.strike) { this.quick = 0.94 + 0.12 * this.chance(); this.struck = 0; }
    }
    this.struck = (this.struck ?? 9) + dt; this.was = what;

    // One pose out of the three.
    const A = this.walking(this.at), S = this.standing(), C = wc ? this.chopping() : null, pose = {}, amp = clamp(v / 1.7, 0.3, 1.12);
    for (const n of PARTS) pose[n] = [0, 1, 2].map(i => { const a = /^r[htc]|hip/.test(n) ? A[n][i] * mix(1, amp, 0.6) * (n !== 'hip' && i ? 0.8 : 1) : A[n][i], s = S[n][i]; let q = mix(s, a, ww); if (C) q = mix(q, C[n][i], wc); return q; });
    // What the pack does to him, how he leans into a start and back into a stop, and into a turn.
    const lean = clamp(go * 0.014, -0.13, 0.13), bank = clamp(-this.spin * v * 0.009, -0.08, 0.08), easy = 1 - 0.3 * load; pose.rh[0] += lean + (0.03 + 0.06 * load) * ww + crush * 0.12; pose.rt[0] += lean * 0.6 + load * load * 0.12 + crush * 0.1; pose.rc[0] += load * 0.03; pose.rn[0] -= lean * 1.2 + load * 0.1 + crush * 0.12;
    pose.rh[2] += bank; pose.rt[2] += bank * 0.5; pose.rn[2] -= bank; pose.rt[1] = pose.rt[1] * mix(1, easy, ww) + clamp(this.ahead, -0.6, 0.6) * 0.22; pose.rn[1] += clamp(this.ahead, -0.9, 0.9) * 0.55 + ww * drift(this.t * 0.5, 7) * 0.16 + (chop ? 0 : (P.neck || 0) * (1 - ww) * 0.8); pose.rn[0] += ww * 0.05 * drift(this.t * 0.6, 2);
    // Close to the wood he folds a little deeper than the man in the recording, who had none in front of him.
    const x = this.beat % CHOP.each, low = C ? Math.max(1 - part(x, 16, 44), part(x, CHOP.each - 7, CHOP.each - 1)) * wc : 0, jolt = Math.exp(-this.struck * 16) * Math.sin(this.struck * 42) * wc;
    pose.rt[0] += low * 0.14 + jolt * 0.02; pose.rc[0] += low * 0.12; pose.rh[0] += low * 0.1; pose.hip[1] -= low * 0.05; pose.hip[2] -= low * 0.03; pose.rn[0] += low * 0.02 - jolt * 0.03;

    // Feet.
    const long = v / f, scale = Math.max(0.05, long / this.stride.len), stance = [[0.17, 0.05, 0.12], [-0.19, -0.05, -0.3]], put = this.feet.map((q, i) => {
      const s = i ? 'R' : 'L', c = (this.at + i * 0.5) % 1, off = this.stride.off[i], side = i ? -1 : 1; let [fx, clear, fz] = A['foot' + s], pit = A['pit' + s][0], yaw = side * 0.09 + (A['yaw' + s][0]) * 0.3; const calm = clamp(scale * 1.15); pit *= calm; clear *= clamp(scale * 1.3, 0, 1.1); fx = side * mix(0.115, Math.max(0.075, Math.abs(fx)), calm); fz *= scale;
      if (!this.legs) { pit = 0; clear = 0; fz = 0; }
      let [X, Z] = world(fx, fz), dir = this.dir + yaw; const hold = !this.legs || c < off;
      if (this.fresh) q.off.set(0, 0, 0);
      if (chop || (wc > 0 && !moving)) {          // he steps to where he wants his feet, one and then the other
        const [ox, oz, turned] = stance[i], [TX, TZ] = world(ox, oz), aim = this.dir + turned;
        if (!q.work) { const now = q.was || { X, Z, dir }; q.work = { X: now.X, Z: now.Z, dir: now.dir, pit: now.pit || 0, t: i ? -0.16 : 0.0 }; } q.work.t += step; const k = clamp(q.work.t / 0.3), e = smooth(k), at = { X: mix(q.work.X, TX, e), Z: mix(q.work.Z, TZ, e), dir: q.work.dir + near(aim - q.work.dir) * e, pit: q.work.pit * (1 - e) + 0.35 * Math.sin(Math.PI * k) * (1 - k), up: Math.sin(Math.PI * k) * 0.06 };
                q.off.set(at.X - X, 0, at.Z - Z); q.turn = near(at.dir - dir); q.was = { X: at.X, Z: at.Z, dir: at.dir, pit: at.pit }; q.down = true; return { ...at, hold: k >= 1 || k <= 0 };
      }
      if (q.work) { q.work = null; q.down = true; q.left.copy(q.off); q.leftTurn = q.turn; }
      if (hold) {          // the part of the sole he stands on does not move
        const spot = pit > 0 ? TOE : HEEL, touch = (X, Z, d, a) => { const z = -SOLE * Math.sin(a) + spot * Math.cos(a); return [X + Math.sin(d) * z, Z + Math.cos(d) * z]; };
        if (q.down && q.was) { const d = q.was.dir, [ax, az] = touch(q.was.X, q.was.Z, d, q.was.pit), [bx, bz] = touch(X, Z, d, pit); q.off.set(ax - bx, 0, az - bz); q.turn = near(d - dir); } const far = q.off.length(); if (far > 0.24) q.off.multiplyScalar(1 - Math.min(1, dt * 14) * (far - 0.24) / far); q.left.copy(q.off); q.leftTurn = q.turn;
      } else { const k = 1 - smooth((c - off) / (0.97 - off)); q.off.copy(q.left).multiplyScalar(k); q.turn = q.leftTurn * k; }
      q.down = hold; X += q.off.x; Z += q.off.z; dir += q.turn; q.was = { X, Z, dir, pit }; return { X, Z, dir, pit, up: clear, hold };
    });

    // Hips, back and head.
    const hips = P.legL[0].parent, torso = P.torso, chest = P.chest, R = v => new THREE.Quaternion().setFromAxisAngle(AX.set(...v).normalize(), Math.hypot(...v)), AX = V(0, 1, 0), rot = v => (Math.hypot(...v) < 1e-6 ? new THREE.Quaternion() : R(v));
    const mid = this.legs || wc > 0.5 ? [0, 0] : own((put[0].X + put[1].X) / 2, (put[0].Z + put[1].Z) / 2); this.mid = (this.mid || [0, 0]).map((m, i) => m + (clamp(mid[i], -0.2, 0.2) - m) * (1 - Math.exp(-dt * 4)));
    const feet = put.map(q => { const [lx, lz] = own(q.X, q.Z), gy = W.height(q.X, q.Z) - y, fx = Math.sin(q.dir), fz = Math.cos(q.dir), rise = Math.atan2(W.height(q.X + fx * 0.12, q.Z + fz * 0.12) - W.height(q.X - fx * 0.06, q.Z - fz * 0.06), 0.18), a = q.pit, high = a > 0 ? SOLE * Math.cos(a) + TOE * Math.sin(a) : SOLE * Math.cos(a) + HEEL * Math.sin(a); return { to: V(lx, gy + high + q.up, lz), turn: turnOf(a - rise, q.dir - this.dir), hold: q.hold }; });
    hips.position.set(pose.hip[0] * mix(1, 1.1, ww) + this.mid[0] * 0.8, 0.97 + pose.hip[1] - 0.022 - 0.002 * ww - 0.03 * crush, pose.hip[2] + this.mid[1] * 0.8); hips.quaternion.copy(rot(pose.rh)); hips.updateMatrix();
    let need = 0; feet.forEach((q, i) => { const h = (i ? P.legR : P.legL)[0].position.clone().applyMatrix4(hips.matrix), flat = Math.hypot(q.to.x - h.x, q.to.z - h.z); const c = (this.at + i * 0.5) % 1, off = this.stride.off[i], bears = !this.legs ? 1 : c < off ? 1 - 0.8 * part(c, off * 0.72, off) : part(c, mix(off, 1, 0.55), 1); need = Math.max(need, (h.y - q.to.y - Math.sqrt(Math.max(0.04, LEG * LEG - flat * flat))) * bears); });
    this.drop += (clamp(need, 0, 0.115) - this.drop) * (1 - Math.exp(-dt * 16)); hips.position.y -= this.drop; hips.updateMatrix();
    torso.quaternion.copy(rot(pose.rt)); chest.quaternion.copy(rot(pose.rc)); chest.position.set(0, BEND, 0).sub(V(0, BEND, 0).applyQuaternion(chest.quaternion)); 
    // His neck takes part of every turn of his head. While he chops he keeps his eyes on the wood.
    const turned = rot(pose.rn), slump = 0.09 * (1 - 0.5 * wc); if (wc) { const up = base0(hips).multiply(new THREE.Matrix4().makeRotationFromQuaternion(torso.quaternion)).multiply(new THREE.Matrix4().makeRotationFromQuaternion(chest.quaternion)), from = V(0, 0.68, 0.08).applyMatrix4(up), look = V(0, 0.15, 0.9).sub(from), aim = turnOf(clamp(Math.atan2(-look.y, look.z) * 0.8, 0, 1.0), clamp(Math.atan2(look.x, look.z), -0.4, 0.4)); turned.slerp(new THREE.Quaternion().setFromRotationMatrix(way(up)).invert().multiply(aim), 0.75 * wc); }
    const half = new THREE.Quaternion().slerp(turned, 0.45); P.head.quaternion.copy(half.clone().invert().multiply(turned)); half.premultiply(rot([slump, 0, 0])); P.head.quaternion.premultiply(rot([-slump, 0, 0])); about(P.nape, half, [0, 0.445, -0.02]); torso.updateMatrix(); chest.updateMatrix();
    P.body.updateMatrix(); const base = hips.matrix.clone(), inv = base.clone().invert(), top = base.clone().multiply(torso.matrix).multiply(chest.matrix), into = top.clone().invert();
    feet.forEach((q, i) => {
      const [thigh, shin] = i ? P.legR : P.legL, h = thigh.position.clone().applyMatrix4(base), d = q.to.clone().sub(h), l = d.length(), to = l > 0.815 ? h.clone().addScaledVector(d, (0.815 + 0.024 * (1 - Math.exp((0.815 - l) / 0.024))) / l) : q.to, yaw = put[i].dir - this.dir;
      thigh.rotation.set(0, 0, 0); reach(thigh, shin, P.feet[i], to.clone().applyMatrix4(inv), V(Math.sin(yaw * 0.7) + (i ? -1 : 1) * (0.03 + 0.12 * wc), 0.1, 1).applyMatrix4(way(inv)), 1, 1); shin.rotation.y = shin.rotation.z = 0; face(base, thigh, shin, P.feet[i], q.turn, 1);
    });

    // Shoulders: they hang a little, come forward and go back with the arms, rise when he reaches up, and settle after each step.
    { const h = V(0, 0.3, 0).applyMatrix4(top).y, q = this.yoke ||= { y: h, v: 0 }; if (this.fresh) q.y = h, q.v = 0; q.v += (300 * (h - q.y) - 17 * q.v) * dt; q.y += q.v * dt; const sag = clamp(q.y - h, -0.02, 0.02) * 2.2;
      P.clavs.forEach((o, i) => { const side = i ? -1 : 1, u = V(...pose['u' + (i ? 'R' : 'L')]).normalize(), raised = smooth((u.y + 0.75) / 1.5), ahead = clamp(u.z, -0.6, 0.9), lift = -0.05 + sag + 0.42 * raised + 0.03 * load, fore = 0.05 + 0.24 * ahead; this.yokes ||= [[0, 0], [0, 0]]; const k = 1 - Math.exp(-dt * 16), was = this.yokes[i]; was[0] += (lift - was[0]) * k; was[1] += (fore - was[1]) * k; about(o, new THREE.Quaternion().setFromEuler(E.set(0, -side * was[1], side * was[0], 'YXZ')), [side * 0.03, 0.4, 0]); o.updateMatrix(); }); }

    // Arms: the way his upper arm and forearm point, on shoulders that move too.
    const grip = wc && this.axe(C, low, jolt), chestIn = top.clone().invert(), torsoIn = base.clone().multiply(torso.matrix).invert(), hipsIn = base0(hips).invert(), skull = top.clone().multiply(P.nape.matrix.compose(P.nape.position, P.nape.quaternion, P.nape.scale)).multiply(P.head.matrix.compose(P.head.position, P.head.quaternion, P.head.scale)), headAt = V(0, 0.16, 0.01).applyMatrix4(skull);
    // How deep a point of his arm, so thick, would sit in his body or his head.
    const inside = (p, thick) => { const n = p.clone().applyMatrix4(hipsIn), t = n.y > 0.02 ? p.clone().applyMatrix4(torsoIn) : n, c = t.y > 0.17 ? p.clone().applyMatrix4(chestIn) : t; return Math.max(0, trunk(c, thick), 0.105 + thick - p.distanceTo(headAt)); };
    const arms = [P.armL, P.armR].map(([upper], i) => {
      const hung = top.clone().multiply(P.clavs[i].matrix), s = i ? 'R' : 'L', side = i ? -1 : 1, home = (this.shoulders ||= [P.armL[0].position.clone(), P.armR[0].position.clone()])[i]; upper.position.copy(home);
      const calm = 1 - (0.36 + 0.12 * load) * ww, u = V(pose['u' + s][0], pose['u' + s][1], pose['u' + s][2] * calm).normalize(), w = V(pose['f' + s][0], pose['f' + s][1] - 0.12 * ww, pose['f' + s][2] * (1 - 0.3 * ww)).normalize(), elbow = home.clone().addScaledVector(u, UPPER), hand = elbow.clone().addScaledVector(w, FORE); hand.x += side * 0.03 * (1 - wc);
      const pole = elbow.sub(home.clone().lerp(hand, 0.53)).normalize().lerp(V(side * mix(0.14, 0.5, wc), mix(-0.05, -0.85, wc), mix(-1, -0.1, wc)), mix(0.8, 0.65, wc));
      return { hung, side, from: home.clone().applyMatrix4(hung), hand: hand.applyMatrix4(hung), pole: pole.applyMatrix4(way(hung)) };
    });
    // Where his elbow goes, turned about the line from shoulder to hand; and how much of the arm is then in his body.
    const elbowAt = (A, hand, turn) => { const d = hand.clone().sub(A.from), l = Math.min(d.length(), UPPER + FORE - 0.004); d.normalize(); const k = (UPPER * UPPER - FORE * FORE + l * l) / (2 * l), r = Math.sqrt(Math.max(0, UPPER * UPPER - k * k)), out = A.pole.clone().addScaledVector(d, -A.pole.dot(d)).normalize().applyAxisAngle(d, turn); return { out, elbow: A.from.clone().addScaledVector(d, k).addScaledVector(out, r) }; };
    const depth = (A, hand, turn) => { const { elbow } = elbowAt(A, hand, turn), on = hand.clone().sub(elbow).normalize(); let most = 0; for (const k of [0.5, 0.65, 0.82, 1]) most = Math.max(most, inside(A.from.clone().lerp(elbow, k), 0.056)); for (const k of [0.25, 0.5, 0.75, 1]) most = Math.max(most, inside(elbow.clone().lerp(hand, k), 0.052 - 0.014 * k)); return Math.max(most, inside(hand.clone().addScaledVector(on, 0.07), 0.03)); };
    const best = (A, hand) => { let win = [9, 0, 0]; for (let t = -1.8; t <= 1.81; t += 0.2) { const d = depth(A, hand, t), cost = d * 12 + Math.abs(t) * 0.09; if (cost < win[0]) win = [cost, t, d]; } return win; };
    // An arm that swings free passes beside him. With the axe, how far the hands keep from his chest and how the elbows turn is worked out once for the whole swing and kept with the recording.
    if (grip && this.probe) this.probe({ beat: this.beat, wc, arms, grip, depth });
    this.clear ||= { out: [0, 0], turn: [0, 0] }; const ease = 1 - Math.exp(-dt * 22), K = this.clear;
    [P.armL, P.armR].forEach(([upper, fore], i) => {
      const A = arms[i], hand = A.hand, round = way(A.hung.clone().invert());
      if (wc < 1) {
        let win = 9, wide = 0; for (let f = 0; f <= 0.13; f += 0.02) { const c = best(A, hand.clone().add(V(A.side * f, 0, 0)))[2] * 10 + f; if (c < win) win = c, wide = f; }
        K.out[i] += (wide - K.out[i]) * ease; hand.x += A.side * K.out[i]; K.turn[i] += (best(A, hand)[1] - K.turn[i]) * ease;
      }
      if (grip) hand.lerp(grip.at[i].clone().add(V(C.clear[0], 0, C.clear[1])), wc);
      const { out } = elbowAt(A, hand, mix(K.turn[i], C ? C.clear[2 + i] : 0, wc));
      upper.rotation.set(0, 0, 0); reach(upper, fore, P.hands[i], hand.clone().applyMatrix4(A.hung.clone().invert()), out.applyMatrix4(round), -1, 1); fore.rotation.y = fore.rotation.z = 0; P.hands[i].rotation.set(0.24 * (1 - wc), 0, A.side * -0.05); if (grip) face(A.hung, upper, fore, P.hands[i], grip.turn, wc);
    });
    if (grip) P.axe.matrix.setPosition(0, -0.075, -grip.slide);

    // The pack is heavy and hangs from straps: it comes along a moment late.
    if (P.pack && dt > 0) { const h = V(0, 0.3, 0).applyMatrix4(top).y, q = this.pack; if (this.fresh) q.y = h; q.v += (520 * (h - q.y) - 14 * q.v) * dt; q.y += q.v * dt; const m = clamp(q.y - h, -0.014, 0.014); P.pack.parent.position.copy(this.hung ||= P.pack.parent.position.clone()).y += m; P.pack.parent.rotation.x = m * 1.6; }
    this.fresh = false;
  }

  /** Both hands on the axe, which swings down past his right side, up behind him and over. */
  axe(C, low, jolt) {
    const a = C.theta - 0.22 * low, back = Math.max(0, Math.sin(a) + 0.1), M = V(...C.wL).add(V(...C.wR)).multiplyScalar(0.5), D = V(-0.22 * back, Math.sin(a), Math.cos(a)).normalize(), B = V(0, -Math.cos(a), Math.sin(a)); B.addScaledVector(D, -B.dot(D)).normalize().negate();
    M.z += 0.02 * low - 0.02; M.y += -0.27 * low + jolt * 0.008; const slide = C.slide, z = D.clone(), up = B, turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(up, z), up, z)), palm = up.clone().multiplyScalar(0.075), G = M.addScaledVector(D, -(slide + 0.045) / 2);
    return { slide, turn, at: [G.clone().addScaledVector(D, 0.045).add(palm), G.clone().addScaledVector(D, slide).add(palm)] };
  }
}

// His coat as a stack of ovals from the hem to the collar: height above the torso joint, half as wide, half as deep, how far forward its middle is.
const COAT = [[-0.27, 0.197, 0.145, -0.004], [-0.145, 0.193, 0.143, -0.004], [-0.005, 0.178, 0.135, 0.008], [0.115, 0.18, 0.136, 0.01], [0.255, 0.19, 0.142, 0.006], [0.355, 0.165, 0.13, -0.008], [0.425, 0.115, 0.1, -0.018], [0.48, 0.08, 0.08, -0.012]];
/** How deep a point with some thickness sits in the coat. */
function trunk(p, thick) {
  if (p.y < COAT[0][0] - thick || p.y > 0.48 + thick) return 0; let i = 0; while (i < COAT.length - 2 && p.y > COAT[i + 1][0]) i++; const A = COAT[i], B = COAT[i + 1], k = clamp((p.y - A[0]) / (B[0] - A[0])), a = mix(A[1], B[1], k) + thick, b = mix(A[2], B[2], k) + thick;
  const s = ((Math.abs(p.x) / a) ** 2.3 + (Math.abs(p.z - mix(A[3], B[3], k)) / b) ** 2.3) ** (1 / 2.3); return s < 1 ? (1 - s) * Math.min(a, b) : 0;
}
const base0 = hips => hips.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.095, 0));
/** Turns a joint about a point that is not its own origin. */
function about(o, q, at) { const c = V(...at); o.quaternion.copy(q); o.position.copy(c).sub(c.clone().applyQuaternion(q)); }

/** Shares the skin of his back out over the joints it was missing: the upper back, a shoulder on each side, and the neck. y0: how high the torso joint is. */
export function bendBack(geo, torso, extra, y0) {
  if (geo.userData.bends) return; geo.userData.bends = true; const I = geo.attributes.skinIndex, W = geo.attributes.skinWeight, P = geo.attributes.position; if (!(W.array instanceof Float32Array)) return;
  const [chest, left, right, nape] = [0, 1, 2, 3].map(i => extra + i);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i) - y0, k = smooth((y - 0.085) / 0.24); if (!k) continue; const has = new Map(), add = (j, w) => w > 0 && has.set(j, (has.get(j) || 0) + w); let share = 0; for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j), n = I.getComponent(i, j); if (n === torso) share += w; else add(n, w); } if (!share) continue;
    const neck = k * smooth((y - 0.41) / 0.1) * (1 - smooth((Math.abs(x) - 0.075) / 0.06)), yoke = (k - neck) * smooth((Math.abs(x) - 0.03) / 0.12) * smooth((y - 0.2) / 0.18); add(torso, share * (1 - k)); add(nape, share * neck); add(x > 0 ? left : right, share * yoke); add(chest, share * (k - neck - yoke));
    const best = [...has].sort((a, b) => b[1] - a[1]).slice(0, 4), all = best.reduce((s, b) => s + b[1], 0); for (let j = 0; j < 4; j++) { I.setComponent(i, j, best[j] ? best[j][0] : 0); W.setComponent(i, j, best[j] ? best[j][1] / all : 0); }
  }
}
