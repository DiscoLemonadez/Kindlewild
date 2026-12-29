// Trusting the ice: trying it with a pole first, and getting out again when it breaks.
import { THINK } from './voice.js';
import { iceAt, HOLDS } from './season.js';
import { depthAt, out, staff } from './ford.js';
import { asking, dared, fatal, pledged } from './risk.js';
import { clamp } from './rng.js';

const TOOL = ['pole', 'spear', 'axe', 'hatchet', 'digstick', 'spade', 'stone'];
// The thinnest ice within a couple of steps, against what he weighs with everything he carries.
export function tryIce(g, at) {
  let thin = 9; for (let r = 0; r <= 2.2; r += 0.7) for (let a = 0; a < 6.28; a += 0.8) { const x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r; if (g.world.bank(x, z) < -0.2) thin = Math.min(thin, iceAt(g, x, z)); }
  const need = lb => HOLDS * (0.75 + 0.25 * (g.who.weightLb + lb) / 235);
  return thin >= need(g.load()) * 1.5 ? 'sound' : thin >= need(g.load()) ? 'holds' : thin >= need(0) && !g.bag ? 'light' : thin > HOLDS * 0.6 ? 'maybe' : 'no';
}
export function iceEntry(g, at) {
  const tool = TOOL.find(id => g.has(id)), far = tool === 'pole' || tool === 'spear';
  return { label: far ? 'Pound the ice ahead with a pole' : 'Try the ice before I trust it', time: 1.2, met: 2.6, at, reach: far ? 2.6 : 1.5, pose: far ? 'reach' : 'kneel', sound: 'stone', why: tool ? null : 'Needs a pole, an axe or a stone', note: far ? 'Tells me what it will carry, from a safe distance' : 'From closer than I’d like. A long pole would reach', done: () => g.say({ sound: THINK.iceSolid, holds: THINK.iceHolds, light: THINK.iceLight, maybe: THINK.iceMaybe, no: THINK.iceNo }[tryIce(g, at)]) };
}

// Through the ice. In the shallows he only stands in it. Over deeper water he hangs on the edge and has to haul himself out.
export function hangOn(g, x, z) {
  if (depthAt(g, x, z) < 0.5) return;
  g.plight = { kind: 'hole', pose: 'flail', x, z, grip: 0, for: 0, step };
}
export const haul = g => 0.3 * (1 - 0.6 * g.body.numb) * (1 - 0.65 * clamp(g.load() / 100, 0, 1)) * (staff(g) ? 1.35 : 1);
function step(g, real) {
  const q = g.plight, b = g.body, trying = g.input.x || g.input.z || (g.current && g.current.phase === 'walk');
  q.for += real; b.core -= real * 0.035; b.numb = Math.min(1, b.numb + real * 0.02);
  // Left alone he still fights, but not as hard.
  q.grip += real * haul(g) * (trying ? 1 : 0.4) * (0.75 + Math.random() * 0.5);
  if (q.for > 2.5 && !q.told) { q.told = true; g.say(g.bag || g.load() < 40 ? THINK.kick : THINK.kickPack, 'bad'); }
  if (q.grip >= 1) {
    if (Math.random() < (asking(g) && dared(g, 'ice') ? pledged(g, () => fatal(g, 'ice')) : fatal(g, 'ice')) * (g.bag ? 0.5 : 1)) { g.plight = null; g.end('ice'); return; }      // the pack drags him under. Without it the odds are half
    g.stop(true); g.plight = { kind: 'crawl', pose: 'crawl', pts: [out(g, q.x, q.z)], speed: 1.3, back: true, end: h => { h.onThin = null; h.say(THINK.hauled, 'bad'); } };
  }
}
// The pack weighs him down. Shoved up ahead of him it is out of the way, and waits on the bank.
export const shove = g => (g.plight && g.plight.kind === 'hole' && !g.bag ? [{ label: 'Shove my pack up onto the ice', time: 0, instant: true, note: 'Far easier to get out without it', done: () => { const at = out(g, g.plight.x, g.plight.z); g.setPackDown(at.x, at.z); g.plight.grip += 0.15; } }] : []);
