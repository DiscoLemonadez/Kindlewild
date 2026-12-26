// Small living things and things on the wind: leaves, sparks, breath, birds, a squirrel, insects over the water.
// Only for the eye. None of it can be hunted or picked up, and animals show only where he can see them.
import { autumnBy, greenBy } from './season.js';
import * as THREE from 'three';
import { STYLE } from './style.js';
import { KINDS, tall } from './world.js';
import { coreF } from './body.js';
import { clamp, lerp, smooth } from './rng.js';

const R = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const flat = (pts, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };

export class Alive {
  constructor(view) {
    this.v = view; const s = view.scene;
    // Leaves: one small folded shape, drawn many times.
    this.leaves = Array.from({ length: 54 }, () => ({ life: 0 }));
    this.leafMesh = new THREE.InstancedMesh(flat([0, 0, -0.075, 0.042, 0.014, 0, 0, 0, 0.075, -0.042, 0.014, 0], [0, 1, 2, 0, 2, 3]), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 54);
    this.leafMesh.setColorAt(0, C.set(0xffffff)); this.leafMesh.frustumCulled = false; this.leafMesh.count = 0; s.add(this.leafMesh);
    // Sparks and insects are points of light.
    this.sparks = this.points(48, 0xffa040, THREE.AdditiveBlending); this.bugs = this.points(46, 0xfff0c8, THREE.NormalBlending);
    this.spark = Array.from({ length: 48 }, () => ({ life: 0 }));
    this.bug = Array.from({ length: 46 }, () => ({ a: R(6.3), b: R(6.3), r: R(0.2, 1.7), h: R(0.15, 1), s: R(0.6, 1.8) }));
    this.breaths = Array.from({ length: 7 }, () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: view.puff, transparent: true, opacity: 0, depthWrite: false })); o.visible = false; o.renderOrder = 8; s.add(o); return { o, life: 0 }; });
    // Birds: a body and two wings that beat.
    const dark = this.dark = new THREE.MeshLambertMaterial({ color: 0x2c2824, side: THREE.DoubleSide, transparent: true }), body = new THREE.SphereGeometry(0.06, 6, 5).scale(0.8, 0.75, 2.1), wing = flat([0, 0, 0.09, 0.27, 0, -0.03, 0, 0, -0.07, 0.16, 0, 0.07], [0, 3, 2, 3, 1, 2]);
    this.birds = Array.from({ length: 8 }, () => { const g = new THREE.Group(), l = new THREE.Mesh(wing, dark), r = new THREE.Mesh(wing, dark); r.scale.x = -1; g.add(new THREE.Mesh(body, dark), l, r); g.traverse(o => (o.castShadow = o.isMesh)); g.visible = false; s.add(g); return { g, l, r, life: 0 }; });
    // A red squirrel.
    const fur = this.fur = new THREE.MeshLambertMaterial({ color: 0x5c3219 }), sq = this.squirrel = { g: new THREE.Group(), on: false }, ball = new THREE.SphereGeometry(1, 8, 6), add = (x, y, z, a, b, c) => { const m = new THREE.Mesh(ball, fur); m.position.set(x, y, z); m.scale.set(a, b, c); m.castShadow = true; sq.g.add(m); return m; };
    add(0, 0.075, 0, 0.055, 0.06, 0.11); add(0, 0.12, 0.12, 0.042, 0.042, 0.055); sq.tail = add(0, 0.14, -0.15, 0.045, 0.11, 0.05); sq.g.visible = false; sq.g.scale.setScalar(1.25); s.add(sq.g);
    this.forget();
  }
  points(n, color, blending) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n), 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(color) }, uS: { value: 3 } }, transparent: true, depthWrite: false, blending,
      vertexShader: 'attribute float aGlow; uniform float uS; varying float vG; void main(){ vG = aGlow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uS; }',
      fragmentShader: 'uniform vec3 uC; varying float vG; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uC, vG * (1.0 - smoothstep(0.35, 1.0, d))); }' }));
    m.frustumCulled = false; m.renderOrder = 8; this.v.scene.add(m); return m;
  }
  forget() { this.birdWait = R(25, 70); this.sqWait = R(35, 90); this.breathWait = 1; this.water = null; this.waterWait = 0; for (const b of this.birds) { b.life = 0; b.g.visible = false; } this.squirrel.on = this.squirrel.g.visible = false; for (const l of [...this.leaves, ...this.spark, ...this.breaths]) l.life = 0; for (const b of this.breaths) b.o.visible = false; }
  // Two trees close enough together for a dash, both in view.
  tree(from, near, far, x = this.v.g.p.x, z = this.v.g.p.z) { const list = (this.v.shownTrees || []).filter(o => { const d = Math.hypot(o.x - x, o.z - z); return o !== from && !o.gone && KINDS[o.kind].tree && o.kind !== 'sapling' && d > near && d < far && this.v.sight.seen(o.x, o.z) > 0.45; }); return list[Math.floor(R(list.length))]; }

  frame(dt, windX, windZ, gust) {
    const v = this.v, g = v.g, p = g.p, env = g.env, w = env.weather, ground = (x, z) => v.groundAt(x, z), day = env.light, px = v.r.domElement.width / v.zoom;
    if (g.asleep) dt = Math.min(dt, 0.05);
    // ---- leaves ----
    const blow = w.wind * (0.6 + gust * 0.8), rate = clamp((blow - 1.2) * 0.75, 0.12, 9) * (0.6 + autumnBy(g.t)) * (1 - 0.9 * greenBy(g.t)) * (1 - 0.6 * smooth(0.2, 0.8, w.rain)) * (0.06 + 0.94 * smooth(0, 0.35, (g.season || { leaves: 1 }).leaves)) * (1 - 0.8 * smooth(0, 0.08, (g.season || { snow: 0 }).snow));      // bare trees have nothing left to drop
    this.due = Math.min(5, (this.due || 0) + dt * rate); let n = 0;
    for (const l of this.leaves) {
      if (l.life <= 0) {
        if (this.due < 1) continue; this.due--;
        const a = R(-0.62, 0.62) * v.zoom, b = R(-0.55, 0.45) * v.zoom; Object.assign(l, { x: v.focus.x + v.right.x * a - windX * 7 + v.back.x * b, z: v.focus.z + v.right.z * a - windZ * 7 + v.back.z * b, life: 9, max: 9, spin: R(6.3), turn: R(-3, 3), size: R(0.8, 1.5), tint: Math.random(), rest: 0 }); l.y = ground(l.x, l.z) + R(1, 7);
      }
      const g0 = ground(l.x, l.z) + 0.03; l.life -= dt;
      if (l.y > g0 + 0.02 && !l.rest) { const lift = Math.sin(l.life * 2.3 + l.spin) * 0.5; l.x += (windX * blow * 0.42 + Math.sin(l.life * 3 + l.tint * 9) * 0.5) * dt; l.z += (windZ * blow * 0.42 + Math.cos(l.life * 2.6 + l.tint * 9) * 0.5) * dt; l.y = Math.max(g0, l.y - (0.75 - lift * (0.4 + gust)) * dt); l.spin += l.turn * dt; } else if (!l.rest) { l.rest = 1; l.life = Math.min(l.life, 3); }
      const k = l.size * clamp(l.life / 1.2, 0, 1) * clamp((l.max - l.life) / 0.6, 0, 1); if (k <= 0) continue;
      M.compose(P.set(l.x, l.y, l.z), Q.setFromEuler(E.set(l.rest ? 0 : Math.sin(l.life * 4 + l.spin) * 0.9, l.spin, l.rest ? 0.1 : Math.cos(l.life * 3.1) * 0.8)), S.setScalar(k * (STYLE.calm ? 0.72 : 1)));
      this.leafMesh.setMatrixAt(n, M); this.leafMesh.setColorAt(n++, STYLE.calm ? C.setRGB(lerp(0.14, 0.30, l.tint), lerp(0.09, 0.19, l.tint), 0.045) : C.setRGB(lerp(0.3, 0.62, l.tint), lerp(0.25, 0.36, l.tint), 0.06));
    }
    this.leafMesh.count = n; this.leafMesh.instanceMatrix.needsUpdate = true; this.leafMesh.instanceColor.needsUpdate = true;

    // ---- sparks ----
    const at = this.sparks.geometry.attributes.position.array, lit = this.sparks.geometry.attributes.aGlow.array;
    for (const { t, group } of v.thingMeshes.values()) if (t.type === 'fire' && t.fire.heat > 1.2 && Math.random() < dt * Math.min(7, 0.5 + t.fire.heat * 0.28 + blow * 0.35)) {
      for (let k = Math.random() < 0.12 ? 5 : 1; k > 0; k--) { const s = this.spark.find(q => q.life <= 0); if (s) Object.assign(s, { x: t.x + R(-0.18, 0.18), y: group.position.y + R(0.3, 0.7), z: t.z + R(-0.18, 0.18), up: R(1.1, 2.3), life: R(0.8, 2.1), ph: R(6) }); }
    }
    this.spark.forEach((s, i) => { if (s.life > 0) { s.life -= dt; s.y += s.up * dt; s.up *= 1 - dt * 0.35; s.x += (windX * blow * 0.3 + Math.sin(s.life * 7 + s.ph) * 0.35) * dt; s.z += (windZ * blow * 0.3 + Math.cos(s.life * 6 + s.ph) * 0.35) * dt; at.set([s.x, s.y, s.z], i * 3); } lit[i] = s.life > 0 ? Math.min(1, s.life * 1.6) * (0.65 + 0.35 * Math.sin(s.life * 23)) : 0; });
    this.sparks.material.uniforms.uS.value = Math.max(1.8, px * 0.045); this.sparks.material.uniforms.uC.value.setRGB(3.2, 1.25, 0.3).multiplyScalar(lerp(1, 0.7, day));
    this.sparks.geometry.attributes.position.needsUpdate = this.sparks.geometry.attributes.aGlow.needsUpdate = true;

    // ---- his breath, once it is cool enough to show ----
    const cold = smooth(9, 1, env.temp), f = v.person;
    if ((this.breathWait -= dt) < 0) { this.breathWait = g.moving > 2.1 ? 1.5 : g.moving || g.current ? 2.1 : 3.3; const b = cold > 0.02 && !g.lying && this.breaths.find(q => q.life <= 0);
      if (b) { f.head.getWorldPosition(P); const a = p.dir + (v.neck || 0) * 0.9; b.o.position.set(P.x + Math.sin(a) * 0.2, P.y + 0.1, P.z + Math.cos(a) * 0.2); b.vx = Math.sin(a) * 0.4; b.vz = Math.cos(a) * 0.4; b.life = b.max = 1.7; b.k = cold; b.o.visible = true; } }
    for (const b of this.breaths) if (b.life > 0) { b.life -= dt; const u = 1 - b.life / b.max; b.o.position.x += (b.vx * (1 - u) + windX * env.wind * 0.12) * dt; b.o.position.z += (b.vz * (1 - u) + windZ * env.wind * 0.12) * dt; b.o.position.y += 0.2 * dt; b.o.scale.setScalar(0.14 + u * 0.5); b.o.material.opacity = 0.4 * b.k * Math.sin(Math.PI * Math.min(1, u + 0.12)); b.o.material.color.setScalar(0.16 + 0.75 * day + (env.fire > 5 ? 0.2 : 0)); if (b.life <= 0) b.o.visible = false; }

    // ---- birds ----
    const loud = g.moving > 3.2 || (g.current && g.current.phase === 'work' && g.current.sound === 'chop'), fine = day > 0.35 && w.rain < 0.15 && !g.asleep;
    if (fine) this.birdWait -= dt * (loud ? 2.5 : g.moving ? 1 : 0.25);
    if (this.birdWait < 0 && fine && (g.moving || loud)) { const t = this.tree(null, 6, 17); this.birdWait = t ? R(70, 170) : 4; if (t) this.burst(t); }
    for (const b of this.birds) if (b.life > 0) {
      b.life -= dt; b.wait -= dt; if (b.wait > 0) continue; b.g.visible = true;
      const u = b.max - b.life; b.dir += b.bend * dt; const v0 = 4.5 + Math.min(3, u * 2); b.x += Math.sin(b.dir) * v0 * dt; b.z += Math.cos(b.dir) * v0 * dt; b.y += (b.climb * Math.exp(-u * 0.5) + 0.35) * dt;
      b.g.position.set(b.x, b.y, b.z); b.g.rotation.set(-0.25 * Math.exp(-u), b.dir, 0); const flap = Math.sin(u * 27 + b.ph) * 0.85 + 0.15; b.l.rotation.z = flap; b.r.rotation.z = -flap; b.g.scale.setScalar(clamp(b.life / 0.8, 0, 1) * b.size);
      if (b.life <= 0) b.g.visible = false;
    }

    // ---- the squirrel ----
    const q = this.squirrel; if (!q.on && fine && !g.beasts) this.sqWait -= dt;      // real ones live in animals.js now
    if (!q.on && this.sqWait < 0) { const a = this.tree(null, 5, 14), b = a && this.tree(a, 2.5, 9, a.x, a.z); this.sqWait = b ? R(80, 200) : 5; if (b) this.dash(a, b); }
    if (q.on) this.scurry(q, dt, ground);

    // ---- insects over quiet water, in the evening ----
    if ((this.waterWait -= dt) < 0) { this.waterWait = 2.5; const here = this.water && Math.hypot(this.water.x - p.x, this.water.z - p.z) < 22; if (!here) { this.water = null; if (g._cover.bank < 20) for (let i = 0; i < 40 && !this.water; i++) { const a = R(6.3), d = R(3, 18), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (g.world.bank(x, z) < -0.7) { this.water = { x, z }; } } } }
    const evening = smooth(17.5, 19, g.hour) * (1 - smooth(22, 23, g.hour)) * (1 - smooth(3, 7, w.wind)) * smooth(5, 9, w.temp) * (1 - smooth(0.03, 0.2, w.rain));
    this.swarm = (this.swarm || 0) + ((this.water && !g.asleep ? evening : 0) - (this.swarm || 0)) * (1 - Math.exp(-dt * 0.8));
    this.bugs.visible = this.swarm > 0.01;
    if (this.water) this.swarmAt = this.water;
    if (this.bugs.visible && this.swarmAt) {
      const a = this.bugs.geometry.attributes.position.array, l = this.bugs.geometry.attributes.aGlow.array, T = v.time;
      this.bug.forEach((b, i) => { const s = b.s * T; a.set([this.swarmAt.x + Math.sin(b.a + s) * b.r * 1.7 + Math.sin(s * 3.1 + b.b) * 0.25, 0.1 + b.h + Math.sin(s * 2.3 + b.a) * 0.22, this.swarmAt.z + Math.cos(b.b + s * 0.8) * b.r * 1.7 + Math.cos(s * 2.7 + b.a) * 0.25], i * 3); l[i] = this.swarm * (0.45 + 0.35 * Math.sin(s * 9 + b.b)); });
      this.bugs.geometry.attributes.position.needsUpdate = this.bugs.geometry.attributes.aGlow.needsUpdate = true; this.bugs.material.uniforms.uS.value = Math.max(1.6, px * 0.032); this.bugs.material.uniforms.uC.value.copy(v.sun.color).multiplyScalar(0.25 + 0.75 * day);
    }
  }
  // A few birds go up out of a tree, away from him.
  burst(t) {
    const p = this.v.g.p, away = Math.atan2(t.x - p.x, t.z - p.z), many = 4 + Math.floor(R(5)); let k = 0;
    for (const b of this.birds) if (k++ < many) Object.assign(b, { x: t.x + R(-0.7, 0.7), z: t.z + R(-0.7, 0.7), y: t.y + tall(t) * R(0.35, 0.75), dir: away + R(-0.7, 0.7), bend: R(-0.25, 0.25), climb: R(2, 3.6), ph: R(6), size: R(0.95, 1.35), wait: R(0.5), life: 5, max: 5 });
    this.v.onBirds && this.v.onBirds();
  }
  dash(a, b) { const q = this.squirrel, way = Math.atan2(b.x - a.x, b.z - a.z), side = o => KINDS[o.kind].solid * o.scale * 0.75 + 0.05; Object.assign(q, { on: true, a, b, way, x: a.x + Math.sin(way) * side(a), z: a.z + Math.cos(way) * side(a), up: 2.6, phase: 'down', hold: 0, run: 0, ex: b.x - Math.sin(way) * side(b), ez: b.z - Math.cos(way) * side(b) }); q.g.visible = true; }
  // Down one trunk, across the ground in short runs, stopping to look, and up the next.
  scurry(q, dt, ground) {
    const near = Math.hypot(q.x - this.v.g.p.x, q.z - this.v.g.p.z) < 3.5;
    if (q.hold > 0 && !near) { q.hold -= dt; q.tail.rotation.x = Math.sin(this.v.time * 16) * 0.25; }
    else if (q.phase === 'down') { q.up -= 1.7 * dt; if (q.up <= 0) { q.up = 0; q.phase = 'run'; q.hold = 0.7; } }
    else if (q.phase === 'run') { const d = Math.hypot(q.ex - q.x, q.ez - q.z), s = (near ? 5 : 3.4) * dt; q.run += dt; if (d < s) { q.x = q.ex; q.z = q.ez; q.phase = 'up'; } else { q.x += (q.ex - q.x) / d * s; q.z += (q.ez - q.z) / d * s; if (q.run > 0.75) { q.run = 0; q.hold = R(0.4, 1.8); } } }
    else { q.up += 2.6 * dt; if (q.up > 3.4 || q.b.gone) { q.on = q.g.visible = false; return; } }
    const hop = q.phase === 'run' && q.hold <= 0 ? Math.abs(Math.sin(q.run * 17)) * 0.08 : 0;
    q.g.position.set(q.x, ground(q.x, q.z) + q.up + hop, q.z); q.g.rotation.order = 'YXZ'; q.g.rotation.set(q.phase === 'down' ? 1.5 : q.phase === 'up' ? -1.5 : 0, q.phase === 'down' ? q.way : q.way, 0);
    const seen = q.phase === 'up' ? smooth(3.4, 2.6, q.up) : q.phase === 'down' ? smooth(2.6, 2.1, q.up) : 1; q.g.scale.setScalar(1.25 * seen);
  }
}
/** How cold he looks: 0 at ease, 1 bent up and shaking. */
export const hunched = b => clamp(Math.max(smooth(8, 70, b.shiver), smooth(96.5, 92, coreF(b))), 0, 1);
