// Crossing water: how deep and strong it is, wading with boots on or off, being swept away, and felled trees used as bridges.
// Everything is read from the land's height and banks, so any water in the world works. Real streams run towards +z, as they are drawn.
import { asking, dared, fatal, pledged, venture } from './risk.js';
import { THINK } from './voice.js';
import { ITEMS } from './items.js';
import { CLOTHES } from './body.js';
import { bootsAway } from './drying.js';
import { bootLeak, drench } from './furs.js';
import { stowed, lashed, deep } from './carry.js';
import { iceAt } from './season.js';
import { lie } from './shelter.js';
import { remember } from './journal.js';
import { clamp, lerp, smooth } from './rng.js';
import { KINDS } from './world.js';
import { whole } from './yields.js';

const rnd = () => Math.random();
const nearK = (w, x, z) => w.nearest(x, z);
const still = (g, x, z) => !!(g.world.still && g.world.still(x, z));
export const staff = g => (g.has('pole') || g.has('spear') ? 1 : g.has('digstick') ? 0.5 : 0);           // something to lean on

// ---------- the water ----------
// How deep it is here, in metres. Wide slow water has holes in its bed. Rain and melting snow raise all of it.
export function depthAt(g, x, z) {
  const w = g.world, d = -w.bank(x, z); if (d <= 0) return 0;
  const high = still(g, x, z) ? 0 : g.season.high || 0;
  return Math.max(0, -w.height(x, z)) + 0.34 * smooth(1.3, 2.8, d) + 0.32 * high * smooth(0, 0.7, d);
}
// How fast it runs: quick where the stream is narrow, slow in the pools, and quicker everywhere after rain.
export function currentAt(g, x, z) {
  if (still(g, x, z)) return 0;
  const w = g.world, wide = w.riverWidth(nearK(w, x, z), z), cold = smooth(0.02, 0.1, g.season.ice || 0);
  return (w.isRiver(nearK(w, x, z), z) ? lerp(1.35, 0.85, smooth(0.6, 1.7, -w.height(x, z))) : lerp(1.25, 0.62, smooth(2, 3.9, wide))) * (1 + 0.55 * (g.season.high || 0)) * (1 - 0.6 * cold);
}
const push = (deep, fast) => Math.pow(deep, 1.5) * fast;
// What he can stand up to.
export function footed(g, pace = g.p.pace) {
  const b = g.body, foot = (b.hurts || []).some(q => q.kind === 'sprain' && q.size > 0.15) ? 0.8 : 1;
  return 0.74 * (1 + 0.5 * staff(g)) * (1 - 0.3 * smooth(25, 90, g.load())) * (pace === 'run' ? 0.65 : pace === 'hike' ? 0.88 : 1) * (1 - 0.25 * smooth(60, 100, b.tired)) * (1 - 0.25 * b.numb) * foot;
}
// The chance, for each metre waded, of losing his feet.
export const sweepRisk = (g, x, z, pace) => 0.32 * smooth(0, 0.9, push(depthAt(g, x, z), currentAt(g, x, z)) / footed(g, pace) - 1);

// For choosing a way on foot: a walk to somewhere on the other side goes round by a shallower place when there is one close by.
// Null when the straight way is safe, or when he was told to go straight in.
export function shun(g, from, to, dry = !!(g.current && g.current.dry)) {
  if (g.current && (g.current.straight || g.current.onLog)) return null;
  // dry: the job is done from the bank, so he keeps to the bank on the way there as well, if there is a way.
  // After ducks he does so to the very edge.
  const w = g.world, crags = !!w.range && (w.crest(from.x, from.z) > 6 || w.crest(to.x, to.z) > 6), edge = dry && g.current && g.current.stalk ? 0 : -0.3, seen = new Map(), bad = (x, z) => { const k = Math.round(x) + ',' + Math.round(z); let v = seen.get(k); if (v === undefined) { const at = [Math.round(x), Math.round(z)]; v = (crags && w.slope(...at) > 1.12) || g.world.bank(...at) < edge && iceAt(g, ...at) < 0.02 && (dry || sweepRisk(g, ...at) > 0.01 || (still(g, ...at) && depthAt(g, ...at) > 1.2)); seen.set(k, v); } return v; };
  const L = Math.hypot(to.x - from.x, to.z - from.z), n = Math.ceil(L); for (let i = 1; i <= n; i++) if (bad(lerp(from.x, to.x, i / n), lerp(from.z, to.z, i / n))) return Object.assign(bad, { dry });
  return null;
}

// Drinking and filling are done from the edge, on his own side, wherever in the stream was pointed at.
export function edgeOf(g, at) {
  if (depthAt(g, at.x, at.z) < 0.35) return at;
  const p = g.p, L = Math.hypot(p.x - at.x, p.z - at.z); if (L > 60) return at;
  for (let d = 0.3; d < Math.min(L, 9); d += 0.3) { const x = lerp(at.x, p.x, d / L), z = lerp(at.z, p.z, d / L); if (g.world.bank(x, z) > -0.2) return { x, z }; }
  return at;
}

/** Where he works something left in the water from: the bank he is on, so a net never costs him dry feet. On ice that holds, right beside it. */
export function bankBy(g, at) {
  if (iceAt(g, at.x, at.z) >= 0.1) return at;
  const w = g.world, p = g.p, side = (x, z) => Math.sign(x - w.riverCentre(nearK(w, at.x, at.z), z)), close = Math.hypot(p.x - at.x, p.z - at.z) < 12, mine = close || still(g, at.x, at.z) ? 0 : side(p.x, p.z);
  // Close by, what counts is the water between here and there, gravel bars and all. From further off it is the side of the stream.
  const wade = (x, z) => { const n = Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.4); let k = 0; for (let i = 1; i < n; i++) if (w.bank(lerp(p.x, x, i / n), lerp(p.z, z, i / n)) < -0.2) k++; return k; };
  let best = null, least = 1e9;
  for (let r = 0; r < 8; r += 0.4) for (let a = 0; a < 6.28; a += 0.4) {
    const x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r, far = mine && side(x, z) !== mine;
    const d = r + Math.hypot(x - p.x, z - p.z) * 0.3 + (far ? 100 : 0);          // the other bank only when there is no other way
    if (d >= least || w.bank(x, z) <= -0.2) continue;
    const all = d + (close ? wade(x, z) * 2 : 0); if (all < least) { least = all; best = { x, z }; }
  }
  return best || at;
}

// ---------- a felled tree over the water ----------
// full: what it held when it fell. Without it the whole tree is meant.
export const trunkLength = t => 0.5 + Math.max(0.5, t.rounds / whole(t).rounds * 6.4 * t.scale);
export function spans(g, t) {
  if (t.type !== 'trunk' || !(t.rounds > 0)) return false;
  const key = t.rounds + ':' + t.rot; if (t._span && t._span.key === key) return t._span.ok;
  const L = trunkLength(t), at = k => g.world.bank(t.x + Math.sin(t.rot) * k, t.z + Math.cos(t.rot) * k); let wet = 0;
  for (let k = 0; k <= L; k += 0.4) wet = Math.min(wet, at(k));
  Object.defineProperty(t, '_span', { value: { key, ok: wet < -0.3 && at(0) > 0 && at(L) > 0.05 }, configurable: true, enumerable: false });
  return t._span.ok;
}
export function logUnder(g, x, z) {
  for (const t of g.things) if (t.type === 'trunk' && Math.hypot(t.x - x, t.z - z) < 14 && spans(g, t)) {
    const dx = x - t.x, dz = z - t.z, k = dx * Math.sin(t.rot) + dz * Math.cos(t.rot);
    if (k > 0 && k < trunkLength(t) && Math.abs(dx * Math.cos(t.rot) - dz * Math.sin(t.rot)) < 0.38) return { t, k };
  }
  return null;
}
// How high the top of the log is at this spot.
export function logTop(g, q) { const { tilt, lift } = lie(g.world, q.t, trunkLength(q.t) - 0.5); return g.world.height(q.t.x, q.t.z) + lift + Math.tan(tilt) * q.k + 0.2; }
// A boulder standing where the log would lie. Looked up only at the water: on land he can step down and walk round.
const inTheWay = (g, x, z, a, L) => { for (let k = 0.4; k < L; k += 0.4) { const u = x + Math.sin(a) * k, v = z + Math.cos(a) * k; if (g.world.bank(u, v) < 0.2 && [...g.world.near(u, v, 1.2)].some(o => o.kind === 'rock' && Math.hypot(o.x - u, o.z - v) < KINDS.rock.solid * o.scale + 0.45)) return true; } return false; };
// Which way a tree has to fall to reach the far bank, or null.
export function fallAcross(g, o, rounds) {
  const w = g.world; if (w.bank(o.x, o.z) > 5) return null;
  const L = trunkLength({ kind: o.kind, rounds, full: { rounds }, scale: o.scale }); let best = null;
  for (let a = 0; a < 6.28; a += 0.13) {
    const at = k => w.bank(o.x + Math.sin(a) * k, o.z + Math.cos(a) * k); if (at(L) < 0.15 || at(L - 0.6) < 0) continue;
    let wet = 0, len = 0; for (let k = 0.4; k < L; k += 0.4) { const d = at(k); wet = Math.min(wet, d); if (d < 0) len += 0.4; }
    if (wet < -0.4 && (!best || len < best.len) && !inTheWay(g, o.x, o.z, a, L)) best = { a, len };
  }
  return best && best.a;
}
const slick = g => { const w = g.env.weather, s = g.season; return 1 + (w.rain > 0.1 ? 1.6 : 0) + 1.6 * (s.frost || 0) + (s.snow > 0.02 ? 1.8 : 0) + (g.env.dark && !g.env.lit ? 1.2 : 0); };
export const logRisk = (g, t, pace = g.p.pace) => 0.005 * slick(g) * (1 + 0.5 * Math.min(3, t.limbs || 0) + g.load() / 70) * (pace === 'run' ? 5 : pace === 'hike' ? 2 : 1) * (1 - 0.4 * staff(g));

// ---------- each stretch of the way ----------
// Called after every step. on: the log under his feet, if any. dry: the ice held him.
export function wadeOn(g, x, z, moved, dt, bank, dry, on) {
  const b = g.body, bare = b.off.boots;
  if (on) {
    if (rnd() < logRisk(g, on.t) * moved && g.world.bank(x, z) < -0.2 && iceAt(g, x, z) < 0.05) { g.say(THINK.logSlip, 'bad'); fallIn(g, x, z); }
    return;
  }
  if (bank > -0.25 || dry) { if (bank > 0.8) g.fording = null; return; }
  const was = b.feet, deep = depthAt(g, x, z);
  if (!bare) { b.feet = Math.min(1, b.feet + dt * 0.35 * bootLeak(b)); if (was < 0.3 && b.feet >= 0.3) g.say(THINK.boots, 'bad'); }
  else { b.core -= moved * 0.0035; if (g.season.water < 4) b.nipF = Math.min(0.9, (b.nipF || 0) + moved * 0.004); }
  if (deep > 0.55) b.worn.shirt = Math.max(b.worn.shirt, Math.min(0.5, b.worn.shirt + dt * 0.12 * smooth(0.55, 1, deep)));      // over the knees, then over the belt
  if (g.inWater) return;                                                          // broken ice all round him: that is trouble enough
  const risk = sweepRisk(g, x, z, g.movePace);
  if (risk < 0.012) { if (deep > 0.8) g.mull('deepford', 2, THINK.deepWater); return; }
  if (!g.fording || g.t - g.fording.t > 20) {                                     // the pull is felt first. An order to walk stops here, so that going on is his own choice
    const go = venture(g, 'river'); if (go === 'wait') { if (g.moment) return; g.stop(true); return; }
    g.fording = { t: g.t, m: 0 }; if (go === 'push' || go === 'slow') return; g.say(staff(g) ? THINK.pull : THINK.pullNoPole, 'bad'); if (g.current && g.current.phase === 'walk' && !g.current.sure) g.stop(true);
    return;
  }
  g.fording.t = g.t; g.fording.m += moved;
  if (g.fording.m > 0.25 && rnd() < 1 - Math.exp(-risk * (dared(g, 'river') === 'slow' ? 0.45 : 1) * moved)) { g.say(THINK.swept, 'bad'); if (asking(g) && !dared(g, 'river')) sweep(g, x, z); else pledged(g, () => sweep(g, x, z)); }
}
export function soak(g, k) {
  const b = g.body; if (!b.off.boots) b.feet = 1;
  for (const q in CLOTHES) if (!b.off[q]) b.worn[q] = Math.max(b.worn[q], CLOTHES[q].hold * 0.8 * k);
  drench(b, k); for (const s of g.pack) s.wet = Math.max(s.wet || 0, k * clamp(0.1 + 0.6 * stowed(s).rain, 0, 0.7));
  if (g.lampOn && rnd() < 0.15) g.lampOn = false;
  b.core -= 0.4 * k; b.breath = Math.min(b.breath, 25); b.fear = Math.min(100, b.fear + 22 * k); b.mood = Math.max(0, b.mood - 7 * k);
  g.said = { ...(g.said || {}), soaked: g.t }; g.emit('hurt'); g.emit('pack');
}
function fallIn(g, x, z) {
  if (sweepRisk(g, x, z, 'walk') > 0.05) return sweep(g, x, z);
  g.stop(true); soak(g, 0.8); remember(g, 'close', 'river');
  if (rnd() < 0.5) g.hurt('bruise', ['armR', 'legL', 'chest'][Math.floor(rnd() * 3)], 0.2 + rnd() * 0.3);
  g.plight = { kind: 'swept', pose: 'flail', pts: [out(g, x, z)], speed: 1.1, end: 'washed' };
}
// The nearest dry ground.
export function out(g, x, z) {
  for (let r = 0.4; r < 70; r += r < 16 ? 0.4 : 1.2) for (let a = 0; a < 6.28; a += 0.4) { const q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (g.world.bank(q.x, q.z) > 0.35 && !g.obstacles(q.x, q.z, 0.3).length) return q; }
  return { x, z };
}
// Now and then the land simply wins. The chance that an accident as bad as it gets is the last one.
// Only in Hardcore, and only when he chose the danger. maul: a bear or a moose that has him down. bite: wolves. fester: blood poisoning, for each day of it.
export const FATAL = { fall: 0.01, river: 0.01, ice: 0.01, maul: 0.02, bite: 0.005, fester: 0.03 };
// Carried off downstream, over the stones, until the water lets go of him.
function sweep(g, x, z) {
  const w = g.world, k = nearK(w, x, z), pts = [], len = 7 + rnd() * 9 + 6 * (g.season.high || 0); let s = z;
  while (s < z + len) { s += 1; pts.push({ x: lerp(x, w.riverCentre(k, s), smooth(z, z + 3, s)), z: s }); }
  const last = pts[pts.length - 1]; g.stop(true); soak(g, 1); remember(g, 'close', 'river'); lose(g, k, last.z);
  if (rnd() < 0.7) g.hurt('bruise', ['armR', 'legL', 'chest', 'armL', 'legR'][Math.floor(rnd() * 5)], 0.25 + rnd() * 0.4);
  if (rnd() < 0.25) g.hurt('cut', ['handL', 'handR', 'legL'][Math.floor(rnd() * 3)], 0.2 + rnd() * 0.3);
  const under = rnd() < fatal(g, 'river'); if (!under) pts.push(out(g, last.x, last.z));
  g.plight = { kind: 'swept', pose: 'flail', pts, speed: 3.1, end: under ? h => h.end('river') : 'washed' };
}
// The river takes what is loose first. Real gear snags on the bank somewhere below, and can be looked for.
function lose(g, k, z) {
  const mine = g.pack.filter(s => s.id !== 'ferro');           // that one hangs on a cord round his neck
  const loose = mine.filter(s => s.in === 'arms' || lashed(s) || (s.in === 'pockets' && rnd() < 0.35)), inner = mine.filter(deep), take = loose.sort(() => rnd() - 0.5).slice(0, 2);
  if (!take.length && inner.length && rnd() < 0.5) take.push(inner[Math.floor(rnd() * inner.length)]);
  const names = [];
  for (const s of take) {
    const it = ITEMS[s.id], n = it.gear || it.tool ? s.n : Math.ceil(s.n / 2), kept = it.gear || it.tool ? n : rnd() < 0.4 ? n : 0; names.push(it.name.toLowerCase());
    if (kept) { const at = z + 8 + rnd() * 26, p = out(g, g.world.riverCentre(k, at), at), { id, n: _, in: _i, x: _x, y: _y, turn: _t, ...more } = s; g.drop(id, kept, 0.8, more, p.x, p.z); }
    s.n -= n;
  }
  g.tidy(); g.washed = names;
}

// ---------- being carried, sliding, and stuck in the ice ----------
// g.plight holds him for a few seconds: his body moves on its own, and orders wait. Returns how hard he is working.
export function stepPlight(g, real) {
  const q = g.plight, p = g.p;
  if (q.step) { q.step(g, real); return 8; }
  let go = q.speed * real; if (q.speed < (q.most || 0)) q.speed += real * 4;
  while (go > 0 && q.pts.length) {
    const a = q.pts[0], d = Math.hypot(a.x - p.x, a.z - p.z);
    if (d > 0.01) p.dir = q.back ? Math.atan2(a.x - p.x, a.z - p.z) : p.dir + real * 1.5;
    if (d <= go) { p.x = a.x; p.z = a.z; go -= d; q.pts.shift(); } else { p.x += (a.x - p.x) / d * go; p.z += (a.z - p.z) / d * go; go = 0; }
  }
  if (!q.pts.length) {
    g.plight = null; g._cover = null; g.fording = null; g.inWater = false; g.emit('pose');
    if (q.end === 'washed') {
      const lost = g.washed; g.washed = null;
      if (lost && lost.length) g.say(`${THINK.washedOut[Math.floor(rnd() * THINK.washedOut.length)]} The ${lost.join(' and the ')}... gone. Maybe it caught on something farther down.`, 'bad'); else g.say(THINK.washedOut, 'bad');
    } else if (q.end) q.end(g);
  }
  return 7;
}

// ---------- what the water offers ----------
// The two banks at this row of a stream, seen from where he stands. Null at a pond, or if he is in the water.
export function banks(g, x, z) {
  const w = g.world; if (still(g, x, z)) return null;
  const k = nearK(w, x, z), c = w.riverCentre(k, z), side = Math.sign(g.p.x - w.riverCentre(k, g.p.z)) || 1, most = 6 + Math.max(3, w.riverWidth(k, z) * 1.25), edge = s => { let d = most; while (d > 0 && w.bank(c + s * d, z) > 0) d -= 0.3; for (; d < most + 2; d += 0.3) if (w.bank(c + s * d, z) > 0.45 && !g.obstacles(c + s * d, z, 0.35).length) return { x: c + s * d, z }; return null; };      // past any gravel bar midstream
  if (w.bank(g.p.x, g.p.z) < -0.2 || Math.abs(c - x) > most) return null;
  const from = edge(side), to = edge(-side); return from && to ? { from, to } : null;
}
// The nearest place to wade where no boulder stands in the way.
export function crossing(g, x, z) {
  let first = null;
  for (const o of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, 2.8, -2.8, 3.5, -3.5]) {
    const q = banks(g, x, z + o); if (!q) continue; first ||= q;
    const n = Math.ceil(Math.abs(q.to.x - q.from.x) / 0.3); let free = true; for (let i = 0; i <= n && free; i++) free = !g.obstacles(lerp(q.from.x, q.to.x, i / n), q.from.z, 0.4).length;
    if (free) return q;
  }
  return first;
}
export function reading(g, q) {
  let deep = 0, risk = 0, fast = 0, wet = 0; const L = Math.hypot(q.to.x - q.from.x, q.to.z - q.from.z) || 1;
  for (let s = 0; s <= L; s += 0.4) { const x = lerp(q.from.x, q.to.x, s / L), z = lerp(q.from.z, q.to.z, s / L), d = depthAt(g, x, z); if (d <= 0) continue; wet += 0.4; if (d > deep) deep = d; fast = Math.max(fast, currentAt(g, x, z)); risk += sweepRisk(g, x, z, g.p.pace) * 0.4; }
  return { deep, fast, wet, risk: 1 - Math.exp(-risk) };
}
const deepWord = d => (d < 0.3 ? 'Shin deep' : d < 0.52 ? 'Knee deep' : d < 0.8 ? 'Thigh deep' : d < 1.05 ? 'Waist deep' : 'Deeper than my belt');
export const fordWords = (g, r) => `${deepWord(r.deep)}, ${r.fast < 0.8 ? 'and slow' : r.fast < 1.35 ? 'and quick' : 'and pulling hard'}. ${r.risk < 0.02 ? 'I can stand up in that' : r.risk < 0.15 ? 'I’d have to watch every step' : r.risk < 0.45 ? 'It could take my feet' : 'It would take me with it'}`;
const bootsOff = g => ({ label: 'Take my boots off', time: 1, met: 1.6, at: null, pose: 'kneel', done: () => { g.body.off.boots = true; g.emit('pose'); } });
const bootsOn = g => ({ label: 'Put my boots back on', time: 1.5, met: 1.6, at: null, pose: 'kneel', done: () => { delete g.body.off.boots; g.emit('pose'); g.say(THINK.bootsOn); } });
export const bootEntry = g => { const away = bootsAway(g); if (away) return { ...bootsOn(g), note: away.note, why: away.why, at: away.at, reach: 1.6, can: away.can, done: away.done };
  const w = g.world.bank(g.p.x, g.p.z) < -0.1; return g.body.off.boots ? { ...bootsOn(g), why: w ? 'Not while I’m standing in water' : null, note: 'Dry, and tied to my pack' } : { ...bootsOff(g), note: 'To keep them dry when I wade' }; };
export function fordEntries(g, at) {
  const way = g.fordWay, in_ = g.world.bank(g.p.x, g.p.z) < -0.2;
  if (in_ && way && Math.hypot(way.from.x - g.p.x, way.from.z - g.p.z) < 14) {      // stopped halfway
    const go = (label, to, note) => ({ in: 'Cross', label, time: 0, at: to, reach: 0.35, straight: true, note, done: () => { if (g.body.off.boots && way.boots) g.queue.unshift(bootsOn(g)); } });
    return [go('Keep going', way.to, fordWords(g, reading(g, { from: { x: g.p.x, z: g.p.z }, to: way.to }))), go('Turn back', way.from)];
  }
  const e = [], q = iceAt(g, at.x, at.z) < 0.02 && crossing(g, at.x, at.z); if (!q || g.body.off.boots && g.world.bank(g.p.x, g.p.z) < 0) return e;
  const r = reading(g, q), note = fordWords(g, r) + (staff(g) || r.risk < 0.02 ? '' : '. A long pole would steady me');
  const over = then => { g.fordWay = { from: q.from, to: q.to, boots: then.length > 0 }; g.queue.unshift({ label: 'Wade across', time: 0, at: q.to, reach: 0.35, straight: true, sure: r.risk < 0.02, done: () => {} }, ...then); };
  const line = (label, more, then, first) => e.push({ in: 'Cross', label, time: 0, at: q.from, reach: 0.15, note: more, done: () => { over(then()); if (first) g.queue.unshift(first()); } });
  if (!g.body.off.boots) line('Take my boots off and wade across', `${note}. My boots stay dry`, () => [bootsOn(g)], () => bootsOff(g));
  line('Wade straight across', g.body.off.boots ? note : `${note}. Quicker, with wet boots after`, () => []);
  e.push({ in: 'Cross', label: 'Throw a stick in and watch it', time: 1, met: 1.4, at: q.from, reach: 1.2, pose: 'look', note: 'How deep, and how strong', done: () => g.say(`${fordWords(g, r)}.${(g.season.high || 0) > 0.45 ? ' It’s running high. It’ll drop in a day or two.' : ''}`) });
  return e;
}
export function logEntry(g, t) {
  if (!spans(g, t)) return null;
  const L = trunkLength(t), end = k => ({ x: t.x + Math.sin(t.rot) * k, z: t.z + Math.cos(t.rot) * k }), a = end(0.15), b = end(L - 0.15), near = Math.hypot(a.x - g.p.x, a.z - g.p.z) < Math.hypot(b.x - g.p.x, b.z - g.p.z), from = near ? a : b, to = near ? b : a, risk = 1 - Math.exp(-logRisk(g, t) * L);
  return { label: 'Walk across on the log', time: 0, at: from, reach: 0.3, why: inTheWay(g, t.x, t.z, t.rot, L) ? 'A boulder is in the way' : null, note: [risk < 0.05 ? 'Steady enough' : risk < 0.15 ? 'Slow and careful' : 'Slippery. It’s a long way to be soaked', t.limbs > 0 ? 'The branches are in the way' : ''].filter(Boolean).join('. '), done: () => g.queue.unshift({ label: 'Cross the log', time: 0, at: to, reach: 0.25, onLog: true, done: () => {} }) };
}
