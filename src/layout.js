// The building grid: half-metre squares over the whole land. Everything set out around camp takes whole squares and turns by quarters, so it lines up.
import { KINDS } from './world.js';
import { isRoof, under } from './shelter.js';
import { airless, roomAt } from './rooms.js';
import { LODGES, lodgeKind } from './lodges.js';

export const CELL = 0.5, QUARTER = Math.PI / 2;
// How many squares each thing takes, across (x) and along (z) before it is turned.
const SIZE = { fire: [2, 2], firebase: [2, 2], firesnow: [2, 2], bed: [2, 4], raised: [3, 4], hut: [4, 6], rack: [4, 2], stack: [3, 3], post: [1, 1], forkpost: [1, 1], seat: [1, 1], carving: [2, 2], cairn: [2, 2], pit: [2, 2], ...Object.fromEntries(Object.entries(LODGES).map(([k, K]) => [k, K.size])) };
export const onGrid = key => key in SIZE;
const keyOf = t => (lodgeKind(t) ? t.kind : t.type === 'pile' ? (t.stack ? 'stack' : 'pile') : t.type === 'bed' ? (t.logs ? 'raised' : 'bed') : t.type === 'stump' ? 'seat' : t.type);

// How near he has to stand to work on it.
export const reachOf = key => Math.max(...SIZE[key]) * CELL / 2 + 0.6;

const snap = (v, n) => (n % 2 ? (Math.floor(v / CELL) + 0.5) * CELL : Math.round(v / CELL) * CELL);
// The spot nearest to x, z that lies on the grid, and the nearest quarter turn. free: exactly there, at any angle.
export function settle(key, x, z, rot = 0, free = false) {
  if (free) return { x, z, rot };
  const q = Math.round(rot / QUARTER), [w, d] = SIZE[key], turned = q % 2;
  return { x: snap(x, turned ? d : w), z: snap(z, turned ? w : d), rot: q * QUARTER };
}

// ---------- what is in the way ----------
// A box on the ground: middle, half sizes, and which way it is turned.
export const boxAt = (key, p) => { const [w, d] = SIZE[key] || [2, 2]; return { x: p.x, z: p.z, w: w * CELL / 2, d: d * CELL / 2, rot: p.rot || 0 }; };
function boxOf(t) {
  if (t.type === 'wall') return { x: t.x, z: t.z, w: (t.len || 1) / 2, d: 0.04, rot: t.rot };
  if (t.type === 'trunk') { const L = 6 * t.scale; return { x: t.x + Math.sin(t.rot) * L / 2, z: t.z + Math.cos(t.rot) * L / 2, w: 0.25, d: L / 2, rot: t.rot }; }
  if (t.kind === 'hollow') return { x: t.x, z: t.z, w: 1.05, d: 1.2, rot: t.rot };
  return boxAt(keyOf(t), t);
}
const axes = b => [[Math.cos(b.rot), -Math.sin(b.rot), b.w], [Math.sin(b.rot), Math.cos(b.rot), b.d]];
// Side by side is fine. A sliver of overlap from rounding does not count.
export function overlap(a, b, gap = -0.02) {
  const A = axes(a), B = axes(b), dx = b.x - a.x, dz = b.z - a.z;
  for (const [x, z] of [...A, ...B]) {
    const reach = s => s.reduce((n, [u, v, h]) => n + Math.abs(u * x + v * z) * h, 0);
    if (Math.abs(dx * x + dz * z) >= reach(A) + reach(B) + gap) return false;
  }
  return true;
}
const fromBox = (b, x, z) => { const [[ax, az], [bx, bz]] = axes(b), dx = x - b.x, dz = z - b.z; return Math.hypot(Math.max(0, Math.abs(dx * ax + dz * az) - b.w), Math.max(0, Math.abs(dx * bx + dz * bz) - b.d)); };

/** How far a point is from the squares a thing stands on: 0 within them. Null for loose things and roofs. */
export const fromThing = (t, x, z) => (onGrid(keyOf(t)) ? fromBox(boxOf(t), x, z) : null);

const NAME = { fire: 'The fire', hut: 'The hut', bed: 'The bed', raised: 'The bed', rack: 'The rack', stack: 'The wood pile', post: 'A post', seat: 'A stump', carving: 'The carving', cairn: 'The cairn', pit: 'The hole', trunk: 'A felled tree', trap: 'My trap', wall: 'The wall', ...Object.fromEntries(Object.entries(LODGES).map(([k, K]) => [k, `The ${K.name.toLowerCase().replace('a-frame', 'A-frame')}`])) };
// Is this box well inside a shelter one can walk into?
function within(b, t) {
  const K = LODGES[t.kind], r = K.size[0] * CELL / 2 - 0.42, c = Math.cos(t.rot || 0), s = Math.sin(t.rot || 0);
  return axes(b).length && [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i, k]) => { const [[ax, az], [bx, bz]] = axes(b), x = b.x + ax * b.w * i + bx * b.d * k - t.x, z = b.z + az * b.w * i + bz * b.d * k - t.z; return K.round ? Math.hypot(x, z) < r + 0.12 : Math.abs(x * c - z * s) < r + 0.01 && Math.abs(x * s + z * c) < r + 0.01; });
}
const HOT = new Set(['fire', 'firebase', 'firesnow']), OPEN_SKY = new Set(['fire', 'firebase', 'firesnow', 'hut', 'pit', 'cairn']), LOW = new Set(['pit', 'post', 'forkpost', 'cairn', 'stack', 'seat']);
// Why this cannot stand here, or null.
export function layWhy(g, key, p) {
  const w = g.world, b = boxAt(key, p);
  if (w.bank(p.x, p.z) < 0.5) return 'Not in the water';
  if (w.slope(p.x, p.z) > 0.4) return 'Too steep';
  if (HOT.has(key) && airless(roomAt(g, p.x, p.z))) return 'The smoke would have nowhere to go. Open a smoke hole in the roof first';
  const big = LODGES[key]; if (big) { let lo = 1e9, hi = -1e9; for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) { const x = p.x + i * b.w, z = p.z + k * b.d, h = w.height(x, z); if (w.bank(x, z) < 0.6) return 'Too close to the water'; lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi - lo > (big.store ? 0.6 : 0.8)) return 'The ground is too uneven'; }
  const dug = g.things.find(t => t.kind === 'hollow' && Math.hypot(t.x - p.x, t.z - p.z) < 0.8);
  for (const o of w.near(p.x, p.z, Math.hypot(b.w, b.d) + 1)) if (KINDS[o.kind].solid && !o.gone && !(dug && dug.rock === o.id) && fromBox(b, o.x, o.z) < KINDS[o.kind].solid * o.scale + (LOW.has(key) ? 0.05 : 0.2)) return `A ${KINDS[o.kind].name.toLowerCase()} is in the way`;
  for (const t of g.things) {
    if (Math.hypot(t.x - p.x, t.z - p.z) > 14) continue;
    if (t.type === 'roof' || t.type === 'slab' || t.loft) continue;
    if (isRoof(t)) { if (OPEN_SKY.has(key) && under(t, p.x, p.z, 0.3)) return 'Too close under the roof'; continue; }
    const k = keyOf(t);
    if (k === 'pack' || k === 'blaze') continue;
    if (k === 'pile') continue;          // loose things are moved over
    // Beds, racks and fires can stand inside a shelter, or have one built round them.
    const other = lodgeKind(t), hall = other && !other.store ? t : big && !big.store ? { ...p, kind: key } : null;
    if (hall && !(big && other)) { const it = hall === t ? key : k; if (within(hall === t ? b : boxOf(t), hall)) { if (HOT.has(it) && !LODGES[hall.kind].fire) return hall.kind === 'snowhut' ? 'A fire in here would bring the snow down' : 'Too tight for a fire. It would catch'; continue; } }
    // A fire wants a hand's breadth of bare earth between it and anything that burns.
    if (overlap(b, boxOf(t), HOT.has(key) !== HOT.has(k) && ![key, k].some(q => ['pit', 'cairn'].includes(q)) ? 0.2 : -0.02)) return `${NAME[k] || 'Something'} is in the way`;
  }
  return null;
}

// The square it goes on when he points at x, z. If something is in the way there, it slides along to the nearest square within a step that fits.
export function fitted(g, key, x, z, rot, free) {
  const at = settle(key, x, z, rot, free); if (free || !layWhy(g, key, at)) return at;
  let best = null, most = 0.95;
  for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) {
    const q = settle(key, at.x + i * CELL, at.z + k * CELL, rot), d = Math.hypot(q.x - x, q.z - z);
    if (d < most && !layWhy(g, key, q)) { most = d; best = q; }
  }
  return best || at;
}

// ---------- brush in the way ----------
// Small growth and litter where it will stand comes out first. Sticks and stones are set down beside him, brush is thrown aside.
const SMALL = { dwarf: 0.7, blueberry: 0.5, litter: 0.4, stones: 0.5 };
export const brushUnder = (g, key, p) => brushIn(g, boxAt(key, p));
export const brushIn = (g, b) => { const p = b; return [...g.world.near(p.x, p.z, Math.hypot(b.w, b.d) + 0.7)].filter(o => SMALL[o.kind] && !o.gone && fromBox(b, o.x, o.z) < 0.4); };
export const brushTime = list => list.reduce((n, o) => n + SMALL[o.kind], 0);
// Loose things lying where it will stand are shoved to its edge.
export function moveOver(g, key, p) {
  const b = boxAt(key, p);
  for (const t of g.things.filter(t => t.type === 'pile' && !t.stack && fromBox(b, t.x, t.z) < 0.35)) {
    const from = Math.atan2(t.x - p.x, t.z - p.z);
    search: for (let r = 0.5; r < 4; r += 0.25) for (let i = 0; i < 12; i++) {
      const a = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      if (fromBox(b, x, z) < 0.55 || g.world.bank(x, z) < 0.5 || g.things.some(q => q !== t && !isRoof(q) && q.type !== 'slab' && fromBox(boxOf(q), x, z) < 0.4)) continue;
      t.x = x; t.z = z; g.touch(t); break search;
    }
  }
}
export function pullBrush(g, list) {
  for (const o of list) {
    if (o.gone) continue; const left = o.left;
    if (o.kind === 'litter') { g.drop('sticks', 2 * Math.max(0, 2 - (left.sticks || 0)), g.looseWet('sticks', 0.1)); if (!left.sticks) g.drop('twigs', 1, g.looseWet('twigs', 0.1)); } else if (o.kind === 'stones') { const n = 2 * Math.max(0, 3 - (left.stone || 0)); if (n) g.drop('stone', n, 0); }
    g.world.change(o, { gone: true }); g.emit('fell', { o });
  }
  if (list.length) g._cover = null;
}
