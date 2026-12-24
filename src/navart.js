// How his marks look on the land.
import * as THREE from 'three';

// A patch shaped like a leaf, pointed at both ends, bent round a trunk. R: radius of the trunk, wide: half its width as an angle, tall: half its height.
function patch(R, wide, tall, y, bulge) {
  const P = [], N = [], U = [], C = [], I = [], rows = 10, cols = 6;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const v = j / rows * 2 - 1, u = i / cols * 2 - 1, half = wide * Math.pow(1 - Math.pow(Math.abs(v), 2.6), 0.62) + 0.01, a = u * half + 0.05 * Math.sin(v * 7), r = R + bulge;
    P.push(Math.sin(a) * r, y + v * tall, Math.cos(a) * r); N.push(Math.sin(a), 0, Math.cos(a)); U.push(i / cols * 0.3, j / rows * 0.8); C.push(1, 1, 1);
    if (i < cols && j < rows) { const k = j * (cols + 1) + i; I.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1); }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  g.setIndex(I); return g;
}
/** kit: mesh(geometry, material, shadow), the view with its tree models, and the paints of props.js. */
export const navShapes = ({ mesh, view, bark, inner, cut }) => {
  // Where a trunk is at some height, and how thick: trunks lean and taper. Found once for each model by feeling for it from four sides.
  const felt = new Map(), ray = new THREE.Raycaster();
  const trunk = (name, y) => {
    const key = name + y.toFixed(1); if (felt.has(key)) return felt.get(key);
    const parts = ((view.M && view.M[name]) || []).filter(p => p.trunk).map(p => new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))), at = new THREE.Vector3(0, y, 0); let R = 0;
    for (let pass = 0; pass < 3; pass++) {
      const hit = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => { ray.set(new THREE.Vector3(at.x + x * 0.6, y, at.z + z * 0.6), new THREE.Vector3(-x, 0, -z)); const near = ray.intersectObjects(parts).filter(h => h.distance < 1.1).sort((a, b) => Math.abs(a.distance - 0.5) - Math.abs(b.distance - 0.5))[0]; return near && near.point; });
      if (hit[0] && hit[1]) at.x = (hit[0].x + hit[1].x) / 2; if (hit[2] && hit[3]) at.z = (hit[2].z + hit[3].z) / 2;
      if (hit.every(Boolean)) R = Math.max(hit[0].x - hit[1].x, hit[2].z - hit[3].z) / 2;
    }
    const q = { x: at.x, z: at.z, R: R > 0.03 && R < 0.35 ? R : 0.11 }; felt.set(key, q); return q;
  };
  return {
    // Bark sliced away on both sides of a trunk, so it shows coming and going, with the chips below.
    blaze(t, g, r) {
      const s = t.scale || 1, y = t.kind === 'spruce' ? 0.95 : 1.3, k = t.turn || 0, q = trunk(t.kind + (t.variant || 0), y / s), top = trunk(t.kind + (t.variant || 0), (y + 0.4) / s), R = q.R * s, turned = p => new THREE.Vector3(p.x * Math.cos(k) + p.z * Math.sin(k), 0, p.z * Math.cos(k) - p.x * Math.sin(k)).multiplyScalar(s);
      const both = new THREE.Group(), at = turned(q), lean = turned(top).sub(at); both.position.copy(at); both.position.y = y; both.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lean.setY(0.4).normalize()); g.add(both);
      for (const [turn, up, z] of [[0, 0, 1], [Math.PI, 0.05, 0.9]]) {
        const one = new THREE.Group(); one.rotation.y = (t.rot || 0) + turn; both.add(one);
        one.add(mesh(patch(R, t.kind === 'birch' ? 1.62 : 1.45, (t.kind === 'birch' ? 0.49 : 0.44) * z, up, 0.010), t.kind === 'birch' ? inner : bark, false), mesh(patch(R, 1.25, 0.37 * z, up, 0.020), cut, false));
      }
      for (let i = 0; i < 9; i++) { const c = mesh(new THREE.BoxGeometry(0.07 + r() * 0.09, 0.012, 0.03 + r() * 0.04), r() < 0.7 ? cut : bark, false), a = (t.rot || 0) + r() * 2.4 - 1.2, d = 0.25 + r() * 0.4; c.position.set(Math.sin(a) * d, 0.025, Math.cos(a) * d); c.rotation.set(r() * 0.3, r() * 6, r() * 0.3); g.add(c); }
    },
  };
};
