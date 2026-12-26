// How low the roof hangs at any point, and how far he has to bend so that neither his head nor his pack goes through it.
import { isRoof, under, local, footprint, ridgeHeight } from './shelter.js';
import { LODGES, stageOf, stageShare } from './lodges.js';
import { TALL, isUp, roomAt } from './rooms.js';
import { slabUnder } from './roofing.js';
import { bellied, hangs } from './canvas.js';
import { clamp, lerp } from './rng.js';

const HIGH = 99, GAP = 0.05, feet = new WeakMap();
// The ground under a roof: at its middle, at both ends of its line, and at its low edge. It never changes, so it is looked up once.
const ground = (g, t) => { let q = feet.get(t); if (!q || q.side !== t.side) { const w = g.world, v = { x: Math.cos(t.rot || 0), z: -Math.sin(t.rot || 0) }, f = isRoof(t) ? footprint(t).to * (t.side || 0) : 0; feet.set(t, q = { side: t.side, mid: w.height(t.x, t.z), a: t.a ? w.height(t.a.x, t.a.z) : 0, b: t.b ? w.height(t.b.x, t.b.z) : 0, low: w.height(t.x + v.x * f, t.z + v.z * f) }); } return q; };
const turned = (t, x, z) => { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.rot || 0), s = Math.sin(t.rot || 0); return [dx * c - dz * s, dx * s + dz * c]; };          // into the thing's own space, door towards +z

const LODGE = {
  // The door of a wigwam reaches two thirds of the way up its side.
  wigwam(K, u, v) { const q = clamp(1 - (Math.hypot(u, v) / K.round) ** 2.3, 0, 1) ** (1 / 2.3), door = Math.abs(Math.atan2(u, v)) < K.doors; return Math.hypot(u, v) > K.round + 0.3 ? HIGH : (door ? Math.max(q, 0.635) : q) * K.high - 0.08; },
  aframe(K, u, v) { return Math.abs(v) > 1.55 || Math.abs(u) > 1.4 ? HIGH : K.high * (1 - Math.abs(u) / 1.36) - 0.06; },
  pithouse(K, u, v) {
    if (Math.abs(u) < 0.5 && v > 0.8) return v < 2.05 ? 1.34 : HIGH; const R = (u ** 4 + v ** 4) ** 0.25; if (R > 2.1) return HIGH;
    return Math.min(R > 0.68 && R < 0.96 ? 1.36 : HIGH, 0.06 + 1.96 * clamp((2.1 - R) / 1.68, 0, 1) ** 0.78 - 0.14);
  },
  // Highest where the poles meet the rock.
  hollow(K, u, v, t) { return Math.abs(v) > 1.4 || u * t.side < -1.35 || u * t.side > 0.85 ? HIGH : 0.24 + 1.44 * clamp((u * t.side + 1.18) / 2.04, 0, 1); },
  snowhut(K, u, v, t) { const R = K.round + 0.26, d = Math.hypot(u, v), q = clamp(1 - (d / R) ** 2.3, 0, 1) ** (1 / 2.3), door = Math.abs(Math.atan2(u, v)) < 0.36; return d > R + 0.35 ? HIGH : door && d > R - 0.45 ? 1.12 : q * K.high * 1.12 * (1 - 0.4 * (t.melt || 0)) - 0.06; },
};

/** The underside of one roof over a spot, as a height in the world. HIGH where it does not reach. */
function underside(g, t, x, z, past = 0) {
  if (isRoof(t)) {
    if (t.type === 'leanto' && !t.ribs) return HIGH; if (!under(t, x, z, past || (t.type === 'leanto' ? 0.14 : 0.06))) return HIGH;
    const p = local(t, x, z), f = footprint(t), at = clamp(p.u / t.span + 0.5, 0, 1); if (past) p.v = clamp(p.v, f.from, f.to); const e = ground(g, t), top = lerp(e.a, e.b, at) + ridgeHeight(t), out = clamp(p.v / f.to, 0, 1);
    if (!t.side) { const k = Math.min(1, Math.abs(p.v) / f.to); return top - Math.abs(p.v) * 0.6 - 0.12 - 0.09 * k * k - bellied(t, k) - (p.v > 0 ? hangs(t, p.u / f.half, k) : 0); }
    const droop = t.type === 'leanto' ? 0.2 * clamp((Math.abs(p.u) - t.span / 2 + 0.3) / 0.25, 0, 1) : 0;          // boughs hang down past its ends
    return lerp(top, e.low, out) - droop - (t.type === 'tarp' ? 0.12 : 0.14) - (t.type === 'tarp' ? bellied(t, out) : 0);
  }
  if (t.type === 'slab') return slabUnder(t, x, z);
  if (t.type === 'lodge') { const K = LODGES[t.kind]; if (stageOf(t).i < K.room || !stageShare(t, K.cover)) return HIGH; return ground(g, t).mid + LODGE[t.kind](K, ...turned(t, x, z), t); }
  if (t.type === 'roof') {
    const over = t.style === 'brush' ? 0.55 : 0.32; if (!t.rafters || Math.abs(x - t.x) > t.w / 2 + over || Math.abs(z - t.z) > t.d / 2 + over) return HIGH;
    const S = Math.min(t.w, t.d) / 2, v = Math.abs(t.d > t.w ? x - t.x : z - t.z); return t.base + TALL + (0.24 + S * 0.42) * (1 - v / S) - (t.skin ? 0.14 + bellied(t, clamp(v / S, 0, 1)) : t.style === 'brush' && v > S ? 0.14 : 0.07);
  }
  const [u, v] = turned(t, x, z); return Math.abs(u) < 0.6 && Math.abs(v) < 0.34 && t.done ? t.base + Math.min(1.49, (t.tall || TALL) - 0.1) : HIGH;          // the lintel of a door
}
/** Every roof and doorway close enough to matter. */
export const overhead = (g, x, z) => g.things.filter(t => (isRoof(t) || t.type === 'lodge' || t.type === 'roof' || t.type === 'slab' || (t.type === 'wall' && t.door && isUp(t))) && Math.hypot(t.x - x, t.z - z) < 5);
/** The underside of the lowest shelter roof over a spot, for whatever is to stand under it. 99 in the open. */
/** The same for the whole length and depth of a wall, and a little beyond the edge of the roof, where the cloth and its ropes still are. Snow and slack lines do not count. */
export function clearOver(g, w) {
  const c = Math.cos(w.rot), s = Math.sin(w.rot); let low = HIGH;
  for (const t of g.things) if (isRoof(t) && Math.hypot(t.x - w.x, t.z - w.z) < 4) { const taut = { ...t, sag: 0, loose: 0 }; for (const u of [-1.1, -0.56, 0, 0.56, 1.1].map(k => k * (w.len || 1) / 2)) for (const v of [-0.24, 0, 0.24]) low = Math.min(low, underside(g, taut, w.x + c * u + s * v, w.z - s * u + c * v, 0.16)); }
  return low;
}
/** The same at five places along a wall, from its one end to the other, or null where the roof does not cover all of it. */
export function clearAlong(g, w) {
  const c = Math.cos(w.rot), s = Math.sin(w.rot), out = [];
  for (const k of [-1, -0.5, 0, 0.5, 1]) { let low = HIGH; const u = k * (w.len || 1) / 2; for (const t of g.things) if (isRoof(t) && Math.hypot(t.x - w.x, t.z - w.z) < 4) for (const v of [-0.12, 0, 0.12]) low = Math.min(low, underside(g, { ...t, sag: 0, loose: 0 }, w.x + c * u + s * v, w.z - s * u + c * v, 0.16)); if (low === HIGH) return null; out.push(low); }
  return out;
}
export const clearAt = (g, x, z) => g.things.reduce((n, t) => (isRoof(t) && Math.hypot(t.x - x, t.z - z) < 4 ? Math.min(n, underside(g, t, x, z)) : n), HIGH);
/** The height that is free over a spot. He sees an edge coming, so it starts to count a little before he reaches it. */
export function clearance(g, list, x, z) {
  let low = HIGH; for (const t of list) {
    low = Math.min(low, underside(g, t, x, z));
    for (const [d, n] of [[0.18, 4], [0.38, 6]]) for (let i = 0; i < n; i++) low = Math.min(low, underside(g, t, x + Math.sin(i / n * 6.283) * d, z + Math.cos(i / n * 6.283) * d) + d * 1.7);
  }
  return low;
}
/** The least bend, 0 to `most`, at which every point stays clear. points(k) gives them for a bend of k. */
export function bendUnder(g, list, points, most = 1.6) {
  const by = k => points(k).reduce((n, q) => Math.max(n, q.y + GAP - clearance(g, list, q.x, q.z)), -9), over = k => by(k) > 0;
  if (!list.length || !over(0)) return 0;
  if (over(most)) { let best = most, least = by(most); for (let k = 0; k < most; k += most / 8) { const n = by(k); if (n < least) { least = n; best = k; } } return best; }          // nowhere is high enough, so as good as it gets
  let a = 0, b = most; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (over(m)) a = m; else b = m; } return b;
}
/** The first of these spots, each to his side and ahead of him, with room for something as tall as his pack. */
export function roomBeside(g, spots) {
  const s = Math.sin(g.p.dir), c = Math.cos(g.p.dir), home = roomAt(g, g.p.x, g.p.z), list = overhead(g, g.p.x, g.p.z), near = list.length || home;
  return (near && spots.find(([a, b]) => [[0, 0], [0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]].every(([i, k]) => { const x = g.p.x + c * a + s * b + i, z = g.p.z - s * a + c * b + k; return roomAt(g, x, z) === home && clearance(g, list, x, z) - g.world.height(x, z) > 0.7; }))) || spots[0];
}
/** Close to a low edge he keeps to the side where there is room: how far to stand over, in metres, at most half a pace. */
export function higher(g, list, x, z, y) {
  const free = (a, b) => { let low = HIGH; for (const t of list) low = Math.min(low, underside(g, t, a, b)); return Math.min(2, low - y); }, here = free(x, z); if (here >= 1.5) return { x: 0, z: 0 };
  let ux = 0, uz = 0; for (let i = 0; i < 8; i++) { const s = Math.sin(i * Math.PI / 4), c = Math.cos(i * Math.PI / 4), q = free(x + s * 0.4, z + c * 0.4); ux += s * q; uz += c * q; }
  const l = Math.hypot(ux, uz), k = l > 0.05 ? 0.48 * Math.min(1, (1.5 - here) / 0.45) / l : 0; return { x: ux * k, z: uz * k };
}
