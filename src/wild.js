// From the art set (light-v3), with these changes for the game: ground far from any creek takes a short cut, puddles are kept out of
// the woods, big and small things can be asked for apart, and every tree has a shade the game can reuse.
// The rules that make generated land read as real boreal forest: creek shape, uneven ground, and what grows where.
// Plain JavaScript, no three.js. Everything is a pure function of (seed, x, z): any square can be built alone, in any order,
// with no seams. Distances are metres, Y is up, creek water sits at y = 0.
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function hash(x, y, s = 0) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }
export function noise(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), f), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), f), g); }
export function fbm(x, y, s = 0, o = 3) { let t = 0, a = 1, n = 0; for (let k = 0; k < o; k++) { t += a * noise(x, y, s + k * 17); n += a; a *= .5; const q = x * 1.62 + y * 1.18; y = y * 1.62 - x * 1.18 + 9.7; x = q; } return t / n; }

/** Cross-section of a creek. Never an even ribbon.
 *  o: metres from the centre line (signed), s: metres downstream, half: usual half width,
 *  bend: -1..1, positive when the inside of the bend is on the +o side (second derivative of the centre line).
 *  Returns h (height against the water), e (metres past the water's usual edge), k (0 far from the creek, 1 in it), gravel, cut. */
export function creek(o, s, half, bend, x, z, seed = 0) {
  if (Math.abs(o) > half * 2 + 18) return { h: .5, e: Math.abs(o) - half, top: .5, bar: 0, cut: 0, pool: 0, nook: 0, k: 0, gravel: 0 };
  const side = o < 0 ? -1 : 1, a = Math.abs(o), inside = clamp(side * bend), outside = clamp(-side * bend), S = seed + (side > 0 ? 40 : 80);
  let w = half * (.62 + .85 * fbm(s / 6.5, 3.1, S, 2)) + outside * .55 - inside * .25;
  const nook = smooth(.60, .80, noise(s / 7.5, 8.3, S + 3)); w += nook * 1.7 * (1 - inside);                    // side pools and backwaters
  w += (fbm(x / 1.5, z / 1.5, S + 5, 3) - .5) * 1.5;                                                             // ragged edge
  const e = a - w, bar = clamp(inside * 1.25 + .42 * smooth(.45, .75, noise(s / 9, 1.7, S + 7)));                // gravel bars: inside bends, and here and there
  const pool = smooth(.35, .7, noise(s / 8.5, 5.5, seed + 9)), bed = (fbm(x / .8, z / .8, seed + 11, 2) - .5);
  const cut = (1 - bar) * smooth(.30, .62, noise(s / 4.2, 2.2, S + 13) + outside * .45);                         // steep, eaten-away banks
  const top = .34 + .30 * noise(s / 11, 6.1, S + 15) + .14 * cut;
  let h;
  if (e > 12) return { h: .5, e, top: .5, bar: 0, cut: 0, pool: 0, nook: 0, k: 0, gravel: 0 };
  if (e < 0) { const d = (.13 + .50 * pool + .16 * outside) * smooth(0, lerp(.35, 1.5, bar) + .25, -e); h = -d - .015 + bed * (.30 - .16 * pool); 
    h += smooth(.55, .75, noise(s / 10, o / 1.6, seed + 21)) * smooth(1.5, 2.3, w) * .42 * smooth(.2, 1, -e); }    // small bars out in the stream where it runs wide
  else { const soft = top * smooth(0, lerp(1.5, 3.8, bar), e), steep = top * (.12 * smooth(0, .08, e) + .88 * smooth(.05, .42, e)); h = lerp(lerp(soft, steep, cut) + bed * .10 * smooth(0, .4, e), .5, smooth(6, 12, e)); }
  return { h, e, top, bar, cut, pool, nook, k: 1 - smooth(1.2, 5, e), gravel: clamp(e < 0 ? 1 - .75 * pool : bar * 1.15 * (1 - smooth(1.1, 3.4, e)) + (1 - bar) * .55 * (1 - smooth(.0, .35, e))) };
}

const TREES = ['spruce_a', 'spruce_b', 'spruce_c', 'spruce_d', 'spruce_e', 'birch_a', 'birch_b', 'birch_c', 'birch_d'];
const RADIUS = { spruce_a: 1.8, spruce_b: 1.5, spruce_c: 1.2, spruce_d: 1, spruce_e: .7, birch_a: 2.3, birch_b: 1.9, birch_c: 1.5, birch_d: .8 };

/** opt.creekAt(x, z) -> {o, s, half, bend}: nearest creek. opt.hills(x, z) -> extra height away from it.
 *  opt.trail(x, z) -> 0..1. opt.keep(x, z, r) -> false where nothing may stand (camp, fire, shelter). */
export function makeWild({ seed = 1, creekAt, hills = () => 0, trail = () => 0, keep = () => true, glade = () => 0 }) {
  const at = (x, z) => { const c = creekAt(x, z); return creek(c.o, c.s, c.half, c.bend, x, z, seed); };
  const height = (x, z, c = at(x, z)) => {
    if (c.k >= 1) return c.h; const f = 1 - c.k, t = trail(x, z);
    const lumps = (fbm(x / 2.7, z / 2.7, seed + 31, 3) - .5) * .62 * (1 - .75 * t) + Math.pow(noise(x / .95, z / .95, seed + 33), 2) * .17 * (1 - t);   // mounds, hollows, moss hummocks
    const h = c.h + f * (lumps + (fbm(x / 15, z / 15, seed + 35, 3) - .42) * 1.9 + hills(x, z, c)) - .06 * t, low = .10 * smooth(.2, 1.5, c.e);
    return h < low + .12 && c.e > .2 ? low + .12 * Math.exp((h - low - .12) / .12) : h;                       // no standing water away from the creek
  };
  // Openness: 0 thick timber, 1 a gap in the trees.
  const open = (x, z) => clamp(smooth(.50, .66, fbm(x / 13, z / 13, seed + 51, 3)) + glade(x, z));
  const damp = (x, z, c = at(x, z)) => clamp(.75 * (1 - smooth(0, 9, c.e)) + smooth(.48, .72, fbm(x / 9, z / 9, seed + 53, 2)) * .7);

  // One jittered candidate per cell. Cells never talk to each other, so there are no seams between squares.
  const cells = (x0, z0, x1, z1, gap, layer, fn) => { for (let i = Math.floor(x0 / gap); i <= Math.floor(x1 / gap); i++) for (let j = Math.floor(z0 / gap); j <= Math.floor(z1 / gap); j++) { const x = (i + .06 + .88 * hash(i, j, seed + layer)) * gap, z = (j + .06 + .88 * hash(i, j, seed + layer + 1)) * gap; if (x < x0 || x >= x1 || z < z0 || z >= z1) continue; let n = 1; fn(x, z, () => hash(i + n * 7919, j - n * 104729, seed + layer + 2 + n++)); } };

  const trees = (x0, z0, x1, z1) => { const out = [];
    cells(x0, z0, x1, z1, 1.55, 100, (x, z, r) => {
      const c = at(x, z); if (c.e < .7 || (c.bar > .4 && c.e < 3) || trail(x, z) > .15) return;
      const op = open(x, z), clump = smooth(.40, .60, fbm(x / 4.2, z / 4.2, seed + 61, 2));                         // trees stand in groups with real gaps between
      if (r() > (.62 * clump + .035) * (1 - .97 * op)) { if (op > .15 && op < .97 && r() < .055 && keep(x, z, .5)) out.push({ n: r() < .7 ? 'spruce_e' : 'birch_d', x, z, sc: .5 + r() * .8, rot: r() * 6.28, lean: r() * .05, to: r() * 6.28 }); return; }
      if (!keep(x, z, 1.2)) return;
      const birch = r() < smooth(.50, .66, fbm(x / 10, z / 10, seed + 63, 2) + op * .12) * .85, age = clamp(noise(x / 7, z / 7, seed + 65) * .8 + r() * .55 - .15);   // neighbours are of similar age
      if (r() < .07) { out.push({ n: r() < .6 ? 'dead_a' : 'dead_b', x, z, sc: .8 + r() * .5, rot: r() * 6.28, lean: r() < .35 ? .15 + r() * .4 : r() * .07, to: r() * 6.28 }); return; }
      const n = birch ? ['birch_c', 'birch_c', 'birch_b', 'birch_a'][Math.floor(age * 3.99)] : ['spruce_e', 'spruce_d', 'spruce_c', 'spruce_b', 'spruce_a', 'spruce_a'][Math.floor(age * 5.99)];
      out.push({ n, x, z, sc: .82 + r() * .36, rot: r() * 6.28, lean: r() < .06 ? .10 + r() * .16 : r() * (birch ? .10 : .045), to: r() * 6.28 });
    }); return out; };

  // Shade under the crowns: what decides needles or moss underfoot, and what can grow.
  const shadeMap = (x0, z0, x1, z1, step = .5) => { const nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1, g = new Float32Array(nx * nz);
    for (const t of trees(x0 - 4, z0 - 4, x1 + 4, z1 + 4)) { const R = (RADIUS[t.n] || .3) * t.sc * 1.45, d = t.n[0] == 's' ? .95 : .5; for (let i = Math.max(0, Math.ceil((t.x - R - x0) / step)); i <= Math.min(nx - 1, (t.x + R - x0) / step); i++) for (let j = Math.max(0, Math.ceil((t.z - R - z0) / step)); j <= Math.min(nz - 1, (t.z + R - z0) / step); j++) { const q = Math.hypot(x0 + i * step - t.x, z0 + j * step - t.z) / R; if (q < 1) { const k = i * nz + j; g[k] = 1 - (1 - g[k]) * (1 - d * (1 - q * q)); } } }
    return (x, z) => { const a = clamp((x - x0) / step, 0, nx - 1.001), b = clamp((z - z0) / step, 0, nz - 1.001), i = a | 0, j = b | 0, f = a - i, h = b - j; return lerp(lerp(g[i * nz + j], g[i * nz + j + 1], h), lerp(g[(i + 1) * nz + j], g[(i + 1) * nz + j + 1], h), f); }; };

  // Thickets: irregular blobs of one plant, crowded in the middle and ragged at the rim, bare ground between them.
  const thicket = (x, z, gap, layer) => { let best = 9, id = 0; const i0 = Math.floor(x / gap), j0 = Math.floor(z / gap); const wx = x + (fbm(x / 1.8, z / 1.8, seed + layer, 2) - .5) * 2.6, wz = z + (fbm(x / 1.8, z / 1.8, seed + layer + 1, 2) - .5) * 2.6;
    for (let i = i0 - 1; i < i0 + 2; i++) for (let j = j0 - 1; j < j0 + 2; j++) { const R = gap * (.22 + .42 * hash(i, j, seed + layer + 4)); const d = Math.hypot((i + hash(i, j, seed + layer + 2)) * gap - wx, (j + hash(i, j, seed + layer + 3)) * gap - wz) / R; if (d < best) { best = d; id = hash(i, j, seed + layer + 5); } } return { d: best, id }; };

  /** Everything that stands in one square: [{n: model, x, y, z, sc, rot, lean, to, shade}]. `rich` 0..1 thins the small plants for slow computers. */
  function square(x0, z0, x1, z1, rich = 1, big = true, small = true) {
    const out = [], shade = shadeMap(x0, z0, x1, z1), put = (n, x, z, sc, rot, more) => { const o = { n, x, z, y: 0, sc, rot, lean: 0, to: 0, sink: .02, ...more }; o.y = height(x, z) - o.sink; o.shade = shade(x, z); out.push(o); };
    const pick = (r, ...a) => a[Math.floor(r() * a.length)], T = trees(x0, z0, x1, z1);
    const toWater = (x, z) => { const e = .5, a = at(x + e, z).e - at(x - e, z).e, b = at(x, z + e).e - at(x, z - e).e; return Math.atan2(-a, -b); };                // turns a model's +Z to the water
    if (big) for (const t of T) { put(t.n, t.x, t.z, t.sc, t.rot, { lean: t.lean, to: t.to, sink: .06 }); }
    if (small) for (const t of T) { if (/_[abc]$/.test(t.n) && t.n[0] != 'd' && hash(t.x * 90, t.z * 90, seed) < .6) put(t.rot > 3 ? 'roots_a' : 'roots_b', t.x, t.z, .8 + t.sc * .4, t.rot, { sink: .03 }); }
    if (big) {
    // blown-down trees: they fall roughly the way the big storms blow
    cells(x0, z0, x1, z1, 6.5, 300, (x, z, r) => { const c = at(x, z); if (r() > .52 || c.e < .9 || trail(x, z) > .1 || !keep(x, z, 3.2)) return; const wind = .5 + (r() - .5) * 1.5; put(pick(r, 'fallen_a', 'fallen_b', 'fallen_b', 'log_mossy_a', 'log_mossy_b', 'log_mossy_c'), x, z, .75 + r() * .4, wind, { sink: .10 }); });
    // boulders: a big one, its broken pieces, plants crowding the foot of it; always sunk well into the ground
    cells(x0, z0, x1, z1, 7, 330, (x, z, r) => { if (r() > .42 || trail(x, z) > .1) return; const c = at(x, z), n = 2 + r() * 4; for (let k = 0; k < n; k++) { const a = r() * 6.28, d = k ? .5 + r() * 1.5 : 0, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, big = !k; if (!keep(X, Z, .9)) continue; const s = .7 + r() * .7; put(big ? pick(r, 'rock_a', 'rock_b', 'rock_b') : pick(r, 'rock_c', 'rock_d', 'rock_d', 'rock_e'), X, Z, s, r() * 6.28, { sink: s * (big ? .38 : .14), lean: r() * .25, to: r() * 6.28 }); }
      if (c.e > .6) for (let k = 0; k < 9; k++) { const a = r() * 6.28, d = .55 + r() * .5, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (keep(X, Z, .4)) put(pick(r, 'fern_a', 'moss_patch', 'moss_patch', 'grass_b', 'berries_a', 'blueberry_b'), X, Z, .6 + r() * .5, r() * 6.28); } });
    // shrub thickets
    cells(x0, z0, x1, z1, .52, 360, (x, z, r) => {
      const t = thicket(x, z, 5.2, 400), p = 1 - smooth(.55, 1.15, t.d); if (r() > p * .9 + .012) return; const c = at(x, z); if (c.e < .5 || trail(x, z) > .12 || !keep(x, z, .55)) return;
      const sh = shade(x, z), wet = damp(x, z, c), big = 1.12 - .45 * t.d + r() * .3;
      if (wet > .55 && t.id < .62) { if (r() < .42 && sh < .8) put(pick(r, 'alder_a', 'alder_b', 'alder_b'), x, z, big * .85, r() * 6.28, { lean: r() * .12, to: r() * 6.28 }); return; }
      if (sh > .62) { if (r() < .5) put(pick(r, 'fern_a', 'fern_b'), x, z, big, r() * 6.28); return; }
      if (t.id < .72) put(pick(r, 'blueberry_a', 'blueberry_a', 'blueberry_b'), x, z, big * 1.05, r() * 6.28, { lean: r() * .15, to: r() * 6.28 });
      else if (t.id < .86) put(pick(r, 'fern_a', 'fern_b'), x, z, big, r() * 6.28);
      else put(r() < .3 ? pick(r, 'fireweed_a', 'fireweed_b') : pick(r, 'grass_a', 'grass_b'), x, z, big * .95, r() * 6.28); });
    }
    if (!small) return out;
    // the low layer: mats of berry plants, moss cushions, leaves, twigs, grass
    cells(x0, z0, x1, z1, .5 / Math.sqrt(Math.max(rich, .05)), 460, (x, z, r) => {
      const c = at(x, z), tr = trail(x, z); if (c.e < .75 || r() < tr * 1.6 || !keep(x, z, .25)) return; const sh = shade(x, z), wet = damp(x, z, c), t = thicket(x, z, 3.1, 480), p = 1 - smooth(.6, 1.2, t.d);
      if (r() > .30 + .52 * p) return; const q = r(), s = .7 + r() * .6, R = r() * 6.28;
      if (sh > .55) put(q < .30 ? 'moss_patch' : q < .55 ? 'twigs_a' : q < .72 ? 'twigs_b' : q < .86 ? 'leaf_litter' : q < .9 ? 'mushroom_brown' : 'berries_b', x, z, s, R);
      else if (wet > .6) put(q < .45 ? pick(r, 'grass_a', 'grass_b') : q < .7 ? 'moss_patch' : q < .85 ? 'fern_b' : 'sedge_b', x, z, s, R);
      else if (t.id < .55) put(q < .85 ? pick(r, 'berries_a', 'berries_b') : q < .88 ? 'mushroom_red' : 'leaf_litter', x, z, q >= .85 && q < .88 ? .5 : s * 1.05, R);
      else if (t.id < .8) put(q < .7 ? 'moss_patch' : 'grass_b', x, z, s, R); else put(q < .5 ? pick(r, 'grass_a', 'grass_b') : q < .6 ? 'fireweed_b' : q < .8 ? 'twigs_a' : 'leaf_litter', x, z, s, R); });
    // the creek's edge
    cells(x0, z0, x1, z1, .62, 520, (x, z, r) => {
      const c = at(x, z); if (c.e > 3.6 || c.e < -2.4) return; const q = r(), R = r() * 6.28;
      if (c.e < -.15) { if (q < .10 * (1 - c.pool) + .02) put(pick(r, 'rock_c', 'rock_c', 'rock_d', 'rock_b'), x, z, .6 + r() * .6, R, { sink: .14, lean: r() * .3, to: R }); else if (q < .28 * (1 - c.pool)) put(pick(r, 'cobbles_a', 'cobbles_b'), x, z, .7 + r() * .5, R, { sink: .02 }); return; }
      if (c.bar > .45 && c.e < 2.6) { if (q < .42) put(c.e < 1 ? 'cobbles_b' : 'cobbles_a', x, z, .7 + r() * .7, R, { sink: .02 }); else if (q < .455) put('driftwood', x, z, .7 + r() * .6, R, { sink: .02 }); else if (q < .60 && c.e > .9) put(pick(r, 'sedge_b', 'grass_b'), x, z, .5 + r() * .5, R); else if (q < .64) put('rock_d', x, z, .7 + r(), R, { sink: .12 }); return; }
      if (c.e > 1.1 || trail(x, z) > .25 && r() < .8) return; const clumpy = smooth(.36, .60, noise(x / 1.9, z / 1.9, seed + 71));
      if (c.cut > .45 && c.e < .75) { if (q < .30) put(pick(r, 'bank_roots_a', 'bank_roots_b'), x, z, .8 + r() * .5, toWater(x, z), { sink: .03 }); }
      if (r() < .85 * clumpy) put(pick(r, 'sedge_a', 'sedge_a', 'sedge_b', 'grass_a'), x, z, .65 + r() * .6, R, { lean: .1 + r() * .25, to: toWater(x, z) });
      else if (r() < .20 && keep(x, z, 2)) put(pick(r, 'overhang_a', 'overhang_b'), x, z, .7 + r() * .5, toWater(x, z) + (r() - .5) * .9);
      else if (r() < .18) put(pick(r, 'rock_b', 'rock_c', 'rock_d'), x, z, .6 + r() * .6, R, { sink: .2, lean: r() * .3, to: R }); });
    return out;
  }
  return { at, height, open, damp, trees, shadeMap, square, trail, thicket };
}
