// Places worth walking to: a beaver pond, a bog, an old burn, a trapper's ruin and a cliff. The land is cut into big squares, and
// the seed alone decides which hold a place, of what kind and where. Many hold nothing, so no two runs are laid out alike.
// This file only shapes the land and says what grows there. What can be done in them is in visits.js.
import { hash2, noise, fbm, rng, clamp, lerp, smooth } from './rng.js';

const SQUARE = 340, FILLED = 0.62, STRAY = 210;          // metres across a square, how many hold a place, and how far a place may lie about in it
const SORTS = ['pond', 'pond', 'burn', 'burn', 'bog', 'bog', 'cliff', 'cliff', 'ruin'];          // a cabin is the rare find
const LATER = [...SORTS, 'spire'];          // once there are mountains, a lone spire of rock as well, and it is as rare as a cabin
// r: about how far out it reaches, in metres. room: how far from a stream it has to be.
export const PLACES = {
  pond:  { name: 'Beaver pond', r: 27 },
  bog:   { name: 'Cranberry bog', r: 34, room: 62 },
  burn:  { name: 'Old burn', r: 46, room: 40 },
  ruin:  { name: 'Trapper’s cabin', r: 9, room: 24 },
  cliff: { name: 'Stone cliff', r: 44, room: 70 },
  tarn:  { name: 'Pond', r: 22 },
  lake:  { name: 'Lake', r: 220 },
  spire: { name: 'Rock spire', r: 11, room: 30 },
  falls: { name: 'Waterfall', r: 16 },
  peaks: { name: 'Mountains', r: 260 },          // only a name for the map: they shape themselves, in world.js
};
// Ponds the ice left behind lie on a grid of their own, so that the five places above stay as rare as they were. Some country is full of them, and some has none.
// size: how far it is to the shore, about. deep: metres in the middle. Only a deep one keeps its fish through the winter.
const WET = 250, TARNS = [{ n: 1, size: [6, 9], deep: 0.75 }, { n: 1, size: [6, 9], deep: 0.75 }, { n: 2, size: [9, 13], deep: 1.5 }, { n: 2, size: [9, 13], deep: 1.5 }, { n: 3, size: [15, 21], deep: 3.2 }];
export const WATER = { pond: 1, bog: 1, tarn: 1, lake: 1 };          // the places that hold standing water

export class Places {
  constructor(world) { this.w = world; this.seed = world.seed; this.squares = new Map(); this.pools = new Map(); this.lists = new Map(); }
  /** What one big square holds: a kind, or null for plain forest. A pond needs a stream in its square, or it is a bog instead. */
  kindOf(i, j) {
    if (hash2(i, j, this.seed + 8101) > FILLED) return null;
    const list = this.w.land >= 9 ? LATER : SORTS, kind = list[Math.floor(hash2(i, j, this.seed + 8102) * list.length)]; if (kind !== 'pond') return kind;
    const at = this.onStream(i, j), L = this.w.lake;
    if (L && (at.k === L.k || this.w.gap(at.k, at.z - 30) || this.w.gap(at.k, at.z + 30) || this.shore(at.x, at.z) < 60)) return 'bog';          // no beaver dams a river
    return Math.abs(at.x - at.mx) < STRAY / 2 ? kind : 'bog';
  }
  /** Metres to the shore of the big lake, for keeping things clear of it. */
  shore(x, z) { const L = this.w.lake; return L ? this.edge(L, x, z) : 1e9; }
  /** Is this in the mountains, or within r of them. */
  high(x, z, r) { const M = this.w.range; return !!M && z - r < M.foot + 90 && z + r > M.back - 90; }
  /** Where the river comes down out of the mountains: one waterfall in each land, at the foot of a rock step. */
  falls() {
    if (this.fall === undefined) { const w = this.w, M = w.range; this.fall = M ? { id: 'falls', kind: 'falls', x: w.riverCentre(w.lake.k, M.head), z: M.head, r: PLACES.falls.r, tall: 9.5 + 3 * hash2(3, 9, this.seed + 8321) } : null; }
    return this.fall;
  }
  onStream(i, j) { const mx = (i + 0.5) * SQUARE, k = Math.round(mx / 420), z = (j + 0.5) * SQUARE + (hash2(i, j, this.seed + 8103) - 0.5) * STRAY; return { mx, k, z, x: this.w.riverCentre(k, z) }; }
  /** The place in one big square, or null where nothing fitted. */
  square(i, j) {
    const key = i + ',' + j; let p = this.squares.get(key);
    if (p === undefined) this.squares.set(key, (p = this.make(i, j, this.kindOf(i, j))));
    return p;
  }
  make(i, j, kind) {
    if (!kind) return null;
    const w = this.w, r = rng(Math.floor(hash2(i, j, this.seed + 8200) * 4294967296)), mx = (i + 0.5) * SQUARE, mz = (j + 0.5) * SQUARE, id = `${kind}:${i},${j}`;
    if (kind === 'pond') {                                     // always on a stream, with the dam at its lower end
      const { x, z, k } = this.onStream(i, j), size = 14 + r() * 4;
      const dam = z + size * 1.02; return { id, kind, x, z, size, dam, damX: w.riverCentre(k, dam), r: PLACES.pond.r, lodge: { x: x + (r() - 0.5) * 7, z: z - size * 0.35 } };
    }
    let best = null; const ponds = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (this.kindOf(i + a, j + b) === 'pond') ponds.push(this.square(i + a, j + b));
    for (let n = 0; n < 26; n++) {
      const x = mx + (r() - 0.5) * STRAY, z = mz + (r() - 0.5) * STRAY, d = w.river(x, z).d; if (d < PLACES[kind].room || this.shore(x, z) < PLACES[kind].r + 30 || this.high(x, z, PLACES[kind].r + 40) || ponds.some(p => Math.hypot(p.x - x, p.z - z) < 70 + PLACES[kind].r)) continue;
      const tilt = Math.abs(w.plain(x + 8, z) - w.plain(x - 8, z)) + Math.abs(w.plain(x, z + 8) - w.plain(x, z - 8)), score = -tilt + r() * 0.5;
      if (!best || score > best.score) best = { x, z, score };
    }
    if (!best) return null;
    const p = { id, kind, x: best.x, z: best.z, r: PLACES[kind].r, rot: r() * 6.283 };
    if (kind === 'cliff') { p.rot = Math.PI / 4 + (r() - 0.5) * 1.7; p.tall = 6 + r() * 2.5; p.long = 40; p.cave = (r() - 0.5) * 22; }          // it faces the south, more or less, where the sun and the first view are
    if (kind === 'ruin' || kind === 'cliff') p.y = w.lake ? w.plain(p.x, p.z, w.river(p.x, p.z), Math.max(0, this.shore(p.x, p.z)) + 2) : w.plain(p.x, p.z);
    return p;
  }
  /** The pond in one square of the wet grid, or null. It lies in low ground, clear of streams and of the other places. */
  tarn(i, j) {
    if (this.w.land < 7) return null; const key = i + ',' + j; let p = this.pools.get(key);
    if (p === undefined) this.pools.set(key, (p = this.dig(i, j))); return p;
  }
  dig(i, j) {
    if (hash2(i, j, this.seed + 8106) > 0.55 * smooth(0.3, 0.66, noise(i / 1.9, j / 1.9, this.seed + 8107))) return null;
    const w = this.w, r = rng(Math.floor(hash2(i, j, this.seed + 8108) * 4294967296)), T = TARNS[Math.floor(r() * TARNS.length)], size = lerp(...T.size, r()), turn = r() * 6.283, lobes = [];
    // A large one is two or three hollows run together, so it has bays and points.
    let far = 0; for (let n = 0; n < T.n; n++) { const a = turn + n * 2.1 + r() * 0.8, off = n ? size * (0.95 + r() * 0.35) : 0, k = size * (n ? 0.55 + r() * 0.35 : 1); lobes.push([Math.sin(a) * off, Math.cos(a) * off, k]); far = Math.max(far, off + k * 1.14); }
    let best = null; const others = this.around((i + 0.5) * WET, (j + 0.5) * WET, 230, p => p.r, true);
    for (let n = 0; n < 18; n++) {
      const x = (i + 0.2 + 0.6 * r()) * WET, z = (j + 0.2 + 0.6 * r()) * WET; if (w.river(x, z).d < far + 12 || this.shore(x, z) < far + 30 || this.high(x, z, far + 40) || others.some(p => Math.hypot(p.x - x, p.z - z) < p.r + far + (p.kind === 'ruin' ? 90 : 16))) continue;
      const h = w.plain(x, z); if (h < (T.n === 1 ? 11 : 8) && (!best || h < best.h)) best = { x, z, h };
    }
    return best && { id: `tarn:${i},${j}`, kind: 'tarn', x: best.x, z: best.z, r: far, size, deep: T.deep, sort: T.n, lobes };
  }
  /** Every place that shapes the land near a point. Asked for thousands of times, so the answer is kept for each small square. */
  near(x, z) {
    const a = Math.floor(x / 32), b = Math.floor(z / 32); if (a === this.a && b === this.b) return this.list;
    const key = a * 65536 + b; let l = this.lists.get(key);
    if (!l) { if (this.lists.size > 3000) this.lists.clear(); this.lists.set(key, (l = this.around((a + 0.5) * 32, (b + 0.5) * 32, 24, p => (p.kind === 'cliff' ? 95 : p.kind === 'bog' ? 175 : p.kind === 'tarn' ? p.r + 90 : p.kind === 'lake' ? p.r + 160 : p.kind === 'falls' ? 170 : p.r + 14)))); }
    this.a = a; this.b = b; return (this.list = l);
  }
  /** The places whose middle is within reach. dry: without the ponds of the wet grid. */
  around(x, z, r, more = () => 0, dry = false) {
    const out = [], ci = Math.floor(x / SQUARE), cj = Math.floor(z / SQUARE), n = Math.ceil((r + 175) / SQUARE);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const p = this.square(i, j); if (p && Math.hypot(p.x - x, p.z - z) < r + more(p)) out.push(p); }
    if (!dry && this.w.land >= 7) { const m = Math.ceil((r + 130) / WET), a = Math.floor(x / WET), b = Math.floor(z / WET); for (let i = a - m; i <= a + m; i++) for (let j = b - m; j <= b + m; j++) { const p = this.tarn(i, j); if (p && Math.hypot(p.x - x, p.z - z) < r + more(p)) out.push(p); } }
    const L = this.w.lake; if (L && !dry && Math.hypot(L.x - x, L.z - z) < r + more(L)) out.push(L);
    const F = !dry && this.falls(); if (F && Math.hypot(F.x - x, F.z - z) < r + more(F)) out.push(F);
    return out;
  }

  // ---------- how far in ----------
  /** Metres to the edge of a place, negative inside. The edges wander. */
  edge(p, x, z) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (p.kind === 'pond') return Math.hypot(dx, dz * 0.92) - p.size * (0.86 + 0.34 * noise(x / 8 + 9, z / 8, this.seed + 8301));
    if (p.kind === 'tarn') { let e = 1e9; const wild = 0.84 + 0.3 * noise(x / 8 + 9, z / 8, this.seed + 8301); for (const [u, v, k] of p.lobes) { const q = Math.hypot(dx - u, dz - v) - k * wild, s = Math.max(0, 5 - Math.abs(e - q)) / 5; e = Math.min(e, q) - s * s * 1.25; } return e; }
    if (p.kind === 'lake') {                                   // long bays and blunt points, then a shoreline that wanders
      const c = Math.cos(p.turn), s = Math.sin(p.turn), u = dx * c - dz * s, v = dx * s + dz * c, l = d || 1, R = 1 / Math.hypot(u / l / p.a, v / l / p.b) * (0.74 + 0.46 * noise(u / l * 1.7 + 5, v / l * 1.7 + 5, this.seed + 8311)), I = p.isle;
      const e = (d - R) * 0.86 + (noise(x / 24, z / 24, this.seed + 8312) - 0.5) * 17, h = I.r * (0.75 + 0.5 * noise(x / 9, z / 9, this.seed + 8313)) - Math.hypot(u - Math.sin(I.a) * p.a * I.off, v - Math.cos(I.a) * p.b * I.off);
      this.rim = e; return Math.max(e, h);
    }
    if (p.kind === 'ruin') return d - 5.5;
    if (p.kind === 'cliff') return d - p.r;
    return d - p.r * (0.62 + 0.5 * noise(x / 17, z / 17 + 5, this.seed + 8302));
  }
  /** The quiet bays of the lake, where rushes and lilies stand. Elsewhere its shore is stones. */
  reedy(x, z) { return noise(x / 45, z / 45, this.seed + 8314) > 0.6; }
  /** Standing water that is not a stream: metres to its edge, and how deep it may get. */
  still(x, z) {
    let d = 1e9, deep = 0.66, dam = -1e9, own = false, bed, open = false, lake = false;
    for (const p of this.near(x, z)) {
      if (p.kind === 'pond') {
        const u = x - p.damX, v = z - p.dam + u * u * 0.03 + (noise(x / 3, 7, this.seed + 8303) - 0.5) * 0.8;          // the dam bows against the current, and holds the pond back on its upper side
        const e = Math.max(this.edge(p, x, z), v); if (e < d) { d = e; own = false; if (e < 0) deep = 1.2; }
        if (Math.abs(u) < 13) dam = Math.max(dam, 1.0 - Math.abs(v));
      } else if (p.kind === 'tarn') { const e = this.edge(p, x, z); if (e < d) { d = e; own = true; lake = false; if (e < 0) deep = p.deep; } }
      else if (p.kind === 'lake') { const e = this.edge(p, x, z); if (e < d) { d = e; own = true; if (e < 0) { deep = p.deep; bed = 0.17; } } open = this.rim < -10; lake = d === e; }          // out here the lake has swallowed the river
      else if (p.kind === 'bog') { const e = this.edge(p, x, z); if (e < -4) { const q = (0.65 - noise(x / 4.4, z / 4.4, this.seed + 8304)) * 9 + Math.max(0, 7 + e) * 0.7; if (q < d) { d = q; own = false; deep = 0.5; } } }
    }
    return { d, deep, dam, own, bed, open, lake };
  }
  /** How the hills lie back: a bog keeps its bowl as a stream keeps its valley. */
  low(x, z) { let d = 1e9; for (const p of this.near(x, z)) if (p.kind === 'bog') d = Math.min(d, Math.max(0, this.edge(p, x, z)) + 2); else if (p.kind === 'tarn') d = Math.min(d, Math.max(0, this.edge(p, x, z)) * 1.75 + 2); else if (p.kind === 'lake') d = Math.min(d, Math.max(0, this.edge(p, x, z)) + 2); else if (p.kind === 'falls') d = Math.min(d, Math.max(0, Math.hypot(x - p.x, z - p.z) - 7) + 2); return d; }
  /** Where a point is on a cliff: s runs in from the lip of the face, t along it. */
  static on(p, x, z) { const dx = x - p.x, dz = z - p.z, a = Math.sin(p.rot), b = Math.cos(p.rot); return { s: -(dx * a + dz * b), t: dx * b - dz * a }; }
  /** The last word on the height of dry land. */
  shape(x, z, h, d) {
    for (const p of this.near(x, z)) {
      if (p.kind === 'cliff') {
        const { s: s0, t } = Places.on(p, x, z); if (s0 < -4 || s0 > 80 || Math.abs(t) > p.long) continue;
        const s = s0 + (fbm(t / 9, 3, this.seed + 8305, 2) - 0.5) * 7 * smooth(3, 9, Math.abs(t - p.cave)), ledge = 1.6 + 2.6 * noise(t / 6, 9, this.seed + 8306);
        h += p.tall * (1 - smooth(p.long * 0.5, p.long, Math.abs(t))) * (0.62 * smooth(0, 1.2, s) + 0.38 * smooth(ledge, ledge + 1.1, s)) * (1 - smooth(16, 78, s));
      } else if (p.kind === 'bog') {
        const k = smooth(5, -6, this.edge(p, x, z)); if (k > 0) h = lerp(h, Math.min(0.16, d * 0.14) + 0.12 * smooth(0.5, 0.75, noise(x / 1.7, z / 1.7, this.seed + 8307)) * Math.min(1, d), k);
      } else if (p.kind === 'spire') h += 3.2 * smooth(24, 3, Math.hypot(x - p.x, z - p.z));
      else if (p.kind === 'falls') {
        const t = Math.abs(x - p.x), s = p.z - z + (fbm(x / 9, 3, this.seed + 8322, 2) - 0.5) * 9 * smooth(5, 14, t); if (s < 0 || s > 130 || t > 46) continue;
        const ledge = 2.2 + 3 * noise(x / 6, 9, this.seed + 8323), tall = p.tall * (1 - smooth(16, 46, t)) - 1.1 * smooth(3.2, 1.4, t);          // worn down where the water goes over
        h += tall * (0.6 * smooth(0, 1.3, s) + 0.4 * smooth(ledge, ledge + 1.2, s)) * (1 - smooth(30, 130, s));
      } else if (p.kind === 'ruin') h = lerp(h, p.y, 1 - smooth(4, 10, Math.hypot(x - p.x, z - p.z)));
    }
    return h;
  }
  /** What the ground is like here, 0 to 1 each: burnt, boggy, bare rock where it is steep, and a floor where nothing grows. */
  ground(x, z) {
    let burn = 0, bog = 0, rock = 0, floor = 0, mud = 0, reeds = 0;
    for (const p of this.near(x, z)) { if (p.kind === 'burn') burn = Math.max(burn, smooth(2, -9, this.edge(p, x, z))); else if (p.kind === 'bog') bog = Math.max(bog, smooth(2, -5, this.edge(p, x, z)));
      else if (p.kind === 'pond') mud = Math.max(mud, smooth(7, 2, this.edge(p, x, z)));
      else if (p.kind === 'tarn') { const e = this.edge(p, x, z); if (e < 5) { mud = Math.max(mud, 0.8 * smooth(5, 1, e)); if (e < 2.4) reeds = 1; } }
      else if (p.kind === 'lake') { const e = this.edge(p, x, z); if (e < 5 && e > -30 && this.reedy(x, z)) { mud = Math.max(mud, 0.6 * smooth(5, 1, e)); if (e < 2.4) reeds = 1; } }
      else if (p.kind === 'cliff') { const { s, t } = Places.on(p, x, z); if (s > -9 && s < 16 && Math.abs(t) < p.long) rock = Math.max(rock, smooth(-9, -5, s) * smooth(16, 11, s) * smooth(p.long, p.long * 0.8, Math.abs(t))); if (Math.abs(t - p.cave) < 2.6 && s < -0.6 && s > -4) floor = 1; }
      else if (p.kind === 'falls') { const t = Math.abs(x - p.x), s = p.z - z; if (t < 44 && s > -5 && s < 13) rock = Math.max(rock, smooth(-5, -1, s) * smooth(13, 9, s) * smooth(44, 34, t)); }
      else if (p.kind === 'ruin') { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), q = Math.sin(p.rot); if (Math.abs(dx * c - dz * q) < 2.6 && Math.abs(dx * q + dz * c) < 2.1) floor = 1; } }
    return { burn, bog, rock, floor, reeds, mud: Math.max(mud, bog) };
  }
  /** The place a point is inside, or null. */
  at(x, z, slack = 0) { return this.near(x, z).find(p => this.edge(p, x, z) < slack) || null; }

  // ---------- what grows and stands there ----------
  /** Changes one ordinary plant before it takes root: a new kind, the same, or null for none. */
  suits(kind, x, z, roll) {
    for (const p of this.near(x, z)) {
      const e = this.edge(p, x, z);
      if (p.kind === 'bog' && e < -1) { if (kind === 'spruce' || kind === 'sapling') return roll < 0.16 ? 'sapling' : null; if (kind === 'birch' || kind === 'snag' || kind === 'log' || kind === 'rock' || kind === 'stones' || kind === 'litter' || kind === 'willow') return null; }
      else if (p.kind === 'burn' && e < -2) { if (kind === 'spruce' || kind === 'birch' || kind === 'snag') return roll < 0.62 ? 'char' : null; if (kind === 'sapling' || kind === 'willow') return roll < 0.3 ? kind : null; if (kind === 'blueberry' && roll < 0.5) return null; }
      else if (p.kind === 'ruin' && e < 2.5) return null;
      else if (p.kind === 'cliff') { const { s, t } = Places.on(p, x, z); if (Math.abs(t) < p.long && s > -4.5 && s < 9 && kind !== 'stones') return null; if (Math.abs(t) < p.long * 0.8 && s <= -4.5 && s > -9 && KEEP[kind]) return null; }
      else if (p.kind === 'spire') { if (KEEP[kind] ? e < 0 : e < -6.5) return null; }          // room round it, so that it stands alone
      else if (p.kind === 'falls') { const t = Math.abs(x - p.x), s = p.z - z; if (t < 3.5 && s > -2 && s < 24) return null; if (KEEP[kind] && t < 17 && s > -13 && s < 9) return null; }
      else if (p.kind === 'tarn') { if (e < 2.5 && (kind === 'stones' || kind === 'rock') && roll < 0.85) return null; if (KEEP[kind] && e < 7 && roll < smooth(7, 2, e) * 0.7) return null; }          // mud, not gravel, and wet feet for a tree
      else if (p.kind === 'lake') { if (KEEP[kind] && e < 6 && roll < smooth(6, 2, e) * 0.75) return null; }          // ice shoves the shore clear
      else if (p.kind === 'pond' && (Math.hypot(x - p.damX, (z - p.dam) * 2) < 11 || (KEEP[kind] && roll < smooth(15, 4, e) * 0.85))) return null;          // the beaver has had the trees nearest the water
    }
    return kind;
  }
  /** Everything that belongs to the place itself. add(kind, x, z, gap, more) drops what falls outside the square of land being built. */
  furnish(cx, cz, size, add) {
    for (const p of this.around((cx + 0.5) * size, (cz + 0.5) * size, size, p => p.r + 6)) {
      const r = rng(Math.floor(hash2(Math.round(p.x), Math.round(p.z), this.seed + 8400) * 4294967296));
      // Every number is drawn whether or not it lands in this square, so neighbours agree.
      const put = (kind, x, z, gap, more = {}) => add(kind, x, z, gap, { rot: r() * 6.283, scale: 0.85 + r() * 0.3, variant: Math.floor(r() * 3), tint: r(), of: p.id, ...more });
      const ring = (n, f) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * p.r, q = r(); f(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, q); } };
      if (p.kind === 'pond') {
        put('lodge', p.lodge.x, p.lodge.z, 0, { scale: 1, y: -0.35 });
        for (let u = -11.8; u <= 11.8; u += 1.18) { const x = p.damX + u + (r() - 0.5) * 0.4, z = p.dam - u * u * 0.03 - (noise(x / 3, 7, this.seed + 8303) - 0.5) * 0.8; if (this.w.stream(x, z - 1.7).d < 0.8) put('dam', x, z, 0, { rot: (r() - 0.5) * 0.7, scale: 0.9 + r() * 0.25 }); }
        ring(90, (x, z, q) => { const e = this.w.stream(x, z).d; if (e < -0.6 && e > -5 && q < 0.4) put('snag', x, z, 2.4, { scale: 0.6 + q }); else if (e > 0.8 && e < 9 && q < 0.42) put('gnawed', x, z, 1.8, { variant: q < 0.21 ? 0 : 2 }); else if (e > 0.6 && e < 4 && q > 0.5) put('willow', x, z, 1.3); });
      } else if (p.kind === 'tarn') ring(Math.round(p.r * p.r * 0.22), (x, z, q) => { const e = this.edge(p, x, z), thick = noise(x / 9, z / 9, this.seed + 8309); if (e > 0.5 && e < 4 && thick > 0.42 && q < 0.75) put('willow', x, z, 1.2, { scale: 0.6 + r() * 0.55 }); else if (e > -1.6 && e < 6 && q > 0.95) put('snag', x, z, 2.6, { scale: 0.45 + r() * 0.3 }); else if (e > -1.2 && e < 0.8 && q > 0.90) put('log', x, z, 2.6, { rotten: true, rot: r() * 6.283 }); });
      else if (p.kind === 'bog') ring(150, (x, z, q) => { const e = this.edge(p, x, z); if (e > -2 || this.w.stream(x, z).d < 0.5) return; if (q < 0.4) put('cranberry', x, z, 1.1); else if (q < 0.55) put('dwarf', x, z, 1.2, { scale: 0.6 }); else if (q > 0.93) put('snag', x, z, 3, { scale: 0.42 + r() * 0.15 }); });
      else if (p.kind === 'burn') ring(120, (x, z, q) => { if (this.edge(p, x, z) > -3) return; if (q < 0.34) put('char', x, z, 1.9); else if (q < 0.48) put('charlog', x, z, 2.2); });
      else if (p.kind === 'ruin') {
        put('cabin', p.x, p.z, 0, { rot: p.rot, scale: 1, variant: 0 });
        const c = Math.cos(p.rot), s = Math.sin(p.rot), spot = (kind, x, z, more) => put(kind, p.x + x * c + z * s, p.z - x * s + z * c, 0, { rot: p.rot, scale: 1, variant: 0, ...more });
        spot('stove', -1.85, 0.9); spot('bunk', 1.7, 0.75); spot('shelf', 0.1, 1.55); spot('gnawed', 4.6, -3.4, { variant: 1, old: true });
      } else if (p.kind === 'spire') {
        put('spire', p.x, p.z, 0, { scale: 0.95 + r() * 0.2 }); for (let i = 0; i < 13; i++) { const a = r() * 6.283, d = 3.8 + r() * 5, big = r(); put(big < 0.55 ? 'rock' : 'stones', p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 1.4, { scale: 0.5 + big * 0.9 }); }
      } else if (p.kind === 'falls') {
        for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, t = 2.2 + r() * 9, q = r(); put(q < 0.7 ? 'rock' : 'stones', p.x + side * t, p.z + 0.6 + r() * 3.6 * (1 - t / 16), 1.1, { scale: 0.5 + r() * 0.8 }); }
      } else if (p.kind === 'cliff') {
        const c = Math.cos(p.rot), s = Math.sin(p.rot), spot = (t, u) => [p.x + t * c - u * s, p.z - t * s - u * c];          // t along the face, u in from the lip
        put('overhang', ...spot(p.cave, -2.1), 0, { rot: p.rot, scale: 1, variant: 0 });
        for (let t = -32; t <= 32; t += 3.1) {
          const [x, z] = spot(t + (r() - 0.5) * 2, -2.6 - r() * 4.5), q = r(); if (Math.abs(t - p.cave) < 5) continue;
          if (q < 0.42) put('seam', x, z, 1.7); else if (q < 0.8) put('rock', x, z, 1.7, { scale: 0.6 + r() * 0.6 }); else put('stones', x, z, 1);
        }
      }
    }
  }
}
/** What he remembers of the shape of some water, for the map. */
export const drawn = (w, p) => (p.kind === 'tarn' ? { r: Math.round(p.r) } : p.kind === 'lake' ? { r: Math.round(p.r), rim: Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 6.283; let d = p.r * 1.5; while (d > 20 && w.places.edge(p, p.x + Math.sin(a) * d, p.z + Math.cos(a) * d) > 0) d -= 4; return Math.round(d); }) } : {});
const KEEP = { spruce: 1, birch: 1, snag: 1 };          // tall trees stand back from the foot of a cliff, so that it can be seen
