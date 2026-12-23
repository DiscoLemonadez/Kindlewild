// Models for what the player makes or moves: fires, huts, beds, wood and piles.
import * as THREE from 'three';
import { logGeo, endGeo, rockGeo, shared } from './models.js';
import { rng, clamp } from './rng.js';

const FLAME = {
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uT, uH; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec2 p = vUv; float y = p.y, x = (p.x - 0.5) * 2.0;
      x += (n(vec2(p.x * 2.5 + 7.0, y * 2.2 - uT * 2.2)) - 0.5) * 1.5 * y + (n(vec2(p.x * 8.0, y * 6.0 - uT * 5.0)) - 0.5) * 0.5 * y;
      // Three tongues of different heights, joined at the base.
      float a = 0.0;
      for (int i = 0; i < 3; i++) { float k = float(i), c = (k - 1.0) * 0.34, top = (i == 1 ? 0.95 : i == 0 ? 0.52 : 0.66) * (0.70 + 0.42 * n(vec2(k * 9.0, uT * (1.7 + k * 0.5))));
        float w = 0.46 * pow(max(0.0, 1.0 - y / top), 0.62) * (0.72 + 0.5 * y); a = max(a, (1.0 - smoothstep(0.25, 1.0, abs(x - c * (1.0 - y * 0.6)) / max(0.02, w))) * step(y, top)); }
      float w = n(vec2(p.x * 7.0, y * 5.0 - uT * 4.2));
      a *= smoothstep(0.0, 0.10, y) * (0.60 + 0.55 * w);
      float hot = a * (1.15 - y * 0.95);
      vec3 c = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.52, 0.10), smoothstep(0.15, 0.55, hot));
      c = mix(c, vec3(1.0, 0.88, 0.50), smoothstep(0.55, 0.95, hot));
      a = smoothstep(0.05, 0.7, a);
      gl_FragColor = vec4(c * 1.35 * a, a * 0.5); }`,
};

export function makeProps(view) {
  const map = view.art.tex, mat = o => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  const bark = mat({ map: map.wood_dead }), green = mat({ map: map.bark_spruce }), birch = mat({ map: map.bark_birch }), end = mat({ map: map.wood_cut });
  const wood = new THREE.MeshLambertMaterial({ map: map.wood_cut }), char = new THREE.MeshLambertMaterial({ color: 0x1d1917 }), stone = mat({ map: map.rock });
  const cloth = new THREE.MeshLambertMaterial({ color: 0x59664a, side: THREE.DoubleSide });
  const bough = new THREE.MeshLambertMaterial({ map: map.foliage, alphaTest: 0.4, side: THREE.DoubleSide }), leafy = bough.clone();
  leafy.color.setRGB(1.5, 1.0, 0.75);                      // moss and old leaves, browner than what still grows
  const thatch = mat({ map: map.foliage, alphaTest: 0.4 });
  const mound = new THREE.MeshLambertMaterial({ map: map.duff, vertexColors: true });
  const birchFlat = new THREE.MeshLambertMaterial({ map: map.bark_birch, side: THREE.DoubleSide });
  const soil = new THREE.MeshLambertMaterial({ map: view.puff, color: 0x2b1e14, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const stick = new THREE.CylinderGeometry(0.018, 0.026, 1, 5), thin = new THREE.CylinderGeometry(0.006, 0.01, 1, 3), wedge = new THREE.CylinderGeometry(0.075, 0.075, 0.42, 3);
  const card = new THREE.PlaneGeometry(1, 1), pebble = [1, 2, 3].map(i => rockGeo(i, 0.7));
  for (const g of pebble) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 1.5); }
  // Cards cut from the shared leaf picture, which holds four rows of four plants.
  const cut = (col, row) => { const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / 4, (row + 1 - uv.getY(i)) / 4); return g; };
  const boughs = [cut(0, 0), cut(1, 0), cut(3, 0)], greenLeaf = cut(1, 1), litter = [cut(1, 3), cut(1, 3), cut(2, 3)];
  const sprig = i => mesh(boughs[i % 3], bough, i % 3 === 0), clump = i => mesh(litter[i % 3], leafy, false);
  // A finished model dropped in whole.
  const model = (name, size = 1) => { const g = new THREE.Group(); for (const p of view.art.models[name]) g.add(mesh(p.geo, { bark_spruce: green, wood_cut: end, wood_dead: bark }[p.mat] || mat({ color: new THREE.Color().setRGB(p.tone[0], p.tone[1], p.tone[2]) }))); g.scale.setScalar(size); return g; };
  const mesh = (g, m, shadow = true) => { if (m.vertexColors && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; };
  // A stick from a to b.
  const pole = (a, b, geo, mat, k = 1) => { const o = mesh(geo, mat), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); o.scale.set(k, d.length(), k); return o; };
  const disc = (r, y = 0.03) => { const o = mesh(card, soil, false); o.rotation.x = -Math.PI / 2; o.scale.set(r * 2.6, r * 2.6, 1); o.position.y = y; o.renderOrder = 1; return o; };

  const B = {
    fire(t, g, r) {
      const f = t.fire;
      g.add(disc(0.85));
      const coals = mesh(new THREE.CircleGeometry(0.27, 14).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x0f0b09, emissive: 0xff3a08, emissiveIntensity: 0 }), false);
      coals.position.y = 0.055; g.add(coals); g.userData.coals = coals;
      let k = 0;
      for (const p of f.pieces) {
        const a = k++ * 2.4, m = p.lit && p.left < 0.8 ? char : p.cls === 'tinder' || p.cls === 'split' ? wood : bark;
        if (p.cls === 'tinder') { const o = p.oily ? mesh(card, birchFlat, false) : clump(0); o.scale.setScalar(0.26); o.rotation.set(-1.35, 0, a); o.position.y = 0.1; g.add(o); }
        else if (p.cls === 'twigs') for (let i = 0; i < 9; i++) { const q = a + i * 0.7, d = 0.16; g.add(pole([Math.cos(q) * d, 0.05, Math.sin(q) * d], [Math.cos(q + 2.6) * 0.05, 0.27 + r() * 0.05, Math.sin(q + 2.6) * 0.05], thin, m)); }
        else if (p.cls === 'sticks') for (let i = 0; i < 6; i++) { const q = a + i * 1.05, d = 0.27; g.add(pole([Math.cos(q) * d, 0.05, Math.sin(q) * d], [Math.cos(q + 2.9) * 0.05, 0.4 + r() * 0.06, Math.sin(q + 2.9) * 0.05], stick, m, 0.75)); }
        else { const thick = p.cls === 'round' ? 0.1 : 0.062, o = p.cls === 'round' ? mesh(new THREE.CylinderGeometry(thick, thick, 0.75, 8), m) : mesh(wedge, m); o.rotation.set(1.25 + r() * 0.2, 0, 0); const h = new THREE.Group(); h.rotation.y = a; o.position.set(0, 0.13 + (k % 3) * 0.05, 0.17); h.add(o); g.add(h); }
      }
      for (let i = 0; i < f.wind * 3; i++) { const a = (view.g ? 0 : 0) + 2.2 + i * 0.42, s = mesh(pebble[i % 3], stone); s.scale.set(0.15, 0.14 + (i % 2) * 0.03, 0.15); s.position.set(Math.cos(a) * 0.6, 0.05, Math.sin(a) * 0.6); g.add(s); }
      for (let i = 0; i < f.stones; i++) { const a = i * 1.5 + 0.6, s = mesh(pebble[i % 3], stone); s.scale.setScalar(0.085); s.position.set(Math.cos(a) * 0.22, 0.09, Math.sin(a) * 0.22); g.add(s); }
      const flame = new THREE.Mesh(card, new THREE.ShaderMaterial({ ...FLAME, uniforms: { uT: { value: 0 }, uH: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
      flame.renderOrder = 6; flame.visible = false; g.add(flame); g.userData.flame = flame;
    },
    // The hut model has its ridgepole, ribs and debris apart, so it grows as the work is done. Its doorway faces -z here.
    hut(t, g, r) {
      const inner = new THREE.Group(); inner.rotation.y = t.rot; g.add(inner);
      const hut = new THREE.Group(); hut.rotation.y = Math.PI; hut.position.z = -1.15; inner.add(hut);
      const stage = (name, share, shadow = true) => {
        for (const p of view.art.stages[name]) {
          const geo = p.geo.clone(), n = p.geo.index.count; geo.setDrawRange(0, Math.floor(n / 6 * share) * 6);
          hut.add(mesh(geo, p.mat === 'foliage' ? thatch : bark, shadow));
        }
      };
      stage('ridge', 1);
      if (t.ribs) stage('ribs', t.ribs / 3);
      const top = z => 1.14 - (z + 1.25) / 2.7 * 0.85;           // height of the ridge along its length
      for (let i = 0; i < t.lattice * 7; i++) { const s = i % 2 ? 1 : -1, k = 0.25 + r() * 0.6, z = -1 + r() * 0.6, h = top(z); inner.add(pole([s * (0.3 + h * 0.6) * (1 - k), h * k, z], [s * (0.28 + top(z + 1.3) * 0.6) * (1 - k), top(z + 1.3) * k + 0.03, z + 1.3], thin, bark, 1.4)); }
      if (t.debris) stage('debris', t.debris / 8);
      for (let i = 0; i < t.bed * 4; i++) { const o = sprig(1 + i % 2); o.rotation.set(-Math.PI / 2 + 0.1, 0, r() * 6.28); o.position.set((r() - 0.5) * 0.4, 0.06 + i * 0.008, -1.1 + r() * 1.6); o.scale.setScalar(0.8); inner.add(o); }
      if (t.door) { const o = mesh(new THREE.SphereGeometry(0.36, 9, 6), mound); o.position.set(0.55, 0.2, -1.62); o.scale.set(1, 0.7, 0.6); inner.add(o); }
    },
    bed(t, g, r) {
      const inner = new THREE.Group(); inner.rotation.y = t.rot; g.add(inner);
      for (let i = 0; i < t.bed * 9; i++) { const o = sprig(i); o.rotation.set(-Math.PI / 2 + 0.16, 0, r() * 6.28); o.position.set((r() - 0.5) * 0.55, 0.06 + i * 0.009, (r() - 0.5) * 1.7); o.scale.setScalar(0.95); inner.add(o); }
    },
    tarp(t, g, r) {
      B.bed(t, g, r);
      const inner = new THREE.Group(); inner.rotation.y = t.rot + Math.PI / 2; g.add(inner);
      const geo = new THREE.PlaneGeometry(2.8, 2.5, 8, 8), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), v = p.getY(i) / 2.5 + 0.5; p.setXYZ(i, x, 0.12 + v * 1.5 - Math.sin(v * Math.PI) * 0.12 - Math.cos(x / 1.4 * 1.57) * 0.09 * v, (0.5 - v) * 2.1); }
      geo.computeVertexNormals(); inner.add(mesh(geo, cloth));
      for (const s of [-1, 1]) { inner.add(pole([s * 1.4, 0, -1.05], [s * 1.4, 1.66, -1.05], stick, bark, 1.2)); inner.add(pole([s * 1.4, 1.6, -1.05], [s * 1.9, 0, -1.9], thin, bark, 0.8)); }
    },
    trunk(t, g, r) {
      const total = t.kind === 'snag' ? 4 : t.kind === 'birch' ? 4 : 5, L = Math.max(0.5, (t.rounds / total) * 6.4 * t.scale), R = 0.14 * t.scale, m = t.kind === 'snag' ? bark : t.kind === 'birch' ? birch : green;
      const inner = new THREE.Group(); inner.rotation.y = t.rot - Math.PI / 2; g.add(inner);
      const o = mesh(logGeo(L, R, 5, t.limbs * 5), m), e = mesh(endGeo(L, R), end); o.position.x = e.position.x = L / 2 + 0.5; inner.add(o, e);
      for (let i = 0; i < t.boughs * 9; i++) { const c = sprig(i); c.position.set(0.9 + L * (0.25 + r() * 0.8), 0.16 + r() * 0.5, (r() - 0.5) * 0.9); c.rotation.set(-1.2 + r(), r() * 6, r() * 6); c.scale.setScalar(0.9); inner.add(c); }
      if (t.kind === 'birch') for (let i = 0; i < t.limbs * 6; i++) { const c = mesh(greenLeaf, bough, false); c.position.set(0.9 + L * (0.4 + r() * 0.6), 0.2 + r() * 0.5, (r() - 0.5) * 1.1); c.rotation.set(-1.2 + r(), r() * 6, r() * 6); c.scale.setScalar(0.8); inner.add(c); }
      B.stump(t, g, r);
    },
    stump(t, g) {
      const s = 0.17 * (t.scale || 1), o = mesh(new THREE.CylinderGeometry(s, s * 1.25, 0.34, 9), t.kind === 'snag' ? bark : t.kind === 'birch' ? birch : green), c = mesh(new THREE.CircleGeometry(s, 9).rotateX(-Math.PI / 2), end); o.position.y = 0.14; c.position.y = 0.312; g.add(o, c);
    },
    pile(t, g, r) {
      let lift = 0;
      for (const s of t.items) {
        const n = Math.min(s.n, 9);
        if (s.id === 'round') for (let i = 0; i < n; i++) { const w = new THREE.Group(), o = mesh(logGeo(1.15, 0.12, i), bark), e = mesh(endGeo(1.15, 0.12), end); w.add(o, e); w.position.set(0, (i % 3 === 2 ? 0.2 : 0) + Math.floor(i / 3) * 0.3, (i % 3) * 0.25 - 0.25 + (i % 3 === 2 ? -0.37 : 0)); g.add(w); }
        else if (s.id === 'split') for (let i = 0; i < Math.min(s.n, 24); i++) { const o = mesh(wedge, wood); o.rotation.set(0, 0, Math.PI / 2); o.rotateY(r() * 6); o.position.set((i % 2 ? 0.24 : -0.24), 0.07 + Math.floor(i / 8) * 0.12, ((i >> 1) % 4) * 0.14 - 0.2); g.add(o); }
        else if (s.id === 'pole') for (let i = 0; i < n; i++) { const o = pole([-1.3, 0.06, i * 0.1], [1.4, 0.1, i * 0.1 + 0.1], stick, green, 1.8); g.add(o); }
        else if (s.id === 'boughs' || s.id === 'debris') for (let i = 0; i < n * 5; i++) { const o = s.id === 'boughs' ? sprig(i) : clump(i); o.position.set((r() - 0.5) * 0.7, 0.05 + i * 0.014, (r() - 0.5) * 0.7); o.rotation.set(-1.4 + r() * 0.4, 0, r() * 6.28); o.scale.setScalar(0.75); g.add(o); }
        else if (s.id === 'sticks' || s.id === 'twigs') for (let i = 0; i < n * 6; i++) { const z = (r() - 0.5) * 0.3, y = 0.03 + r() * 0.07 * n; g.add(pole([-0.4, y, z], [0.4, y + 0.02, z + (r() - 0.5) * 0.2], s.id === 'twigs' ? thin : stick, bark, 0.8)); }
        else if (s.id === 'stone') for (let i = 0; i < n; i++) { const o = mesh(pebble[i % 3], stone); o.scale.setScalar(0.11); o.position.set((r() - 0.5) * 0.5, 0.03, (r() - 0.5) * 0.5); g.add(o); }
        else { const file = { axe: 'axe', pot: 'pot', bag: 'bedroll' }[s.id], o = file ? model(file) : mesh(new THREE.BoxGeometry(0.3, 0.12, 0.2), s.id === 'bark' || s.id === 'barkpot' ? birchFlat : cloth); if (s.id === 'axe') o.rotation.z = -1.5; o.position.set((r() - 0.5) * 0.4, 0.07 + lift, (r() - 0.5) * 0.4); o.rotation.y = r() * 3; lift += 0.05; g.add(o); }
      }
    },
  };
  return {
    build(t) {
      const g = new THREE.Group(), r = rng(parseInt(t.id.slice(1), 10) * 7919);
      B[t.type](t, g, r);
      return g;
    },
  };
}
