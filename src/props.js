// Models for what the player makes or moves: fires, huts, beds, wood and piles.
import * as THREE from 'three';
import { STYLE } from './style.js';
import { branchGeo, logGeo, endGeo, rockGeo, shared } from './models.js';
import { drawPack, newLight } from './figure.js';
import { packShows } from './person.js';
import { rng, clamp, lerp } from './rng.js';
import { brushed, painted, season, snowed, snowOn } from './paint.js';
import { flapping, clothUv, blow } from './clothart.js';
import { washShapes, sway } from './washart.js';
import { bellied, hangs, untied, cornerOf } from './canvas.js';
import { axisOf, layTree, lengthOf, lies, thickOf } from './fallen.js';
import { makeSmall } from './small.js';
import { wholeShapes } from './wholeart.js';
import { campShapes } from './camp.js';
import { navShapes } from './navart.js';
import { roofShapes } from './roofart.js';
import { roomShapes } from './roomart.js';
import { roomAt } from './rooms.js';
import { eveningShapes } from './eveningart.js';
import { lodgeShapes } from './lodgeart.js';
import { LODGES } from './lodges.js';
import { carcass } from './beasts.js';
import { across, bedSpot, footprint, headroom, lie, ridgeHeight, under } from './shelter.js';
import { restsOn, restAt } from './drape.js';

export const FLAME = {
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
      // Rounded underneath, and thin there, so it rises out of the wood instead of standing on a line.
      float belly = 0.13 * (p.x - 0.5) * (p.x - 0.5) * 16.0; a *= smoothstep(belly - 0.02, belly + 0.17, y) * (0.60 + 0.55 * w);
      float hot = a * (1.15 - y * 0.95);
      vec3 c = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.52, 0.10), smoothstep(0.15, 0.55, hot));
      c = mix(c, vec3(1.0, 0.88, 0.50), smoothstep(0.55, 0.95, hot));
      ${STYLE.calm ? 'a *= 0.55 + 0.75 * smoothstep(0.25, 0.75, n(vec2(p.x * 13.0, y * 7.0 - uT * 6.3)) * (1.0 - y * 0.5) + 0.22 * (1.0 - y)); hot = a * (1.10 - y * 0.95); c = mix(vec3(0.95, 0.24, 0.05), vec3(1.0, 0.56, 0.17), smoothstep(0.10, 0.5, hot)); c = mix(c, vec3(1.0, 0.84, 0.52), smoothstep(0.45, 0.95, hot));' : ''}
      a = smoothstep(${STYLE.calm ? '0.10, 0.95' : '0.05, 0.7'}, a);
      gl_FragColor = vec4(c * c * vec3(2.6, 1.9, 1.3) * a, a * 0.75); }`,
};

// Coals: dark, ashy tops, and a glow between them that breathes. Cold ones are only black and grey.
const EMBERS = {
  vertexShader: 'varying vec3 vP, vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uT, uHot, uLit; varying vec3 vP, vN;
    void main(){ float d = length(vP.xz), n = 0.5 + 0.25 * sin(vP.x * 47.0 + 2.0 * sin(vP.z * 39.0)) + 0.25 * sin(vP.z * 61.0 + 2.0 * sin(vP.x * 33.0 + vP.y * 50.0));
      float up = smoothstep(-0.1, 0.95, vN.y), breath = 0.80 + 0.20 * sin(uT * 1.7 + n * 7.0 + vP.x * 9.0);
      float heat = clamp(uHot, 0.0, 1.0) * breath * (1.15 - up * 0.62) * (0.45 + 0.75 * n) * (1.0 - smoothstep(0.16, 0.36, d) * 0.75);
      vec3 c = mix(vec3(0.020, 0.017, 0.015), vec3(0.115, 0.107, 0.097), up * smoothstep(0.45, 0.75, n)) * uLit;
      c += mix(vec3(0.9, 0.07, 0.005), vec3(2.6, 0.95, 0.16), smoothstep(0.35, 0.95, heat)) * smoothstep(0.08, 0.75, heat);
      gl_FragColor = vec4(c, 1.0 - smoothstep(0.24, 0.36, d + (n - 0.5) * 0.08)); }`,
};

export function makeProps(view) {
  const map = view.art.tex, mat = o => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  const bark = painted(mat({ map: map.wood_dead }), 'log'), green = painted(mat({ map: map.bark_spruce }), 'green'), birch = painted(mat({ map: map.bark_birch }), 'birch'), burnt = painted(mat({ map: map.wood_dead }), 'char'), dead = painted(mat({ map: map.wood_dead }), 'dead'), end = painted(mat({ map: map.wood_cut }), 'cut');
  const wood = painted(new THREE.MeshLambertMaterial({ map: map.wood_cut }), 'cut'), char = brushed(mat({ color: 0x1d1917 })), stone = painted(mat({ map: map.rock }), 'stone');
  const plain = brushed(mat({})), rope = brushed(mat({ color: 0x83704e })), layered = mat({ map: map.foliage, color: 0xe6d6bc, alphaTest: 0.4, side: THREE.DoubleSide }), bedding = layered.clone(), unit = new THREE.CylinderGeometry(1, 1, 1, 5);
  bedding.depthWrite = false;
  const cloth = brushed(mat({ color: 0x625a45, side: THREE.DoubleSide }), 0.22, { hem: true, glow: 0.24, most: 0.74, patch: 0.9 });
  const bough = snowed(new THREE.MeshLambertMaterial({ map: map.foliage, alphaTest: 0.4, side: THREE.DoubleSide })), leafy = snowed(bough.clone());
  leafy.color.setRGB(1.5, 1.0, 0.75);                      // moss and old leaves, browner than what still grows
  const darkPit = new THREE.MeshLambertMaterial({ color: 0x120c08 }), wetPit = new THREE.MeshBasicMaterial({ color: 0x35423f }), rimPit = brushed(mat({ color: 0x3b2c1e }), 0.6), clod = brushed(mat({ color: 0x46362a })), raked = [0x3f3c22, 0x37361e, 0x453521].map(c => brushed(mat({ color: c }), 0.8)), tuft = [0, 1, 2].map(i => rockGeo(40 + i, 0.75, 2));
  const openWater = new THREE.MeshLambertMaterial({ color: 0x0a1d24 }), paleIce = brushed(mat({ color: 0x9db4c2 }), 1), shard = new THREE.CylinderGeometry(0.8, 1, 1, 5);
  const packLights = {}, tones = {};
  const thatch = mat({ map: map.foliage, alphaTest: 0.4 });
  const mound = new THREE.MeshLambertMaterial({ map: map.duff, vertexColors: true });
  const hideSkin = brushed(mat({ color: 0x8b6a45, side: THREE.DoubleSide }), 0.22, true);
  const birchFlat = painted(new THREE.MeshLambertMaterial({ map: map.bark_birch, side: THREE.DoubleSide }), 'birch');
  const soil = new THREE.MeshLambertMaterial({ map: view.puff, color: 0x2b1e14, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  // Bare earth goes under the snow. The ground itself stays clear around a burning fire.
  soil.onBeforeCompile = s => { s.uniforms.uSnow = season.uSnow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(0.004, 0.05, uSnow);'); };
  const stick = new THREE.CylinderGeometry(0.018, 0.026, 1, 5), thin = new THREE.CylinderGeometry(0.006, 0.01, 1, 3), wedge = new THREE.CylinderGeometry(0.075, 0.075, 0.42, 3);
  const twiggy = [1, 2, 3, 4, 5, 6].map(i => branchGeo(40 + i)), sticksMat = painted(new THREE.MeshLambertMaterial({ map: map.wood_dead, vertexColors: true }), 'litter');
  const packedSnow = brushed(mat({ color: 0xc9d3dc }), 0.8);
  const card = new THREE.PlaneGeometry(1, 1), pebble = [1, 2, 3].map(i => rockGeo(i, 0.7));
  for (const g of pebble) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 1.5); }
  // Cards cut from the shared leaf picture, which holds four rows of four plants.
  const cut = (col, row) => { const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / 4, (row + 1 - uv.getY(i)) / 4); return g; };
  const boughs = [cut(0, 0), cut(1, 0), cut(3, 0)], greenLeaf = cut(1, 1), litter = [cut(1, 3), cut(1, 3), cut(2, 3)];
  const sprig = i => mesh(boughs[i % 3], bough, i % 3 === 0), clump = i => mesh(litter[i % 3], leafy, false);
  // A finished model dropped in whole.
  const model = (name, size = 1) => { const g = new THREE.Group(); for (const p of view.art.models[name]) g.add(mesh(p.geo, { bark_spruce: green, wood_cut: end, wood_dead: bark }[p.mat] || (tones[p.tone] ||= brushed(mat({ color: new THREE.Color().setRGB(...p.tone.slice(0, 3)).multiplyScalar(Math.min(1, 0.24 / Math.max(...p.tone.slice(0, 3)))) }))))); g.scale.setScalar(size); return g; };
  const mesh = (g, m, shadow = true) => { if (m.vertexColors && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; };
  // A stick from a to b.
  const pole = (a, b, geo, mat, k = 1) => { const o = mesh(geo, mat), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); o.scale.set(k, d.length(), k); return o; };
  const disc = (r, y = 0.03) => { const o = mesh(card, soil, false); o.rotation.x = -Math.PI / 2; o.scale.set(r * 2.6, r * 2.6, 1); o.position.y = y; o.renderOrder = 1; return o; };
  // Bare earth that follows the slope. A flat patch would cut into the land and leave a hard edge in low firelight.
  const bare = (r, t) => {
    const w = view.g.world, base = w.height(t.x, t.z), geo = new THREE.PlaneGeometry(r * 2.6, r * 2.6, 10, 10).rotateX(-Math.PI / 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, w.height(t.x + p.getX(i), t.z + p.getZ(i)) - base + 0.03);
    const o = mesh(geo, soil, false); o.renderOrder = 1; return o;
  };

  // Many small shapes joined into one, so a thick roof still costs one draw. Each piece: { geo, matrix, shade }.
  const gather = pieces => {
    const P = [], N = [], U = [], C = [], I = [], p = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const { geo, matrix, shade = 1 } of pieces) {
      const a = geo.attributes, base = P.length / 3; nm.getNormalMatrix(matrix); const tint = shade.length ? shade : [shade, shade, shade];
      for (let i = 0; i < a.position.count; i++) {
        p.fromBufferAttribute(a.position, i).applyMatrix4(matrix); P.push(p.x, p.y, p.z);
        p.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.push(p.x, p.y, p.z);
        U.push(a.uv.getX(i), a.uv.getY(i)); C.push(...tint);
      }
      for (let i = 0, n = geo.index ? geo.index.count : a.position.count; i < n; i++) I.push(base + (geo.index ? geo.index.getX(i) : i));
    }
    const g = new THREE.BufferGeometry();
    for (const [k, v, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
    g.setIndex(I); return g;
  };
  // Everything a finished thing is made of, joined into one mesh for each paint, so a pile of sticks costs one draw and not a hundred. Brush marks keep the size they had.
  const join = group => {
    group.updateMatrixWorld(true); const sets = new Map(), home = group.matrixWorld.clone().invert();
    group.traverse(o => { const u = group.userData;
      if (!o.isMesh || o === u.flame || o === u.coals || o === u.halo || o.geometry.drawRange.count !== Infinity) return;
      const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, !!o.userData.rim].join(); if (!sets.has(key)) sets.set(key, []); sets.get(key).push(o); });
    for (const list of sets.values()) {
      const like = list[0], brush = !!like.material.userData.brush, P = [], N = [], U = [], C = [], Q = [], I = [], p = new THREE.Vector3(), m = new THREE.Matrix4(), nm = new THREE.Matrix3();
      for (const o of list) {
        const a = o.geometry.attributes, x = o.geometry.index, base = P.length / 3; m.multiplyMatrices(home, o.matrixWorld); nm.getNormalMatrix(m); const flip = m.determinant() < 0;
        for (let i = 0; i < a.position.count; i++) {
          p.fromBufferAttribute(a.position, i); if (brush) Q.push(p.x, p.y, p.z, 2); p.applyMatrix4(m); P.push(p.x, p.y, p.z);
          p.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.push(p.x, p.y, p.z);
          U.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0); if (a.color) C.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)); else C.push(1, 1, 1);
        }
        for (let i = 0, n = x ? x.count : a.position.count; i < n; i += 3) { const k = [0, 1, 2].map(j => base + (x ? x.getX(i + j) : i + j)); I.push(...(flip ? [k[0], k[2], k[1]] : k)); }
      }
      const geo = new THREE.BufferGeometry();
      for (const [k, v, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3], ...(brush ? [['aBrush', Q, 4]] : [])]) geo.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
      geo.setIndex(I); geo.userData.own = true;
      const one = new THREE.Mesh(geo, like.material); one.castShadow = like.castShadow; one.receiveShadow = like.receiveShadow; one.renderOrder = like.renderOrder; if (like.userData.rim) one.userData.rim = true;
      for (const o of list) o.parent.remove(o); group.add(one);
    }
    // Groups left empty would still be walked every frame.
    const bare = o => { for (const c of [...o.children]) bare(c); if (!o.isMesh && !o.children.length && o.parent) o.parent.remove(o); }; for (const c of [...group.children]) bare(c);
    return group;
  };
  // A straight piece from a to b, ready to be gathered.
  const rod = (a, b, geo, k = 1, shade = 1) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(); return { geo, shade, matrix: new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(k, L, k)) }; };
  const small = makeSmall();
  // Earth is never a perfect circle.
  const uneven = (geo, r) => { const p = geo.attributes.position, s = r() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.07 * Math.sin(a * 3 + s) + 0.04 * Math.sin(a * 7 + s * 2); p.setX(i, x * k); p.setZ(i, z * k); } return geo; };
  const emberBed = new THREE.CircleGeometry(0.36, 18).rotateX(-Math.PI / 2);
  const ring = new THREE.TorusGeometry(1, 0.1, 5, 14).rotateX(Math.PI / 2);

  // ---------- roofs that can be looked through ----------
  const roofs = new Map();                                  // thing id -> { mats, seen }, kept while the thing is rebuilt
  // Cut boughs and raked leaves dry to a warm straw brown, so a shelter never looks like another tree.
  const dry = m => {
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, ${STYLE.calm ? 'vec3(0.250, 0.186, 0.104)' : 'vec3(0.37, 0.262, 0.120)'} * (0.30 + 5.2 * min(l, 0.16)), ${STYLE.calm ? '0.74' : '0.86'}); }`).replace('#include <opaque_fragment>', 'outgoingLight.g = max(outgoingLight.g, outgoingLight.r * 0.50); outgoingLight.b = clamp(outgoingLight.b, outgoingLight.r * 0.15, outgoingLight.g * 0.68);\n#include <opaque_fragment>'); snowOn(s, { patch: 0.95, first: 0.90, hold: 0.76, most: 0.78, glow: 0.20 }); };        // straw stays straw by firelight, never pink
    m.customProgramCacheKey = () => 'dry'; return m;
  };
  // Earth trodden bare around a shelter, longer than it is wide.
  const trodden = (t, wide, long) => { const o = bare(1, t), p = o.geometry.attributes.position, c = Math.cos(t.rot || 0), q = Math.sin(t.rot || 0), w = view.g.world, base = w.height(t.x, t.z);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) * wide, z = p.getZ(i) * long, X = x * c + z * q, Z = z * c - x * q; p.setXYZ(i, X, w.height(t.x + X, t.z + Z) - base + 0.03, Z); }
    return o; };
  const roofMats = (t, ...base) => {
    const kept = roofs.get(t.id); if (kept) kept.mats.forEach(m => m.dispose());
    const mats = base.map(m => { const c = m.clone(); if (m.userData.paint) painted(c, m.userData.paint); if (m.userData.snowed) snowed(c, m.userData.snowed); if (m.userData.brush) brushed(c, m.userData.brush, m.userData.brushSnow); c.userData = { cut: m.alphaTest }; return c; }), roof = { mats, seen: kept ? kept.seen : 1, flap: kept ? kept.flap : null };
    roofs.set(t.id, roof); showRoof(roof);
    return mats;
  };
  // The rope round a tree stays when the roof is looked through, because the tree does.
  const tiedTo = (t, mats) => { const w = view.g.world; roofs.get(t.id).tied = [t.a, t.b].map((a, i) => a.id && w.find && !a.id.startsWith('t') && w.find(a.id) ? mats[i] : null).filter(Boolean); showRoof(roofs.get(t.id)); };
  const showRoof = ({ mats, seen, tied }) => {
    const clear = seen < 0.995;
    for (const m of mats) { m.transparent = clear; m.depthWrite = !clear; m.opacity = Math.max(seen, m.userData.least || 0); m.alphaTest = m.userData.cut * seen; }
    for (const m of tied || []) { m.transparent = false; m.depthWrite = true; m.opacity = 1; }
  };
  // Does the roof cover the character, or stand between them and the camera?
  const hides = (t, p, y) => {
    if (t.type === 'hut') return view.g.inside === t;
    if (t.type === 'lodge') { const b = view.back, l = Math.hypot(b.x, b.z), dx = t.x - p.x, dz = t.z - p.z, ahead = (dx * b.x + dz * b.z) / l, aside = Math.abs(dx * b.z - dz * b.x) / l, R = LODGES[t.kind].size[0] / 4; return Math.hypot(dx, dz) < R || (ahead > 0 && ahead < R + 1.6 && aside < R + 0.3); }
    if (t.type === 'slab') { const b = view.back, l = Math.hypot(b.x, b.z), dx = t.x - p.x, dz = t.z - p.z, ahead = (dx * b.x + dz * b.z) / l, aside = Math.abs(dx * b.z - dz * b.x) / l, r = roomAt(view.g, p.x, p.z); return !!(r && r.roof && r.roof.slabs && r.roof.slabs.includes(t)) || Math.hypot(dx, dz) < 1.1 || (ahead > 0 && ahead < 2.7 && aside < 1.1); }
    // A wall goes when it is the near side of the room he is in, or stands just in front of him. The roof goes when he is under it or behind it.
    if (t.type === 'wall' || t.type === 'roof') {
      const b = view.back, l = Math.hypot(b.x, b.z), bx = b.x / l, bz = b.z / l, dx = t.x - p.x, dz = t.z - p.z, ahead = dx * bx + dz * bz, aside = Math.abs(dx * bz - dz * bx), r = roomAt(view.g, p.x, p.z);
      if (t.type === 'roof') return (Math.abs(dx) < t.w / 2 && Math.abs(dz) < t.d / 2) || (ahead > 0 && ahead < 2.2 + Math.max(t.w, t.d) / 2 && aside < 0.6 + Math.max(t.w, t.d) / 2);
      if (r && r.walls.includes(t)) return Math.abs(Math.sin(t.rot)) > 0.5 ? (t.x - r.x) * bx > 0.1 : (t.z - r.z) * bz > 0.1;
      return ahead > 0 && ahead < 2.4 && aside < 1.1;
    }
    if (t.type === 'leanto' && !t.ribs) return false;
    if (under(t, p.x, p.z, 0.1)) return true;
    const b = view.back;
    for (const h of [0.5, 1.1, 1.7]) {
      let below = null;
      for (let k = 0; k < 3.4; k += 0.2) {
        const x = p.x + b.x * k, z = p.z + b.z * k;
        if (!under(t, x, z, 0.1)) { below = null; continue; }
        const now = y + h + b.y * k - t.y < headroom(t, x, z);
        if (below !== null && now !== below) return true;
        below = now;
      }
    }
    return false;
  };
  const fadeRoofs = dt => {
    const g = view.g, y = g.world.height(g.p.x, g.p.z);
    for (const { group, t } of view.thingMeshes.values()) if (group.userData.swing) sway(group, t, view, dt);
    for (const [id, roof] of roofs) {
      const shown = view.thingMeshes.get(id);
      if (!shown) { roof.mats.forEach(m => m.dispose()); roofs.delete(id); continue; }
      if (roof.flap) blow(roof.flap, g, shown.t, dt, view);
      const t = shown.t, want = Math.hypot(t.x - g.p.x, t.z - g.p.z) < 7 && hides(t, g.p, y) ? ({ tarp: g.asleep || g.lying ? 0.7 : 0.58, leanto: 0.3, wall: 0.16, roof: 0.03, slab: 0.06, lodge: 0.05 }[t.type] ?? 0.12) : 1;
      if (roof.seen === want) continue;
      roof.seen += (want - roof.seen) * (1 - Math.exp(-dt * 6));
      if (Math.abs(roof.seen - want) < 0.004) roof.seen = want;
      showRoof(roof);
    }
  };

  // Where a hung line meets its two anchors, in the thing's own space (z along the line, y up from its middle).
  const ends = (t, g) => {
    const world = view.g.world, top = ridgeHeight(t);
    return [[t.a, -1], [t.b, 1]].map(([a, s]) => {
      const tree = a.id && world.find && !a.id.startsWith('t') ? world.find(a.id) : null, floor = world.height(a.x, a.z) - t.y;
      const thick = tree ? { spruce: 0.15, birch: 0.13, snag: 0.12 }[tree.kind] * tree.scale : 0.05;
      if (a.kind === 'stick') g.add(pole([0, floor - 0.1, s * t.span / 2], [0, floor + top + 0.1, s * t.span / 2], stick, bark, 1.4));
      return { s, z: s * t.span / 2, floor, y: floor + top, thick };
    });
  };
  const inside = (t, g) => { const i = new THREE.Group(); i.rotation.y = t.rot; g.add(i); return i; };
  // Height of the land under a point of the thing's own space.
  const land = t => { const v = across(t); return (x, z) => view.g.world.height(t.x + v.x * x + Math.sin(t.rot) * z, t.z + v.z * x + Math.cos(t.rot) * z) - t.y; };
  const bedUnder = (t, g, r) => {
    if (!t.bed) return;
    const at = bedSpot(t), h = new THREE.Group(); h.position.set(at.x - t.x, view.g.world.height(at.x, at.z) - t.y, at.z - t.z); g.add(h); B.bed(t, h, r);
  };
  const knot = (e, wraps) => Array.from({ length: wraps }, (_, i) => ({ geo: ring, shade: 0.8 + (i % 2) * 0.2, matrix: new THREE.Matrix4().compose(new THREE.Vector3(0, e.y + (i - (wraps - 1) / 2) * 0.026, e.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05 * (i % 2 ? 1 : -1), i, 0)), new THREE.Vector3(e.thick + 0.005, 0.15, e.thick + 0.005)) }));

  const camp = campShapes({ mesh, pole, rod, gather, stick, thin, unit, pebble, bark, rope, plain, stone, cloth, darkPit, bare, view, clump });
  const mudCoat = painted(new THREE.MeshLambertMaterial({ map: map.duff || map.moss, vertexColors: true, side: THREE.DoubleSide }), 'mud');
  const nav = navShapes({ mesh, view, bark: green, inner: bark, cut: painted(mat({ map: map.wood_dead }), 'fresh') });
  const mossy = snowed(new THREE.MeshLambertMaterial({ map: map.moss, vertexColors: true, side: THREE.DoubleSide, color: 0xb08f70 })), room = roomShapes({ pebble, stone, roofOf: t => roofs.get(t.id), cloth, skin: hideSkin, birchFlat, mesh, rod, gather, stick, bark, green, wood, end, boughs, layered, mossy, dry, roofMats, view });
  const skins = brushed(mat({ side: THREE.DoubleSide }), 0.7, true), lodges = lodgeShapes({ mesh, rod, gather, stick, bark, green, rope, skins, mossy, layered, snow: snowed(new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color().setRGB(0.60, 0.64, 0.70), side: THREE.DoubleSide }), { patch: 0, first: -1, hold: -1, most: 1 }), darkPit, bare, dry, roofMats, sprays: room.sprays, lit: room.lit, view });
  const wash = washShapes({ mesh, rod, gather, unit, stick, rope, bark, plain, ends, tones: () => view.g && view.g.who.tones });
  const B = {
    ...nav,
    slab: roofShapes({ mesh, rod, gather, stick, bark, birch, layered, mossy, dry, roofMats, sprays: room.sprays, lit: room.lit, darkPit, view }), wall: room.wall, roof: room.roof, lodge: lodges.lodge,
    ...wash, rack: (t, g, r) => { camp.rack(t, g, r); wash.rack(t, g, r); }, store: (t, g, r) => (t.kind === 'cache' ? lodges.cache : camp.store)(t, g, r), ...eveningShapes({ mesh, gather, plain, end, bark, stone, pebble, bare, disc, small }), ...wholeShapes({ mesh, gather, plain }),
    fire(t, g, r) {
      const f = t.fire;
      g.add(bare(0.85, t));
      if (t.pit) { const hole = mesh(new THREE.CircleGeometry(0.46, 18).rotateX(-Math.PI / 2), darkPit, false); hole.position.y = 0.045; g.add(hole); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, s = mesh(pebble[i % 3], clod); s.scale.set(0.12, 0.08 + r() * 0.04, 0.1); s.position.set(Math.cos(a) * 0.55, 0.04, Math.sin(a) * 0.55); g.add(s); } }
      // The bed of coals: lumps with ash on top and heat in the gaps, and their glow on the earth around them.
      const lumps = [{ geo: emberBed, matrix: new THREE.Matrix4().makeTranslation(0, 0.05, 0) }], spin = new THREE.Quaternion();
      for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 0.29 * Math.sqrt((i + 0.4) / 26), k = 0.030 + r() * 0.026; lumps.push({ geo: pebble[i % 3], matrix: new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * d, 0.045 + 0.05 * (1 - d / 0.29), Math.sin(a) * d), spin.setFromEuler(new THREE.Euler(r() * 2, r() * 6, 0)), new THREE.Vector3(k * 1.3, k * 0.8, k)) }); }
      const coals = new THREE.Mesh(gather(lumps), new THREE.ShaderMaterial({ ...EMBERS, uniforms: { uT: { value: 0 }, uHot: { value: 0 }, uLit: { value: 1 } }, transparent: true }));
      const halo = new THREE.Mesh(card, new THREE.MeshBasicMaterial({ map: view.puff, color: 0x000000, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      halo.rotation.x = -Math.PI / 2; halo.scale.setScalar(1.5); halo.position.y = 0.06; halo.renderOrder = 1; coals.visible = halo.visible = false;
      g.add(coals, halo); g.userData.coals = coals; g.userData.halo = halo;
      let k = 0;
      for (const p of f.pieces) {
        const a = k++ * 2.4, m = p.lit && p.left < 0.8 ? char : p.cls === 'tinder' || p.cls === 'split' ? wood : bark;
        if (p.cls === 'tinder') { const o = p.oily ? mesh(card, birchFlat, false) : clump(0); o.scale.setScalar(0.26); o.rotation.set(-1.35, 0, a); o.position.y = 0.1; g.add(o); }
        else if (p.cls === 'twigs') for (let i = 0; i < 9; i++) { const q = a + i * 0.7, d = 0.16; g.add(pole([Math.cos(q) * d, 0.05, Math.sin(q) * d], [Math.cos(q + 2.6) * 0.05, 0.27 + r() * 0.05, Math.sin(q + 2.6) * 0.05], thin, m)); }
        else if (p.cls === 'sticks') for (let i = 0; i < 6; i++) { const q = a + i * 1.05, d = 0.27; g.add(pole([Math.cos(q) * d, 0.05, Math.sin(q) * d], [Math.cos(q + 2.9) * 0.05, 0.4 + r() * 0.06, Math.sin(q + 2.9) * 0.05], stick, m, 0.75)); }
        else { const thick = p.cls === 'round' ? 0.1 : 0.062, o = p.cls === 'round' ? mesh(new THREE.CylinderGeometry(thick, thick, 0.75, 8), m) : mesh(wedge, m); o.rotation.set(1.25 + r() * 0.2, 0, 0); const h = new THREE.Group(); h.rotation.y = a; o.position.set(0, 0.13 + (k % 3) * 0.05, 0.17); h.add(o); g.add(h); }
      }
      for (let i = 0; i < (f.wind - (t.pit ? 2 : 0)) * 3; i++) { const a = (view.g ? 0 : 0) + 2.2 + i * 0.42, s = mesh(pebble[i % 3], stone); s.scale.set(0.15, 0.14 + (i % 2) * 0.03, 0.15); s.position.set(Math.cos(a) * 0.6, 0.05, Math.sin(a) * 0.6); g.add(s); }
      if (f.ring) for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, s = mesh(pebble[i % 3], stone); s.scale.set(0.12, 0.1 + (i % 3) * 0.015, 0.1); s.rotation.y = i * 1.3; s.position.set(Math.cos(a) * 0.43, 0.04, Math.sin(a) * 0.43); g.add(s); }
      // Green sticks laid across on four short stakes, and a lump of clay in the coals with dinner in it.
      if (f.grill) { for (const [x, z] of [[-0.36, -0.3], [0.36, -0.3], [-0.36, 0.3], [0.36, 0.3]]) g.add(pole([x, 0, z], [x, 0.4, z], stick, bark, 0.8)); for (const z of [-0.3, 0.3]) g.add(pole([-0.46, 0.38, z], [0.46, 0.38, z], stick, bark, 0.8)); for (let i = 0; i < 9; i++) { const x = -0.32 + i * 0.08; g.add(pole([x, 0.4, -0.38], [x + (r() - 0.5) * 0.03, 0.4, 0.38], thin, i % 3 && f.grill > 2 ? bark : char)); } }
      if (f.bake) { const s = mesh(pebble[1], clod); s.scale.set(0.15, 0.1, 0.12); s.position.set(0.17, 0.09, 0.15); g.add(s); }
      for (let i = 0; i < f.stones; i++) { const a = i * 1.5 + 0.6, s = mesh(pebble[i % 3], stone); s.scale.setScalar(0.085); s.position.set(Math.cos(a) * 0.22, 0.09, Math.sin(a) * 0.22); g.add(s); }
      const flame = new THREE.Mesh(card, new THREE.ShaderMaterial({ ...FLAME, uniforms: { uT: { value: 0 }, uH: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
      flame.renderOrder = 6; flame.visible = false; g.add(flame); g.userData.flame = flame;
    },
    // The hut model has its ridgepole, ribs and debris apart, so it grows as the work is done. Its doorway faces -z here.
    hut(t, g, r) {
      const inner = new THREE.Group(); inner.rotation.y = t.rot; g.add(inner);
      const hut = new THREE.Group(); hut.rotation.y = Math.PI; hut.position.z = -1.15; inner.add(hut);
      const [leaves] = roofMats(t, thatch); dry(leaves);
      g.add(trodden(t, 1.7, 2.3));
      const stage = (name, share, shadow = true) => {
        for (const p of view.art.stages[name]) {
          const geo = p.geo.clone(), n = p.geo.index.count; if (STYLE.calm && name === 'debris') { const uv = geo.attributes.uv, x = geo.index.array, seen = new Set(); for (let i = 0; i < uv.count; i++) if (uv.getY(i) > 0.74) uv.setY(i, uv.getY(i) - 0.75); }       // all of it cut boughs, no round mats geo.setDrawRange(0, Math.floor(n / 6 * share) * 6);
          const o = mesh(geo, p.mat === 'foliage' ? leaves : bark, shadow); o.userData.rim = p.mat === 'foliage'; hut.add(o);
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
    // Drawn after the ground and without depth, so feet and a sleeper always show on top of it.
    bed(t, g, r) {
      const lift = t.logs ? 0.24 : 0;
      if (t.logs) {
        const frame = new THREE.Group(); frame.rotation.y = t.rot; g.add(frame);
        for (const x of [-0.42, 0.42]) { const o = mesh(logGeo(1.9, 0.11, x > 0 ? 1 : 2), bark), e = mesh(endGeo(1.9, 0.11), end), w = new THREE.Group(); w.add(o, e); w.rotation.y = Math.PI / 2; w.position.set(x, 0, 0); frame.add(w); }
        const n = (t.slats || 0) * 8, bars = [];
        for (let i = 0; i < n; i++) { const z = -0.85 + (i + 0.5) / n * 1.7; bars.push(rod([-0.56 - r() * 0.06, 0.23 + r() * 0.02, z], [0.56 + r() * 0.06, 0.23 + r() * 0.02, z + (r() - 0.5) * 0.08], stick, 0.9, 0.8 + r() * 0.3)); }
        if (n) frame.add(mesh(gather(bars), bark));
      }
      const cards = [], q = new THREE.Quaternion(), e = new THREE.Euler();
      for (let i = 0; i < t.bed * 9; i++) cards.push({ geo: boughs[i % 3], shade: 0.9 + r() * 0.5, matrix: new THREE.Matrix4().compose(new THREE.Vector3((r() - 0.5) * 0.55, lift + 0.06 + i * 0.004, (r() - 0.5) * 1.7), q.setFromEuler(e.set(-Math.PI / 2 + 0.12, 0, r() * 6.28)), new THREE.Vector3(0.95, 0.95, 0.95)) });
      if (!cards.length) return;
      const o = mesh(gather(cards), bedding, false); o.rotation.y = t.rot; o.renderOrder = 1; g.add(o);
    },
    // The ridge rope runs tree to tree; the cloth hangs over it and is pulled tight by its corners.
    tarp(t, g, r) {
      bedUnder(t, g, r);
      const inner = inside(t, g), [A, Z] = ends(t, inner), low = land(t), f = footprint(t), s = t.side || 1, [skin, line, ...tied] = roofMats(t, cloth, rope, rope, rope); tiedTo(t, tied); const across1 = across(t), under1 = restsOn(view.g, t), hold = (x, z) => restAt(view.g, under1, t.x + across1.x * x + Math.sin(t.rot) * z, t.z + across1.z * x + Math.cos(t.rot) * z) - t.y; flapping(skin, roofs.get(t.id), t, { ridge: t.side ? -f.from / (f.to - f.from) : 0.5, long: f.half, deep: f.to, edge: t.side ? 0 : 1 });
      const ridge = z => lerp(A.y, Z.y, z / t.span + 0.5) - (0.05 + 0.06 * (t.sag || 0)) * (1 - Math.min(1, (2 * z / t.span) ** 2)), free = untied(t);
      const nu = 20, nv = 16, geo = new THREE.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position, seed = r() * 9, tints = [];
      const spot = (u, k) => {                                  // u from -1 to 1 along the ridge, k from 0 to 1 across the cloth
        const v = lerp(f.from, f.to, k), z = u * f.half * (1 - 0.035 * Math.sin(k * Math.PI)), out = Math.max(0, v) / f.to;
        let y = t.side ? lerp(ridge(z) - (v < 0 ? -v * 0.5 : 0), low(f.to * s, z) + 0.05, out) : ridge(z) - Math.abs(v) * 0.6;
        const slack = t.side ? Math.sin(out * Math.PI) : Math.sin(Math.min(1, Math.abs(v) / f.to) * Math.PI), edge = t.side ? out : Math.abs(v) / f.to;
        y -= slack * (0.035 + 0.05 * (1 - u * u)) + Math.max(0, bellied(t, edge) - (t.side ? 0.08 * (1 - out) : 0.09) * (t.sag || 0)) * (0.55 + 0.45 * (1 - u * u));               // belly between the corners, and far more of it under snow
        if (free && v > 0) y += t.side ? 0.3 * cornerOf(u, out) : -hangs(t, u, edge);          // the corner that came untied
        y += (t.side ? 0 : edge * edge * 0.09 * (1 - u * u) * -1) + slack * 0.016 * Math.sin(u * 11 + v * 5 + seed) + 0.008 * Math.sin(u * 23 - v * 9 + seed);
        return [v * s, under1.length ? Math.max(y, hold(v * s, z)) : y, z];
      };
      for (let i = 0; i < p.count; i++) { const u = (i % (nu + 1)) / nu * 2 - 1, k = Math.floor(i / (nu + 1)) / nv; p.setXYZ(i, ...spot(u, k)); const hem = Math.abs(u) > 0.97 || k < 0.01 || k > 0.99; tints.push(...Array(3).fill(hem ? 0.72 : 0.94 + 0.06 * Math.sin(u * 5 + k * 7 + seed))); }
      clothUv(geo, nu, nv); geo.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3)); geo.computeVertexNormals();
      // Light soaks through canvas, so the slope away from the sun is dimmer but never black: its normals lean toward the sky. The outside has to be the front face for that.
      const N = geo.attributes.normal; if (N.getY(Math.floor(N.count / 2)) < 0) { const I = geo.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; geo.computeVertexNormals(); }
      for (let i = 0; i < N.count; i++) { const x = N.getX(i) * 0.55, y = Math.max(0.2, N.getY(i)) + 0.5, z = N.getZ(i) * 0.55, l = Math.hypot(x, y, z); N.setXYZ(i, x / l, y / l, z / l); }
      inner.add(mesh(geo, skin));
      const cords = [], pegs = [], R = 0.0075;
      [A, Z].forEach((e, i) => inner.add(mesh(gather([...knot(e, 4), rod([0, e.y, e.z - e.s * e.thick], [0, ridge(e.s * f.half), e.s * f.half], unit, R)]), tied[i])));
      cords.push(rod([0, ridge(-f.half) + 0.008, -f.half], [0, ridge(0) + 0.012, 0], unit, R), rod([0, ridge(0) + 0.012, 0], [0, ridge(f.half) + 0.008, f.half], unit, R));
      const hems = [];
      const hem = (a, b) => { const p = spot(...a), q = spot(...b); hems.push([rod(p, q, unit, 0.009, 0.4), a, b, p, q]); };
      for (let i = 0; i < 10; i++) for (const e of [-1, 1]) { hem([i / 5 - 1, (e + 1) / 2], [(i + 1) / 5 - 1, (e + 1) / 2]); hem([e, i / 10], [e, (i + 1) / 10]); }
      for (const u of [-1, 1]) for (const k of [0, 1]) {
        if ((t.side && !k) || (free && u > 0 && k)) continue;
        const c = spot(u, k), x = c[0] + (t.side ? 0.07 * s : Math.sign(c[0]) * 0.85), z = c[2] + u * (t.side ? 0.05 : 0.3), y = low(x, z), lean = Math.sign(x) * 0.07;
        cords.push(rod(c, [x, y + 0.09, z], unit, R * 0.85)); pegs.push(rod([x - lean, y - 0.06, z], [x + lean, y + 0.15, z], stick, 0.75));
      }
      if (t.side) { const c = spot(0, 1); pegs.push(rod([c[0] - 0.05 * s, c[1] - 0.12, 0], [c[0] + 0.05 * s, c[1] + 0.13, 0], stick, 0.75)); }
      inner.add(mesh(gather(cords), line), mesh(gather(pegs), bark), mesh(clothUv(gather(hems.map(h => h[0])), hems), skin));
      if (t.weights && t.weighed === 'round') for (const k of t.side ? [1] : [0, 1]) { const at = q => { const c = spot(q, k), x = c[0] + (t.side ? 0.06 * s : Math.sign(c[0]) * 0.72); return [x, low(x, c[2]) + 0.1, c[2]]; }; inner.add(mesh(gather([rod(at(-0.95), at(0.95), stick, 5, 0.9)]), bark)); }
      else if (t.weights) for (const u of [-0.95, -0.35, 0.35, 0.95]) for (const k of t.side ? [1] : [0, 1]) { const c = spot(u, k), x = c[0] + (t.side ? 0.05 * s : Math.sign(c[0]) * 0.72), z = c[2] + (t.side ? 0 : u * 0.25); if (!t.side && Math.abs(u) < 0.9) continue; const o = mesh(pebble[Math.abs(Math.round(u * 3)) % 3], stone); o.scale.set(0.13, 0.1, 0.12); o.position.set(x, low(x, z) + 0.05, z); inner.add(o); }
    },
    // A pole lashed between two trees, ribs down one side, and boughs laid like shingles from the ground up.
    leanto(t, g, r) {
      if (t.ribs) g.add(trodden(t, 1.6, t.span * 0.62));
      bedUnder(t, g, r);
      const inner = inside(t, g), [A, Z] = ends(t, inner), low = land(t), s = t.side || 1, foot = 1.62, H = t.span / 2, [frame, boughMat, ropeA, ropeB, mossMat, mudMat] = roofMats(t, bark, layered, rope, rope, mossy, mudCoat), tied = [ropeA, ropeB]; tiedTo(t, tied);
      const front = (A.thick + Z.thick) / 2 + 0.03, ridge = z => lerp(A.y, Z.y, z / t.span + 0.5);      // the pole rests against the open side of the trunks
      const px = t.side ? -front * s * 0.6 : front * 0.6, on = (z, k, lift = 0) => { const y0 = ridge(z), y1 = low(foot * s, z); return [lerp(px, foot * s, k) + s * lift * 0.74, lerp(y0, y1, k) + lift * 0.67, z]; };
      const wood = [rod([px, ridge(-H - 0.3), -H - 0.3], [px, ridge(H + 0.35) + 0.01, H + 0.35], stick, 1.9)];
      if (!t.a.fork) inner.add(mesh(gather(knot(A, 6)), tied[0])); if (!t.b.fork) inner.add(mesh(gather(knot(Z, 6)), tied[1]));          // in a fork it needs no rope
      if (t.ribs) {
        const n = Math.max(8, Math.round(t.span / 0.19));
        for (let i = 0; i < n; i++) {
          if (t.ribs < 2 && i % 2) continue;
          const z = lerp(-H + 0.12, H - 0.12, i / (n - 1)) + (r() - 0.5) * 0.05, up = on(z, -0.08 - r() * 0.07, 0.03), down = on(z + (r() - 0.5) * 0.12, 1.02, 0.03);
          wood.push(rod([down[0], down[1] - 0.05, down[2]], up, stick, 1.25 + r() * 0.6, 0.75 + r() * 0.35));
        }
        if (t.ribs > 1) for (const k of [0.25, 0.5, 0.76]) wood.push(rod(on(-H + 0.02, k + (r() - 0.5) * 0.05, 0.065), on(H - 0.02, k + (r() - 0.5) * 0.05, 0.065), stick, 0.7, 0.85));
      }
      inner.add(mesh(gather(wood), frame));
      if (t.thatch) {
        const cards = [], down = new THREE.Vector3(foot * s - px, low(foot * s, 0) - ridge(0), 0).normalize(), out = new THREE.Vector3(-down.y * s, down.x * s, 0).normalize();
        const x = new THREE.Vector3(), y = new THREE.Vector3(), n = new THREE.Vector3();
        for (let row = 0; row < t.thatch; row++) {
          const across = Math.ceil(t.span / 0.17);
          for (let layer = 0; layer < 2; layer++) for (let i = 0; i <= across; i++) {
            const k = 1 - (row + 0.62 + layer * 0.35 + (r() - 0.5) * 0.35) / 8.2, z = lerp(-H + 0.04, H - 0.04, clamp((i + (r() - 0.5) * 0.9) / across, 0, 1)), long = 0.55 + r() * 0.42, lift = 0.07 + layer * 0.05 + r() * 0.11;
            x.copy(down); x.z = (r() - 0.5) * 1.1; x.addScaledVector(out, 0.02 + r() * 0.26).normalize();          // tips hang down and stand off a little
            n.copy(out); n.z += (r() - 0.5) * 0.5; y.crossVectors(n, x).normalize(); n.crossVectors(x, y);
            const at = on(z, k, lift), size = long;
            cards.push({ geo: boughs[Math.floor(r() * 3)], shade: 0.72 + r() * 0.6 + layer * 0.15, matrix: new THREE.Matrix4().makeBasis(x.clone().multiplyScalar(size), y.clone().multiplyScalar(size * 0.95), n).setPosition(at[0], Math.max(at[1], low(at[0], z) + 0.05), at[2]) });
          }
        }
        // Lit mostly from above, like the living branches, so the wall never turns into a black hole on its shaded side.
        const wall = gather(cards), q = wall.attributes.normal;
        for (let i = 0; i < q.count; i++) { n.fromBufferAttribute(q, i).multiplyScalar(0.55); n.y += 0.75; n.normalize(); q.setXYZ(i, n.x, n.y, n.z); }
        const o = mesh(wall, dry(boughMat)); o.userData.rim = true; inner.add(o);
      }
      // Moss packed on in rows from the ground up, and mud smeared over that, thin and ragged along its upper edge.
      const coat = (n, lift, lumps, m, ragged, seed, fine) => {
        if (!n) return; const nu = Math.round(t.span * 9), nv = Math.max(4, Math.round(n * 5)), geo = new THREE.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position, uv = geo.attributes.uv, col = [], top = n / 4;
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i) * 2, v = 0.5 - p.getY(i), z = u * (H + 0.06), wave = 0.05 * Math.sin(z * 5.1 + seed) + 0.035 * Math.sin(z * 12.7 + seed * 2), k = lerp(Math.max(-0.02, 1 - top + (top < 1 ? wave * ragged : 0)), 1.03, v), edge = Math.min(1, v * 6, (1 - Math.abs(u)) * 7), bump = lumps * (Math.sin(z * 7.3 + seed) * Math.sin(k * 11 + seed) + 0.6 * Math.sin(z * 17 + k * 9)) + (r() - 0.5) * lumps, q = on(z, k, lift * (0.35 + 0.65 * edge) + bump * edge);
          p.setXYZ(i, q[0], Math.max(q[1], low(q[0], z) + 0.01), z); uv.setXY(i, z * fine, k * 2.2 * fine); const c = 0.82 + r() * 0.3 + bump * 3; col.push(c, c, c);
        }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); const N = geo.attributes.normal; if (N.getY(Math.floor(N.count / 2)) < 0) { const I = geo.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; geo.computeVertexNormals(); }
        for (let i = 0; i < N.count; i++) { const a = N.getX(i) * 0.7, b = Math.max(0.1, N.getY(i)) + 0.45, c = N.getZ(i) * 0.7, l = Math.hypot(a, b, c); N.setXYZ(i, a / l, b / l, c / l); }
        geo.userData.own = true; inner.add(mesh(geo, m));
      };
      coat(t.moss, 0.24, 0.02, mossMat, 1, 1.3, 0.55); coat(t.mud, 0.275, 0.012, mudMat, 1.6, 4.1, 0.26);
    },
    // A dark hole with the soil thrown up around it.
    pit(t, g, r) {
      g.add(bare(0.8, t));
      const R = 0.26 + t.depth * 0.07, turn = r() * 9, hole = mesh(uneven(new THREE.CircleGeometry(R, 28).rotateX(-Math.PI / 2), () => turn), t.seep ? wetPit : darkPit, false); hole.position.y = 0.05; hole.renderOrder = 2; g.add(hole);
      const lip = mesh(uneven(new THREE.RingGeometry(R * 0.96, R * 1.2, 28).rotateX(-Math.PI / 2), () => turn), rimPit, false); lip.position.y = 0.055; lip.renderOrder = 2; g.add(lip);
      for (let i = 0; i < 4 + t.depth * 5; i++) { const a = 0.5 + r() * 2.4, d = R + 0.16 + r() * 0.24, s = mesh(pebble[i % 3], clod); s.scale.set(0.07 + r() * 0.07, 0.05 + r() * 0.03 * t.depth, 0.07 + r() * 0.06); s.position.set(Math.cos(a) * d, 0.05, Math.sin(a) * d); g.add(s); }
    },
    trap(t, g, r) {
      if (camp.trap(t, g, r)) return;
      const inner = new THREE.Group(); inner.rotation.y = t.rot || 0; g.add(inner);
      if (t.trap === 'snare') {
        for (const s of [-1, 1]) inner.add(pole([s * 0.2, -0.05, 0], [s * 0.18, 0.5, 0], stick, bark, 0.7));
        inner.add(pole([-0.26, 0.47, 0], [0.26, 0.49, 0], stick, bark, 0.6));
        const loop = mesh(new THREE.TorusGeometry(0.1, 0.008, 5, 16), rope); loop.position.y = t.broken ? 0.09 : 0.24; if (t.broken) loop.scale.set(0.5, 0.6, 1); inner.add(loop, pole([0, 0.34, 0], [0, 0.48, 0], unit, rope, 0.007));
      } else if (t.trap === 'deadfall') {
        const slab = mesh(pebble[0], stone); slab.scale.set(0.34, 0.09, 0.28); slab.position.set(0, t.n ? 0.08 : 0.2, 0); slab.rotation.z = t.n ? 0 : 0.5; inner.add(slab);
        if (!t.n) inner.add(pole([0.2, 0, 0], [0.17, 0.32, 0], stick, bark, 0.7));
      } else if (t.trap === 'basket') {
        for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; inner.add(pole([Math.cos(a) * 0.24, 0.26 + Math.sin(a) * 0.2, -0.45], [Math.cos(a) * 0.06, 0.24 + Math.sin(a) * 0.05, 0.5], thin, bark, 1.7)); }
        for (const [z, k] of [[-0.42, 0.24], [-0.1, 0.18], [0.22, 0.12]]) { const h = mesh(new THREE.TorusGeometry(k, 0.012, 5, 16), rope); h.position.set(0, 0.25, z); h.scale.y = 0.85; inner.add(h); }
      } else {
        for (const s of [-1, 1]) inner.add(pole([s * 1.1, -0.2, 0], [s * 1.1, 0.75, 0], stick, bark, 1));
        const cords = [rod([-1.1, 0.6, 0], [1.1, 0.6, 0], unit, 0.012)];
        for (let i = 0; i < 13; i++) { const x = -1.1 + i * 2.2 / 13; cords.push(rod([x, 0.6, 0], [x + 0.34, 0.05, 0], unit, 0.006), rod([x + 0.34, 0.6, 0], [x, 0.05, 0], unit, 0.006)); }
        inner.add(mesh(gather(cords), rope));
        for (let i = 0; i < 5; i++) { const f = mesh(pebble[i % 3], stone); f.scale.setScalar(0.07); f.position.set(-0.9 + i * 0.45, 0.6, 0); inner.add(f); }
      }
    },
    // Blocks of packed snow, waist high, set across the wind.
    snowwall(t, g, r) {
      for (const [row, n] of [[0, 6], [1, 5], [2, 4]]) if (row < t.h * 3) for (let i = 0; i < n; i++) { const q = mesh(pebble[(i + row) % 3], packedSnow); q.scale.set(0.3, 0.21, 0.27); q.position.set((i - (n - 1) / 2) * 0.46 + (r() - 0.5) * 0.06, 0.12 + row * 0.27, (r() - 0.5) * 0.07); q.rotation.y = r() * 6; g.add(q); }
      g.rotation.y = t.rot;
    },
    // Dark water where he broke the ice, with the pieces lying round it.
    icehole(t, g, r) {
      const turn = r() * 9, R = t.r || 0.34, hole = mesh(uneven(new THREE.CircleGeometry(R, 26).rotateX(-Math.PI / 2), () => turn), openWater, false), rim = mesh(uneven(new THREE.RingGeometry(R * 0.94, R * 1.22, 26).rotateX(-Math.PI / 2), () => turn), paleIce, false);
      rim.position.y = 0.022; hole.position.y = 0.026; rim.renderOrder = hole.renderOrder = 3; g.add(rim, hole);
      for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + r() * 0.4, d = R * 1.12 + r() * 0.24, s = 0.05 + r() * 0.07, o = mesh(shard, paleIce, false); o.scale.set(s, 0.03 + r() * 0.035, s * (0.6 + r() * 0.5)); o.rotation.set((r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6); o.position.set(Math.cos(a) * d, 0.035, Math.sin(a) * d); g.add(o); }
      for (let i = 0; i < 4; i++) { const a = r() * 6.283, d = R * 0.6 * r(), s = 0.05 + r() * 0.05, o = mesh(shard, paleIce, false); o.scale.set(s, 0.012, s * 0.7); o.rotation.y = r() * 6; o.position.set(Math.cos(a) * d, 0.034, Math.sin(a) * d); o.renderOrder = 4; g.add(o); }
    },
    cairn(t, g, r) {
      for (const [n, d, y, k] of [[4, 0.17, 0.08, 0.17], [3, 0.1, 0.27, 0.15], [1, 0, 0.43, 0.14], [1, 0, 0.57, 0.1]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + y * 9, q = mesh(pebble[(i + n) % 3], stone); q.scale.set(k, k * 0.72, k * 0.95); q.rotation.y = r() * 6; q.position.set(Math.cos(a) * d, y, Math.sin(a) * d); g.add(q); }
    },
    post(t, g, r) {
      const lean = (r() - 0.5) * 0.06;
      g.add(disc(0.34));
      if (t.fork) {          // cut above a fork: the trunk goes on a little to one side, and an arm to the other. The pole lies between them
        const i = new THREE.Group(); i.rotation.y = t.turn || 0; g.add(i);
        i.add(mesh(gather([rod([0, -0.1, 0], [0.05, 1.78, 0], stick, 2.5), rod([0.05, 1.7, 0], [-0.1, 2.2, 0.01], stick, 1.75), rod([0.045, 1.7, 0], [0.27, 2.14, -0.01], stick, 1.6)]), green));
        for (const [x, y, q] of [[-0.1, 2.2, 0.29], [0.27, 2.14, -0.47]]) { const c = mesh(new THREE.CircleGeometry(0.04, 10).rotateX(-Math.PI / 2), end); c.position.set(x, y + 0.004, 0); c.rotation.z = q; i.add(c); }
      } else g.add(pole([0, -0.1, 0], [lean, 2.3, lean * 0.5], stick, green, 2.3));
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(), q = mesh(pebble[i % 3], stone); q.scale.setScalar(0.07 + r() * 0.03); q.position.set(Math.cos(a) * 0.13, 0.015, Math.sin(a) * 0.13); g.add(q); }
    },
    trunk(t, g, r) {
      const L = lengthOf(t), R = thickOf(t), tree = layTree(view.M[t.kind + (t.variant || 0)], t), m = t.kind === 'char' ? burnt : t.kind === 'snag' ? dead : t.kind === 'birch' ? birch : green;
      B.stump(t, g, r);
      if (tree) { const at = lies(view.g.world, t); tree.quaternion.setFromAxisAngle(axisOf(t), at.over); tree.position.set(Math.sin(t.rot) * at.out, at.up, Math.cos(t.rot) * at.out); g.add(tree); if (tree.userData.whole) return; }
      const inner = new THREE.Group(); inner.rotation.y = t.rot - Math.PI / 2; g.add(inner);
      const on = lie(view.g.world, t, L); inner.rotation.z = on.tilt; inner.position.y = on.lift + 0.02;
      const o = mesh(logGeo(L, R, 5, tree ? 0 : t.limbs * 5), m), e = mesh(endGeo(L, R), end); o.position.x = e.position.x = L / 2 + 0.5; inner.add(o, e);
    },
    stump(t, g) {
      if (STYLE.calm) {                      // roots spreading into the ground, a trunk that is not quite round, and a slanting cut with a rim of bark
        const s = 0.18 * (t.scale || 1), n = 18, k = rng(Math.floor(Math.abs(t.x * 71 + t.z * 37)) + 3), off = k() * 6, R = a => 1 + 0.05 * Math.sin(a * 2 + off) + 0.03 * Math.sin(a * 5 + off * 2), root = a => Math.max(0, Math.sin(a * 2 + off)) ** 2, cut = (x, z) => 0.22 * (x * Math.cos(off) + z * Math.sin(off)) + 0.30 * Math.max(0, x * Math.sin(off) - z * Math.cos(off) - s * 0.25), P = [], U = [], I = [], C = [];
        [[1.30, -0.05], [1.14, 0.05], [1.03, 0.14], [1.0, 0.24], [0.98, 0.305], [0.90, 0.312]].forEach(([w, y], j) => { for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, m = s * R(a) * (w + (j < 2 ? root(a) * (j ? 0.22 : 0.62) : 0)), px = Math.cos(a) * m, pz = Math.sin(a) * m; P.push(px, y - (j > 1 ? cut(px, pz) * Math.min(1, (j - 1) / 3) : 0), pz); U.push(i / n * 1.5, y * 1.6); const c = (t.kind === 'birch' ? 0.20 : 0.40) + Math.min(j, 3) * (t.kind === 'birch' ? 0.09 : 0.12); C.push(c, c, c); if (j && i < n) { const q = j * (n + 1) + i, p = q - n - 1; I.push(p, q, p + 1, p + 1, q, q + 1); } } });
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I); geo.computeVertexNormals();
        const top = new THREE.CircleGeometry(s * 0.93, n).rotateX(-Math.PI / 2), p = top.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setX(i, p.getX(i) * R(a)); p.setZ(i, p.getZ(i) * R(a)); p.setY(i, -cut(p.getX(i), p.getZ(i))); } top.computeVertexNormals();
        const c = mesh(top, end); c.position.y = 0.313; g.add(mesh(geo, t.kind === 'char' ? burnt : t.kind === 'snag' ? bark : t.kind === 'birch' ? birch : green), c); return;
      }
      const s = 0.17 * (t.scale || 1), o = mesh(new THREE.CylinderGeometry(s, s * 1.25, 0.34, 9), t.kind === 'char' ? burnt : t.kind === 'snag' ? bark : t.kind === 'birch' ? birch : green), c = mesh(new THREE.CircleGeometry(s, 9).rotateX(-Math.PI / 2), end); o.position.y = 0.14; c.position.y = 0.312; g.add(o, c);
    },
    // The pack set down, showing only what is really on it.
    pack(t, g, r, light = packLights[t.id] ||= newLight()) {
      const pack = drawPack(view.art.pack, light); pack.show({ straps_worn: false, straps_loose: true, ...packShows(t.items) });
      pack.group.rotation.y = t.rot || 0; g.add(pack.group); g.userData.light = light;
      if (t.items.some(s => s.id === 'axe')) { const a = model('axe'); a.position.set(0.24, 0, -0.03); g.add(a); }
    },
    carcass(t, g) { g.add(carcass(t)); },
    pile(t, g, r) {
      if (t.stack) return woodStack(t, g, r);
      // Wood just put down lies as it fell. It is only neat once he has started a wood pile.
      const toss = (spread, y) => { const a = r() * 6.28, d = spread * Math.sqrt(r()); return new THREE.Matrix4().makeRotationY(r() * 6.28).setPosition(Math.sin(a) * d, y, Math.cos(a) * d); };
      let lift = 0; const bits = [];                             // small things share one mesh
      // A big mixed pile spreads out: moss in the middle, and each other kind of thing beside it.
      const bulk = t.items.filter(s => ['debris', 'sticks', 'boughs', 'stone', 'pole', 'twigs', 'split', 'round', 'thinlog'].includes(s.id)), wideOut = bulk.length > 2 && bulk.some(s => s.id === 'debris'), whole = g; let side = 0;
      for (const s of t.items) {
        const n = Math.min(s.n, 9);
        if (wideOut) { g = new THREE.Group(); whole.add(g); if (s.id !== 'debris' && bulk.includes(s)) { const a = (t.x * 7 + t.z) % 6.28 + side++ * 1.26; g.position.set(Math.sin(a) * 0.82, 0, Math.cos(a) * 0.82); g.rotation.y = a + 1.57; } }
        if (s.id === 'round') for (let i = 0; i < n; i++) { const w = new THREE.Group(), o = mesh(logGeo(1.15, 0.12, i), bark), e = mesh(endGeo(1.15, 0.12), end); w.add(o, e); const up = Math.floor(i / 3); w.rotation.y = (r() - 0.5) * 0.5 + up * 0.7; w.position.set((r() - 0.5) * 0.25, 0.12 + up * 0.22, ((i % 3) - 1) * (0.36 - up * 0.06)); g.add(w); }
        else if (s.id === 'thinlog') for (let i = 0; i < n; i++) { const w = new THREE.Group(), up = Math.floor(i / 5); w.add(mesh(logGeo(1.15, 0.065, i), bark), mesh(endGeo(1.15, 0.065), end)); w.rotation.y = (r() - 0.5) * 0.4 + up * 0.6; w.position.set((r() - 0.5) * 0.2, 0.07 + up * 0.12, ((i % 5) - 2) * 0.17); g.add(w); }
        else if (s.id === 'split') for (let i = 0; i < Math.min(s.n, 24); i++) { const o = mesh(wedge, wood), a = i * 2.4, d = 0.62 * Math.sqrt((i % 12 + 0.4) / 12) * (i < 12 ? 1 : 0.6); o.rotation.set((r() - 0.5) * 0.2, r() * 6.28, Math.PI / 2 + (r() - 0.5) * 0.25); o.position.set(Math.sin(a) * d, 0.06 + Math.floor(i / 12) * 0.1 + r() * 0.03, Math.cos(a) * d); g.add(o); }
        else if (s.id === 'pole') for (let i = 0; i < n; i++) { const z = i * 0.13 - n * 0.06, k = (r() - 0.5) * 0.5; g.add(pole([-1.35 + r() * 0.2, 0.05 + i * 0.012, z - k], [1.35 + r() * 0.2, 0.07 + i * 0.012, z + k], stick, green, 1.8)); }
        else if (s.id === 'debris') {
          // Moss and leaves in soft lumps that lean on each other, with a few loose leaves on top.
          const k = 0.24 + 0.05 * Math.min(6, s.n), lumps = 3 + Math.min(6, s.n);
          for (let i = 0; i < lumps; i++) { const a = i * 2.4, d = i ? k * (0.4 + 0.4 * r()) : 0, w = k * (i ? 0.5 + r() * 0.25 : 0.95), o = mesh(tuft[i % 3], raked[i % 3]); o.position.set(Math.sin(a) * d, -0.04, Math.cos(a) * d); o.rotation.y = r() * 6; o.scale.set(w, w * (i ? 0.5 : 0.7), w); g.add(o); }
          for (let i = 0; i < 6; i++) { const o = clump(i), a = r() * 6.28, d = k * r() * 0.7; o.position.set(Math.sin(a) * d, k * 0.62 * (1 - d / k * 0.5), Math.cos(a) * d); o.rotation.set(-1.4 + r() * 0.4, 0, r() * 6.28); o.scale.setScalar(0.5); g.add(o); }
        }
        else if (s.id === 'boughs') for (let i = 0; i < n * 5; i++) { const o = sprig(i); o.position.set((r() - 0.5) * 0.7, 0.05 + i * 0.014, (r() - 0.5) * 0.7); o.rotation.set(-1.4 + r() * 0.4, 0, r() * 6.28); o.scale.setScalar(0.75); g.add(o); }
        else if (s.id === 'sticks' || s.id === 'twigs') { const fine = s.id === 'twigs', list = []; for (let i = 0; i < Math.min(18, 3 + n * 2); i++) { const k = (fine ? 0.35 : 0.55) + r() * 0.45; list.push({ geo: twiggy[i % 6], shade: 1, matrix: toss(0.5 + 0.05 * n, 0.005 + i * 0.004).scale(new THREE.Vector3(k, fine ? 0.45 : 1, fine ? 0.6 : 1)) }); } g.add(mesh(gather(list), sticksMat)); }
        else if (s.id === 'digstick' || s.id === 'shovel') { g.add(pole([-0.5, 0.05, 0.3], [0.5, 0.07, 0.36], stick, wood, 1)); if (s.id === 'shovel') { const o = mesh(new THREE.BoxGeometry(0.34, 0.03, 0.2), wood); o.position.set(0.62, 0.07, 0.37); g.add(o); } }
        else if (s.id === 'mud') for (let i = 0; i < 2 + n; i++) { const o = mesh(pebble[i % 3], clod), a = i * 2.4, d = i ? 0.14 + 0.03 * i : 0; o.scale.set(0.2 - 0.01 * i, 0.12, 0.18); o.position.set(Math.sin(a) * d, 0.03, Math.cos(a) * d); g.add(o); }
        else if (s.id === 'stone') for (let i = 0; i < n; i++) { const o = mesh(pebble[i % 3], stone); o.scale.setScalar(0.11); o.position.set((r() - 0.5) * 0.5, 0.03, (r() - 0.5) * 0.5); g.add(o); }
        else if (small[s.id]) { const x = (r() - 0.5) * 0.4, z = (r() - 0.5) * 0.4, turn = new THREE.Matrix4().makeRotationY(r() * 3).setPosition(x, lift, z); bits.push(...small[s.id](n, r, s).map(b => ({ ...b, matrix: turn.clone().multiply(b.matrix) }))); lift += 0.02; }
        else { const file = { axe: 'axe', pot: 'pot', bag: 'bedroll' }[s.id], o = file ? model(file) : mesh(new THREE.BoxGeometry(0.3, 0.12, 0.2), s.id === 'bark' || s.id === 'barkpot' ? birchFlat : cloth); if (file === 'axe') o.rotation.z = -1.5; o.position.set((r() - 0.5) * 0.4, 0.07 + lift, (r() - 0.5) * 0.4); o.rotation.y = r() * 3; lift += 0.05; g.add(o); }
      }
      if (bits.length) whole.add(mesh(gather(bits), plain));
    },
  };
  // Two rails, four uprights, and the wood laid in rows between them: logs at the bottom, then split wood, sticks and poles.
  const woodStack = (t, g, r) => {
    const i = new THREE.Group(); i.rotation.y = t.rot || 0; g.add(i); g.add(bare(0.75, t));
    const wood_ = [], Z = 0.56; let y = 0.11;
    for (const x of [-0.36, 0.36]) { wood_.push(rod([x, 0.05, -Z - 0.1], [x, 0.05, Z + 0.1], stick, 2.2, 0.85)); for (const s of [-1, 1]) wood_.push(rod([x, -0.1, s * (Z + 0.05)], [x + (r() - 0.5) * 0.05, 1.0 + r() * 0.08, s * (Z + 0.08)], stick, 1.3, 0.8 + r() * 0.2)); }
    i.add(mesh(gather(wood_), bark));
    const n = id => t.items.filter(s => s.id === id).reduce((k, s) => k + s.n, 0), rounds = Math.min(16, n('round')), thins = Math.min(24, n('thinlog')), split = Math.min(48, n('split')), bundles = Math.min(6, n('sticks') + n('twigs')), poles = Math.min(6, n('pole'));
    for (let k = 0; k < rounds; k++) { const w = new THREE.Group(); w.add(mesh(logGeo(1.15, 0.12, k), bark), mesh(endGeo(1.15, 0.12), end)); w.position.set((r() - 0.5) * 0.06, y + 0.12 + Math.floor(k / 4) * 0.225, (k % 4 - 1.5) * 0.262); i.add(w); }
    y += Math.ceil(rounds / 4) * 0.225;
    for (let k = 0; k < thins; k++) { const w = new THREE.Group(); w.add(mesh(logGeo(1.15, 0.065, k), bark), mesh(endGeo(1.15, 0.065), end)); w.position.set((r() - 0.5) * 0.06, y + 0.065 + Math.floor(k / 8) * 0.125, (k % 8 - 3.5) * 0.134); i.add(w); }
    y += Math.ceil(thins / 8) * 0.125;
    for (let k = 0; k < split; k++) { const o = mesh(wedge, wood); o.rotation.set(0, 0, Math.PI / 2); o.rotateY(r() * 6); o.position.set((k % 2 ? 0.24 : -0.24) + (r() - 0.5) * 0.03, y + 0.07 + Math.floor(k / 16) * 0.115, ((k >> 1) % 8 - 3.5) * 0.135); i.add(o); }
    y += Math.ceil(split / 16) * 0.115;
    const thinOnes = []; for (let k = 0; k < bundles * 9; k++) { const z = (r() - 0.5) * 0.95, h = y + 0.03 + r() * 0.035 * bundles; thinOnes.push(rod([-0.42 - r() * 0.1, h, z], [0.42 + r() * 0.1, h + 0.01, z + (r() - 0.5) * 0.12], stick, 0.8, 0.8 + r() * 0.35)); }
    if (thinOnes.length) i.add(mesh(gather(thinOnes), bark)); y += bundles * 0.03;
    for (let k = 0; k < poles; k++) i.add(pole([-1.3, y + 0.06, (k - 2.5) * 0.13], [1.4, y + 0.08, (k - 2.5) * 0.13], stick, green, 1.7));
  };
  return {
    fadeRoofs,
    build(t, light) {
      const g = new THREE.Group(), r = rng(parseInt(t.id.slice(1), 10) * 7919);
      if (B[t.type]) B[t.type](t, g, r, light);
      if (t.type !== 'pack') join(g);
      for (const o of g.userData.hang || []) g.add(o);          // each garment keeps its own mesh, so the wind can move it
      return g;
    },
  };
}
