// The part of him that decides whether to go on: spirits, tiredness, and the long way down to giving up.
import { is } from './people.js';
import { THINK } from './voice.js';
import { clamp, lerp, smooth } from './rng.js';
import { wetness } from './body.js';

const rnd = () => Math.random();
/* The same comfort lifts less each time. Each kind keeps a count of how much it has lifted lately, which fades by half in fourteen hours.
   Written as a slope, so many small lifts add up to the same as one big one. */
const HALF = 14 * 60, DULL = 12;
const MADE = new Set(['carving', 'craft', 'weaving', 'guitar', 'whistle', 'statue']);          // things finished by hand
export function cheer(g, kind, amount) {
  const b = g.body;
  if (!(amount > 0)) { b.mood = clamp(b.mood + (amount || 0), 0, 100); return; }
  if (MADE.has(kind) && is(g, 'crafter')) amount *= 1.4;
  const all = b.cheers || (b.cheers = {}), c = all[kind] || (all[kind] = { f: 0, t: g.t });
  c.f *= Math.pow(0.5, Math.max(0, g.t - c.t) / HALF); c.t = g.t;
  const from = c.f, to = c.f + amount, k = Math.LN2 / DULL, area = (Math.exp(-k * from) - Math.exp(-k * to)) / k;
  c.f = to;
  b.mood = clamp(b.mood + area * (1 - 0.6 * smooth(60, 110, b.mood)), 0, 100);
}

// Small things that lift him by themselves, and what two weeks at the very bottom does.
export const BOTTOM = 8, TAPOUT = 14 * 24;
export function stepMind(g, dt) {
  const b = g.body, env = g.env, h = dt / 60;
  if (!g.asleep) {
    const fine = env.light > 0.3 && env.weather.rain < 0.05 && b.shiver < 20;
    if (g.sitting && fine && !g.current && env.weather.cloud < 0.75) cheer(g, 'view', 7 * h);
    if (fine && g.hour > 4.5 && g.hour < 9 && g.world.canopy(g.p.x, g.p.z) > 0.05) cheer(g, 'birds', 1.6 * h);
    const wet = wetness(b); if (wet > 0.35) b.wasWet = true; else if (wet < 0.1 && b.wasWet) { b.wasWet = false; cheer(g, 'dry', 6); g.mull('dried', 8, THINK.dried, 'good'); }
  }
  // Giving up. Any real lift starts the count again.
  if (b.mood < BOTTOM) b.down = (b.down || 0) + h; else if (b.mood > 22) { b.down = 0; b.quits = 0; } else if (b.down > 0) b.down = Math.max(0, b.down - h * 2);
  const stage = [9.5, 11, 12.2, 13, 13.6].filter(d => b.down > d * 24).length;
  if (stage > (b.quits || 0) && !g.asleep) { b.quits = stage; g.say(stage > 3 ? THINK.quitSoon : THINK.quitting, 'bad'); }
  if (b.down >= TAPOUT && b.quits >= 5 && !g.asleep) { g.say(THINK.tapout); g.end('tapout'); return; }
  if (!g.over) stepWeary(g, dt);
}

// ---------- low spirits ----------
// At the very bottom he puts long jobs off for a while. Never anything that keeps him alive: fire, food, water, shelter, or his own wounds.
export function balks(g, a) {
  const b = g.body;
  if (b.mood >= 10 || !(a.time >= 12) || a.basic || a.care || (a.store && a.store.type) || a.sound === 'rustle' || /bow drill|figure|hut|trap|net|snare/i.test(a.label) || (/chop|cut|saw/i.test(a.label) && !g.things.some(t => t.type === 'fire' && t.fire.everLit))) return false;
  const since = g.t - (b.balked ?? -1e9);
  if (since > 45 && since < 300) return false;      // he has put it off once. Now he gets on with it
  if (since >= 300) b.balked = g.t;
  g.say(THINK.cantFace, 'bad'); return true;
}

// ---------- tiredness ----------
export function stepWeary(g, dt) {
  const b = g.body, h = dt / 60, job = g.current && g.current.phase === 'work' && g.current.time > 0 ? g.current : null;
  if (g.asleep) { b.spent = 0; const m = g.sleepMode; if (m && m.nap && g.t >= m.nap) { g.wake(''); g.mull('nodded', 3, THINK.nodded); } return; }
  b.spent = b.tired >= 97 ? (b.spent || 0) + h * (g.met > 2.6 ? 1.2 : 0.8) : Math.max(0, (b.spent || 0) - h);
  if (b.tired > 88) g.mull('spent', b.tired > 95 ? 3 : 6, b.tired > 95 ? THINK.spent : THINK.weary, 'bad');
  if (b.spent > 1.5 && g.world.bank(g.p.x, g.p.z) > 0.4) {        // the body decides for him, wherever he stands
    b.spent = 0; g.say(THINK.collapse, 'bad'); g.stop(true);
    if (!g.lying) g.lieDown({ type: 'ground', x: g.p.x, z: g.p.z });
    g.sleep({ out: g.t + 45 }); return;
  }
  if (g.sitting && !job && !g.moving && b.tired > 78) {
    if (rnd() < dt / lerp(45, 7, smooth(78, 100, b.tired))) g.sleep({ nap: g.t + 6 + rnd() * 16 });
  } else if (job && b.tired > 85 && rnd() < dt * 0.02 * smooth(83, 100, b.tired)) {
    job.spent = Math.max(0, job.spent - 0.2);                     // nodded off on his feet, and has to do some of it over
    g.mull('fumble', 2, THINK.fumble, 'bad');
    if (/chop|carve|saw/.test(job.sound || '')) g.cutHand(0.02, THINK.sleepyCut);
  }
}
// Why he can't sleep now, or null.
export const wideAwake = g => (g.body.tired < 22 && !g.env.dark && !(g.body.sick > 0.15) && !(g.body.fever > 0.15) ? 'Not tired enough to sleep' : null);
