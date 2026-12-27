// Making room for a camp: the moss, leaves, sticks, stones and brush come off one patch of ground and go on a pile.
// What grows too big to pull stays: trees, boulders and whole logs. Kept in g.clearings, saved with the run.
import { clamp } from './rng.js';
import { KINDS } from './world.js';
import { THINK } from './voice.js';
import { berriesOn } from './food.js';
import { rakeMoss } from './yields.js';
import { buried, frozenGround } from './season.js';

const REACH = 2.6, RAKE = 1.7;          // how far out a cleared patch goes, and how much one raking covers
const d2 = (a, x, z) => Math.hypot(a.x - x, a.z - z);
/** Is this spot raked clean? */
export const isClear = (g, x, z, slack = 0) => (g.clearings || []).some(c => d2(c, x, z) < REACH + RAKE && c.raked.some(q => Math.hypot(q[0] - x, q[1] - z) < RAKE + slack));
/** The raked circles, for drawing: [x, z, radius]. */
export const rakedSpots = g => (g.clearings || []).flatMap(c => c.raked.map(q => [q[0], q[1], RAKE]));

// Three rakings side by side make one round patch.
const spots = c => [0, 2.09, 4.19].map(a => [c.x + Math.sin(a + c.turn) * 1.05, c.z + Math.cos(a + c.turn) * 1.05]);
const dry = (g, x, z) => g.world.bank(x, z) > 0.4;
const toRake = (g, c) => spots(c).filter(([x, z]) => dry(g, x, z) && !isClear(g, x, z, -0.7));
const berriesLeft = (g, o) => (o.kind === 'blueberry' && g.season.berries > 0.12 ? Math.max(0, berriesOn(g, o) - (o.left.berries || 0)) : 0);
const brushOf = o => Math.max(0, (o.kind === 'willow' ? 2 : 1) - (o.left.sticks || 0));          // bundles of twigs in it
// What can be pulled up or carried off, nearest to him first.
function loose(g, c) {
  const blade = g.edge(), out = [];
  for (const o of g.world.near(c.x, c.z, REACH)) if (['litter', 'stones', 'dwarf', 'willow'].includes(o.kind) || o.kind === 'blueberry' || (o.kind === 'sapling' && blade)) out.push(o);
  return out.sort((a, b) => d2(a, g.p.x, g.p.z) - d2(b, g.p.x, g.p.z));
}
const TAKES = { litter: ['Carry off the fallen sticks', 1.2, 3], stones: ['Carry off the loose stones', 1.4, 3.8], dwarf: ['Pull up the dwarf birch', 1.5, 4], willow: ['Pull out the willow', 2.4, 4.4], blueberry: ['Pull up the blueberry bush', 1.2, 3.6], sapling: ['Cut the young spruce', 2.6, 4.8] };

// Where it all goes: the place he chose, a pile already beside the patch, or its near edge.
function heapFor(g, c) {
  if (c.heap) return c.heap;
  if (g.heap && d2(g.heap, c.x, c.z) < 16) return (c.heap = { ...g.heap });
  const pile = g.things.find(t => t.type === 'pile' && d2(t, c.x, c.z) > REACH && d2(t, c.x, c.z) < REACH + 3); if (pile) return (c.heap = { x: pile.x, z: pile.z });
  const from = Math.atan2(g.p.x - c.x, g.p.z - c.z);
  for (const r of [REACH + 0.9, REACH + 1.7, REACH + 2.6]) for (let k = 0; k < 12; k++) {
    const a = from + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.52, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
    if (dry(g, x, z) && ![...g.world.near(x, z, 1)].some(o => KINDS[o.kind].solid) && !g.thingsNear(x, z, 1.3).length) return (c.heap = { x, z });
  }
  return (c.heap = { x: c.x + Math.sin(from) * (REACH + 0.9), z: c.z + Math.cos(from) * (REACH + 0.9) });
}
const add = (g, c, id, n, wet) => { const h = heapFor(g, c); g.drop(id, n, clamp(wet, 0.03, 1), undefined, h.x, h.z); };

function carryOff(g, c, o) {
  const left = o.left, wet = id => g.looseWet(id, 0.1);
  if (o.kind === 'litter') { add(g, c, 'sticks', 2 * Math.max(1, 2 - (left.sticks || 0)), wet('sticks')); if (!left.sticks) add(g, c, 'twigs', 1, wet('twigs')); }
  else if (o.kind === 'stones') add(g, c, 'stone', 2 * Math.max(0, 3 - (left.stone || 0)), g.world.bank(o.x, o.z) < 3 ? 0.8 : 0);
  else if (o.kind === 'blueberry') { if (berriesLeft(g, o)) g.give('berries', berriesLeft(g, o)); add(g, c, 'twigs', 1, 0.5); }          // the berries come along first
  else if (o.kind === 'willow') { add(g, c, 'twigs', brushOf(o), 0.6); if ((left.strips || 0) < 3) add(g, c, 'strips', 2, 0.4); }
  else if (o.kind === 'sapling') { add(g, c, 'pole', 1, 0.6); if (!left.boughs) add(g, c, 'boughs', 1, g.fuel.fine * 0.7); g.addThing({ type: 'stump', kind: o.kind, x: o.x, z: o.z, scale: 0.35 }, true); }
  else add(g, c, 'twigs', brushOf(o), 0.5);
  g.untie(o.id); g.world.change(o, { gone: true }); g._cover = null; g.emit('fell', { o });
}

// One piece of the work at a time. He goes on by himself until the patch is clear, or he is stopped.
function nextJob(g, c) {
  const bare = buried(g, c.x, c.z), hard = 1 + frozenGround(g) * 0.6, base = { in: 'Clear', key: 'camp', pose: 'kneel', again: () => nextJob(g, c) };
  const start = () => { if (!g.clearings.includes(c)) g.clearings.push(c); };
  const o = loose(g, c)[0];
  if (o) { const [label, time, met] = TAKES[o.kind], cut = o.kind === 'sapling'; return { ...base, label, time: time * (o.kind === 'stones' || cut ? 1 : hard) * bare.k, met, at: { x: o.x, z: o.z }, reach: 0.9 + KINDS[o.kind].solid, sound: { litter: 'snap', stones: 'stone', sapling: 'chop' }[o.kind] || 'rustle', pose: cut ? 'chop' : 'kneel', can: () => (o.gone ? 'It’s gone already.' : null), done: () => { start(); carryOff(g, c, o); finish(g, c); } }; }
  const [q] = toRake(g, c); if (!q) return null;
  return { ...base, label: 'Rake it down to the dirt', time: 2.4 * hard * bare.k, met: 3.8, at: { x: q[0], z: q[1] }, reach: 0.5, sound: 'rustle', done: () => {
    start(); c.raked.push([q[0], q[1]]); g.marks.rake(q[0], q[1], RAKE - 0.1); add(g, c, 'debris', rakeMoss(g, q[0], q[1], 2), g.fuel.fine * 0.9 + 0.05); g._cover = null; g.emit('cleared', c); finish(g, c);
  } };
}
function finish(g, c) {
  if (loose(g, c).length || toRake(g, c).length) return g.mull('clearing', 5, THINK.clearing);
  g.gain('shelter', 0.06); g.cheer('clearing', 3);
  g.say([...g.world.near(c.x, c.z, REACH)].some(o => o.kind === 'sapling') ? THINK.campSaplings : THINK.campClear, 'good');
}

// ---------- just the bushes ----------
const BUSHES = ['dwarf', 'willow', 'blueberry'], ARM = 1.3;          // how far around him one go at it reaches
/** Where only the brush was pulled, moss and grass left alone: [x, z, radius]. Kept in g.pulled, saved with the run. */
export const pulledSpots = g => (g.pulled || []).map(q => [q[0], q[1], ARM]);
export function pullBush(g, o) {
  const left = o.left; if (o.gone) return;
  if (berriesLeft(g, o)) g.give('berries', berriesLeft(g, o));
  if (o.kind === 'willow' && (left.strips || 0) < 3) g.drop('strips', 2, 0.4, undefined, o.x, o.z);
  g.drop('twigs', brushOf(o), 0.5, undefined, o.x, o.z); g.untie(o.id); g.world.change(o, { gone: true }); g._cover = null; g.emit('fell', { o });
}
/** The line for one bush. */
export const bushJob = (g, o) => ({ label: 'Pull it out', time: (o.kind === 'willow' ? 2.2 : 1) * (1 + frozenGround(g) * 0.6), met: 4, at: { x: o.x, z: o.z }, reach: 1, pose: 'kneel', sound: 'rustle', note: 'Leaves some twigs behind' + (berriesLeft(g, o) ? '. I’d take the berries first' : ''), done: () => pullBush(g, o) });

/** Lines for the ground menu. */
export function clearEntries(g, put, at) {
  g.clearings ||= [];
  const old = g.clearings.find(c => d2(c, at.x, at.z) < REACH + 0.4), c = old || { x: at.x, z: at.z, turn: g.p.dir, raked: [] }, job = nextJob(g, c), snow = buried(g, at.x, at.z).d || 0;
  const why = snow > 0.08 ? 'Clear the snow first' : g.world.slope(c.x, c.z) > 0.4 ? 'Too steep for a camp' : job ? null : 'It’s clear already';
  const near = loose(g, c).filter(o => o.kind !== 'sapling').length, young = loose(g, c).filter(o => o.kind === 'sapling').length;
  const slow = buried(g, c.x, c.z).k * (1 + frozenGround(g) * 0.6), whole = loose(g, c).reduce((s, o) => s + TAKES[o.kind][1] * slow, toRake(g, c).length * 2.4 * slow);
  put('Clear', old ? 'Go on clearing the ground' : 'Clear the ground for a camp', job ? job.time : 0, 3.8, why, job ? job.done : () => {}, { ...(job || {}), in: 'Clear', key: 'camp', why, label: old ? 'Go on clearing the ground' : 'Clear the ground for a camp',
    note: `${Math.max(1, Math.round(whole))} minutes or so for all of it, about five paces across: moss, leaves${near ? ', brush and stones' : ''}${young ? ', and the young spruce' : ''}. ${g.heap && d2(g.heap, c.x, c.z) < 16 ? 'It goes on the pile I chose' : 'It gets piled at the edge'}` });
  const here = [...g.world.near(at.x, at.z, ARM)].filter(o => BUSHES.includes(o.kind) && !o.gone), done = isClear(g, at.x, at.z) || (g.pulled || []).some(q => Math.hypot(q[0] - at.x, q[1] - at.z) < 0.5);
  put('Clear', 'Pull up the bushes here', (1 + here.length * 0.8) * (1 + frozenGround(g) * 0.6), 4, done && !here.length ? 'No bushes left here' : null, () => { (g.pulled ||= []).push([+at.x.toFixed(2), +at.z.toFixed(2)]); for (const o of here) pullBush(g, o); g._cover = null; g.emit('cleared', {}); }, { key: 'brush', sound: 'rustle', note: 'Only the bushes within reach. Moss and grass stay' });
  put('Clear', 'Pile what I clear here', 0, 1.2, isClear(g, at.x, at.z) ? 'That would be in the way again' : null, () => {}, { key: 'heap', instant: true, at: null, note: 'Moss, brush, sticks and stones from nearby clearing end up here', done: () => { g.heap = { x: at.x, z: at.z }; for (const q of g.clearings) if (d2(q, at.x, at.z) < 16) q.heap = { ...g.heap }; g.say(THINK.heapHere); } });
}
