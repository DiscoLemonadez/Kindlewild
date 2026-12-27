// Roofing one square at a time. Each square rests on what is really there: the top of a wall, a post, a boulder, or a square that is already up.
// It is poles laid close, with boughs and moss or birch bark on top. Nearly flat, so it drips where a steep roof would shed.
import { Placing } from './placing.js';
import { STYLES, TALL, heightOf, stepsOf, isUp, rooms, roomAt, holds, airless, onSite, fetch, many, WORD } from './rooms.js';
import { KINDS, tall } from './world.js';
import { isRoof } from './shelter.js';
import { clearAt } from './stoop.js';
import { isLit } from './fire.js';
import { clamp } from './rng.js';
import { THINK } from './voice.js';

const Q = Math.PI / 2, mod = (a, m) => ((a % m) + m) % m, POST = 2.2, SPAN = 2;          // SPAN: how many squares out from the last solid hold
// What one square takes. rain: how much a finished one stops when it lies flat.
export const COVERS = {
  boughs: { name: 'Bough roof', ids: ['boughs', 'debris'], n: 2, rain: 0.86 },
  bark: { name: 'Bark roof', ids: ['bark'], n: 5, rain: 0.95 },
};
export const POLES = 2;
export const coversOf = t => COVERS[t.skin].n, isLaid = t => t.poles >= POLES && t.cover >= coversOf(t);
export const slabs = g => g.things.filter(t => t.type === 'slab');
/** A spot in the square's own space, u and v from -0.5 to 0.5 across it. */
export const into = (t, x, z) => { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.rot), s = Math.sin(t.rot); return [dx * c - dz * s, dx * s + dz * c]; };
const out = (t, u, v) => { const c = Math.cos(t.rot), s = Math.sin(t.rot); return [t.x + u * c + v * s, t.z - u * s + v * c]; };
export const covering = (t, x, z, pad = 0) => { const [u, v] = into(t, x, z); return Math.abs(u) <= 0.5 + pad && Math.abs(v) <= 0.5 + pad; };
/** Height of its poles over a spot, in the world. */
export const planeAt = (t, x, z) => { const [u, v] = into(t, x, z); return t.up + t.su * u + t.sv * v; };

// ---------- what holds it ----------
const RIM = [[-0.5, -0.5], [0, -0.5], [0.5, -0.5], [0.5, 0], [0.5, 0.5], [0, 0.5], [-0.5, 0.5], [-0.5, 0]];
const wallTop = t => t.base + (isUp(t) ? (t.style === 'stack' && !t.door ? Math.min(t.tall || TALL, heightOf(t)) : t.tall || TALL) : heightOf(t));
// A stacked wall can stop at any height. Any other has to be finished before it carries a roof.
const carries = t => isUp(t) || (t.style === 'stack' && !t.door && t.done >= 2);
/* Every place round its edge that rests on something: { u, v, h } where the height is given, or lo and hi where a pole can be lashed anywhere between.
   how 'mark' also counts squares that are only marked, 'build' only what stands, 'stay' anything that has not been taken away. */
export function restsOn(g, t, how = 'mark', among = null) {
  const list = [], near = g.things.filter(q => q !== t && Math.hypot(q.x - t.x, q.z - t.z) < 1.7), rocks = g.world.boulders(t.x, t.z, 3.2); let undone = false;
  for (const [u, v] of RIM) {
    const [x, z] = out(t, u, v); let best = null;
    for (const q of near) {
      if (q.type === 'wall') {
        const c = Math.cos(q.rot), s = -Math.sin(q.rot), h = (q.len || 1) / 2, k = clamp((x - q.x) * c + (z - q.z) * s, -h, h); if (Math.hypot(q.x + c * k - x, q.z + s * k - z) > 0.2) continue;
        if (how !== 'stay' && !carries(q)) { undone = true; continue; } best = { h: wallTop(q), of: q, solid: true }; break;
      }
      if (q.type === 'slab' && (among ? among.has(q) : how !== 'build' || isLaid(q)) && covering(q, x, z, 0.12)) best = { h: planeAt(q, x, z), of: q };
    }
    if (!best) for (const o of rocks) if (Math.hypot(o.x - x, o.z - z) < KINDS.boulder.solid * o.scale + 0.3) { best = { lo: -99, hi: g.world.height(o.x, o.z) + tall(o) * 0.85, of: o, solid: true }; break; }
    if (best) list.push({ u, v, ...best });
  }
  for (const q of near) if (q.type === 'post') { const [u, v] = into(t, q.x, q.z); if (Math.max(Math.abs(u), Math.abs(v)) < 0.88 && Math.hypot(u, v) > 0.3) list.push({ u: clamp(u, -0.5, 0.5), v: clamp(v, -0.5, 0.5), lo: -99, hi: g.world.height(q.x, q.z) + POST, of: q, solid: true, post: [u, v] }); }
  list.undone = undone; return list;
}
/** It lies still when what holds it is not all on one side. */
export function steady(list) {
  if (list.length < 3) return false; const a = list.map(q => Math.atan2(q.v, q.u)).sort((p, q) => p - q); let gap = a[0] + 2 * Math.PI - a.at(-1); for (let i = 1; i < a.length; i++) gap = Math.max(gap, a[i] - a[i - 1]); return gap < Math.PI + 0.02;
}
// The plane its poles lie in. Walls and other squares give the height, and posts and rock take it up or down from there so that water runs off.
function level(g, t, list) {
  const w = g.world, floor = Math.max(...RIM.map(([u, v]) => w.height(...out(t, u, v)))), set = list.filter(q => q.h !== undefined), loose = list.filter(q => q.h === undefined), most = Math.min(...loose.map(q => q.hi), floor + TALL);
  const mid = set.length ? set.reduce((n, q) => n + q.h, 0) / set.length : most, aim = !set.length ? most : set.some(q => !q.of.style) ? null : mid - floor < 1.45 ? Math.min(mid + 0.6, most) : mid - 0.16;
  // Beside another square it carries on in the same plane.
  const beside = set.find(q => q.of.type === 'slab'), pts = [...set.map(q => [q.u, q.v, q.h]), ...loose.map(q => [q.u, q.v, Math.min(q.hi, aim ?? (beside ? planeAt(beside.of, ...out(t, q.u, q.v)) : mid))])];
  if (!pts.length) return { up: floor + TALL, su: 0, sv: 0, off: 0 };
  // Least squares, held a little towards level.
  const n = pts.length, m = [0, 1, 2].map(i => pts.reduce((s, p) => s + p[i], 0) / n); let uu = 0.02, vv = 0.02, uv = 0, uh = 0, vh = 0; for (const p of pts) { const a = p[0] - m[0], b = p[1] - m[1], c = p[2] - m[2]; uu += a * a; vv += b * b; uv += a * b; uh += a * c; vh += b * c; }
  const det = uu * vv - uv * uv, su = (uh * vv - vh * uv) / det, sv = (vh * uu - uh * uv) / det, up = m[2] - su * m[0] - sv * m[1];
  return { up, su, sv, off: Math.max(...pts.map(p => Math.abs(up + su * p[0] + sv * p[1] - p[2]))) };
}

// ---------- where it goes ----------
/** Where a square goes when he points at x, z: the building grid, or in line with a wall, a post, a boulder or another square. */
export function spotFor(g, x, z, turned, loose) {
  const way = rot => (Math.abs(Math.cos(turned - rot)) >= Math.SQRT1_2 - 1e-6 ? 1 : 0);          // the poles run the way he turned it: 1 along v, 0 along u
  if (loose) return { x, z, rot: turned, way: 1 };
  const list = [{ x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, rot: 0, off: 0.2, grid: true }];
  for (const t of g.things) {
    if (Math.hypot(t.x - x, t.z - z) > 2.5) continue;
    if (t.type === 'slab') { if (Math.abs(Math.sin(2 * t.rot)) > 0.01 || mod(t.x, 1) !== 0.5) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]]) { const [a, b] = out(t, u, v); list.push({ x: a, z: b, rot: t.rot, off: 0 }); } }
    else if (t.type === 'wall' && t.free) for (const k of [-0.5, 0.5]) list.push({ x: t.x + Math.sin(t.rot) * k, z: t.z + Math.cos(t.rot) * k, rot: t.rot, off: 0 });
    else if (t.type === 'post') { const rot = Math.round(turned / Q) * Q === turned ? 0 : turned; for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) { const [p, q] = out({ x: t.x, z: t.z, rot }, a, b); list.push({ x: p, z: q, rot, off: 0.12 }); } }
  }
  for (const o of g.world.boulders(x, z, 3.5)) { const a = Math.round(Math.atan2(x - o.x, z - o.z) / (Q / 2)) * Q / 2, R = KINDS.boulder.solid * o.scale + 0.36; list.push({ x: o.x + Math.sin(a) * R, z: o.z + Math.cos(a) * R, rot: a, off: 0.1 }); }
  // A place that would hold it is worth a little reach.
  let best = null, least = 9; for (const c of list) { let d = Math.hypot(c.x - x, c.z - z) + c.off; if (!c.grid && d > 0.95) continue; if (d - 0.35 >= least) continue; if (steady(restsOn(g, { ...c, type: 'slab' }))) d -= 0.35; if (d < least) { least = d; best = c; } }
  return { x: best.x, z: best.z, rot: best.rot, way: way(best.rot) };
}
export function fitSlab(g, at, skin) {
  const t = { type: 'slab', skin, x: at.x, z: at.z, rot: at.rot, way: at.way ?? 1, poles: 0, cover: 0, w: 1, d: 1 }, list = restsOn(g, t), solid = list.some(q => q.solid); Object.assign(t, level(g, t, list));
  const props = list.filter(q => q.post).map(q => q.post.map(n => Math.round(n * 100) / 100)); if (props.length) t.props = props;          // posts, drawn with a pole across them
  t.off_ = t.off; delete t.off; t.far = solid ? 0 : 1 + Math.min(SPAN, ...list.map(q => q.of.far)); return t;
}
const seat = t => { const { off_, ...q } = t; return q; };
export function slabWhy(g, t) {
  const w = g.world;
  for (const q of g.things) {
    if (q.type === 'slab' && q !== t && Math.hypot(q.x - t.x, q.z - t.z) < 0.8) return 'There is a roof here already';
    if (q.type === 'roof' && Math.abs(q.x - t.x) < q.w / 2 + 0.4 && Math.abs(q.z - t.z) < q.d / 2 + 0.4) return 'There is a roof here already';
    if ((q.type === 'lodge' && Math.hypot(q.x - t.x, q.z - t.z) < 1.9) || (q.type === 'hut' && Math.hypot(q.x - t.x, q.z - t.z) < 1.3)) return 'The other shelter is in the way';
  }
  for (const o of w.near(t.x, t.z, 3)) { const K = KINDS[o.kind]; if (o.kind === 'boulder' ? Math.hypot(o.x - t.x, o.z - t.z) < K.solid * o.scale - 0.05 : K.solid && !o.gone && tall(o) > t.up - w.height(t.x, t.z) && covering(t, o.x, o.z, 0.12)) return `A ${K.name.toLowerCase()} is in the way`; }
  if ([[0, 0], ...RIM].some(([u, v]) => { const [x, z] = out(t, u * 0.8, v * 0.8); return clearAt(g, x, z) < planeAt(t, x, z) + 0.12; })) return 'It would run into the other roof';
  const list = restsOn(g, t);
  if (!list.length) return list.undone ? 'The wall under it has to be finished first' : 'Nothing here to rest it on. It needs a wall, a post or a boulder';
  if (!steady(list)) return list.undone ? 'The wall under it has to be finished first' : 'Only held on one side. It needs a wall or a post on the other';
  if (t.far > SPAN) return 'Too far out from the walls. It would sag. Put a post under it';
  if ((t.off_ || 0) > 0.24 || Math.hypot(t.su, t.sv) > 0.85) return 'What it rests on is too uneven';
  const room = RIM.map(([u, v]) => { const [x, z] = out(t, u, v); return planeAt(t, x, z) - w.height(x, z); }); if (Math.min(...room) < 0.45 || Math.max(...room) < 1) return 'Too low to get under';          // low at the back is fine, if it opens up in front
  return null;
}
export function markSlab(g, t) {
  const made = g.addThing(seat(t)); g._rooms = null;
  for (const q of restsOn(g, made)) if (q.of.type === 'wall' && !isUp(q.of)) { q.of.tall = heightOf(q.of); q.of.capped = true; g.touch(q.of); }          // a low wall with a roof on it is as high as it gets
  return made;
}

// Whatever has lost its hold comes down, and then what rested on that.
export function settleRoof(g) {
  for (const t of g.things) if (t.capped && !slabs(g).some(q => Math.hypot(q.x - t.x, q.z - t.z) < 0.8)) { delete t.tall; delete t.capped; g.touch(t); }
  const all = slabs(g); if (!all.length || g._settling) return; const up = new Set(); let more = true;
  while (more) { more = false; for (const t of all) if (!up.has(t) && steady(restsOn(g, t, 'stay', up))) { up.add(t); more = true; } }
  const gone = all.filter(t => !up.has(t)); if (!gone.length) return; g._settling = true; let some = false;
  for (const t of gone) { some = some || t.poles > 0; scatter(g, t); g.removeThing(t); } g._settling = false; if (some && Math.hypot(gone[0].x - g.p.x, gone[0].z - g.p.z) < 25) g.say('With nothing to hold it, that bit of roof comes down.', 'bad');
}
function scatter(g, t, x = t.x, z = t.z) { if (t.poles) g.drop('pole', t.poles, 0.2, undefined, x, z); const n = {}; for (const id of t.laid || []) n[id] = (n[id] || 0) + 1; for (const id in n) g.drop(id, n[id], 0.3, undefined, x, z); }

// ---------- what it keeps out ----------
const over = (g, x, z, pad = 0) => g.things.find(t => t.type === 'slab' && t.cover > 0 && Math.abs(t.x - x) < 0.95 && Math.abs(t.z - z) < 0.95 && covering(t, x, z, pad));
export const roofedBy = (g, x, z) => over(g, x, z) || null;
const share = t => (t.poles >= POLES ? t.cover / coversOf(t) : 0);
function sheds(t) { return share(t) ** 0.8 * Math.min(0.96, COVERS[t.skin].rain + Math.min(0.09, Math.hypot(t.su, t.sv) * 0.3)) * (t.vent ? 0.9 : 1); }
/** The square over a spot in the open, in the same words as any other roof, or null. Rain drives in from every side that has neither roof nor wall. */
export function slabQuality(g, x, z) {
  const t = over(g, x, z, 0.02); if (!t) return null; const walls = g.things.filter(q => q.type === 'wall' && q.done && Math.hypot(q.x - x, q.z - z) < 1.7); let open = 0;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + 0.2, dx = Math.sin(a), dz = Math.cos(a); if (over(g, x + dx * 0.8, z + dz * 0.8, 0.02)) continue;
    if (walls.some(q => { const c = Math.cos(q.rot), s = -Math.sin(q.rot), cross = dx * s - dz * c, px = q.x - x, pz = q.z - z; if (Math.abs(cross) < 1e-4) return false; const far = (px * s - pz * c) / cross; return far > 0 && far < 1.1 && Math.abs((px * dz - pz * dx) / cross) < 0.03 + (q.len || 1) / 2; })) continue; open += 1 / 8;
  }
  return { rain: sheds(t) * (1 - 0.3 * open), wind: 0.08 * share(t), warm: 1.2 * share(t), back: 0, head: planeAt(t, x, z) - g.world.height(x, z), name: 'Under the roof', thing: t };
}
/** The squares over a room, as one roof. share: how much of the room they cover. null if there are none. */
export function slabRoof(g, r) {
  const cells = [...r.tiles].map(k => k.split(',').map(n => +n + 0.5)), all = slabs(g).filter(t => Math.hypot(t.x - r.x, t.z - r.z) < r.w + r.d && cells.some(([x, z]) => covering(t, x, z))); if (!all.length) return null;
  return { type: 'slabs', slabs: all, x: r.x, z: r.z, w: r.w, d: r.d, base: all.reduce((n, t) => n + t.up, 0) / all.length - TALL, share: cells.reduce((n, [x, z]) => n + Math.max(0, ...all.filter(t => covering(t, x, z)).map(share)), 0) / cells.length, vent: all.some(t => t.vent) ? 1 : 0 };
}
// Under it, only the square right above keeps the rain off. Warm air goes up and out of whatever is still open.
export function slabRoom(g, r, x, z) { const t = over(g, x, z, 0.02), k = r.roof.share; return { rain: t ? sheds(t) : 0, warm: k * k * (r.roof.vent ? 0.93 : 1), head: t ? planeAt(t, x, z) - g.world.height(x, z) : 9 }; }
/** Its underside, for stoop.js. */
export const slabUnder = (t, x, z) => (t.poles && covering(t, x, z, 0.1) ? planeAt(t, x, z) - 0.05 : 99);

// ---------- building ----------
const WHERE = 9, unlaid = (g, at) => slabs(g).filter(t => !isLaid(t) && Math.hypot(t.x - at.x, t.z - at.z) < WHERE);
export function roofJob(g, at) {
  const list = unlaid(g, at); if (!list.length) return null; const mid = { x: list.reduce((n, t) => n + t.x, 0) / list.length, z: list.reduce((n, t) => n + t.z, 0) / list.length }, need = t => (t.poles < POLES ? ['pole'] : COVERS[t.skin].ids), here = t => need(t).find(id => onSite(g, mid, id) > 0);
  // Only what has something finished to rest on, begun squares first. Poles go all the way before the cover does.
  const ready = list.filter(t => t.poles > 0 || steady(restsOn(g, t, 'build'))), pool = ready.length ? ready : list, dist = t => Math.hypot(t.x - g.p.x, t.z - g.p.z);
  const t = pool.sort((a, b) => !!here(b) - !!here(a) || (b.poles > 0) - (a.poles > 0) || dist(a) - dist(b))[0], ids = need(t), id = here(t), left = {}; for (const q of list) { left.pole = (left.pole || 0) + POLES - q.poles; left[q.skin] = (left[q.skin] || 0) + coversOf(q) - q.cover; }
  const sk = 1.2 - g.body.skills.shelter * 0.05, pole = ids[0] === 'pole';
  return {
    label: 'Go on with the roof', time: (pole ? 4 : t.skin === 'bark' ? 1.6 : 3) * sk, met: 4.2, at: { x: t.x, z: t.z }, reach: 1.45, why: id ? null : `Needs ${ids.map(k => WORD[k][1]).join(' or ')} beside it`, store: t, pose: 'reach', sound: pole ? 'wood' : 'rustle', key: 'build',
    note: `Still to go: ${Object.entries(left).filter(q => q[1]).map(([k, n]) => `${many(k, n)}${k === 'boughs' ? ' or moss' : ''} (${Math.min(n, onSite(g, mid, k))} here)`).join(', ')}. Anything piled close by is used`,
    can: () => (t.gone ? 'That’s gone.' : ids.some(k => onSite(g, mid, k) > 0) ? null : `I’m out of ${ids.map(k => WORD[k][1]).join(' and ')}.`),
    done: () => {
      const k = ids.find(k => onSite(g, mid, k) > 0); if (!k || !fetch(g, mid, k)) return; g.gain('shelter', 0.03); if (pole) t.poles++; else { t.cover++; (t.laid ||= []).push(k); } g.touch(t); g._rooms = null;
      if (!isLaid(t)) return; const r = roomAt(g, t.x, t.z), full = r && r.roof && r.roof.slabs && r.roof.share >= 1;
      if (full && airless(r)) { const f = g.things.find(q => q.type === 'fire' && holds(r, q.x, q.z)); if (f) { const q = r.roof.slabs.reduce((a, b) => (Math.hypot(b.x - f.x, b.z - f.z) < Math.hypot(a.x - f.x, a.z - f.z) ? b : a)); q.vent = 1; g.touch(q); g._rooms = null; g.say(THINK.smokeGap, 'good'); } }
      if (!unlaid(g, t).length) { if (full) { g.say(THINK.roofed, 'good'); g.cheer('a roof', 14); } else g.say('That’s up. It’ll keep the worst of it off.', 'good'); g.first('roof', ''); }
    },
    again: () => { const j = roofJob(g, t); if (!j) return null; if (j.why) { g.say(`${j.why.replace('Needs', 'I need')}.`); return null; } return j; },
  };
}
// Every square joined to this one.
function joined(g, t) { const out = [t], all = slabs(g); for (const q of out) for (const o of all) if (!out.includes(o) && Math.hypot(o.x - q.x, o.z - q.z) < 1.25) out.push(o); return out; }
/** The lines that begin a roof, from the ground, a wall, a post or a boulder. */
export const roofEntries = (g, at, group) => Object.entries(COVERS).map(([skin, C]) => ({ in: group, label: C.name, time: 0, at, reach: 99, instant: true, done: () => g.emit('roofing', { skin, at: { x: at.x, z: at.z } }), note: skin === 'bark' ? 'Birch bark over poles. Sheds rain best, and burns best' : 'Poles, then boughs or moss. Rests on walls, posts or a boulder' }));
export function slabMenu(g, t, e, job) {
  const at = { x: t.x, z: t.z }, next = roofJob(g, t), all = joined(g, t), r = roomAt(g, t.x, t.z), begun = t.poles > 0; if (next) e.push(next);
  if (isLaid(t) && !t.vent) job('Open a smoke hole in it', 8, 3.8, () => { t.vent = 1; g.touch(t); g._rooms = null; g.say(THINK.smokeHole, 'good'); }, { reach: 1.5, sound: 'rustle', note: 'Lets the smoke out, and a little rain in' });
  if (t.vent) job('Cover the smoke hole', 4, 3.4, () => { t.vent = 0; g.touch(t); g._rooms = null; }, { reach: 1.5, sound: 'rustle', why: r && g.things.some(q => q.type === 'fire' && isLit(q.fire) && holds(r, q.x, q.z)) ? 'Not with a fire going under it' : null });
  e.push({ label: 'Add more roof from here', time: 0, at, reach: 99, instant: true, done: () => g.emit('roofing', { skin: t.skin, at }), note: 'One square at a time' });
  e.push({ label: 'Look it over', time: 0, at, reach: 4, done: () => g.say(!isLaid(t) ? (t.poles < POLES ? 'Only marked out so far.' : 'I can still see the sky through it.') : t.skin === 'bark' ? 'Bark, lapped like shingles. The rain runs right off.' : Math.hypot(t.su, t.sv) > 0.12 ? 'Thick, and it slopes enough for the rain to run off.' : 'It’s thick, but it’s flat. A long rain will find its way in.') });
  const down = list => () => { g._settling = true; for (const q of list) { scatter(g, q, at.x, at.z); g.removeThing(q); } g._settling = false; settleRoof(g); };
  job(begun ? 'Take this square down' : 'Forget this square', begun ? 1 + (t.poles + t.cover) * 0.6 : 0.2, 4, down([t]), { reach: 1.5, sound: 'wood', in: 'Take down', note: begun ? 'I get the poles and the cover back' : undefined });
  if (all.length > 1) job('Take the whole roof down', 1 + all.reduce((n, q) => n + q.poles + q.cover, 0) * 0.5, 4.2, down(all), { reach: 1.8, sound: 'wood', in: 'Take down', note: 'The walls stay' });
  return { title: COVERS[t.skin].name, entries: e, target: t };
}

// ---------- with the mouse ----------
export class Roofing extends Placing {
  // recipe: { skin }. at: where to begin.
  constructor(view, game, recipe, line, at) {
    super(view, game, { key: 'slab', name: 'roof', skin: recipe.skin || 'boughs' }, line, at, true); this.faint = 0.45; this.placed = []; this.turned = Math.round(view.yaw / Q) * Q; this.tell();
  }
  tell() {
    const own = this.piece && this.over(), n = this.placed.length, C = COVERS[this.recipe.skin], a = own ? 'Click to take this square back' : this.why || C.name, b = own ? `${n} marked. Esc when done, and I’ll start building` : `Takes ${many('pole', POLES)} and ${many(this.recipe.skin, C.n)}${this.recipe.skin === 'boughs' ? ' or moss' : ''}. Click to mark it, R turns it, hold Alt to place it freely${n ? `. ${n} marked, Esc to start building` : ''}`; this.line.hidden = !this.open;
    if (this.said === a + b) return; this.said = a + b; this.line.classList.toggle('bad', !!this.why && !own); this.line.replaceChildren(a, Object.assign(document.createElement('small'), { textContent: b }));
  }
  look() {
    let p = this.start; if (this.pointer) { const q = this.view.ground(this.pointer.x, this.pointer.y), k = 1.7 / this.view.back.y; p = q && { x: q.x + this.view.back.x * k, z: q.z + this.view.back.z * k }; } if (!p) return;          // he points at the roof, not at the ground under it
    this.piece = fitSlab(this.game, spotFor(this.game, p.x, p.z, this.turned, this.free), this.recipe.skin); this.why = slabWhy(this.game, this.piece); this.aim = this.piece; this.tell();
  }
  turn() { if (!this.open) return false; this.turned += this.free ? Math.PI / 12 : Q; this.look(); return true; }
  loose(on) { if (this.free === on) return; this.free = on; if (!on) this.turned = Math.round(this.turned / Q) * Q; this.look(); }
  over() { const t = this.piece; return this.placed.find(q => !q.gone && !q.poles && Math.hypot(q.x - t.x, q.z - t.z) < 0.4); }
  click(x, y) {
    this.pointer = { x, y }; this.look(); const g = this.game, own = this.over();
    if (own) { g.removeThing(own); settleRoof(g); this.placed = this.placed.filter(t => !t.gone); } else if (this.why) return g.say(`${this.why}.`); else this.placed.push(markSlab(g, this.piece));
    this.said = null; this.look();
  }
  close() {
    const was = this.open, list = (this.placed || []).filter(t => !t.gone && !t.poles), g = this.game; super.close(); this.placed = []; if (!was || !list.length || g.over || g.asleep) return;
    const t = list[0]; g.order({ label: 'Measure up for the roof', time: 0.3 + list.length * 0.08, met: 2.6, at: { x: t.x, z: t.z }, reach: 1.6, pose: 'reach', sound: 'wood', done: () => { const j = !g.queue.length && roofJob(g, t); if (j && !j.why) g.queue.push(j); else if (j) g.say(`${j.why.replace('Needs', 'I need')}.`); } });
  }
  breaks() { return []; }
  model() { this.group.add(this.pale({ ...this.piece, poles: POLES, cover: coversOf(this.piece), x: this.aim.x, z: this.aim.z, rot: 0 })); }
  glide(dt) {
    const p = this.piece, key = [p.way, p.su.toFixed(2), p.sv.toFixed(2), (p.up - this.game.world.height(p.x, p.z)).toFixed(2)].join(); if (key !== this.drawn) { this.drawn = key; this.empty(); if (this.now) this.model(); }
    if (!this.now) { this.now = { x: p.x, z: p.z, rot: p.rot }; this.model(); }
    const n = this.now, far = Math.hypot(p.x - n.x, p.z - n.z) > 6, k = 1 - Math.exp(-dt * 26), u = this.floor.material.uniforms; n.x += (p.x - n.x) * (far ? 1 : k); n.z += (p.z - n.z) * (far ? 1 : k); const d = mod(p.rot - n.rot + Math.PI, 2 * Math.PI) - Math.PI; n.rot += d * k;
    this.group.position.set(n.x, this.game.world.height(p.x, p.z), n.z); this.group.rotation.y = n.rot; u.uBox.value.set(n.x, n.z, 0.5, 0.5); u.uTurn.value.set(Math.cos(n.rot), Math.sin(n.rot)); this.lay(p.x, p.z); this.calm([p.x.toFixed(1), p.z.toFixed(1)].join());
  }
}
