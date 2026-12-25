// Clothing and bedding made from hides: what each piece does for the body, and what wet does to it.
// Hide that was never smoked goes stiff once it has been soaked, and has to be worked soft again. No jobs here; those are in whole.js.
import { clamp } from './rng.js';
import { THINK } from './voice.js';

// clo: warmth added. hands: how much of the cold it keeps off the fingers. wind: how much of the wind it stops. rain: how much of the rain reaching him gets to it.
export const GARMENTS = {
  parka:    { name: 'winter parka', clo: 1.3, rain: 0.7, wind: 0.85, tag: 'A thick parka' },
  mitts:    { name: 'hat and mitts', clo: 0.12, hands: 1, rain: 0.8, wool: true },
  furmitts: { name: 'hide mittens', clo: 0.06, hands: 1.2, rain: 0.8, tag: 'Hide mittens' },
  hood:     { name: 'fur hood', clo: 0.2, rain: 0.8, tag: 'A fur hood' },
  vest:     { name: 'fur vest', clo: 0.55, rain: 0.6, tag: 'Fur against my chest' },
  liners:   { name: 'fur boot liners', clo: 0.07, rain: 0, tag: 'Fur in my boots' },
};
const FURS = new Set(['furmitts', 'hood', 'vest', 'liners', 'robe']);
export const canStiffen = id => FURS.has(id);
// How much of its good a piece still does, 0 to 1.
const good = s => (1 - 0.6 * (s.wet || 0)) * (1 - 0.45 * clamp(s.stiff || 0, 0, 1));
const on = (b, id) => b.wear && b.wear[id];

/** Warmth of everything worn beside the three layers, in clo. A hood over the wool hat adds only part of the hat's. */
export function furClo(b) {
  let c = 0;
  for (const id in GARMENTS) { const s = on(b, id); if (s) c += GARMENTS[id].clo * (GARMENTS[id].wool ? 1 - 0.6 * (s.wet || 0) : good(s)) * (id === 'mitts' && on(b, 'hood') ? 0.4 : 1); }
  return c;
}
/** How much of the wind the clothes over his jacket stop. */
export const furWind = b => Math.max(0, ...Object.keys(GARMENTS).filter(id => GARMENTS[id].wind && on(b, id)).map(id => GARMENTS[id].wind * (1 - 0.4 * (b.wear[id].wet || 0))));
/** How well the hands are covered, 0 bare to 1.2. From the pack he only pulls them on now and then. */
export function handsCovered(g) {
  let most = 0;
  for (const id of ['mitts', 'furmitts']) {
    const s = on(g.body, id);
    if (s) most = Math.max(most, id === 'mitts' ? 1 - 0.4 * (s.wet || 0) : GARMENTS.furmitts.hands * good(s));
    else if (g.pack.some(q => q.id === id)) most = Math.max(most, 0.5);
  }
  return most;
}
/** Degrees colder it can get before toes freeze. */
export const feetCovered = b => (on(b, 'liners') ? 24 * good(b.wear.liners) : 0);
/** Share of the water that gets into the boots. Fat worked into the leather keeps most of a splash or wet snow out. */
export const bootLeak = b => 1 - 0.6 * clamp((b.grease || 0) * 1.5, 0, 1);
/** Warmth of hides and robes over a man lying down, or round his shoulders as he sits. */
export function hideCover(g, lying) {
  const robe = g.has('robe') ? g.stack('robe') : null, loose = lying ? Math.min(3, g.count('hide') + g.count('leather') + g.count('fur')) : 0;
  return loose * 0.35 + (robe ? (lying ? 2.4 : 0.7) * good(robe) : 0);
}
/** Into the water with everything on: k from 0 to 1, how far under he went. */
export function drench(b, k) { for (const id in b.wear || {}) if (GARMENTS[id] && !(id === 'liners' && b.off.boots)) b.wear[id].wet = Math.max(b.wear[id].wet || 0, 0.95 * k); }
export const GREASE_DAYS = 6;
// Rain, fire and time on what he wears.
export function stepFurs(g, dt) {
  const b = g.body;
  if (b.grease > 0) b.grease = Math.max(0, b.grease - dt / 1440 / GREASE_DAYS);
  for (const id in b.wear || {}) if (GARMENTS[id]) g.wetItem(Object.assign(b.wear[id], { id }), g.env.rain * GARMENTS[id].rain, g.env.fire, dt);
  for (const s of [...g.pack, ...Object.values(b.wear || {})]) if (FURS.has(s.id) && s.wet > 0.6 && !(s.smoke > 0.5) && !(s.stiff >= 1)) { s.stiff = 1; g.mull('stiffhide', 6, THINK.stiffHide, 'bad'); }
}
export const furWords = b => Object.keys(GARMENTS).filter(id => GARMENTS[id].tag && on(b, id)).map(id => (b.wear[id].wet > 0.5 ? [`${GARMENTS[id].tag}, wet`, 0] : [GARMENTS[id].tag, 1]));
