// The land. Built square by square from the seed, following natural rules:
// streams first, then banks and hills, then what grows where.
// Only what the player changes is saved.
import { hash2, noise, fbm, rng, clamp, lerp, smooth } from './rng.js';
import { Places, WATER } from './places.js';

export const CHUNK = 32;            // metres along one side of a map square
export const LAND = 9;              // goes up when the way land grows changes; a saved run keeps the land it began with. 3 was tried and taken out. 4 has the places in places.js. 5 has large boulders, 6 upturned stumps, 7 ponds, 8 the lake and its river, 9 the mountains. The next is 10
export const TIMBER = 58;           // metres above the water where the last trees give up
const RIVER_SPACING = 420;          // rough distance between streams

// The walls of the trapper's cabin that still stand, with the gap where the door was.
const CABIN = []; for (let u = -2.5; u <= 2.5; u += 0.5) { CABIN.push([u, 2.1, 0.3]); if (Math.abs(u) > 0.9) CABIN.push([u, -2.1, 0.3]); } for (let v = -1.6; v <= 1.6; v += 0.53) CABIN.push([-2.6, v, 0.3], [2.6, v, 0.3]);
export const KINDS = {
  spruce:   { name: 'Spruce', solid: 0.3, tall: [14.3, 11.7, 8.7], wide: [1.95, 1.55, 1.2], tree: true },
  sapling:  { name: 'Young spruce', solid: 0.12, tall: [2.65, 4.5, 3.3], wide: [0.75, 0.85, 0.9], tree: true },
  birch:    { name: 'Paper birch', solid: 0.2, tall: [14, 11.6, 8.8], wide: [3.1, 2.4, 1.9], tree: true },
  snag:     { name: 'Standing dead spruce', solid: 0.2, tall: [8, 7.1, 7], wide: [0.7, 0.75, 0.6], tree: true },
  log:      { name: 'Fallen log', solid: 0.45, tall: 0.5, wide: 2 },
  rock:     { name: 'Rock', solid: 0.6, tall: 0.8, wide: 0.9 },
  boulder:  { name: 'Boulder', solid: 1.35, tall: [2.1, 1.75, 2.35], wide: [1.75, 1.8, 1.7] },          // as big as a truck. Left by the ice, and a wall that is already there
  roots:    { name: 'Upturned stump', solid: 0.8, tall: 1.75, wide: 1.5, blocks: [[0, -1.3, 0.3], [0, -1.9, 0.28], [0, -2.5, 0.25]] },          // a big spruce the wind threw over long ago, its roots standing up beside the hole they left
  stones:   { name: 'Loose stones', solid: 0, tall: 0.2, wide: 0.6 },
  blueberry:{ name: 'Blueberry bush', solid: 0, tall: 0.5, wide: 0.7 },
  dwarf:    { name: 'Dwarf birch', solid: 0, tall: 0.9, wide: 0.8 },
  willow:   { name: 'Willow', solid: 0.1, tall: 2.2, wide: 1.2 },
  litter:   { name: 'Fallen sticks', solid: 0, tall: 0.1, wide: 0.7 },
  // what belongs to a place. blocks: solid spots of something too long for one circle, as [x, z, radius] before it is turned
  char:     { name: 'Burnt spruce', solid: 0.2, tall: [8.5, 6.6, 7.4], wide: [0.6, 0.6, 0.5], tree: true },
  charlog:  { name: 'Charred log', solid: 0.4, tall: 0.5, wide: 2 },
  lodge:    { name: 'Beaver lodge', solid: 2.3, tall: 1.9, wide: 2.9 },
  dam:      { name: 'Beaver dam', solid: 0, tall: 0.7, wide: 1.2 },
  gnawed:   { name: 'Beaver-cut stump', solid: 0.18, tall: 0.6, wide: 1.3 },
  cranberry:{ name: 'Bog cranberry', solid: 0, tall: 0.2, wide: 0.7 },
  cabin:    { name: 'Fallen cabin', solid: 0, tall: 2.2, wide: 3.6, blocks: CABIN },
  stove:    { name: 'Rusted stove', solid: 0.3, tall: 0.8, wide: 0.45 },
  bunk:     { name: 'Broken bunk', solid: 0.3, tall: 0.6, wide: 0.9 },
  shelf:    { name: 'Fallen shelf', solid: 0, tall: 0.5, wide: 0.7 },
  overhang: { name: 'Rock overhang', solid: 0, tall: 3, wide: 3, blocks: [[-2.5, 0, 0.75], [2.5, 0, 0.75], [-2.5, -1.2, 0.8], [2.5, -1.2, 0.8], [-1.4, -2, 0.7], [0, -2, 0.7], [1.4, -2, 0.7]] },
  crag:     { name: 'Outcrop', solid: 1.9, tall: [2.5, 2.0, 2.8], wide: [2.6, 2.7, 2.5] },          // bare rock the frost has split into low blocks, high up where nothing else breaks the wind
  seam:     { name: 'Split rock', solid: 0.7, tall: 1.2, wide: 1.1 },
};

// How tall and how wide (from the middle) one plant or stone stands, in metres.
const size = (o, k) => { const v = KINDS[o.kind][k]; return (v.length ? v[o.variant] : v) * o.scale; };
export const tall = o => size(o, 'tall'), wide = o => size(o, 'wide');

export class World {
  constructor(seed, changes = {}, land = LAND) {
    this.land = land;
    this.seed = seed >>> 0;
    this.changes = changes;       // object id -> what the player did to it
    this.chunks = new Map();
    this.lake = land >= 8 ? this.survey() : null;
    this.range = land >= 9 ? this.uplift() : null;
    this.places = land >= 4 ? new Places(this) : null;
  }

  // ---- shape of the land ----
  // The one big lake. A river runs down from the north into it and out at the far end. The stream on one side joins the river
  // above the lake, the one on the other side runs into the lake itself, and below it new streams rise from springs.
  survey() {
    const r = rng(this.seed ^ 0x2c1b3c6d), k = Math.floor(r() * 3) - 1, z = (r() - 0.5) * 1300, a = 105 + r() * 35, b = 165 + r() * 60, side = r() < 0.5 ? -1 : 1;
    return { id: 'lake', kind: 'lake', k, z, x: this.course(k, z), a, b, turn: (r() - 0.5) * 1.1, r: b * 1.2, deep: 9, side, joins: z - b - 170 - r() * 160, springs: { [k - 1]: z + b + 130 + r() * 260, [k + 1]: z + b + 130 + r() * 260 }, isle: { a: r() * 6.283, off: 0.3 + r() * 0.22, r: 15 + r() * 9 } };
  }
  // The one range of mountains, right across the north. The river is born at its foot, and nothing flows through it.
  uplift() { const L = this.lake, r = rng(this.seed ^ 0x51ed270b), foot = L.z - L.b - 820 - r() * 330; return { foot, back: foot - 1150, high: 118 + r() * 26, head: foot - 130 }; }
  /** How much higher the mountains make the land here, in metres. 0 everywhere else. */
  crest(x, z) {
    const M = this.range; if (!M || z > M.foot + 90 || z < M.back - 90) return 0;
    const t = M.foot + (noise(x / 260, 7.3, this.seed + 51) - 0.5) * 170 - z, wall = smooth(0, 470, t) * (1 - smooth(640, 1150, t)); if (wall <= 0) return 0;
    const ridge = 1 - Math.abs(2 * fbm(x / 210, z / 170, this.seed + 52, 3) - 1) * 1.6, pass = 0.74 + 0.26 * smooth(0.28, 0.5, noise(x / 420, 2.1, this.seed + 53));          // here and there a lower way over
    const h = M.high * wall * pass * (0.5 + 0.5 * clamp(ridge, 0, 1)) + wall * (fbm(x / 26, z / 26, this.seed + 54, 3) - 0.5) * 17;
    // The slopes go up in steps: a shelf he can walk, then a rock face. The faces come and go, so there is always a way round.
    const bare = 0.8 * smooth(0.40, 0.58, noise(x / 58, z / 58, this.seed + 59)) * smooth(16, 40, h); if (!bare) return h;
    const off = 24 * noise(x / 90, z / 90, this.seed + 60), q = (h + off) / 24, n = Math.floor(q); return (n + lerp(q - n, smooth(0.56, 0.80, q - n), bare)) * 24 - off;
  }
  // How far from flowing stream k is on this row: 0 where it runs, more where its valley fades out, 160 where there is none.
  gap(k, z) {
    const M = this.range; if (M && z < M.foot) { if (k === this.lake.k) return z < M.head ? 160 : 0;          // it comes down over the rocks, already a river
      const head = M.foot - 70 * hash2(k, 5, this.seed + 55), dry = 160 * Math.min(smooth(head, head - 110, z), smooth(M.back - 200, M.back, z)); if (dry) return dry; }
    const L = this.lake; if (!L || Math.abs(k - L.k) !== 1) return 0;
    const end = k - L.k === L.side ? L.joins : L.z; if (z <= end) return 0;
    return 160 * Math.min(smooth(end, end + 110, z), 1 - smooth(L.springs[k] - 260, L.springs[k], z));
  }
  runs(k, z) { return this.gap(k, z) === 0; }
  /** The stream nearest to a point on its own row. */
  nearest(x, z) {
    const k0 = Math.round(x / RIVER_SPACING); let k = k0, best = 1e9;
    for (let i = k0 - 1; i <= k0 + 1; i++) { if (!this.runs(i, z)) continue; const d = Math.abs(this.riverCentre(i, z) - x) - (this.isRiver(i, z) ? 6 : 0); if (d < best) { best = d; k = i; } }
    return k;
  }
  /** Is stream k the river here. */
  isRiver(k, z) { return this.swell(k, z) > 0.5; }
  // The river gathers itself over a long way: a stream like the others far up, and a river from there down.
  swell(k, z) { const L = this.lake; return L && k === L.k ? smooth(L.z - L.b - 1500, L.z - L.b - 750, z) : 0; }
  riverCentre(k, z) {
    const L = this.lake; if (!L || Math.abs(k - L.k) !== 1) return this.course(k, z);
    const joins = k - L.k === L.side, end = joins ? L.joins : L.z; if (z > end + 120 || z < end - 430) return this.course(k, z);
    return lerp(this.course(k, z), joins ? this.course(L.k, z) : L.x, smooth(end - 430, end, z));
  }
  course(k, z) {
    const s = this.seed + k * 977, c = k * RIVER_SPACING + (fbm(z / 150, k * 3.1, s, 2) - 0.5) * 230 + Math.sin(z / 27 + k * 2) * 7 * noise(z / 90, 4, s);
    return this.land < 2 ? c : c + (fbm(z / 21, k * 5.7, s + 13, 2) - 0.5) * 15;       // smaller, uneven bends
  }
  riverWidth(k, z) { const big = this.swell(k, z), wide = this.streamWidth(k, z); return big ? lerp(wide, 6.2 + wide * 0.65, big) : wide; }
  streamWidth(k, z) {
    if (this.land < 2) return 2.1 + 3.4 * Math.pow(noise(z / 38, k + 9.5, this.seed + 31), 2);
    return 1.1 + 4.4 * Math.pow(noise(z / 23, k + 9.5, this.seed + 31), 2) + 0.9 * noise(z / 6, k + 3.5, this.seed + 32);     // pools and narrows
  }

  // The nearest stream: how far to its edge (negative is in the water), and which side of a bend this is.
  // Inside of a bend is 1, outside is -1, a straight reach is 0.
  stream(x, z) {
    const at = this.river(x, z); if (!this.places || !this.places.near(x, z).length) return at;
    const q = this.places.still(x, z); if (q.d < at.d || q.open) { if (q.own) at.hill = q.open ? 1e9 : at.d; if (q.lake) at.calm = 1 - smooth(6, -4, at.d) * smooth(-34, -2, q.d); at.d = q.d + (noise(x / 2.2, z / 2.2, this.seed + 5) - 0.5) * 0.6; at.inside = 0; at.deep = q.deep; at.bed = q.bed; at.still = true; at.big = 0; }
    if (q.dam > at.d) { at.d = q.dam; at.inside = 0; at.still = true; }
    return at;
  }
  river(x, z) {
    const k0 = Math.round(x / RIVER_SPACING);
    // Neighbouring points often share a row, so the last row's streams are kept.
    if (this._row !== z || this._k0 !== k0) {
      this._row = z; this._k0 = k0; this._streams = [];
      for (let k = k0 - 1; k <= k0 + 1; k++) {
        const gap = this.gap(k, z); if (gap >= 160) continue;
        const c = this.riverCentre(k, z), slope = (this.riverCentre(k, z + 2) - this.riverCentre(k, z - 2)) / 4;
        this._streams.push([c, Math.sqrt(1 + slope * slope), this.riverWidth(k, z) - gap, (this.riverCentre(k, z + 7) - 2 * c + this.riverCentre(k, z - 7)) / 49, this.swell(k, z)]);
      }
    }
    // Pushing the bank in and out unevenly leaves small bays, points and slumped edges.
    const wx = this.land < 2 ? x : x + (fbm(x / 6.5, z / 6.5, this.seed + 6, 3) - 0.5) * 6;
    let best = 1e9, inside = 0, big = 0;
    for (const [c, tilt, wide, bend, swell] of this._streams) {
      const d = Math.abs(wx - c) / tilt - wide;
      if (d < best) { best = d; big = swell; inside = clamp(bend * Math.sign(wx - c) * 22, -1, 1); }
    }
    best += (noise(x / 2.2, z / 2.2, this.seed + 5) - 0.5) * 0.9;
    if (this.land >= 2) {
      if (best < 6) best += (noise(x / 0.8, z / 0.8, this.seed + 7) - 0.5) * 0.4;
      if (best < -1.2 && !(this.range && z < this.range.head + 30 && z > this.range.head - 9)) { const island = big > 0.5 ? Math.min((noise(x / 7, z / 15, this.seed + 8) - 0.8) * 9, -1.2 + (-1.2 - best) * 0.9) : (noise(x / 3.4, z / 3.4, this.seed + 8) - 0.7) * 7; if (island > best) { best = island; inside = 1; } }     // gravel bars midstream; in the river they slope up out of the water
    }
    return { d: best, inside, big };
  }
  bank(x, z) { return this.stream(x, z).d; }
  /** Is this water with no current: a pond or a bog pool. */
  still(x, z) { const at = this.stream(x, z); return at.d < 0 && !!at.still; }
  // How wide the bare gravel is here: a bar on the inside of a bend, almost nothing under a cut bank.
  gravel(x, z, inside = this.stream(x, z).inside) {
    if (this.land < 2) return 1.4;
    if (this.lake && this.places.near(x, z).includes(this.lake) && Math.abs(this.places.edge(this.lake, x, z)) < 9) return this.places.reedy(x, z) ? 0.4 : this.bar(x, z, 0.75);          // the waves keep a beach clean, except in the quiet bays
    if (this.places) for (const p of this.places.near(x, z)) if (WATER[p.kind] && this.places.edge(p, x, z) < 5) return 0.4;          // mud and moss to the water's edge
    return this.bar(x, z, inside);
  }
  bar(x, z, inside) {
    if (this.land < 2) return 1.4;
    const base = inside > 0 ? lerp(1, 4.6, inside) : lerp(1, 0.25, -inside);
    return base * (0.45 + 1.1 * noise(x / 5, z / 5, this.seed + 9));
  }

  height(x, z, at = this.stream(x, z)) {
    if (!this.places || !this.places.near(x, z).length) return this.plain(x, z, at);
    if (at.d < 0) return at.still ? -Math.min(at.deep || 0.66, -at.d * (at.bed || 0.24)) : this.plain(x, z, at);
    return this.places.shape(x, z, this.plain(x, z, at, this.places.low(x, z), this.gravel(x, z, at.inside)), at.d);
  }
  // at.hill: how far the stream is, where a pond is nearer. The pond keeps the hills away by itself, more gently.
  // The land before any place has shaped it. low: something besides the stream that the hills keep away from.
  plain(x, z, at = this.river(x, z), low = 1e9, flat = this.bar(x, z, at.inside)) {
    const { d, inside } = at, bump = (fbm(x / 9, z / 9, this.seed + 71, 3) - 0.5) * 0.75;
    const lie = Math.min(at.hill ?? d, low), hills = d < 0 ? 0 : fbm(x / 95, z / 95, this.seed + 17, 4);
    if (this.land < 2) {
      if (d < 0) return -Math.min(0.62, 0.08 + -d * 0.3) + bump * 0.12;
      return 0.02 + smooth(0, 3.2, d) * 0.55 + smooth(4, 150, Math.min(d, low)) * (2 + 24 * hills * hills) + bump * smooth(0.5, 6, d);
    }
    // The river has long deep reaches, and between them wide shallow ones where a man can get across.
    if (d < 0 && at.big > 0) { const pool = smooth(0.34, 0.62, noise(z / 62, 3.7, this.seed + 33)); return lerp(-Math.min(0.66, -d * lerp(0.36, 0.13, inside * 0.5 + 0.5)), -Math.min(lerp(0.5, 1.9, pool), -d * lerp(0.4, 0.2, inside * 0.5 + 0.5)), at.big) + bump * 0.1 * smooth(0, 1, -d); }
    // Shallow off a gravel bar, deep under a cut bank.
    if (d < 0) return -Math.min(0.66, -d * lerp(0.36, 0.13, inside * 0.5 + 0.5)) + bump * 0.1 * smooth(0, 1, -d);
    const step = smooth(flat * 0.35, flat * 1.1 + 0.55, d);
    return Math.min(d, 0.4) * 0.1 + step * lerp(0.78, 0.5, inside * 0.5 + 0.5) + smooth(4, 150, lie) * (2 + 24 * hills * hills) + this.crest(x, z) * smooth(8, 135, lie) + bump * smooth(0.5, 6, d);
  }

  slope(x, z) {
    const dx = this.height(x + 0.7, z) - this.height(x - 0.7, z);
    const dz = this.height(x, z + 0.7) - this.height(x, z - 0.7);
    return Math.hypot(dx, dz) / 1.4;
  }

  // Openness: 0 is thick timber, 1 is a clearing or meadow.
  open(x, z) {
    const o = smooth(0.52, 0.72, fbm(x / 34, z / 34, this.seed + 211, 3)); if (!this.places || !this.places.near(x, z).length) return o;
    const g = this.places.ground(x, z); return Math.max(o, g.bog * 0.95, g.burn * 0.6);
  }
  damp(x, z) { return clamp(1 - this.bank(x, z) / 45, 0, 1) * 0.6 + noise(x / 26, z / 26, this.seed + 77) * 0.4; }

  /** Bog moss: red and pale cushions in wet, level hollows under the trees, 0 to 1. It never dries right out, so it can be wrung like a rag. A bog is made of it. */
  bogmoss(x, z) {
    const n = smooth(0.80, 0.86, noise(x / 14, z / 14, this.seed + 611)), near = this.places ? this.places.near(x, z) : [];
    if (!n && !near.some(p => p.kind === 'bog')) return 0;
    const lies = near.length ? this.places.ground(x, z) : null, bog = lies ? lies.bog : 0; if (!n || (lies && (lies.burn > 0.2 || lies.rock > 0.1 || lies.floor))) return bog;
    const k = n * smooth(2.5, 5, this.bank(x, z)) * (1 - smooth(0.6, 0.9, this.open(x, z))); if (k < 0.05) return bog;
    return Math.max(bog, this.height(x, z) > TIMBER - 14 ? 0 : k * smooth(0.36, 0.2, this.slope(x, z)));
  }

  // Faint game trails: thin winding lines where animals pass between water and cover.
  // They fade in and out, so they are easy to lose. 0 is untouched ground.
  trail(x, z) {
    const wx = x + (noise(x / 13, z / 13, this.seed + 401) - 0.5) * 9, wz = z + (noise(x / 13, z / 13, this.seed + 402) - 0.5) * 9;
    const n = noise(wx / 47, wz / 47, this.seed + 403), e = 1.5;
    const gx = noise((wx + e) / 47, wz / 47, this.seed + 403) - n, gz = noise(wx / 47, (wz + e) / 47, this.seed + 403) - n;
    const d = Math.abs(n - 0.5) / Math.max(0.004, Math.hypot(gx, gz) / e);          // metres from the line
    if (d > 0.6) return 0;
    const wear = smooth(0.42, 0.7, noise(x / 19, z / 19, this.seed + 404)) * 0.8 + smooth(16, 2, this.bank(x, z)) * 0.3;
    return clamp((1 - smooth(0.12, 0.6, d)) * wear, 0, 0.9);
  }

  /** What becomes of a plant this high up: the same, something lower and tougher, or null for bare ground. */
  alpine(kind, x, z, extra) {
    const y = this.height(x, z) + (noise(x / 17, z / 17, this.seed + 56) - 0.5) * 18; if (y < TIMBER - 14) return kind;
    const steep = this.slope(x, z); if (steep > 0.95) return null;          // nothing holds on a rock face
    if (kind === 'spruce' || kind === 'birch') { if (y < TIMBER - 4) return kind === 'birch' ? null : 'spruce'; if (y > TIMBER + 14) return null; extra.scale = 0.45 + hash2(Math.round(x * 4), Math.round(z * 4), this.seed + 57) * 0.3; return 'sapling'; }          // the last ones stand no higher than his chest
    if (kind === 'snag' || kind === 'log' || kind === 'willow' || kind === 'roots' || kind === 'sapling' || kind === 'litter') return y < TIMBER ? kind : null;
    if (kind === 'blueberry' || kind === 'dwarf') { if (y > TIMBER + 32) return null; extra.scale = 0.55; return kind; }
    return kind;
  }

  // ---- what grows where ----
  chunk(cx, cz) {
    const key = cx + ',' + cz;
    let c = this.chunks.get(key);
    if (c) return c;
    c = { cx, cz, key, objects: [] };
    const r = rng(Math.floor(hash2(cx, cz, this.seed + 900) * 4294967296));
    const placed = [], M = this.range, high = M && cz * CHUNK < M.foot + 90 && (cz + 1) * CHUNK > M.back - 90;
    const add = (kind, x, z, gap, extra = {}) => {
      if (this.places && !extra.of && !(kind = this.places.suits(kind, x, z, hash2(Math.round(x * 8), Math.round(z * 8), this.seed + 8500)))) return null;
      if (x < cx * CHUNK || x >= (cx + 1) * CHUNK || z < cz * CHUNK || z >= (cz + 1) * CHUNK) return null;
      if (high && !extra.of && !(kind = this.alpine(kind, x, z, extra))) return null;
      for (const p of placed) if (Math.hypot(p.x - x, p.z - z) < Math.max(gap, p.gap)) return null;
      const id = key + ':' + c.objects.length;
      const o = { id, kind, x, z, y: this.height(x, z), rot: r() * Math.PI * 2, scale: 0.8 + r() * 0.45, variant: Math.floor(r() * 3), tint: r(), ...extra };          // extra may have been changed by the height
      placed.push({ x, z, gap });
      c.objects.push(o);
      return o;
    };
    const X = () => (cx + r()) * CHUNK, Z = () => (cz + r()) * CHUNK;
    // Large boulders first, so that the trees keep clear of them. Every third square or so has one, on ground level enough to camp beside it.
    if (this.land >= 5) for (let i = 0; i < 2; i++) { const x = X(), z = Z(), roll = r(); if (roll < 0.22 && this.bank(x, z) > 7 && this.slope(x, z) < 0.35) add('boulder', x, z, 3.1, { scale: 0.85 + r() * 0.35 }); }

    if (high) for (let i = 0; i < 5; i++) { const x = X(), z = Z(), roll = r(), y = this.height(x, z); if (y > TIMBER - 18 && roll < 0.16 + 0.24 * smooth(TIMBER, TIMBER + 40, y) && this.slope(x, z) < 0.8) add('crag', x, z, 3.6, { scale: 0.7 + r() * 0.5 }); }          // outcrops on the bare slopes

    if (this.land >= 6) { const x = X(), z = Z(), roll = r(); if (roll < 0.3 && this.bank(x, z) > 6 && this.slope(x, z) < 0.35 && this.open(x, z) < 0.75) add('roots', x, z, 3, { scale: 0.9 + r() * 0.25 }); }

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
    if (this.places) this.places.furnish(cx, cz, CHUNK, add);
    if (this.land >= 2) this.shore(cx, cz, r, add, X, Z);
    for (const o of c.objects) {
      const ch = this.changes[o.id];
      if (ch) Object.assign(o, ch);
      o.left = o.left || {};
    }
    this.chunks.set(key, c);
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

  // The large boulders near a spot. Asked for often, so each square keeps its own list.
  boulders(x, z, radius) { return this.large(x, z, radius).filter(o => o.kind === 'boulder'); }
  // Those, the upturned stumps, and the outcrops.
  large(x, z, radius) {
    const out = []; if (this.land < 5) return out;
    for (let cx = Math.floor((x - radius) / CHUNK); cx <= Math.floor((x + radius) / CHUNK); cx++) for (let cz = Math.floor((z - radius) / CHUNK); cz <= Math.floor((z + radius) / CHUNK); cz++) {
      const c = this.chunk(cx, cz); for (const o of c.big ||= c.objects.filter(o => o.kind === 'boulder' || o.kind === 'roots' || o.kind === 'crag')) if (!o.gone && Math.hypot(o.x - x, o.z - z) < radius) out.push(o);
    }
    return out;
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

  // How many of its lowest branches a spruce has lost to him: a ring of them with every armful.
  static stripped(o) { return o.kind === 'spruce' ? 4 * (o.left && o.left.boughs || 0) : o.kind === 'sapling' ? 14 * (o.left && o.left.boughs || 0) : 0; }

  // How much the trees and ground block the wind here: 0 open, about 0.9 thick timber.
  windShelter(x, z) {
    let cover = 0;
    for (const o of this.near(x, z, 11)) {
      const w = { spruce: 1, birch: 0.35, sapling: 0.5, snag: 0.12, char: 0.08, cabin: 3.2, overhang: 3, crag: 3, seam: 0.3, rock: 0.25, willow: 0.4, dwarf: 0.12 }[o.kind];
      if (w) cover += w * (o.kind === 'spruce' ? 1 - 0.09 * (o.left.boughs || 0) : 1) * (1 - Math.hypot(o.x - x, o.z - z) / 13);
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
    for (let i = 0; i < 260 || (!best && i < 3000); i++) {
      const x = (r() - 0.5) * 2400, z = (r() - 0.5) * 2400;
      const d = this.land >= 7 ? this.river(x, z).d : this.bank(x, z);          // running water, whatever else lies near
      if (d < 16 || (this.land >= 7 && this.bank(x, z) < 40) || d > 70 || (this.lake && this.places.edge(this.lake, x, z) < 150) || (this.range && z < this.range.foot + 330) || this.slope(x, z) > 0.16 || this.open(x, z) < 0.15 || this.open(x, z) > 0.7) continue;
      if (this.places) { const near = this.places.around(x, z, 520, undefined, true).map(p => Math.hypot(p.x - x, p.z - z)); if (!near.length || Math.min(...near) < 130 || near.filter(d => d < 300).length > 1) continue; }          // somewhere to go, but not all of it on the doorstep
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
