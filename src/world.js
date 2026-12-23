// The land. Built square by square from the seed, following natural rules:
// streams first, then banks and hills, then what grows where.
// Only what the player changes is saved.
import { hash2, noise, fbm, rng, clamp, lerp, smooth } from './rng.js';
import { makeWild } from './wild.js';

export const CHUNK = 32;            // metres along one side of a map square
export const LAND = 3;              // goes up when the way land grows changes; a saved run keeps the land it began with
const RIVER_SPACING = 420;          // rough distance between streams

export const KINDS = {
  spruce:   { name: 'Spruce', solid: 0.3, tall: [14.3, 11.7, 8.7], wide: [1.95, 1.55, 1.2], tree: true },
  sapling:  { name: 'Young spruce', solid: 0.12, tall: [2.65, 4.5, 3.3], wide: [0.75, 0.85, 0.9], tree: true },
  birch:    { name: 'Paper birch', solid: 0.2, tall: [14, 11.6, 8.8], wide: [3.1, 2.4, 1.9], tree: true },
  snag:     { name: 'Standing dead spruce', solid: 0.2, tall: [8, 7.1, 7], wide: [0.7, 0.75, 0.6], tree: true },
  log:      { name: 'Fallen log', solid: 0.45, tall: 0.5, wide: [2, 2, 2, 1.8, 9.5, 6.5] },
  rock:     { name: 'Boulder', solid: 0.6, tall: 0.8, wide: 0.9 },
  stones:   { name: 'Loose stones', solid: 0, tall: 0.2, wide: 0.6 },
  blueberry:{ name: 'Blueberry bush', solid: 0, tall: 0.5, wide: 0.7 },
  dwarf:    { name: 'Dwarf birch', solid: 0, tall: 0.9, wide: 0.8 },
  youngbirch: { name: 'Young birch', solid: 0.08, tall: 3.7, wide: 1.4, tree: true },
  willow:   { name: 'Willow', solid: 0.1, tall: 2.2, wide: 1.2 },
  litter:   { name: 'Fallen sticks', solid: 0, tall: 0.1, wide: 0.7 },
};

// How tall and how wide (from the middle) one plant or stone stands, in metres.
const size = (o, k) => { const v = KINDS[o.kind][k]; return (v.length ? v[o.variant] : v) * o.scale; };
export const tall = o => size(o, 'tall'), wide = o => size(o, 'wide');

// Which of wild.js's models are things to use: [kind, variant, how much bigger that variant is than the bare model].
const WILD = {
  spruce_a: ['spruce', 0, 1], spruce_b: ['spruce', 1, 1], spruce_c: ['spruce', 2, 1], spruce_e: ['sapling', 0, 1], spruce_d: ['sapling', 1, 0.8],
  birch_a: ['birch', 0, 1], birch_b: ['birch', 1, 1], birch_c: ['birch', 2, 1], birch_d: ['youngbirch', 0, 1], dead_a: ['snag', 0, 1], dead_b: ['snag', 1, 1.3],
  log_mossy_b: ['log', 0, 1], log_mossy_a: ['log', 2, 0.72], log_mossy_c: ['log', 3, 1], fallen_a: ['log', 4, 1], fallen_b: ['log', 5, 1],
  rock_c: ['rock', 0, 2.1], rock_b: ['rock', 1, 1.4], rock_a: ['rock', 3, 1], alder_a: ['willow', 0, 1], alder_b: ['willow', 1, 1.4],
};
// How far each log reaches from its middle, one way and the other.
const REACH = [[-2.76, 2.75], [-2.8, 2.8], [-3.06, 3.06], [-1.77, 1.75], [0, 9.5], [0, 6.5]];
export const logEnds = o => REACH[o.variant].map(v => v * o.scale);

export class World {
  constructor(seed, changes = {}, land = LAND) {
    this.land = land;
    this.seed = seed >>> 0;
    this.changes = changes;       // object id -> what the player did to it
    this.chunks = new Map();
    if (land >= 3) {
      // The shape of the ground and what grows on it come from wild.js. This class gives it the streams, hills, meadows and trails.
      const s = this.seed;
      this.nodes = new Map();
      this.wild = makeWild({
        seed: s % 100003, creekAt: (x, z) => this.creekAt(x, z), trail: (x, z) => this.trail(x, z),
        hills: (x, z, c) => smooth(4, 150, c.e) * (1.4 + 24 * Math.pow(fbm(x / 95, z / 95, s + 17, 4), 2)),
        glade: (x, z) => smooth(0.56, 0.7, fbm(x / 40, z / 40, s + 211, 3)),
      });
    }
  }

  // The nearest stream for wild.js. Each stream's line is worked out once a metre and joined up between.
  creekNode(k, i) {
    const key = k * 1048576 + i;
    let n = this.nodes.get(key);
    if (!n) {
      if (this.nodes.size > 20000) this.nodes.clear();
      const c = this.riverCentre(k, i), slope = (this.riverCentre(k, i + 2) - this.riverCentre(k, i - 2)) / 4;
      n = [c, Math.sqrt(1 + slope * slope), 1.25 + 1.5 * noise(i / 31, k + 9.5, this.seed + 31), clamp((this.riverCentre(k, i + 6) - 2 * c + this.riverCentre(k, i - 6)) / 36 * 22, -1, 1)];
      this.nodes.set(key, n);
    }
    return n;
  }
  creekAt(x, z) {
    const k0 = Math.round(x / RIVER_SPACING), i = Math.floor(z), f = z - i;
    let best = null;
    for (let k = k0 - 1; k <= k0 + 1; k++) {
      const a = this.creekNode(k, i), b = this.creekNode(k, i + 1), o = (x - lerp(a[0], b[0], f)) / lerp(a[1], b[1], f);
      if (!best || Math.abs(o) < Math.abs(best.o)) best = { o, s: z + k * 1000, half: lerp(a[2], b[2], f), bend: lerp(a[3], b[3], f) };
    }
    return best;
  }

  // ---- shape of the land ----
  riverCentre(k, z) {
    const s = this.seed + k * 977, c = k * RIVER_SPACING + (fbm(z / 150, k * 3.1, s, 2) - 0.5) * 230 + Math.sin(z / 27 + k * 2) * 7 * noise(z / 90, 4, s);
    return this.land < 2 ? c : c + (fbm(z / 21, k * 5.7, s + 13, 2) - 0.5) * 15;       // smaller, uneven bends
  }
  riverWidth(k, z) {
    if (this.land < 2) return 2.1 + 3.4 * Math.pow(noise(z / 38, k + 9.5, this.seed + 31), 2);
    return 1.1 + 4.4 * Math.pow(noise(z / 23, k + 9.5, this.seed + 31), 2) + 0.9 * noise(z / 6, k + 3.5, this.seed + 32);     // pools and narrows
  }

  // The nearest stream: how far to its edge (negative is in the water), and which side of a bend this is.
  // Inside of a bend is 1, outside is -1, a straight reach is 0.
  stream(x, z) {
    const k0 = Math.round(x / RIVER_SPACING);
    // Neighbouring points often share a row, so the last row's streams are kept.
    if (this._row !== z || this._k0 !== k0) {
      this._row = z; this._k0 = k0; this._streams = [];
      for (let k = k0 - 1; k <= k0 + 1; k++) {
        const c = this.riverCentre(k, z), slope = (this.riverCentre(k, z + 2) - this.riverCentre(k, z - 2)) / 4;
        this._streams.push([c, Math.sqrt(1 + slope * slope), this.riverWidth(k, z), (this.riverCentre(k, z + 7) - 2 * c + this.riverCentre(k, z - 7)) / 49]);
      }
    }
    // Pushing the bank in and out unevenly leaves small bays, points and slumped edges.
    const wx = this.land < 2 ? x : x + (fbm(x / 6.5, z / 6.5, this.seed + 6, 3) - 0.5) * 6;
    let best = 1e9, inside = 0;
    for (const [c, tilt, wide, bend] of this._streams) {
      const d = Math.abs(wx - c) / tilt - wide;
      if (d < best) { best = d; inside = clamp(bend * Math.sign(wx - c) * 22, -1, 1); }
    }
    best += (noise(x / 2.2, z / 2.2, this.seed + 5) - 0.5) * 0.9;
    if (this.land >= 2) {
      if (best < 6) best += (noise(x / 0.8, z / 0.8, this.seed + 7) - 0.5) * 0.4;
      if (best < -1.2) { const island = (noise(x / 3.4, z / 3.4, this.seed + 8) - 0.7) * 7; if (island > best) { best = island; inside = 1; } }     // gravel bars midstream
    }
    return { d: best, inside };
  }
  bank(x, z) { return this.wild ? this.wild.at(x, z).e : this.stream(x, z).d; }
  // How wide the bare gravel is here: a bar on the inside of a bend, almost nothing under a cut bank.
  gravel(x, z, inside = this.stream(x, z).inside) {
    if (this.land < 2) return 1.4;
    const base = inside > 0 ? lerp(1, 4.6, inside) : lerp(1, 0.25, -inside);
    return base * (0.45 + 1.1 * noise(x / 5, z / 5, this.seed + 9));
  }

  height(x, z, at) {
    if (this.wild) return this.wild.height(x, z);
    at = at || this.stream(x, z);
    const { d, inside } = at, bump = (fbm(x / 9, z / 9, this.seed + 71, 3) - 0.5) * 0.75;
    const hills = d < 0 ? 0 : fbm(x / 95, z / 95, this.seed + 17, 4);
    if (this.land < 2) {
      if (d < 0) return -Math.min(0.62, 0.08 + -d * 0.3) + bump * 0.12;
      return 0.02 + smooth(0, 3.2, d) * 0.55 + smooth(4, 150, d) * (2 + 24 * hills * hills) + bump * smooth(0.5, 6, d);
    }
    // Shallow off a gravel bar, deep under a cut bank.
    if (d < 0) return -Math.min(0.66, -d * lerp(0.36, 0.13, inside * 0.5 + 0.5)) + bump * 0.1 * smooth(0, 1, -d);
    const flat = this.gravel(x, z, inside), step = smooth(flat * 0.35, flat * 1.1 + 0.55, d);
    return Math.min(d, 0.4) * 0.1 + step * lerp(0.78, 0.5, inside * 0.5 + 0.5) + smooth(4, 150, d) * (2 + 24 * hills * hills) + bump * smooth(0.5, 6, d);
  }

  slope(x, z) {
    const r = this.wild ? 1.1 : 0.7, dx = this.height(x + r, z) - this.height(x - r, z), dz = this.height(x, z + r) - this.height(x, z - r);
    return Math.hypot(dx, dz) / (2 * r);
  }

  // Openness: 0 is thick timber, 1 is a clearing or meadow.
  open(x, z) { return this.wild ? this.wild.open(x, z) : smooth(0.52, 0.72, fbm(x / 34, z / 34, this.seed + 211, 3)); }
  damp(x, z) { return this.wild ? this.wild.damp(x, z) : clamp(1 - this.bank(x, z) / 45, 0, 1) * 0.6 + noise(x / 26, z / 26, this.seed + 77) * 0.4; }

  // Faint game trails: thin winding lines where animals pass between water and cover.
  // They fade in and out, so they are easy to lose. 0 is untouched ground.
  trail(x, z) {
    const wx = x + (noise(x / 13, z / 13, this.seed + 401) - 0.5) * 9, wz = z + (noise(x / 13, z / 13, this.seed + 402) - 0.5) * 9;
    const n = noise(wx / 47, wz / 47, this.seed + 403), e = 1.5;
    const gx = noise((wx + e) / 47, wz / 47, this.seed + 403) - n, gz = noise(wx / 47, (wz + e) / 47, this.seed + 403) - n;
    const d = Math.abs(n - 0.5) / Math.max(0.004, Math.hypot(gx, gz) / e);          // metres from the line
    if (d > 0.6) return 0;
    const wear = smooth(0.42, 0.7, noise(x / 19, z / 19, this.seed + 404)) * 0.8 + smooth(16, 2, this.wild ? Math.abs(this.creekAt(x, z).o) - 2 : this.bank(x, z)) * 0.3;
    return clamp((1 - smooth(0.12, 0.6, d)) * wear, 0, 0.9);
  }

  // ---- what grows where ----
  chunk(cx, cz) {
    const key = cx + ',' + cz;
    let c = this.chunks.get(key);
    if (c) return c;
    c = { cx, cz, key, objects: [] };
    const r = rng(Math.floor(hash2(cx, cz, this.seed + 900) * 4294967296));
    const placed = [];
    const add = (kind, x, z, gap, extra = {}) => {
      if (x < cx * CHUNK || x >= (cx + 1) * CHUNK || z < cz * CHUNK || z >= (cz + 1) * CHUNK) return null;
      for (const p of placed) if (Math.hypot(p.x - x, p.z - z) < Math.max(gap, p.gap)) return null;
      const id = key + ':' + c.objects.length;
      const o = { id, kind, x, z, y: this.height(x, z), rot: r() * Math.PI * 2, scale: 0.8 + r() * 0.45, variant: Math.floor(r() * 3), tint: r(), ...extra };
      placed.push({ x, z, gap });
      c.objects.push(o);
      return o;
    };
    const X = () => (cx + r()) * CHUNK, Z = () => (cz + r()) * CHUNK;
    if (this.wild) { this.grow(c, r); return this.settle(c); }

    for (let i = 0; i < 74; i++) {
      const x = X(), z = Z(), d = this.bank(x, z), open = this.open(x, z), roll = r();
      if (d < 1.6 || roll < open * 0.93) continue;
      if (this.land >= 2 && d < 8 && d < this.gravel(x, z) + 0.5) continue;          // floods keep the gravel bare
      const damp = this.damp(x, z), pick = r();
      if (pick < 0.075) add('snag', x, z, 1.5);
      else if (pick < 0.12) add('log', x, z, 2.2, { rotten: r() < 0.35 });
      else if (pick < 0.12 + 0.24 * (1 - damp) * (0.4 + open)) add('birch', x, z, 2);
      else if (pick < 0.42) add('sapling', x, z, 1.1);
      else add('spruce', x, z, 1.75);
    }
    for (let i = 0; i < 46; i++) {
      const x = X(), z = Z(), d = this.bank(x, z), open = this.open(x, z), pick = r();
      if (d < 0.8) { if (d > -0.5 && pick < 0.5) add('stones', x, z, 1.2); continue; }
      if (pick < 0.05) add('rock', x, z, 1.4);
      else if (pick < 0.13) add('stones', x, z, 1);
      else if (pick < 0.36 && r() < 0.35 + open * 0.6) add('blueberry', x, z, 1.1);
      else if (pick < 0.6 && r() < 0.3 + open * 0.7) add('dwarf', x, z, 1.1);
      else if (pick < 0.72 && d < 9) add('willow', x, z, 1.5);
      else if (pick < 0.86) add('litter', x, z, 1);
    }
    if (this.land >= 2) this.shore(cx, cz, r, add, X, Z);
    return this.settle(c);
  }

  // Everything that can be used in one square of wild land. The rest of the undergrowth is only scenery, kept in c.brush.
  grow(c, r) {
    const { cx, cz, key } = c, x0 = cx * CHUNK, z0 = cz * CHUNK, took = [], ids = new Set();
    c.brush = [];
    // Named by where it stands, so later changes to the forest cannot mix up what the player did.
    const put = (kind, variant, o, scale, more) => {
      let id = `${key}:${Math.round((o.x - x0) * 20)}_${Math.round((o.z - z0) * 20)}`; while (ids.has(id)) id += 'b'; ids.add(id);
      const q = { id, kind, variant, x: o.x, z: o.z, y: o.y, rot: o.rot, scale, lean: o.lean, to: o.to, shade: o.shade, wild: true, tint: hash2(Math.round(o.x * 50), Math.round(o.z * 50), this.seed), ...more };
      c.objects.push(q);
      return q;
    };
    for (const o of this.wild.square(x0, z0, x0 + CHUNK, z0 + CHUNK, 1, true, false)) {
      const how = WILD[o.n], luck = hash2(Math.round(o.x * 50), Math.round(o.z * 50), this.seed + 7);
      if (how) put(how[0], how[1], o, o.sc / how[2], how[0] === 'log' ? { rotten: luck < 0.4 && o.n !== 'fallen_a' } : undefined);
      else if (o.n.startsWith('blueberry') && luck < 0.016) put('blueberry', o.n.endsWith('a') ? 0 : 1, o, o.sc);
      else if (o.n.startsWith('blueberry') && luck > 0.96) put('dwarf', Math.floor(o.rot) % 3, o, o.sc * 0.8);
      else c.brush.push(o);
    }
    // Loose stones and fallen sticks, lying where nothing else is in the way.
    for (let i = 0; i < 40; i++) {
      const x = x0 + r() * CHUNK, z = z0 + r() * CHUNK, rot = r() * 6.28, sc = 0.8 + r() * 0.45, v = Math.floor(r() * 3), at = this.wild.at(x, z), pick = r();
      const kind = at.e < 0.4 || (at.bar > 0.4 && at.e < 3) ? (at.e > -0.5 ? 'stones' : null) : pick < 0.28 ? 'litter' : pick < 0.36 ? 'stones' : null;
      if (!kind || took.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.3) || c.objects.some(o => (KINDS[o.kind].solid || o.kind === 'log') && Math.hypot(o.x - x, o.z - z) < 0.9)) continue;
      took.push([x, z]);
      put(kind, kind === 'litter' && at.e < 6 ? 3 : v, { x, z, y: this.height(x, z) - 0.02, rot, lean: 0, to: 0, shade: 0 }, sc);
    }
  }

  // Put back what the player changed here before.
  settle(c) {
    for (const o of c.objects) {
      const ch = this.changes[o.id];
      if (ch) Object.assign(o, ch);
      o.left = o.left || {};
    }
    this.chunks.set(c.key, c);
    return c;
  }

  // What breaks up the water's edge: boulders half in the stream, logs the floods left, stones, and willows leaning out.
  shore(cx, cz, r, add, X, Z) {
    for (let i = 0; i < 170; i++) {
      const x = X(), z = Z(), pick = r(), spin = r(), { d, inside } = this.stream(x, z);
      if (d < -2.2 || d > 5) continue;
      const wide = this.gravel(x, z, inside), brush = noise(x / 8, z / 8, this.seed + 61);
      if (d < 0.5 && pick < 0.10) add('rock', x, z, 1.2, { scale: 0.45 + spin * 0.6 });
      else if (d > -0.9 && d < wide + 0.6 && pick < 0.17) add('log', x, z, 2.4, { rotten: false, rot: Math.PI / 2 + (spin - 0.5) * 1.9 });
      else if (d > -0.9 && d < wide && pick < 0.42) add('stones', x, z, 0.8);
      else if (d > wide * 0.6 && d < wide + 3 && brush > 0.42) add('willow', x, z, 1.1, { scale: 0.55 + spin * 0.6 });
    }
  }

  // The next square around this one that has not been grown yet. The view grows them one a frame.
  missing(cx, cz) { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (!this.chunks.has((cx + i) + ',' + (cz + j))) return [cx + i, cz + j]; return null; }

  chunkAt(x, z) { return this.chunk(Math.floor(x / CHUNK), Math.floor(z / CHUNK)); }

  *near(x, z, radius) {
    const x0 = Math.floor((x - radius) / CHUNK), x1 = Math.floor((x + radius) / CHUNK);
    const z0 = Math.floor((z - radius) / CHUNK), z1 = Math.floor((z + radius) / CHUNK);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      for (const o of this.chunk(cx, cz).objects) {
        if (!o.gone && Math.hypot(o.x - x, o.z - z) <= radius) yield o;
      }
    }
  }

  // Record a lasting change to one object.
  change(o, patch) {
    Object.assign(o, patch);
    this.changes[o.id] = { ...(this.changes[o.id] || {}), ...patch };
    if (o.left) this.changes[o.id].left = o.left;
  }

  find(id) {
    const [cx, cz] = id.split(':')[0].split(',').map(Number);
    return this.chunk(cx, cz).objects.find(o => o.id === id);
  }

  // How much the trees and ground block the wind here: 0 open, about 0.9 thick timber.
  windShelter(x, z) {
    let cover = 0;
    for (const o of this.near(x, z, 11)) {
      const w = { spruce: 1, birch: 0.35, youngbirch: 0.2, sapling: 0.5, snag: 0.12, rock: 0.25, willow: 0.4, dwarf: 0.12 }[o.kind];
      if (w) cover += w * (1 - Math.hypot(o.x - x, o.z - z) / 13);
    }
    return clamp(1 - Math.exp(-cover / 5.5), 0, 0.92);
  }
  // Branches overhead that catch rain.
  canopy(x, z) {
    let c = 0;
    for (const o of this.near(x, z, 2.6)) {
      const w = { spruce: 0.8, birch: 0.35, sapling: 0.15 }[o.kind];
      if (w) c += w * clamp(1.35 - Math.hypot(o.x - x, o.z - z) / 2, 0, 1);
    }
    return clamp(c, 0, 0.8);
  }

  // A fair start: level, dry ground, with water, wood, dead wood and berries within reach.
  findStart() {
    const r = rng(this.seed ^ 0x5bd1e995);
    let best = null;
    for (let i = 0; i < 260; i++) {
      const x = (r() - 0.5) * 2400, z = (r() - 0.5) * 2400;
      const d = this.bank(x, z);
      if (d < 16 || d > 70 || this.slope(x, z) > 0.16 || this.open(x, z) < 0.15 || this.open(x, z) > 0.7) continue;
      const n = {};
      for (const o of this.near(x, z, 45)) n[o.kind] = (n[o.kind] || 0) + 1;
      let crowd = 0;
      for (const o of this.near(x, z, 3)) if (KINDS[o.kind].solid) crowd++;
      const score = Math.min(n.snag || 0, 5) * 2 + Math.min(n.birch || 0, 6) + Math.min(n.blueberry || 0, 8) + Math.min(n.log || 0, 4) + Math.min(n.litter || 0, 6) - crowd * 5;
      const fair = (n.snag || 0) >= 2 && (n.birch || 0) >= 2 && (n.blueberry || 0) >= 3 && (n.spruce || 0) >= 12;
      if (!best || score + (fair ? 50 : 0) > best.score) best = { x, z, score: score + (fair ? 50 : 0) };
      if (this.chunks.size > 900) this.chunks.clear();
      if (best.score > 70) break;
    }
    return best || { x: 60, z: 0 };
  }
}
