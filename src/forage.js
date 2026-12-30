// Wild food besides blueberries: cranberries in the moss, rose hips on the river banks, and inner bark when there is nothing else.
// Also the sizes fish come in, and the weeks in fall when they move down the stream.
import { handful } from './people.js';
import { clamp, smooth, hash2 } from './rng.js';
import { THINK } from './voice.js';

const START = 226;                                 // August 15, the day the clock starts
export const late = g => (START + Math.floor(g.t / 1440)) % 365 - START;      // days since August 15, below zero in the new year
const days = g => (late(g) + 365) % 365;

// ---------- plants ----------
// Share of the fruit still there. Cranberries ripen after the blueberries, and keep under the snow until spring. Hips dry on the stem, and birds take them.
export const cranberries = g => { const d = days(g); return smooth(12, 24, d) * (1 - smooth(215, 262, d)); };
export const roseHips = g => { const d = days(g); return smooth(16, 30, d) * (1 - 0.75 * smooth(70, 200, d)) * (1 - smooth(225, 262, d)); };
const patch = (g, x, z, salt) => hash2(Math.floor(x / 7), Math.floor(z / 7), g.seed + salt);
const richness = r => (r < 0.45 ? 0 : r < 0.75 ? 2 : r < 0.93 ? 3 : 5);
// How many handfuls one patch of ground, seven paces across, can give this season.
export function crop(g, kind, at, bank, forest) {
  const w = g.world, share = kind === 'cranberries' ? cranberries(g) : roseHips(g);
  const fits = kind === 'cranberries' ? forest > 0.2 && bank > 6 : bank < 12 || forest < 0.35 || w.trail(at.x, at.z) > 0.4;
  return fits ? Math.round(richness(patch(g, at.x, at.z, kind === 'cranberries' ? 7101 : 7207)) * share) : 0;
}
// Lines for the ground menu. look: the search of one patch, see searchEntries in actions.js.
export function forageEntries(g, look, at, bank, forest, been) {
  const search = (kind, label, note, time) => {
    const all = crop(g, kind, at, bank, forest), left = all - (been[kind] || 0);
    look(kind, label, note, Math.max(1, all), () => {
      if (left <= 0) { g.gain('plants', 0.03); return g.say(kind === 'cranberries' ? THINK.noCranberries : THINK.noHips); }
      g.give(kind, 1 + (Math.random() < handful(g) ? 1 : 0)); g.gain('plants', 0.08); g.first('food', ''); g.mull(kind, 5, THINK[kind]);
    }, time);
  };
  if (cranberries(g) > 0.1 && forest > 0.2 && bank > 6) search('cranberries', 'Look for cranberries', 'Low in the moss under the trees. They last into winter', 8);
  if (roseHips(g) > 0.1 && (bank < 12 || forest < 0.35)) search('hips', 'Look for rose hips', 'On thorny stems along the banks and in the open. They stay on after the frost', 7);
}
// Scraped off a living tree. Hardly worth the work, and that is the truth of it.
export function barkFood(g, o, job, used, take, edge) {
  const cold = g.season.ground < 0 ? 1.6 : 1;
  job('Scrape off inner bark to eat', 14 * cold, 3, () => { take('inner'); g.give('innerbark', 2, 0.3); g.gain('plants', 0.05); g.mull('innerbark', 5, THINK.innerbark); }, {
    why: !edge ? 'Needs a cutting edge' : used('inner') < 2 ? null : 'Any more would kill the tree', rep: 'inner', pose: 'reach', sound: 'peel', note: 'Bitter and stringy. A last resort' });
}
// How heavily each sits on the stomach, against blueberries.
export const PLANTS = { berries: 1, cranberries: 1.2, hips: 1.2, innerbark: 1.6 };

// ---------- meat with no fat ----------
// The body can only live on so much lean meat. Past that it goes to waste, and he feels worse for it.
export const LEAN = { meat: 0.86, cooked: 0.86, drymeat: 0.86 }, LEAN_DAY = 1300, LEAN_ROOM = 900;
export const stepLean = (b, min) => { b.lean = Math.max(0, (b.lean || 0) - LEAN_DAY * min / 1440); };
// What is left of these calories once the body has taken what lean meat it can use. share: how much of them is lean.
export function useful(g, kcal, share) {
  if (!(share > 0)) return kcal;
  const b = g.body, lean = kcal * share, ok = Math.min(lean, Math.max(0, LEAN_ROOM - (b.lean || 0)));
  b.lean = (b.lean || 0) + ok;
  if (ok < lean * 0.5) { b.thirst += 0.06; g.mull('lean', 6, THINK.tooLean, 'bad'); }
  return kcal - lean + ok;
}

// ---------- fish ----------
// Most are small. Every catch is dealt out by size when it leaves the water.
const SIZES = [['grayling', 0.6], ['fish', 0.32], ['bigfish', 0.08]];
export const FISH = SIZES.map(s => s[0]);
export function landFish(g, n, wet, extra) {
  for (let i = 0; i < n; i++) { let r = Math.random(), id = 'grayling'; for (const [k, p] of SIZES) { if (r < p) { id = k; break; } r -= p; } g.give(id, 1, wet, extra && { ...extra }); }
}
// As the water cools in fall the fish leave the small streams for deeper rivers. 0, or up to 1 at the height of it.
export function fishRun(g) {
  const s = g.season, d = days(g); if (d < 30 || d > 110 || (s.ice || 0) > 0.02) return 0;
  return clamp(smooth(5.2, 3.8, s.water ?? 9), 0, 1);
}
