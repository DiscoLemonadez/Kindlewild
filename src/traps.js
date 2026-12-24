// Snares, deadfalls, fish traps and nets. They work on their own, but only the player checks them.
import { ITEMS } from './items.js';
import { clamp } from './rng.js';

// rate: chance of a catch in one full day and night, by how good the place is. Hunger stays the hard part.
export const TRAPS = {
  snare:    { name: 'Snare', needs: { cord: 1, twigs: 1 }, time: 3, water: false, prey: 'hare', rate: [0.03, 0.09, 0.2], done: 'The loop hangs a hand above the ground. Now I leave it alone.', note: 'For hares. Works far better on fresh tracks' },
  deadfall: { name: 'Deadfall trap', needs: { stone: 2, sticks: 1 }, time: 4, water: false, prey: 'squirrel', rate: [0.05, 0.12, 0.22], done: 'One nudge and the stones come down.', note: 'For squirrels. Stones propped on a notched stick' },
  basket:   { name: 'Fish trap', needs: { twigs: 3, cord: 1 }, time: 12, water: true, prey: 'fish', rate: [0.3, 0.3, 0.3], done: 'The mouth faces downstream. Easy to swim into, hard to leave.', note: 'A woven basket set in the stream' },
  net:      { name: 'Gill net', needs: { cord: 4, stone: 2 }, time: 14, water: true, prey: 'fish', rate: [0.9, 0.9, 0.9], done: 'Stones hold the bottom, and the current hangs it open.', note: 'Slow to knot, and the best there is for fish' },
};
export const lacks = (g, needs) => Object.keys(needs).filter(k => g.count(k) < needs[k]).map(k => ITEMS[k].name.toLowerCase() + (needs[k] > 1 ? ` × ${needs[k]}` : ''));
export const needWhy = (g, needs) => { const l = lacks(g, needs); return l.length ? `Needs ${l.join(' and ')}` : null; };

// How much small game uses a place, 0 to 2: paths worn through the moss, and brush to feed on and hide in.
export function sign(g, x, z) {
  const w = g.world, brush = [...w.near(x, z, 7)].filter(o => !o.gone && ['blueberry', 'dwarf', 'willow'].includes(o.kind)).length;
  const s = w.trail(x, z) * 1.2 + Math.min(1, brush / 5) - w.open(x, z) * 0.4;
  return s > 0.85 ? 2 : s > 0.4 ? 1 : 0;
}
export const signWords = n => ['No tracks. Nothing comes through here often.', 'A few old droppings, and a stem bitten off at an angle. Hares pass now and then.', 'Fresh droppings, and a path worn through the moss. This is where a snare belongs.'][n];

const near = (g, x, z) => g.thingsNear(x, z, 5, 'trap').length > 0;
export function trapEntries(g, put, at, inWater) {
  for (const kind in TRAPS) {
    const T = TRAPS[kind]; if (T.water !== inWater) continue;
    put(inWater ? 'Fish' : 'Trap', `${kind === 'basket' ? 'Weave and set a fish trap' : kind === 'net' ? 'Knot and set a gill net' : kind === 'snare' ? 'Set a snare' : 'Build a deadfall trap'}`, T.time, 2.2, near(g, at.x, at.z) ? 'Too close to my other trap' : needWhy(g, T.needs), () => {
      for (const k in T.needs) g.take(k, T.needs[k]);
      g.addThing({ type: 'trap', trap: kind, x: at.x, z: at.z, rot: g.p.dir, sign: inWater ? 1 : sign(g, at.x, at.z), caught: null, n: 0 });
      g.gain('knots', 0.1); g.say(T.done);
    }, { key: kind, note: T.note, sound: 'carve' });
  }
}
export function stepTraps(g, dt) {
  const dark = g.env.dark;
  for (const t of g.things) if (t.type === 'trap') {
    const T = TRAPS[t.trap], room = t.trap === 'net' ? 3 : 1;
    if (t.n < room && Math.random() < T.rate[t.sign] * (dark ? 0.085 : 0.02) * dt / 60) { t.n++; t.caught = T.prey; t.since = g.t; g.touch(t); }
    else if (t.n && !T.water && g.t - t.since > 30 * 60) { t.n = 0; t.caught = null; t.robbed = true; g.touch(t); }
  }
}
export function trapMenu(g, t, at, e, job) {
  const T = TRAPS[t.trap], by = { pose: 'kneel', sound: 'rustle', reach: 1.3 };
  job('Check it', 0.8, 2.2, () => {
    if (!t.n) { g.say(t.robbed ? 'Something got here first. Only a little fur is left. I set it again.' : T.water ? 'Empty. Water and weed.' : 'Nothing yet. It still hangs right.'); t.robbed = false; return; }
    const n = t.n; t.n = 0; t.caught = null; g.touch(t); g.give(T.prey, n); g.first('catch', '');
    g.body.mood = clamp(g.body.mood + 10, 0, 100); g.say(T.prey === 'fish' ? (n > 1 ? `${n} whitefish. That is a real meal.` : 'A whitefish, cold and silver.') : T.prey === 'hare' ? 'A hare. Thank you. I set the snare again.' : 'A squirrel. Small, but it is meat.', 'good');
  }, by);
  if (!T.water) e.push({ label: 'Look for tracks', time: 0.6, met: 1.5, at, reach: 1.4, pose: 'look', done: () => g.say(signWords(t.sign)) });
  job('Take it apart', 1.5, 2.2, () => { g.removeThing(t); for (const k in T.needs) g.give(k, T.needs[k], 0.3); }, by);
  return { title: T.name, entries: e, target: t };
}
