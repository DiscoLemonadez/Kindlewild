// The first goal of a run: the plane that set him down comes back, waits on the shore until evening, and flies him home if he is there.
// Missing it, or sending it away, ends nothing. No drawing happens here: src/visit.js draws the plane, src/landing.js finds the shore.
// g.pickup (saved): { day, feet, at, out, edge, side, comes, goes, state: 'here' or 'gone', left, why }. Runs from before there was a pickup have none.
import { landingFor, along } from './landing.js';
import { calendar } from './starts.js';
import { opens, remember, spell } from './journal.js';
import { guess, how, isLost, isUnsure } from './nav.js';
import { compass } from './shelter.js';
import { iceAt } from './season.js';
import { MINUTES_PER_SECOND } from './pace.js';

export const DAYS = 30;                          // which of his days it comes back on. This is the only place the number is set
export const TOUCH = 14, STILL = 26;             // seconds after he first hears it: when it touches down, and when it lies still at the shore
const NOON = 720, LATEST = 900, CLOSE = 21 * 60, DIM = 0.3, HOLD = 40;          // clock minutes: when it is due, how late weather can make it, and when it goes even if it is light. DIM: the light it needs to leave by. HOLD: how long it waits for someone it can see

export const newPickup = () => ({ day: DAYS });
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), cap = s => s[0].toUpperCase() + s.slice(1);
// What the lake is like on the day, by the calendar: open water, ice that bears a plane, or neither, and then it is a gravel bar.
const feetFor = day => { const d = calendar(day * 1440); return d >= 278 || d <= 50 ? 'floats' : d >= 87 && d <= 243 ? 'skis' : 'tyres'; };

/** Where it will put down. Settled once, when the run begins, and kept with it. */
export function landing(g) {
  const p = g.pickup; if (!p) return null;
  if (!p.at) { const feet = feetFor((g.came || 0) + p.day - 1), { at, out, edge, side } = landingFor(g, feet), r = q => ({ x: Math.round(q.x * 1000) / 1000, z: Math.round(q.z * 1000) / 1000 }); Object.assign(p, { feet, at: r(at), out: r(out), edge: r(edge), side }); }
  return p;
}
const shore = p => (p.feet === 'tyres' ? 'a gravel bar on the river' : 'the shore of the big lake'), first = g => ({ x: g.nav.start[0], z: g.nav.start[1] });
const wayIn = g => { const p = landing(g), s = first(g); return { way: compass(p.edge.x - s.x, p.edge.z - s.z), how: how(far(p.edge, s)) }; };
/** It lies at the shore, and can be walked up to. */
export const lying = g => { const p = g.pickup; return !!(p && p.state === 'here' && g.t - p.comes >= STILL * MINUTES_PER_SECOND); };
export const waiting = g => !!(g.pickup && !g.pickup.state);

// ---------- what he is told ----------
/** The pilot, as he is set down. */
export const promise = g => `“${cap(spell(g.pickup.day))} days. I’ll be back around midday, ${landing(g).feet === 'tyres' ? 'at the gravel bar on the river' : 'at the big lake'}. I can’t stay past evening.”`;
export function remindSelf(g) { const w = wayIn(g); g.say(`${cap(spell(g.pickup.day))} days, the pilot said. ${landing(g).feet === 'tyres' ? 'The gravel bar on the river' : 'The big lake'} is ${w.way} of here, ${w.how}.`); }
/** The note that stays at the front of his journal until it has come and gone. */
export function note(g) {
  const p = g.pickup; if (!p || p.state === 'gone') return null; if (p.state === 'here') return `The plane is here, on ${shore(landing(g))}. It won’t stay past evening.`;
  const left = p.day - g.day, w = wayIn(g); if (left < 0) return null;
  return `The plane comes ${left > 1 ? `in ${spell(left)} days` : left ? 'tomorrow' : 'today'}, around midday, to ${shore(p)}. That’s ${w.way} of where I walked in, ${w.how}.`;
}
/** For the card of a new morning, when it is close. */
export const morningWord = g => (waiting(g) && [1, 0].includes(g.pickup.day - g.day) ? note(g) : null);
/** What he counts on the page of a day that is over. */
export function countWord(g, day) { const p = g.pickup; if (!p) return ''; const left = p.day - day; return left === 1 ? 'The plane comes tomorrow.' : [25, 20, 15, 10, 7, 5, 3, 2].includes(left) ? `${cap(spell(left))} days until the plane.` : ''; }
/** How his first page begins. */
export const firstWord = g => { const p = landing(g), w = wayIn(g); return `The plane set me down and left. It comes back on day ${spell(p.day)}, around midday, to ${shore(p)}, ${w.way} of where I walked in. Then it was just me and the trees.`; };

const SAY = {
  day: ['Today’s the day. The plane comes around midday, and it won’t stay past evening.'], eve: ['One more night. I could be going home tomorrow.'], eveFar: ['The plane comes tomorrow, and it’s a long walk to the lake. I should start early, or sleep closer tonight.'],
  place: ['This is the place. This is where the plane comes back to.', 'So this is where I’ll be picked up. I want to remember how I got here.'],
  dim: ['It’s getting late. The plane won’t sit there much longer.'], wait: ['It’s seen me. It’s holding on.'],
  gone: ['That’s the engine opening up. There goes my ride. Well. The woods weren’t done with me.', 'It’s leaving without me. All right. I know how to live here.'],
  missed: ['It’s been and gone, and I never got there. All right. One day at a time, then.'], stay: ['There. I said it out loud. I’m staying.', 'It’s very quiet now. I picked this.'],
};
const awake = g => !g.asleep;

// ---------- the day itself ----------
const flyable = w => w.rain < 0.5 && (w.snow || 0) < 0.5 && (w.fog || 0) < 0.4 && w.wind < 11;
/** One step of the run. */
export function stepPickup(g) {
  const p = g.pickup; if (!p) return; const pos = g.p;
  if (p.state === 'gone') { if (p.tell && awake(g)) { p.tell = 0; g.say(SAY.missed); } return; }
  if (!p.state) {
    if (g.day < p.day - 1) return near(g, p); landing(g);
    if (g.day === p.day - 1) { if (g.hour > 17) g.mull('planeEve', 1e6, p.feet !== 'tyres' && far(pos, p.edge) > 600 ? SAY.eveFar : SAY.eve); return near(g, p); }
    if (!p.comes) {          // around midday, or in the first gap in bad weather after it
      const open = opens(g, p.day), noon = Math.floor((open + NOON) / 1440) * 1440 + NOON; let t = noon; while (t < noon + LATEST - NOON && !flyable(g.weather.at(t))) t += 15; if (!flyable(g.weather.at(t))) t = noon;
      p.comes = t + (g.seed % 7) * 5; let e = p.comes + 90; while (e % 1440 < CLOSE && g.weather.sun(e).light > DIM) e += 5; p.goes = e;
    }
    if (g.t < p.comes) { if (g.t > p.comes - 330 && awake(g)) g.mull('planeDay', 1e6, SAY.day); return near(g, p); }
    p.state = 'here'; g.emit('plane', 'comes'); const text = `An engine, off to the ${compass(p.at.x - pos.x, p.at.z - pos.z)}. That’s my plane, coming in to the ${p.feet === 'tyres' ? 'river' : 'lake'}.`;
    if (g.asleep && !(g.sleepMode.out > g.t)) g.wake(text, 'good'); else if (awake(g)) g.say(text, 'good');
    if (awake(g)) { remember(g, 'tale', 'Heard the plane come in'); g.cheer('plane', 8); }
    return;
  }
  const d = far(pos, p.edge);
  if (g.t > p.goes - 60 && d > 25 && awake(g)) g.mull('planeDim', 1e6, SAY.dim, 'bad');
  if (g.t < p.goes) return;
  if (d < 130 && awake(g) && g.t < p.goes + HOLD) return g.mull('planeWait', 1e6, SAY.wait);          // nobody flies off from a man who is walking up to the shore
  off(g, 'missed'); if (awake(g)) { g.say(SAY.gone, 'bad'); remember(g, 'tale', 'Heard the plane leave without me'); } else { p.tell = 1; remember(g, 'tale', 'Missed the plane'); }
}
function off(g, why) { Object.assign(g.pickup, { state: 'gone', left: g.t, why }); g.emit('plane', 'goes'); }
/** He sends it away. */
export function stayOn(g) { if (!lying(g)) return; off(g, 'stayed'); g.say(SAY.stay); remember(g, 'tale', 'Told the pilot I was staying'); }
// He knows the spot when he comes to it.
function near(g, p) { if (p.at && !p.seen && awake(g) && far(g.p, p.edge) < 22) { p.seen = 1; g.say(SAY.place, 'good'); } }

// ---------- menus ----------
/** Beside it, where he can step up: off the shore onto the back of a float, or on ice at the door. */
export function door(g) { const p = g.pickup; if (p.feet === 'floats') return along(p.edge, p.out, -0.7); for (const k of [1.9, -1.9]) { const q = along(p.at, p.out, 0.2, k); if (p.feet === 'tyres' || iceAt(g, q.x, q.z) > 0.12) return q; } return along(p.edge, p.out, -0.7); }
export const planeThing = g => { const p = g.pickup; return lying(g) ? (g._plane ||= { type: 'plane', id: 'plane', x: p.at.x, z: p.at.z, rot: Math.atan2(p.out.x, p.out.z) }) : null; };
/** Whether a spot, h metres up, is on it. */
export function onPlane(g, x, z) { const p = g.pickup, dx = x - p.at.x, dz = z - p.at.z, s = dx * p.out.x + dz * p.out.z, k = Math.abs(dx * p.out.z - dz * p.out.x); return (s > -4.7 && s < 2.4 && k < 1.2) || (s > -0.9 && s < 1.1 && k < 5.4); }
export function planeMenu(g, t) {
  const at = door(g), step = (label, what, note) => ({ label, time: 0, at, reach: 1.5, note, can: () => (lying(g) ? null : 'It’s gone.'), done: () => g.emit(what) });
  return { title: 'The plane', entries: [step('Climb aboard and go home', 'board', 'It asks first'), step('Tell the pilot I’m staying', 'stay', 'It asks first. The plane won’t come back')], target: t };
}
/** For his own menu, while there is a plane to meet. */
export function wayEntry(g) {
  if (!g.pickup || g.pickup.state === 'gone') return null;
  return { label: 'Which way does the plane come in?', time: 0.1, met: 1.3, at: null, pose: 'look', done: () => {
    const p = landing(g), q = guess(g, p.edge), it = p.feet === 'tyres' ? 'the gravel bar' : 'the lake'; if (far(g.p, p.edge) < 25) return g.say('Right here.');
    g.p.dir = q.a; g.say(isLost(g) ? `${cap(q.way)}, maybe. I don’t even know where I am.` : isUnsure(g) ? `I think ${it} is to the ${q.way}. I think.` : `At ${it}, to the ${q.way}. ${cap(how(q.d))}.`);
  } };
}
/** What stands in his way while it lies there: along both floats or legs. */
export function planeCircles(g, out, x, z, r) { const p = g.pickup; if (!lying(g) || Math.hypot(p.at.x - x, p.at.z - z) > r + 6) return; for (let s = -4; s <= 2.2; s += 0.8) for (const k of s > -3 ? [-0.95, 0, 0.95] : [0]) { const q = along(p.at, p.out, s, k); out.push({ ...q, r: 0.55 }); } }
