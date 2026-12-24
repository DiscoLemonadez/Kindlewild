// What the smaller pieces of gear are good for: netting, rope, candle, whetstone, needle and thread.
import { ITEMS, SHARPENS } from './items.js';
import { THINK } from './voice.js';
import { clamp } from './rng.js';
import { isLit } from './fire.js';
import { saltJob, hoistEntries } from './food.js';

// Some things are used up a little at a time. share: how much of a whole one this takes.
export function useUp(g, id, share) {
  const s = g.goods().filter(q => q.id === id).sort((a, b) => (b.used || 0) - (a.used || 0))[0] || g.stack(id); if (!s) return;
  s.used = (s.used || 0) + share;
  if (s.used > 0.985) { g.take(id, 1, s); g.say(`That was the last of the ${ITEMS[id].name.toLowerCase()}.`); }
  g.emit('pack');
}
const partsLeft = g => g.atHand().reduce((n, s) => n + (s.id === 'netting' ? 4 - Math.round((s.used || 0) * 4) : 0), 0);
// Nets fray with use. A net worn right through still hangs together, but catches nothing.
export function wearNet(g, s, k) { if (s) s.wear = clamp((s.wear || 0) + k, 0, 1); }
const NETS = new Set(['gillnet', 'dipnet', 'seine']);
const needle = g => g.has('sewing') || (g.has('bone') && g.has('sinew') && g.edge() > 0);
const NEEDLE = 'Needs a needle and thread. A sewing kit, or a sliver of bone and some sinew';
const stitch = (g, k) => (g.has('sewing') ? useUp(g, 'sewing', k) : g.take('sinew'));

export function stepGear(g, dt) {
  for (const s of g.goods()) if (NETS.has(s.id) && s.wet > 0.35) s.wear = Math.min(1, (s.wear || 0) + 0.03 * dt / 1440);      // left wet, a net rots
  if (!g.candleOn) return;
  const s = g.stack('candle');
  if (!s) { g.candleOn = false; g.emit('pose'); return; }
  s.used = (s.used || 0) + dt / 60 / 9;                                                                                  // nine hours of light
  if (s.used >= 1) { g.take('candle', 1, s); g.candleOn = false; g.say(THINK.candleGone); g.emit('pose'); }
  else if (g.env.wind > 7 || g.env.rain > 0.12 || (g.moving > 3 && g.env.wind > 2)) { g.candleOn = false; g.say(THINK.candleOut, 'bad'); g.emit('pose'); }
}
// Wax rubbed on tinder, or a candle flame held under it, makes up for a good deal of damp.
export function waxed(g, tool) { if (tool === 'candle') return 0.3; if (!g.has('candle')) return 1; useUp(g, 'candle', 0.015); return 0.6; }
export function candleStrike(g, strike) { if (g.candleOn && g.has('candle')) strike('Hold the candle under it', 0.8, 1, 'fire', 'candle'); }
function lightCandle(g) {
  const fire = g.thingsNear(g.p.x, g.p.z, 3, 'fire').some(t => isLit(t.fire)), tinder = g.goods().find(s => ITEMS[s.id].fuel === 'tinder' && s.wet < 0.25);
  return { label: 'Light the candle', time: 0.8, met: 1.4, at: null, pose: 'kneel', sound: 'strike', why: fire || (g.has('ferro') && tinder) ? null : g.has('ferro') ? 'Needs a pinch of dry tinder to take the spark' : 'Needs a flame to light it from', note: 'About nine hours in all. Wind or rain puts it out',
    done: () => { if (!fire) g.take(tinder.id); if (g.env.wind > 7 || g.env.rain > 0.12) return g.say(THINK.candleOut, 'bad'); g.candleOn = true; g.say(THINK.candle); g.emit('pose'); } };
}

// ---------- things to make ----------
export function gearMakes(g, make) {
  const net = (n, more) => () => (partsLeft(g) < n ? (g.has('netting') ? 'Not enough netting left' : 'Needs a roll of netting') : more ? more() : null), cut = n => { for (let i = 0; i < n; i++) useUp(g, 'netting', 0.25); };
  make('Net bag', 7, 1.8, ['netting'], net(1), () => { cut(1); g.give('netbag', 1); g.gain('knots', 0.15); g.say(THINK.netbag); }, { note: 'A quarter of the roll. Holds food in a tree, or down in cold water' });
  make('Dip net', 12, 2, ['netting'], net(1, () => (!g.has('sticks') ? 'Needs a bundle of sticks for the hoop' : !g.has('cord') ? 'Needs cord' : null)), () => { cut(1); g.take('sticks'); g.take('cord'); g.give('dipnet', 1); g.gain('knots', 0.2); g.say(THINK.dipnet); }, { note: 'A quarter of the roll, on a bent stick. For narrow water' });
  make('Drag net', 25, 2, ['netting'], net(3, () => (!g.has('sticks') ? 'Needs a bundle of sticks' : g.count('cord') < 2 ? 'Needs two lengths of cord' : g.count('stone') < 2 ? 'Needs two stones for weights' : null)), () => { cut(3); g.take('sticks'); g.take('cord', 2); g.take('stone', 2); g.give('seine', 1); g.gain('knots', 0.3); g.say(THINK.seine); }, { note: 'Most of the roll. Walked through a narrow stream' });
  const hands = { bare: true };
  if (g.has('rope')) make('Cord from the rope', 4, 1.7, ['rope'], () => null, () => { useUp(g, 'rope', 0.25); g.give('cord', 2); g.mull('unlaid', 4, THINK.unlaid); }, { note: 'Cut off a length and untwist it. What is left gets too short to hang food high' });
  make('Pemmican', 15, 2, ['drymeat', 'tallow'], () => (g.count('drymeat') < 2 ? 'Needs two pieces of dried meat' : !g.has('tallow') ? 'Needs rendered fat' : !g.has('stone') ? 'Needs a stone to pound it' : null), () => { g.take('drymeat', 2); g.take('tallow'); g.give('pemmican', 3); g.say(THINK.pemmican, 'good'); }, { ...hands, sound: 'stone', note: 'Dried meat pounded to powder and stirred into fat. Keeps for a year' });
  if (g.has('hide')) make('Soft hide', 45, 2.6, ['hide'], () => (g.has('hide') ? (g.has('fat') || g.has('tallow') ? null : 'Needs fat to work into it') : 'Needs a raw hide'), () => { g.take('hide'); g.take(g.has('fat') ? 'fat' : 'tallow'); g.give('leather', 1); g.gain('carving', 0.3); g.say(THINK.softhide); }, { store: g.body, note: 'Scraped, greased, and pulled over a pole until it gives. Slow' });
  if (g.has('leather') || g.has('sewing')) make('Hide mitts and cap', 40, 1.7, ['leather', 'sewing'], () => (g.count('leather') < 2 ? 'Needs two soft hides' : needle(g) ? null : NEEDLE), () => { g.take('leather', 2); stitch(g, 0.2); g.give('mitts', 1); g.gain('knots', 0.3); g.say(THINK.mitts, 'good'); }, { store: g.body, note: 'Cut, folded and stitched' });
}

// ---------- what this could do right now ----------
const nearest = (g, r, ok) => [...g.world.near(g.p.x, g.p.z, r)].filter(ok).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0];
export function gearUses(g, id, e, group, menuFor) {
  const add = q => { if (q) e.push({ ...q, in: group }); }, my = (label, time, met, why, done, more = {}) => add({ label, time, met, at: null, pose: 'kneel', sound: 'rustle', why, done, ...more });
  if (id === 'whetstone') for (const s of g.goods()) if (SHARPENS.has(s.id)) my(`Sharpen the ${ITEMS[s.id].name.toLowerCase()}`, 3, 2, (s.dull || 0) < 0.03 ? 'It’s sharp already' : null, () => { s.dull = 0; g.say(THINK.sharp); }, { sound: 'strike' });
  if (id === 'whetstone' && !g.goods().some(s => SHARPENS.has(s.id))) my('Sharpen a blade', 0, 0, 'I have no blade to sharpen', () => {});
  if (id === 'salt') { const raw = ['meat', 'fillet'].filter(k => g.has(k)); for (const k of raw) add(saltJob(g, k)); if (!raw.length) my('Salt meat or fish', 0, 0, 'I have none that’s raw and cleaned', () => {}); }
  if ((id === 'meat' || id === 'fillet') && g.has('salt')) add(saltJob(g, id));
  if (id === 'candle') g.candleOn ? my('Blow the candle out', 0, 0, null, () => { g.candleOn = false; g.emit('pose'); }, { instant: true }) : add(lightCandle(g));
  if (id === 'rope') { const o = nearest(g, 30, o => (o.kind === 'spruce' || o.kind === 'birch') && !o.gone && o.scale > 0.7), l = []; if (o) hoistEntries(g, l, o); add(l[0]); if (g.has('tarp')) my('String the tarp between trees farther apart', 0, 0, null, () => g.emit('tie', { type: 'tarp' }), { instant: true, note: 'The rope makes a longer ridge line' }); }
  if (NETS.has(id)) { const s = g.stack(id); if (s && s.wear > 0.1) my('Mend the holes in it', 8, 1.8, g.has('sewing') || g.has('cord') ? null : 'Needs cord, or a needle and thread', () => { if (g.has('sewing')) useUp(g, 'sewing', 0.05); else g.take('cord'); s.wear = Math.max(0, s.wear - 0.55); g.say(THINK.mended); }); }
  if (id === 'sewing') { for (const s of g.goods()) if (NETS.has(s.id) && s.wear > 0.1) my(`Mend the ${ITEMS[s.id].name.toLowerCase()}`, 8, 1.8, null, () => { useUp(g, 'sewing', 0.05); s.wear = Math.max(0, s.wear - 0.55); g.say(THINK.mended); });
    // Tears in clothing, if the body keeps count of them: one number for each piece, 0 whole to 1 in rags.
    const torn = Object.keys(g.body.torn || {}).filter(k => g.body.torn[k] > 0.05); for (const k of torn) my(`Mend the ${({ shirt: 'shirt and trousers' }[k] || k)}`, 12, 1.5, null, () => { useUp(g, 'sewing', 0.06); g.body.torn[k] = 0; g.say(THINK.mended); });
    if (!torn.length) my('Mend my clothes', 0, 0, 'Nothing is torn', () => {}); }
  // Things that are plain to see but should still be on the list.
  if (id === 'axe' || id === 'saw') { const o = nearest(g, 25, o => o.kind === 'snag' && !o.gone); if (o) add(menuFor(g, o, [o], [])[0].entries.find(q => /^Chop it down/.test(q.label))); }
  if (id === 'blanket' || id === 'bag') my('Wrap up in it and lie down here', 0, 1, null, () => g.lieDown({ type: 'ground', x: g.p.x, z: g.p.z }), { note: 'It covers me whenever I sit or lie down' });
  if (ITEMS[id].digs) my('Dig a hole', 0, 0, null, () => g.emit('build', { name: 'Hole', key: 'pit' }), { instant: true, note: 'For a cold cache, a fire pit, a post or cleaner water' });
  if (id === 'ferro' || id === 'bowdrill') my('Clear a place for a fire', 0, 0, null, () => g.emit('build', { name: 'Fire place', key: 'fire' }), { instant: true, note: 'Lay tinder there, then strike sparks into it' });
}
