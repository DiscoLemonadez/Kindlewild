// Bending an arm or a leg so that its end gets where it should be. Shared by moves.js and kneel.js.
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, part = (u, a, b) => smooth((u - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
/** Only the turning of a matrix. */
export const way = m => new THREE.Matrix4().extractRotation(m);

const X = V(1), M = new THREE.Matrix4(), M2 = new THREE.Matrix4();
/** Bend one limb so that its end is at `to`, with the middle joint toward `pole`. All in the space the limb hangs in. */
export function reach(upper, lower, end, to, pole, bend, how) {
  const a = lower.position, b = end.position, off = to.clone().sub(upper.position), least = Math.abs(a.length() - b.length()) + 0.04, D = clamp(off.length(), least, a.length() + b.length() - 0.004);
  // |a + turned b| = D, for a hinge that turns about x.
  const c = a.y * b.y + a.z * b.z, s = a.z * b.y - a.y * b.z, R = Math.hypot(c, s), want = clamp((D * D - a.lengthSq() - b.lengthSq()) / 2 - a.x * b.x, -R, R), mid = Math.atan2(s, c), k = mid + bend * Math.acos(want / R);
  const e = b.clone().applyAxisAngle(X, k).add(a), e1 = e.normalize(), e2 = a.clone().addScaledVector(e1, -a.dot(e1)).normalize(), w1 = off.normalize(), w2 = pole.clone().addScaledVector(w1, -pole.dot(w1)).normalize();
  M.makeBasis(e1, e2, V().crossVectors(e1, e2)); M2.makeBasis(w1, w2, V().crossVectors(w1, w2)).multiply(M.transpose());
  const q = new THREE.Quaternion().setFromRotationMatrix(M2), angle = Math.atan2(Math.sin(k), Math.cos(k));
  upper.quaternion.slerp(q, how); lower.rotation.x = mix(lower.rotation.x, angle, how);
}
/** Turn what hangs at the end of a limb to face as `turn` says, in the space of the whole man. base is what the limb hangs from. */
export function face(base, upper, lower, end, turn, how = 1) {
  upper.updateMatrix(); lower.updateMatrix(); const hung = new THREE.Quaternion().setFromRotationMatrix(way(base.clone().multiply(upper.matrix).multiply(lower.matrix)));
  end.quaternion.slerp(hung.invert().multiply(turn), how);
}
/** Where a limb's end is now, in the space of the whole man. */
export function endOf(base, upper, lower, end) { upper.updateMatrix(); lower.updateMatrix(); return end.position.clone().applyMatrix4(base.clone().multiply(upper.matrix).multiply(lower.matrix)); }
