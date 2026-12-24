// What else lives here: tracks, small game, scavengers, and once in a long while something large.
// g.beasts is the saved state. Everything that is alive now is in g.beasts.list, each { id, kind, x, z, dir, state }.
// Small game has fixed homes that follow from the land, so tracks, snares and the animals themselves all tell the same story.
import { remember } from './journal.js';
import { CHUNK, KINDS } from './world.js';
import { ITEMS } from './items.js';
import { THINK } from './voice.js';
import { foodSafe } from './food.js';
import { compass } from './shelter.js';
import { hash2, rng, clamp, lerp, smooth } from './rng.js';

export const newBeasts = () => ({ list: [], tracks: [], next: 1 });
const R = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), way = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), bend = a => Math.atan2(Math.sin(a), Math.cos(a));

// ear: how far off it notices him walking. keen: how fast that turns into fright. tight: how near he must come before it goes in any case.
// go, run: metres a second. step: metres between two sets of prints. size: how easy it is to hit.
export const BEASTS = {
  hare:      { name: 'Snowshoe hare', ear: 16, keen: 0.62, tight: 3, go: 1.1, run: 7, step: 1.1, size: 0.9, eats: 'the willow and birch shoots' },
  squirrel:  { name: 'Red squirrel', ear: 12, keen: 0.6, tight: 3.2, go: 2, run: 4.6, step: 0.8, size: 0.5 },
  grouse:    { name: 'Spruce grouse', ear: 9, keen: 0.3, tight: 1.5, go: 0.45, run: 8.5, step: 0.6, size: 1.1 },
  jay:       { name: 'Gray jay', ear: 3, keen: 1, tight: 2, go: 6, run: 8, step: 9, size: 0.35 },
  fox:       { name: 'Red fox', ear: 20, keen: 0.55, tight: 7, go: 1.9, run: 8, step: 1.2, size: 0.9 },
  marten:    { name: 'Marten', ear: 12, keen: 0.5, tight: 4, go: 1.8, run: 6, step: 0.9, size: 0.5 },
  wolverine: { name: 'Wolverine', ear: 12, keen: 0.35, tight: 5, go: 1.6, run: 5.5, step: 1.1, size: 1 },
  moose:     { name: 'Bull moose', ear: 26, keen: 0.2, tight: 9, go: 0.85, run: 7, step: 1.7, size: 2.4 },
};
export const SORTS = Object.keys(BEASTS);         // a set of prints is kept as [sort, x, z, way, time, rain so far, whose, blood]
const PREY = { hare: 0.36, squirrel: 0.36, grouse: 0.11 }, MOST_TRACKS = 700, DAY = 1440;

// ---------- where small game lives ----------
// One square of land holds at most one home of each kind. Where it is follows from the seed and from what grows there.
export function home(g, kind, cx, cz) {
  const all = g._homes || (g._homes = new Map()), id = `${kind[0]}${cx},${cz}`; if (all.has(id)) return all.get(id);
  const w = g.world, n = kind.charCodeAt(0) * 13; let best = null;
  if (hash2(cx, cz, w.seed + 6100 + n) < PREY[kind]) {
    const r = rng(Math.floor(hash2(cx, cz, w.seed + 6200 + n) * 4294967296)), list = w.chunk(cx, cz).objects, near = (x, z, d, ...k) => list.reduce((s, o) => s + (k.includes(o.kind) && Math.hypot(o.x - x, o.z - z) < d ? 1 : 0), 0);
    for (let i = 0; i < 9; i++) {
      let x = (cx + 0.1 + 0.8 * r()) * CHUNK, z = (cz + 0.1 + 0.8 * r()) * CHUNK, fit;
      if (w.bank(x, z) < 3) continue;
      if (kind === 'hare') fit = near(x, z, 6, 'blueberry', 'dwarf', 'willow', 'sapling') * 0.13 + w.trail(x, z) * 0.5 - w.open(x, z) * 0.35;
      else if (kind === 'squirrel') fit = near(x, z, 7, 'spruce') * 0.13;
      else fit = near(x, z, 7, 'spruce', 'sapling') * 0.09 + near(x, z, 9, 'blueberry', 'dwarf') * 0.08 - w.open(x, z) * 0.3;
      if (fit > 0.36 && (!best || fit > best.fit)) best = { id, kind, x, z, fit };
    }
  }
  if (all.size > 4000) all.clear();
  all.set(id, best); return best;
}
function* homes(g, x, z, r, kind) { for (let cx = Math.floor((x - r) / CHUNK); cx <= Math.floor((x + r) / CHUNK); cx++) for (let cz = Math.floor((z - r) / CHUNK); cz <= Math.floor((z + r) / CHUNK); cz++) for (const k of kind ? [kind] : Object.keys(PREY)) { const h = home(g, k, cx, cz); if (h && Math.hypot(h.x - x, h.z - z) < r) yield h; } }
const lives = (g, h) => !((g.beasts.gone || {})[h.id] > g.t);
// How much hares use a place, 0 to 1. Hunted out, it falls to nothing and stays there for about two weeks.
export function hareUse(g, x, z) { let u = 0; for (const h of homes(g, x, z, 20, 'hare')) if (lives(g, h)) u = Math.max(u, 1 - smooth(8, 20, Math.hypot(h.x - x, h.z - z))); return u; }
function thin(g, id) { (g.beasts.gone || (g.beasts.gone = {}))[id] = g.t + R(10, 17) * DAY; }
// A snare can only catch what lives nearby, and catching it empties the place.
function caught(g, t) {
  let best = null; for (const h of homes(g, t.x, t.z, 34, t.caught)) if (lives(g, h) && (!best || far(h, t) < far(best, t))) best = h;
  if (best) { thin(g, best.id); t.counted = true; g.beasts.list = g.beasts.list.filter(a => a.home !== best.id); } else if (Math.random() < 0.6) { t.n = 0; t.caught = null; g.touch(t); } else t.counted = true;
}

// ---------- tracks ----------
export function track(g, a, blood = 0, t = g.t, x = a.x, z = a.z, dir = a.dir) {
  const b = g.beasts, r = v => Math.round(v * 100) / 100;
  b.tracks.push([SORTS.indexOf(a.kind), r(x), r(z), r(dir), r(t), r(b.wash || 0), a.id, blood]);
  if (b.tracks.length > MOST_TRACKS) b.tracks.splice(0, 60);
}
const ground = new WeakMap();
// How well the ground takes a print: snow and mud hold it, moss hardly does.
function holds(g, q) {
  if (g.season && g.season.snow > 0.015) return 1;
  let v = ground.get(q); if (v === undefined) { const w = g.world, d = w.bank(q[1], q[2]); ground.set(q, v = d < 0 ? 0 : d < 3.5 ? 0.85 : w.trail(q[1], q[2]) > 0.2 ? 0.6 : w.damp(q[1], q[2]) > 0.6 ? 0.5 : 0.32); }
  return v;
}
// How clear one set of prints still is, 0 to 1. Days wear them down, rain and fresh snow faster.
export function clear(g, q) {
  const age = Math.max(0, g.t - q[4]) / DAY, washed = Math.max(0, (g.beasts.wash || 0) - q[5]), big = q[0] === 7 ? 1.5 : 1;
  return Math.min(1, (q[7] ? Math.max(0.75, holds(g, q)) : holds(g, q) * big)) * Math.exp(-age / (q[7] ? 1.2 : 1.7 * big) - washed * (q[7] ? 1.6 : 1));
}
// A line of prints walked while nobody was looking, from one place to another.
function lay(g, a, from, to, t0, t1, gap = BEASTS[a.kind].step) {
  const d = far(from, to), n = Math.min(26, Math.max(2, Math.round(d / Math.max(gap, d / 26)))), s = R(9), wide = Math.min(3, d * 0.12); let px = from.x, pz = from.z;
  for (let i = 1; i <= n; i++) { const u = i / n, o = Math.sin(u * 7 + s) * wide * Math.sin(Math.PI * u), k = way(from, to), x = lerp(from.x, to.x, u) + Math.cos(k) * o, z = lerp(from.z, to.z, u) - Math.sin(k) * o; if (g.world.bank(x, z) > 0) track(g, a, 0, lerp(t0, t1, u), x, z, Math.atan2(x - px, z - pz)); px = x; pz = z; }
}
// What the animals of one home did in the last night and day, written on the ground the first time he comes that way.
function runs(g, h) {
  const b = g.beasts, laid = b.laid || (b.laid = {}), day = Math.floor((g.t - 345) / DAY); if (laid[h.id] === day) return; laid[h.id] = day;
  const r = R(6.3), me = { kind: h.kind, id: b.next++ }, out = { x: h.x + Math.sin(r) * R(6, 12), z: h.z + Math.cos(r) * R(6, 12) }, t = g.t - R(0.5, h.kind === 'hare' ? 13 : 7) * 60;
  if (h.kind === 'squirrel') lay(g, me, h, { x: h.x + Math.sin(r) * 5, z: h.z + Math.cos(r) * 5 }, t, t + 1);
  else { lay(g, me, h, out, t, t + 20); const q = r + R(1.5, 3); lay(g, me, out, { x: out.x + Math.sin(q) * R(5, 10), z: out.z + Math.cos(q) * R(5, 10) }, t + 25, t + 40); }
}

// ---------- what he can see and hear ----------
// The picture sets g.sees, from the same map that draws his view. Without a picture, a rougher guess does.
export function sees(g, x, z) {
  if (g.sees) return g.sees(x, z);
  const p = g.p, d = Math.hypot(x - p.x, z - p.z), off = Math.abs(bend(Math.atan2(x - p.x, z - p.z) - p.dir)), reach = lerp(9, 58, g.env.light);
  if (g.asleep || d > reach) return 0; if (d < 4) return 1;
  return (off < 1 ? 1 : off < 1.75 ? 0.6 : 0) * Math.exp(-d * 0.03) * (1 - smooth(reach * 0.5, reach, d));
}
const cry = (g, what, a) => g.emit('beast', { what, kind: a.kind, x: a.x, z: a.z, d: far(a, g.p) });
// How much noise he makes: standing still almost none, creeping a little, running or chopping a great deal.
export function noise(g) {
  if (g.asleep || g.lying) return 0.02;
  const job = g.current && g.current.phase === 'work' && g.current;
  const n = g.moving ? (g.current && g.current.creep ? 0.22 : g.moving < 1.9 ? 0.85 : g.moving < 3 ? 1.5 : 2.6) : job ? { chop: 2.6, saw: 1.6, stone: 1.6, wood: 1.2, snap: 1.2 }[job.sound] || 0.4 : 0.05;
  const w = g.env.weather;
  return n * (1 - 0.45 * smooth(0, 0.6, w.rain) - 0.25 * smooth(3, 10, w.wind)) * (g.moving && g.fuel.fine < 0.2 ? 1.15 : 1);
}
// His scent goes with the wind.
function scent(g, a, d) { const w = g.env.weather, k = ((a.x - g.p.x) * Math.sin(w.from || 0) + (a.z - g.p.z) * Math.cos(w.from || 0)) / (d || 1); return Math.max(0, k) * smooth(0.5, 4, w.wind); }
const lines = { hare: 'sawHare', squirrel: 'sawSquirrel', grouse: 'sawGrouse', jay: 'sawJay', fox: 'sawFox', marten: 'sawMarten', wolverine: 'sawWolverine' };
function spot(g, a) { if (a.spotted) return; a.spotted = true; if (lines[a.kind] && !g.asleep) g.mull('saw ' + a.kind, a.kind === 'hare' || a.kind === 'grouse' ? 3 : 8, THINK[lines[a.kind]]); }

// ---------- moving about, in real seconds, so that a hare runs at a hare's speed whatever the clock is doing ----------
function newOne(g, kind, x, z, more = {}) { const a = { id: g.beasts.next++, kind, x, z, dir: R(6.3), up: 0, state: 'feed', wait: R(1, 4), alarm: 0, gone: 0, speed: 0, ...more }; g.beasts.list.push(a); return a; }
const drop = (g, a) => { g.beasts.list = g.beasts.list.filter(o => o !== a); };
// Go toward a heading. Trees and water are walked round.
function step(g, a, dir, speed, dt) {
  const w = g.world, K = BEASTS[a.kind], turn = bend(dir - a.dir), fly = a.up > 0.3; a.dir += turn * Math.min(1, dt * (speed > 3 ? 7 : 5)); a.speed = speed;
  let x = a.x + Math.sin(a.dir) * speed * dt, z = a.z + Math.cos(a.dir) * speed * dt;
  if (!fly) {
    for (const o of w.near(x, z, 1.4)) { const s = KINDS[o.kind].solid; if (!s) continue; const r = s * o.scale + (a.kind === 'moose' ? 0.45 : 0.12), dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1; if (d < r) { x = o.x + dx / d * r; z = o.z + dz / d * r; a.dir += dt * 5 * (dx * Math.cos(a.dir) - dz * Math.sin(a.dir) > 0 ? 1 : -1); } }
    if (w.bank(x, z) < (a.kind === 'moose' ? -1.6 : -0.1)) { a.to = null; a.dir += dt * 9; a.bounce = (a.bounce || 0) + dt; if (a.bounce < 2) return; } else a.bounce = 0;      // stuck on a gravel bar, it swims
  }
  a.x = x; a.z = z; a.trod = (a.trod || 0) + speed * dt;
  const every = K.step * (speed > 3 && a.kind !== 'moose' ? 2 : 1);
  if (a.trod > every && !fly) { a.trod = 0; if (a.kind !== 'jay') track(g, a, a.bleeds ? 1 : 0); }
}
function flee(g, a, from = g.p) {
  const K = BEASTS[a.kind]; a.to = null; a.stay = 0;
  if (a.kind === 'squirrel') { let t = null; for (const o of g.world.near(a.x, a.z, 9)) if (KINDS[o.kind].tree && o.kind !== 'sapling' && (!t || far(o, a) + (far(o, from) < far(a, from) ? 4 : 0) < far(t, a))) t = o; if (t) { a.tree = { x: t.x, z: t.z, r: KINDS[t.kind].solid * t.scale * 0.8 }; a.state = 'climb'; return; } }
  a.state = 'flee'; a.gone++; a.dir = way(from, a) + R(-0.5, 0.5); a.left = { hare: R(20, 38), grouse: R(16, 32), jay: R(18, 26) }[a.kind] || R(35, 50); a.weave = R(6);
  if (K.ear && far(a, g.p) < 20 && !g.asleep) { spot(g, a); }
  if (a.kind === 'grouse' || a.kind === 'jay') { a.air = 0; a.span = a.left; a.top = a.kind === 'jay' ? R(4, 6) : R(1.8, 3.4); }
  if (a.kind === 'grouse') { cry(g, 'flush', a); if (far(a, g.p) < 14) { g.body.fear = Math.min(100, g.body.fear + 3); g.mull('flush', 6, THINK.flush); } }
  if (a.kind === 'hare') { cry(g, 'thump', a); }
}
function frighten(g, a, dt, d) {
  const K = BEASTS[a.kind], n = noise(g), still = a.kind === 'hare' && a.state === 'sit' ? 0.6 : 1;
  const up = n * K.keen * still * smooth(K.ear * 1.3, K.ear * 0.2, d) + scent(g, a, d) * 0.12 * smooth(K.ear * 1.4, 3, d) + (g.asleep ? 0 : 3 * smooth(K.tight, K.tight * 0.45, d));
  a.alarm = clamp((a.alarm || 0) + (up - 0.035) * dt, 0, 1.5); return a.alarm;
}
function prey(g, a, dt, d) {
  const K = BEASTS[a.kind], h = a.home0;
  if (a.dies !== undefined && (a.dies -= dt) <= 0) return fall(g, a);
  if (a.state === 'flee') {
    a.left -= K.run * dt; const zig = a.kind === 'hare' ? Math.sin(a.weave += dt * 4.4) * 0.75 : Math.sin(a.weave += dt) * 0.2, on = a.kind === 'hare' ? K.run * (a.bleeds ? 0.75 : 1) : K.run;
    if (a.kind === 'grouse') { a.air += on * dt; const u = clamp(a.air / a.span, 0, 1); a.up = a.top * Math.sin(Math.PI * Math.min(1, Math.pow(u, 0.6))) + 0.01; }
    a.heading ??= a.dir; step(g, a, a.heading + zig * 0.6, on, dt);
    if (a.left <= 0) { a.heading = undefined; a.up = 0; a.state = 'still'; a.alarm = 0.55; a.wait = R(6, 14); a.speed = 0; if (a.kind === 'grouse') a.spotted = false; else if (d > 24) a.spotted = sees(g, a.x, a.z) > 0.5; }
    return;
  }
  if (a.state === 'climb') {
    const t = a.tree, to = way(a, t), q = Math.hypot(a.x - t.x, a.z - t.z);
    if (q > t.r + 0.25) { step(g, a, to, K.run, dt); return; }
    a.dir = to; a.up = Math.min(a.high ??= R(3.2, 4.8), a.up + 2.8 * dt); a.speed = a.up < a.high ? 2.8 : 0; a.alarm = Math.min(a.alarm, 0.95);
    if (a.up >= a.high) { a.state = 'tree'; a.wait = R(25, 60); a.high = undefined; } return;
  }
  if (a.state === 'hide') { a.up += 2.6 * dt; a.speed = 2.6; if (a.up > 7) { (g.beasts.shy ||= {})[a.home] = g.t + R(120, 300); drop(g, a); } return; }
  frighten(g, a, dt, d);
  if (a.state === 'tree') {                                    // out of reach, and telling the whole wood about him
    a.speed = 0; if (d < 16 && (a.scold = (a.scold ?? 0.4) - dt) < 0) { a.scold = R(2.5, 7); cry(g, 'scold', a); if (!g.asleep) { spot(g, a); g.mull('scold', 9, THINK.scold); } for (const o of g.beasts.list) if (o !== a && far(o, a) < 22 && PREY[o.kind]) o.alarm = Math.min(0.8, (o.alarm || 0) + 0.12); }
    if (d > 15 || noise(g) < 0.1) a.wait -= dt; if (a.wait < 0) { a.up = Math.max(0, a.up - 1.8 * dt); a.speed = 1.8; if (!a.up) { a.state = 'feed'; a.alarm = 0; a.wait = 1; } } return;
  }
  if (a.alarm > 1) return flee(g, a);
  a.speed = 0;
  if (a.alarm > 0.3) { if (a.state !== 'sit') a.state = 'still'; a.to = null; return; }        // not moving is how most of them stay alive
  if (a.state === 'still' && a.alarm < 0.12) { a.state = 'feed'; a.wait = R(1, 3); }
  const hour = g.hour, rests = a.kind === 'hare' && hour > 8.5 && hour < 18.5 && !(g.season.snow > 0.05 && a.alarm);
  if (rests && a.state === 'feed' && far(a, h) < 1.2) { a.state = 'sit'; return; } if (a.state === 'sit') { if (!rests) a.state = 'feed'; return; }
  if ((a.wait -= dt) > 0) return;
  if (!a.to) { const w = R(6.3), r = rests ? 0 : R(1, a.kind === 'grouse' ? 5 : 8); a.to = { x: h.x + Math.sin(w) * r, z: h.z + Math.cos(w) * r }; }
  if (far(a, a.to) < 0.5) { a.to = null; a.wait = a.kind === 'squirrel' ? R(0.5, 3) : R(2.5, 9); return; }
  step(g, a, way(a, a.to), K.go, dt); if ((a.walked = (a.walked || 0) + dt) > (a.kind === 'grouse' ? 4 : 1.3)) { a.walked = 0; a.wait = R(0.5, 2.6); }
}

// Something killed lies where it fell.
function fall(g, a) {
  drop(g, a); if (a.home) thin(g, a.home); if (!ITEMS[a.kind]) return;
  g.drop(a.kind, 1, 0, undefined, a.x, a.z); if (a.stuck) g.drop('arrow', 1, 0, undefined, a.x, a.z);
  g.beasts.down = [...(g.beasts.down || []).slice(-4), { x: a.x, z: a.z, t: g.t, kind: a.kind }];
}

// ---------- thieves ----------
const SMELL = { guts: 2, hare: 1, squirrel: 0.5, grouse: 0.8, fish: 1.2, meat: 1, fillet: 1, fat: 0.7, cooked: 0.6, cookfish: 0.7, hide: 0.3, scraped: 0.2, bone: 0.1, drymeat: 0.15, dryfish: 0.2, pemmican: 0.12, trailmix: 0.08, berries: 0.04 };
const reeks = id => SMELL[id] ?? (ITEMS[id] && ITEMS[id].kcal ? 0.15 : 0), CARRY = { jay: 1, fox: 3, marten: 2, wolverine: 9 };
// How strongly one place smells of food, and how much of it a thief could get at.
export function smell(g, t, climbs = false) {
  let s = 0; if (t.type === 'carcass') s = 6 + t.left * 3; else if (t.type === 'trap') s = t.n > 0 && t.caught !== 'fish' ? 1.5 : 0; else if (t.items) for (const i of t.items) s += i.n * reeks(i.id) * (1 + (i.age || 0));
  if (!s) return 0; const safe = t.type === 'trap' || t.type === 'carcass' ? 0 : foodSafe(g, t); return s * (1 - (climbs ? safe * 0.6 : safe));
}
const day0 = g => Math.floor((g.t - 720) / DAY);                       // one night counts as one
// Never the whole store: at most two things or a third of what there was, however many come by in one night.
function room(g) { const b = g.beasts, d = day0(g); if (!b.raid || b.raid.day !== d) { let had = 0; for (const t of g.things) if (t.items) for (const i of t.items) if (reeks(i.id) > 0.05) had += i.n; b.raid = { day: d, had, taken: 0 }; } return Math.max(2, Math.floor(b.raid.had / 3)) - b.raid.taken; }
function rob(g, t, kind) {
  const b = g.beasts; let n = Math.min(CARRY[kind], room(g)), what = null, took = 0; if (t.gone || n <= 0) return null;
  if (t.type === 'trap') { if (!t.n) return null; what = t.caught; t.n = 0; t.caught = null; t.robbed = true; took = 1; g.touch(t); }
  else if (t.type === 'carcass') { t.eaten = (t.eaten || 0) + CARRY[kind]; return { what: 'meat', n: CARRY[kind] }; }
  else {
    while (n > 0) { const s = (t.items || []).filter(i => i.n > 0 && reeks(i.id) > 0.05 && (kind !== 'jay' || !['hare', 'fish', 'grouse', 'hide'].includes(i.id))).sort((x, y) => reeks(y.id) - reeks(x.id))[0]; if (!s) break; const k = Math.min(n, ['hare', 'fish', 'grouse', 'hide'].includes(s.id) ? 1 : s.n); s.n -= k; n -= ['hare', 'fish'].includes(s.id) ? 9 : k; took += k; what ||= s.id; }
    if (!took) return null; t.items = t.items.filter(i => i.n > 0); if (t.items.length || t.type !== 'pile') g.touch(t); else g.removeThing(t); g.emit('pack');
  }
  b.raid.taken += took;
  if (kind !== 'jay') { for (let i = 0; i < 3; i++) track(g, { kind, id: b.next }, 2, g.t, t.x + R(-1.1, 1.1), t.z + R(-1.1, 1.1), R(6.3)); b.raids = [...(b.raids || []).slice(-9), { x: t.x, z: t.z, t: g.t, by: kind, what }]; }
  return { what, n: took };
}
// While he is away or asleep it all happens without him, and only the prints are left to tell of it.
function unseen(g, t, kind) {
  const b = g.beasts, w = R(6.3), me = { kind, id: b.next++ }, from = { x: t.x + Math.sin(w) * 22, z: t.z + Math.cos(w) * 22 }, q = w + R(1.5, 4), to = { x: t.x + Math.sin(q) * 22, z: t.z + Math.cos(q) * 22 };
  if (kind !== 'jay') { lay(g, me, from, t, g.t - 6, g.t - 3); lay(g, me, t, to, g.t - 1, g.t); } return rob(g, t, kind);
}
function thief(g, a, dt, d) {
  const K = BEASTS[a.kind], t = g.things.find(o => o.id === a.after), bird = a.kind === 'jay', w = g.world;
  if (a.dies !== undefined && (a.dies -= dt) <= 0) return fall(g, a);
  if (a.state === 'flee') { a.left -= K.run * dt; if (bird) a.up = Math.min(a.top, a.up + 2.5 * dt); a.heading ??= a.dir; step(g, a, a.heading, K.run, dt); if (a.left < 0 && (d > 40 || sees(g, a.x, a.z) < 0.15 || bird)) drop(g, a); return; }
  frighten(g, a, dt, d); if (a.alarm > 1) return flee(g, a);
  if (!t || t.gone) return flee(g, a, { x: a.x - Math.sin(a.dir), z: a.z - Math.cos(a.dir) });
  if (a.state === 'perch') { a.speed = 0; if ((a.call = (a.call ?? 1) - dt) < 0) { a.call = R(4, 10); cry(g, 'jay', a); if (d < 25 && sees(g, a.x, a.z) > 0.3) spot(g, a); } if ((a.wait -= dt) < 0) a.state = 'come'; return; }
  const q = far(a, t), warm = !bird && g.things.some(o => o.type === 'fire' && o.fire.heat > 1 && far(o, t) < 8), shy = !bird && (warm || (!g.asleep && far(g.p, t) < K.tight + 2));
  if (a.state === 'come') {
    if (shy && q < 13) { a.speed = 0; a.dir += bend(way(a, t) - a.dir) * Math.min(1, dt * 3); if ((a.stay = (a.stay || 0) + dt) > 40) flee(g, a, t); return; }       // sits at the edge of the light, thinks about it, and goes
    if (q < (bird ? 0.35 : 0.9)) { a.state = 'take'; a.wait = bird ? 1.4 : R(3, 6); a.speed = 0; a.up = 0; return; }
    if (bird) a.up = clamp(a.up + (Math.min(4, q * 0.45) - a.up) * dt * 2.2, 0, 6); step(g, a, way(a, t), bird ? K.go * smooth(0, 3, q + 0.4) + 0.4 : q < 6 ? K.go * 0.6 : K.go, dt); return;
  }
  if (a.state === 'take') { a.speed = 0; if ((a.wait -= dt) > 0) return; const got = rob(g, t, a.kind); if (got && !g.asleep && sees(g, a.x, a.z) > 0.4) { spot(g, a); g.mull('stole ' + a.kind, 1, bird ? THINK.jayStole : THINK.stole); const r = g.beasts.raids; if (r && r.length && !bird) r.at(-1).told = true; } flee(g, a, t); }
}
// One look round every five minutes of game time: who smells what, and does it dare.
function prowl(g) {
  const b = g.beasts, L = g.env.light, dark = L < 0.25, dusk = !dark && L < 0.7, h = 5 / 60, spots = b.spots = (b.spots || []).filter(s => g.t - s.t < 2 * DAY && (b.wash || 0) - s.w < 1);
  const near = b.list.filter(a => CARRY[a.kind]).length, places = [];
  for (const t of g.things) { const s = smell(g, t), up = t.items ? smell(g, t, true) : s; if (up > 0.1) places.push([t, s + spots.reduce((k, q) => k + (far(q, t) < 25 ? 0.8 : 0), 0), up]); }
  for (const [t, s, up] of places) {
    const S = 1 - Math.exp(-s / 4), U = 1 - Math.exp(-up / 4), warm = g.things.some(o => o.type === 'fire' && o.fire.heat > 1 && far(o, t) < 9), d = far(g.p, t), guard = (warm ? 0.2 : 1) * (d < 9 ? (g.asleep ? 0.75 : 0.25) : d < 25 && !g.asleep ? 0.6 : 1);
    const rate = { fox: S * (dark ? 0.14 : dusk ? 0.06 : 0.01) * guard, marten: U * (dark ? 0.055 : 0.006) * guard, wolverine: s > 30 ? (dark ? 0.03 : 0.008) * guard : 0, jay: L > 0.35 && g.env.weather.rain < 0.3 && t.type !== 'trap' && s > 0.4 ? S * 0.3 : 0 };
    for (const k in rate) {
      if (Math.random() > rate[k] * h || near > 1 || t.gone || (room(g) <= 0 && t.type !== 'carcass')) continue;
      if (k === 'jay' && (b.jays = b.jays && b.jays.day === g.day ? b.jays : { day: g.day, n: 0 }).n++ > 3) continue;
      // Asleep beside it, he may hear the thief at work.
      if (g.asleep && d < 9 && k !== 'jay' && Math.random() < 0.3) { const w = R(6.3), a = newOne(g, k, t.x + Math.sin(w), t.z + Math.cos(w), { state: 'take', wait: 4, after: t.id, alarm: 0.5 }); g.wake(THINK.thief); cry(g, 'rustle', a); g.body.fear = Math.min(100, g.body.fear + 6); return; }
      if (d > 55 || g.asleep) { unseen(g, t, k); continue; }
      const c = edge(g, t, k === 'jay' ? 14 : 30, k === 'jay' ? 22 : 42); if (!c) continue;
      newOne(g, k, c.x, c.z, k === 'jay' ? { state: 'perch', up: 4, wait: R(6, 16), after: t.id, spotted: false } : { state: 'come', after: t.id }); return;
    }
  }
}
// A spot at the edge of things, out of his sight.
function edge(g, t, lo, hi) { for (let i = 0; i < 14; i++) { const w = R(6.3), r = R(lo, hi), x = t.x + Math.sin(w) * r, z = t.z + Math.cos(w) * r; if (g.world.bank(x, z) > 1 && sees(g, x, z) < 0.2 && Math.hypot(x - g.p.x, z - g.p.z) > lo * 0.7) return { x, z }; } return null; }
export function spill(g, x, z) { const b = g.beasts; b.spots = [...(b.spots || []).slice(-11), { x, z, t: g.t, w: b.wash || 0 }]; for (let i = 0; i < 3; i++) track(g, { kind: 'hare', id: 0 }, 2, g.t, x + R(-0.5, 0.5), z + R(-0.5, 0.5), R(6.3)); }

// ---------- the moose ----------
// b.moose: where it is, how many days it stays, and what he has done to it. It keeps its place while he is far away.
function shore(g, x, z, lo, hi) { let best = null; for (let i = 0; i < 60; i++) { const w = R(6.3), r = R(lo, hi), q = { x: x + Math.sin(w) * r, z: z + Math.cos(w) * r }, d = g.world.bank(q.x, q.z); if (d > 0.5 && d < 7) return q; if (d > 0 && (!best || d < best.d)) best = { ...q, d }; } return best; }
function mooseDay(g, dt) {
  const b = g.beasts, M = b.moose;
  if (!M) {
    if (g.t < 3.2 * DAY || g.t < (b.noMoose || 0) || Math.random() > dt / DAY * 0.09) return;
    const at = shore(g, g.p.x, g.p.z, 60, 130); if (!at || g.world.bank(at.x, at.z) > 60) return;
    b.moose = { id: b.next++, x: at.x, z: at.z, since: g.t, ends: g.t + R(3, 5) * DAY, wound: 0, blood: 1, next: g.t + R(30, 300) }; return;
  }
  if (M.wound) {                                               // hurt: it bleeds, or it closes up
    M.blood -= M.wound * 0.17 * dt / 60; if (M.wound < 0.85) M.wound = Math.max(0, M.wound - 0.035 * dt / 60);
    if (M.blood <= 0) { const live = b.list.find(a => a.kind === 'moose'); if (live && live.state === 'flee') return; b.list = b.list.filter(a => a.kind !== 'moose'); b.moose = null; b.noMoose = g.t + 25 * DAY; b.down = [...(b.down || []).slice(-4), { x: M.x, z: M.z, t: g.t, kind: 'moose' }]; g.addThing({ type: 'carcass', kind: 'moose', x: M.x, z: M.z, rot: M.dir || 0, left: 8, meat: 60 }); return; }
    if (!M.wound) M.ends = Math.min(M.ends, g.t + 300);
  }
  const live = b.list.some(a => a.kind === 'moose');
  if (g.t > M.ends && !live) { b.moose = null; b.noMoose = g.t + R(12, 25) * DAY; return; }
  if (g.t < M.next || live) return;
  M.next = g.t + R(120, 330); const hour = g.hour, evening = hour > 18.5 && hour < 22.5, d = far(M, g.p), stage = (g.t - M.since) / DAY;
  if (!M.wound) {                                              // it wanders from willow to willow along the water, and the ground remembers
    const close = stage > 1 && evening, to = shore(g, close ? g.p.x : M.x, close ? g.p.z : M.z, close ? 26 : 25, close ? 60 : 60);
    if (to && (close || Math.hypot(to.x - g.p.x, to.z - g.p.z) > 40)) { if (sees(g, to.x, to.z) < 0.15) { lay(g, { kind: 'moose', id: M.id }, M, to, g.t - 40, g.t); M.x = to.x; M.z = to.z; } }
    for (const o of g.world.near(M.x, M.z, 6)) if (o.kind === 'willow' && !o.browsed && Math.random() < 0.7) g.world.change(o, { browsed: true });
  }
  if (!g.asleep && (evening || hour < 8) && d < 220 && !M.wound) { cry(g, 'moose', { kind: 'moose', x: M.x, z: M.z }); g.mull('moosefar', 18, THINK.mooseFar); }
}
function moose(g, a, dt, d) {
  const K = BEASTS.moose, M = g.beasts.moose; if (!M) return drop(g, a);
  M.x = a.x; M.z = a.z; M.dir = a.dir; a.bleeds = M.wound > 0.05; a.ears = clamp((a.ears || 0) + (a.state === 'warn' || a.state === 'charge' ? dt * 2 : -dt), 0, 1); a.speed = 0;
  if (a.state === 'flee') { a.left -= K.run * 0.75 * dt; a.heading ??= a.dir; step(g, a, a.heading + Math.sin(a.left * 0.07) * 0.4, K.run * (M.wound ? 0.6 : 0.75), dt); if (a.left < 0) { a.heading = undefined; a.state = M.wound ? 'rest' : 'feed'; a.alarm = 0.3; if (!M.wound) M.ends = Math.min(M.ends, g.t); } return; }
  if (a.state === 'charge') {
    a.left -= dt; const to = way(a, g.p); step(g, a, a.left > 0.7 && !a.past ? to : a.dir, 6.2, dt);
    if (d < 1.3 && !a.past) { a.past = true; trample(g, a); } if (d > a.near + 1.5) a.past = true; a.near = Math.min(a.near ?? 99, d);       // a tree between them, or a step aside, and it goes by
    if (a.left < 0) { a.past = false; a.near = undefined; a.state = 'flee'; a.left = R(45, 70); a.dir = way(g.p, a); a.heading = undefined; } return;
  }
  const seen = sees(g, a.x, a.z) > 0.4; if (seen && !g.asleep) { a.spotted = true; if (!M.seen) { M.seen = 1; g.cheer('awe', 9); g.first('moose', ''); g.say(THINK.sawMoose, 'good'); } }
  if (a.state === 'rest') { if (d < 24 && !g.asleep && noise(g) > 0.1) { a.state = 'flee'; a.dir = way(g.p, a) + R(-0.5, 0.5); a.left = R(45, 90) * clamp(M.blood * 1.3, 0.3, 1); cry(g, 'crash', a); if (seen) g.mull('mooseup', 2, THINK.mooseUp); } return; }
  const crowd = g.asleep ? 0 : smooth(17, 9, d) * (0.5 + noise(g)); a.alarm = clamp((a.alarm || 0) + (crowd * 0.35 + scent(g, a, d) * 0.03 * smooth(40, 10, d) + (d < 7 ? 1 : 0) - 0.05) * dt, 0, 1.4);
  if (a.alarm > 0.35) {
    a.dir += bend(way(a, g.p) - a.dir) * Math.min(1, dt * 2.2);
    if (a.alarm > 0.6 && a.state !== 'warn') { a.state = 'warn'; a.warned = 0; cry(g, 'snort', a); if (!g.asleep) g.mull('moosewarn', 0.2, THINK.mooseWarn, 'bad'); }
    if (a.state === 'warn') { a.warned += dt; if (a.warned > 3.2 && (a.alarm > 1.15 || d < 6)) { if (d < 13) { a.state = 'charge'; a.left = Math.min(4, d / 6.2 + 1.2); a.near = undefined; a.past = false; cry(g, 'crash', a); } else { a.state = 'flee'; a.dir = way(g.p, a); a.left = R(50, 80); } } }
    else a.state = 'stare'; return;
  }
  a.state = 'feed'; if ((a.wait -= dt) > 0) return;
  if (!a.to) a.to = shore(g, a.x, a.z, 4, 14) || { x: a.x, z: a.z }; if (far(a, a.to) < 1) { a.to = null; a.wait = R(8, 22); return; }
  step(g, a, way(a, a.to), K.go, dt); if ((a.walked = (a.walked || 0) + dt) > 12) { a.walked = 0; a.to = null; a.wait = R(4, 9); }
}
// Knocked down and hurt for a week or two. Never the end of him by itself.
function trample(g, a) { const b = g.body; g.hurt('bruise', 'chest', R(0.55, 1)); remember(g, 'close', 'moose'); b.breath = Math.min(b.breath, 8); b.fear = Math.min(100, b.fear + 30); b.mood = Math.max(0, b.mood - 8); g.stop(true); g.say(THINK.trampled, 'bad'); g.emit('hurt'); }

// ---------- every frame ----------
export function moveBeasts(g, real) {
  const b = g.beasts, p = g.p, m = g._wild || (g._wild = { scan: 0, first: true, quiet: 0 });
  if ((m.scan -= real) < 0) {
    m.scan = 0.4; const jumped = m.first || Math.hypot(m.x - p.x, m.z - p.z) > 25; m.x = p.x; m.z = p.z; m.first = false;
    b.list = b.list.filter(a => a.kind === 'moose' ? b.moose && far(a, p) < 75 : far(a, p) < 62 && !(a.gone && far(a, p) > 30 && !CARRY[a.kind] && sees(g, a.x, a.z) < 0.15 && a.dies === undefined && (((b.shy || (b.shy = {}))[a.home] = g.t + R(120, 300)) || true)));
    const L = g.env.light, busy = b.list.length;
    if (busy < 7) for (const h of homes(g, p.x, p.z, 46)) {
      const d = far(h, p); if (d > 25 || jumped || sees(g, h.x, h.z) < 0.2) runs(g, h);
      if (b.list.length > 6 || !lives(g, h) || (b.shy || {})[h.id] > g.t || b.list.some(a => a.home === h.id) || (h.kind === 'squirrel' ? L < 0.3 || g.env.weather.rain > 0.5 : h.kind === 'grouse' && L < 0.12)) continue;
      if (hash2(Math.floor(g.t / 360), h.x * 3 | 0, g.world.seed + 55) < 0.45) continue;                    // off somewhere else for these few hours
      if (d > 30 || jumped || sees(g, h.x, h.z) < 0.08) { const w = R(6.3), r = R(0, 2), a = newOne(g, h.kind, h.x + Math.sin(w) * r, h.z + Math.cos(w) * r, { home: h.id, home0: { x: h.x, z: h.z } }); if (a.kind === 'hare' && g.hour > 8.5 && g.hour < 18.5) Object.assign(a, { state: 'sit', x: h.x, z: h.z }); }
    }
    const M = b.moose; if (M && far(M, p) < 60 && !b.list.some(a => a.kind === 'moose') && (jumped || M.wound || sees(g, M.x, M.z) < 0.15)) newOne(g, 'moose', M.x, M.z, { id: M.id, dir: M.dir || R(6.3), state: M.wound ? 'rest' : 'feed' });
    if (!g.asleep) {
      for (const r of b.raids || []) if (!r.told && far(r, p) < 5) { r.told = true; if (g.t - r.t < 2 * DAY) { g.say(THINK['raid_' + r.by] || THINK.robbed, 'bad'); } break; }
      for (const o of b.down || []) if (!o.told && far(o, p) < 7 && sees(g, o.x, o.z) > 0.35) { o.told = true; g.say(o.kind === 'moose' ? THINK.mooseDown : THINK.foundKill, 'good'); g.gain('hunt', o.kind === 'moose' ? 1.5 : 0.35); g.cheer('catch', o.kind === 'moose' ? 15 : 9); }
      if (g.t > 60 && !(g.said || {}).tracks2) { const q = b.tracks.find(q => Math.hypot(q[1] - p.x, q[2] - p.z) < 2 && clear(g, q) > 0.45 && !q[7]); if (q) g.mull('tracks2', 40, q[0] === 7 ? THINK.bigTracks : THINK.tracksHere); }
      const big = b.tracks.find(q => q[0] === 7 && Math.hypot(q[1] - p.x, q[2] - p.z) < 3 && clear(g, q) > 0.2); if (big) g.mull('bigtracks', 30, THINK.bigTracks);
    }
  }
  const after = g.current && g.current.creep && g.current.at; if (after && after.kind && (!b.list.includes(after) || after.state === 'flee')) g.stop(true);
  let quiet = 0;
  for (const a of [...b.list]) {
    const d = far(a, p);
    if (a.kind === 'moose') moose(g, a, real, d); else if (CARRY[a.kind]) thief(g, a, real, d); else prey(g, a, real, d);
    if (!a.spotted && !g.asleep && d < 34) { const s = sees(g, a.x, a.z); if (s > 0.4 && Math.random() < real * s * (a.speed > 0.2 ? 1.6 : a.kind === 'grouse' ? 0.1 : a.kind === 'hare' ? 0.13 + 0.5 * Math.min(1, (g.season.snow || 0) * 0) : 0.4) * (0.7 + (g.body.skills.hunt || 1) * 0.12) * smooth(34, 5, d) * (g.moving > 2 ? 0.5 : 1)) spot(g, a); }
    if (['fox', 'marten', 'wolverine', 'moose'].includes(a.kind) && d < 45) quiet = Math.max(quiet, a.kind === 'moose' ? 0.7 : 0.95);
  }
  // Birds fall silent when a hunter is about, which is sometimes the only warning there is.
  m.quiet += (quiet - m.quiet) * Math.min(1, real * 0.8); g.hushed = m.quiet;
  if (m.quiet > 0.8 && g.env.light > 0.35 && !g.asleep && !b.list.some(a => CARRY[a.kind] && a.spotted)) g.mull('hush', 20, THINK.hush);
}
// Slow things, by game minutes: who comes by, what they leave, what they take.
export function stepBeasts(g, dt) {
  const b = g.beasts, w = g.env.weather, k = g.body; b.wash = (b.wash || 0) + (w.rain * 0.45 + (w.snow || 0) * 1.6) * dt / 60;
  if (!k.skills.hunt) k.skills.hunt = 1;
  for (const t of g.things) if (t.type === 'trap') { if (t.n > 0 && !t.counted && PREY[t.caught]) caught(g, t); else if (!t.n) t.counted = false; }
  mooseDay(g, dt);
  b.due = (b.due || 0) + dt; if (b.due >= 5) { b.due -= 5; prowl(g); }
  if (b.swept !== g.day) { b.swept = g.day; for (const o of ['gone', 'shy']) for (const id in b[o] || {}) if (b[o][id] < g.t) delete b[o][id]; for (const id in b.laid || {}) if (b.laid[id] < g.day - 3) delete b.laid[id]; b.tracks = b.tracks.filter(q => clear(g, q) > 0.03); }
}

// ---------- hunting ----------
// p: the chance at best range for something the size of a hare in a practised hand. best, most: metres. hurt: what a hit does to a moose.
const ARMS = {
  stone: { p: 0.13, best: 3, most: 11, in: 5, label: 'Throw a stone', hurt: 0.03, kill: 0.5 }, stick: { p: 0.13, best: 3, most: 9, in: 4.5, label: 'Throw a stick', hurt: 0.01, kill: 0.45 },
  sling: { p: 0.16, best: 5, most: 17, in: 8, label: 'Shoot with the slingshot', hurt: 0.02, kill: 0.6 }, bow: { p: 0.15, best: 8, most: 27, in: 13, label: 'Shoot an arrow', hurt: 0.45, kill: 0.75 }, spear: { p: 0.4, best: 1.6, most: 5, in: 2.8, label: 'Throw the spear', hurt: 0.5, kill: 0.85 },
};
const ribs = b => (b.hurts || []).reduce((n, q) => (q.kind === 'bruise' ? Math.max(n, q.size) : n), 0);
export function odds(g, a, arm) {
  const A = ARMS[arm], b = g.body, d = Math.hypot(far(a, g.p), a.up || 0), L = Math.max(g.env.light, g.lampOn ? 0.45 : 0, Math.min(0.5, (g.env.fire || 0) / 60));
  let k = A.p * BEASTS[a.kind].size * (1 - smooth(A.best * (a.kind === 'moose' ? 1.8 : 1), A.most * (a.kind === 'moose' ? 1.25 : 1), d)) * (a.kind === 'moose' ? 2.67 : a.state === 'tree' ? 0.45 : 1) * (0.72 + (b.skills.hunt || 1) * 0.055);
  k *= lerp(0.2, 1, smooth(0.08, 0.55, L)) * (1 - 0.6 * b.numb) * (b.breath < 30 ? 0.65 : 1) * (1 - (b.hand || 0) * 0.35) * (1 - ribs(b) * 0.35) * (a.speed > 2 ? 0.18 : a.speed > 0.3 ? 0.6 : 1);
  if (arm !== 'spear') k *= 1 - 0.35 * smooth(4, 12, g.env.wind); return clamp(k, 0, 0.9);
}
const loose = g => [...g.world.near(g.p.x, g.p.z, 3)].find(o => o.kind === 'stones');
const arms = { stone: g => g.has('stone') || g.has('pebble') || !!loose(g), stick: g => g.has('sticks') || g.has('digstick'), sling: g => g.has('slingshot') && (g.has('pebble')), bow: g => g.has('bow') && g.has('arrow'), spear: g => g.has('spear') };
function shoot(g, a, arm) {
  const A = ARMS[arm], p = g.p, b = g.beasts, d = far(a, p), hit = Math.random() < odds(g, a, arm), k = way(p, a) + (hit ? 0 : R(-0.09, 0.09)), past = hit ? 0 : R(0.8, arm === 'bow' ? 7 : 3), at = { x: p.x + Math.sin(k) * (d + past), z: p.z + Math.cos(k) * (d + past) };
  g.gain('hunt', 0.02);
  if (arm === 'stone') { if (g.has('stone')) { g.take('stone'); g.drop('stone', 1, 0, undefined, at.x, at.z); } else if (g.has('pebble')) g.take('pebble'); }
  else if (arm === 'sling') g.take('pebble');
  else if (arm === 'spear') { g.take('spear'); g.drop('spear', 1, 0, undefined, at.x, at.z); }
  else if (arm === 'stick' && g.has('sticks') && Math.random() < 0.15) { const x = g.take('sticks'); g.drop('sticks', 1, x.wet, undefined, at.x, at.z); }
  else if (arm === 'bow') { g.take('arrow'); if (!hit) b.lost = [...(b.lost || []).slice(-8), { x: at.x, z: at.z, dir: k, bad: Math.random() < 0.25 }]; }
  g.emit('shot', { arm, from: { x: p.x, z: p.z }, to: hit ? { x: a.x, z: a.z, up: a.up || 0 } : at, hit });
  for (const o of b.list) if (o !== a && far(o, a) < 15) o.alarm = Math.min(1.1, (o.alarm || 0) + 0.25);
  if (a.kind === 'moose') return struck(g, a, arm, hit, d);
  if (!hit) {
    a.alarm = (a.alarm || 0) + (a.kind === 'grouse' ? R(0.25, 1.1) : R(0.5, 1.3)); if (a.state === 'tree') a.state = 'hide';      // round the back of the trunk, and up
    g.mull(arm === 'bow' ? 'arrowmiss' : 'miss', 0.4, arm === 'bow' ? THINK.arrowMiss : a.kind === 'grouse' && a.alarm < 1 ? THINK.missGrouse : THINK.miss); return;
  }
  cry(g, 'hit', a);
  if (arm === 'bow') { a.stuck = Math.random() < 0.65; }
  const clean = Math.random() < A.kill * (0.85 + (g.body.skills.hunt || 1) * 0.03);
  if (clean || a.state === 'tree') { a.up = 0; if (ITEMS[a.kind]) { g.gain('hunt', 0.2); const at = g.beasts.down || []; fall(g, a); g.beasts.down = at; g.first('hunt', ''); g.cheer('catch', 9); g.say(THINK['got_' + a.kind] || THINK.hare, 'good'); } else { a.bleeds = true; flee(g, a); g.say(THINK.clipped); } return; }
  // Hurt but not down: it runs, and leaves a trail.
  a.bleeds = true; flee(g, a); a.state = 'flee'; a.left = Math.max(a.left || 0, 24); a.up = 0; if (a.kind === 'grouse') { a.top = 0.8; a.span = a.left; a.air = 0; } if (a.kind !== 'fox' && Math.random() < 0.72) a.dies = R(1.4, 5);
  track(g, a, 1); g.say(THINK.wounded);
}
function struck(g, a, arm, hit, d) {
  const M = g.beasts.moose; if (!M) return; const A = ARMS[arm];
  if (hit) { M.wound += A.hurt * R(0.35, 1.25); cry(g, 'hit', a); track(g, a, 1); }
  if (d < 14 && Math.random() < (hit ? 0.35 : 0.2)) { a.state = 'charge'; a.left = Math.min(4, d / 6.2 + 1.2); a.near = undefined; a.past = false; } else { a.state = 'flee'; a.heading = undefined; a.dir = way(g.p, a) + R(-0.6, 0.6); a.left = R(60, 110); }
  cry(g, 'crash', a); M.ends = Math.max(M.ends, g.t + DAY); g.say(hit && A.hurt > 0.1 ? THINK.mooseHit : arm === 'bow' ? THINK.arrowMiss : THINK.mooseMiss, hit ? '' : 'bad');
}

// ---------- menus ----------
const paces = d => (d < 3 ? 'three paces off' : d < 7 ? 'a few paces off' : d < 13 ? 'about ten paces off' : d < 22 ? 'some twenty paces off' : 'a long way off');
// The menu of one animal, or of one set of tracks: { title, entries, target }. null if there is nothing to do with it.
export function beastMenu(g, a) {
  if (Array.isArray(a)) return trackMenu(g, a);
  if (!g.beasts.list.includes(a)) return null;
  const from = g.from; g.from = null; const e = [], d = far(a, g.p), here = () => (g.beasts.list.includes(a) ? null : 'It’s gone.'), big = a.kind === 'moose', face = () => { g.p.dir = way(g.p, a); };
  e.push({ label: big ? 'Stay still and watch it' : 'Watch it', time: big ? 6 : 1.5, met: 1.2, at: null, pose: 'stand', can: here, start: face, tick: face, note: big ? 'From here, without a sound' : '', done: () => { if (here()) return; if (big) { g.cheer('awe', 2.5); g.body.fear = Math.max(0, g.body.fear - 3); } else g.cheer('watch', 0.6); g.gain('hunt', 0.03); g.mull('watch ' + a.kind, 5, THINK['watch_' + a.kind] || THINK.watch_hare); }, again: null });
  e.push({ label: 'Creep closer', time: 0, at: a, reach: big ? 12 : a.kind === 'grouse' ? 2.2 : 3.5, creep: true, can: here, note: 'Slow and quiet. Better with the wind in my face', done: () => {} });
  for (const k in ARMS) {
    const A = ARMS[k], have = arms[k](g), show = have || k === 'stone' || (k === 'sling' && g.has('slingshot')) || (k === 'bow' && g.has('bow')); if (!show) continue;
    const why = !have ? { stone: 'Nothing to throw. There are stones by the stream', sling: 'Needs round pebbles. The stream is full of them', bow: 'No arrows left' }[k] : a.state === 'tree' && (k === 'spear' || k === 'stick') ? 'Too high up' : null, near = d <= A.in * (big ? 1.4 : 1);
    e.push({ label: A.label, time: 0.22, met: 3, at: a, reach: near ? 99 : A.in * (big ? 1.4 : 1), creep: true, why, pose: k === 'bow' || k === 'sling' ? 'draw' : 'throw', can: here, start: () => { face(); a.alarm = (a.alarm || 0) + (a.kind === 'grouse' ? 0.03 : 0.07); }, tick: face, done: () => { if (!here() && arms[k](g)) shoot(g, a, k); },
      note: [near ? `It’s ${paces(d)}` : `Too far from here. I’d have to creep in first`, g.body.numb > 0.35 ? 'My fingers are stiff with cold' : g.env.light < 0.3 ? 'Hard to see' : g.env.wind > 7 && k !== 'spear' ? 'The wind will push it' : '', big ? 'It won’t like that' : ''].filter(Boolean).join('. ') });
  }
  e.push({ label: CARRY[a.kind] ? 'Shout and wave it off' : 'Shout', time: 0.12, met: 2.5, at: null, pose: 'reach', can: here, done: () => { g.emit('shout'); if (big) { a.alarm = Math.max(a.alarm, d < 14 ? 1.2 : 0.4); if (d >= 14) { a.state = 'flee'; a.heading = undefined; a.dir = way(g.p, a); a.left = 60; } } else flee(g, a); for (const o of g.beasts.list) if (o !== a && o.kind !== 'moose') o.alarm = 1.1; g.mull('shout', 2, THINK.shout); } });
  g.from = from; return { title: a.kind === 'moose' ? 'Moose' : BEASTS[a.kind].name, entries: e, target: a };
}
const when = (h, k) => (k < 3 ? (h < 5 ? 'Not long ago' : h < 30 ? 'A while ago, today or last night' : 'Old, and going soft') : h < 0.7 ? 'Minutes old, the edges still sharp' : h < 3 ? 'An hour or two old' : h < 9 ? 'Some hours old' : h < 20 ? 'From last night or so' : h < 40 ? 'A day old' : 'Two days old or more');
const WHO = { hare: ['Something small, hopping', 'Two long feet in front, two small ones behind. Snowshoe hare'], squirrel: ['Something very small', 'Tiny paired prints, from trunk to trunk. Red squirrel'], grouse: ['A bird of some kind, walking', 'Three toes, one foot before the other. Grouse'], jay: ['A small bird', 'A jay’s feet'], fox: ['Like a small dog', 'One neat line, each foot in the last one’s place. Red fox'], marten: ['Something small with claws', 'Paired prints, furry at the edges. Marten'], wolverine: ['Something heavy with claws', 'Five toes, wide as my palm. Wolverine'], moose: ['Something huge, with hooves', 'Hooves as long as my hand. Moose'] };
export function readTrack(g, q) {
  const k = g.body.skills.hunt || 1, h = (g.t - q[4]) / 60, kind = SORTS[q[0]], c = clear(g, q);
  if (q[7] === 2) return h < 6 ? 'Blood and scraps. Something was cleaned or torn up here today.' : 'Dried blood, and the smell of it still. Every nose out here knows.';
  if (c < 0.2 && k < 4 && !q[7]) return 'Something passed here. That’s all the moss will tell me.';
  const who = WHO[kind][k >= 1.8 || kind === 'moose' || kind === 'hare' ? 1 : 0], dir = compass(Math.sin(q[3]), Math.cos(q[3]));
  return `${q[7] ? `Blood. ${h < 2 ? 'Still wet' : 'Dark and dry'}. ` : ''}${who}, heading ${dir}. ${when(h, k)}.`;
}
// The next stretch of the same trail, a few steps on.
function onward(g, q) { const k = g.body.skills.hunt || 1, least = 0.17 - k * 0.012, line = g.beasts.tracks.filter(o => o[6] === q[6] && o[4] >= q[4] && o !== q && clear(g, o) > least && Math.hypot(o[1] - q[1], o[2] - q[2]) < (q[7] || q[0] === 7 ? 16 : 8)).sort((a, b) => a[4] - b[4]); return line[Math.min(line.length - 1, 5)] || null; }
function follow(g, q) {
  const n = onward(g, q), e = { label: q[7] === 1 ? 'Follow the blood' : 'Follow them', time: 0.35, met: 2, creep: true, pose: 'look', note: 'Slow, eyes on the ground' };
  if (!n) return { ...e, at: { x: q[1], z: q[2] }, reach: 1.5, done: () => g.say(THINK.trailEnds) };
  const c = clear(g, n), lose = 0.2 * (1 - c) * (1 - (g.body.skills.hunt || 1) / 11);
  return { ...e, at: { x: n[1], z: n[2] }, reach: 0.9, done() { g.gain('hunt', 0.02); this.lost = Math.random() < lose; if (this.lost) g.say(THINK.trailLost); else if (!onward(g, n)) { this.lost = true; if (!(g.beasts.down || []).some(o => far(o, g.p) < 8)) g.say(THINK.trailEnds); } }, again() { return this.lost ? null : follow(g, n); } };
}
function trackMenu(g, q) {
  if (!g.beasts.tracks.includes(q)) return null; const at = { x: q[1], z: q[2] }, e = [];
  e.push({ label: 'Read them', time: 0.7, met: 1.5, at, reach: 1.4, pose: 'kneel', note: 'What it was, how long ago, and which way', done: () => { g.say(readTrack(g, q)); g.gain('hunt', 0.06); } });
  if (q[7] !== 2) { const f = follow(g, q); if (onward(g, q) || q[7]) { const go = { ...f }; e.push(go); } }
  return { title: q[7] === 2 ? 'Blood and scraps' : q[7] ? 'Blood trail' : 'Tracks', entries: e, target: at };
}
// Lines for the ground menu.
export function beastEntries(g, put, at) {
  const b = g.beasts, w = g.world, lost = (b.lost || []).filter(l => Math.hypot(l.x - at.x, l.z - at.z) < 6);
  if (lost.length) put('Gather', 'Search for my arrow', 2, 2.2, null, () => {
    const l = lost.find(o => b.lost.includes(o)); if (!l) return; l.tries = (l.tries || 0) + 1;
    if (Math.random() > 0.42 * lerp(0.35, 1, Math.max(g.env.light, g.lampOn ? 0.5 : 0)) + (l.tries - 1) * 0.12) return g.say(THINK.noArrow);
    b.lost = b.lost.filter(o => o !== l); if (l.bad) return g.say(THINK.arrowBroken); g.give('arrow', 1); g.say(THINK.arrowFound, 'good');
  }, { rep: 'arrow', sound: 'rustle', note: 'It went down somewhere around here' });
  const bank = w.bank(at.x, at.z);
  if (bank < 4) put('Gather', 'Pick out round pebbles', 1.2, 2.4, g.count('pebble') >= 24 ? 'I have a pocketful' : null, () => g.give('pebble', 6, 0), { sound: 'stone', note: 'For a slingshot, or to throw' });
}
// Something too big to carry off. Skinning, gutting and cutting up are one long job, done in rounds.
export function carcassMenu(g, t, at, e, job) {
  if (t.type !== 'carcass') return null;
  e.push({ label: 'Look at it', time: 0, at, reach: 3, done: () => g.say(THINK.mooseSize) });
  job('Clean the kill', 38, 4.4, () => {
    const fresh = Math.max(0.4, 1 - (g.t - (t.since ??= g.t)) / (3 * DAY)), n = Math.max(10, Math.round(60 * fresh) - Math.min(20, t.eaten || 0)); t.eaten = Math.max(0, (t.eaten || 0) - 20); t.left--;
    const a = R(6.3), x = t.x + Math.sin(a) * 1.7, z = t.z + Math.cos(a) * 1.7, put = (id, n) => g.drop(id, n, id === 'hide' ? 0.6 : 0, undefined, x, z);
    put('meat', n); put('bone', 1); if (t.left % 2) { put('hide', 2); put('sinew', 2); } put('fat', 2); if (t.left > 4) put('guts', 2);
    if (t.left === 7) spill(g, t.x, t.z); g.gain('hunt', 0.15); if (t.left <= 0) { spill(g, t.x, t.z); g.removeThing(t); g.say(THINK.mooseDone); } else { g.touch(t); g.mull('butcher', 2, THINK.butcher); }
  }, { rep: 'clean', why: g.edge() ? null : 'Needs a cutting edge', reach: 1.7, pose: 'kneel', sound: 'carve', note: `A quarter at a time, onto the ground beside it. ${t.left} rounds of work left` });
  return { title: 'Dead moose', entries: e, target: t };
}
// What else comes out of a small kill, besides the meat. The guts stay on the ground unless he takes them.
export function cleaned(g, id) {
  const p = g.p, x = p.x + Math.sin(p.dir) * 0.8, z = p.z + Math.cos(p.dir) * 0.8;
  for (const [k, n] of Object.entries(ITEMS[id].also || {})) { const m = n < 1 ? (Math.random() < n ? 1 : 0) : n; if (!m) continue; if (k === 'guts') g.drop(k, m, 0, undefined, x, z); else g.give(k, m, k === 'hide' ? 0.6 : 0); }
  spill(g, x, z); g.mull('gutsmell', 30, THINK.gutsHere);
}
// Things to make from what a kill gives, and to hunt with. make: see makeEntries in actions.js.
export function huntCrafts(g, make) {
  const has = id => g.has(id), tie = () => (has('sinew') ? 'sinew' : 'cord'), noTie = 'Needs cord or sinew';
  make('Wooden spear', 14, 2.2, ['pole', 'sapling'], () => (has('pole') ? null : 'Needs a long pole. A young spruce would do'), () => { g.take('pole'); g.give('spear', 1, 0.1); g.gain('carving', 0.2); g.say(THINK.spearMade, 'good'); }, { note: 'A straight pole, carved to a long point' });
  make('Arrows', 20, 1.8, ['sticks', 'flake', 'bone', 'sinew'], () => (!has('sticks') ? 'Needs a bundle of sticks' : !has('flake') && !has('bone') ? 'Needs a stone flake or a bone for the points' : !has('sinew') && !has('cord') ? noTie : null), () => { g.take('sticks'); g.take(has('flake') ? 'flake' : 'bone'); g.take(tie()); g.give('arrow', 2); g.gain('carving', 0.25); g.say(THINK.arrowsMade); }, { note: 'Two at a time. Never as straight as bought ones' });
  make('Bone hooks and line', 18, 1.7, ['bone', 'sinew'], () => (!has('bone') ? 'Needs a bone' : g.count('sinew') >= 2 || has('cord') ? null : 'Needs two lengths of sinew, or cord, for the line'), () => { g.take('bone'); if (g.count('sinew') >= 2) g.take('sinew', 2); else g.take('cord'); g.give('hooks', 1); g.gain('carving', 0.25); g.say(THINK.boneWork, 'good'); }, { note: 'Split, scraped thin and sharpened at both ends' });
  make('Bone needles and thread', 16, 1.6, ['bone', 'sinew'], () => (!has('bone') ? 'Needs a bone' : has('sinew') ? null : 'Needs sinew for thread'), () => { g.take('bone'); g.take('sinew'); g.give('sewing', 1); g.gain('carving', 0.25); g.say(THINK.boneWork, 'good'); }, { note: 'For clothes and hides' });
  make('Sinew cord', 4, 1.5, ['sinew'], () => (g.count('sinew') >= 2 ? null : 'Needs two lengths of sinew'), () => { g.take('sinew', 2); g.give('cord', 1); g.gain('knots', 0.1); g.mull('cord', 2, THINK.cordMade); }, { bare: true, rep: 'sinewcord', note: 'Chewed soft and twisted. It tightens as it dries' });
  make('Scrape the hide', 22, 2.6, ['hide'], () => (has('hide') ? null : 'Needs a raw hide'), () => { const x = g.take('hide'); g.give('scraped', 1, Math.max(0.55, x.wet)); g.gain('carving', 0.15); g.say(THINK.scraped); }, { rep: 'scrape', note: 'Off with the fat and flesh. Then it has to dry' });
  make('Work the hide soft', 45, 3.2, ['scraped', 'fat'], () => (!has('scraped') ? 'Needs a scraped hide' : g.stack('scraped').wet > 0.25 ? 'It has to dry first. Near a fire is quickest' : has('fat') || has('tallow') || has('guts') ? null : 'Needs fat to rub in'), () => { g.take('scraped'); g.take(has('fat') ? 'fat' : has('tallow') ? 'tallow' : 'guts'); g.give('leather', 1); g.gain('carving', 0.3); g.say(THINK.leatherDone, 'good'); }, { bare: true, store: g.body, note: 'Greased, then pulled over a log until it stays soft' });
}
