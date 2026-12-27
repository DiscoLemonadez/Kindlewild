// Finding water, and getting it where there is no stream: looking and listening for signs of it, wringing out bog moss, mopping up dew,
// catching rain off a tarp and tapping a birch. No drawing happens here.
// How much each gives is from field tests and guides: a cup of dew off soaked brush in a few minutes (Backpacker), about a gallon of sap
// a day from a good birch, for two or three weeks until the leaves come (University of Alaska Fairbanks). Moss water is brown and has to be boiled.
import { ITEMS } from './items.js';
import { clamp, smooth } from './rng.js';
import { compass, footprint, isRoof } from './shelter.js';
import { spent, spend } from './yields.js';
import { snowAt, frozenGround } from './season.js';
import { holdsFood } from './cooking.js';
import { calendar } from './starts.js';
import { isUnsure } from './nav.js';
import { THINK, pick } from './voice.js';

const rnd = Math.random, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FULL = 0.05, room = s => ITEMS[s.id].holds - (s.water || 0) - (s.snow || 0), low = s => ITEMS[s.id].name.toLowerCase();
/** What he has at hand that more water could go into. */
const vessels = g => g.goods().filter(s => ITEMS[s.id].holds);
const cantFill = s => holdsFood(s) || (s.brew ? `There’s ${s.brew.name} in it` : room(s) < FULL ? 'It’s already full' : null);
/** Raw water goes in on top of what is there. The worst of it decides how safe the whole is. foul: the chance of falling ill, as for a pond. */
export function addRaw(s, litres, foul) {
  const n = Math.min(litres, room(s)); if (n <= 0) return 0;
  s.foul = s.water > 0.02 && !s.clean ? Math.max(s.foul || 0.013, foul) : foul; s.clean = false; delete s.brew; s.water = (s.water || 0) + n; return n;
}
const drink = (g, litres, risk) => { const b = g.body; b.thirst = Math.max(0, b.thirst - litres); if (rnd() < risk * litres / 0.9) g.infect(0.4 + rnd() * 0.6, 'water'); };

// ---------- bog moss ----------
const MOSS = { each: 0.25, foul: 0.03, days: 3 }, wrung = (g, x, z) => { const [n, t] = (g.stats.wrung || {})[cell(x, z)] || [0, 0]; return Math.max(0, n - (g.t - t) / 1440 / MOSS.days * 1.5); };
const cell = (x, z) => `${Math.floor(x / 7)},${Math.floor(z / 7)}`;
/** Litres still to be had from this patch. It soaks itself full again in a few days. */
export const mossWater = (g, x, z) => Math.max(0, 1 + 0.75 * g.fuel.small + (g.world.places && g.world.places.near(x, z).length && g.world.places.ground(x, z).bog > 0.5 ? 1.5 : 0) - wrung(g, x, z));
/** The moss under the pointer, as a menu of its own, or null. */
export function mossMenu(g, at) {
  if (g.world.bogmoss(at.x, at.z) < 0.4) return null;
  const e = [], deep = snowAt(g, at.x, at.z), why = frozenGround(g) > 0.5 ? 'Frozen as hard as a board' : deep > 0.08 ? 'It’s under the snow' : mossWater(g, at.x, at.z) < 0.1 ? 'Wrung out. It needs a few days to soak itself full' : null;
  const job = (label, no, done, note, rep) => e.push({ label, time: 3.5, met: 2.3, at, reach: 1.2, pose: 'kneel', sound: 'water', why: why || no, note, rep, done: () => {
    const n = Math.min(MOSS.each, mossWater(g, at.x, at.z)); if (n <= 0) return; (g.stats.wrung ||= {})[cell(at.x, at.z)] = [wrung(g, at.x, at.z) + n, Math.round(g.t)];
    if (g.env.weather.temp < 48) g.body.numb = Math.min(0.5, g.body.numb + 0.03); g.gain('plants', 0.03); done(n); } });
  e.push({ label: 'Inspect', time: 0.5, met: 1.5, at, reach: 1.7, pose: 'look', done: () => g.say(why ? THINK.mossNo : THINK.mossLook) });
  const list = vessels(g);
  for (const s of list) job(`Wring the moss out into the ${low(s)}`, cantFill(s), n => { addRaw(s, n, MOSS.foul); g.emit('pack'); g.mull('mosswrung', 4, THINK.mossFill); }, 'Brown water, a handful at a time. It has to be boiled', 'moss' + s.id);
  if (!list.length) e.push({ label: 'Wring the moss out into something', at, why: 'Nothing to hold water. Two pieces of birch bark fold into a container' });
  job('Squeeze it into my mouth', null, n => { drink(g, n * 0.8, MOSS.foul); g.mull('mossdrink', 1, THINK.mossDrink); }, 'Brown, and not boiled');
  return { title: 'Bog moss', entries: e, target: null };
}

// ---------- dew ----------
const DEW = { each: 0.25, most: 3, foul: 0.006 };
/** How heavy the dew lies, 0 to 1: after a still, clear night in the green months, until the sun has had it. */
export function dew(g) {
  const w = g.env.weather, h = g.hour, s = g.season; if (h < 3.5 || h > 10 || s.leaves < 0.3 || s.snow > 0.03 || (s.frost || 0) > 0.1 || w.rain > 0.05 || w.temp < 34 || w.temp > 64) return 0;
  return smooth(3.5, 4.5, h) * (1 - smooth(8.5, 10, h)) * (1 - smooth(3, 7, w.wind)) * (1 - smooth(0.5, 0.85, w.cloud));
}
function dewEntries(g, put, at) {
  const k = dew(g); if (k < 0.3 || g.world.bank(at.x, at.z) < 1 || (g.roofAt(at.x, at.z).rain || 0) > 0.5) return;
  const day = 'dew' + Math.floor(g.t / 1440), why = spent(g, at.x, at.z, day) >= DEW.most ? 'I’ve had what was on this patch. Try a few steps away' : null;
  const mop = done => () => { spend(g, at.x, at.z, day); const b = g.body; if (!b.off.boots) b.feet = Math.min(1, b.feet + 0.06); b.numb = Math.min(0.5, b.numb + 0.03); g.gain('plants', 0.02); done(DEW.each * (0.6 + 0.4 * k)); };
  for (const s of vessels(g)) put('Gather', `Mop up dew and wring it into the ${low(s)}`, 5, 2.2, why || cantFill(s), mop(n => { addRaw(s, n, DEW.foul); g.emit('pack'); g.mull('dewfill', 6, THINK.dewFill); }), { rep: 'dew' + s.id, sound: 'rustle', note: 'With my sleeve, off the leaves and grass. Gone once the sun is on it' });
  put('Gather', 'Mop up dew and suck it out of my sleeve', 5, 2.2, why, mop(n => { drink(g, n, DEW.foul); g.mull('dewdrink', 6, THINK.dewDrink); }), { sound: 'rustle', note: 'Clean water, a mouthful at a time. Cold hands and wet boots' });
}

// ---------- rain off a tarp ----------
const RAIN = { share: 0.3, foul: 0.005, reach: 1 };
// The corners the water runs to: both edges of a tarp stretched flat, the low edge of one pegged down.
export function corners(t) {
  const f = footprint(t), s = t.side || 1, c = Math.cos(t.rot), q = Math.sin(t.rot), out = [];
  for (const v of t.side ? [f.to + 0.15] : [f.from - 0.1, f.to + 0.1]) for (const u of [-f.half, f.half]) out.push({ x: t.x + u * q + v * c * s, z: t.z + u * c - v * q * s });
  return out;
}
/** Litres an hour that one corner sheds. */
export const runoff = (g, t) => { const f = footprint(t); return g.env.weather.rain * f.half * 2 * (f.to - f.from) * RAIN.share * (1 - 0.7 * (t.tear || 0)) * (1 - 0.5 * (t.loose || 0)); };
const caught = (g, t) => g.things.some(p => p.type === 'pile' && !p.stack && corners(t).some(c => far(c, p) < RAIN.reach) && p.items.some(s => ITEMS[s.id].holds));
// Sets one down where it will fill. It lies there like anything else he puts down, and is picked up the same way.
function setDown(g, s, spot) {
  const it = { ...s }, was = [g.pack, ...g.things.map(t => t.items).filter(Boolean)].find(l => l.includes(s)); if (!was) return null;
  for (const k of ['id', 'n', 'wet', 'in', 'x', 'y', 'turn']) delete it[k];
  was.splice(was.indexOf(s), 1); const p = g.drop(s.id, 1, s.wet || 0, it, spot.x, spot.z); g.tidy(); g.emit('pack'); return p;
}
export function rainEntries(g, t, job, by) {
  const list = vessels(g), near = [...corners(t)].filter(c => g.world.bank(c.x, c.z) > 0.5).sort((a, b) => far(a, g.p) - far(b, g.p))[0]; if (!near) return;
  const note = caught(g, t) ? 'There’s one under it already' : g.env.weather.rain > 0.05 ? 'The whole tarp drains to that corner' : 'It fills when it rains. The whole tarp drains to that corner', more = { ...by, at: near, reach: 1, pose: 'kneel', sound: 'rustle' };
  for (const s of list) job(`Set the ${low(s)} under a corner to catch rain`, 1.2, 2, () => { if (setDown(g, s, near)) g.say(g.env.weather.rain > 0.05 ? THINK.rainSet : THINK.rainWait); }, { ...more, why: cantFill(s) || (s.clean && s.water > FULL ? 'There’s boiled water in it. Rain would spoil that' : null), note });
  if (!list.length) job('Catch rain off a corner', 1.2, 2, () => {}, { ...more, why: 'Nothing to hold water. Two pieces of birch bark fold into a container', note });
}

// ---------- birch sap ----------
const SAP = { day: 3.6, sugar: 38 };           // litres a day from a good tree while it runs, and calories in a litre
/** How well the sap runs now, 0 to 1. It stops for the year once the leaves are out. */
export function sapRun(g) {
  const day = calendar(g.t); if (day < 245 || day > 272 || g.season.leaves > 0.25) return 0;          // the middle of April to the middle of May
  return smooth(33, 46, g.env.weather.temp) * (1 - smooth(0.1, 0.25, g.season.leaves) * 0.7);
}
const sapSeason = g => { const day = calendar(g.t); return day >= 245 && day <= 272 && g.season.leaves <= 0.25; };
export function sapEntries(g, o, job, edgeWhy) {
  if (!sapSeason(g)) return;
  const tap = (g.stats.taps || {})[o.id], small = o.scale < 0.9, list = vessels(g).filter(s => !(s.brew && s.brew.kind !== 'sap')), foot = { x: o.x + clamp(g.p.x - o.x, -0.6, 0.6), z: o.z + clamp(g.p.z - o.z, -0.6, 0.6) };
  const old = tap && g.t - tap.t > 30 * 1440, note = 'It runs best on warm days, and quits when the leaves come. Most of a pot in half a day';
  const no = s => (small ? 'Too thin a tree. It needs one as thick as my thigh' : old ? 'I’ve cut this one before. One scar’s enough' : s.water > FULL && !(s.brew && s.brew.kind === 'sap') ? 'It has to be empty first' : room(s) < FULL ? 'It’s already full' : tap ? null : edgeWhy);
  for (const s of list) job(tap && !old ? `Set the ${low(s)} back under the tap` : `Tap it, and set the ${low(s)} under the drip`, tap ? 1 : 12, 2, () => {
    const at = tap ? tap : foot; if (!setDown(g, s, at)) return;
    if (!tap) { (g.stats.taps ||= {})[o.id] = { x: foot.x, z: foot.z, t: Math.round(g.t) }; g.gain('plants', 0.15); g.say(sapRun(g) > 0.3 ? THINK.sapSet : THINK.sapCold); }
  }, { why: no(s), pose: 'reach', sound: 'carve', note });
  if (!list.length) job('Tap it for sap', 12, 2, () => {}, { why: 'Needs something empty to catch it in. Two pieces of birch bark fold into a container', note });
}

// ---------- what fills by itself ----------
/** dt game minutes. */
export function stepWater(g, dt) {
  g.dripDue = (g.dripDue || 0) + dt; if (g.dripDue < 2) return; const h = g.dripDue / 60; g.dripDue = 0;
  const rain = g.env.weather.rain > 0.05, taps = Object.values(g.stats.taps || {}), run = taps.length ? sapRun(g) : 0; if (!rain && !run) return;
  const piles = g.things.filter(p => p.type === 'pile' && !p.stack && p.items.some(s => ITEMS[s.id].holds)); if (!piles.length) return;
  const cloths = rain ? g.things.filter(t => t.type === 'tarp' && isRoof(t)) : [];
  const pour = (p, litres, into) => { const s = p.items.find(s => ITEMS[s.id].holds && !holdsFood(s) && room(s) > 0.001 && (into === 'sap' ? !(s.water > FULL) || (s.brew && s.brew.kind === 'sap') : !s.brew)); if (!s) return;
    const n = Math.min(room(s), litres), full = () => room(s) < 0.02;
    if (into === 'sap') { if (!s.brew) { s.water = 0; s.brew = { kind: 'sap', name: 'birch sap', kcal: 0, made: g.t, hot: 0 }; } s.clean = true; s.water += n; s.brew.kcal += n * SAP.sugar; } else addRaw(s, n, RAIN.foul);
    g.touch(p); if (full() && far(p, g.p) < 25 && !g.asleep) g.mull(into === 'sap' ? 'sapfull' : 'rainfull', 3, into === 'sap' ? THINK.sapFull : THINK.rainFull, 'good'); };
  for (const t of cloths) for (const c of corners(t)) { const p = piles.find(p => far(p, c) < RAIN.reach); if (p) pour(p, runoff(g, t) * h, 'rain'); }
  if (run) for (const q of taps) if (g.t - q.t < 30 * 1440) { const p = piles.find(p => far(p, q) < 1); if (p) pour(p, SAP.day / 24 * h * run * 1.6, 'sap'); }          // it hardly runs in the cold of the night, so the warm hours carry more
}

// ---------- water under the ground ----------
/** How deep a hole has to be here before water seeps in, in steps of digging, or 0 where it never does. */
export function seepDepth(w, x, z) {
  const bank = w.bank(x, z); if (bank < 6 || w.bogmoss(x, z) > 0.4) return 2;
  return bank < 18 && w.height(x, z) < 1 ? 3 : 0;
}

// ---------- looking and listening ----------
const RANGE = 420;
/** The nearest open water of each kind, running and standing, walked out to in every direction. */
export function nearestWater(w, x, z, most = RANGE) {
  const best = { run: null, still: null };
  for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    for (let r = 0; r < Math.min(most, Math.max(best.run ? best.run.d : most, best.still ? best.still.d : most));) {
      const at = w.stream(x + s * r, z + c * r); if (at.d < 0) { const k = at.still ? 'still' : 'run'; if (!best[k] || r < best[k].d) best[k] = { x: x + s * r, z: z + c * r, d: r, big: at.big || 0 }; break; }
      r += clamp(at.d * 0.6, 0.8, 9);
    } }
  return best;
}
/** How far running water carries, in metres: a long way through still air, not far through wind and rain. */
export const earshot = (g, q) => (35 + 65 * (1 - smooth(1, 11, g.env.weather.wind))) * (1 - 0.5 * smooth(0.1, 1, g.env.weather.rain)) * (1 + 0.8 * q.big);
const falls = g => { const p = g.world.places && g.world.places.falls && g.world.places.falls(); return p && far(p, g.p) < 380 && g.season.ice < 0.1 ? { x: p.x, z: p.z, d: far(p, g.p) } : null; };
function mossNear(g) {
  const p = g.p; if (snowAt(g, p.x, p.z) > 0.05 || frozenGround(g) > 0.5) return null;
  for (let r = 0; r < 34; r += 2.5) for (let a = 0; a < 6.28; a += Math.max(0.2, 2.5 / (r + 1))) { const q = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; if (g.world.bogmoss(q.x, q.z) > 0.55 && mossWater(g, q.x, q.z) > 0.3) return q; }
  return null;
}
/** What gives water away from where he stands: { sign, at }. Every sign is a true one. */
export function signs(g) {
  const w = g.world, p = g.p, near = nearestWater(w, p.x, p.z), { run, still } = near, any = [run, still].filter(Boolean).sort((a, b) => a.d - b.d)[0], day = g.env.light > 0.3 && (g.env.weather.fog || 0) < 0.5, ice = g.season.ice > 0.05;
  const by = [];
  if (any && any.d < 14 && (day || !any.still)) return [{ sign: ice ? 'signIce' : 'signHere', at: any, here: true }];
  const loud = falls(g); if (loud && loud.d < 260) by.push({ sign: 'signFalls', at: loud });
  else if (run && !ice && run.d < earshot(g, run)) by.push({ sign: 'signHear', at: run });
  if (day && !by.length) {
    const bush = [...w.near(p.x, p.z, 55)].filter(o => o.kind === 'willow' && w.bank(o.x, o.z) < 14 && far(o, p) > 4).sort((a, b) => far(a, p) - far(b, p))[0]; if (bush) by.push({ sign: g.season.leaves < 0.2 ? 'signWillowBare' : 'signWillow', at: bush });
  }
  if (day && !by.length && any) {
    const h = g.hour, drop = w.height(p.x, p.z) - Math.max(0, w.height(any.x, any.z)), sun = g.weather.sun(g.t).alt;
    if (still && still.d < 320 && !ice && g.season.snow < 0.03 && sun < 0.2) by.push({ sign: h < 12 ? 'signBirdsDawn' : 'signBirdsDusk', at: still });
    else if (w.trail(p.x, p.z) > 0.2 && drop > 0.5) by.push({ sign: 'signTrail', at: any });
    else if (drop > 0.8) by.push({ sign: 'signLow', at: any });
  }
  return by;
}
function lookForWater(g) {
  const found = signs(g)[0], p = g.p, say = (k, at) => { const a = Math.atan2(at.x - p.x, at.z - p.z); return `${pick(THINK[k], g.heard)}${isUnsure(g) ? '' : ` ${pick(THINK.signWay, g.heard).replace('*', compass(at.x - p.x, at.z - p.z))}`}`; };
  g.gain('plants', 0.04);
  if (found) { p.dir = Math.atan2(found.at.x - p.x, found.at.z - p.z); g.say(found.here ? THINK[found.sign] : say(found.sign, found.at), 'good'); if (found.here) return; }
  else g.say(g.env.light < 0.3 ? THINK.signDark : THINK.signNone);
  // Water that is closer than the stream.
  if (g.season.snow > 0.05) return g.say(THINK.signSnow);
  if (g.env.weather.rain > 0.1) return g.say(THINK.signRain);
  if (dew(g) > 0.4) return g.say(THINK.signDew);
  if (g.env.light < 0.3) return;
  const moss = mossNear(g); if (moss) { if (!found) p.dir = Math.atan2(moss.x - p.x, moss.z - p.z); return g.say(far(moss, p) < 3 ? THINK.signMossHere : say('signMoss', moss)); }
  if (sapRun(g) > 0.3 && [...g.world.near(p.x, p.z, 25)].some(o => o.kind === 'birch' && o.scale >= 0.9)) g.say(THINK.signSap);
}
export const lookEntry = (g, at = null) => ({ label: 'Look and listen for water', time: 2, met: 1.3, at, reach: 1, pose: 'look', note: 'Standing still. Running water carries, and plants and animals give it away', done: () => lookForWater(g) });

/** Lines for the ground menu. */
export function waterEntries(g, put, at) { dewEntries(g, put, at); }
/** Thoughts that belong to a wet morning, or to the sap. */
export function waterHints(g, once) {
  if (g.body.thirst > 0.5 && dew(g) > 0.6 && !vessels(g).some(s => s.water > 0.3)) once('dew', 70, THINK.dewHint);
}
