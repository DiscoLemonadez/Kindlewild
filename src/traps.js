// Snares, deadfalls, fish traps, nets, lines and weirs. They work on their own, but only the player checks them.
import { is, bites } from './people.js';
import { THINK } from './voice.js';
import { ITEMS } from './items.js';
import { clamp, lerp, smooth, hash2 } from './rng.js';
import { ageStack, streamTemp } from './food.js';
import { useUp, wearNet } from './gear.js';
import { hareUse, useOf } from './animals.js';
import { KINDS } from './world.js';
import { lid } from './season.js';
import { bankBy } from './ford.js';
import { stillWater } from './visits.js';
import { fishRun, landFish } from './forage.js';

// rate: chance of a catch in one full day and night, by how good the place is. Hunger stays the hard part.
// In the stream it is the rate in the best pool there is, before anything has been taken out of it.
export const TRAPS = {
  snare:    { name: 'Snare', needs: { cord: 1, twigs: 1 }, time: 3, water: false, prey: 'hare', rate: [0.012, 0.048, 0.072], set: 'Set a snare', done: 'The loop hangs a hand above the ground. Now I leave it alone.', note: 'For hares. Works far better on fresh tracks. Now and then one chews through the cord' },
  wiresnare:{ name: 'Wire snare', needs: { wire: 1, twigs: 1 }, time: 2, water: false, prey: 'hare', rate: [0.013, 0.05, 0.076], set: 'Set a wire snare', done: 'It holds its shape by itself. Nothing chews through that.', note: 'For hares. Holds its loop, and can’t be chewed' },
  mesh:     { name: 'Net snare', needs: { netting: 1, sticks: 1 }, parts: 1, time: 5, water: false, prey: 'hare', rate: [0.013, 0.05, 0.08], set: 'Hang a net snare across a run', done: 'It hangs loose enough to tangle whatever runs into it.', note: 'Loose mesh across a hare’s path. Uses part of the roll of netting' },
  deadfall: { name: 'Deadfall trap', needs: { stone: 2, sticks: 1 }, time: 4, water: false, prey: 'squirrel', rate: [0.05, 0.12, 0.22], set: 'Build a deadfall trap', done: 'One nudge and the stones come down.', note: 'For squirrels. Stones propped on a notched stick. It wants bait' },
  birdsnare:{ name: 'Grouse snare', needs: { cord: 1, twigs: 2 }, time: 5, water: false, prey: 'grouse', day: true, rate: [0.004, 0.05, 0.1], set: 'Set a grouse snare', done: 'A little fence, one gap, and a loop in the gap. A grouse would rather walk round than fly over.', note: 'For grouse. A low brush fence with a loop in the only gap. Best where I’ve seen one or its tracks' },
  squirrelpole:{ name: 'Squirrel pole', needs: { pole: 1, cord: 2 }, time: 7, water: false, prey: 'squirrel', day: true, rate: [0.03, 0.14, 0.26], set: 'Lean a squirrel pole on a spruce', done: 'It leans on the trunk with loops all along it. Squirrels can’t resist a shortcut.', note: 'For squirrels. A pole against a spruce, hung with small loops. It needs no bait' },
  basket:   { name: 'Fish trap', needs: { twigs: 3, cord: 1 }, time: 12, water: true, prey: 'fish', rate: 0.5, room: 2, wear: 0.045, set: 'Weave and set a fish trap', done: 'The mouth faces downstream, and there’s a cord to pull it in by. Easy to swim into, hard to leave.', note: 'A woven basket set in the stream' },
  net:      { name: 'Knotted net', needs: { cord: 4, stone: 2 }, time: 14, water: true, prey: 'fish', rate: 0.9, room: 3, wear: 0.055, mesh: true, set: 'Knot and set a gill net', done: 'Stones hold the bottom, the current hangs it open, and a cord brings it back to me.', note: 'Slow to knot. It wants a pool, and somebody to look after it' },
  gillnet:  { name: 'Gill net', needs: { gillnet: 1 }, time: 6, water: true, prey: 'fish', rate: 2.1, room: 4, wear: 0.03, mesh: true, set: 'Set the gill net', done: 'Corks up, weights down, and a cord back to the bank. I can haul it in with dry feet.', note: 'Across a deep, slow pool. It can be taken up and moved' },
  line:     { name: 'Set line', needs: { hooks: 1 }, time: 3, water: true, prey: 'fish', rate: 0.42, room: 1, set: 'Set a baited line', done: 'Tied off to the bank. Now it fishes without me.', note: 'A baited hook left in the water' },
  weir:     { name: 'Fish weir', needs: { stone: 6 }, time: 20, water: true, prey: 'fish', rate: 1, room: 6, wear: 0.025, alive: true, set: 'Start a fish weir', done: 'The first stones are in. It has to reach from bank to bank, with one gap.', note: 'A wall of stones across a narrow stream that leads fish into a pen. A few hours of cold, wet work' },
};
export const lacks = (g, needs) => Object.keys(needs).filter(k => g.count(k) < needs[k]).map(k => ITEMS[k].name.toLowerCase() + (needs[k] > 1 ? ` × ${needs[k]}` : ''));
export const needWhy = (g, needs) => { const l = lacks(g, needs); return l.length ? `Needs ${l.join(' and ')}` : null; };

// How much small game uses a place, 0 to 2: paths worn through the moss, and brush to feed on and hide in.
export function sign(g, x, z) {
  const w = g.world, brush = [...w.near(x, z, 7)].filter(o => !o.gone && ['blueberry', 'dwarf', 'willow'].includes(o.kind)).length;
  const u = hareUse(g, x, z), s = w.trail(x, z) * 0.7 + Math.min(1, brush / 5) * 0.4 - w.open(x, z) * 0.3 + u * 0.9;      // the hares themselves count most
  return u > 0.25 && s > 0.8 ? 2 : s > 0.4 ? 1 : 0;
}
// The same for what a trap is meant to catch.
const signFor = (g, T, x, z) => { if (!T.day) return sign(g, x, z); const u = useOf(g, T.prey, x, z); return u > 0.5 ? 2 : u > 0.05 ? 1 : 0; };
const WORDS = {
  grouse: ['No droppings, no dust baths. Grouse don’t come through here.', 'One feather, and a few old droppings. A grouse passes now and then.', 'Fresh droppings, and scratched-up needles. A grouse feeds right here.'],
  squirrel: ['No cones chewed up. Nobody lives in these trees.', 'A few old cone scales. A squirrel comes by now and then.', 'A whole heap of fresh cone scales. A squirrel lives right here.'],
};
// The spruce a squirrel pole would lean on, and where its foot goes.
function leanOn(g, at) {
  let t = at.on && !at.on.gone ? at.on : null; if (!at.on) for (const o of g.world.near(at.x, at.z, 2.8)) if (o.kind === 'spruce' && !o.gone && (!t || Math.hypot(o.x - at.x, o.z - at.z) < Math.hypot(t.x - at.x, t.z - at.z))) t = o;
  if (!t) return null; const k = Math.atan2(t.x - at.x, t.z - at.z), d = KINDS.spruce.solid * t.scale + 1.15; return { x: t.x - Math.sin(k) * d, z: t.z - Math.cos(k) * d, rot: k, tree: t.id };
}
// The same line on the tree itself, on the side he comes from.
export function poleOn(g, e, o) {
  const k = Math.atan2(g.p.x - o.x, g.p.z - o.z), d = KINDS.spruce.solid * o.scale + 1.15, at = { x: o.x + Math.sin(k) * d, z: o.z + Math.cos(k) * d, on: o }; if (g.world.bank(at.x, at.z) < 0.5) return;
  trapEntries(g, (group, label, time, met, why, done, more = {}) => { if (more.key === 'squirrelpole') e.push({ label: 'Lean a squirrel pole on it', time, met, at, reach: 1.2, why, pose: 'kneel', done, ...more }); }, at, false);
}
export const signWords = n => ['No tracks. Nothing comes through here often.', 'A few old droppings, and a stem bitten off at an angle. Hares pass now and then.', 'Fresh droppings, and a path worn through the moss. This is where a snare belongs.'][n];

// ---------- the stream ----------
// Fish hold in the deep, wide, slow places and hurry through the riffles between. Each stretch of about fourteen metres holds only so many.
export function water(g, x, z) {
  const calm = stillWater(g, x, z); if (calm) return calm;
  const w = g.world, k = w.nearest(x, z);
  const width = w.riverWidth(k, z); let deep = 0;
  for (let d = -2.4; d <= 2.4; d += 0.6) deep = Math.max(deep, -w.height(x + d, z));
  const cell = Math.floor(z / 14), rich = (0.45 + 0.75 * hash2(k, cell, g.seed + 733)) * (w.isRiver(k, z) ? 1.2 : 1);
  return { width, deep, here: -w.height(x, z), pool: w.isRiver(k, z) ? smooth(0.55, 1.5, deep) : smooth(2, 3.9, width) * 0.45 + smooth(0.18, 0.5, deep) * 0.55, rich, key: `${k}:${cell}` };
}
const REFILL = 12 * 1440;                         // others move in from up and down the stream, over weeks
export function stock(g, key) { const s = g.stats.spots && g.stats.spots[key]; return s ? 1 - (1 - s.left) * Math.exp(-(g.t - s.t) / REFILL) : 1; }
export function fishOut(g, key, share) { (g.stats.spots ||= {})[key] = { left: Math.max(0.03, stock(g, key) - share * (1 - 0.6 * fishRun(g))), t: g.t }; }
const TAKEN = 0.055, MANY = 2.2;                  // most fish are small, so there are more of them
// How well a place fishes for something left in the water, 0 to about 1.2.
const fishy = (g, q) => (0.1 + 0.9 * q.pool) * q.rich * stock(g, q.key) * MANY * (1 + 1.2 * fishRun(g));
// They feed when the light is low.
const feeding = l => (l > 0.75 ? 0.55 : l > 0.12 ? 1.7 : 0.75);
const BAIT = { guts: 1, grubs: 1, meat: 0.8, fillet: 0.85, berries: 0.3, cranberries: 0.2 };
const bait = g => Object.keys(BAIT).find(id => g.has(id));
const NOBAIT = 'Needs bait. Guts, grubs from a rotten log, or a scrap of meat';
const breaker = g => ['axe', 'hatchet', 'spade', 'stone'].find(id => g.has(id));
const hooksIn = g => { const s = g.stack('hooks'); return s ? 8 - Math.round((s.used || 0) * 8) : 0; };
const hookOut = (g, n = 1) => { const s = g.goods().find(q => q.id === 'hooks' && (q.used || 0) < 0.99) || g.stack('hooks'); if (s) { s.used = clamp((s.used || 0) + n / 8, 0, 1); g.emit('pack'); } else if (n < 0) g.give('hooks', 1, 0, { used: 1 + n / 8 }); };

// A place worth stopping at, and what a fisher sees in it at a glance.
export const good = (g, q) => q.pool > 0.55 && q.rich * stock(g, q.key) > 0.75;
function holding(g, q) {
  const s = q.rich * stock(g, q.key); if (q.bare || !q.rich) return 'Nothing lives in this';
  return q.pool < 0.35 ? 'They only hurry through here' : stock(g, q.key) < 0.45 ? 'I’ve thinned them out. It wants a rest' : q.pool > 0.55 && s > 0.85 ? 'They’re holding here, plenty of them' : s > 0.6 ? 'A few are holding here' : 'It looks right, but few are home';
}
function waterWords(g, q) {
  if (q.bare) return 'I can see the bottom nearly all the way out. This freezes solid in winter, or close to it. Bugs, not fish. A deeper pond, maybe.';
  if (q.still && !q.rich) return 'Black water over black muck. Nothing swims in this.';
  const s = stock(g, q.key), out = [q.lake ? 'Clear and cold. The bottom goes down in steps, green, then blue, then nothing.' : q.still ? 'Deep, brown and still. Something is making rings out there.' : q.pool > 0.62 ? 'Deep and slow. If I were a fish, I’d live here.' : q.pool > 0.35 ? 'Knee deep, with some slack water. A few fish might rest here.' : 'Quick and shallow. Fish go through here, but they don’t stay.'];
  if (!q.still && fishRun(g) > 0.4) out.push('They’re on the move. Dark backs, one after another, all going downstream.');
  if (s < 0.45) out.push('I’ve taken most of what was in here. Better to rest it and try another bend.'); else if (q.pool > 0.35 && q.rich * s > 0.85) out.push('Something just turned over down there. Big, too.'); else if (q.pool > 0.35 && q.rich < 0.65) out.push('It looks right, but nothing moves in it.');
  if (q.width < 2.6) out.push('It’s narrow enough to block with stones.');
  return out.join(' ');
}

const near = (g, x, z, kind) => g.thingsNear(x, z, kind === 'line' ? 2 : 5, 'trap').some(t => kind !== 'line' || t.trap === 'line' || Math.hypot(t.x - x, t.z - z) < 1.5);
// Nets, traps and lines are thrown and pulled from the bank, on a cord tied off there. Only a weir is built standing in the water.
export function trapEntries(g, put, at, inWater) {
  const bank = inWater ? bankBy(g, at) : at;
  const open = inWater && lid(g, at.x, at.z) < 0.022;                         // a hole he has already chopped
  const q = inWater && water(g, at.x, at.z), ice = g.season.ice || 0, frozen = inWater && ice > 0.02;
  for (const kind in TRAPS) {
    const T = TRAPS[kind]; if (T.water !== inWater) continue;
    const special = kind === 'line' ? (!g.has('hooks') ? null : hooksIn(g) < 1 ? 'All my hooks are out already' : bait(g) ? null : NOBAIT) : kind === 'weir' ? (q.width > 3.3 ? 'Too wide to wall off here. Find a narrow place' : null) : T.parts ? (g.has('netting') && !g.edge() ? 'Needs a cutting edge' : null) : kind === 'squirrelpole' ? (leanOn(g, at) ? null : 'It has to lean on a spruce') : null;
    const stopped = frozen ? (kind !== 'line' ? 'The water has frozen over' : open || breaker(g) ? null : 'Needs an axe or a stone to open the ice') : null;
    put(inWater ? 'Fish' : 'Trap', T.set, T.time + (frozen && !open ? 6 : 0), T.time > 15 ? 4.4 : 2.2, near(g, at.x, at.z, kind) ? 'Too close to my other trap' : needWhy(g, T.needs) || special || stopped, () => {
      const t = { type: 'trap', trap: kind, x: at.x, z: at.z, rot: g.p.dir, sign: inWater ? 1 : signFor(g, T, at.x, at.z), caught: null, n: 0, set: g.t, tied: kind === 'weir' || kind === 'gillnet' ? 1 : 0.86 + g.body.skills.knots * 0.05 };
      if (kind === 'gillnet') { const s = g.stack('gillnet'); t.wear = s.wear || 0; g.take('gillnet', 1, s); }
      else if (kind === 'line') { hookOut(g); t.bait = bait(g); g.take(t.bait); t.baited = g.t; }
      else if (T.parts) { useUp(g, 'netting', T.parts / 4); g.take('sticks'); }
      else for (const k in T.needs) g.take(k, T.needs[k]);
      if (kind === 'weir') { t.work = 1; g.body.feet = Math.min(1, g.body.feet + 0.5); }
      if (T.mesh) { let c = q; t.rot = streamDir(g, at.x, at.z); t.wide = clamp(c.width * 0.8, 1.2, 2.6); }
      if (kind === 'squirrelpole') { const l = leanOn(g, at); if (l) { t.x = l.x; t.z = l.z; t.rot = l.rot; t.tree = l.tree; } }
      if (kind === 'weir') { t.rot = streamDir(g, at.x, at.z); t.wide = q.width; }
      if (inWater && kind !== 'weir' && bank !== at) t.tie = { x: bank.x, z: bank.z };
      g.addThing(t); g.gain('knots', 0.1); g.say(T.done);
      if (inWater && q.pool < 0.3 && kind !== 'weir') g.mull('shallow', 3, THINK.shallow);
    }, { key: kind, ...(inWater && kind !== 'weir' ? { at: bank, dry: true, reach: 0.9 } : {}), note: T.note, can: () => (needWhy(g, T.needs) || (kind === 'line' && !bait(g)) || (kind === 'squirrelpole' && !leanOn(g, at)) ? 'I don’t have what it takes any more.' : null), sound: kind === 'weir' ? 'stone' : inWater ? 'water' : 'carve', uses: Object.keys(T.needs) });
  }
  if (inWater) fishEntries(g, put, at, q, frozen, open, bank);
}
// Which way the stream runs here, so that a net can be hung across it.
const streamDir = (g, x, z) => { const w = g.world, k = w.nearest(x, z); return Math.atan2(w.riverCentre(k, z + 1.5) - w.riverCentre(k, z - 1.5), 3); };

// ---------- fishing by hand ----------
function gotOne(g, q, n, how) { fishOut(g, q.key, TAKEN * n); landFish(g, n, 0.6); g.first('catch', ''); g.cheer('catch', 8); g.gain('fish', 0.08); g.say(n > 1 ? THINK.haul : how, 'good'); }
function fishEntries(g, put, at, q, frozen, open, bank) {
  const b = g.body, light = g.env.light, shut = frozen ? 'The stream has frozen over' : null;
  put('Fish', 'Watch the water for fish', 1.5, 1.3, null, () => g.say(waterWords(g, q)), { pose: 'look', key: 'watch', at: bank, dry: true, note: is(g, 'fisher') ? holding(g, q) : 'Pools hold fish. Riffles don’t' });
  // A hand line: patience, and a bite now and then. It goes on until something takes it, or the bait is gone.
  const hand = () => {
    const why = !g.has('hooks') ? 'Needs hooks and line' : hooksIn(g) < 1 ? 'All my hooks are out already' : !bait(g) ? NOBAIT : frozen && !open && !breaker(g) ? 'Needs an axe or a stone to open the ice' : null; let bit = false;
    return ['Fish', 'Fish with a hand line', 12, 1.35, why, () => {
      const id = bait(g); if (!id) { bit = true; return; }
      const rate = 0.62 * fishy(g, q) * BAIT[id] * feeding(g.env.light) * (g.env.weather.rain > 0.8 ? 0.6 : 1) * bites(g);
      if (Math.random() < 1 - Math.exp(-rate * 0.2)) { bit = true; g.take(id); return gotOne(g, q, 1, THINK.lineGot); }
      if (Math.random() < 0.3) { g.take(id); if (!bait(g)) { bit = true; g.say(THINK.baitGone); return; } }
      if (Math.random() < 0.012) { hookOut(g); bit = true; g.say(THINK.snagged, 'bad'); return; }
      g.mull('noBite', 1, THINK.noBite);
    }, { key: 'hand', at: bank, dry: true, sound: 'water', uses: ['hooks'], note: is(g, 'fisher') ? holding(g, q) : 'Slow. Best in a pool, with the light low', again: () => { if (bit) return null; const [, label, time, met, w, done, more] = hand(); return w ? null : { label, time, met, at, reach: 1.5, pose: 'kneel', why: w, done, ...more }; } }];
  };
  put(...hand());
  const swing = (id, label, time, met, why, odds, miss, note, wet) => { const one = () => { let hit = false; const w = !g.has(id) ? `Needs a ${ITEMS[id].name.toLowerCase()}` : shut || why(); return ['Fish', label, time, met, w, () => {
    if (id !== 'spear') { const s = g.stack(id); wearNet(g, s, 0.01); }
    b.feet = Math.min(1, b.feet + wet);
    if (Math.random() < odds() * bites(g) / 0.96) { hit = true; return gotOne(g, q, 1, THINK.fishGot); }
    g.mull('miss' + id, 1, miss);
  }, { key: id, sound: 'water', uses: [id], note, again: () => { if (hit) return null; const [, l, t, m, y, done, more] = one(); return y ? null : { label: l, time: t, met: m, at, reach: 1.5, pose: 'kneel', done, ...more }; } }]; }; if (g.has(id)) put(...one()); };
  swing('dipnet', 'Dip for fish', 8, 2.8, () => (q.width > 3.6 ? 'Too wide. They go around it. Find a narrow place' : null), () => 0.085 * q.rich * stock(g, q.key) * feeding(light) * (1.2 - q.pool * 0.5), THINK.missDip, 'In a narrow run they have to come past me. Better at dusk', 0.12);
  swing('spear', 'Spear fish in the shallows', 10, 2.2, () => (light < 0.4 && !g.lampOn ? 'Too dark to see them' : g.env.weather.rain > 0.3 ? 'The rain breaks up the water. I can’t see in' : q.here > 0.42 ? 'Too deep here for a spear' : null), () => 0.1 * fishy(g, q) * (g.lampOn && light < 0.4 ? 1.5 : 1), THINK.missSpear, 'Stand still, aim low. They are never where they look', 0.1);
  if (g.has('seine')) put('Fish', 'Drag the net through', 12, 5.2, shut || (q.width > 4.2 ? 'Too wide to close off alone' : null), () => {
    const s = g.stack('seine'), f = fishy(g, q); let n = 0; for (let i = 0; i < 4; i++) if (Math.random() < 0.2 * f * bites(g) / 0.96) n++;
    wearNet(g, s, 0.07); b.feet = 1; b.worn.shirt = Math.min(0.5, b.worn.shirt + 0.12); fishOut(g, q.key, 0.14);
    if (n) gotOne(g, q, n, THINK.fishGot); else g.say(THINK.missSeine);
  }, { key: 'seine', sound: 'water', uses: ['seine'], note: 'Cold, wet and quick. It frightens what it doesn’t catch, so the place needs a rest after' });
}

// ---------- what happens while nobody is looking ----------
export function stepTraps(g, dt) {
  g.trapDue = (g.trapDue || 0) + dt; if (g.trapDue < 1) return;
  const min = g.trapDue, days = min / 1440, w = g.env.weather; g.trapDue = 0;
  for (const t of g.things) if (t.type === 'trap') TRAPS[t.trap].water ? stepWater(g, t, min, days, w) : stepLand(g, t, min, w);
}
function stepLand(g, t, min, w) {
  const T = TRAPS[t.trap];
  if (t.n) { const s = { id: T.prey, n: 1, age: t.age || 0 }; ageStack(s, w.temp, min / 1440); t.age = s.age; }
  if (t.bait && g.t - t.baited > 3 * 1440 / (1 + w.rain)) { t.bait = null; }
  const k = t.trap === 'deadfall' && !t.bait ? 0.6 : 1;
  if (t.n < 1 && !t.broken && Math.random() < T.rate[t.sign] * k * (0.95 + 0.05 * (g.body.skills.hunt || 1)) * (t.tied || 1) * (T.day ? (g.env.dark ? 0.012 : 0.055) : g.env.dark ? 0.085 : 0.02) * min / 60) {
    if (t.trap === 'snare' && Math.random() < 0.12) { t.broken = true; g.touch(t); return; }      // it was caught, and it had teeth
    t.n = 1; t.caught = T.prey; t.since = g.t; t.age = 0; t.bait = null; g.touch(t);
  } else if (t.n && g.t - t.since > 30 * 60) { t.n = 0; t.caught = null; t.robbed = true; g.touch(t); }
}
function stepWater(g, t, min, days, w) {
  const T = TRAPS[t.trap], ice = g.season.ice || 0, q = t.q ||= water(g, t.x, t.z);
  if (t.n && !T.alive) { const s = { id: 'fish', n: 1, age: t.age || 0 }; ageStack(s, streamTemp(w.temp), days); t.age = s.age; }
  if (ice > 0.03 && t.trap !== 'line') { if (!t.iced) { t.iced = true; g.touch(t); } t.wear = Math.min(1, (t.wear || 0) + (T.mesh ? 0.16 : 0.05) * days); return; }      // ice takes hold of it, and pulls
  if (t.iced && ice < 0.01) { t.iced = false; g.touch(t); }
  if (T.wear) {
    const was = Math.floor((t.wear || 0) * 4); t.wear = Math.min(1, (t.wear || 0) + (T.wear + Math.max(0, w.rain - 0.9) * (T.alive ? 1.4 : 0.5)) * days * (is(g, 'fisher') ? 0.5 : 1));
    if (T.mesh) { const falling = g.season.leaves > 0.08 && g.season.leaves < 0.95; t.weed = Math.min(1, (t.weed || 0) + (0.15 + (falling ? 0.2 : 0) + w.rain * 0.3) * days); }
    if (Math.floor(t.wear * 4) !== was) g.touch(t);
  }
  if (t.trap === 'line') { if (t.bait && g.t - t.baited > 1.6 * 1440) t.bait = null; if (!t.bait || t.broken) return; }
  if (t.trap === 'weir' && (t.work || 0) < 4) return;
  if (t.n >= T.room) return;
  const place = t.trap === 'weir' ? 0.75 * q.rich * stock(g, q.key) * MANY * (1 + 1.2 * fishRun(g)) : fishy(g, q), sound = (1 - Math.pow(t.wear || 0, 1.5)) * (1 - 0.8 * (t.weed || 0)) * (t.bait ? BAIT[t.bait] || 0.5 : 1);
  if (Math.random() < 1 - Math.exp(-T.rate * (t.tied || 1) * place * sound * feeding(g.env.light) * days)) {
    if (t.trap === 'line' && Math.random() < 0.1) { t.broken = true; g.touch(t); return; }
    t.age = (t.age || 0) * t.n / (t.n + 1); t.n++; t.caught = 'fish'; t.since = g.t; if (t.trap === 'line') t.bait = null; fishOut(g, q.key, TAKEN); if (T.mesh) t.wear = Math.min(1, (t.wear || 0) + (is(g, 'fisher') ? 0.0075 : 0.015)); g.touch(t);
  }
}

// ---------- the menu of one ----------
const collect = (g, t) => { if (!t.n) return 0; const T = TRAPS[t.trap], n = t.n; t.n = 0; t.caught = null; g.touch(t); if (T.water) landFish(g, n, 0.6, t.age ? { age: t.age } : undefined); else g.give(T.prey, n, 0, t.age ? { age: t.age } : undefined); t.age = 0; return n; };
export function trapMenu(g, t, at, e, job) {
  const T = TRAPS[t.trap], from = T.water && t.trap !== 'weir' ? bankBy(g, t) : at, by = { pose: 'kneel', sound: T.water ? 'water' : 'rustle', at: from, dry: from !== at, reach: from === at ? 1.4 : 0.9 }, stuck = t.iced ? (breaker(g) ? null : 'It’s frozen in. An axe or a stone would break the ice') : null, slow = t.iced ? 6 : 0;
  const building = t.trap === 'weir' && (t.work || 0) < 4;
  if (!building) job('Check it', 0.8 + slow, 2.2, () => {
    const n = collect(g, t);
    if (!n) { g.say(t.broken ? (t.trap === 'line' ? THINK.lineGone : THINK.chewed) : t.robbed ? THINK.robbed : t.trap === 'line' && !t.bait ? THINK.lineBare : T.water ? THINK.noFish : THINK.noTrap); t.robbed = false; }
    else { g.first('catch', ''); g.cheer('catch', 11); g.say(T.prey === 'fish' ? (n > 1 ? THINK.haul : THINK.fishGot) : T.prey === 'hare' ? THINK.hare : T.prey === 'grouse' ? THINK.grouseSnared : THINK.squirrelGot, 'good'); }
    if (T.mesh && (t.wear || 0) > 0.45) g.mull('netTorn', 4, THINK.netTorn); else if (T.mesh && (t.weed || 0) > 0.4) g.mull('netWeed', 4, THINK.netWeed);
  }, { ...by, why: stuck });
  if (!T.water) e.push({ label: 'Look for tracks', time: 0.6, met: 1.5, at, reach: 1.4, pose: 'look', done: () => g.say((WORDS[T.prey] && T.day ? WORDS[T.prey] : [0, 1, 2].map(signWords))[t.sign]) });
  else e.push({ label: 'Look at the water', time: 1, met: 1.3, at: from, dry: from !== at, reach: 1.8, pose: 'look', done: () => g.say(waterWords(g, t.q ||= water(g, t.x, t.z))) });
  if (building) job(`Carry on with the weir (${t.work} of 4)`, 20, 4.4, () => {
    if (g.count('stone') >= 6) g.take('stone', 6); else g.take('sticks', 2);
    t.work++; g.body.feet = 1; g.touch(t); if (t.work >= 4) g.say(THINK.weirDone, 'good');
  }, { ...by, rep: 'weir', sound: 'stone', uses: ['stone', 'sticks'], why: t.iced ? 'The stream has frozen over' : g.count('stone') >= 6 || g.count('sticks') >= 2 ? null : 'Needs six stones, or two bundles of sticks', note: 'Bank to bank, with one gap that leads into a pen' });
  if (T.mesh && (t.weed || 0) > 0.12) job('Pick the weed out of it', 3, 2.2, () => { t.weed = 0; g.body.feet = Math.min(1, g.body.feet + 0.2); g.touch(t); }, { ...by, why: stuck, note: t.weed > 0.5 ? 'It’s hanging like a wet curtain. Fish see it' : 'A few leaves and some slime' });
  if ((t.wear || 0) > 0.12) {
    const thread = T.mesh && g.has('sewing'), fix = T.mesh ? 'cord' : t.trap === 'basket' ? 'twigs' : 'stone';
    job(T.mesh ? 'Mend the holes in it' : 'Mend it', T.mesh ? 8 : 6, 2, () => { if (thread) useUp(g, 'sewing', 0.05); else g.take(fix); t.wear = Math.max(0, t.wear - 0.55); g.touch(t); g.gain('knots', 0.1); g.say(THINK.mended); }, { ...by, uses: T.mesh ? ['cord', 'sewing'] : [fix], why: stuck || (thread || g.has(fix) ? null : `Needs ${T.mesh ? 'cord, or a needle and thread' : ITEMS[fix].name.toLowerCase()}`), note: t.wear > 0.6 ? 'There are holes in it a fish could laugh at' : 'It’s fraying in places' });
  }
  if (t.trap === 'line' && t.broken) job('Tie on a new hook', 1.5, 1.8, () => { hookOut(g); t.broken = false; g.touch(t); }, { ...by, uses: ['hooks'], why: hooksIn(g) > 0 ? null : 'I have no hooks left' });
  if ((t.trap === 'line' || t.trap === 'deadfall') && !t.broken && !t.bait && !t.n) {
    const food = Object.keys(BAIT).filter(id => g.has(id));
    for (const id of food) job(`Bait it with ${ITEMS[id].name.toLowerCase()}`, 0.8, 1.8, () => { g.take(id); t.bait = id; t.baited = g.t; g.touch(t); }, { ...by, uses: [id], note: /berries/.test(id) && T.water ? 'Fish hardly look at them' : '' });
    if (!food.length) e.push({ label: 'Bait it', at, why: T.water ? NOBAIT : 'Needs bait. Berries, guts or a scrap of meat' });
  }
  if (t.trap === 'snare' && t.broken) job('Tie a new loop', 2, 2, () => { g.take('cord'); t.broken = false; g.touch(t); }, { ...by, uses: ['cord'], why: g.has('cord') ? null : 'Needs cord. Twist some from willow bark or spruce roots' });
  // Whatever is in it comes out first.
  job(T.mesh ? 'Take the net up' : 'Take it apart', (T.mesh ? 3 : 1.5) + slow, 2.4, () => {
    const n = collect(g, t); g.removeThing(t);
    if (t.trap === 'gillnet') g.give('gillnet', 1, 0.95, { wear: clamp((t.wear || 0) + (t.iced ? 0.15 : 0), 0, 1) });
    else if (t.trap === 'line') { if (!t.broken) hookOut(g, -1); }
    else if (t.trap === 'mesh') { g.give('sticks', 1, 0.2); g.give('netting', 1, 0.1, { used: 0.75 }); }
    else if (t.trap === 'weir') g.drop('stone', Math.min(12, (t.work || 4) * 4), 0.8, undefined, t.x, t.z);
    else for (const k in T.needs) if (!(k === 'cord' && t.broken)) g.give(k, k === 'cord' && (t.wear || 0) > 0.5 ? 1 : T.needs[k], 0.3);
    if (n) g.say(T.prey === 'fish' ? THINK.fishGot : T.prey === 'hare' ? THINK.hare : T.prey === 'grouse' ? THINK.grouseSnared : THINK.squirrelGot, 'good');
  }, { ...by, why: stuck, note: t.trap === 'gillnet' ? 'It should be dried before it goes away for long' : '' });
  return { title: T.name, entries: e, target: t };
}
