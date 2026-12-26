// A night's sleep. Once he lies down somewhere sound he sleeps until morning, and only something that would wake a man wakes him:
// the cold, rain on his face, a fire he meant to keep, or once in a while something large walking past in the dark.
// g.night is the night so far, so that going back to sleep carries on with it. It is never saved: a run is always picked up awake.
import { THINK, pick } from './voice.js';
import { remember } from './journal.js';
import { waterShare, DRY } from './body.js';
import { flames, isLit, life, lasts, addFuel } from './fire.js';
import { ITEMS } from './items.js';
import { R, cry, lay } from './animals.js';

// Chance wakings, by the hour of dark. Most nights under a roof have none.
export const ODDS = { passes: 0.02, mooseNear: 0.06, noise: 0.06, dream: 0.04, gust: 0.04 };
const MOST = 2, APART = 75, SAME = 300;          // chance wakings in one night, the minutes between them, and how long he can be up and still call it the same night

const awake = m => !!(m && (m.nap || m.out));    // nodding off, or passing out, is not a night's sleep
const byFire = g => g.nearestFire(g.p.x, g.p.z, 6.5);

/** He shuts his eyes. mode.fire: he means to get up and keep the fire going. */
export function bedtime(g, mode) {
  if (awake(mode)) return;
  const n = g.night && g.t - g.night.last < SAME ? g.night : (g.night = { from: g.t, big: 0, bigAt: -1e9, look: 0, hear: g.t + R(50, 110) });
  n.mode = mode; n.broke = false; n.last = g.t;
  const f = byFire(g); n.fire = f && isLit(f.fire) ? f.id : null;
}

/** One step of dt game minutes asleep. */
export function stepSleep(g, dt) {
  const b = g.body, env = g.env, n = g.night, slept = g.t - g.sleptFrom, ill = b.sick > 0.15 || b.fever > 0.15;
  // Cold enough to be dangerous. If he lies down in it again, only getting colder still wakes him again.
  const risk = n || g; if (b.core < Math.min(35.4, (risk.coldAt ?? 99) - 0.5)) { risk.coldAt = b.core; return rouse(g, THINK.coldSleep, 'bad'); }
  if (awake(g.sleepMode) || !n) return;
  n.last = g.t;
  const f = n.fire && g.things.find(t => t.id === n.fire), dead = n.fire && !(f && isLit(f.fire));
  if (b.shiver > 120 && !n.cold && slept > 95) { n.cold = true; const out = n.fire && !(f && flames(f.fire)); if (out) remember(g, 'night', 'fireout'); return rouse(g, out ? THINK.outAsleep : THINK.coldWake, 'bad'); }
  if (waterShare(b) > DRY.sleepless && g.t - (b.dryWoke ?? -1e9) > 720) { b.dryWoke = g.t; return rouse(g, THINK.dryWake, 'bad'); }
  if (env.rain > 0.2 && !n.rain) { n.rain = true; remember(g, 'night', 'rain'); return rouse(g, THINK.rainWake, 'bad'); }
  if (env.light > 0.4 && ((b.tired <= 1 && !ill) || (slept > 420 && b.tired < 45) || slept > 640)) return g.wake(dead ? THINK.fireGone : b.tired < 15 ? THINK.rested : THINK.sleptOk);
  if (b.tired <= 1 && slept > 600) return g.wake(THINK.longNight);      // winter nights outlast any sleep
  if (g.sleepMode.fire && f && tend(g, n, f)) return;
  if (env.dark) { if (!chance(g, n, dt)) halfHeard(g, n); }
}
function rouse(g, text, tone) { g.wake(text, tone); return true; }

// ---------- keeping the fire ----------
// Up on one elbow, wood on, and down again. It is his own wood, from what lies within reach of the fire, and every time costs a little rest.
function tend(g, n, f) {
  if (g.t < n.look) return false;
  n.look = g.t + 5;
  const q = f.fire;
  if (!isLit(q)) { if (n.out) return false; n.out = true; remember(g, 'night', 'fireout'); return rouse(g, THINK.outAsleep, 'bad'); }
  if (q.heat > 3.6 && life(q) > 0.5) return false;
  if (stoke(g, f)) { n.fed = (n.fed || 0) + 1; g.body.tired = Math.min(100, g.body.tired + 1.2); g.emit('heard', pick(THINK.fedAsleep, g.heard)); return false; }
  if (n.bare || q.pieces.length > 3) return false;
  n.bare = true; return rouse(g, THINK.woodGone, 'bad');
}
/** Lays wood on until it will burn for a few hours. Returns how many pieces went on. */
export function stoke(g, f) {
  const p = g.p, x = p.x, z = p.z, q = f.fire; let put = 0;
  p.x = f.x; p.z = f.z;                                                 // what is at hand is what is at hand from the fire
  while (put < 8 && q.pieces.length < 12 && lasts(q) < 3) {
    const id = (put < 2 && q.heat < 4.5 ? ['sticks', 'split', 'round'] : ['split', 'round', 'sticks']).find(k => g.has(k)) || (q.heat < 3 && g.has('twigs') ? 'twigs' : null); if (!id) break;
    const got = g.take(id); addFuel(q, ITEMS[id].fuel, got.wet, ITEMS[id].oily); put++;
  }
  p.x = x; p.z = z; if (put) g.touch(f); return put;
}

// ---------- things in the dark ----------
function chance(g, n, dt) {
  if (n.big >= MOST || g.t - n.bigAt < APART || g.t - g.sleptFrom < 30) return false;
  const b = g.body, env = g.env, M = g.beasts.moose, lit = !!(env.fireThing && flames(env.fireThing.fire)), h = dt / 60, hit = p => Math.random() < p * h;
  const near = M && !M.wound && Math.hypot(M.x - g.p.x, M.z - g.p.z) < 240, snug = env.sheltered || (lit && env.fire > 9);
  let line = null, fear = 0;
  if (hit((near ? ODDS.mooseNear : ODDS.passes) * (lit ? 0.5 : 1))) { passes(g); line = THINK.bigWake; fear = 9; remember(g, 'night', 'passed'); }
  else if (env.weather.wind > 13 && !n.gust && hit(ODDS.gust)) { n.gust = true; line = THINK.gustWake; fear = 3; }
  else if ((b.mood < 30 || b.fear > 55) && !n.dream && hit(ODDS.dream)) { n.dream = true; line = THINK.dreamWake; fear = 4; remember(g, 'night', 'dream'); }
  else if (!snug && hit(ODDS.noise * (1 + b.fear / 60))) { line = THINK.noise; fear = 6; g.emit('noise'); }
  if (!line) return false;
  n.big++; n.bigAt = g.t; b.fear = Math.min(100, b.fear + fear); return rouse(g, line);
}
// Something the size of a horse goes by, close enough to feel in the ground. It leaves its prints, and never touches him.
export function passes(g) {
  const b = g.beasts, M = b.moose, live = b.list.some(a => a.kind === 'moose'), p = g.p, w = R(6.3), off = R(6.5, 10), side = { x: p.x + Math.cos(w) * off, z: p.z - Math.sin(w) * off };
  const at = s => ({ x: side.x + Math.sin(w) * s, z: side.z + Math.cos(w) * s }), to = at(34);
  lay(g, { kind: 'moose', id: M ? M.id : b.next++ }, at(-34), to, g.t - 4, g.t, 2.6);
  if (M && !M.wound && !live && g.world.bank(to.x, to.z) > 0.5) { M.x = to.x; M.z = to.z; }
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
