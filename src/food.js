// Food that keeps and food that does not: spoiling, drying, smoking, and places to store it out of reach.
import { roomHold, roomAt, roofShare } from './rooms.js';
import { openings } from './windows.js';          // smoke drifts out by an open window
import { ITEMS, single, aging, foodWord } from './items.js';
import { bare } from './carry.js';
import { KINDS } from './world.js';
import { isLit } from './fire.js';
import { clamp, lerp, hash2 } from './rng.js';
import { THINK } from './voice.js';
import { mats } from './visits.js';
import { remember } from './journal.js';
import { stepGear, useUp } from './gear.js';
import { PLANTS, LEAN, stepLean, useful, fishRun } from './forage.js';
import { wholeFire } from './whole.js';
import { isCloth, clothSpace, clothLines, hangEntries, clothWords } from './drying.js';

// How fast each kind goes off, as a share of its life lost in a day at 70 F. Dried food hardly moves while it is dry.
const SPOIL = { meat: 1, marrow: 0.5, hide: 0.3, cooked: 0.6, hare: 0.7, squirrel: 0.8, grouse: 0.7, duck: 0.7, fillet: 1.3, cookfish: 0.8, fish: 1.1, grayling: 1.1, bigfish: 1.1, guts: 2, berries: 0.5, cranberries: 0.05, hips: 0.06, innerbark: 0.1, grubs: 0.4, fat: 0.25, tallow: 0.006, drymeat: 0.006, dryfish: 0.006, pemmican: 0.004, trailmix: 0.005 };
export const isFood = id => id in SPOIL && id !== 'hide';
const HANGS = { meat: 'drymeat', fillet: 'dryfish' };
// Cold slows it down: twice as slow for every 13 degrees, and almost stopped once it is frozen.
const warmthRate = T => Math.pow(2, (T - 70) / 13) * clamp((T - 27) / 5, 0.01, 1);
export const streamTemp = air => clamp(lerp(air, 44, 0.75), 33, 50);

// One stack, some days older. k: flies, smoke and the like.
export function ageStack(s, T, days, k = 1) {
  const r = SPOIL[s.id]; if (!r) return;
  const keeps = r < 0.02, damp = keeps && (s.wet || 0) > 0.25;
  s.age = Math.min(1, (s.age || 0) + (damp ? 0.35 * s.wet : r) * warmthRate(T) * (1 - 0.65 * (s.salt || 0)) * (1 - 0.8 * (s.dry || 0)) * k * days);
  if (T < 28 && !keeps) s.frozen = true; else if (s.frozen) delete s.frozen;
}
const merge = (g, list, id, n, wet, extra) => g.constructor.merge(list, id, n, wet, extra);

// One step of dt game minutes for everything edible, wherever it lies. The work is done a minute at a time.
export function stepFood(g, dt) {
  stepGear(g, dt);
  g.foodDue = (g.foodDue || 0) + dt; if (g.foodDue < 1) return;
  const min = g.foodDue, days = min / 1440, air = g.env.weather.temp; g.foodDue = 0;
  g.body.fruit = Math.max(0, (g.body.fruit || 0) - min / 110);      // berries on the stomach
  stepLean(g.body, min);
  if (!g.asleep && fishRun(g) > 0.5 && g.env.light > 0.2 && g._cover && g._cover.bank < 8) g.mull('fishRun', 40, THINK.fishRun, 'good');
  for (const s of g.pack) ageStack(s, lerp(air, 60, 0.15), days);
  for (const s of g.goods()) {
    if (s.brew && (s.water < 0.01 || !s.clean)) delete s.brew;
    if (!g.asleep && isFood(s.id) && SPOIL[s.id] > 0.02 && s.age > 0.6 && s.age < 0.75 && !s.frozen) g.mull('turning', 14, THINK.turning);
  }
  for (const t of g.things) {
    if (t.type === 'rack') stepRack(g, t, min, days);
    else if (t.type === 'store') {
      const T = storeTemp(t, air), w = g.env.weather;
      if (t.kind === 'hoist') { t.canopy ??= g.world.canopy(t.x, t.z); for (const s of t.items) g.wetItem(s, w.rain * (1 - t.canopy) * 0.5, 0, min); }
      for (const s of t.items) {
        ageStack(s, T, days);
        if (t.kind === 'pit') s.wet = clamp((s.wet || 0) + ((t.lined ? 0.1 : 0.4) - (s.wet || 0)) * days * 0.5, 0, 1);
        if (t.kind === 'stream') s.wet = 1;
      }
    } else if (t.items) for (const s of t.items) ageStack(s, air, days);
  }
}

/* How safe the food in this pile, pack, rack or cache is from animals, 0 (help yourself) to 1 (out of reach). A burning fire close by keeps most of them off. */
export function foodSafe(g, t) {
  const f = g.nearestFire(t.x, t.z, 4), fire = f && f.fire.heat > 1.5 ? 0.3 : 0;
  const own = t.type === 'pack' ? 0.15 : t.type === 'rack' ? (t.cover === 'netting' ? 0.55 : t.cover ? 0.3 : 0.2) : t.type === 'store' ? { hoist: t.rope ? 0.93 : 0.72, cache: 0.95, pit: 0.8, stream: 0.55, snow: 0.35 }[t.kind] : 0;
  const inn = roomHold(g, t.x, t.z), kept = 1 - (1 - own) * (1 - inn);          // behind walls, a door and a roof
  return clamp(kept + fire * (1 - kept), 0, 1);
}

// ---------- eating and drinking ----------
// Returns how many of its calories do him any good.
export function bite(g, id, x) {
  remember(g, 'ate', id);
  const a = x.age || 0, b = g.body;
  if (PLANTS[id] && (b.fruit = (b.fruit || 0) + PLANTS[id]) > 9) { b.thirst += 0.15; if (b.fruit > 11) g.infect(0.08, 'food'); g.cheer('sick', -5); g.say(THINK.berrySore, 'bad'); }
  if (x.salt > 0.4) b.thirst += 0.04;
  if (id === 'grubs') g.mull('ategrub', 5, THINK.ateGrub);
  if (a > 0.55 && SPOIL[id]) {
    if (a > 0.75) { g.cheer('bad food', -4); g.say(THINK.ateBad, 'bad'); }
    if (Math.random() < clamp((a - 0.5) * 1.8, 0, 0.9)) g.infect(0.25 + clamp((a - 0.55) / 0.45, 0, 1) * 0.6, 'food');
  }
  return useful(g, ITEMS[id].kcal, LEAN[id]);
}
export const sore = g => ((g.body.fruit || 0) > 13 ? 'My stomach won’t take any more of those today' : null);
// A share of the broth or tea goes down with the water.
export function sip(g, s, n) {
  const q = s.brew, b = g.body; if (!q || !(s.water > 0)) return;
  const k = Math.min(1, n / s.water), took = q.kcal * k, got = useful(g, took, q.lean);
  b.gut += got; b.eaten += got; q.kcal -= took;
  if (g.t < q.hot && b.core < 37) b.core = Math.min(37, b.core + 0.3 * n);      // half a litre of hot drink warms a big man about a sixth of a degree
  g.cheer('hot drink', (g.t < q.hot ? 3 : 1) * n * 2);
  if (q.kind === 'broth' && g.t - q.made > 2 * 1440 * (g.env.weather.temp < 40 ? 3 : 1)) { g.say(THINK.ateBad, 'bad'); if (Math.random() < 0.6) g.infect(0.5, 'food'); }
  else g.mull('sip' + q.kind, 2, q.kind === 'tea' ? THINK.tea : THINK.broth, 'good');
}
export function pourBrew(from, to, n) {
  const q = from.brew; if (!q) { return; }
  const k = Math.min(1, n / from.water), kcal = q.kcal * k; q.kcal -= kcal;
  to.brew = to.brew ? { ...to.brew, kcal: to.brew.kcal + kcal } : { ...q, kcal };
}

// ---------- berries ----------
// Every bush is different, the birds have been at some of them, and the season thins them all out.
const crops = new Map();
export function berriesOn(g, o) {
  if (o.kind === 'cranberry') return mats(g, o);
  const key = g.seed + o.id; let r = crops.get(key);
  if (r === undefined) { r = hash2(Math.round(o.x * 10), Math.round(o.z * 10), g.seed + 611); crops.set(key, r); }
  const n = r < 0.33 ? 0 : r < 0.72 ? 1 : r < 0.95 ? 2 : 3;
  return Math.floor(n * clamp(g.season.berries, 0, 1) + (g.season.berries > 0.98 ? 0 : (r * 37) % 1));
}
export const noBerries = (g, o) => ((o.left && o.left.berries) || 0) >= berriesOn(g, o);

// ---------- at the fire ----------
export function cookEntries(g, t, f, job) {
  wholeFire(g, t, f, job);
  const seen = new Set();
  for (const v of g.atHand()) if (ITEMS[v.id].holds && (ITEMS[v.id].metal || v.id === 'barkpot') && !seen.has(v.id)) {
    seen.add(v.id); const it = ITEMS[v.id], what = it.name.toLowerCase(), bark = v.id === 'barkpot';
    const hot = bark ? (f.stones < 4 ? 'First set four dry stones in the fire to heat' : f.stoneHeat > 0.75 ? null : 'The stones are not hot yet. Keep the fire going') : f.heat > 2.6 ? null : 'The fire is too small. Add sticks';
    const water = v.water < 0.4 ? 'It needs water in it first' : v.brew ? `There’s ${v.brew.name} in it already` : hot;
    const brew = (kind, name, kcal) => { v.clean = true; v.brew = { kind, name, kcal, made: g.t, hot: g.t + 60 }; if (bark) f.stoneHeat = 0.35; g.gain('fire', 0.03); g.first('water', ''); g.say(kind === 'tea' ? THINK.teaMade : THINK.brothMade, 'good'); g.emit('pack'); };
    if (v.id !== 'steel') for (const [id, n, kcal, name] of [['fillet', 1, 280, 'fish broth'], ['meat', 1, 285, 'meat broth'], ['bone', 2, 130, 'bone broth'], ['guts', 1, 110, 'thin gut soup']]) if (g.count(id) >= n) {
      const with_ = id === 'fillet' || id === 'meat' ? (g.has('bone') ? 'bone' : g.has('guts') ? 'guts' : null) : null;
      job(`Simmer ${name} in the ${what}`, 22, 1.5, () => { const x = g.take(id, n); let more = 0; if (with_) { g.take(with_); more = 70; } brew('broth', name, kcal + more); if (x.age > 0.75) v.brew.made = -1e6; if (id === 'meat') v.brew.lean = 0.75; }, { why: water, uses: [id, v.id], pose: 'kneel', sound: 'boil', note: with_ ? `With the ${ITEMS[with_].name.toLowerCase()} in it too. Hot food and water in one` : 'Hot food and water in one' });
    }
    if (g.has('boughs')) job(`Steep spruce needles in the ${what}`, 7, 1.5, () => { g.take('boughs'); brew('tea', 'spruce tea', 4); }, { why: water, uses: ['boughs', v.id], pose: 'kneel', sound: 'boil', note: 'Warm and green, and good for the teeth' });
    if (v.id === 'pot' && g.has('fat')) job(`Render the fat in the ${what} (${g.count('fat')})`, 7, 1.6, () => { const x = g.take('fat'); g.give('tallow', 1, 0, { age: (x.age || 0) * 0.5 }); g.mull('render', 3, THINK.rendered); }, { rep: 'render', uses: ['fat', 'pot'], why: v.water > 0.05 ? 'The pot has to be empty first' : hot, pose: 'kneel', sound: 'boil', note: 'Melted, strained and set hard, it keeps for months' });
  }
}

// ---------- drying rack ----------
const RACK = 18, holdsOf = t => (t.loft ? 36 : RACK) - clothSpace(t);
export const rackCount = t => t.items.reduce((n, s) => n + (isCloth(s.id) ? 0 : s.n), 0);
// Smoke does two things: it dries, and it keeps the flies off. A big fire cooks the meat instead.
const smokeOn = (g, t) => { const room = t.loft && roomAt(g, t.x, t.z); if (room) return g.things.some(q => q.type === 'fire' && isLit(q.fire) && (q.fire.heat > 0.7 || q.fire.coals > 0.8) && roomAt(g, q.x, q.z) === room) ? 1 : 0; const f = g.nearestFire(t.x, t.z, 2.7); return !f ? 0 : f.fire.heat > 7.5 ? 2 : isLit(f.fire) && (f.fire.heat > 0.7 || f.fire.coals > 0.8) ? 1 : 0; };
function stepRack(g, t, min, days) {
  if (!t.items.length) return;
  const w = g.env.weather, h = min / 60; t.canopy ??= g.world.canopy(t.x, t.z); t.still ??= g.world.windShelter(t.x, t.z); t.open ??= g.world.open(t.x, t.z);
  const smoke = smokeOn(g, t), rain = (w.rain + (w.snow || 0) * 0.3) * (1 - g.roofAt(t.x, t.z).rain) * (1 - t.canopy) * (t.cover === 'poncho' ? 0.12 : 1);
  const air = (0.008 + 0.04 * (1 - w.cloud) * g.env.light * (0.35 + 0.65 * t.open) + 0.0022 * Math.min(10, w.wind * (1 - t.still * 0.6))) * clamp((w.temp - 15) / 38, 0.12, 1.2);
  const fast = rain > 0.05 ? -0.07 * rain : air + (smoke ? (t.loft ? 0.09 * (1 - Math.min(0.5, openings(roomAt(g, t.x, t.z)) * 0.22)) : 0.055) : 0), flies = w.temp > 48 && rain < 0.05 && g.env.light > 0.2 && !smoke && g.season.frost < 0.3 ? 1.2 : 0;
  t.hot = smoke === 2 ? (t.hot || 0) + min : 0; let changed = false;
  for (const s of t.items) {
    if (isCloth(s.id)) continue;                              // see drying.js
    g.wetItem(s, rain, smoke ? 30 : 0, min);
    if (!HANGS[s.id]) { ageStack(s, w.temp, days, smoke ? 0.5 : 1); continue; }
    ageStack(s, w.temp, days, (smoke ? 0.45 : 1) * (1 + flies * (1 - (s.salt || 0)) * (1 - (s.dry || 0))));
    if (t.hot > 25 && (s.dry || 0) < 0.6) { s.id = ITEMS[s.id].raw; s.age = (s.age || 0) * 0.8; delete s.dry; changed = true; g.mull('rackhot', 1, THINK.rackHot); continue; }
    const was = Math.floor((s.dry || 0) * 3); s.dry = clamp((s.dry || 0) + fast * h * (fast > 0 ? 1 + 0.5 * (s.salt || 0) : 1), 0, 1);
    if (s.dry >= 1) { s.id = HANGS[s.id]; s.age *= 0.4; delete s.dry; delete s.salt; s.wet = 0; changed = true; if (Math.hypot(t.x - g.p.x, t.z - g.p.z) < 25) g.mull('rackdone', 3, THINK.rackDone, 'good'); } else if (Math.floor(s.dry * 3) !== was) changed = true;
  }
  if (rain > 0.12 && !g.asleep && t.items.some(s => HANGS[s.id])) g.mull('rackrain', 8, THINK.rackRain, 'bad');
  if (changed) g.touch(t);
}
function hang(g, t, id) {
  const x = g.take(id); if (!x.n) return;
  merge(g, t.items, id, 1, x.wet * 0.5, { age: x.age || 0, dry: x.dry || 0, salt: x.salt || 0 }); g.touch(t);
}
/** Poles hung under a finished roof turn any room into a smokehouse. Offered on its walls. */
export function loftEntry(g, room, job) {
  if (!room || room.open || roofShare(room.roof) < 1 || (room.lodge && !['wigwam', 'pithouse'].includes(room.lodge.kind)) || g.things.some(t => t.loft && roomAt(g, t.x, t.z) === room)) return;
  const why = g.count('pole') < 2 ? 'Needs two long poles' : g.count('cord') < 2 ? 'Needs two lengths of cord' : null, turn = room.d > room.w;
  job('Hang drying poles under the roof', 5, 3, () => { g.take('pole', 2); g.take('cord', 2); g.addThing({ type: 'rack', loft: true, x: room.x, z: room.z, rot: turn ? Math.PI / 2 : 0, wide: Math.min(2.6, Math.max(room.w, room.d) * (room.round ? 0.7 : 1) - 0.3), deep: Math.min(1.8, Math.min(room.w, room.d) * 0.7), ...(room.lodge ? { wide: room.round ? 2 : 1.7, deep: 1.4, high: room.round ? 1.5 : 1.3 } : {}), items: [] }); g.say(THINK.lofted); }, { reach: 2.6, pose: 'reach', sound: 'wood', uses: ['pole', 'cord'], why, note: 'With a small fire below, meat and fish smoke up there. Holds twice what a rack does' });
}
function rackMenu(g, t, at, e, job) {
  const n = rackCount(t), by = { pose: 'reach', sound: 'rustle' }, edge = g.edge() ? null : 'Needs a cutting edge, to cut it thin';
  e.push({ label: 'Look at it', time: 0, at, reach: 3, done: () => g.say(rackWords(g, t)) });
  for (const id in HANGS) if (g.has(id)) job(`Cut the ${ITEMS[id].name.toLowerCase()} thin and hang it (${g.count(id)})`, 1.6, 1.9, () => { hang(g, t, id); g.mull('hung', 6, THINK.hung); }, { ...by, rep: 'hang ' + id, uses: [id], why: edge || (n >= holdsOf(t) ? t.loft ? 'The poles are full' : 'The rack is full' : null), note: 'Sun and wind take a few dry days. Over a small smoky fire it takes most of one' });
  if (!g.has('meat') && !g.has('fillet') && !n) e.push({ label: 'Hang meat or fish to dry', at, why: 'I have none that’s raw and cleaned' });
  clothLines(g, t, e, at, 1.6); hangEntries(g, t, e, at, 1.6);
  for (const s of t.items) if (!isCloth(s.id)) job(`Take down the ${ITEMS[s.id].name.toLowerCase()}${s.n > 1 ? ` (all ${s.n})` : ''}${foodWord(s) ? ', ' + foodWord(s) : ''}`, 0.3 + s.n * 0.15, 1.9, takeOut(g, t, s), by);
  for (const [id, label, note] of [['netting', 'Cover it with netting', 'Keeps birds from helping themselves'], ['poncho', 'Spread the poncho over it', 'Keeps the rain off. I get wet instead']]) if (!t.cover && !t.loft && g.has(id)) job(label, 1.5, 2, () => { const s = g.stack(id); if (!s) return; t.keep = { ...bare(s) }; t.keepWet = s.wet; g.take(id, 1, s); t.cover = id; g.touch(t); }, { ...by, uses: [id], note });
  if (t.cover) job(`Take the ${t.cover} off it`, 1, 1.9, () => uncover(g, t), by);
  if (t.loft) { job('Take the poles down', 2, 2.6, () => { spill(g, t); g.removeThing(t); g.drop('pole', 2, 0.1, undefined, t.x, t.z); g.give('cord', 2, 0.1); }, by); return { title: 'Drying poles', entries: e, target: t }; }
  job('Take the rack apart', 2, 2.6, () => { spill(g, t); uncover(g, t); g.removeThing(t); g.drop('sticks', 2, 0.2, undefined, t.x, t.z); g.give('cord', 1, 0.2); }, by);
  return { title: 'Drying rack', entries: e, target: t };
}
const uncover = (g, t) => { if (!t.cover) return; g.drop(t.cover, 1, t.keepWet || 0, t.keep || {}, t.x, t.z); t.cover = null; g.touch(t); };
const spill = (g, t) => { for (const s of t.items) g.drop(s.id, s.n, s.wet || 0, single(s.id) ? bare(s) : aging(s), t.x, t.z); t.items = []; };
function rackWords(g, t) {
  if (!t.items.length) return 'Empty. Thin strips of meat or fish go over the poles.';
  if (t.items.some(s => isCloth(s.id))) { const food = t.items.filter(s => !isCloth(s.id)), it = clothWords(g, t); return food.length ? `${it} ${rackWords(g, { ...t, items: food })}` : it; }
  const raw = t.items.filter(s => HANGS[s.id]), old = Math.max(0, ...t.items.map(s => (s.id in HANGS ? s.age || 0 : 0))), smoke = smokeOn(g, t);
  if (!raw.length) return 'Dry through. It can come down and go somewhere safe.';
  const d = raw.reduce((n, s) => n + (s.dry || 0) * s.n, 0) / raw.reduce((n, s) => n + s.n, 0);
  return `${d < 0.15 ? 'Still wet and soft.' : d < 0.45 ? 'A skin has formed. The middle is soft.' : d < 0.8 ? 'It bends like leather. Getting there.' : 'Nearly stiff. Not long now.'} ${old > 0.75 ? 'It’s gone sour before it dried.' : old > 0.5 ? 'It’s starting to smell.' : ''} ${smoke === 2 ? 'That fire’s so hot it’s cooking.' : smoke ? 'The smoke keeps the flies off.' : g.env.weather.temp > 48 ? 'Flies are all over it. A little smoke would stop that.' : ''}`.replace(/ +/g, ' ').trim();
}

// ---------- stores: hung in a tree, under stones, in the stream, in the snow ----------
const STORES = {
  hoist: { title: 'Food hung in a tree', put: 'Hang up', out: 'Lower it for', group: 'Hang up' }, pit: { title: 'Cold cache', put: 'Put in', out: 'Take out', lb: 90, group: 'Put in' },
  cache: { title: 'Raised cache', put: 'Put up', out: 'Bring down', lb: 250, group: 'Put up' },
  stream: { title: 'Net bag in the stream', put: 'Put in', out: 'Take out', lb: 25, group: 'Put in' }, snow: { title: 'Food in the snow', put: 'Bury', out: 'Dig out', lb: 120, group: 'Bury' },
};
const roomOf = t => (t.kind === 'hoist' ? (t.rope ? 160 : t.bag ? 26 : 14) : STORES[t.kind].lb);      // a rope over a thick limb lifts a quarter of a big animal
function storeTemp(t, air) {
  if (t.kind === 'pit') return air > 38 ? lerp(air, 38, 0.82) : lerp(air, 34, 0.6);      // the ground here is never far from frozen
  if (t.kind === 'stream') return streamTemp(air);
  if (t.kind === 'snow') return air > 31 ? 32 : lerp(31, air, 0.4);
  return air - 3;                                                                       // shade and moving air
}
// Move as much of a kind as the place will bear. Every stack keeps its own state.
function putIn(g, t, want) {
  let left = false, moved = 0;
  for (const s of [...g.goods()]) if (want(s)) while (s.n > 0) {
    if (!storeHolds(g, t, s)) { left = true; break; }
    merge(g, t.items, s.id, 1, s.wet || 0, single(s.id) ? bare(s) : aging(s)); s.n--; moved++;
  }
  g.tidy(); g.touch(t);
  if (left) g.say(THINK.storeFull);
  return moved;
}
const takeOut = (g, t, s) => () => {
  while (s.n > 0) { if (!g.put(s.id, s.wet || 0, single(s.id) ? bare(s) : aging(s))) { g.say(THINK.full); break; } s.n--; }
  t.items = t.items.filter(i => i.n > 0); g.touch(t); g.emit('pack');
};
const eatable = s => isFood(s.id) || (ITEMS[s.id].kill && true);
/** What reaching into a store takes. The bag screen uses it too. */
export function storeHand(t) {
  const up = t.kind === 'hoist' || t.kind === 'cache';
  return { time: up ? (t.rope ? 1 : 1.6) : t.kind === 'pit' ? 1.6 : t.kind === 'snow' ? 1.4 : 0.8, met: up ? 3.4 : 2.8, pose: up ? 'reach' : 'kneel', sound: up ? 'rustle' : t.kind === 'pit' ? 'stone' : t.kind === 'stream' ? 'water' : 'rustle', reach: t.kind === 'cache' ? 1.9 : 1.5 };
}
export const storeName = t => STORES[t.kind].title;
export const storeHolds = (g, t, s) => g.weigh(t.items) + g.weigh([{ ...s, n: 1 }]) <= roomOf(t);
function storeMenu(g, t, at, e, job) {
  const S = STORES[t.kind], up = t.kind === 'hoist' || t.kind === 'cache', { time: slow, met, ...by } = storeHand(t), food = g.goods().filter(eatable);
  e.push({ label: 'Look inside', time: 0, at, reach: 2, done: () => g.emit('open', t) }, { label: 'Look it over', time: 0, at, reach: 3.2, done: () => g.say(storeWords(g, t)) });
  if (food.length) job(`${S.put} all the food I have`, slow + 1, met, () => putIn(g, t, eatable), { ...by, uses: [...new Set(food.map(s => s.id))] });
  for (const id of new Set(g.goods().filter(s => !['pole', 'round', 'thinlog'].includes(s.id)).map(s => s.id))) job(`${ITEMS[id].name}`, slow, met, () => putIn(g, t, s => s.id === id), { ...by, in: S.group });
  for (const s of t.items) job(`${S.out} the ${ITEMS[s.id].name.toLowerCase()}${s.n > 1 ? ` (all ${s.n})` : ''}${foodWord(s) ? ', ' + foodWord(s) : ''}`, slow, met, takeOut(g, t, s), by);
  if (t.kind === 'pit' && !t.lined) job('Line it with birch bark', 3, 2.2, () => { g.take('bark', 3); t.lined = 1; g.touch(t); g.say(THINK.lined); }, { ...by, uses: ['bark'], why: g.count('bark') >= 3 ? null : 'Needs three pieces of birch bark', note: 'Keeps the damp of the soil off dried food' });
  if (t.kind === 'hoist' && !t.rope && !t.bag && g.has('netbag')) job('Put it in the net bag', 1.5, 2.4, () => { g.take('netbag'); t.bag = 1; g.touch(t); }, { ...by, uses: ['netbag'], note: 'Holds nearly twice as much on the same cord' });
  if (t.kind === 'cache') { job('Bring everything down', slow + 1, met, () => { spill(g, t); t.items = []; g.touch(t); }, { ...by, why: t.items.length ? null : 'Nothing in it' }); return { title: S.title, entries: e, target: t }; }
  job({ hoist: 'Take it all down', pit: 'Lift the stones off and empty it', stream: 'Pull it out', snow: 'Dig it all out' }[t.kind], slow + 1, met, () => {
    spill(g, t); g.removeThing(t);
    if (up) { if (t.rope) g.give('rope', 1, 0, t.rope); else g.give('cord', 2, 0.1); if (t.bag) g.give('netbag', 1); }
    if (t.kind === 'pit') { g.drop('stone', 4, 0.1, undefined, t.x + 0.9, t.z); g.addThing({ type: 'pit', x: t.x, z: t.z, depth: t.depth || 2 }); }
    if (t.kind === 'stream') g.give('netbag', 1, 0.9);
  }, by);
  return { title: S.title, entries: e, target: t };
}
function storeWords(g, t) {
  if (!t.items.length) return 'Nothing in it.';
  const bad = t.items.filter(s => (s.age || 0) > 0.55), k = g.weigh(t.items) / roomOf(t);
  return `${{ cache: 'High, dry and shut. Nothing climbs that without the ladder.', hoist: t.rope ? 'High and well away from the trunk. A bear could look at it all night.' : 'As high as cord will hold it. Something that climbs might still try.', pit: t.lined ? 'Cold and dark under the stones, and the bark keeps it dry.' : 'Cold and dark under the stones, and a little damp.', stream: 'It hangs in the cold water. It won’t keep forever.', snow: g.season.snow > 0.05 ? 'Frozen in. Only the snow hides it.' : 'The snow has melted off it.' }[t.kind]}${k > 0.85 ? ' It won’t take much more.' : ''}${bad.length ? ` The ${ITEMS[bad[0].id].name.toLowerCase()} has started to turn.` : ''}`;
}
// Trees with a limb that will bear a load. Offered on the tree itself.
const HOIST = new Set(['spruce', 'birch']);
export function hoistEntries(g, e, o) {
  if (!HOIST.has(o.kind) || o.gone || g.things.some(t => t.type === 'store' && t.tree === o.id)) return;
  const rope = g.goods().find(s => s.id === 'rope') || g.stack('rope'), long = rope && (rope.used || 0) < 0.6, cord = g.count('cord') >= 2, food = g.goods().some(eatable);
  if (!food && !rope) return;
  e.push({ label: 'Hang food from a high limb', time: long ? 4 : 6, met: 3.2, at: { x: o.x, z: o.z }, reach: 1.3, pose: 'reach', sound: 'rustle', uses: ['rope', 'cord', 'netbag'], key: 'hoist',
    why: !food ? 'I have no food to hang' : long || cord ? null : rope ? 'What is left of the rope is too short. Two lengths of cord would do' : 'Needs rope, or two lengths of cord',
    note: long ? 'Rope goes high, and lifts heavy loads' : 'Cord hangs it lower, and holds only a small bundle',
    can: () => (!g.goods().some(eatable) ? 'I have no food to hang.' : (long ? g.has('rope') : g.count('cord') >= 2) ? null : 'I left the rope behind.'),
    done: () => {
      const a = Math.atan2(g.p.x - o.x, g.p.z - o.z), t = { type: 'store', kind: 'hoist', tree: o.id, x: o.x + Math.sin(a) * 1.05, z: o.z + Math.cos(a) * 1.05, rot: a, items: [] };
      if (long) { const s = g.stack('rope'); t.rope = { used: s.used || 0 }; g.take('rope', 1, s); } else { g.take('cord', 2); if (g.has('netbag')) { g.take('netbag'); t.bag = 1; } }
      g.addThing(t); putIn(g, t, eatable); g.gain('knots', 0.15); g.say(t.rope ? THINK.hoistRope : THINK.hoistCord, 'good');
    } });
}
// When the tree comes down, so does what hung in it.
export function comeDown(g, id) {
  for (const t of [...g.things]) if (t.type === 'store' && t.tree === id) { spill(g, t); g.removeThing(t); if (t.rope) g.drop('rope', 1, 0, t.rope, t.x, t.z); else g.drop('cord', 2, 0, undefined, t.x, t.z); if (t.bag) g.drop('netbag', 1, 0, {}, t.x, t.z); }
}
export function foodPit(g, t, at, job, by) {
  if (t.seep) return;
  job('Make it a cold cache for food', 3, 3, () => { g.take('stone', 4); g.removeThing(t); g.addThing({ type: 'store', kind: 'pit', x: t.x, z: t.z, items: [], depth: t.depth }); g.say(THINK.cache, 'good'); }, { ...by, sound: 'stone', uses: ['stone', 'spade'], why: t.depth < 2 ? 'Dig it knee deep first' : g.count('stone') >= 4 ? null : `Needs four stones to cover it, I have ${g.count('stone')}`, note: 'Food down there stays cold, and the stones keep most animals out' });
}

// Lines for the ground menu, and the menus of the things made here (racks and caches). null for things that are not food's.
export function foodEntries(g, put, at, inWater) {
  const needs = (id, n, what) => (g.count(id) >= n ? null : what);
  if (inWater) {
    if (g.has('netbag')) put('Fish', 'Sink food in the stream in the net bag', 1.5, 2, g.season.ice > 0.02 ? 'The stream has frozen over' : g.goods().some(eatable) ? null : 'I have no food to keep cold', () => { if (!g.take('netbag').n) return; const t = g.addThing({ type: 'store', kind: 'stream', x: at.x, z: at.z, rot: g.p.dir, items: [] }); putIn(g, t, s => eatable(s) && !/^dry|pemmican|trailmix|tallow|berries|hips|innerbark/.test(s.id)); g.say(THINK.sunk); }, { key: 'sink', sound: 'water', uses: ['netbag'], note: 'The water is as cold as a cellar. Meat and fish keep for days longer' });
    return;
  }
  const w = g.world, solid = [...w.near(at.x, at.z, 0.9)].some(o => KINDS[o.kind].solid), close = g.thingsNear(at.x, at.z, 1.5).some(t => !['pile', 'pack', 'fire', 'tarp', 'leanto'].includes(t.type)) || g.thingsNear(at.x, at.z, 0.95, 'fire').length > 0;
  const spot = w.slope(at.x, at.z) > 0.45 ? 'Too steep' : solid ? 'Too close to a tree or rock' : close ? 'Too close to what is already here' : null;
  put('Build', 'Lash up a drying rack', 9, 3, needs('sticks', 2, 'Needs two bundles of sticks') || needs('cord', 2, 'Needs two lengths of cord'), () => {
    g.take('sticks', 2); g.take('cord', 2); const f = g.nearestFire(at.x, at.z, 3);
    g.addThing({ type: 'rack', x: at.x, z: at.z, rot: at.rot ?? (f ? Math.atan2(f.x - at.x, f.z - at.z) + Math.PI / 2 : g.p.dir), items: [] }); g.gain('knots', 0.15); g.say(THINK.rack);
  }, { key: 'rack', sound: 'wood', can: () => (g.count('sticks') >= 2 && g.count('cord') >= 2 ? null : 'I don’t have what it takes any more.'), note: 'For drying meat and fish. Close beside a small fire it works far better' });
  if (g.season.snow > 0.18 && g.goods().some(eatable)) put('Build', 'Bury food in the snow', 2 / (g.has('spade') ? 1.6 : 1), 3, spot, () => { const t = g.addThing({ type: 'store', kind: 'snow', x: at.x, z: at.z, items: [] }); putIn(g, t, eatable); g.say(THINK.snowed); }, { key: 'snow', sound: 'dig', uses: ['spade'], note: 'It freezes and stays frozen, but a fox can smell through snow' });
}
export function foodMenu(g, t, at, e, job) { return t.type === 'rack' ? rackMenu(g, t, at, e, job) : t.type === 'store' ? storeMenu(g, t, at, e, job) : null; }

// ---------- salt ----------
// Rubbed on raw meat and fish: it keeps longer, dries faster, and the flies leave it alone.
export function saltJob(g, id) {
  const s = g.goods().find(q => q.id === id && !(q.salt > 0.5)); if (!s) return null;
  return { label: `Rub salt on the ${ITEMS[id].name.toLowerCase()}`, time: 0.6, met: 1.6, at: null, pose: 'kneel', sound: 'rustle', why: g.has('salt') ? null : 'Needs salt', note: 'Keeps about twice as long, and dries faster',
    done: () => { const x = g.take(id, 1, s); if (!x.n) return; useUp(g, 'salt', 1 / 24); g.give(id, 1, x.wet, { age: x.age || 0, dry: x.dry || 0, salt: 1 }); g.mull('salted', 6, THINK.salted); }, again: () => (g.has('salt') ? saltJob(g, id) : null) };
}
