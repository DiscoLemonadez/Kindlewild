// What there is to do, find and fear at the places in places.js. The menus of the things that stand there, the ground underfoot,
// what a pond does to a stomach and what the wind does to a burnt forest. No drawing happens here.
import { handful } from './people.js';
import { PLACES, Places, WATER, drawn } from './places.js';
import { TIMBER } from './world.js';
import { compass } from './shelter.js';
import { hurt } from './hurts.js';
import { INJURY, ifHurts } from './injuries.js';
import { asking, dared, told } from './risk.js';
import { frozenGround, iceAt } from './season.js';
import { depthAt } from './ford.js';
import { felled } from './yields.js';
import { clamp, hash2, smooth } from './rng.js';
import { THINK } from './voice.js';
import { cranberries } from './forage.js';

const rnd = Math.random;
const placeAt = (g, slack = 0) => (g.world.places ? g.world.places.at(g.p.x, g.p.z, slack) : null);
// The same for a place in every visit, whatever else has happened in the run.
const lot = (g, o, n) => hash2(Math.round(o.x), Math.round(o.z), g.seed + 8600 + n);

// ---------- what each thing offers ----------
/* m: what objectMenu has ready. job(label, minutes, effort, done, more), inspect(text), take(name), used(name), chop(label, minutes, wood, green), edgeWhy, chopWhy, toolStone(g, chances) */
const OFFERS = {
  char(g, o, m) {
    m.inspect(() => 'Fire took this one years ago and left it standing. Black outside, dry as chalk inside. The roots are burnt too, so it’s only balanced there.');
    m.job('Snap off dead branches', 2.5, 3.4, () => { m.take('sticks'); g.give('sticks', 2, g.looseWet('sticks', -0.12)); }, { rep: 'sticks', why: m.used('sticks') < 2 ? null : 'The rest burned off long ago', note: 'Stays drier than anything on the ground', pose: 'reach', sound: 'snap' });
    m.job('Knock off some charcoal', 1.5, 2.2, () => { m.take('coal'); g.give('charcoal', 2, 0); }, { why: m.used('coal') < 1 ? null : 'Scraped down to clean wood', note: 'Draws on bark as well as any pencil', pose: 'reach', sound: 'wood' });
    m.job('Pry off the bark for grubs', 4, 2.6, () => { m.take('grubs'); const n = Math.floor(rnd() * 4); if (n) g.give('grubs', n); g.say(n ? THINK.burnGrubs : THINK.noGrubs); }, { why: m.used('grubs') ? 'I have been under the bark already' : null, note: 'Beetles come to burnt wood, and lay their eggs in it', pose: 'reach', sound: 'peel' });
    m.chop('Chop it down', 8, false);
  },
  charlog(g, o, m) {
    m.inspect(() => 'Came down after the fire. Charred on top, and sound underneath.');
    m.job('Break off branches', 2.5, 3.6, () => { m.take('sticks'); g.give('sticks', 2, g.looseWet('sticks', 0)); }, { rep: 'sticks', why: m.used('sticks') < 2 ? null : 'Nothing left to break off', pose: 'kneel', sound: 'snap' });
    m.job('Knock off some charcoal', 1.5, 2.2, () => { m.take('coal'); g.give('charcoal', 2, 0); }, { why: m.used('coal') < 1 ? null : 'Scraped down to clean wood', pose: 'kneel', sound: 'wood' });
    m.job('Cut off a length', 5, 5.2, () => { m.take('rounds'); g.give('round', 1, g.looseWet('round', 0.06)); g.gain('axe', 0.05); if (m.used('rounds') >= 3) m.gone(); }, { rep: 'rounds', why: m.chopWhy, pose: 'chop', sound: 'chop' });
  },
  lodge(g, o, m) {
    m.inspect(() => (g.season.ice > 0.07 ? 'Steam from a hole in the top. They’re in there, warm, sitting on a winter’s worth of food.' : 'Sticks and mud, and a door somewhere under the water. Somebody here builds better than I do.'));
    m.job('Listen at the lodge', 3, 1.3, () => { g.cheer('lodge', 4); g.say(THINK.lodge); }, { pose: 'look' });
  },
  dam(g, o, m) {
    m.inspect(() => 'Woven tight and packed with mud. It holds back the whole stream.');
    m.job('Pull sticks out of the dam', 2.5, 4, () => { m.take('sticks'); g.give('sticks', 2, 0.75); g.body.feet = Math.min(1, g.body.feet + 0.12); }, { rep: 'sticks', why: m.used('sticks') < 1 ? null : 'The rest is packed in with mud', note: 'Soaking wet. They would need days to dry', pose: 'kneel', sound: 'snap' });
  },
  gnawed(g, o, m) {
    if (o.variant === 1) return m.inspect(() => 'Cut with an axe, a long time ago. The top has gone gray and soft. Somebody lived here.');
    m.inspect(() => 'Chewed to a point, with chips all around it. A beaver did that in one night.');
    m.job('Gather what the beaver left', 2, 2.9, () => { m.take('sticks'); g.give('sticks', 2, g.looseWet('sticks', 0.02)); g.give('twigs', 1, g.looseWet('twigs', 0.05)); }, { why: m.used('sticks') < 1 ? null : 'Only chips are left', note: 'Cut to length already, and peeled clean', pose: 'kneel', sound: 'rustle' });
  },
  cranberry(g, o, m) {
    const crop = mats(g, o), ripe = cranberries(g), left = crop - m.used('berries');
    m.inspect(() => ripe < 0.4 && crop < 1 ? 'Cranberry vines, thin as thread. The berries are hard and green, or not there at all. They come late.' : crop < 1 ? 'Cranberry vines, thin as thread, and nothing on them.' : left < 1 ? 'Picked clean.' : 'Cranberries, lying on the moss like beads. Sour enough to hurt. Frost doesn’t spoil these. It makes them better.');
    m.job('Pick cranberries', 8, 2.3, () => { m.take('berries'); g.give('cranberries', 1 + (rnd() < 0.35 + handful(g) ? 1 : 0)); if (m.used('berries') >= crop) o.left.berries = 9; g.gain('plants', 0.08); g.first('food', ''); g.mull('cranberry', 6, THINK.cranberry); g.emit('fell', { o, picked: true }); }, { rep: 'berries', why: left < 1 ? (crop < 1 ? (ripe < 0.4 ? 'Not ripe. They come late in summer' : 'No berries on this one') : 'Picked clean') : null, note: 'Keeps for weeks', pose: 'kneel', sound: 'rustle' });
    if (INJURY.on) m.job('Pull up a bundle of peat moss', 2, 2.4, () => { m.take('peat'); g.give('peat', 2, 0.6); }, { rep: 'peat', why: m.used('peat') < 2 ? null : 'Down to black muck', note: 'Clean, and it soaks up anything. Good on a wound', pose: 'kneel', sound: 'rustle' });
  },
  cabin(g, o, m) {
    m.inspect(() => ['A cabin, or it was. The roof is on the floor, and there are young trees where the path used to be.', 'Notched by hand, every corner. Whoever built this meant to stay.'][lot(g, o, 1) < 0.5 ? 0 : 1]);
    m.job('Look at the doorpost', 2, 1.4, () => { m.take('post'); g.say(THINK.tally); g.cheer('tally', 3); }, { why: m.used('post') ? 'Rows of notches. I counted them already' : null, pose: 'look' });
    m.job('Pry up a dry board', 4, 4.4, () => { m.take('boards'); g.give('split', 2, 0.1); rotten(g, 0.09); }, { rep: 'boards', why: m.used('boards') < 7 ? null : 'What’s left is rotten through', note: 'Dry for longer than I’ve been alive', rotten: true, risk: ifHurts('Rusty nails, and a rotten floor'), pose: 'kneel', sound: 'snap' });
    m.job('Pull moss from between the logs', 2, 2.6, () => { m.take('moss'); g.give('debris', 2, 0.12); }, { rep: 'moss', why: m.used('moss') < 4 ? null : 'The wind blows straight through now', note: 'Old, and dry as dust', pose: 'reach', sound: 'rustle' });
  },
  shelf(g, o, m) {
    m.inspect(() => (m.used('look') ? 'Empty now, except for the mice.' : 'It came off the wall with everything on it. Mice have been through the rest.'));
    m.job('Go through what fell off the shelf', 5, 2, () => { m.take('look'); const q = lot(g, o, 2); g.give('tin', 1, 0); if (q < 0.4) g.give('candle', 1, 0, { used: 0.35 }); else if (q < 0.7) g.give('salt', 1, 0, { used: 0.6 }); g.say(q < 0.4 ? THINK.shelfCandle : q < 0.7 ? THINK.shelfSalt : THINK.shelfTin, 'good'); rotten(g, 0.06); }, { why: m.used('look') ? 'I have been through it all' : null, rotten: true, risk: ifHurts('Rusty nails'), pose: 'kneel', sound: 'rustle' });
  },
  bunk(g, o, m) {
    m.inspect(() => 'Four poles and a mat of old boughs. He slept with his head toward the stove.');
    m.job('Look under the bunk', 4, 2.4, () => { m.take('look'); const q = lot(g, o, 3); if (q < 0.55) g.give('wire', 2 + Math.floor(q * 5), 0); else if (q < 0.85) g.give('rope', 1, 0.1); g.say(q < 0.55 ? THINK.bunkWire : q < 0.85 ? THINK.bunkRope : THINK.bunkNone, q < 0.85 ? 'good' : ''); rotten(g, 0.12); }, { why: m.used('look') ? 'Nothing else under there' : null, rotten: true, risk: ifHurts('The floor is soft'), pose: 'kneel', sound: 'rustle' });
    m.job('Break up the bunk for firewood', 5, 4.6, () => { m.take('wood'); g.give('sticks', 3, 0.08); g.give('pole', 1, 0.1); }, { why: m.used('wood') ? 'I have had all the good wood from it' : null, pose: 'kneel', sound: 'snap' });
  },
  stove(g, o, m) {
    m.inspect(() => 'Rusted so thin that I could put a thumb through it. It won’t hold a fire again.');
    m.job('Rake out the stove', 3, 2, () => { m.take('coal'); g.give('charcoal', 4, 0); g.say(THINK.stove); }, { why: m.used('coal') ? 'Only rust and ash now' : null, pose: 'kneel', sound: 'dig' });
  },
  overhang(g, o, m) {
    m.inspect(() => 'The rock leans out like a porch roof. The ground under it is dust. It hasn’t been rained on in a thousand years.');
    m.job('Gather dry litter from the back', 2, 2.4, () => { m.take('grass'); g.give('grass', 2, 0.03); g.give('twigs', 1, 0.04); }, { rep: 'grass', why: m.used('grass') < 2 ? null : 'Swept clean', note: 'Some animal’s old nest. Bone dry in any weather', pose: 'kneel', sound: 'rustle' });
  },
  seam(g, o, m) {
    const hit = g.has('stone') || g.has('hatchet') ? null : 'Needs a hard stone to strike with';
    m.inspect(() => 'Split by the frost, and there it is. Dark chert in one band, flat gray slate in the next. The best stone I’ve seen out here.');
    m.job('Break out tool stone', 5, 4.4, () => { m.take('chert'); m.toolStone(g, [0.75, 0.2, 0.25]); if (rnd() < 0.05) g.cutHand(0.25, THINK.chip); }, { rep: 'chert', why: hit || (m.used('chert') < 3 ? null : 'The good part is gone'), note: 'Chert for flakes. Far better than what the stream leaves', risk: ifHurts('Flying chips'), pose: 'kneel', sound: 'stone', uses: ['stone'] });
    m.job('Lift out sheets of slate', 3, 3.8, () => { m.take('slate'); g.give('slate', 1, 0); }, { rep: 'slate', why: m.used('slate') < 2 ? null : 'No more loose sheets', pose: 'kneel', sound: 'stone' });
    m.job('Pick up broken stones', 1, 3.4, () => { m.take('stone'); g.give('stone', 2, 0); }, { rep: 'stone', why: m.used('stone') < 3 ? null : 'Only rubble left', note: 'Dry, so they won’t burst in a fire', pose: 'kneel', sound: 'stone' });
  },
};
export const placeMenu = (g, o, m) => { if (OFFERS[o.kind]) OFFERS[o.kind](g, o, m); };
// Old boards and what sticks out of them.
function rotten(g, risk) {
  const q = rnd(); if (!INJURY.on || asking(g) || q > risk) return;          // when he is asked first, risk.js rolls for it
  if (q < risk * 0.6) g.cutHand(0.3, THINK.nail); else { hurt(g, 'sprain', rnd() < 0.5 ? 'footL' : 'footR', 0.25 + rnd() * 0.25, THINK.floor); g.stop(true); }
}
/** How many handfuls one mat of vines holds now. They ripen when all other cranberries do, but a bog has far more of them. */
export function mats(g, o) { const r = lot(g, o, 4); return Math.round((r < 0.25 ? 0 : r < 0.7 ? 1 : 2) * cranberries(g)); }

// ---------- water that stands ----------
/** Where the water at a spot has no current: 'pond', 'bog', or null. */
export function stillAt(g, x, z) {
  if (!g.world.places) return null; const at = g.world.stream(x, z); if (at.d > 0.5 || !at.still) return null;
  const p = waterPlace(g, x, z); return p && p.kind;
}
const waterPlace = (g, x, z) => g.world.places.near(x, z).find(p => WATER[p.kind] && g.world.places.edge(p, x, z) < 6);
/** The pond he stands at, or null. */
export const pondAt = (g, x, z, slack = 6) => (g.world.places && g.world.places.near(x, z).find(p => p.kind === 'tarn' && g.world.places.edge(p, x, z) < slack)) || null;
export const WATERS = {
  pond: { name: 'Beaver pond', drink: 'Drink from the pond', risk: 0.16, note: 'Still, brown, and beavers live in it. Not boiled', say: () => THINK.pondDrink },
  tarn: { name: 'Pond', drink: 'Drink from the pond', risk: 0.08, note: 'Still, and green at the edges. Not boiled', say: () => THINK.tarnDrink },
  lake: { name: 'Lake', drink: 'Drink from the lake', risk: 0.03, note: 'Clear and cold, and a long way across. Not boiled', say: () => THINK.lakeDrink },
  bog: { name: 'Bog pool', drink: 'Drink from the pool', risk: 0.03, note: 'Brown as tea. Not boiled', say: () => THINK.bogDrink },
};
/** What the traps need to know about standing water. A beaver pond or a deep pond holds more fish than any pool in the stream. A bog and a shallow pond hold none, since they lose their air under the ice. */
export function stillWater(g, x, z) {
  const kind = stillAt(g, x, z); if (!kind) return null;
  const p = waterPlace(g, x, z), here = -g.world.height(x, z), cell = Math.floor((x - p.x) / 14) + ':' + Math.floor((z - p.z) / 14);
  if (kind === 'tarn') { const some = [0, 0, 0.42, 0.95][p.sort]; return { width: 30, deep: p.deep, here, pool: some && clamp(0.35 + here, 0.4, 1), rich: some && some * (0.8 + 0.4 * hash2(Math.round(p.x), Math.round(p.z), g.seed + 733)), key: `${p.id}:${cell}`, still: true, bare: p.sort === 1 }; }
  if (kind === 'lake') return { width: 30, deep: p.deep, here, pool: clamp(0.3 + here * 0.8, 0.3, 1), rich: 0.75 + 0.6 * hash2(Math.round(x / 28), Math.round(z / 28), g.seed + 733), key: `lake:${cell}`, still: true, lake: true };
  return kind === 'pond' ? { width: 30, deep: 1.1, here, pool: clamp(0.35 + here, 0.4, 1), rich: 0.95 + 0.3 * hash2(Math.round(p.x), Math.floor(z / 14), g.seed + 733), key: `${p.id}:${cell}`, still: true } : { width: 12, deep: 0.4, here, pool: 0, rich: 0, key: `${p.id}:0`, still: true };
}

// ---------- a roof of stone, and half a roof of logs ----------
const ROCK = { rain: 0.96, wind: 0.55, warm: 1.5, back: 0, head: 2.2, name: 'Under the rock', thing: null }, WALLS = { rain: 0.4, wind: 0.6, warm: 0.5, back: 0, head: 2, name: 'In what is left of the cabin', thing: null };
export function shelterAt(g, x, z) {
  const w = g.world; if (!w.places || !w.places.near(x, z).some(p => p.kind === 'cliff' || p.kind === 'ruin')) return null;
  for (const o of w.near(x, z, 4)) if (o.kind === 'overhang' || o.kind === 'cabin') {
    const c = Math.cos(o.rot), s = Math.sin(o.rot), u = (x - o.x) * c - (z - o.z) * s, v = (x - o.x) * s + (z - o.z) * c;
    if (o.kind === 'overhang' ? Math.abs(u) < 2.1 && v > -1.6 && v < 1.1 : Math.abs(u) < 2.4 && Math.abs(v) < 1.9) return o.kind === 'overhang' ? ROCK : v > 0.5 ? WALLS : { ...WALLS, rain: 0, warm: 0, name: 'Inside four broken walls' };
  }
  return null;
}

// ---------- the ground underfoot ----------
/** How fast he goes here. A bog drags at every step until it freezes. */
export function going(g) { const p = placeAt(g, -2); return p && p.kind === 'bog' ? 0.66 + 0.34 * frozenGround(g) : 1; }
const DEEP = 1.35;          // chest deep on him, and cold. Farther out he would have to swim
/** Still water over his depth stops him, as long as no ice lies on it. Returns the step to take. */
export function deepStep(g, x, z, nx, nz) {
  const w = g.world; if (!w.places || w.bank(nx, nz) > -2 || !w.still(nx, nz) || iceAt(g, nx, nz) > 0.015) return [nx, nz];
  const to = depthAt(g, nx, nz); if (to < DEEP || to <= depthAt(g, x, z)) return [nx, nz];
  g.mull('overhead', 2, THINK.overHead); if (g.current && g.current.phase === 'walk') g.stop(true); return [x, z];
}
/** A rock face is no path. Bends a step along it, and stops one straight at it. Returns the step to take. */
export function faceStep(g, x, z, nx, nz) {
  const w = g.world; if (!w.places || !(w.places.near(x, z).some(p => p.kind === 'cliff' || p.kind === 'falls') || (w.range && w.crest(x, z) > 12))) return [nx, nz];
  const dx = nx - x, dz = nz - z, len = Math.hypot(dx, dz); if (len < 1e-5) return [nx, nz];
  const far = 0.45, ax = x + dx / len * far, az = z + dz / len * far, rise = w.height(ax, az) - w.height(x, z); if (Math.abs(rise) < far * 1.25) return [nx, nz];
  const gx = w.height(ax + 0.3, az) - w.height(ax - 0.3, az), gz = w.height(ax, az + 0.3) - w.height(ax, az - 0.3), n = Math.hypot(gx, gz) || 1, along = (dx * -gz + dz * gx) / n;
  g.mull(rise > 0 ? 'cliffFoot' : 'cliffEdge', 4, rise > 0 ? THINK.cliffFoot : THINK.cliffEdge);
  const tx = x - gz / n * along, tz = z + gx / n * along; return Math.abs(w.height(tx, tz) - w.height(x, z)) > Math.max(0.05, Math.hypot(tx - x, tz - z) * 1.4) ? [x, z] : [tx, tz];
}
// Each stretch of moss has its own strength, so a bad spot stays a bad spot, and the way he came in is a way out.
const weak = (g, x, z) => smooth(0.8, 0.95, hash2(Math.floor(x / 1.6), Math.floor(z / 1.6), g.seed + 8601));
/** After each stretch of ground covered. */
export function treadPlace(g, moved, pace) {
  const p = placeAt(g, -3); if (!p || p.kind !== 'bog') return;
  const hard = frozenGround(g); if (hard > 0.6) return;
  const b = g.body, k = weak(g, g.p.x, g.p.z) * (1 - hard); if (b.feet < 0.6) b.feet = Math.min(0.6, b.feet + moved * 0.004);
  g.mull('quake', 12, THINK.quake);
  if (!k || g.world.bank(g.p.x, g.p.z) < 0) return;
  if (g.t - (g.shook ?? -1e9) > 12) { g.shook = g.t; g.mull('soft', 1, THINK.soft); return; }                // the first bad step only gives a little
  if (rnd() < 1 - Math.exp(-moved * k * 0.06 * (pace === 'run' ? 2.5 : pace === 'hike' ? 1.5 : 0.8) * (0.7 + g.load() / 60))) sink(g);
}
function sink(g) {
  const b = g.body, cold = g.env.weather.temp < 45; g.shook = g.t;
  g.stop(true); b.feet = 1; b.worn.shirt = Math.max(b.worn.shirt, 0.35); b.breath = Math.min(b.breath, 20); b.fear = Math.min(100, b.fear + 14); b.mood = Math.max(0, b.mood - 5); b.core -= cold ? 0.25 : 0.1;
  g.say(THINK.sink, 'bad'); g.emit('hurt');
}

// ---------- the burn in the wind ----------
/** dt game minutes. Burnt trees stand on burnt roots, and a good wind brings one down now and then, awake or asleep. */
export function stepVisits(g, dt) {
  const w = g.world, up = w.range && !g.asleep && g._cover ? g._cover.high : 0;
  if (up > 0.12) {                                             // above the last trees
    if (!g.nav.places.peaks) sawPeaks(g);
    if (!g.stats.firsts.at_peaks && up > 0.18) { g.first('at_peaks', ''); g.say(THINK.treeline); }
    else if (g.env.wind > 13 && up > 0.4) g.mull('ridgeWind', 4, THINK.ridgeWind, 'bad');
    else if (up > 0.3 && (g.env.temp < 34 || g.env.weather.coming > 0.5)) g.mull('ridgeCold', 5, g.env.weather.coming > 0.5 ? THINK.ridgeStorm : THINK.ridgeCold, 'bad');
  }
  const p = placeAt(g, 8); if (!p) return;
  if (!g.asleep && !g.stats.firsts['at_' + p.kind] && g.env.light > 0.15) g.first('at_' + p.kind, '');
  const wind = g.env.weather.wind;
  if (p.kind === 'burn' && wind > 9) {
    if (!g.asleep) g.mull('creak', 5, THINK.creak, 'bad');
    if (rnd() > 1 - Math.exp(-dt * 0.0035 * (wind - 8))) return;
    const up = [...g.world.near(g.p.x, g.p.z, 13)].filter(o => o.kind === 'char' && !o.gone); if (!up.length) return;
    const o = up[Math.floor(rnd() * up.length)], from = g.weather.at(g.t).from || 0, dir = from + Math.PI + (rnd() - 0.5) * 1.6;
    fall(g, o, dir);
  }
}
export function fall(g, o, dir) {
  const L = 6 * o.scale, dx = g.p.x - o.x, dz = g.p.z - o.z, s = dx * Math.sin(dir) + dz * Math.cos(dir), off = Math.abs(dx * Math.cos(dir) - dz * Math.sin(dir)), hit = s > 0.2 && s < L && off < 0.7;
  g.world.change(o, { gone: true }); if (g._cover) g._cover.x = 1e9;          // looked at afresh on the next step
  const wood = felled(o), t = g.addThing({ type: 'trunk', kind: 'char', x: o.x, z: o.z, rot: dir, scale: o.scale, variant: o.variant, tint: o.tint, turn: o.rot, ...wood, full: { rounds: wood.rounds, limbs: wood.limbs, boughs: 0 }, wet: clamp(g.looseWet('round', -0.04), 0.05, 0.4), felled: g.t }, true);
  g.emit('fell', { o, t }); g.untie(o.id); g.emit('noise');
  if (hit) {                                                   // it always leaves him alive
    const b = g.body; if (g.asleep) g.wake(''); else g.stop(true);
    const sure = asking(g) && dared(g, 'wind'); if (sure) g.pledged = true;
    hurt(g, 'bruise', ['armL', 'armR', 'chest', 'legL', 'legR'][Math.floor(rnd() * 5)], 0.45 + rnd() * 0.35); g.say(told(g, 'treeHit'), 'bad'); if (sure) g.pledged = false; b.fear = Math.min(100, b.fear + 25);
  } else if (g.asleep) g.wake(THINK.treeWoke); else { g.body.fear = Math.min(100, g.body.fear + 8); g.mull('treeFell', 0.2, THINK.treeFell, 'bad'); }
}

// ---------- the view from the top ----------
const sawPeaks = g => { g.nav.places.peaks = { kind: 'peaks', x: Math.round(g.p.x), z: Math.round(g.world.range.foot - 260), r: PLACES.peaks.r }; };
const FAR = 2300;          // metres at which the mountains still stand clear of the haze
/** The mountains show from open ground or a height, and they are always in the north, so they set him right. */
function peakEntry(g, put, at) {
  const w = g.world, M = w.range; if (!M || at.z < M.foot - 40) return;
  const air = g.env.weather, dark = g.env.light < 0.3, low = air.cloud > 0.85 && (air.rain > 0.05 || (air.snow || 0) > 0.05), clear = w.open(at.x, at.z) > 0.42 || w.places.shore(at.x, at.z) < 14 || w.height(at.x, at.z) > 15;
  if (at.z - M.foot > FAR) return;
  put('Look', 'Look for the mountains', 0.6, 1.3, dark ? 'Too dark to see that far' : (air.fog || 0) > 0.35 ? 'The fog has swallowed them' : low ? 'The cloud is right down on them' : clear ? null : 'Trees in the way. Open ground or a height would do it', () => {
    const n = g.nav, was = n.sure, near = at.z - M.foot < 420; g.p.dir = Math.PI; if (!n.places.peaks) sawPeaks(g);
    n.sure = Math.max(n.sure, 0.86); for (const i of [0, 1]) n.err[i] *= 0.4;
    g.say(near ? THINK.peaksNear : was < 0.6 ? THINK.peaksFound : THINK.peaksFar, 'good');
  }, { pose: 'look', note: 'They’re always in the north. That’s worth knowing' });
}
/** High on the bare slopes the whole country lies below him: the lake, the river, the odd rock and burn, as far as he can walk in a day. */
function ridgeEntry(g, put, at) {
  const w = g.world; if (!w.range || w.height(at.x, at.z) < TIMBER + 6 || w.crest(at.x, at.z) < 20) return false;
  const air = g.env.weather, dark = g.env.light < 0.3, shut = (air.fog || 0) > 0.4 || (air.snow || 0) > 0.25 || air.rain > 0.5;
  put('Look', 'Look out over the country', 3, 1.3, dark ? 'Too dark to see anything' : shut ? 'I’m in the cloud. Nothing but gray' : null, () => {
    const n = g.nav, far = q => Math.hypot(q.x - at.x, q.z - at.z), fresh = w.places.around(at.x, at.z, 950, undefined, true).filter(q => q.kind !== 'ruin' && !n.places[q.id]).sort((a, b) => far(a) - far(b)).slice(0, 5);
    for (const q of [w.places.falls(), w.lake]) if (!n.places[q.id] && far(q) < 2600) fresh.unshift(q);
    for (const q of fresh) n.places[q.id] = { kind: q.kind, x: Math.round(q.x), z: Math.round(q.z), ...drawn(w, q) };
    n.sure = 1; n.err[0] = n.err[1] = 0; g.cheer('ridge', 12); g.say(THINK.ridge, 'good');
    const q = fresh[0]; if (q) { g.say(THINK['view' + q.kind], 'good'); g.say(`It lies to the ${compass(q.x - at.x, q.z - at.z)}.`); }
  }, { pose: 'look', note: 'I can see everything from up here' });
  return true;
}
/** From the top of a cliff he can see the country, and remember what he sees. */
export function viewEntries(g, put, at) {
  peakEntry(g, put, at); if (ridgeEntry(g, put, at)) return;
  const w = g.world, p = w.places && w.places.near(at.x, at.z).find(q => q.kind === 'cliff'); if (!p) return;
  const { s, t } = Places.on(p, at.x, at.z); if (s < 2 || s > 16 || Math.abs(t) > p.long * 0.6) return;
  const fog = g.env.weather.fog || 0, dark = g.env.light < 0.3;
  put('Look', 'Look out over the country', 3, 1.3, dark ? 'Too dark to see anything' : fog > 0.4 ? 'Nothing but fog down there' : null, () => {
    const n = g.nav, far = q => Math.hypot(q.x - p.x, q.z - p.z), fresh = w.places.around(p.x, p.z, 620).filter(q => q.kind !== 'ruin' && q !== p && !n.places[q.id]).sort((a, b) => far(a) - far(b));          // a cabin under the trees is only found on foot
    for (const q of fresh) n.places[q.id] = { kind: q.kind, x: Math.round(q.x), z: Math.round(q.z), ...drawn(w, q) };
    n.sure = 1; n.err[0] = n.err[1] = 0; g.cheer('view', 8);
    const q = fresh[0]; g.say(q ? THINK['view' + q.kind] : THINK.view, 'good'); if (q) g.say(`It lies to the ${compass(q.x - p.x, q.z - p.z)}.`);
  }, { pose: 'look', note: 'From up here I might see where to go next' });
}
