// Walls, doorways and roofs: what they are made of, which of them close in a room, and what a room keeps out.
// Walls stand on the lines of a one-metre grid, a metre to a piece. A building is every piece that carries the same number in `b`.
import { clothEntries, clothWords, wornOf } from './canvas.js';
import { patchEntry } from './blaze.js';
import { KINDS } from './world.js';
import { isRoof, under } from './shelter.js';
import { ITEMS, aging } from './items.js';
import { clamp } from './rng.js';
import { THINK } from './voice.js';
import { fireWatts, isLit } from './fire.js';
import { loftEntry } from './food.js';
import { slabRoof, slabRoom } from './roofing.js';
import { lodgeRoom, lodgeQuality, LODGES } from './lodges.js';
import { gapsOf, stretch } from './joining.js';
import { fitPiece, pieceWhy, setPiece } from './pieces.js';
import { draft, openings, windowEntries, noWindow } from './windows.js';

// steps: what one metre of wall takes, a load at a time. wind: how much of it stops. warm: degrees F it holds. hold: how well it keeps animals out.
export const STYLES = {
  brush: { name: 'Brush shack', wall: 'brush wall', steps: ['sticks', 'sticks', 'boughs'], door: ['sticks', 'sticks'], wind: 0.62, warm: 4, hold: 0.62, time: 4.5, size: [2, 2] },
  pole: { name: 'Pole shed', wall: 'pole wall', steps: ['pole', 'pole', 'sticks'], door: ['pole', 'sticks'], wind: 0.78, warm: 6, hold: 0.85, time: 9, size: [3, 2] },
  log: { name: 'Log cabin', wall: 'log wall', steps: ['round', 'round', 'round', 'round'], door: ['pole', 'sticks'], wind: 0.86, warm: 9, hold: 0.97, time: 13, size: [4, 3] },
};
// A wall put up a piece at a time: logs laid one on another between thin stakes, to any height.
STYLES.stack = { name: 'Stacked logs', wall: 'stacked log wall', steps: ['pole', 'round', 'round', 'round', 'round'], door: ['pole', 'sticks'], wind: 0.82, warm: 7, hold: 0.9, time: 9, single: true };
export const TALL = 1.75, LEAST = 2, MOST = 5;
const Q = Math.PI / 2;
/** Half the length of a piece of wall, in metres. Most are a metre long. One that closes a gap to a tree or a boulder is cut to what is left (joining.js). */
export const halfOf = t => (t.len || 1) / 2;
export const COURSE = 0.436;          // how much higher one load of logs makes it
const HALVED = { pole: ['pole', 'sticks'], brush: ['sticks', 'boughs'] };          // a low wall of these takes less
export const stepsOf = t => {
  const S = STYLES[t.style]; if (t.door) return S.door; if (t.low && HALVED[t.style]) return HALVED[t.style];
  const all = t.style === 'stack' && t.tall ? S.steps.slice(0, 1 + Math.max(1, Math.round(t.tall / COURSE))) : S.steps; return t.gap && t.style !== 'brush' ? [...all, 'sticks'] : all;          // the last load frames the window
};
// A thin log does the job of a log length in a wall. Which loads were thin ones is kept in t.thin, so that taking the wall down gives back what went in.
const SAME = { round: ['thinlog', 'round'] };
export const kinds = id => SAME[id] || [id];
/** What has gone into a wall so far, load by load. */
export const laidIn = t => stepsOf(t).slice(0, t.done).map((id, i) => (id === 'round' && t.thin && t.thin.includes(i) ? 'thinlog' : id));
// How high it stands so far.
export const heightOf = t => (t.style === 'stack' && !t.door ? Math.max(0.1, Math.min(4, t.done - 1) * COURSE) : (t.tall || TALL) * Math.min(1, t.done / stepsOf(t).length));
export const isUp = t => t.done >= stepsOf(t).length;
export const rafters = t => (t.skin ? 1 : Math.ceil(t.w * t.d / 2)), covers = t => (t.skin ? 1 : t.w * t.d);          // skin: a tarp stretched over one pole
const along = t => Math.abs(Math.sin(t.rot)) < 0.5;                        // runs east and west
export const wallKey = t => (along(t) ? `h${Math.round(t.x - 0.5)},${Math.round(t.z)}` : `v${Math.round(t.x)},${Math.round(t.z - 0.5)}`);
export const ofBuilding = t => (t.type === 'wall' ? t.b : t.b || t.id);
export const parts = (g, b) => ({ walls: g.things.filter(t => t.type === 'wall' && t.b === b), roofs: g.things.filter(t => t.type === 'roof' && ofBuilding(t) === b) });

// ---------- rooms ----------
// Every space closed in by finished walls and doors, found by walking outward from each side of each wall. Worked out again only when something was built or taken down.
export function rooms(g) {
  if (g._rooms) return g._rooms;
  const walls = new Map(), out = [], seen = new Set(); for (const t of g.things) if (t.type === 'wall' && !t.free && !t.low && isUp(t)) walls.set(wallKey(t), t);
  const sides = (i, j) => [[i, j - 1, `h${i},${j}`], [i, j + 1, `h${i},${j + 1}`], [i - 1, j, `v${i},${j}`], [i + 1, j, `v${i + 1},${j}`]];
  for (const w of walls.values()) for (const [si, sj] of along(w) ? [[Math.round(w.x - 0.5), w.z], [Math.round(w.x - 0.5), w.z - 1]] : [[w.x, Math.round(w.z - 0.5)], [w.x - 1, Math.round(w.z - 0.5)]]) {
    if (seen.has(si + ',' + sj)) continue;
    const tiles = new Set([si + ',' + sj]), todo = [[si, sj]], edge = new Set(); let open = false;
    while (todo.length && !open) { const [i, j] = todo.pop(); for (const [a, b, k] of sides(i, j)) { if (walls.has(k)) edge.add(walls.get(k)); else if (!tiles.has(a + ',' + b)) { tiles.add(a + ',' + b); todo.push([a, b]); if (tiles.size > 64) open = true; } } }
    if (open) continue; for (const k of tiles) seen.add(k);
    const at = [...tiles].map(k => k.split(',').map(Number)), xs = at.map(q => q[0]), zs = at.map(q => q[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0 + 1, d = Math.max(...zs) - z0 + 1;
    const all = [...edge], room = { tiles, x0, z0, w, d, x: x0 + w / 2, z: z0 + d / 2, square: tiles.size === w * d, walls: all, doors: all.filter(t => t.door), b: all[0].b, style: all[0].style };
    room.roof = g.things.find(t => t.type === 'roof' && Math.abs(t.x - room.x) < 0.1 && Math.abs(t.z - room.z) < 0.1 && t.w === w && t.d === d) || slabRoof(g, room);
    out.push(room);
  }
  for (const r of out) r.area = r.tiles.size;
  for (const t of g.things) if (t.type === 'lodge') { const r = lodgeRoom(t); if (r) out.push(r); }
  return (g._rooms = out);
}
export const holds = (r, x, z) => (r.tiles ? r.tiles.has(Math.floor(x) + ',' + Math.floor(z)) : r.round ? Math.hypot(x - r.x, z - r.z) < r.d / 2 : Math.abs(x - r.x) < r.w / 2 && Math.abs(z - r.z) < r.d / 2);
export const roomAt = (g, x, z) => rooms(g).find(r => holds(r, x, z)) || null;
// Does the heat of a fire at one spot reach the other? Not through a wall. An open front lets it by.
export const sameAir = (g, a, b) => { const p = roomAt(g, a.x, a.z), q = roomAt(g, b.x, b.z); return p === q || (!p || p.open) && (!q || q.open); };
// A fire needs somewhere for its smoke to go: a hole in the roof, an open front, or no roof yet.
export const airless = r => !!(r && r.roof && r.tiles && !r.roof.skin && !r.roof.vent && roofShare(r.roof) >= 1);
export const roofShare = r => (r && r.share !== undefined ? r.share : r && r.rafters >= rafters(r) ? r.cover / covers(r) : 0);

// What the room at a spot keeps out, in the same words as any other roof. null outside.
export function roomQuality(g, x, z) {
  const r = roomAt(g, x, z); if (!r) return null; if (r.lodge) return lodgeQuality(g, r);
  const canvas = r.roof && r.roof.skin, roof = roofShare(r.roof), S = STYLES[r.style], wall = r.walls.reduce((n, t) => n + Math.min(0.97, STYLES[t.style].wind + (t.chink ? 0.11 : 0)) * (t.door ? 0.9 : 1), 0) / r.walls.length * (1 - draft(r, g.weather.at(g.t).from)), airy = 1 - Math.min(0.3, openings(r) * 0.06);
  if (r.roof && r.roof.slabs) { const q = slabRoom(g, r, x, z); return { rain: q.rain, wind: wall * (0.7 + 0.3 * roof), warm: (S.warm + (r.walls.some(t => t.chink) ? 2 : 0)) * q.warm * airy, back: 0, head: q.head, name: `Inside the ${S.name.toLowerCase()}`, thing: r.roof, room: r }; }
  return { rain: clamp(roof ** 0.8 * (canvas ? 0.92 - (r.roof.holes || 0) * 0.5 : r.roof && r.roof.vent ? 0.93 : 0.98), 0, 0.98), wind: wall * (0.7 + (canvas ? 0.18 : 0.3) * roof), warm: (S.warm + (r.walls.some(t => t.chink) ? 2 : 0)) * roof * (canvas ? 0.35 : 1) * airy, back: 0, head: roof ? 1.9 : 9, name: roof > 0.05 ? `Inside the ${S.name.toLowerCase()}` : 'Inside the walls', thing: r.roof, room: r };
}
// A fire indoors warms the air, more the smaller and tighter the room is. Degrees F.
export function roomHeat(g, q) {
  if (!q.room || q.rain < 0.3) return 0; const heat = g.things.filter(t => t.type === 'fire' && roomAt(g, t.x, t.z) === q.room).reduce((n, t) => n + fireWatts(t.fire, 1.6), 0);
  return Math.min(38, heat * 0.55 * q.wind * q.rain / Math.max(1, q.room.area / 6));
}
// How well a closed, roofed room keeps animals from what lies in it, 0 to 1.
export function roomHold(g, x, z) { const r = roomAt(g, x, z); return r && roofShare(r.roof) >= 1 ? r.lodge ? LODGES[r.lodge.kind].hold : Math.min(...r.walls.map(t => STYLES[t.style].hold * (!t.gap ? 1 : t.shut ? 0.93 : 0.8))) : 0; }          // a window is a way in

// ---------- laying out ----------
// plan: { style, x0, z0, w, d, side } for four walls, side being where the door goes (0 south, 1 east, 2 north, 3 west), or w or d of 0 for one line of wall.
export function pieces(p) {
  const out = [], line = (x, z, rot, n, side) => { for (let i = 0; i < n; i++) out.push({ x: x + (rot ? 0 : i + 0.5), z: z + (rot ? i + 0.5 : 0), rot, ends: [i === 0, i === n - 1], door: side !== undefined && side === p.side && i === Math.floor((n - 1) / 2) }); };
  if (!p.d) line(p.x0, p.z0, 0, p.w); else if (!p.w) line(p.x0, p.z0, Q, p.d);
  else { line(p.x0, p.z0 + p.d, 0, p.w, 0); line(p.x0 + p.w, p.z0, Q, p.d, 1); line(p.x0, p.z0, 0, p.w, 2); line(p.x0, p.z0, Q, p.d, 3); }
  return out;
}
// How high the floor is taken to be: that of the wall it joins on to, or else the highest ground under the plan, so the top comes out level.
export function baseOf(g, p) {
  const near = g.things.find(t => t.type === 'wall' && t.x >= p.x0 - 0.6 && t.x <= p.x0 + p.w + 0.6 && t.z >= p.z0 - 0.6 && t.z <= p.z0 + p.d + 0.6); if (near) return near.base;
  let top = -1e9; for (let x = p.x0; x <= p.x0 + p.w; x++) for (let z = p.z0; z <= p.z0 + p.d; z++) top = Math.max(top, g.world.height(x, z)); return top;
}
const NAME = { fire: 'The fire', hut: 'The hut', bed: 'The bed', rack: 'The rack', post: 'A post', cairn: 'The cairn', pit: 'The hole', trunk: 'A felled tree', stump: 'A stump', trap: 'My trap', pile: 'The wood pile' };
export function planWhy(g, p) {
  const w = g.world, near = Math.hypot(p.w, p.d) / 2 + 1.5, cx = p.x0 + p.w / 2, cz = p.z0 + p.d / 2, list = pieces(p); let lo = 1e9, hi = -1e9;
  for (let x = p.x0; x <= p.x0 + p.w; x++) for (let z = p.z0; z <= p.z0 + p.d; z++) { if (w.bank(x, z) < 0.8) return 'Too close to the water'; const h = w.height(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  if (hi - lo > 0.9) return 'The ground is too uneven';
  const off = (o, pad) => o.x > p.x0 - pad && o.x < p.x0 + p.w + pad && o.z > p.z0 - pad && o.z < p.z0 + p.d + pad;
  for (const o of w.near(cx, cz, near)) if (KINDS[o.kind].solid && !o.gone && off(o, KINDS[o.kind].solid * o.scale + 0.15)) return `A ${KINDS[o.kind].name.toLowerCase()} is in the way`;
  const have = new Set(g.things.filter(t => t.type === 'wall' && !t.free).map(wallKey)); if (list.every(q => have.has(wallKey(q)))) return 'There is a wall here already';
  for (const t of g.things) {
    if (Math.hypot(t.x - cx, t.z - cz) > near + 5 || t.type === 'wall' || t.type === 'slab' || t.type === 'pack' || (t.type === 'pile' && !t.stack)) continue;
    if (t.type === 'roof') { if (p.w && p.d && p.x0 < t.x + t.w / 2 && p.x0 + p.w > t.x - t.w / 2 && p.z0 < t.z + t.d / 2 && p.z0 + p.d > t.z - t.d / 2) return 'It would run into the other building'; continue; }
    if (isRoof(t)) { if (list.some(q => under(t, q.x, q.z, 0.2))) return 'A shelter is in the way'; continue; }
    const r = { fire: 0.6, hut: 1.2, bed: 0.65, rack: 0.6, trunk: 0.5, pile: 0.6 }[t.type] || 0.35;          // what stands well inside may stay there, to be built around
    if (list.some(q => { const c = Math.cos(q.rot), s = Math.sin(q.rot), dx = t.x - q.x, dz = t.z - q.z; return Math.abs(dx * c + dz * s) < 0.5 + r * 0.7 && Math.abs(dz * c - dx * s) < r; })) return `${NAME[t.type] || 'Something'} is in the way`;
  }
  return null;
}
// Stakes in the ground, and the building exists. b: the building a new wall belongs to.
export function layOut(g, p, b) {
  const have = new Set(g.things.filter(t => t.type === 'wall' && !t.free).map(wallKey)), base = baseOf(g, p); let id = b;
  if (p.w && p.d) { const roof = g.addThing({ type: 'roof', style: p.style, x: p.x0 + p.w / 2, z: p.z0 + p.d / 2, w: p.w, d: p.d, base, rafters: 0, cover: 0, rot: 0 }); id = roof.id; }
  for (const q of pieces(p)) if (!have.has(wallKey(q))) g.addThing({ type: 'wall', style: p.style, b: id, base, done: 0, ...q });
  return id;
}

// ---------- building ----------
export const WORD = { round: ['log length', 'log lengths'], thinlog: ['thin log', 'thin logs'], pole: ['long pole', 'long poles'], sticks: ['bundle of sticks', 'bundles of sticks'], boughs: ['armful of boughs', 'armfuls of boughs'], debris: ['armful of moss', 'armfuls of moss'], bark: ['sheet of birch bark', 'sheets of birch bark'], hide: ['hide', 'hides'], tarp: ['tarp', 'tarps'] };
export const many = (id, n) => `${n} ${WORD[id][n === 1 ? 0 : 1]}`;
const SITE = 9;          // material lying this close to the building counts as brought there
const heaps = (g, at) => g.things.filter(t => t.type === 'pile' && Math.hypot(t.x - at.x, t.z - at.z) < SITE);
export const onSite = (g, at, id) => { const list = new Set([...g.atHand(), ...heaps(g, at).flatMap(t => t.items)]); return [...list].reduce((n, s) => n + (s.id === id ? s.n : 0), 0); };
export function fetch(g, at, id) {
  if (g.has(id)) return g.take(id);
  const t = heaps(g, at).find(t => t.items.some(s => s.id === id && s.n > 0)); if (!t) return null;
  const s = t.items.find(s => s.id === id && s.n > 0), wet = s.wet; s.n--; const old = aging(s); t.items = t.items.filter(s => s.n > 0); if (t.items.length || t.stack) g.touch(t); else g.removeThing(t); return { n: 1, wet, ...old };
}
const middle = (g, b) => { const { walls, roofs } = parts(g, b), l = roofs.length ? roofs : walls; return { x: l.reduce((n, t) => n + t.x, 0) / l.length, z: l.reduce((n, t) => n + t.z, 0) / l.length }; };
// The next load to go on, and all that is still missing. Walls first, a course at a time all the way round, then rafters, then the cover.
export function nextPiece(g, b) {
  const { walls, roofs } = parts(g, b), left = {}, add = (id, n) => { if (n > 0) left[id] = (left[id] || 0) + n; };
  for (const t of walls) for (const id of stepsOf(t).slice(t.done)) add(id, 1);
  for (const t of roofs) { add('pole', rafters(t) - t.rafters); add(t.skin || 'boughs', covers(t) - t.cover); }
  // If one kind runs out he goes on with whatever there is wood for.
  const mid = walls.length || roofs.length ? middle(g, b) : g.p, there = {}, have = id => (there[id] ??= kinds(id).some(k => onSite(g, mid, k) > 0)), waits = t => (have(stepsOf(t)[t.done]) ? 0 : 1);
  const low = walls.filter(t => !isUp(t)).sort((p, q) => waits(p) - waits(q) || p.done / stepsOf(p).length - q.done / stepsOf(q).length || Math.hypot(p.x - g.p.x, p.z - g.p.z) - Math.hypot(q.x - g.p.x, q.z - g.p.z))[0];
  if (low) return { t: low, ids: kinds(stepsOf(low)[low.done]), left };
  const bare = roofs.find(t => t.rafters < rafters(t)); if (bare) return { t: bare, ids: ['pole'], left, what: 'rafters' };
  const thin = roofs.find(t => t.cover < covers(t)); return thin ? { t: thin, ids: thin.skin ? [thin.skin] : ['boughs', 'debris'], left, what: 'cover' } : null;
}
export function buildJob(g, b) {
  const next = nextPiece(g, b); if (!next) return null;
  const { t, ids, left, what } = next, at = middle(g, b), id = ids.find(id => onSite(g, at, id) > 0), S = STYLES[t.style], sk = 1.2 - g.body.skills.shelter * 0.05;
  const need = Object.entries(left).map(([k, n]) => `${many(k, n)}${k === 'boughs' && t.type === 'roof' ? ' or moss' : k === 'round' ? ' or thin logs' : ''} (${Math.min(n, kinds(k).reduce((s, q) => s + onSite(g, at, q), 0))} here)`).join(', ');
  const names = [...ids].reverse().map(k => WORD[k][1]).join(' or '), why = id ? null : `Needs ${names} beside it`;
  return {
    label: 'Go on building', in: undefined, time: (what ? (what === 'rafters' ? 7 : 4) : S.time) * sk, met: id === 'round' ? 5.4 : 4.2, at: what ? { x: t.x, z: t.z } : { x: t.x, z: t.z }, reach: what ? Math.max(t.w, t.d) / 2 + 1.2 : 1.15,
    why, store: t, pose: what || t.done > 1 ? 'reach' : 'kneel', sound: id === 'boughs' || id === 'debris' ? 'rustle' : 'wood', key: 'build', note: `Still to go: ${need}. Anything piled close by is used`,
    can: () => (t.gone ? 'That’s gone.' : ids.some(k => onSite(g, at, k) > 0) ? null : `I’m out of ${names}.`),
    done: () => {
      const k = ids.find(k => onSite(g, at, k) > 0); const got = k && fetch(g, at, k); if (!got) return; g.gain('shelter', 0.03); if (k === t.skin) Object.assign(t, wornOf(got));
      if (what) t[what]++; else { t.thin = (t.thin || []).filter(i => i < t.done); if (k === 'thinlog') t.thin.push(t.done); if (!t.thin.length) delete t.thin; t.done++; } g.touch(t);
      const { walls, roofs } = parts(g, b);
      if (!what && walls.every(isUp)) g.say(THINK.wallsUp, 'good'); else if (what === 'cover' && roofs.every(r => r.cover >= covers(r))) { const hearth = roofs.some(q => leaveHole(g, q)); g.say(hearth ? THINK.smokeGap : THINK.roofed, 'good'); g.cheer('a roof', 14); g.first('roof', ''); }
      else if (what === 'rafters' && t.rafters === rafters(t)) g.say(THINK.raftersUp);
    },
    again: () => { const j = buildJob(g, b); if (!j) return null; if (j.why) { g.say(`${j.why.replace('Needs', 'I need')}.`); return null; } return j; },
  };
}

// A roof closed over a fire that is already there gets its hole as it is built. true if it did.
export function leaveHole(g, roof) { const r = rooms(g).find(r => r.roof === roof); if (!airless(r) || !g.things.some(t => t.type === 'fire' && holds(r, t.x, t.z))) return false; roof.vent = 1; g.touch(roof); return true; }

// ---------- the menu ----------
export function buildingMenu(g, t, at, e, job, extend) {
  const b = ofBuilding(t), { walls, roofs } = parts(g, b), S = STYLES[t.style], near = t.type === 'wall' ? at : { x: g.p.x, z: g.p.z }, begun = walls.some(q => q.done) || roofs.some(r => r.rafters), next = buildJob(g, b);
  if (next) e.push({ ...next, label: begun ? 'Go on building' : 'Start building the walls' });
  const here = rooms(g).filter(r => r.walls.includes(t));
  for (const r of here) if (!r.roof && r.square && Math.min(r.w, r.d) <= 3 && Math.max(r.w, r.d) <= 4) job('Stretch the tarp over these walls', 1, 3, () => { g.addThing({ type: 'roof', skin: 'tarp', b, style: t.style, x: r.x, z: r.z, w: r.w, d: r.d, base: Math.max(...r.walls.map(q => q.base)), rafters: 0, cover: 0, rot: 0 }); const j = buildJob(g, b); if (j && !j.why) g.queue.unshift(j); }, { reach: 1.4, why: onSite(g, r, 'tarp') ? onSite(g, r, 'pole') ? null : 'Needs a long pole for the ridge' : 'Needs a tarp', note: 'Up in minutes and sheds the rain, but it holds little heat. Boughs or moss can go on instead later' });
  for (const r of here) if (r.roof && r.roof.skin && r.roof.cover) { clothEntries(g, r.roof, at, job); const patch = patchEntry(g, r.roof, at); if (patch) e.push(patch); }
  for (const r of here) if (r.roof && r.roof.skin && r.roof.cover) job('Take the tarp off the walls', 2, 3, () => { g.drop('tarp', 1, 0, wornOf(r.roof), at.x, at.z); g.drop('pole', 1, 0.2, undefined, at.x, at.z); g.removeThing(r.roof); }, { reach: 1.4, sound: 'rustle', in: 'Take down', note: 'The walls stay' });
  for (const r of here) if (!r.roof && r.square && Math.min(r.w, r.d) <= MOST) job('Put a roof over this room', 1, 3, () => { g.addThing({ type: 'roof', b, style: t.style, x: r.x, z: r.z, w: r.w, d: r.d, base: t.base, rafters: 0, cover: 0, rot: 0 }); }, { reach: 1.4, note: `Takes ${many('pole', Math.ceil(r.w * r.d / 2))} and ${many('boughs', r.w * r.d)}, or moss` });
  for (const r of here) if (r.roof && !r.roof.skin && !r.roof.slabs && roofShare(r.roof) >= 1) {
    if (!r.roof.vent) job('Open a smoke hole in the roof', 12, 3.8, () => { r.roof.vent = 1; g.touch(r.roof); g.gain('shelter', 0.05); g.say(THINK.smokeHole, 'good'); }, { reach: 1.4, sound: 'rustle', note: 'So a fire can burn in here. A little rain finds it too' });
    else job('Cover the smoke hole', 5, 3.4, () => { if (!fetch(g, r, onSite(g, r, 'boughs') ? 'boughs' : 'debris')) return; r.roof.vent = 0; g.touch(r.roof); }, { reach: 1.4, sound: 'rustle', why: g.things.some(q => q.type === 'fire' && isLit(q.fire) && holds(r, q.x, q.z)) ? 'Not with a fire going under it' : onSite(g, r, 'boughs') || onSite(g, r, 'debris') ? null : 'Needs boughs or moss beside it', note: 'Drier and warmer, but no fire in here', can: () => (onSite(g, r, 'boughs') || onSite(g, r, 'debris') ? null : 'I need boughs or moss for that.') });
  }
  for (const r of here) loftEntry(g, r, job);
  if (t.type === 'wall') {
    windowEntries(g, t, at, job); e.push(...closing(g, t, at));
    if (t.done >= 1 && !t.door && !t.low && halfOf(t) > 0.48 && upright(t)) job('Cut a doorway here', 5, 4.6, () => { noWindow(g, t); const back = laidIn(t); level(t); t.door = true; delete t.thin; t.done = back[0] === STYLES[t.style].door[0] ? 1 : 0; t.chink = 0; for (const id of back.slice(t.done)) g.drop(id, 1, 0.2, undefined, g.p.x, g.p.z); g.touch(t); }, { reach: 1.2, sound: 'chop', why: g.edge() ? null : 'Needs something with an edge' });
    else if (!t.done && !t.low && halfOf(t) > 0.48 && upright(t)) job(t.door ? 'Make this a wall' : 'Put the door here instead', 0.3, 2.4, () => { if (!t.door) for (const q of walls) if (q.door && !q.done) { q.door = false; g.touch(q); } level(t); t.door = !t.door; t.gap = 0; g.touch(t); }, { reach: 1.2 });
    else if (t.door) job('Wall up this doorway', 2, 4, () => { const back = laidIn(t); t.door = false; t.done = 0; for (const id of back) g.drop(id, 1, 0.2, undefined, g.p.x, g.p.z); g.touch(t); }, { reach: 1.2, note: 'Then it needs wall material' });
    if (t.style === 'log' && isUp(t) && walls.some(q => q.style === 'log' && isUp(q) && !q.chink)) {
      const chink = () => { const q = walls.filter(q => !q.gone && q.style === 'log' && isUp(q) && !q.chink).sort((p, q) => Math.hypot(p.x - g.p.x, p.z - g.p.z) - Math.hypot(q.x - g.p.x, q.z - g.p.z))[0], mid = middle(g, b); return q && { label: 'Stuff moss between the logs', time: 1.2, met: 3, at: { x: q.x, z: q.z }, reach: 1.15, pose: 'kneel', sound: 'rustle', why: onSite(g, mid, 'debris') ? null : 'Needs moss beside it', note: 'Stops the draft. One armful for each metre of wall', done: () => { if (fetch(g, mid, 'debris')) { q.chink = 1; g.touch(q); if (!chink()) g.say(THINK.chinked, 'good'); } }, again: () => { const j = chink(); return j && !j.why ? j : null; } }; };
      e.push(chink());
    }
  }
  e.push({ label: 'Add a wall from here', time: 0, at, reach: 99, instant: true, done: () => extend(t.style, b, t), note: t.free || STYLES[t.style].single ? 'One piece at a time' : 'Drag out a line. Closed in all round, it makes another room' });
  e.push({ label: 'Look it over', time: 0, at, reach: 4, done: () => g.say(words(g, b)) });
  if (t.type === 'wall') job(t.done ? 'Take this piece of wall down' : 'Pull up this stake', t.done ? 3 : 0.3, 4, () => { noWindow(g, t); const id = laidIn(t); g.removeThing(t); for (const k of id) g.drop(k, 1, 0.2, undefined, at.x, at.z); drop(g, b); }, { reach: 1.2, sound: 'wood', in: 'Take down' });
  job(begun ? 'Take the whole building down' : 'Forget this plan', begun ? 4 + walls.reduce((n, q) => n + q.done, 0) * 0.8 : 0.3, 4.4, () => {
    for (const q of walls) { noWindow(g, q); for (const k of laidIn(q)) g.drop(k, 1, 0.2, undefined, near.x, near.z); g.removeThing(q); }
    for (const r of roofs) { if (r.rafters) g.drop('pole', r.rafters, 0.2, undefined, near.x, near.z); if (r.cover) g.drop(r.skin || 'debris', r.skin ? 1 : Math.ceil(r.cover / 2), 0.3, wornOf(r), near.x, near.z); g.removeThing(r); }
  }, { reach: 2.2, sound: 'wood', in: 'Take down', note: begun ? 'I get the wood back' : undefined });
  return { title: S.name, note: next ? undefined : words(g, b), entries: e, target: t };
}
// Under a cloth that slopes along it a wall is cut to the slope (t.tops, its height at either end). A door needs a level top, as high as the lower end.
const upright = t => !t.tops || Math.min(...t.tops) >= 1.3, level = t => { if (t.tops) { t.tall = Math.min(...t.tops); delete t.tops; } };
// The end of a wall carried on to a tree or a boulder close by, in as many pieces as it takes, each cut to fit.
function closing(g, t, at) {
  const seen = new Set(); return gapsOf(g, t).filter(q => !seen.has(q.s.id) && seen.add(q.s.id)).map(({ s, slide, list }) => {
    const label = `Close the gap to the ${s.name}`;
    if (slide) return t.done ? { label, time: 2.5, met: 4, at, reach: 1.2, pose: 'kneel', sound: 'wood', note: 'Only a hand’s width. Longer pieces will do it', done: () => { stretch(t, slide, s.id); g.touch(t); g.say(THINK.snug, 'good'); } } : { label, time: 0, at, reach: 99, instant: true, done: () => { stretch(t, slide, s.id); g.touch(t); } };
    const style = t.door ? 'pole' : t.style === 'log' ? 'stack' : t.style, set = list.map(q => fitPiece(g, q, style, false, { low: t.low })), why = set.map(q => pieceWhy(g, q)).find(q => q) || null, need = {}; for (const q of set) for (const id of stepsOf(q)) need[id] = (need[id] || 0) + 1;
    return { label, time: 0.2 + set.length * 0.08, met: 3, at, reach: 1.4, pose: 'kneel', sound: 'wood', why, note: `Takes ${Object.entries(need).map(([id, n]) => many(id, n)).join(' and ')}, cut to fit`, done: () => {
      const made = set.map(q => setPiece(g, q)), j = buildJob(g, made[0].b); if (j && !j.why) g.queue.unshift(j); else if (j) g.say(`Marked out. ${j.why.replace('Needs', 'I need')}.`);
    } };
  });
}
// A roof whose walls are gone has nothing to stand on.
function drop(g, b) {
  const { walls, roofs } = parts(g, b);
  for (const r of roofs) if (!r.rafters ? !walls.length : !rooms(g).some(q => q.roof === r)) { if (r.rafters) { g.drop('pole', r.rafters, 0.2, undefined, r.x, r.z); g.say('Without that wall the roof comes down too.', 'bad'); } if (r.cover) g.drop(r.skin || 'debris', r.skin ? 1 : Math.ceil(r.cover / 2), 0.3, wornOf(r), r.x, r.z); g.removeThing(r); }
}
function words(g, b) { const cloth = parts(g, b).roofs.find(r => r.skin && r.cover); return plain(g, b) + (cloth ? ' ' + clothWords(g, cloth) : '').trimEnd(); }
function plain(g, b) {
  const { walls, roofs } = parts(g, b), up = walls.filter(isUp).length, S = STYLES[walls[0] ? walls[0].style : roofs[0].style];
  if (!walls.some(t => t.done)) return 'Only stakes so far. I can see it standing there, though.';
  if (up && walls.every(t => t.low)) return up < walls.length ? 'Low, and not done yet.' : 'Low enough to see over. It’ll break the wind for a fire, or for me if I sit.';
  if (up < walls.length) return up ? 'Some of the walls are up. The rest are still on the ground.' : 'The first courses are down. A long way to go.';
  if (roofs.some(r => roofShare(r) < 1)) return 'Walls all round. Now it needs a roof.';
  return S === STYLES.log ? (walls.some(t => t.style === 'log' && !t.chink && !t.door) ? 'Solid. But I can feel the wind between the logs.' : 'Tight as a drum. I could stay the winter in this.') : S === STYLES.stack ? 'Logs laid close. The wind goes round it, not through.' : S === STYLES.pole ? 'Poles all round, set close. Food would be safe in here.' : 'It’s only brush, but the wind has to work to get in.';
}
// Solid pieces, as circles to walk around. Doorways stay open.
export function wallCircles(t, out, x, z, r) {
  if (t.door || !t.done || Math.hypot(t.x - x, t.z - z) > r + 0.8) return;
  const c = Math.cos(t.rot), s = -Math.sin(t.rot), h = halfOf(t) - 0.02, n = Math.max(2, Math.round(h / 0.12)); for (let i = 0; i <= n; i++) { const k = -h + 2 * h * i / n; out.push({ x: t.x + c * k, z: t.z + s * k, r: 0.29 }); }
}
