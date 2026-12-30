// How he walks, hikes, runs and stands, from recordings of real people (recorded.js). His back bends in three places,
// no two strides are the same, his feet stay where he puts them, and his weight carries on for a moment when he starts, stops or turns.
import * as THREE from 'three';
import { WALKS, RUNS } from './recorded.js';
import { V, clamp, smooth, part, mix, way, reach, face } from './limbs.js';

const TAU = Math.PI * 2, N = 48, SOLE = 0.095, TOE = 0.125, HEEL = -0.06, LEG = 0.832, UPPER = 0.318, FORE = 0.278, BEND = 0.205;
const E = new THREE.Euler(), Q = new THREE.Quaternion(), turnOf = (pitch, yaw) => new THREE.Quaternion().setFromEuler(E.set(pitch, yaw, 0, 'YXZ'));
const near = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Strides a second at a speed. */
export const pace = (v, run = 0) => mix(0.92 + 0.245 * v, 1.36 + 0.03 * v, run);
/** Slow, never quite repeating. */
const drift = (t, at = 0) => (Math.sin(t * 0.61 + at) + Math.sin(t * 0.97 + at * 2.3 + 1) * 0.7 + Math.sin(t * 1.73 + at * 1.7 + 2) * 0.35) / 2.05;

// One row of a recording between two of its frames.
const row = (list, x, n, size = 3) => { x = clamp(x, 0, n); const i = Math.min(n - 1, Math.floor(x)), k = x - i, out = []; for (let j = 0; j < size; j++) out.push(((list[i * size + j] || 0) * (1 - k) + (list[(i + 1) * size + j] || 0) * k) / 1000); return out; };
const PARTS = ['hip', 'rh', 'rt', 'rc', 'rn', 'uL', 'uR', 'fL', 'fR', 'sL', 'sR'], FEET = ['footL', 'footR'], ONE = ['pitL', 'pitR', 'yawL', 'yawR'];

export class Real {
  constructor(who) {
    this.who = who; this.t = 0; this.at = 0.55; this.k = 0; this.seen = [0, 0, 0]; this.stride = WALKS[0]; this.last = null; this.gap = null; this.w = { walk: 0, run: 0, hug: 0 }; this.gapAt = 0; this.runs = false;
    this.feet = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, off: V(), left: V(), turn: 0, leftTurn: 0, down: true, was: null, step: null })); this.drop = 0; this.pack = { y: 0, v: 0 }; this.fresh = true;
    let s = 5; this.chance = () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  // The next stride is another one, and it starts from where the last one ended. From a walk into a run he changes in the middle of a step.
  next(run, at = 0) {
    const from = this.walking(at || 1), was = this.stride, set = run ? RUNS : WALKS; let to; do to = set[Math.floor(this.chance() * set.length)]; while (to === was); this.stride = to; const a = this.sample(to, at); this.gap = {}; this.gapAt = at;
    for (const n in from) this.gap[n] = from[n].map((v, i) => v - a[n][i]); this.runs = run;
  }
  sample(s, u) { const o = {}; for (const n of [...PARTS, ...FEET]) o[n] = row(s[n], u * N, N); for (const n of ONE) o[n] = row(s[n], u * N, N, 1); return o; }
  walking(u) { const o = this.sample(this.stride, u); if (this.gap) { const k = 1 - smooth((u - this.gapAt) / 0.58); for (const n in o) o[n] = o[n].map((v, i) => v + this.gap[n][i] * k); } return o; }

  standing() {
    const t = this.t, b = Math.sin(t * 1.5) * 0.012, s = drift(t * 0.55), r = [0.05, 0, 0];
    return { hip: [s * 0.022, -0.008 * Math.abs(s), 0], rh: [r[0], drift(t * 0.4, 3) * 0.03, s * 0.022], rt: [-0.02 + b, 0, -s * 0.02], rc: [-0.02 + b, drift(t * 0.45, 1) * 0.03, -s * 0.012], rn: [-0.04, drift(t * 0.5, 5) * 0.22, 0], uL: [0.13, -0.985, -0.06], uR: [-0.13, -0.985, -0.06], fL: [0.04, -0.95, 0.27], fR: [-0.04, -0.95, 0.27], sL: [0, b * 0.4, 0], sR: [0, b * 0.4, 0] };
  }

  update(g, y, dt, what, load, crush) {
    // All in his own metres: a shorter person takes shorter, quicker steps over the same ground.
    const P = this.who, big = P.size, p = { x: g.p.x / big, z: g.p.z / big, dir: g.p.dir }, W = big === 1 ? g.world : { height: (x, z) => g.world.height(x * big, z * big) / big }; y /= big; dt = Math.min(dt, 0.05); this.t += dt;
    // His body follows where the game puts him with a weight of its own.
    if (this.fresh || Math.hypot(p.x - this.x, p.z - this.z) > 1.5) { this.x = p.x; this.z = p.z; this.vx = this.vz = this.px = this.pz = 0; this.ox = p.x; this.oz = p.z; this.dir = p.dir; this.spin = 0; this.ax = this.az = 0; this.legs = 0; this.mid = [0, 0]; for (const q of this.feet) { q.was = null; q.off.set(0, 0, 0); q.left.set(0, 0, 0); q.turn = q.leftTurn = q.tip = 0; q.down = true; } this.w.walk = this.w.run = 0; }
    if (dt > 0) {
      const w = 11, soon = 1 - Math.exp(-dt * 12); this.px += ((p.x - this.ox) / dt - this.px) * soon; this.pz += ((p.z - this.oz) / dt - this.pz) * soon; this.ox = p.x; this.oz = p.z;
      const ax = w * w * (p.x - this.x) - 2 * w * (this.vx - this.px * 0.58), az = w * w * (p.z - this.z) - 2 * w * (this.vz - this.pz * 0.58); this.vx += ax * dt; this.vz += az * dt; this.x += this.vx * dt; this.z += this.vz * dt;
      this.ax += (ax - this.ax) * (1 - Math.exp(-dt * 9)); this.az += (az - this.az) * (1 - Math.exp(-dt * 9));
      const r = 7, turn = near(p.dir - this.dir); this.spin += (r * r * turn - 2 * r * this.spin) * dt; this.dir += this.spin * dt; this.ahead = turn;
    }
    const sin = Math.sin(this.dir), cos = Math.cos(this.dir), v = Math.hypot(this.vx, this.vz), go = this.ax * sin + this.az * cos, G = P.group; G.position.set(this.x * big, y * big - (g._cover && g._cover.bank < -0.2 && !g.onLog ? 0.12 : 0), this.z * big); G.rotation.y = this.dir; P.body.position.set(0, 0, 0); P.body.rotation.set(0, 0, 0);
    const world = (x, z) => [this.x + x * cos + z * sin, this.z - x * sin + z * cos], own = (X, Z) => [(X - this.x) * cos - (Z - this.z) * sin, (X - this.x) * sin + (Z - this.z) * cos];

    // Where he is in his stride. When he stops he finishes the step he is in.
    const moving = what === 'walk' || (v > 0.25 && !!this.legs); let strode = false; this.step = false;
    if (moving && !this.legs) { this.legs = 1; this.at = this.feet[0].off.dot(V(sin, 0, cos)) > this.feet[1].off.dot(V(sin, 0, cos)) ? 0.1 : 0.6; this.gap = null; }
    const run = this.runs ? v > 3.4 : v > 3.65; this.w.run += ((this.runs ? 1 : 0) - this.w.run) * (1 - Math.exp(-dt * 9)); const rr = this.w.run, f = pace(v, rr) * (1 + 0.035 * drift(this.t * 1.3, 9));
    if (this.legs) { const was = this.at; this.at += dt * f; if (this.at >= 1) { this.at -= 1; this.next(this.runs); strode = true; } else if (run !== this.runs && this.at % 0.5 > 0.2 && this.at % 0.5 < 0.29) this.next(run, this.at); /* only while the same foot is down in both */ this.step = strode || (was < 0.5 && this.at >= 0.5); if (!moving && this.feet.every(q => q.down) && v < 0.12) this.legs = 0; }
    const near1 = 1 - Math.exp(-dt * 7); this.w.walk += ((this.legs ? clamp(v / 1.3, 0, 1) : 0) - this.w.walk) * near1;
    const ww = this.w.walk;

    // One pose out of the two.
    const A = this.walking(this.at), S = this.standing(), pose = {}, amp = mix(clamp(v / 1.7, 0.3, 1.12), 1, rr);
    for (const n of PARTS) pose[n] = [0, 1, 2].map(i => { const a = /^r[htc]|hip/.test(n) ? A[n][i] * mix(1, amp, 0.6) * (n !== 'hip' && i ? 0.8 : 1) : A[n][i], s = S[n][i]; return mix(s, a, ww); });
    // What the pack does to him, how he leans into a start and back into a stop, and into a turn.
    const lean = clamp(go * 0.014, -0.13, 0.13), bank = clamp(-this.spin * v * 0.009, -0.08, 0.08), easy = 1 - 0.3 * load; pose.rh[0] += lean + (0.03 + 0.06 * load) * ww + crush * 0.12; pose.rt[0] += lean * 0.6 + load * load * 0.12 + crush * 0.1; pose.rc[0] += load * 0.03; pose.rn[0] -= lean * 1.2 + load * 0.1 + crush * 0.12;
    pose.rh[2] += bank; pose.rt[2] += bank * 0.5; pose.rn[2] -= bank; pose.rt[1] = pose.rt[1] * mix(1, easy, ww) + clamp(this.ahead, -0.6, 0.6) * 0.22; pose.rn[1] += clamp(this.ahead, -0.9, 0.9) * 0.55 + ww * drift(this.t * 0.5, 7) * 0.16 + (P.neck || 0) * (1 - ww) * 0.8; pose.rn[0] += ww * 0.05 * drift(this.t * 0.6, 2);

    // The cold shows: head down, back bent, shaking when it is bad.
    const cold = P.cold || 0, shake = Math.sin(this.t * 34) * 0.022 * smooth((cold - 0.45) / 0.4); pose.rt[0] += 0.12 * cold; pose.rc[0] += 0.1 * cold; pose.rn[0] += 0.22 * cold; pose.rt[1] += shake + (g.body.shiver > 40 && !this.legs ? Math.sin(this.t * 38) * 0.025 : 0);
    const full = g.pack.some(s => s.in === 'arms') || (g.body.shiver > 40 && !this.legs); this.w.hug += (Math.max(full ? 1 : 0, cold * mix(1, 0.7, ww)) - this.w.hug) * (1 - Math.exp(-dt * 6));

    // Feet.
    const tilt = Math.abs(W.height(this.x + sin * 0.4, this.z + cos * 0.4) - W.height(this.x - sin * 0.4, this.z - cos * 0.4)) / 0.8, most = this.most = mix(1.04, 0.8, rr) * (1 - 0.5 * Math.min(0.6, tilt)) * f / Math.max(0.1, v); // a leg is only so long: past this he lifts his foot
    const long = v / f, paceLen = this.len = mix(this.len ?? this.stride.len, this.stride.len, 1 - Math.exp(-dt * 12)), scale = Math.max(0.05, long / paceLen), put = this.feet.map((q, i) => {
      const s = i ? 'R' : 'L', c = (this.at + i * 0.5) % 1, off = Math.min(this.stride.off[i], most), side = i ? -1 : 1; let [fx, clear, fz] = A['foot' + s], pit = A['pit' + s][0], yaw = side * 0.09 + (A['yaw' + s][0]) * 0.3; const calm = clamp(scale * 1.15); pit *= calm; clear *= clamp(scale * 1.3, 0, 1.1); fx = side * mix(0.115, Math.max(0.075, Math.abs(fx)), calm); fz *= scale;
      if (!this.legs) { pit = 0; clear = 0; fz = 0; }
      let [X, Z] = world(fx, fz), dir = this.dir + yaw; const hold = !this.legs || c < off; clear *= hold ? 0 : smooth((c - off) / 0.09);
      if (this.fresh) q.off.set(0, 0, 0);
      if (hold) {          // the part of the sole he stands on does not move
        const spot = pit > 0 ? TOE : HEEL, touch = (X, Z, d, a) => { const z = -SOLE * Math.sin(a) + spot * Math.cos(a); return [X + Math.sin(d) * z, Z + Math.cos(d) * z]; };
        if (q.down && q.was) { const d = q.was.dir, [ax, az] = touch(q.was.X, q.was.Z, d, q.was.pit), [bx, bz] = touch(X, Z, d, pit); q.off.set(ax - bx, 0, az - bz); q.turn = near(d - dir); } const far = q.off.length(); if (far > 0.24) q.off.multiplyScalar(1 - Math.min(1, dt * 14) * (far - 0.24) / far); q.left.copy(q.off); q.leftTurn = q.turn; q.from = c;
      } else { if (this.gapAt && this.at - this.gapAt < 1e-6) { q.left.copy(q.off); q.leftTurn = q.turn; q.from = c; } const from = q.from ?? off, k = 1 - smooth((c - from) / (0.97 - from)); q.off.copy(q.left).multiplyScalar(k); q.turn = q.leftTurn * k; }
      q.down = hold; X += q.off.x; Z += q.off.z; dir += q.turn; q.was = { X, Z, dir, pit }; return { X, Z, dir, pit, up: clear, hold };
    });

    // Hips, back and head.
    const hips = P.legL[0].parent, torso = P.torso, chest = P.chest, R = v => new THREE.Quaternion().setFromAxisAngle(AX.set(...v).normalize(), Math.hypot(...v)), AX = V(0, 1, 0), rot = v => (Math.hypot(...v) < 1e-6 ? new THREE.Quaternion() : R(v));
    const mid = this.legs ? [0, 0] : own((put[0].X + put[1].X) / 2, (put[0].Z + put[1].Z) / 2); this.mid = (this.mid || [0, 0]).map((m, i) => m + (clamp(mid[i], -0.2, 0.2) - m) * (1 - Math.exp(-dt * 4)));
    const feet = put.map(q => { const [lx, lz] = own(q.X, q.Z), gy = W.height(q.X, q.Z) - y, fx = Math.sin(q.dir), fz = Math.cos(q.dir), rise = Math.atan2(W.height(q.X + fx * 0.12, q.Z + fz * 0.12) - W.height(q.X - fx * 0.06, q.Z - fz * 0.06), 0.18), a = q.pit, high = a > 0 ? SOLE * Math.cos(a) + TOE * Math.sin(a) : SOLE * Math.cos(a) + HEEL * Math.sin(a); return { to: V(lx, gy + high + q.up, lz), turn: turnOf(a - rise, q.dir - this.dir), rise, hold: q.hold }; });
    hips.position.set(pose.hip[0] * mix(1, 1.1, ww) + this.mid[0] * 0.8, 0.97 + pose.hip[1] - 0.022 - 0.002 * ww - 0.03 * crush, pose.hip[2] + this.mid[1] * 0.8); hips.quaternion.copy(rot(pose.rh)); hips.updateMatrix();
    let need = 0; feet.forEach((q, i) => { const h = (i ? P.legR : P.legL)[0].position.clone().applyMatrix4(hips.matrix), flat = Math.hypot(q.to.x - h.x, q.to.z - h.z); const c = (this.at + i * 0.5) % 1, off = Math.min(this.stride.off[i], most), bears = !this.legs ? 1 : c < off ? 1 - 0.8 * part(c, off * 0.72, off) : part(c, mix(off, 1, 0.55), 1); need = Math.max(need, (h.y - q.to.y - Math.sqrt(Math.max(0.04, LEG * LEG - flat * flat))) * bears); });
    this.drop += (clamp(need, 0, 0.16) - this.drop) * (1 - Math.exp(-dt * 20)); hips.position.y -= this.drop; hips.updateMatrix();
    // A leg behind him that is too short for the step comes up on its toes, and the toes stay where they are.
    feet.forEach((q, i) => {
      const f = this.feet[i], h = (i ? P.legR : P.legL)[0].position.clone().applyMatrix4(hips.matrix), a0 = Math.max(0, put[i].pit), yaw = put[i].dir - this.dir, spot = a => [SOLE * Math.sin(a) - TOE * Math.cos(a), SOLE * Math.cos(a) + TOE * Math.sin(a)], [z0, y0] = spot(a0);
      const up = more => { const [z, y1] = spot(a0 + more); return q.to.clone().add(V(Math.sin(yaw) * (z - z0), y1 - y0 + Math.tan(q.rise) * (z - z0), Math.cos(yaw) * (z - z0))); };
      let want = 0; if (q.hold && this.legs && q.to.z < h.z) while (want < 1.2 - a0 && up(want).distanceTo(h) > 0.824) want += 0.02;
      f.tip = (f.tip || 0) + (want - (f.tip || 0)) * (1 - Math.exp(-dt * (want > (f.tip || 0) ? 40 : 13))); if (f.tip > 0.004) { q.to = up(f.tip); q.turn = turnOf(put[i].pit + f.tip - q.rise, yaw); }
    });
    torso.quaternion.copy(rot(pose.rt)); chest.quaternion.copy(rot(pose.rc)); chest.position.set(0, BEND, 0).sub(V(0, BEND, 0).applyQuaternion(chest.quaternion)); 
    // His neck takes part of every turn of his head.
    const turned = rot(pose.rn), slump = 0.09;
    const half = new THREE.Quaternion().slerp(turned, 0.45); P.head.quaternion.copy(half.clone().invert().multiply(turned)); half.premultiply(rot([slump, 0, 0])); P.head.quaternion.premultiply(rot([-slump, 0, 0])); about(P.nape, half, [0, 0.445, -0.02]); torso.updateMatrix(); chest.updateMatrix();
    P.body.updateMatrix(); const base = hips.matrix.clone(), inv = base.clone().invert(), top = base.clone().multiply(torso.matrix).multiply(chest.matrix), into = top.clone().invert();
    feet.forEach((q, i) => {
      const [thigh, shin] = i ? P.legR : P.legL, h = thigh.position.clone().applyMatrix4(base), d = q.to.clone().sub(h), l = d.length(), to = l > 0.815 ? h.clone().addScaledVector(d, (0.815 + 0.024 * (1 - Math.exp((0.815 - l) / 0.024))) / l) : q.to, yaw = put[i].dir - this.dir;
      thigh.rotation.set(0, 0, 0); reach(thigh, shin, P.feet[i], to.clone().applyMatrix4(inv), V(Math.sin(yaw * 0.7) + (i ? -1 : 1) * 0.03, 0.1, 1).applyMatrix4(way(inv)), 1, 1); shin.rotation.y = shin.rotation.z = 0; face(base, thigh, shin, P.feet[i], q.turn, 1);
    });

    // Shoulders: they hang a little, come forward and go back with the arms, rise when he reaches up, and settle after each step.
    { const h = V(0, 0.3, 0).applyMatrix4(top).y, q = this.yoke ||= { y: h, v: 0 }; if (this.fresh) q.y = h, q.v = 0; q.v += (300 * (h - q.y) - 17 * q.v) * dt; q.y += q.v * dt; const sag = clamp(q.y - h, -0.02, 0.02) * 2.2;
      P.clavs.forEach((o, i) => { const side = i ? -1 : 1, u = V(...pose['u' + (i ? 'R' : 'L')]).normalize(), raised = smooth((u.y + 0.75) / 1.5), ahead = clamp(u.z, -0.6, 0.9), lift = -0.05 + sag + 0.42 * raised + 0.03 * load, fore = 0.05 + 0.24 * ahead; this.yokes ||= [[0, 0], [0, 0]]; const k = 1 - Math.exp(-dt * 16), was = this.yokes[i]; was[0] += (lift - was[0]) * k; was[1] += (fore - was[1]) * k; about(o, new THREE.Quaternion().setFromEuler(E.set(0, -side * was[1], side * was[0], 'YXZ')), [side * 0.03, 0.4, 0]); o.updateMatrix(); }); }

    // Arms: the way his upper arm and forearm point, on shoulders that move too.
    [P.armL, P.armR].forEach(([upper, fore], i) => {
      const s = i ? 'R' : 'L', side = i ? -1 : 1, home = (this.shoulders ||= [P.armL[0].position.clone(), P.armR[0].position.clone()])[i]; upper.position.copy(home);
      // His hands pass a little wide of the coat, and his elbows point back and a little out.
      const calm = 1 - (0.36 + 0.12 * load) * ww * (1 - rr * 0.6), u = V(pose['u' + s][0], pose['u' + s][1], pose['u' + s][2] * calm).normalize(), w = V(pose['f' + s][0], pose['f' + s][1] - 0.12 * ww, pose['f' + s][2] * (1 - 0.3 * ww * (1 - rr))).normalize(), elbow = home.clone().addScaledVector(u, UPPER), hand = elbow.clone().addScaledVector(w, FORE); hand.x += side * mix(0.07, 0.1, ww);
      const pole = elbow.sub(home.clone().lerp(hand, 0.53)).normalize().lerp(V(side * 0.8, -0.05, -1), 0.9);
      upper.rotation.set(0, 0, 0); reach(upper, fore, P.hands[i], hand, pole, -1, 1); fore.rotation.y = fore.rotation.z = 0; P.hands[i].rotation.set(0.24, 0, side * -0.05);
      // With his arms full, or drawn in against the cold.
      const hug = this.w.hug; if (hug > 0.001) { upper.quaternion.slerp(Q.setFromEuler(E.set(-P.pose['a' + s], 0, P.pose['s' + s], 'XYZ')), hug); fore.rotation.x = mix(fore.rotation.x, -P.pose['e' + s], hug); }
    });

    // The pack is heavy and hangs from straps: it comes along a moment late.
    if (P.pack && dt > 0) { const h = V(0, 0.3, 0).applyMatrix4(top).y, q = this.pack; if (this.fresh) q.y = h; q.v += (520 * (h - q.y) - 14 * q.v) * dt; q.y += q.v * dt; const m = clamp(q.y - h, -0.014, 0.014); P.pack.parent.position.copy(this.hung ||= P.pack.parent.position.clone()).y += m; P.pack.parent.rotation.x = m * 1.6; }
    this.fresh = false;
  }
}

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
