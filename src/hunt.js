// Hunting: find tracks, follow them, get close, take the shot. Every stage is one job and one roll. Nothing is aimed.
// g.beasts.hunt is the trail he is on: { kind, id: whose prints, a: the animal once it is there, home, spot, next, age, nerves, cold, close, blood, dead, ghost, t }.
import { is } from './people.js';
import { spent, spend } from './yields.js';
import { BEASTS, SORTS, PREY, CARRY, R, homes, lives, lay, track, cry, newOne, flee, fall, sees, clear, shown, glance } from './animals.js';
import { ITEMS } from './items.js';
import { remember } from './journal.js';
import { THINK } from './voice.js';
import { compass } from './shelter.js';
import { sign, signWords } from './traps.js';
import { hear } from './moments.js';
import { clamp, lerp, smooth } from './rng.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), way = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), roll = p => Math.random() < p, skill = g => g.body.skills.hunt || 1;
const sight = g => Math.max(g.env.light, g.lampOn ? 0.45 : 0), alive = (g, h) => h && g.beasts.list.find(a => a.id === h.a);
export const isHeld = (g, a) => a.held > g.t;
// How a chance looks from where he stands. Never a number.
export const chance = p => (p < 0.13 ? 'A long shot' : p < 0.3 ? 'Poor odds' : p < 0.48 ? 'Fair odds' : p < 0.68 ? 'Good odds' : 'Very good odds');
const because = (p, ...why) => [chance(p), ...why.filter(Boolean)].slice(0, 3).join('. ');
const DARK = 'Too dark to see any tracks';

// ---------- 1. looking for tracks ----------
function searchOdds(g, at) {
  const w = g.world, bank = w.bank(at.x, at.z), snow = (g.season.snow || 0) > 0.015, h = g.hour, s = sign(g, at.x, at.z), env = g.env.weather;
  const been = (g.beasts.looked || []).some(q => g.t - q.t < 360 && Math.hypot(q.x - at.x, q.z - at.z) < 16), early = h < 9 || (h > 17.5 && h < 21.5), mud = bank > 0 && bank < 4;
  let p = (0.32 + s * 0.12) * (snow ? 1.6 : mud ? 1.3 : w.trail(at.x, at.z) > 0.3 ? 1.15 : 1) * (early ? 1.2 : 1) * (0.8 + skill(g) * 0.05) * (1 - 0.45 * smooth(0.05, 0.7, env.rain + (env.snow || 0))) * lerp(0.35, 1, smooth(0.1, 0.6, sight(g))) * (been ? 0.3 : 1);
  p = clamp(p, 0.02, 0.85);
  return { p, note: because(p, been ? 'I’ve been over this ground already' : snow ? 'Snow keeps every print' : mud ? 'Mud holds a print' : s ? 'Things feed around here' : 'Not much to eat here', env.rain > 0.2 ? 'The rain is washing them out' : early ? 'They move about at this hour' : '') };
}
// Whose tracks these could be. Only what really lives near here, or has passed through.
function whose(g, at) {
  const b = g.beasts, all = [], M = b.moose;
  for (const h of homes(g, at.x, at.z, 50)) if (h.kind !== 'duck' && lives(g, h) && !((b.shy || {})[h.id] > g.t)) all.push([{ kind: h.kind, home: h.id, home0: { x: h.x, z: h.z } }, { hare: 1, grouse: 0.6, squirrel: 0.35 }[h.kind] * (1.3 - Math.hypot(h.x - at.x, h.z - at.z) / 60)]);
  if (M && Math.hypot(M.x - at.x, M.z - at.z) < 240) all.push([{ kind: 'moose', id: M.id }, 0.5]);
  else if (g.t - g.came * 1440 > 1440) all.push([{ kind: 'moose', ghost: true }, 0.05]);
  let sum = 0; for (const q of all) sum += q[1]; if (!sum) return null;
  let r = R(sum); for (const q of all) if ((r -= q[1]) <= 0) return q[0]; return all[0][0];
}
export function searchJob(g, at) {
  const o = searchOdds(g, at);
  return { label: 'Look for tracks', time: 12, met: 2, at, reach: 1.4, pose: 'look', key: 'track', why: sight(g) < 0.12 ? DARK : null, note: o.note, done: () => {
    const b = g.beasts, s = sign(g, at.x, at.z), q = roll(searchOdds(g, at).p) && whose(g, at); b.looked = [...(b.looked || []).slice(-11), { x: at.x, z: at.z, t: g.t }]; g.gain('hunt', 0.012);
    if (!q) return g.say(s ? signWords(s) : THINK.noTracks);
    const age = q.ghost ? R(28, 50) : q.kind === 'moose' ? R(2, 16) : Math.min(R(0.3, 11), R(0.3, 11));
    begin(g, { ...q, age }, at); g.say(readTrack(g, b.tracks.at(-1))); if (s > 1 && q.kind === 'hare') g.mull('snarehere', 6, signWords(2));
  } };
}
// A trail begins here. The animal is put where it makes sense: near its home, but never right under his nose.
function begin(g, q, at) {
  const b = g.beasts, h = b.hunt = { kind: q.kind, id: q.id || b.next++, home: q.home, home0: q.home0, age: q.age, nerves: 0, cold: 0, ghost: !!q.ghost, t: g.t, blood: !!q.blood, dead: !!q.dead };
  const live = q.home ? b.list.find(a => a.home === q.home) : q.a ? b.list.find(a => a.id === q.a) : q.kind === 'moose' ? b.list.find(a => a.kind === 'moose') : null, big = h.kind === 'moose';
  if (live) { h.a = live.id; h.spot = { x: live.x, z: live.z }; }
  else if (q.spot) h.spot = q.spot;
  else if (big && !h.ghost) h.spot = { x: b.moose.x, z: b.moose.z };
  else for (let i = 0; i < 24; i++) { const c = q.home0 || at, r = R(6.3), d = q.home0 ? R(0, 14 + i) : R(35, 60), s = { x: c.x + Math.sin(r) * d, z: c.z + Math.cos(r) * d }; h.spot = s; if (g.world.bank(s.x, s.z) > 1.5 && far(s, at) > 27 && far(s, at) < 75) break; }
  onward(g, h, at); return h;
}
/** A trail he picks up from a sound or a sign: only the moose that is really there. False if there is none. */
export function trailFrom(g, kind, age) { if (kind === 'moose' && !g.beasts.moose) return false; return !!begin(g, kind === 'moose' ? { kind, id: g.beasts.moose.id, age } : { kind, age }, { x: g.p.x, z: g.p.z }); }
const goal = (g, h) => alive(g, h) || h.spot, CLOSE = h => (h.dead ? 1.6 : h.kind === 'moose' ? 26 : 19);
// The next stretch of prints, laid from where he stands toward the animal, never quite straight.
function onward(g, h, from) {
  const to = goal(g, h), d = far(from, to), L = Math.max(2, Math.min(h.kind === 'moose' ? 24 : 12, d - CLOSE(h) + 1.5)), k = way(from, to); let best = null;
  for (const off of [R(-0.5, 0.5), 0.2, -0.2, 0.7, -0.7, 1.1, -1.1]) { const s = { x: from.x + Math.sin(k + off) * L, z: from.z + Math.cos(k + off) * L }; if (g.world.bank(s.x, s.z) > 0.3) { best = s; break; } }
  h.next = best || { x: from.x + Math.sin(k) * L, z: from.z + Math.cos(k) * L };
  const t = g.t - h.age * 60; if (h.blood) for (let i = 1; i <= 4; i++) track(g, { kind: h.kind, id: h.id }, 1, t, lerp(from.x, h.next.x, i / 4) + R(-0.3, 0.3), lerp(from.z, h.next.z, i / 4) + R(-0.3, 0.3), way(from, h.next));
  else lay(g, { kind: h.kind, id: h.id }, from, h.next, t, t + 1);
}

// ---------- 2. following them ----------
function trailOdds(g, h) {
  const snow = (g.season.snow || 0) > 0.015, w = g.env.weather, wet = w.rain + (w.snow || 0) * 1.4;
  const p = clamp(0.78 + skill(g) * 0.022 + (snow ? 0.13 : 0) + (h.blood ? 0.12 : 0) + (h.kind === 'moose' ? 0.08 : 0) - Math.min(0.4, h.age * 0.016) - 0.3 * smooth(0.05, 0.8, wet) - 0.04 * smooth(4, 12, w.wind), 0.1, 0.97) * lerp(0.45, 1, smooth(0.1, 0.5, sight(g)));
  return { p, note: because(p * p, h.blood ? 'Blood is easy to follow' : h.age < 1.5 ? 'The edges are still sharp' : h.age > 9 ? 'They’re going soft' : '', wet > 0.2 ? (w.rain > 0.1 ? 'Rain’s taking them' : 'Snow’s filling them in') : snow ? 'Snow makes it plain' : '') };
}
const lose = g => { g.beasts.hunt = null; };
export function followJob(g) {
  const h = g.beasts.hunt; if (!h || h.close || !h.next) return null; const big = h.kind === 'moose', cold = h.cold > 0, o = trailOdds(g, h), p = cold ? clamp(0.42 + skill(g) * 0.035 + (h.blood ? 0.15 : 0), 0, 0.8) * lerp(0.4, 1, smooth(0.1, 0.5, sight(g))) : o.p; let on = false;
  return {
    label: cold ? 'Cast around for the trail' : h.blood ? 'Follow the blood' : 'Follow the tracks', time: cold ? 7 : big ? 5 : 3, met: 2.3, at: h.next, reach: 1.1, pose: 'look', key: 'follow', trail: true, why: sight(g) < 0.12 ? DARK : null,
    note: cold ? because(p, 'Walk a slow circle until it shows again') : o.note, can: () => (g.beasts.hunt === h ? null : 'There’s nothing here to follow any more.'),
    done: () => {
      g.gain('hunt', 0.01); h.t = g.t;
      if (!roll(cold ? p : trailOdds(g, h).p)) { if (++h.cold > 2) { lose(g); return g.say(THINK.trailEnds); } return g.say(cold ? THINK.castMore : THINK.trailLost); }
      if (cold) { h.cold = 0; g.say(THINK.trailBack); }
      on = arrive(g, h); if (on && !cold) g.mull('ontrail', 0.4, THINK.onTracks);
    },
    again: () => (on && g.beasts.hunt === h ? followJob(g) : null),
  };
}
// One stretch done. True if the trail goes on from here.
function arrive(g, h) {
  const at = { x: g.p.x, z: g.p.z }, d = far(at, goal(g, h)); if (d > CLOSE(h) + 2) { onward(g, h, at); return true; }
  if (h.dead) { lose(g); return false; }
  if (h.ghost) { lose(g); g.say(h.kind === 'moose' ? THINK.mooseGone : THINK.trailEnds); return false; }
  const a = bring(g, h); if (!a) { lose(g); g.say(THINK.trailEnds); return false; }
  h.close = true; a.held = g.t + 45; a.spotted = true; glance(g, a); if (!g.moment) g.sighting = { a, t: g.t, trail: true }; a.alarm = 0; a.nerves = h.nerves; if (a.state === 'flee' || a.state === 'still') a.state = 'feed'; g.p.dir = way(g.p, a);
  if (h.kind === 'moose' && g.beasts.moose && !g.beasts.moose.seen) return false;                        // seeing one has its own words
  g.say(THINK['near_' + h.kind], 'good'); return false;
}
function bring(g, h) {
  const b = g.beasts; let a = alive(g, h); if (a) return a;
  if (h.kind === 'moose') { a = b.list.find(a => a.kind === 'moose'); if (!a && b.moose) a = newOne(g, 'moose', h.spot.x, h.spot.z, { id: b.moose.id, dir: R(6.3), state: b.moose.wound ? 'rest' : 'feed' }); }
  else a = b.list.find(a => a.home === h.home) || newOne(g, h.kind, h.spot.x, h.spot.z, { home: h.home, home0: h.home0 });
  if (a) h.a = a.id; return a;
}

// ---------- 3. getting close ----------
// best, most: metres. in: how near he wants to be. p: the chance at best range for something the size of a hare, in a practised hand. hurt: what a hit does to a moose.
const ARMS = {
  bow: { p: 0.55, best: 13, most: 30, in: 13, label: 'Shoot an arrow', hurt: 0.5, kill: 0.75, big: 0.8 }, sling: { p: 0.42, best: 8, most: 18, in: 8, label: 'Shoot with the slingshot', hurt: 0.02, kill: 0.62, big: 0.8 },
  stone: { p: 0.25, best: 5, most: 12, in: 5, label: 'Throw a stone', hurt: 0.03, kill: 0.5, big: 0.8 }, stick: { p: 0.2, best: 4.5, most: 10, in: 4.5, label: 'Throw a stick', hurt: 0.01, kill: 0.45, big: 0.8 },
  spear: { p: 0.4, best: 2.4, most: 4.5, in: 2.4, label: 'Throw the spear', hurt: 0.6, kill: 0.85, big: 0.85 },
};
const loose = g => [...g.world.near(g.p.x, g.p.z, 3)].find(o => o.kind === 'stones');
const ready = { stone: g => g.has('stone') || g.has('pebble') || !!loose(g), stick: g => g.has('sticks') || g.has('digstick'), sling: g => g.has('slingshot') && g.has('pebble'), bow: g => g.has('bow') && g.has('arrow'), spear: g => g.has('spear') };
const reach = (a, k) => ARMS[k].in * (a.kind === 'moose' ? 1.4 : 1);
// How near the next approach should bring him: into range of the longest reach he has, then of the next.
function nextRange(g, a, d) { const l = Object.keys(ARMS).filter(k => ready[k](g)).map(k => reach(a, k)).filter(r => r < d - 0.6 && r > off(g, a)); return l.length ? Math.max(...l) : a.kind !== 'duck' && d > 3.4 ? 2.6 : 0; }
// How far out on the water it swims. He stalks it from the bank, never in to his waist.
const off = (g, a) => (a.kind === 'duck' ? 0.3 - g.world.bank(a.x, a.z) : 0);
function stalkOdds(g, a, slow, to) {
  const w = g.env.weather, d = far(a, g.p) || 1, wind = ((a.x - g.p.x) * Math.sin(w.from || 0) + (a.z - g.p.z) * Math.cos(w.from || 0)) / d;
  const scent = (wind > 0.35 ? 1 : wind < -0.35 ? 0 : 0.5) * smooth(0.5, 3, w.wind), loud = g.fuel.fine < 0.15 && w.rain < 0.05 && !(g.season.snow > 0.03), hush = w.rain > 0.08 || w.wind > 5;
  const p = (slow ? 0.6 : 0.24) + skill(g) * 0.028 + ({ grouse: 0.16, squirrel: 0.05, moose: 0.02, duck: -0.04 }[a.kind] || 0);
  const q = clamp(p - scent * (a.kind === 'duck' ? 0 : 0.16) - (loud ? 0.08 : 0) + (hush ? 0.07 : 0) - (a.nerves || 0) * 0.14 - smooth(8, 2, to) * 0.14 - g.load() / 60 * 0.08, 0.05, 0.93);
  return { p: q, note: because(q, scent > 0.6 && a.kind !== 'duck' ? 'The wind’s at my back' : hush ? 'The weather covers my noise' : loud ? 'Dry ground, it crackles' : '', a.nerves ? 'It’s nervous now' : '') };
}
function stalkJob(g, a, slow) {
  const d = far(a, g.p), to = nextRange(g, a, d); if (!to) return null; const o = stalkOdds(g, a, slow, to);
  return { label: slow ? 'Get closer, slowly' : 'Get closer, quickly', time: slow ? 6 : 0.3, met: slow ? 1.9 : 2.6, at: a, reach: to, creep: slow, stalk: a, dry: a.kind === 'duck', from0: d, slow, to, pose: 'look', key: slow ? 'stalk' : 'rush', can: () => gone(g, a), note: o.note, done() { if (!this.rolled && !tryStalk(g, this)) return; if (g.beasts.list.includes(a) && isHeld(g, a)) { a.held = g.t + 45; g.gain('hunt', 0.024); g.say(THINK.inRange); } } };
}
const gone = (g, a) => (g.beasts.list.includes(a) ? null : 'It’s gone.');
function tryStalk(g, job) { job.rolled = true; const a = job.stalk; if (!roll(stalkOdds(g, a, job.slow, job.to).p)) { g.gain('hunt', 0.012); if (froze(g, a)) return false; spook(g, a, true); return false; } return true; }
// A hunter stops with the foot still in the air. Most times the animal only stares, once, and there is another try.
function froze(g, a) { if (!is(g, 'hunter') || a.nerves || !roll(0.75)) return false; a.nerves = 1; a.held = g.t + 45; if (g.beasts.hunt && g.beasts.hunt.a === a.id) g.beasts.hunt.nerves = 1; g.say(THINK.froze); return true; }
// It knows. A small animal runs a little way and settles, so there may be another try. Twice frightened, it is gone for the day.
export function spook(g, a, tell) {
  const b = g.beasts; a.held = 0; a.nerves = (a.nerves || 0) + 1; if (b.hunt && b.hunt.a === a.id) b.hunt.close = false;
  if (a.kind === 'moose') { const M = b.moose, d = far(a, g.p); a.alarm = 1; if (d < 14 && roll(0.3)) charge(a, d); else bolt(g, a); if (M) M.ends = Math.max(M.ends, g.t + 400); if (tell) g.say(THINK.mooseBolt); }
  else { flee(g, a); if (tell) g.say(a.nerves > 1 ? THINK.spookedAgain : THINK.spooked); }
  if (a.state === 'climb' || a.kind === 'squirrel' || a.kind === 'duck' || (a.nerves > 2 && !a.bleeds) || CARRY[a.kind]) { if (b.hunt && b.hunt.a === a.id) lose(g); if (a.home && a.kind !== 'squirrel' && a.kind !== 'duck') (b.shy ||= {})[a.home] = g.t + 600; return; }
  trailOf(g, a);
}
export const charge = (a, d) => { a.state = 'charge'; a.left = Math.min(4, d / 6.2 + 1.2); a.near = undefined; a.past = false; };
export const bolt = (g, a) => { a.state = 'flee'; a.heading = undefined; a.dir = way(g.p, a) + R(-0.6, 0.6); a.left = R(50, 85); cry(g, 'crash', a); };
// The trail of an animal that has just run from him.
function trailOf(g, a) {
  const b = g.beasts, h = b.hunt && b.hunt.a === a.id ? b.hunt : (b.hunt = { kind: a.kind, id: a.id, home: a.home, home0: a.home0 && { x: a.home0.x, z: a.home0.z } });
  Object.assign(h, { a: a.id, id: a.id, spot: { x: a.x, z: a.z }, next: { x: a.x, z: a.z }, age: 0.02, nerves: a.nerves || 0, cold: 0, close: false, ghost: false, blood: !!a.bleeds, dead: false, t: g.t });
}

// ---------- 4. the shot ----------
const ribs = b => (b.hurts || []).reduce((n, q) => (q.kind === 'bruise' ? Math.max(n, q.size) : n), 0);
export function odds(g, a, arm) {
  const A = ARMS[arm], b = g.body, big = a.kind === 'moose', d = Math.hypot(far(a, g.p), a.up || 0), L = Math.max(sight(g), Math.min(0.5, (g.env.fire || 0) / 60));
  let k = (big ? A.big : A.p * BEASTS[a.kind].size) * (1 - smooth(A.best * (big ? 1.45 : 1.02), A.most * (big ? 1.3 : 1), d)) * (a.state === 'tree' ? 0.5 : 1) * (0.74 + skill(g) * 0.052);
  k *= lerp(0.2, 1, smooth(0.08, 0.55, L)) * (1 - 0.6 * b.numb) * (b.breath < 30 ? 0.65 : 1) * (1 - (b.hand || 0) * 0.35) * (1 - ribs(b) * 0.35) * (a.speed > 2 ? 0.18 : a.speed > 0.3 ? 0.6 : 1);
  if (arm !== 'spear') k *= 1 - 0.35 * smooth(4, 12, g.env.wind); return clamp(k, 0, 0.9);
}
function shoot(g, a, arm) {
  const A = ARMS[arm], p = g.p, b = g.beasts, d = far(a, p), hit = roll(odds(g, a, arm)), k = way(p, a) + (hit ? 0 : R(-0.09, 0.09)), past = hit ? 0 : R(0.8, arm === 'bow' ? 7 : 3), at = { x: p.x + Math.sin(k) * (d + past), z: p.z + Math.cos(k) * (d + past) };
  g.gain('hunt', 0.02);
  if (arm === 'stone') { if (g.has('stone')) { g.take('stone'); g.drop('stone', 1, 0, undefined, at.x, at.z); } else if (g.has('pebble')) g.take('pebble'); }
  else if (arm === 'sling') g.take('pebble');
  else if (arm === 'spear') { g.take('spear'); g.drop('spear', 1, 0, undefined, at.x, at.z); }
  else if (arm === 'stick' && g.has('sticks') && roll(0.15)) { const x = g.take('sticks'); g.drop('sticks', 1, x.wet, undefined, at.x, at.z); }
  else if (arm === 'bow') { g.take('arrow'); if (!hit) b.lost = [...(b.lost || []).slice(-8), { x: at.x, z: at.z, dir: k, bad: roll(0.25) }]; }
  g.emit('shot', { arm, from: { x: p.x, z: p.z }, to: hit ? { x: a.x, z: a.z, up: a.up || 0 } : at, hit });
  for (const o of b.list) if (o !== a && far(o, a) < 15) o.alarm = Math.min(1.1, (o.alarm || 0) + 0.25);
  if (a.kind === 'moose') return struck(g, a, arm, hit, d);
  if (!hit) {
    if (a.state === 'tree') { if (roll(0.5)) a.state = 'hide'; return g.say(THINK.miss); }                  // round the back of the trunk, and up
    if (roll(a.kind === 'grouse' ? 0.4 : a.kind === 'duck' ? 1 : 0.75)) { spook(g, a, false); g.say(arm === 'bow' ? THINK.arrowMiss : THINK.miss); } else { a.held = g.t + 30; g.say(THINK.missGrouse); }
    return;
  }
  cry(g, 'hit', a); a.held = 0; if (arm === 'bow') a.stuck = roll(0.65);
  const clean = roll(A.kill * (0.85 + skill(g) * 0.03)), prize = !!ITEMS[a.kind];
  if (prize && (clean || a.state === 'tree')) { a.up = 0; g.gain('hunt', 0.1); const was = b.down || []; fall(g, a); b.down = was; a.fell = { x: a.x, z: a.z }; remember(g, 'shot', a.kind); if (b.hunt && b.hunt.a === a.id) lose(g); g.first('hunt', ''); g.cheer('catch', 9); g.say(THINK['got_' + a.kind] || THINK.hare, 'good'); return; }
  a.bleeds = true; if (!prize || a.kind === 'duck') { flee(g, a); return g.say(THINK.clipped); }
  // Hurt but not down: it runs, and leaves a trail.
  flee(g, a); a.state = 'flee'; a.left = Math.max(a.left || 0, 24); a.up = 0; if (a.kind === 'grouse') { a.top = 0.8; a.span = a.left; a.air = 0; } if (roll(0.72)) a.dies = R(1.4, 5);
  track(g, a, 1); trailOf(g, a); g.say(THINK.wounded);
}
function struck(g, a, arm, hit, d) {
  const M = g.beasts.moose; if (!M) return; const A = ARMS[arm]; a.held = 0;
  if (hit) { M.wound += A.hurt * R(0.4, 1.25); a.bleeds = M.wound > 0.05; cry(g, 'hit', a); track(g, a, 1); }
  if (d < 14 && roll(hit ? 0.3 : 0.2)) { charge(a, d); cry(g, 'crash', a); } else bolt(g, a);
  a.nerves = (a.nerves || 0) + (hit ? 0 : 1); M.ends = Math.max(M.ends, g.t + 1440); trailOf(g, a); g.say(hit && A.hurt > 0.1 ? THINK.mooseHit : arm === 'bow' ? THINK.arrowMiss : THINK.mooseMiss, hit ? '' : 'bad');
}

// ---------- all the time ----------
// The animal he is after waits for the roll. Anything else that walks up to it still frightens it in the ordinary way.
export function huntFrame(g) {
  const b = g.beasts, j = g.current, h = b.hunt;
  if (j && j.stalk) {
    const a = j.stalk; if (!b.list.includes(a) || a.state === 'flee' || a.state === 'climb' || a.state === 'charge') { g.stop(true); return; }
    if (a.kind === 'duck' && j.phase === 'walk') {                                  // a duck drifts while he comes round to it. He looks for the way again, and stops at the water's edge
      if (g.world.bank(g.p.x, g.p.z) < -0.1) { g.say(THINK.noCloser); g.stop(true); return; }
      if (j.path && !j.path.length && !(j.again > 6)) { j.again = (j.again || 0) + 1; j.path = null; }
    }
    a.held = Math.max(a.held || 0, g.t + 3); if (j.phase === 'walk' && !j.rolled && far(a, g.p) < (j.from0 + j.to) / 2 && !hear(g, () => tryStalk(g, j))) g.stop(true);
  } else if (j && j.trail && h && h.a) { const a = alive(g, h); if (a && a.state !== 'flee' && a.state !== 'charge' && a.state !== 'climb' && a.state !== 'warn') a.held = g.t + 3; }
  else if (g.moving) for (const a of b.list) if (a.held > g.t && far(a, g.p) < 14) a.held = 0;            // he just walks at it
}
export function huntStep(g) {
  const b = g.beasts, h = b.hunt; if (!h) return; if (h.kind === 'moose' && b.moose && !h.ghost) { b.moose.next = Math.max(b.moose.next, g.t + 60); b.moose.ends = Math.max(b.moose.ends, g.t + 60); }
  const a = alive(g, h); if (a) { h.spot = { x: a.x, z: a.z }; if (!h.close && h.age < 0.1 && !h.cold && a.state !== 'flee') h.next = far(g.p, h.next) > 40 ? { x: a.x, z: a.z } : h.next; }
  if (h.kind === 'moose' && !h.ghost && !b.moose) { const c = g.things.find(t => t.type === 'carcass' && far(t, h.spot) < 30); if (c) Object.assign(h, { spot: { x: c.x, z: c.z }, dead: true, a: undefined, close: false }); else return lose(g); }
  if (h.close && !a && !h.dead) return lose(g);
  if (g.t - h.t > 600 || far(g.p, h.next || h.spot) > 170) lose(g);
}

// ---------- menus ----------
const paces = d => (d < 3 ? 'three paces off' : d < 7 ? 'a few paces off' : d < 13 ? 'about ten paces off' : d < 22 ? 'some twenty paces off' : 'a long way off');
// Everything he can do about one animal he can see.
export function hunting(g, a) {
  const e = [], d = far(a, g.p), here = () => gone(g, a), big = a.kind === 'moose', face = () => { g.p.dir = way(g.p, a); }, up = a.state === 'tree', runs = a.state === 'flee' || a.state === 'climb';
  if (!up) for (const slow of [true, false]) { const j = stalkJob(g, a, slow); if (j) e.push({ ...j, why: runs ? 'It’s running' : null }); }
  const shots = [];
  for (const k in ARMS) {
    const A = ARMS[k], have = ready[k](g); if (!have && !(k === 'stone' || (k === 'sling' && g.has('slingshot')) || (k === 'bow' && g.has('bow')))) continue;
    const near = d <= reach(a, k) * 1.15 || (up && d < A.most * 0.6), p = odds(g, a, k);
    const why = !have ? { stone: 'Nothing to throw. There are stones by the stream', sling: 'Needs round pebbles. The stream is full of them', bow: 'No arrows left' }[k] : up && (k === 'spear' || k === 'stick') ? 'Too high up' : !near ? 'Too far. Get closer first' : null;
    shots.push({ label: A.label, time: 0.22, met: 3, at: null, why, key: 'shot ' + k, shotAt: a, pose: k === 'bow' || k === 'sling' ? 'draw' : 'throw', can: here, start: () => { face(); if (a.state !== 'flee') a.held = Math.max(a.held || 0, g.t + 5); }, tick: face, done: () => { if (!here() && ready[k](g)) shoot(g, a, k); },
      note: because(p, big && ARMS[k].hurt < 0.1 ? 'It would hardly feel it' : '', g.body.numb > 0.35 ? 'My fingers are stiff with cold' : g.env.light < 0.3 ? 'Hard to see' : g.env.wind > 7 && k !== 'spear' ? 'The wind will push it' : a.speed > 0.3 ? 'It’s moving' : '') });
  }
  shots.sort((x, y) => !!x.why - !!y.why); return shots.some(q => !q.why) ? [...shots.filter(q => !q.why), ...e, ...shots.filter(q => q.why)] : [...e, ...shots];
}
// The menu of one animal, or of one set of tracks: { title, entries, target }. null if there is nothing to do with it.
export function beastMenu(g, a) {
  if (Array.isArray(a)) return trackMenu(g, a);
  if (!g.beasts.list.includes(a)) return null;
  const from = g.from; g.from = null; const d = far(a, g.p), here = () => gone(g, a), big = a.kind === 'moose', face = () => { g.p.dir = way(g.p, a); }, e = hunting(g, a);
  e.push({ label: big ? 'Stay still and watch it' : 'Watch it', time: big ? 6 : 1.5, met: 1.2, at: null, pose: 'stand', can: here, start: face, tick: face, note: `It’s ${paces(d)}`, done: () => { if (here()) return; if (big) { g.cheer('awe', 2.5); g.body.fear = Math.max(0, g.body.fear - 3); } else g.cheer('watch', 0.6); g.gain('hunt', 0.012); g.mull('watch ' + a.kind, 5, THINK['watch_' + a.kind] || THINK.watch_hare); } });
  e.push({ label: CARRY[a.kind] ? 'Shout and wave it off' : 'Shout', time: 0.12, met: 2.5, at: null, pose: 'reach', can: here, done: () => { g.emit('shout'); a.held = 0; if (big) { a.alarm = Math.max(a.alarm, d < 14 ? 1.2 : 0.4); if (d >= 14) bolt(g, a); } else flee(g, a); for (const o of g.beasts.list) if (o !== a && o.kind !== 'moose') { o.held = 0; o.alarm = 1.1; } g.mull('shout', 2, THINK.shout); } });
  g.from = from; return { title: big ? 'Moose' : BEASTS[a.kind].name, entries: e, target: a };
}
const when = (h, k) => (k < 3 ? (h < 5 ? 'Not long ago' : h < 30 ? 'A while ago, today or last night' : 'Old, and going soft') : h < 0.7 ? 'Minutes old, the edges still sharp' : h < 3 ? 'An hour or two old' : h < 9 ? 'Some hours old' : h < 20 ? 'From last night or so' : h < 40 ? 'A day old' : 'Two days old or more');
const WHO = { hare: ['Something small, hopping', 'Two long feet in front, two small ones behind. Snowshoe hare'], squirrel: ['Something very small', 'Tiny paired prints, from trunk to trunk. Red squirrel'], grouse: ['A bird of some kind, walking', 'Three toes, one foot before the other. Grouse'], jay: ['A small bird', 'A jay’s feet'], fox: ['Like a small dog', 'One neat line, each foot in the last one’s place. Red fox'], marten: ['Something small with claws', 'Paired prints, furry at the edges. Marten'], wolverine: ['Something heavy with claws', 'Five toes, wide as my palm. Wolverine'], duck: ['A bird of some kind, walking', 'Three toes with a web between. Duck'], moose: ['Something huge, with hooves', 'Hooves as long as my hand. Moose'] };
export function readTrack(g, q) {
  const k = g.body.skills.hunt || 1, h = (g.t - q[4]) / 60, kind = SORTS[q[0]], c = clear(g, q);
  if (q[7] === 2) return h < 6 ? 'Blood and scraps. Something was cleaned or torn up here today.' : 'Dried blood, and the smell of it still. Every nose out here knows.';
  if (c < 0.2 && k < 4 && !q[7]) return 'Something passed here. That’s all the moss will tell me.';
  const who = WHO[kind][k >= 1.8 || kind === 'moose' || kind === 'hare' ? 1 : 0], dir = compass(Math.sin(q[3]), Math.cos(q[3]));
  return `${q[7] ? `Blood. ${h < 2 ? 'Still wet' : 'Dark and dry'}. ` : ''}${who}, heading ${dir}. ${when(h, k)}.`;
}
// Prints he finds by himself can be followed too, if anything still lives at the other end.
function fromPrint(g, q) {
  const b = g.beasts, kind = SORTS[q[0]], at = { x: q[1], z: q[2] }, age = Math.max(0.02, (g.t - q[4]) / 60), h = b.hunt; if (h && h.id === q[6]) return h;
  if (kind === 'moose') return begin(g, b.moose && b.moose.id === q[6] ? { kind, id: q[6], age, blood: q[7] === 1 } : { kind, id: q[6], age, ghost: true }, at);
  if (q[7] === 1) { const d = (b.down || []).filter(o => o.kind === kind && !o.told && far(o, at) < 60).at(-1); if (d) return begin(g, { kind, id: q[6], age, blood: true, dead: true, spot: { x: d.x, z: d.z } }, at); }
  let best = null; for (const o of homes(g, at.x, at.z, 50, kind)) if (lives(g, o) && !((b.shy || {})[o.id] > g.t) && (!best || far(o, at) < far(best, at))) best = o;
  return begin(g, best ? { kind, id: q[6], age, home: best.id, home0: { x: best.x, z: best.z } } : { kind, id: q[6], age, ghost: true }, at);
}
function trackMenu(g, q) {
  const q0 = q;          // the print itself
  if (!g.beasts.tracks.includes(q)) return null; const at = { x: q[1], z: q[2] }, e = [], kind = SORTS[q[0]], h = g.beasts.hunt, mine = h && h.id === q[6];
  if (q[7] !== 2 && (PREY[kind] || kind === 'moose')) {
    const f = mine ? followJob(g) : null, o = trailOdds(g, { kind, age: (g.t - q[4]) / 60, blood: q[7] === 1 });
    if (f) e.push(f); else if (!mine) { let went = false; e.push({ label: q[7] ? 'Follow the blood' : 'Follow the tracks', time: 0.5, met: 2, at, reach: 1.4, pose: 'look', key: 'follow', note: o.note, why: sight(g) < 0.12 ? DARK : null, done: () => { went = !!fromPrint(g, q); }, again: () => (went ? followJob(g) : null) }); }
  }
  e.push({ label: 'Read them', time: 0.7, met: 1.5, at, reach: 1.4, pose: 'kneel', note: 'What it was, how long ago, and which way', done: () => { g.say(readTrack(g, q)); g.gain('hunt', 0.024); } });
  return { title: q[7] === 2 ? 'Blood and scraps' : q[7] ? 'Blood trail' : 'Tracks', entries: is(g, 'hunter') ? e.map(q => (q.label === 'Read them' ? { ...q, note: readTrack(g, q0) } : q)) : e, target: at };
}
// The hunt he is on, for the top of the ground menu: he should never have to find the exact print again.
export function huntNow(g) {
  const h = g.beasts.hunt; if (!h) return []; if (!h.close) { const f = followJob(g); return f ? [f] : []; }
  const a = alive(g, h); return a ? hunting(g, a).filter(q => !q.why) : [];
}
// Animals he can see right now, nearest first. Their menus open from any right-click, so that he never has to be hit exactly.
export function inSight(g) {
  return g.beasts.list.filter(a => a.spotted && a.state !== 'hide' && !CARRY[a.kind] && far(a, g.p) < 34 && shown(g, a.x, a.z) && sees(g, a.x, a.z) > 0.3).sort((a, b) => far(a, g.p) - far(b, g.p)).slice(0, 2);
}
// The hunted animal the view should lean toward, once he is close to it.
export const quarry = g => { if (g.moment && g.moment.a) { const a = g.moment.a; return g.beasts.list.includes(a) && !['flee', 'climb', 'hide', 'charge'].includes(a.state) && far(a, g.p) < 32 ? a : null; } const h = g.beasts && g.beasts.hunt, a = h && h.close && alive(g, h); return a && a.spotted && !['flee', 'climb', 'hide', 'charge'].includes(a.state) && far(a, g.p) < (h.kind === 'moose' ? 32 : 24) ? a : null; };
// Lines for the ground menu.
export function beastEntries(g, put, at) {
  const { label, time, met, why, done, ...more } = searchJob(g, at); put('Hunt', label, time, met, why, done, more);
  const b = g.beasts, w = g.world, lost = (b.lost || []).filter(l => Math.hypot(l.x - at.x, l.z - at.z) < 6);
  if (lost.length) put('Gather', 'Search for my arrow', 2, 2.2, null, () => {
    const l = lost.find(o => b.lost.includes(o)); if (!l) return; l.tries = (l.tries || 0) + 1;
    if (Math.random() > 0.42 * lerp(0.35, 1, Math.max(g.env.light, g.lampOn ? 0.5 : 0)) + (l.tries - 1) * 0.12) return g.say(THINK.noArrow);
    b.lost = b.lost.filter(o => o !== l); if (l.bad) return g.say(THINK.arrowBroken); g.give('arrow', 1); g.say(THINK.arrowFound, 'good');
  }, { rep: 'arrow', sound: 'rustle', note: 'It went down somewhere around here' });
  const bank = w.bank(at.x, at.z);
  if (bank < 4) put('Gather', 'Pick out round pebbles', 1.2, 2.4, g.count('pebble') >= 24 ? 'I have a pocketful' : spent(g, at.x, at.z, 'pebble') >= 6 ? 'I have picked this patch over. Try a few steps away' : null, () => { spend(g, at.x, at.z, 'pebble'); g.give('pebble', 6, 0); }, { sound: 'stone', note: 'For a slingshot, or to throw' });
}
