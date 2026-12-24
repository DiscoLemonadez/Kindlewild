// A fire is a pile of separate pieces. Each needs enough heat around it, for long enough, to catch.
import { FUEL } from './items.js';
import { clamp } from './rng.js';

const STRONG = 8.5;
export function newFire() {
  return { pieces: [], coals: 0, heat: 0, smoke: 0, wind: 0, banked: false, stones: 0, stoneHeat: 0, everLit: false, ring: 0, kept: 0 };
}
export const isLit = f => f.pieces.some(p => p.lit) || f.coals > 0.35;
export const flames = f => f.pieces.some(p => p.lit);

export function addFuel(f, cls, wet, oily) {
  f.pieces.push({ cls, wet, left: 1, lit: false, warm: 0, oily: !!oily });
  f.banked = false;
}

// Step the fire by dt game minutes. air: { rain, wind } as they reach the fire.
export function stepFire(f, dt, air) {
  let total = f.coals * (f.banked ? 0.12 : 0.55), smoke = 0;
  for (const p of f.pieces) if (p.lit) {
    const size = p.left > 0.8 ? 1 : 0.35 + 0.65 * p.left / 0.8;
    total += FUEL[p.cls].power * size * (1 - 0.55 * p.wet);
  }
  total = Math.max(0, total - air.rain * 1.6);
  if (f.boost > 0) { f.boost -= dt; total *= 1.35; }
  const unlitBig = f.pieces.filter(p => !p.lit && (p.cls === 'split' || p.cls === 'round')).length;
  if (total < 5) total *= 1 - Math.min(0.45, unlitBig * 0.13);                 // big wood on a small fire smothers it
  const windy = Math.max(0, air.wind - 4);

  const events = [];
  for (const p of f.pieces) {
    const fu = FUEL[p.cls];
    p.wet = clamp(p.wet + air.rain * 0.0035 * dt - total * 0.0016 * dt * (p.cls === 'round' ? 0.4 : 1), 0, 1);
    if (!p.lit) {
      const need = fu.need * (1 + 2 * Math.max(0, p.wet - 0.12) * (p.oily ? 0.4 : 1));
      // Wood at the edge of a fire that is already strong only dries. It catches in turn, as what is burning dies down.
      const wait = total > STRONG && p.cls !== 'tinder' && p.cls !== 'twigs';
      if (wait) p.warm = Math.min(0.6, p.warm + dt * 0.05);
      else if (total >= need) {
        p.warm += dt * Math.min(2, total / need) / (fu.warm * (1 + 5 * p.wet));
        smoke += 0.3 + p.wet;
        if (p.warm >= 1) { p.lit = true; total += fu.power * (1 - 0.55 * p.wet) * 0.8; events.push('caught'); }
      } else p.warm = Math.max(0, p.warm - dt * 0.05);
      continue;
    }
    const others = total - fu.power * (1 - 0.55 * p.wet);
    p.left -= dt / fu.mins * (1 + windy * 0.05);
    smoke += p.wet * 0.7;
    if (fu.power > 3 || total < 1) f.coals = Math.min(9, f.coals + dt * 0.012 * fu.power * (p.cls === 'twigs' ? 0.4 : 1));
    // A lone thick piece, or a small flame in the wind, can die on its own.
    if (p.cls !== 'tinder' && p.cls !== 'twigs' && total < fu.need * 0.42 + p.wet * 2.5) { p.lit = false; p.warm = 0.2; }
    if (total < 4 && windy > 2 && Math.random() < windy * 0.006 * dt) { p.lit = false; events.push('gust'); }
  }
  f.pieces = f.pieces.filter(p => p.left > 0.02);
  const half = f.banked ? 520 : 42;
  f.coals *= Math.pow(0.5, dt / half * (1 + air.rain * (f.banked ? 1 : 5)));
  if (f.coals < 0.05) f.coals = 0;
  const was = f.heat;
  f.heat += (total - f.heat) * Math.min(1, dt / 1.2);
  f.smoke += (smoke - f.smoke) * Math.min(1, dt / 1.5);
  if (f.stones) f.stoneHeat = clamp(f.stoneHeat + (f.heat > 4 ? dt / 22 : -dt / 25), 0, 1);
  if (f.ring) f.kept = clamp((f.kept || 0) + (f.heat > 3 ? dt / 70 : -dt / 360 * (1 + air.rain * 3)), 0, 1);
  if (was > 0.4 && f.heat <= 0.4 && !isLit(f)) events.push('out');
  if (flames(f)) f.everLit = true;
  return events;
}

// Radiant watts reaching someone at this distance.
// How much of the wind a stone wall and a ring of stones let through.
export const draft = f => Math.max(0, 1 - f.wind * 0.25 - (f.ring ? 0.15 : 0));
// A ring of hearth stones soaks up heat and gives it back for hours after the flames are gone.
export function fireWatts(f, dist) {
  return Math.min(230, Math.max(f.heat, (f.kept || 0) * 2.6) * 17 / (1 + Math.pow(dist / 1.7, 2.4)));
}

// Roughly how many hours the wood on it will last, played forward in still, dry air.
export function lasts(f) {
  const q = { ...f, pieces: f.pieces.map(p => ({ ...p })) }; let t = 0;
  while (t < 960 && flames(q)) { stepFire(q, 1, { rain: 0, wind: 0 }); t++; if (q.heat < 2.6 && t > 5) break; }
  return t / 60;
}
const HOURS = ['', 'an hour', 'two hours', 'three hours', 'four hours', 'five hours', 'six hours', 'seven hours', 'eight hours'];
export function lastWords(f) {
  const h = lasts(f);
  return h < 0.4 ? 'It needs wood now' : h < 0.75 ? 'Wood for half an hour' : h > 8.5 ? 'Wood for more than eight hours' : `Wood for about ${HOURS[Math.min(8, Math.round(h))]}`;
}
export function fireWords(f) {
  const lit = f.pieces.filter(p => p.lit), un = f.pieces.filter(p => !p.lit);
  const names = { tinder: 'tinder', twigs: 'twigs', sticks: 'sticks', split: 'split wood', round: 'a log' };
  const list = a => [...new Set(a.map(p => names[p.cls]))].join(', ');
  let s;
  if (!f.pieces.length && f.coals < 0.1) s = f.everLit ? 'Cold ash.' : 'Bare earth, scraped clean. Nothing laid yet.';
  else if (!isLit(f)) s = `Laid with ${list(f.pieces)}. Not lit.`;
  else if (!lit.length) s = f.banked ? 'Coals sleeping under the ash.' : 'Down to coals. Tinder would bring it back.';
  else {
    s = f.heat < 2 ? 'A tiny flame. It needs thin, dry twigs.' : f.heat < 5 ? 'Small and hungry.' : f.heat < 11 ? 'Burning well.' : 'A big, hot fire.';
    s += ` Burning: ${list(lit)}.`;
    if (un.length) s += ` Waiting its turn: ${list(un)}.`;
    s += ` ${lastWords(f)}.`;
  }
  if (f.pieces.some(p => p.wet > 0.35)) s += ' Some of the wood is hissing wet.';
  return s;
}
