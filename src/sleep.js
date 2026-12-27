// A night's sleep. Once he lies down somewhere sound he sleeps until morning, and only something that would wake a man wakes him:
// the cold, rain on his face, a fire he meant to keep, or once in a while something large walking past in the dark.
// g.night is the night so far, so that going back to sleep carries on with it. It is never saved: a run is always picked up awake.
import { THINK, pick } from './voice.js';
import { waterShare, DRY } from './body.js';
import { flames, isLit, life, lasts, addFuel } from './fire.js';
import { FUEL, ITEMS } from './items.js';
import { R, cry, lay } from './animals.js';

// Chance wakings, by the hour of dark. Most nights under a roof have none.
export const ODDS = { passes: 0.015, mooseNear: 0.03, noise: 0.06, dream: 0.04, gust: 0.04 };
const MOST = 2, APART = 75, SAME = 300;          // chance wakings in one night, the minutes between them, and how long he can be up and still call it the same night

const LONG = 9 * 60;                             // only this much of a night counts for them, so a winter night is no worse than one in fall

const nod = m => !!(m && (m.nap || m.out));      // nodding off, or passing out, is not a night's sleep
const minds = g => g.thingsNear(g.p.x, g.p.z, 6.5, 'fire').filter(t => isLit(t.fire)).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0];

/** He shuts his eyes. mode.fire: he means to get up and keep the fire going. */
export function bedtime(g, mode) {
  if (nod(mode)) return;
  const same = g.night && g.t - g.night.last < SAME, n = same ? g.night : (g.night = { from: g.t, day: g.day, big: 0, bigAt: -1e9, look: 0, hear: g.t + R(50, 110) }), f = minds(g), core = g.body.core;
  n.mode = mode; n.broke = false; n.last = g.t; n.fire = f ? f.id : null;
  if (f && flames(f.fire)) n.out = n.cold = false;                               // a fire burns again, so he will want to know when that one dies
  if (n.coldAt) n.coldAt = core > 35.9 ? 0 : Math.min(n.coldAt, core);
}
/** Once he is up and about, what he does next may put it right. */
export const upAgain = g => { if (g.night) g.night.broke = g.night.rain = g.night.bare = false; };

/** One step of dt game minutes asleep. */
export function stepSleep(g, dt) {
  const m = g.sleepMode, b = g.body, env = g.env;
  if (m.out && g.t >= m.out) { g.sleepMode = {}; g.night = null; bedtime(g, g.sleepMode); }      // passed out, and then simply asleep
  if (nod(g.sleepMode)) { if (b.core < 35.4) g.wake(THINK.coldSleep, 'bad'); return; }
  const n = g.night, slept = g.t - g.sleptFrom, all = g.t - n.from, ill = b.sick > 0.15 || b.fever > 0.15;
  // Cold enough to be dangerous. If he lies down in it again, only getting colder still wakes him again.
  if (b.core < (n.coldAt ? n.coldAt - 1 : 35.4)) { n.coldAt = b.core; return rouse(g, THINK.coldSleep, 'bad'); }
  n.last = g.t;
  const f = n.fire && g.things.find(t => t.id === n.fire), dead = n.fire && !(f && isLit(f.fire));
  if (b.shiver > 120 && !n.cold && slept > 95) { n.cold = true; const out = n.fire && !(f && flames(f.fire)); if (out) note(g, n, 'fireout'); return rouse(g, out ? THINK.outAsleep : THINK.coldWake, 'bad'); }
  if (waterShare(b) > DRY.sleepless && g.t - (b.dryWoke ?? -1e9) > 720) { b.dryWoke = g.t; return rouse(g, THINK.dryWake, 'bad'); }
  // A roof that drips wakes him once. After that he knows, and sleeps through it until the cold gets to him. Under the open sky it is told each time he lies down in it.
  if (env.rain > 0.2 && env.roof.rain > 0.3) { if (!n.drip) { n.drip = true; note(g, n, 'rain'); return rouse(g, THINK.dripWake, 'bad'); } }
  else if (env.rain > 0.2 && !n.rain) { n.rain = true; note(g, n, 'rain'); return rouse(g, THINK.rainWake, 'bad'); }
  if (env.light > 0.4 && ((b.tired <= 1 && !ill) || (all > 420 && b.tired < 45) || all > 640)) return g.wake(dead ? THINK.fireGone : b.tired < 15 ? THINK.rested : THINK.sleptOk);
  if (b.tired <= 1 && slept > 600) return g.wake(THINK.longNight);      // winter nights outlast any sleep
  if (g.sleepMode.fire && f && tend(g, n, f)) return;
  if (env.dark) { if (!chance(g, n, dt)) halfHeard(g, n); }
}
// For his journal, on the page of the day this night belongs to, even when the count has already turned over.
function note(g, n, key) { const d = (g.journal || {})[n.day]; if (d && !d.e.some(q => q[1] === 'night' && q[2] === key)) d.e.push([24, 'night', key, 1]); }
function rouse(g, text, tone) { g.wake(text, tone); return true; }

// ---------- keeping the fire ----------
// Up on one elbow, wood on, and down again. It is his own wood, from what lies within reach of the fire, and every time costs a little rest.
function tend(g, n, f) {
  if (g.t < n.look) return false;
  n.look = g.t + 5;
  const q = f.fire;
  if (!isLit(q)) { if (n.out) return false; n.out = true; note(g, n, 'fireout'); return rouse(g, THINK.outAsleep, 'bad'); }
  if (q.heat > 3.6 && life(q) > 0.5) return false;
  if (q.pieces.filter(p => !p.lit).length > 2) return false;           // there is wood on it that has yet to catch
  if (stoke(g, f)) { n.fed = (n.fed || 0) + 1; g.body.tired = Math.min(100, g.body.tired + 1.2); g.emit('heard', pick(THINK.fedAsleep, g.heard)); return false; }
  if (n.bare || q.pieces.length > 3) return false;
  n.bare = true; return rouse(g, THINK.woodGone, 'bad');
}
/** Lays wood on until it will burn for a few hours, from the piles by the fire. Returns how many pieces went on. */
export function stoke(g, f) {
  const q = f.fire, piles = g.thingsNear(f.x, f.z, 4.3, 'pile'), find = id => { for (const t of piles) { const s = !t.gone && t.items.find(s => s.id === id && s.n >= 1); if (s) return { t, s }; } };
  let put = 0, mins = 0;
  while (mins < 420 && q.pieces.length < 12 && lasts(q) < 3) {          // what is laid burns two or three pieces at a time
    const got = (put < 2 && q.heat < 4.5 ? ['sticks', 'split', 'thinlog', 'round'] : ['split', 'thinlog', 'round', 'sticks']).map(find).find(Boolean) || (q.heat < 3 && find('twigs')); if (!got) break;
    const { t, s } = got, it = ITEMS[s.id]; addFuel(q, it.fuel, s.wet || 0, it.oily); mins += FUEL[it.fuel].mins; put++;
    s.n--; t.items = t.items.filter(s => s.n > 0); if (t.items.length || t.stack) g.touch(t); else g.removeThing(t);
  }
  if (put) { g.touch(f); g.emit('pack'); } return put;
}

// ---------- things in the dark ----------
function chance(g, n, dt) {
  if (n.big >= MOST || g.t - n.from > LONG || g.t - n.bigAt < APART || g.t - g.sleptFrom < 30) return false;
  const b = g.body, env = g.env, M = g.beasts.moose, lit = !!(env.fireThing && flames(env.fireThing.fire)), h = dt / 60, hit = p => Math.random() < p * h;
  const near = M && !M.wound && Math.hypot(M.x - g.p.x, M.z - g.p.z) < 240, snug = env.sheltered || (lit && env.fire > 9);
  let line = null, fear = 0;
  if (!n.passed && hit((near ? ODDS.mooseNear : ODDS.passes) * (lit ? 0.5 : 1))) { n.passed = true; passes(g); line = THINK.bigWake; fear = 9; note(g, n, 'passed'); }
  else if (env.weather.wind > 13 && !n.gust && hit(ODDS.gust)) { n.gust = true; line = THINK.gustWake; fear = 3; }
  else if ((b.mood < 30 || b.fear > 55) && !n.dream && hit(ODDS.dream)) { n.dream = true; line = THINK.dreamWake; fear = 4; note(g, n, 'dream'); }
  else if (!snug && hit(ODDS.noise * (1 + b.fear / 60))) { line = THINK.noise; fear = 6; g.emit('noise'); }
  if (!line) return false;
  n.big++; n.bigAt = g.t; b.fear = Math.min(100, b.fear + fear); return rouse(g, line);
}
// Something the size of a horse goes by, close enough to feel in the ground. It leaves its prints, and never touches him.
export function passes(g) {
  const b = g.beasts, M = b.moose, live = b.list.some(a => a.kind === 'moose'), p = g.p, w = R(6.3), off = R(6.5, 10), side = { x: p.x + Math.cos(w) * off, z: p.z - Math.sin(w) * off };
  const at = s => ({ x: side.x + Math.sin(w) * s, z: side.z + Math.cos(w) * s }), to = at(34), on = at(100);
  lay(g, { kind: 'moose', id: M ? M.id : b.next++ }, at(-34), to, g.t - 4, g.t, 2.6);
  if (M && !M.wound && !live) { if (g.world.bank(on.x, on.z) > 0.5) { M.x = on.x; M.z = on.z; } M.next = Math.max(M.next, g.t + R(240, 400)); }      // gone on its way, too far off to turn round and find him
  cry(g, 'crash', { kind: 'moose', x: side.x, z: side.z });
}

// What reaches him without waking him. Only ever something that is true just then.
function halfHeard(g, n) {
  if (g.t < n.hear) return;
  n.hear = g.t + R(100, 190);
  const e = g.env, w = e.weather, all = [THINK.halfQuiet];
  if (w.rain > 0.12 && e.sheltered) all.push(THINK.halfRain, THINK.halfRain); if (w.snow > 0.12) all.push(THINK.halfSnow, THINK.halfSnow); if (w.wind > 8) all.push(THINK.halfWind);
  if (e.fireThing && flames(e.fireThing.fire)) all.push(THINK.halfFire);
  g.emit('heard', pick(all[Math.floor(Math.random() * all.length)], g.heard || (g.heard = {})));
}
