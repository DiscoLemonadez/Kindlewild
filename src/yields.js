// What each thing in the forest holds, so that nothing out here is endless. A tree's size settles how many logs are in it,
// what was taken while it stood is missing once it lies down, and moss, stones and grass run out a patch of ground at a time.
import { tall } from './world.js';
import { clamp } from './rng.js';

// Metres of tree to one log length, the fewest and most, and how many the time for felling it was worked out for.
const LOGS = { spruce: [2.35, 3, 7, 5], birch: [2.9, 2, 6, 4], snag: [1.85, 3, 5, 4], char: [2.5, 2, 4, 3] };
export const logsIn = o => { const [m, lo, hi] = LOGS[o.kind]; return clamp(Math.round(tall(o) / m), lo, hi); };
/** How much longer or shorter than usual this one takes to fell. */
export const girth = o => logsIn(o) / LOGS[o.kind][3];

/** Curls of loose bark on a birch, two to a handful. */
export const barkOn = o => 2 * Math.max(0, clamp(Math.round(tall(o) / 3.8), 2, 4) - ((o.left && o.left.bark) || 0));
/** Thin logs in a young spruce. */
export const thinIn = o => (tall(o) < 3.2 ? 1 : 2);

/** What a tree still has on it when it comes down. */
export function felled(o) {
  const u = o.left || {}, spare = (n, k) => Math.max(0, n - (u[k] || 0)), rounds = logsIn(o);
  if (o.kind === 'spruce') return { rounds, limbs: 1 + spare(2, 'dead'), boughs: 3 + spare(4, 'boughs'), poles: 1, bark: 0 };
  if (o.kind === 'birch') return { rounds, limbs: 3, boughs: 0, poles: 0, bark: barkOn(o) };
  if (o.kind === 'snag') return { rounds, limbs: 1 + spare(3, 'sticks'), boughs: 0, poles: 0, bark: 0 };
  return { rounds, limbs: 1 + spare(2, 'sticks'), boughs: 0, poles: 0, bark: 0 };
}
// Trees felled before this was kept all held the same.
const OLD = { spruce: { rounds: 5, limbs: 2, boughs: 5 }, birch: { rounds: 4, limbs: 3 }, snag: { rounds: 4, limbs: 2 }, char: { rounds: 3, limbs: 1 } };
/** What a felled trunk held when it came down. */
export const whole = t => t.full || OLD[t.kind] || OLD.snag;

// ---------- the ground itself ----------
// Kept by patches seven paces across, with everything else searched there, in g.stats.found.
const PATCH = 7, MOSS = 24;          // armfuls of moss and leaves on one patch
const key = (x, z) => `${Math.floor(x / PATCH)},${Math.floor(z / PATCH)}`;
const patch = (g, x, z) => { const all = (g.stats.found ||= {}); return all[key(x, z)] ||= {}; };
/** How often something was looked for or taken on this patch. */
export const spent = (g, x, z, what) => (((g.stats.found || {})[key(x, z)] || {})[what] || 0);
export const spend = (g, x, z, what, n = 1) => { const p = patch(g, x, z); p[what] = (p[what] || 0) + n; };
export const mossAt = (g, x, z) => Math.max(0, MOSS - spent(g, x, z, 'moss'));
/** Rakes up to n armfuls off this patch. Returns how many there were. */
export function rakeMoss(g, x, z, n) { const got = Math.min(n, mossAt(g, x, z)); if (got) spend(g, x, z, 'moss', got); return got; }
const ROUND = [[0, 0], [PATCH, 0], [-PATCH, 0], [0, PATCH], [0, -PATCH], [PATCH, PATCH], [-PATCH, PATCH], [PATCH, -PATCH], [-PATCH, -PATCH]];
/** The same, from the patches all around a spot. */
export const mossRound = (g, x, z) => ROUND.reduce((n, [a, b]) => n + mossAt(g, x + a, z + b), 0);
export const rakeRound = (g, x, z, n) => { let got = 0; for (const [a, b] of ROUND) if (got < n) got += rakeMoss(g, x + a, z + b, n - got); return got; };

// ---------- in words ----------
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const num = n => NUMBER[n] || String(n);
// One of it, and several.
const NAMES = {
  bark: ['curl of birch bark', 'curls of birch bark'], round: ['log', 'logs'], thinlog: ['thin log', 'thin logs'], split: ['piece of split wood', 'pieces of split wood'], pole: ['pole', 'poles'],
  sticks: ['bundle of sticks', 'bundles of sticks'], twigs: ['bundle of twigs', 'bundles of twigs'], boughs: ['armful of boughs', 'armfuls of boughs'], debris: ['armful of moss', 'armfuls of moss'],
  mud: ['armful of mud', 'armfuls of mud'], stone: ['stone', 'stones'], strips: ['strip of willow bark', 'strips of willow bark'], roots: ['root', 'roots'], withes: ['bundle of shoots', 'bundles of shoots'], grass: ['handful of dry grass', 'handfuls of dry grass'],
  curls: ['feather stick', 'feather sticks'], berries: ['handful of blueberries', 'handfuls of blueberries'], cranberries: ['handful of cranberries', 'handfuls of cranberries'], hips: ['handful of rose hips', 'handfuls of rose hips'],
  innerbark: ['strip of inner bark', 'strips of inner bark'], charcoal: ['piece of charcoal', 'pieces of charcoal'], pebble: ['round pebble', 'round pebbles'], grubs: ['grub', 'grubs'], chert: ['piece of chert', 'pieces of chert'], slate: ['piece of slate', 'pieces of slate'],
};
/** "six curls of birch bark", or nothing for a thing that is not counted out loud. */
export const amount = (id, n) => (NAMES[id] && n > 0 ? `${num(n)} ${NAMES[id][n === 1 ? 0 : 1]}` : '');
/** All of a haul in one line: "Two bundles of sticks and one bundle of twigs". */
export function haul(got) {
  const all = Object.entries(got).map(([id, n]) => amount(id, n)).filter(Boolean); if (!all.length) return '';
  const s = all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0]; return s[0].toUpperCase() + s.slice(1);
}
