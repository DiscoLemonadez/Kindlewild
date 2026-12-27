// What the character can see from where he stands, the way eyes see it: clear ahead, weaker to the sides, nothing behind but what is close,
// farther in daylight than in the dark, and shorter through trees, rain and mist. Hills and thickets stand in the way.
// The answer is a soft map laid over the land. It only ever eases from one state to the next, so nothing pops as he moves or turns.
import * as THREE from 'three';
import { CHUNK, KINDS, wide } from './world.js';
import { isRoof } from './shelter.js';
import { heightOf } from './rooms.js';
import { HALF } from './windows.js';
import { clamp, lerp, smooth } from './rng.js';

const N = 128, CELL = 0.8;                       // the map repeats every 102 metres, always centred on him
const WAYS = 180, RINGS = 56, TURN = Math.PI * 2;
const EYE = 1.6;
// How much of the view one plant takes away at eye height: across its trunk, and through its branches.
const BLOCKS = { spruce: [0.9, 0.34], sapling: [0, 0.85], willow: [0, 0.7], birch: [0.7, 0.05], snag: [0.7, 0] };
const part = a => a - TURN * Math.floor((a + Math.PI) / TURN);           // an angle, the short way round

export class Sight {
  constructor() {
    this.now = new Float32Array(N * N); this.known = new Float32Array(N * N); this.data = new Uint8Array(N * N * 2);
    this.cx = new Int32Array(N * N).fill(1e9); this.cz = new Int32Array(N * N).fill(1e9);        // which piece of land each cell stands for
    this.tex = new THREE.DataTexture(this.data, N, N, THREE.RGFormat, THREE.UnsignedByteType);
    this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.scale = 1 / (N * CELL); this.px = 1 / N;
    this.through = new Float32Array(WAYS * RINGS).fill(1);       // how much of the view is left, by direction and distance
    this.gaze = null; this.wait = 0; this.at = null; this.open = 0; this.fresh = true;
  }
  forget() { this.cx.fill(1e9); this.at = this.gaze = this.list = null; this.fresh = true; this.open = 0; }

  // What stands in the way, in every direction. Done again only when he has moved or the land has changed.
  scan(g, ground) {
    const p = g.p, T = this.through, x0 = p.x, z0 = p.z;
    if (!this.list || Math.hypot(this.list.x - x0, this.list.z - z0) > 4 || this.list.stale) {
      this.list = { x: x0, z: z0, all: [] };
      // Only land that is already built. Growing more just for this would make him stumble.
      for (const c of g.world.chunks.values()) if (Math.hypot((c.cx + 0.5) * CHUNK - x0, (c.cz + 0.5) * CHUNK - z0) < RINGS + 24) for (const o of c.objects) if (!o.gone && BLOCKS[o.kind] && Math.hypot(o.x - x0, o.z - z0) < RINGS + 4) this.list.all.push([o.x, o.z, KINDS[o.kind].solid * o.scale, BLOCKS[o.kind][0], wide(o) * 0.75, BLOCKS[o.kind][1]]);
      for (const t of g.things) if (t.type === 'hut' || (isRoof(t) && (t.type === 'tarp' || t.ribs))) this.list.all.push([t.x, t.z, 0, 0, t.type === 'hut' ? 1.2 : 1, t.type === 'hut' ? 2 : 0.8]);
    }
    T.fill(0);
    const veil = (d, a, half, amount) => {          // a soft-edged wedge of shade, from this distance outward
      const ring = Math.min(RINGS - 1, Math.max(0, Math.round(d))), step = TURN / WAYS, from = Math.ceil((a - half - step * 1.5) / step), to = Math.floor((a + half + step * 1.5) / step);
      for (let i = from; i <= to; i++) { const off = Math.abs(i * step - a), k = 1 - smooth(half - step * 0.5, half + step * 1.5, off); if (k > 0) T[((i % WAYS) + WAYS) % WAYS * RINGS + ring] += amount * k; }
    };
    for (const [x, z, trunk, a, crown, b] of this.list.all) {
      const dx = x - x0, dz = z - z0, d = Math.hypot(dx, dz), way = Math.atan2(dx, dz);
      if (d > RINGS || d < 0.35) continue;
      // Up close a person leans and looks past a tree, so what is right beside him takes little away.
      const near = smooth(0.4, 3, d);
      if (a) veil(d + 0.4, way, Math.asin(Math.min(0.9, trunk / d)), a * near);
      if (b && d > crown) veil(d + crown * 0.5, way, Math.asin(Math.min(0.95, crown / d)), b * near);
    }
    for (const t of g.things) if (t.type === 'wall' && t.done && Math.hypot(t.x - x0, t.z - z0) < RINGS) this.wall(t, x0, z0);
    const y0 = ground(x0, z0) + EYE; let open = 0, seen = 0;
    for (let i = 0; i < WAYS; i++) {
      const s = Math.sin(i / WAYS * TURN), c = Math.cos(i / WAYS * TURN); let sum = 0, crest = -9, hid = 0;
      for (let r = 0; r < RINGS; r++) {
        if (r > 2 && r % 2) { const h = ground(x0 + s * r, z0 + c * r) - y0; hid = Math.max(hid * 0.4, smooth(0, 0.05, crest - (h + 1.1) / r)); crest = Math.max(crest, h / r); }
        sum += T[i * RINGS + r]; T[i * RINGS + r] = Math.exp(-sum) * (1 - hid);
      }
      for (let r = 14; r < 46; r += 4) { open += T[i * RINGS + r]; seen++; }
    }
    this.wideOpen = open / seen;
  }
  // A wall as high as his eyes hides what lies behind it. A window is a gap in it, wider the closer he stands, and a door stands a little open.
  wall(t, x0, z0) {
    if (heightOf(t) < EYE - 0.15) return; const T = this.through, half = (t.len || 1) / 2 + 0.02, c = Math.cos(t.rot), s = -Math.sin(t.rot), px = t.x - x0, pz = t.z - z0, off = Math.abs(px * s - pz * c), thick = t.door ? 1.6 : t.style === 'brush' ? 2.2 : 4;
    const gap = (t.gap && !t.shut) || t.door ? (t.door ? 0.2 : HALF) + 0.22 * smooth(1.8, 0.5, off) : 0, step = TURN / WAYS;
    const a = Math.atan2(px - c * half, pz - s * half), b = part(Math.atan2(px + c * half, pz + s * half) - a), from = Math.floor(Math.min(a, a + b) / step), to = Math.ceil(Math.max(a, a + b) / step);
    for (let i = from; i <= to; i++) {
      let k = 0, far = 0; for (const q of [-0.33, 0, 0.33]) {
        const dx = Math.sin((i + q) * step), dz = Math.cos((i + q) * step), cross = dx * s - dz * c; if (Math.abs(cross) < 1e-3) continue;
        const d = (px * s - pz * c) / cross, on = (px * dz - pz * dx) / cross; if (d > 0 && Math.abs(on) < half && !(Math.abs(on) < gap)) { k += 1 / 3; far = Math.max(far, d); }
      }
      if (k) T[((i % WAYS) + WAYS) % WAYS * RINGS + Math.min(RINGS - 1, Math.max(1, Math.ceil(far)))] += thick * k;
    }
  }
  left(way, d) {
    const a = (way / TURN * WAYS + WAYS) % WAYS, r = Math.min(RINGS - 1.001, d), i = Math.floor(a), j = Math.floor(r), u = a - i, v = r - j, T = this.through, A = (i % WAYS) * RINGS + j, B = ((i + 1) % WAYS) * RINGS + j;
    return lerp(lerp(T[A], T[A + 1], v), lerp(T[B], T[B + 1], v), u);
  }

  /** look: the direction the head is turned. ground(x, z): height of the land. mist: 0 to 1. lights: what shines, [x, z, reach]. */
  update(g, dt, { look, ground, mist = 0, lights = [] }) {
    const p = g.p, w = g.env.weather;
    if (this.gaze === null) this.gaze = look;
    this.gaze += part(look - this.gaze) * (1 - Math.exp(-dt * 7));               // eyes and head swing round, they do not jump
    this.wait -= dt;
    if (this.wait > 0 && !this.fresh) { this.held = (this.held || 0) + dt; return; }
    dt += this.held || 0; this.held = 0; this.wait = 1 / 40;
    if (!this.at || Math.hypot(this.at.x - p.x, this.at.z - p.z) > 0.2 || (this.list && this.list.stale)) { this.scan(g, ground); this.at = { x: p.x, z: p.z }; }
    this.open += (this.wideOpen - this.open) * (this.fresh ? 1 : 1 - Math.exp(-dt * 0.5));

    // How far shapes can be made out: a long way by day, a few steps on a black night. Eyes used to firelight see less of the dark.
    const moon = g.weather.moon(g.t), glow = Math.min(1, (g.env.fire || 0) / 60), night = (10 - 2.5 * glow) + 11 * moon.light * smooth(0, 0.15, moon.alt) * (1 - w.cloud * 0.9) + 9 * (this.sheen || 0);
    const far = lerp(night, 66, Math.pow(clamp(g.env.light, 0, 1), 0.8)) * (1 - 0.45 * smooth(0, 0.9, w.rain)) * (1 - 0.5 * smooth(0, 0.8, w.snow || 0)) * (1 - 0.4 * mist);
    const quick = this.fresh ? 1 : 1 - Math.exp(-dt * 5), slow = this.fresh ? 1 : 1 - Math.exp(-dt * 2.2), fading = dt / 240;
    const X = Math.floor(p.x / CELL) - N / 2, Z = Math.floor(p.z / CELL) - N / 2, { now, known, data, cx, cz } = this;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const ix = X + i, iz = Z + j, k = (iz & (N - 1)) * N + (ix & (N - 1)), dx = (ix + 0.5) * CELL - p.x, dz = (iz + 0.5) * CELL - p.z, d = Math.sqrt(dx * dx + dz * dz);
      let see = 0;
      if (d < 54) {
        const way = Math.atan2(dx, dz), off = Math.abs(part(way - this.gaze));
        // Sharp for about 60 degrees to each side, weaker out to the corner of the eye, and past that only a sense of what is close.
        const side = off < 1 ? 1 : off < 1.75 ? 1 - 0.45 * smooth(1, 1.75, off) : 0.55 * (1 - smooth(1.75, 2.25, off));
        let light = 1 - 0.95 * smooth(far * 0.4, far, d);
        for (const [x, z, reach] of lights) { const q = Math.hypot(dx + p.x - x, dz + p.z - z); if (q < reach) light = Math.max(light, 1 - smooth(reach * 0.45, reach, q)); }
        const beside = 1 - smooth(2.2, 5.5, d);
        see = Math.max(beside * (0.55 + 0.45 * light), side * light * this.left(way, d));
      }
      if (cx[k] !== ix || cz[k] !== iz) { cx[k] = ix; cz[k] = iz; now[k] = see; known[k] = see; }       // new land, still off the screen
      else { now[k] += (see - now[k]) * (see > now[k] ? quick : slow); known[k] = Math.max(now[k], known[k] - fading); }
      data[k * 2] = now[k] * 255; data[k * 2 + 1] = known[k] * 255;
    }
    this.tex.needsUpdate = true; this.fresh = false;
  }
  // How well he sees one spot, from 0 to 1.
  seen(x, z) { const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL), k = (iz & (N - 1)) * N + (ix & (N - 1)); return this.cx[k] === ix && this.cz[k] === iz ? this.now[k] : 0; }
}
