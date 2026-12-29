// The year closing in: frost, falling leaves, ice on the stream and snow on the ground. All of it follows from the weather.
// frost: white on open ground now, 0 to 1. snow: depth on open ground in metres. ice: thickness on the stream in metres.
// leaves: share still on the birches and bushes, 1 to 0. bloom: flowers and green plants, 1 to 0. berries: share of fruit still good, 1 to 0.
// The land is worked out hour by hour, always the same hours, so it comes out the same however fast the clock runs.
import { wears } from './people.js';
import { dared, venture } from './risk.js';
import { holdsFood } from './cooking.js';
import { isCloth, wornOf } from './canvas.js';
import { bootLeak, drench } from './furs.js';
import { remember } from './journal.js';
import { clamp, lerp, smooth, hash2 } from './rng.js';
import { ITEMS } from './items.js';
import { THINK } from './voice.js';
import { newFire } from './fire.js';
import { isRoof } from './shelter.js';
import { hangOn } from './icefall.js';
import { climb } from './steep.js';
import { depthAt } from './ford.js';
import { calendar } from './starts.js';

export const newSeason = () => ({ frost: 0, snow: 0, ice: 0, leaves: 1, bloom: 1, berries: 1 });

const START = 226, FIRST_HOUR = 13;                // August 15, early afternoon
// More than what shows. turn: share of leaves gone yellow. swe: water in the snow, in metres. fallen: all snow so far, as loose depth.
// high: how far the streams have risen after rain and thaw, 0 to about 2. fdd: freezing degree days (C) since the start. water, ground: temperatures in C. ripe: hours of frost the fruit has had.
const LAND = { frost: 0, snow: 0, ice: 0, leaves: 1, bloom: 1, berries: 1, turn: 0, swe: 0, fallen: 0, fdd: 0, water: 9, ground: 9, ripe: 0, high: 0 };
const KEYS = Object.keys(LAND);
export const STEFAN = 0.0135;                      // metres of ice for each root of a freezing degree day, in water that moves. A still lake would be about 0.02
const FRESH = 0.0085, WATER = 0.1;                  // loose snow from one hour of snowfall at rate 1, and the share of it that is water

// How far the leaves have turned by the date alone, 0 to 1, and how much of what stands there is this year's fresh green. On August 15 the first red is already showing.
export const autumnBy = t => { const d = (t / 1440) % 365; return clamp((d - 5) / 25, 0, 1) * (1 - smooth(240, 255, d)); };
export const greenBy = t => { const d = (t / 1440) % 365; return smooth(255, 262, d) * (1 - smooth(325, 363, d)); };

// One hour of weather on the land.
function hour(s, w, light, doy) {
  const n = { ...s }, c = (w.temp - 32) / 1.8, snow = w.snow || 0, clear = 1 - w.cloud, falling = w.rain + snow > 0.05;
  const skin = w.temp - clear * 6 * (1 - light);                              // open ground on a clear night is colder than the air
  // Frost: clear, still and dry, before the sun is up.
  if (skin < 31 && !falling && light < 0.5) n.frost += clear * (1 - w.wind / 25) * 0.24 * smooth(30.5, 24, skin);
  else if (skin > 31) n.frost -= (0.12 + light * clear * 0.5) * smooth(31, 36, skin) + w.rain;
  else if (light > 0.6) n.frost -= 0.04 * clear;
  n.frost = clamp(n.frost, 0, 1);

  // Snow: loose at first, settling as it lies. Warm ground eats the early falls from below.
  n.fallen += snow * FRESH; n.swe += snow * FRESH * WATER;
  const fresh = s.snow + snow * FRESH;
  n.ground += (Math.min(c, 14) - s.ground) / 24 / (s.snow > 0.05 ? 60 : 9);   // snow is a blanket for the ground too
  const melt = (Math.max(0, c) * 0.0032 + light * clear * Math.max(0, c + 1) * 0.001 + Math.max(0, n.ground) * 0.0016) / 24 + w.rain * 0.0004 * smooth(-1, 3, c);
  n.swe = Math.max(0, n.swe - melt);
  const left = fresh > 0 ? n.swe / (s.swe + snow * FRESH * WATER || 1) : 0, settled = n.swe / 0.24;
  n.snow = n.swe < 0.0002 ? 0 : Math.max(settled, fresh * left - Math.max(0, fresh * left - settled) / 24 / (c > -2 ? 3 : 11));

  // Streams rise within hours of heavy rain or a thaw, and take a day or two to go down.
  n.high = clamp(((s.high || 0) + w.rain * 0.09 + Math.min(melt, s.swe) * 130) * 0.958, 0, 2);

  // The stream: it has to give up the summer's warmth before it can freeze. Then ice thickens with the root of the cold it has had.
  n.fdd += Math.max(0, -c) / 24;
  n.water = Math.max(0, s.water + (c - s.water) / 24 / 3.5);
  if (n.water <= 0 && c < 0) n.ice = Math.sqrt(s.ice * s.ice + STEFAN * STEFAN * -c / 24 / (1 + s.snow * 1.6));
  else if (c > 0) n.ice = Math.max(0, s.ice - c * 0.0075 / 24 - (light * clear * 0.004) / 24);

  // Leaves turn by the length of the day and fall with frost and wind. Green plants and fruit are spoiled by hard cold.
  const late = doy >= START ? doy - START : doy + 365 - START;                // days since August 15
  n.turn = Math.max(s.turn, smooth(10, 34, late + (1 - s.bloom) * 3)); n.leaves = s.leaves;
  if (late > 18 && late < 250) n.leaves = Math.max(0, s.leaves - smooth(18, 38, late) / 24 / 17 * (0.6 + w.wind * 0.06 + (skin < 28 ? 0.7 : 0)));
  if (skin < 28) n.bloom = Math.max(0, s.bloom - (28 - skin) * 0.004);
  if (skin < 28) n.ripe = s.ripe + 1;
  if (n.ripe > 5) n.berries = Math.max(0, s.berries - (skin < 20 ? 3 : 1) / 24 / 14);
  // Spring: buds in May, flowers in June, fruit at the end of July.
  if (late > 262 && late < 364) {
    n.ripe = 0; n.turn = 0;
    n.leaves = Math.max(n.leaves, smooth(266, 284, late)); n.bloom = Math.max(n.bloom, smooth(268, 298, late)); n.berries = Math.max(n.berries, smooth(336, 352, late));
  }
  return n;
}

// Bring the land up to this moment. Works out every hour it has missed, so it is also right after a long sleep, or for a run saved
// before there were seasons. Returns how many hours that took.
function catchUp(g) {
  const s = g.season, at = g.t / 60, h = Math.floor(at);
  if (s.hour === undefined || s.hour > h + 1) { s.hour = Math.min(FIRST_HOUR, h); s.a = { ...LAND }; s.b = null; }
  let ran = 0;
  const step = (from, k) => { const t = k * 60 + 30; ran++; return hour(from, g.weather.at(t), g.weather.sun(t).light, (START + Math.floor(t / 1440)) % 365); };
  s.b ||= step(s.a, s.hour);
  while (s.hour < h) { s.a = s.b; s.hour++; s.b = step(s.a, s.hour); }
  const k = clamp(at - s.hour, 0, 1);
  for (const q of KEYS) s[q] = lerp(s.a[q] ?? LAND[q], s.b[q] ?? LAND[q], k);
  return ran;
}

// ---------- what lies where ----------
// Snow that has come down on a thing since it was last cleared: a fire, a pile, a roof. Trees and roofs keep some off.
export function snowOn(g, t) {
  const s = g.season; if (!(s.snow > 0) || t.f0 === undefined) return 0;
  if (!t.canopy) t.canopy = g.world.canopy(t.x, t.z) + 0.001;
  const roof = isRoof(t) || t.type === 'hut' || t.skin === 'tarp' ? 0 : g.roofAt(t.x, t.z).rain;
  return Math.min(s.snow, (s.fallen - t.f0) * 0.8) * (1 - t.canopy * 0.6) * (1 - roof);
}
export const clearSnow = (g, t) => { t.f0 = g.season.fallen; };
// Snow lying at a spot, in metres: less under thick branches, and only what is new where he has dug.
export function snowAt(g, x, z) {
  const s = g.season; if (!(s.snow > 0.001)) return 0;
  if (g.world.bank(x, z) < 0 && s.ice < 0.02) return 0;
  let d = s.snow * (1 - g.world.canopy(x, z) * 0.6);
  for (const c of s.cleared || []) if (Math.hypot(c.x - x, c.z - z) < c.r) d = Math.min(d, (s.fallen - c.f0) * 0.8);
  return d;
}
export function clearPatch(g, x, z, r) {
  const s = g.season, list = s.cleared || (s.cleared = []);
  s.cleared = list.filter(c => Math.hypot(c.x - x, c.z - z) > 0.4 || c.r > r).slice(-60); s.cleared.push({ x, z, r, f0: s.fallen });
}
// For anything that reads the ground: is there snow that takes a footprint, how deep, and how fresh.
export function snowOnGround(g) {
  const s = g.season, depth = s.snow || 0, now = g.env ? g.env.weather.snow || 0 : 0;
  return { depth, tracks: depth > 0.015, falling: now, fallen: s.fallen || 0 };      // a track made when `fallen` was f is covered once fallen - f passes its own depth
}

// His own trail through the snow, in one-metre squares: how firm, and how much had fallen when he last came by.
const MOST = 2500, cellOf = (x, z) => Math.floor(x) + ',' + Math.floor(z);
export function packedAt(g, x, z) {
  const s = g.season, c = s.trail && s.trail[cellOf(x, z)]; if (!c || !(s.snow > 0)) return 0;
  return clamp(c[0] - (s.fallen - c[1]) * 0.8 / Math.max(0.05, s.snow), 0, 1);
}
function tread(g, x, z) {
  const s = g.season, k = cellOf(x, z); if (k === g._trod) return; g._trod = k;
  if (!(s.snow > 0.03)) return;
  const firm = packedAt(g, x, z); (s.trail || (s.trail = {}))[k] = [+(firm + (1 - firm) * 0.45).toFixed(2), +s.fallen.toFixed(4)];
  g._trails = (g._trails || 0) + 1;
  if (g._trails > 200) { g._trails = 0; const all = Object.keys(s.trail); if (all.length > MOST) for (const q of all.sort((a, b) => s.trail[a][1] - s.trail[b][1] || s.trail[a][0] - s.trail[b][0]).slice(0, all.length - MOST + 400)) delete s.trail[q]; }
}
// How deep he sinks at each step.
export const wade = (g, x, z) => snowAt(g, x, z) * (1 - packedAt(g, x, z) * 0.88);

// ---------- ice ----------
export const HOLDS = 0.1;                          // a hand's breadth bears a man
// Ice grows out from the banks. The middle, where the water runs fastest, is the last to close and always the thinnest, on the river most of all.
// Still water has no such middle. It closes first, all over, and its ice grows half as thick again.
export function iceAt(g, x, z) {
  const ice = g.season.ice || 0; if (ice < 0.002) return 0;
  const w = g.world, at = w.stream(x, z); if (!at.still && ice < GOES && breakup(g).run > 0.02) return 0;          // adrift: a floe turns over under a man
  const calm = at.d < 0 && at.still ? smooth(0.004, 0.03, ice) : 0;
  return Math.max(0, ice * (1 + 0.45 * calm) - (0.06 * smooth(0.1, 1.9, -at.d) + 0.12 * (at.big || 0) * smooth(1.5, 5, -at.d)) * (1 - calm));
}
// Spring: the ice rots where it lies, then the river lets go and carries it off in floes within a few days. Still water follows a little later, in place.
// How far each has got, 0 to 1. In autumn ice this thin is still growing, so the time of year decides.
const GOES = 0.17;
export function breakup(g) {
  const ice = g.season.ice || 0, d = calendar(g.t); if (d < 205 || d > 310 || !(ice > 0)) return { run: 0, still: 0, rot: 0 };
  return { run: 1 - smooth(0.004, GOES, ice), still: 1 - smooth(0.002, 0.05, ice), rot: 1 - smooth(GOES - 0.02, 0.36, ice) };
}
// Autumn: pans of slush ice come down the open middle, more of them each cold night, until they jam and freeze together.
export const pans = g => { const d = calendar(g.t); return d > 205 && d < 340 ? 0 : smooth(0.003, 0.06, g.season.ice || 0); };
export const closed = g => (g.season.ice || 0) > 0.07;
// The skin that has grown back over a hole since it was last open.
export const skinOf = (g, t) => Math.min(iceAt(g, t.x, t.z), 0.016 * Math.sqrt(Math.max(0, (g.season.fdd || 0) - t.fdd)));
export const holeAt = (g, x, z, r = 0.9) => g.things.find(t => t.type === 'icehole' && Math.hypot(t.x - x, t.z - z) < r);
// What stands between a cup and the water here, in metres of ice.
export function lid(g, x, z) { const h = holeAt(g, x, z); return h ? skinOf(g, h) : iceAt(g, x, z); }

const CHOP = [['axe', 45, 'With the axe'], ['hatchet', 75, 'With the stone hatchet'], ['spade', 85, 'With the spade'], ['stone', 120, 'Pounding with a stone'], ['digstick', 130, 'With the digging stick'], ['pole', 150, 'With the end of a pole'], ['sticks', 190, 'With a thick stick, which is slow']];
export function chopJob(g, at, d = lid(g, at.x, at.z), after) {
  const tool = CHOP.find(c => g.has(c[0])), hole = holeAt(g, at.x, at.z), thin = d < 0.03;
  const more = { why: tool || thin ? null : 'Too thick for my heel. Needs an axe, a stone or a strong stick', pose: thin || !tool || tool[0] === 'stone' ? 'kneel' : 'chop', sound: tool && tool[0] === 'axe' ? 'chop' : 'stone', note: `${thin ? 'Only a skin. My heel will do' : `${d < 0.08 ? 'A finger or two thick' : d < 0.16 ? 'As thick as my hand is wide' : d < 0.35 ? 'Thick as my forearm is long' : 'Knee deep in ice'}. ${tool ? tool[2] : ''}`}` };
  return { label: hole ? 'Break the hole open again' : 'Chop a hole through the ice', time: 0.6 + d * (tool ? tool[1] : 40), met: thin ? 2.5 : 5, reach: 1.3, ...more, done: () => {
    const axe = g.stack('axe'); if (axe && !thin && tool[0] === 'axe') axe.dull = Math.min(1, (axe.dull || 0) + d * 0.12 * wears(g));
    if (hole) { hole.fdd = g.season.fdd; g.touch(hole); } else g.addThing({ type: 'icehole', x: at.x, z: at.z, fdd: g.season.fdd });
    g.say(hole ? THINK.holeAgain : THINK.hole); if (after) after();
  } };
}

// ---------- walking ----------
// What the ground does to a pace. Called for every frame of walking, so it only looks things up.
export function footing(g) {
  const p = g.p, deep = g.season.snow > 0.02 ? wade(g, p.x, p.z) : 0, bank = g._cover ? g._cover.bank : 9;
  const iced = bank < 0.1 && g.season.ice > 0.02 && iceAt(g, p.x, p.z) > 0.03 && !g.inWater;
  const hill = climb(g), wet = bank < -0.2 && !iced && !g.onLog ? depthAt(g, p.x, p.z) : 0, bare = g.body.off.boots ? (bank < 0 ? 0.8 : 0.6) : 1;
  return { deep, iced, speed: (1 / (1 + Math.max(0, deep - 0.05) * 2.6)) * (iced ? 0.85 : 1) * hill.speed * bare * (1 - 0.35 * smooth(0.4, 1, wet)) * (g.onLog ? 0.55 : 1), met: (1 + Math.min(0.8, Math.max(0, deep - 0.05) * 1.6)) * hill.met, slow: deep > 0.22 };
}
// After each stretch of ground covered. Returns true where ice kept him out of the water.
export function stepOn(g, x, z, moved, bank) {
  const s = g.season, b = g.body; tread(g, x, z);
  if (s.snow > 0.04 && bank > -0.25) {                                         // snow over the boot tops. Cold snow is dry snow
    const deep = wade(g, x, z), t = g.env.weather.temp;
    if (deep > 0.1) b.feet = Math.min(0.9, b.feet + bootLeak(b) * moved * Math.min(0.5, deep) * (t > 27 ? 0.0035 : t > 10 ? 0.0012 : 0.0005));
  }
  if (bank >= -0.15) { g.inWater = false; return false; }
  const thick = iceAt(g, x, z), hole = thick > 0 && holeAt(g, x, z, 0.35);
  if (g.inWater) return false;                                                 // broken through already, and wading out
  if (thick < 0.015 || (hole && skinOf(g, hole) < 0.015)) return false;        // open water
  const strain = clamp(1 - (hole ? skinOf(g, hole) : thick) / (HOLDS * (0.75 + 0.25 * (g.who.weightLb + g.load()) / 235)), 0, 1);
  if (strain > 0) {
    if (!g.onThin || g.t - g.onThin.t > 20) {                                  // the first step only groans. An order to walk stops here, so that going on is his own choice
      const go = venture(g, 'ice'); if (go === 'wait') { if (!g.moment) g.stop(true); return true; }
      g.onThin = { t: g.t, m: 0 }; if (go === 'push' || go === 'slow') { g.emit('noise'); return true; } g.say(THINK.thinIce, 'bad'); g.emit('noise'); if (g.current && g.current.phase === 'walk') g.stop(true);
    } else { g.onThin.t = g.t; g.onThin.m += moved; if (g.onThin.m > 0.8 && Math.random() < 1 - Math.exp(-moved * strain * strain * (dared(g, 'ice') === 'slow' ? 0.4 : 1.1))) { breakThrough(g, x, z, bank); return false; } }
  }
  return true;
}
export function breakThrough(g, x, z, bank) {
  const b = g.body, deep = clamp(-bank / 1.4, 0.35, 1);
  g.stop(true); g.inWater = true; g.onThin = null;
  g.addThing({ type: 'icehole', x, z, fdd: g.season.fdd, broken: true });
  b.feet = 1; b.worn.shirt = Math.max(b.worn.shirt, 0.6 * deep); b.worn.sweater = Math.max(b.worn.sweater, 0.4 * deep); b.worn.jacket = Math.max(b.worn.jacket, 0.4 * deep);
  drench(b, deep);
  b.core -= 0.5 * deep; b.breath = Math.min(b.breath, 25); b.fear = Math.min(100, b.fear + 25); b.mood = Math.max(0, b.mood - 8);
  remember(g, 'close', 'ice'); g.say(THINK.through, 'bad'); g.emit('hurt'); g.said = { ...(g.said || {}), soaked: g.t }; hangOn(g, x, z);
}

// ---------- the season at work on camp ----------
export function stepSeason(g, dt) {
  const s = g.season, ran = catchUp(g), w = g.env.weather, h = dt / 60;
  s.told ||= {};
  if (ran > 30) for (const [k, , was] of SIGNS) if (was(s, g)) s.told[k] = 1;   // a run saved before seasons: what is long past is not news
  // Snow landing on him melts into the wool, unless it is cold enough to brush off.
  const b = g.body, on = g.env.snow || 0;
  if (on > 0.02 && w.temp > 18) for (const [k, m] of [['jacket', 0.05], ['sweater', 0.03], ['shirt', 0.015]]) if (!b.off[k]) { b.worn[k] += on * m * smooth(18, 31, w.temp) * h; if (k === 'jacket') break; }
  if (g.lying && !(g.env.bed > 0.3) && !(g.inside && g.inside.type === 'hut') && snowAt(g, g.p.x, g.p.z) > 0.03) b.worn.shirt = Math.min(0.5, b.worn.shirt + 0.07 * h);
  // Snow packed into a cup melts against the body, or anywhere above freezing.
  for (const v of g.pack) if (v.snow > 0) { const k = Math.min(v.snow, (POCKET_WARM[v.in] || 0.015 * Math.max(0, (g.env.temp - 32) / 10)) * h); v.snow -= k; v.water = (v.water || 0) + k; if (v.snow < 0.005) { v.water += v.snow; v.snow = 0; } }

  for (const t of g.things) {
    if (t.f0 === undefined || t.f0 > s.fallen) t.f0 = s.fallen;
    if (t.type === 'icehole') { if (s.ice < 0.018) g.removeThing(t); continue; }
    if (t.type === 'snowwall') { if (w.temp > 32) { t.h -= ((w.temp - 32) * 0.004 + w.rain * 0.04) * h; if (t.h < 0.25) g.removeThing(t); } continue; }
    if (t.type === 'fire') { fireOnSnow(g, t, dt); continue; }
    if (!(s.snow > 0)) { if (t.sag) { t.sag = 0; g.touch(t); } continue; }
    if (isCloth(t)) {
      const load = snowOn(g, t); if (t.bare && load > 0.012) { t.bare = false; g.touch(t); } const sag = smooth(0.06, 0.26, load), was = t.sag || 0;
      if (Math.abs(sag - was) > 0.06 || (sag === 0) !== (was === 0)) { t.sag = sag; g.touch(t); }
      if (sag > 0.4 && Math.hypot(t.x - g.p.x, t.z - g.p.z) < 14) g.mull('sag', 6, THINK.sag, 'bad');
      if (load > (t.type === 'roof' ? 0.36 : 0.3)) {                                                         // cloth and cord have a limit
        g.strike(t); g.drop('tarp', 1, 0.2, wornOf(t), t.x, t.z); if (t.type === 'roof') g.drop('pole', 1, 0.2, undefined, t.x, t.z);
        if (g.inside === t) { g.inside = null; if (g.asleep) g.wake(''); }
        if (Math.hypot(t.x - g.p.x, t.z - g.p.z) < 40) g.say(THINK.tarpFell, 'bad');
      }
    }
  }
}
const POCKET_WARM = { pockets: 0.08, belt: 0.05 };
// A fire laid on snow melts its own bed, goes down with it, and drowns. One on bare ground melts a ring around itself.
function fireOnSnow(g, t, dt) {
  const f = t.fire, s = g.season, near = Math.hypot(t.x - g.p.x, t.z - g.p.z) < 2.6;
  if (f.heat > 2) t.f0 = s.fallen;                                              // nothing settles on flames
  if (t.onSnow > 0.03 && f.heat > 1) {
    const was = t.sunk || 0; t.sunk = was + dt * f.heat / 6 / (28 + t.onSnow * 130);
    if (was < 0.45 && t.sunk >= 0.45 && near && !g.asleep) g.say(THINK.sinking, 'bad');
    for (const p of f.pieces) p.wet = Math.min(1, p.wet + dt * 0.012 * t.sunk);
    if (t.sunk >= 1) {
      for (const p of f.pieces) { p.lit = false; p.wet = Math.max(0.8, p.wet); p.warm = 0; }
      f.coals = 0; f.heat = Math.min(f.heat, 0.5); f.dead = true; t.onSnow = 0; t.sunk = 0; clearPatch(g, t.x, t.z, 0.9); g.touch(t);
      if (Math.hypot(t.x - g.p.x, t.z - g.p.z) < 30) { if (g.asleep) g.wake(THINK.sank, 'bad'); else g.say(THINK.sank, 'bad'); }
    }
    return;
  }
  if (f.heat > 4 && s.snow > 0.05 && snowAt(g, t.x + 1.5, t.z) + snowAt(g, t.x - 1.5, t.z) > 0.08) {
    t.thaw = (t.thaw || 0) + dt * f.heat / 8 / 100;
    if (near) { g.body.feet = Math.min(0.8, g.body.feet + dt * 0.0035 * bootLeak(g.body)); if (t.thaw > 0.3) g.mull('slush', 30, THINK.slush); }
    if (t.thaw >= 1) { t.thaw = 0; clearPatch(g, t.x, t.z, 2.3); }
  }
}
// Snow on a roof of boughs or debris is one more layer against the cold.
export const roofSnow = (g, t) => Math.min(0.5, snowOn(g, t)) / 0.5;

// ---------- gathering ----------
// How much longer it takes to get at something on the ground here, and why.
export function buried(g, x, z) {
  const d = snowAt(g, x, z); if (d < 0.04) return { k: 1, note: '' };
  const tool = Math.max(1, ...g.atHand().map(s => ITEMS[s.id].digs || 0));
  return { k: 1 + d * 11 / Math.sqrt(tool), note: d < 0.12 ? 'Under a little snow' : `Under the snow. ${tool > 1 ? 'I have to dig for it' : 'I have to dig for it with my hands'}`, d };
}
// Frozen soil is close to stone.
export const frozenGround = g => smooth(0, -3, g.season.ground ?? 9);

// Lines for the ground menu that only the season offers. put(group, label, time, met, why, done, more) as in groundMenu.
export function seasonEntries(g, put, at, inWater) {
  const s = g.season, d = snowAt(g, at.x, at.z), dig = Math.max(1, ...g.atHand().map(q => ITEMS[q.id].digs || 0));
  if (inWater) return;
  if (!(s.snow > 0.03)) return;
  const none = d < 0.04 ? 'No snow lying here' : null;
  const hand = dig > 1 ? '' : '. A shovel would be far faster';
  put('Snow', 'Clear the snow here', 1 + d * 34 / dig, 4.4, none, () => { clearPatch(g, at.x, at.z, 1.7); g.say(THINK.cleared); }, { key: 'clear', sound: 'dig', note: `Down to the moss, two paces across${hand}` });
  put('Snow', 'Build a snow wall against the wind', 10 / Math.sqrt(dig) + 2, 4.8, s.snow < 0.12 ? 'Not enough snow yet' : g.thingsNear(at.x, at.z, 1.1).length ? 'Something is in the way' : null, () => {
    g.addThing({ type: 'snowwall', x: at.x, z: at.z, rot: g.weather.at(g.t).from, h: 1 }); g.gain('shelter', 0.06); g.say(THINK.snowwall);
  }, { key: 'snowwall', sound: 'dig', note: `Waist high, set across the wind. Shelters what is behind it${hand}` });
  for (const v of g.goods()) if (ITEMS[v.id].holds) { const room = ITEMS[v.id].holds - v.water - (v.snow || 0) * 1; put('Snow', `Pack snow into the ${ITEMS[v.id].name.toLowerCase()}`, 0.8, 1.8, none || holdsFood(v) || (room < 0.05 ? 'It’s already full' : null), () => { v.snow = (v.snow || 0) + Math.min(room, ITEMS[v.id].holds * 0.3); if (v.water > 0.02) v.clean = false; g.emit('pack'); }, { key: 'gathersnow', sound: 'rustle', note: 'Melts over a fire, or very slowly inside my clothes' }); }
  put('Snow', 'Eat some snow', 1, 1.3, none, () => { const b = g.body; b.thirst = Math.max(0, b.thirst - 0.08); b.core -= 0.11; g.mull('eatsnow', 0.5, THINK.eatSnow); }, { key: 'eatsnow', sound: 'eat', note: 'A mouthful of water, paid for in body heat' });
  const spare = { key: 'fire', sound: 'dig' };
  if (d > 0.08) {
    const lay = more => g.addThing({ type: 'fire', x: at.x, z: at.z, fire: newFire(), ...more });
    put('Snow', 'Lay two logs on the snow as a base for a fire', 2, 4, (g.count('round') >= 2 ? null : 'Needs two log lengths, cut from a felled tree'), () => { g.take('round', 2); lay({ base: true }); g.say('That’ll keep it up out of the wet. For a few hours, anyway.'); }, { ...spare, key: 'firebase', note: 'Saves digging down to the ground' });
    put('Snow', 'Stamp the snow flat for a fire', 1, 3.4, null, () => { lay({ onSnow: d * 0.5 }); g.say(THINK.stamped); }, { ...spare, key: 'firesnow', note: 'Quick, but it melts what it stands on' });
  }
}

// Melting snow over the fire. Metal goes on the flames. Bark needs hot stones, like boiling does.
export function meltEntries(g, t, job) {
  const f = t.fire, there = snowAt(g, t.x + 3, t.z) > 0.03 || g.season.snow > 0.06;
  for (const v of g.goods()) {
    const it = ITEMS[v.id], bark = v.id === 'barkpot'; if (!(it.metal || bark) || !(there || v.snow > 0)) continue;
    const what = it.name.toLowerCase(), dry = v.water < 0.05;
    job(bark ? 'Melt snow in the bark container with hot stones' : `Melt snow in the ${what}`, (dry ? 9 : 5) * (bark ? 0.8 : 1), 1.7, () => {
      const n = Math.min(it.holds - v.water, Math.max(0.25, v.snow || 0)); v.water += n; v.snow = 0; v.clean = false;
      if (bark) f.stoneHeat = 0.35; else for (const p of f.pieces) if (p.lit) p.left = Math.max(0.01, p.left - 0.03);    // heat that would have gone into the camp
      g.mull('melt', 6, THINK.melted); g.emit('pack'); g.touch(t);
    }, { rep: 'melt' + v.id, pose: 'kneel', sound: 'boil', why: holdsFood(v) ? holdsFood(v) : v.water + 0.05 > it.holds ? 'It’s full' : bark ? (dry ? 'It needs a little water in the bottom first' : f.stones < 4 ? 'First set four dry stones in the fire to heat' : f.stoneHeat > 0.75 ? null : 'The stones are not hot yet. Keep the fire going') : f.heat > 3 ? null : 'The fire is too small. Add sticks or split wood', note: dry ? 'Slow. A little water in the bottom would make it melt twice as fast, and not scorch' : 'A heap of snow makes a cup of water' });
  }
}

// ---------- moments ----------
// Each comes once in a year: [name, is it happening now, is it long past, thought].
export const dayOf = g => calendar(g.t - 345) + 1;                             // counted from August 15, whenever he came
const lateness = g => (START + Math.floor(g.t / 1440)) % 365 - START;           // days since August 15, below zero in the new year
const geese = g => 27 + Math.floor(hash2(3, 91, g.seed) * 15);
const SIGNS = [
  ['frost', (s, g) => s.frost > 0.3 && g.env.light > 0.3, s => s.ripe > 6, 'firstFrost'],
  ['geese', (s, g) => dayOf(g) > geese(g) && lateness(g) < 60 && !g.env.dark && g.hour > 8 && g.env.weather.rain + g.env.weather.snow < 0.05, (s, g) => dayOf(g) > geese(g) + 3, 'geese'],
  ['short', (s, g) => dayOf(g) > 34 && !g.env.dark && g.hour > 15, (s, g) => dayOf(g) > 45, 'shortDays'],
  ['flakes', (s, g) => g.env.weather.snow > 0.15 && g.env.light > 0.2, s => s.fallen > 0.05, 'firstFlakes'],
  ['white', (s, g) => s.snow > 0.04 && g.env.light > 0.3, s => s.snow > 0.1, 'firstSnow'],
  ['shelf', (s, g) => s.ice > 0.012 && g._cover.bank < 10 && g.env.light > 0.3, s => s.ice > 0.07, 'shelfIce'],
  ['closed', (s, g) => closed(g) && g._cover.bank < 14, s => s.ice > 0.2, 'streamClosed'],
  ['zero', (s, g) => g.env.weather.temp < 0, s => s.ice > 0.3, 'belowZero'],
  ['low', (s, g) => dayOf(g) > 80 && lateness(g) > 0 && g.env.weather.cloud < 0.6 && !g.env.dark && g.hour > 11 && g.hour < 16, (s, g) => dayOf(g) > 128, 'sunLow'],
  ['turned', (s, g) => dayOf(g) > 131 && g.env.weather.cloud < 0.6 && !g.env.dark, (s, g) => dayOf(g) > 150, 'sunBack'],
  ['melt', (s, g) => dayOf(g) > 200 && s.snow < 0.03 && s.fallen > 0.3 && g.env.light > 0.4, () => false, 'meltDone'],
];
// Someone set down in the middle of the year has not seen the rest of it. The first snow, the geese or the thaw are no news of his. By the day each is over.
const OVER = { frost: 36, geese: 45, short: 45, flakes: 60, white: 80, shelf: 60, closed: 67, zero: 180, low: 128, turned: 150, melt: 258 };
export function newcomer(g) { g.season.told = {}; for (const k in OVER) if (g.came > OVER[k]) g.season.told[k] = 1; }
export function seasonHints(g, env) {
  const s = g.season, w = env.weather, told = s.told || (s.told = {});
  const year = Math.floor((g.t - 345) / 1440 / 365); if ((told.year || 0) !== year) s.told = { year };
  if (g.asleep) return;
  for (const [k, now, , line] of SIGNS) if (!told[k] && now(s, g)) { told[k] = 1; if ((g.quiet || 0) < 6) { delete told[k]; return; } g.say(THINK[line], k === 'belowZero' ? 'bad' : ''); return; }
  if (w.snow > 0.15 && told.flakes) g.mull('snowing', 9, THINK.snowing);
  if (s.snow > 0.1 && g.moving && wade(g, g.p.x, g.p.z) > 0.28) g.mull('deep', 20, THINK.deepSnow);
  if (w.temp < 0 && s.lastCold !== undefined && s.lastCold > 12) g.mull('snap', 90, THINK.coldSnap, 'bad');   // a snap is a drop, not a level
  s.lastCold = (s.lastCold ?? w.temp) + (w.temp - (s.lastCold ?? w.temp)) * Math.min(1, (g.t - (s.lastSeen ?? g.t)) / 2880); s.lastSeen = g.t;
}

// The colour of a tree's leaves or needles at this time of the year, as red, green and blue. leaves: how much of the leaf is still up.
export function treeTone(o, t, leaves) {
  const k = 0.8 + o.tint * 0.4; if (o.kind !== 'birch') return [k * (0.9 + 0.2 * o.tint), k, k * 0.95];
  const old = 1 - greenBy(t), y = clamp((o.tint * 1.2 - 0.35) * old + autumnBy(t), 0, 1), gold = Math.min(1, (1 - leaves) * old * 2.2) * (0.6 + 0.4 * o.tint);
  return [lerp(k * lerp(0.95, 2.3, y * y), k * 2.2, gold), lerp(k * lerp(1, 1.25, y), k * 1.2, gold), lerp(k * lerp(0.9, 0.5, y), k * 0.5, gold)];
}
