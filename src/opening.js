// How a new run opens: the bush plane brings him in, leaves him on the shore and flies off. In the thaw the lake has rotten ice, so then it is a gravel bar by the river.
// It plays on a copy of the same land, made for this and thrown away after, so nothing here can touch the run itself. The run is only begun once it is over.
import * as THREE from 'three';
import { Game } from './game.js';
import { makePlane } from './plane.js';
import { KINDS } from './world.js';
import { startOf } from './starts.js';
import { depthAt } from './ford.js';
import { clamp, lerp, smooth, rng } from './rng.js';

const FEET = { spring: 'tyres', summer: 'floats', fall: 'floats', winter: 'skis' };
const TREES = /spruce|birch|sapling|snag|willow/, DOWN = 17, TOUCH = 50;          // m/s as it touches down, and how far out that is
const HEEL = { floats: 3.9, skis: 6.6, tyres: 0 };          // from the edge of the water to the middle of the plane, when it is parked
// The shots, in seconds.
export const LAND = 13.5, SHORE = 6.5, LEAVE = 15, LENGTH = LAND + SHORE + LEAVE, DARK = 0.45;

// ---------- where ----------
// Every place is { at, out, edge }: where the plane stands, the way it leaves, and the edge of the water or the bar behind it. It comes in the same way it goes out.
const turned = (d, a) => ({ x: d.x * Math.cos(a) + d.z * Math.sin(a), z: d.z * Math.cos(a) - d.x * Math.sin(a) });
const along = (p, d, s, k = 0) => ({ x: p.x + d.x * s + d.z * k, z: p.z + d.z * s - d.x * k });
function beach(g, feet) {
  const w = g.world, L = w.lake; let best = null;
  for (let a = 0; a < 6.28; a += 0.04) {
    const d = { x: Math.sin(a), z: Math.cos(a) }; let r = 340; while (r > 20 && w.places.edge(L, L.x + d.x * r, L.z + d.z * r) >= 1.2) r -= 0.5;
    const edge = { x: L.x + d.x * r, z: L.z + d.z * r }; if (r <= 20 || w.places.reedy(edge.x, edge.z) || Math.abs(edge.x - w.riverCentre(L.k, edge.z)) < 45) continue;
    let bad = 0;
    for (const o of w.near(edge.x, edge.z, 24)) { if (!TREES.test(o.kind)) continue; const e = { x: o.x - edge.x, z: o.z - edge.z }, off = e.x * d.x + e.z * d.z, side = Math.abs(e.x * d.z - e.z * d.x); bad += off < 5 && side < 10 ? 3 : off < 10 && side < 6 ? 1.5 : off < 5 ? 0.6 : 0; }
    for (const s of [-1, 1]) {
      const out = turned({ x: -d.x, z: -d.z }, 0.3 * s), at = along(edge, out, HEEL[feet]); let shoal = depthAt(g, ...Object.values(along(edge, out, 7))) < 0.7 ? 6 : 0;
      for (let q = 12; q <= 120; q += 6) if (depthAt(g, ...Object.values(along(edge, out, q))) < 0.6) shoal += 8;          // an island, or the far side
      if (!best || bad + shoal < best.bad) best = { at, out, edge, side: s, bad: bad + shoal };
    }
  }
  return best;
}
// A straight reach of the river with room beside it. Floods have left it bare.
function bar(g) {
  const w = g.world, L = w.lake; let best = null;
  for (let z = L.z - 900; z < L.z + 1100; z += 7) {
    if (Math.abs(z - L.z) < L.b * 1.35 || !w.runs(L.k, z)) continue;
    const c = w.riverCentre(L.k, z), run = (w.riverCentre(L.k, z + 30) - w.riverCentre(L.k, z - 30)) / 60, l = Math.hypot(run, 1), t = { x: run / l, z: 1 / l };
    for (const s of [-1, 1]) {
      const side = { x: t.z * s, z: -t.x * s }; let d = 0; while (d < 40 && w.bank(c + side.x * d, z + side.z * d) < 0.4) d += 0.5;
      const mid = { x: c + side.x * (d + 5), z: z + side.z * (d + 5) }; let bad = 0, low = 1e9, high = -1e9;
      for (let q = -32; q <= 36; q += 4) { const p = along(mid, t, q), b = w.bank(p.x, p.z), h = w.height(p.x, p.z); bad += b < 1.6 ? 4 : b > 7 ? (b - 7) * 0.8 : 0; low = Math.min(low, h); high = Math.max(high, h); }
      if (w.places.near(mid.x, mid.z).length) bad += 6;
      bad += (high - low) * 5; for (const o of w.near(mid.x, mid.z, 32)) if (TREES.test(o.kind) && Math.abs((o.x - mid.x) * side.x + (o.z - mid.z) * side.z) < 6) bad += 0.25;
      if (!best || bad < best.bad) best = { mid, t, side, bad };
    }
  }
  const { mid, t, side } = best, out = { x: -t.x, z: -t.z }, at = along(mid, t, 26);          // it stops at one end, and leaves the way it came
  return { at, out, edge: along(at, out, -4), side: Math.sign(side.x * out.z - side.z * out.x) || 1, land: side, bar: true, bad: best.bad };
}

// ---------- what it stirs up ----------
const CELL = 256;
function foam() {
  const c = document.createElement('canvas'); c.width = c.height = CELL; const x = c.getContext('2d'), im = x.createImageData(CELL, CELL), r = rng(71), at = {};
  const N = (u, v, n) => { const G = at[n] ||= Array.from({ length: n * n }, r), i = Math.floor(u * n), j = Math.floor(v * n), f = u * n - i, h = v * n - j, a = f * f * (3 - 2 * f), b = h * h * (3 - 2 * h), q = (i, j) => G[(j % n) * n + i % n]; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); };
  for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) { const u = i / CELL, v = j / CELL, n = N(u, v, 6) * 0.45 + N(u, v, 14) * 0.33 + N(u, v, 40) * 0.22; im.data.set([255, 255, 255, 255 * smooth(0.3, 0.72, n)], (j * CELL + i) * 4); }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// What the plane leaves behind on the water or the snow, laid down as it passes. Foam spreads and dies away, and ski tracks stay.
class Trail {
  constructor(scene, from, dir, feet, map) {
    this.scene = scene; this.feet = feet; this.N = 128; this.passed = new Float32Array(this.N).fill(-1); this.hard = new Float32Array(this.N);
    this.from = from; this.dir = dir; this.bands = feet === 'floats' ? [[-0.98, 0.42], [0.98, 0.42], [-1.5, 0.3], [1.5, 0.3]] : [[-0.92, 0.17], [0.92, 0.17], [0, 0.07]];
    const n = this.N * this.bands.length * 3, idx = []; this.pos = new Float32Array(n * 3); this.ink = new Float32Array(n * 4); const uv = new Float32Array(n * 2);
    this.bands.forEach((_, b) => { for (let i = 0; i < this.N; i++) for (let k = 0; k < 3; k++) { const v = (b * this.N + i) * 3 + k; uv.set([b * 0.37 + k * 0.16, i * 0.21], v * 2); if (i < this.N - 1 && k < 2) idx.push(v, v + 3, v + 1, v + 1, v + 3, v + 4); } });
    const q = this.geo = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); q.setAttribute('color', new THREE.BufferAttribute(this.ink, 4)); q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); q.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); q.setIndex(idx);
    this.mesh = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map: feet === 'floats' ? map : null, vertexColors: true, transparent: true, depthWrite: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.receiveShadow = true; scene.add(this.mesh);
  }
  // s: how far along the line it is now, 1 m to a row. fast: how hard it runs through it.
  pass(s, time, fast) { const i = clamp(Math.round(s), 0, this.N - 1), j = this.last ?? i; for (let k = Math.min(i, j); k <= Math.max(i, j); k++) if (this.passed[k] < 0 && fast > 0) { this.passed[k] = time; this.hard[k] = fast; } this.last = i; }
  step(time) {
    const wet = this.feet === 'floats', tone = wet ? [0.80, 0.84, 0.84] : [0.30, 0.36, 0.44];
    let lo = this.passed.findIndex(q => q >= 0), hi = lo; while (hi >= 0 && hi < this.N - 1 && this.passed[hi + 1] >= 0) hi++; if (lo < 0) return;
    this.bands.forEach(([mid, wide], b) => { for (let i = 0; i < this.N; i++) {
      const old = this.passed[i] < 0 ? -1 : time - this.passed[i], outer = wet && b > 1, sp = time - this.passed[clamp(i, lo, hi)], sway = wet ? 0.16 * Math.sin(i * 0.83 + b * 2.1) + 0.1 * Math.sin(i * 1.9 + b) : 0, at = mid * (1 + (outer ? 0.75 : 0.05) * Math.min(sp, 6)) + sway * Math.min(1, sp), w = wide * (1 + (wet ? 0.8 : 0) * Math.min(sp, 5));
      const a = old < 0 ? 0 : wet ? this.hard[i] * (outer ? 0.34 : 0.85) * Math.exp(-sp / (outer ? 2.2 : 2)) * smooth(-1, 5, i - lo) * smooth(-1, 5, hi - i + (this.last === hi || this.last === lo ? 6 : 0)) * smooth(0, 0.12, sp) : 0.55;
      for (let k = 0; k < 3; k++) { const v = (b * this.N + i) * 3 + k, p = along(this.from, this.dir, i, at + (k - 1) * w); this.pos.set([p.x, 0.035, p.z], v * 3); this.ink.set([...tone, k === 1 ? a : wet ? 0 : a * 0.45], v * 4); }
    } });
    this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.mesh); this.geo.dispose(); this.mesh.material.dispose(); }
}
// Spray, blown snow or dust: soft puffs that are thrown up, drift and thin out.
class Spray {
  constructor(scene, map, feet) {
    this.scene = scene; this.feet = feet; this.r = rng(9); this.next = 0; this.due = 0;
    const [color, most] = { floats: [0xb4c1c4, 0.34], skis: [0xc3ccd6, 0.30], tyres: [0x7d725e, 0.13] }[feet]; this.most = most;
    this.list = Array.from({ length: 64 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false })); s.renderOrder = 5; s.visible = false; scene.add(s); return { s, v: new THREE.Vector3(), age: 9, life: 1, size: 1 }; });
  }
  throw(p, d, y, fast, dt) {
    const wet = this.feet === 'floats', r = this.r; this.due += dt * 46 * fast; while (this.due > 1) {
      this.due--; const q = this.list[this.next = (this.next + 1) % this.list.length], k = r() < 0.5 ? -1 : 1, b = 0.6 + r() * 2.2, side = k * (0.95 + r() * 0.35), at = along(p, d, -b, side); q.s.position.set(at.x, y + 0.15 + r() * 0.25, at.z); q.s.visible = true; q.age = 0; q.life = wet ? 0.55 + r() * 0.5 : 1.1 + r() * 1.3; q.size = (wet ? 0.8 : 1.1) + r() * 0.6; q.most = this.most * (0.6 + 0.4 * r());
      const o = k * (wet ? 1.5 + r() * 1.6 : 0.5 + r()) * (0.4 + 0.6 * fast), f = fast * (wet ? 5 : 3.5); q.v.set(d.x * f + d.z * o, (wet ? 1.5 + r() * 1.6 : 0.6 + r() * 0.9) * fast, d.z * f - d.x * o);
    }
  }
  step(dt) { for (const q of this.list) { if (!q.s.visible) continue; q.age += dt; const u = q.age / q.life; if (u >= 1) { q.s.visible = false; continue; } q.v.multiplyScalar(Math.exp(-dt * 1.6)); q.v.y -= dt * (this.feet === 'floats' ? 4.2 : 0.35); q.s.position.addScaledVector(q.v, dt); q.s.position.y = Math.max(0.1, q.s.position.y); q.s.scale.setScalar(q.size * (1 + 1.5 * u)); q.s.material.opacity = q.most * smooth(0, 0.12, u) * (1 - u) ** 1.3; } }
  clear() { for (const q of this.list) q.s.visible = false; }
  dispose() { for (const q of this.list) { this.scene.remove(q.s); q.s.material.dispose(); } }
}

// ---------- how it flies ----------
// Coming in, u seconds after it touches down (before that it is in the air): how far out, how high, how fast, and how it holds its nose.
const SLOW = { floats: 2.5, skis: 2.75, tyres: 2.6 };
function coming(u, feet) {
  if (u < 0) { const h = -u; return { s: TOUCH + (DOWN + 1.2) * h, y: 1.9 * h * h / (h + 1.1), v: DOWN, nose: feet === 'floats' ? 0.07 + 0.03 * smooth(1.6, 0, h) : 0.13 * smooth(2, 0, h) }; }
  const k = SLOW[feet], v = DOWN * Math.exp(-u / k), left = TOUCH - DOWN * k, s = Math.max(0, left + DOWN * k * Math.exp(-u / k)), sit = feet === 'floats' ? 0.06 * smooth(0.5, 3, v) * smooth(17, 7, v) + 0.045 * smooth(8, 17, v) : 0.19 * smooth(7, 2.5, v);
  return { s, y: 0, v, nose: sit };
}
// Going out, u seconds after the engine opens up.
const PULL = 3.1, LIFT = 16.5;
function going(u, feet) {
  const up = LIFT / PULL, run = Math.max(0, u), t = Math.max(0, run - up), v = Math.min(LIFT, PULL * run) + 1.1 * Math.min(4, t), s = run < up ? PULL * run * run / 2 : LIFT * up / 2 + LIFT * t + (t < 4 ? 0.55 * t * t : 8.8 + 4.4 * (t - 4)), climb = smooth(0, 2.6, t);
  return { s, y: t < 2.6 ? 2.5 * t * t / 5.2 : 2.5 * (t - 1.3), v, nose: (feet === 'floats' ? lerp(0.02, 0.11, smooth(0.6, 3, v) * smooth(12, 6, v)) + 0.02 * smooth(9, 14, v) : 0.19 * smooth(8, 4, v)) + 0.10 * climb + 0.05 * smooth(-0.3, 0.3, u - up) * (1 - climb), bank: 0.13 * smooth(3, 6, t) };
}

export class Opening {
  /** opts: what the run will begin with. done: called once, when the run itself should begin. */
  constructor(view, sound, opts, done) {
    this.view = view; this.sound = sound; this.done = done; this.t = 0; this.dark = 1; this.wait = true; this.shot = null;
    const g = this.g = new Game(opts), w = g.world, feet = this.feet = FEET[startOf(opts.start).id], P = this.place = feet === 'tyres' ? bar(g) : beach(g, feet);
    g.asks = null; w.chunks.clear();
    // He was flown in on a quiet day: nobody lands a small plane here in rain, fog or a hard wind.
    const real = g.weather.at.bind(g.weather); g.weather.at = t => { const q = real(t); return { ...q, cloud: Math.min(q.cloud, 0.45), rain: 0, snow: 0, fog: 0, wind: Math.min(q.wind, 2.6), coming: 0 }; };
    g.t -= 25;                                                                // the walk in from here is still ahead of him
    this.stage(); this.clear();
    const v = view; this.kept = { backdrop: v.backdrop, zoom: v.zoomTo, speed: v.speed };
    v.speed = 1; v.groundCover = (x, z) => Object.getPrototypeOf(v).groundCover.call(v, x, z).filter(o => /cPebble|cTwig|cLeaf/.test(o.kind) || !this.bare(o.x, o.z));
    v.setGame(g); v.backdrop = g; v.leanTo = () => this.lean; v.footing = (x, z) => Math.max(0, w.height(x, z)); this.lean = new THREE.Vector3();
    v.lookWay = dt => { const p = g.p, e = this.eyes || p, a = Math.atan2(e.x - p.x, e.z - p.z) - p.dir; v.neck = (v.neck || 0) + (clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.5, 1.5) - (v.neck || 0)) * (1 - Math.exp(-dt * 6)); return p.dir + v.neck; };
    this.plane = makePlane({ feet, livery: 'red' }); this.plane.group.rotation.order = 'YXZ'; v.scene.add(this.plane.group);
    this.foam = foam(); this.spray = new Spray(v.scene, v.puff, feet); this.trails = [];
    this.box = document.createElement('div'); this.box.id = 'scene'; this.skipper = document.createElement('button'); this.skipper.textContent = 'Skip'; this.skipper.title = 'Esc'; this.skipper.onclick = () => this.skip(); this.box.append(document.createElement('i'), this.skipper); document.body.append(this.box);
    this.sound.flight(); this.pose(0, 0);
  }
  // Nothing stands where the wings pass, and floods have scoured the bar wide and flat.
  clear() {
    const w = this.g.world, P = this.place, lane = [];
    for (let u = -7; u < 0; u += 0.1) { const q = coming(u, this.feet); lane.push([along(P.at, P.out, q.s), q.y]); } for (let u = 0; u < 14; u += 0.12) { const q = going(u, this.feet); lane.push([along(P.at, P.out, q.s), q.y]); } for (let s = -6; s < 70; s += 2) lane.push([along(P.at, P.out, s), 0]);
    const low = Math.min(...lane.map(([p]) => p.x)) - 9, high = Math.max(...lane.map(([p]) => p.x)) + 9, near = Math.min(...lane.map(([p]) => p.z)) - 9, far = Math.max(...lane.map(([p]) => p.z)) + 9, chunk = w.chunk.bind(w), swept = new WeakSet();
    const him = this.him, inWay = o => { const K = KINDS[o.kind], a = o.x - him.x, b = o.z - him.z, off = -(a * this.up.x + b * this.up.z), side = Math.abs(a * this.right.x + b * this.right.z); if (off > -1.6 && off < (TREES.test(o.kind) ? 16 : 1.6) && side < 2.4 && Math.max(...[K.tall].flat()) > 0.3) return true;          // nor between him and the view
      if (o.x < low || o.x > high || o.z < near || o.z > far) return false; const tall = Math.max(...[K.tall].flat()) * (o.scale || 1), wide = Math.min(2.5, Math.max(...[K.wide || 0].flat())); return tall > 0.3 && lane.some(([p, y]) => y < 0.1 + tall && Math.hypot(o.x - p.x, o.z - p.z) < 6.2 + wide); };
    w.chunk = (x, z) => { const c = chunk(x, z); if (!swept.has(c)) { swept.add(c); c.objects = c.objects.filter(o => !inWay(o)); } return c; };
    if (!P.bar) return;
    const gravel = w.gravel.bind(w); w.gravel = (x, z, inside) => {
      const had = gravel(x, z, inside), dx = x - P.at.x, dz = z - P.at.z, s = dx * P.out.x + dz * P.out.z, k = Math.abs(dx * P.out.z - dz * P.out.x), on = smooth(11, 7, k + Math.sin(s * 0.31) * 1.1) * smooth(-20, -12, s) * smooth(11.4, 8, w.river(x, z).d) * smooth(74, 60, s); if (!on) return had;
      return lerp(had, Math.max(had, w.river(x, z).d * 1.9 + 1.5), on);
    };
    // No puddles where the wheels run.
    const height = w.height.bind(w); w.height = (x, z, at) => { const h = height(x, z, at); return h < 0.08 && this.bare(x, z) && w.river(x, z).d > 0 ? Math.max(h, 0.08 * smooth(0, 0.8, w.river(x, z).d)) : h; };
  }
  // The low bushes that belong to the ground and not to the land's list of things.
  bare(x, z) { if (Math.hypot(x - this.him.x, z - this.him.z) < 1.9) return true; const P = this.place; if (!P.bar) return false; const dx = x - P.at.x, dz = z - P.at.z, s = dx * P.out.x + dz * P.out.z, k = Math.abs(dx * P.out.z - dz * P.out.x); return k < 6 + Math.sin(s * 0.7) && s > -11 && s < 62; }
  // Where he stands, and where the view stands. The view looks out past him, the way the plane will go, so it is always the same picture whatever the land.
  stage() {
    const P = this.place, o = P.out; this.yaw = Math.atan2(-o.x, -o.z) + 0.72 * P.side;
    this.right = { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) }; this.up = { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
    // Off the wing, on the side the view is on, so the plane never hides him.
    const k = Math.sign(this.up.x * o.z - this.up.z * o.x) || 1; this.him = P.bar ? along(P.at, o, -3.4, -k * 3.4) : along(P.edge, o, -1.9, -k * 2.7); this.pack = along(this.him, o, -1.1, k * 0.9); this.k = k;
  }
  ground(p) { return this.feet === 'tyres' ? Math.max(0, this.g.world.height(p.x, p.z)) : this.feet === 'skis' ? 0.03 : 0.02; }
  // Put the plane s metres out along its line. dir: 1 going out, -1 coming in.
  put(q, dir, dt) {
    const P = this.place, o = P.out, p = along(P.at, o, q.s), d = { x: o.x * dir, z: o.z * dir }, G = this.plane.group, r = this.time, rough = this.feet === 'floats' ? 0.02 * smooth(0, 6, q.v) : this.feet === 'tyres' ? 0.022 * smooth(0, 5, q.v) : 0.012;
    const base = q.y > 0 && this.feet === 'tyres' ? lerp(this.ground(p), this.ground(along(P.at, o, clamp(q.s, 0, 52))), smooth(0, 1.5, q.y)) : (this.ground(along(p, d, 1)) + this.ground(along(p, d, -1))) / 2, down = q.y < 0.05;
    this.level = this.level === undefined || this.fresh ? base : lerp(this.level, base, 1 - Math.exp(-dt * 14));
    G.position.set(p.x, this.level + q.y + (down ? rough * Math.sin(r * 17) : 0.05 * Math.sin(r * 1.3)) + (this.feet === 'floats' && down ? 0.015 * Math.sin(r * 1.7) : 0), p.z);
    // On skis and tyres the model rests on its tail, so with the nose down on the run its body is lifted level.
    const nose = this.feet === 'floats' ? q.nose : q.nose - 0.19;
    G.rotation.set(-nose + (down ? rough * 0.35 * Math.sin(r * 11) : 0.006 * Math.sin(r * 2.1)), Math.atan2(d.x, d.z), (q.bank || 0) * this.k * dir + (down ? 0 : 0.012 * Math.sin(r * 1.1)));
    if (this.feet !== 'floats') { const c = Math.cos(G.rotation.x), n = Math.sin(G.rotation.x); G.position.y += 0.8 * n; G.position.x += d.x * 0.8 * (1 - c); G.position.z += d.z * 0.8 * (1 - c); }          // it tips about its main legs
    return { p, d };
  }
  look(at, zoom, y = 0.6) { const p = this.g.p, h = this.view.footing(p.x, p.z) + 0.6; this.lean.set(at.x - p.x, y - h, at.z - p.z); this.view.zoomTo = zoom; if (this.fresh) this.view.zoom = zoom; }
  begin(shot) {
    const v = this.view, g = this.g; this.shot = shot; this.fresh = true; this.spray.clear(); this.time = 0;
    if (this.feet === 'floats' || shot === 'land') { this.trails.forEach(t => t.dispose()); this.trails = []; }
    if (this.feet !== 'tyres' && shot !== 'shore') this.trails.push(new Trail(v.scene, along(this.place.at, this.place.out, 0), this.place.out, this.feet, this.foam));
    if (shot !== 'land' && !g.bag) g.setPackDown(this.pack.x, this.pack.z);
    Object.assign(g.p, this.him); g._cover = null; g.updateEnv(0); v.face(this.yaw);
    this.plane.run(shot !== 'shore');
  }
  // Everything at one moment. t: seconds from the start.
  pose(t, dt) {
    const shot = t < LAND ? 'land' : t < LAND + SHORE ? 'shore' : 'leave', u = shot === 'land' ? t : shot === 'shore' ? t - LAND : t - LAND - SHORE, P = this.place, o = P.out, v = this.view, g = this.g, F = this.feet;
    if (shot !== this.shot) this.begin(shot); this.time = u; const trail = this.trails.at(-1), him = this.him, S = this.sound; let on;
    v.person.group.visible = shot !== 'land';
    if (shot === 'land') {
      const q = coming(u - 4.2, F); on = this.put(q, -1, dt); const fast = q.y > 0.02 ? 0 : smooth(2, 13, q.v); if (trail) { trail.pass(q.s, u, fast); trail.step(u); } if (fast > 0.05) this.spray.throw(on.p, on.d, this.level, fast * (u < 4.6 ? 1.5 : 1), dt);
      const c = lerp(66, 13, smooth(0.8, 10.5, u)); this.look(along(P.at, o, c), lerp(50, 38, smooth(3, 12, u)));
      if (u > 4.2 && !this.wetted) { this.wetted = true; S.touchdown(F); }
      S.engine({ power: 0.16 * smooth(2, 5, u) });
    } else if (shot === 'shore') {
      on = this.put({ s: 0, y: 0, v: 0, nose: F === 'floats' ? 0.02 : 0.19 }, 1, dt);
      this.look(along(P.at, o, P.bar ? 0.4 : -1.4, -this.k * 1.4), lerp(20, 21.5, u / SHORE), 0.9);
      const start = u - (SHORE - 2.4); if (start > 0) { this.plane.run(start > 1.1); this.plane.prop.rotation.z += dt * lerp(3, 26, smooth(0, 1.1, start)); if (!this.cranked) { this.cranked = true; S.crank(); } }
      S.engine({ power: 0.15 * smooth(0.2, 1.2, start), turn: smooth(0, 1.4, start) });
    } else {
      const q = going(u - 0.5, F); on = this.put(q, 1, dt); const fast = q.y > 0.05 ? 0 : smooth(1.5, 12, q.v); if (trail) { trail.pass(q.s, u, fast); trail.step(u); } if (fast > 0.05) this.spray.throw(on.p, on.d, this.level, fast, dt);
      // The view goes after it part of the way, then comes back to him.
      const back = smooth(7.2, 12, u), far = Math.min(q.s * 0.62, 40), c = along(P.at, o, 4 + far), m = { x: lerp(c.x, him.x + o.x * 2, back), z: lerp(c.z, him.z + o.z * 2, back) }; this.look(m, lerp(lerp(30, 46, smooth(0, 4.5, u)), 24, back));
      if (!this.gone) { this.gone = true; S.leave(); } S.engine({ power: 0.3 * smooth(1.6, 0, u) });
    }
    if (shot !== 'shore') this.plane.run(true); this.spray.step(dt);
    // He turns with it, body and head, and keeps looking after it has gone.
    const to = Math.atan2(on.p.x - him.x, on.p.z - him.z), way = Math.atan2(Math.sin(to - g.p.dir), Math.cos(to - g.p.dir)); g.p.dir = this.fresh ? to : g.p.dir + way * (1 - Math.exp(-dt * 1.4)); this.eyes = on.p;
    const cut = Math.min(...[LAND, LAND + SHORE].map(c => Math.abs(t - c))); this.dark = Math.max(1 - smooth(0, 1.3, t), 1 - smooth(0, DARK, cut), smooth(LENGTH - 1.3, LENGTH - 0.1, t)); this.fresh = false;
  }
  skip() { if (this.wait || this.leaving !== undefined) return; this.leaving = 0; if (!this.gone) this.sound.leave(true); this.sound.engine({ power: 0 }); }
  /** Moves it all on. The picture is drawn after this. */
  frame(dt) {
    if (this.over) return;
    // The picture waits in the dark until the engine can be heard, but never long.
    if (this.wait) { this.held = (this.held || 0) + dt; if (!this.sound.ready && this.held < 2) return this.shade(); this.wait = false; this.sound.arrive(); }
    this.t = Math.min(LENGTH, this.t + dt); this.pose(this.t, dt); this.sound.update(this.g, 24, this.view.person, dt);
    if (this.leaving !== undefined) { this.leaving += dt; this.dark = Math.max(this.dark, smooth(0, 0.4, this.leaving)); }
    this.shade(); if (this.t >= LENGTH || this.leaving >= 0.5) this.end();
  }
  shade() { this.box.firstChild.style.opacity = this.dark.toFixed(3); }
  end() {
    this.over = true; const v = this.view; delete v.leanTo; delete v.footing; delete v.lookWay; delete v.groundCover; v.backdrop = this.kept.backdrop; v.zoom = v.zoomTo = this.kept.zoom; v.speed = this.kept.speed; v.person.group.visible = true;
    v.scene.remove(this.plane.group); this.plane.dispose(); this.trails.forEach(t => t.dispose()); this.spray.dispose(); this.foam.dispose();
    this.sound.flown(); this.done(); const box = this.box; this.skipper.remove(); box.classList.add('gone'); setTimeout(() => box.remove(), 1500);
  }
}
