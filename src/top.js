// The three things most worth doing with what was clicked, right now. The menu shows these first, and F does the first one.
// Nothing is taken away: every other line waits behind "More" (see openMenu in main.js).
import { ITEMS } from './items.js';
import { isLit, lasts } from './fire.js';
import { isRoof } from './shelter.js';
import { warmth, waterShare, wetness } from './body.js';

export const MOST = 3;
const near = (g, a, r, ok) => g.things.some(t => !t.gone && Math.hypot(t.x - a.x, t.z - a.z) < r && ok(t));

// How things stand with him, as far as it changes what he would reach for.
function state(g) {
  const b = g.body, e = g.env || {};
  return { cold: warmth(b).level > 0, wet: wetness(b) > 0.3 || b.feet > 0.45, dry: waterShare(b) > 0.014, hungry: b.quick < 1000, tired: b.tired > 62, dark: !!e.dark, late: !!e.dark || g.hour >= 18, rain: ((e.weather && e.weather.rain) || 0) > 0.05,
    fire: near(g, g.p, 14, t => t.type === 'fire'), lit: near(g, g.p, 14, t => t.type === 'fire' && isLit(t.fire)), roof: near(g, g.p, 25, t => isRoof(t) || t.type === 'hut' || t.type === 'lodge'), water: g.goods().some(s => ITEMS[s.id].holds && s.water > 0.1) };
}

// What undoes work, ends the run, or only looks. It is never offered first while there is anything else.
const UNDO = /^(Take (the|it|my|all|down)|Pull (it out|the hut|up the post)|Knock (it )?down|Fill it in|Scatter|Pour (it out|the .* away)|Break up|Bring everything|Wall up|Clear the pile|Uncover|Get rid)/;
const LOOK = /^(Inspect|Look (at|it|inside|the)|Lay my hand)/;
const NEVER = /flare/i;

/** Lines that are the same job done another way show up only once. */
const same = e => (/^Chop it down|^Drop it across/.test(e.label) ? 'chop' : /^Boil/.test(e.label) ? 'boil' : /^Drink|^Eat/.test(e.label) ? 'eat' : /^Sleep|^Rake it over me/.test(e.label) ? 'sleep' : /^Fill the/.test(e.label) ? 'fill' : /^Sit|^Lie/.test(e.label) ? 'rest' : /^(Take|Put) (off|on)/.test(e.label) ? 'dress' : /^Peg/.test(e.label) ? 'peg' : /^String up the tarp|^Tarp shelter/.test(e.label) ? 'tarp' : /^(Hang it on my belt|Put it in|Put it down|Put down)/.test(e.label) ? 'put' : e.label);

function ground(l, s, k) {
  if (/^Clear a place for a fire/.test(l)) return s.fire ? -1 : 6 + (s.cold || s.late ? 3 : 0);
  if (/^String up the tarp/.test(l)) return s.roof ? 0 : 5 + (s.rain || s.late ? 3 : 0);
  if (/^Sleep$/.test(l)) return s.dark && s.tired ? 9 : s.dark ? 4 : s.tired ? 3 : -1;
  if (/^Sleep, getting up/.test(l)) return s.dark ? 7 : 0;
  if (/^Look and listen for water/.test(l)) return s.dry && !s.water ? 8 : 1;
  if (/^Look for dry sticks/.test(l)) return s.lit || s.fire ? 5 : 4;
  if (/^Search for my arrow/.test(l)) return 9;
  if (/^Watch the northern lights/.test(l)) return 5;
  if (/^Look for tracks/.test(l)) return s.hungry ? 5 : 2;
  if (/^Rake up moss/.test(l)) return 3.5;
  if (/^Gather dry grass/.test(l)) return s.fire && !s.lit ? 4 : 1;
  if (/^Sit a while/.test(l)) return s.tired ? 4 : 0.5;
  if (/^Check the sky/.test(l)) return 1.5;
  if (/^Walk here/.test(l)) return -4;
  return k;
}
function fire(l, s, k, f) {
  const low = f.heat < 2.6;
  if (/^Lay a grill/.test(l)) return -8;
  if (/^Blow/.test(l)) return low ? 6 : 0;
  if (!isLit(f) && /^Lay (split|thin logs|a whole)/.test(l) && !f.pieces.some(p => p.cls === 'tinder')) return -9;          // big wood first is how a fire does not start
  if (/^(Add|Lay) /.test(l)) return isLit(f) ? (low ? 5 : 2) + (/sticks/.test(l) ? 0.5 : 0) : /twigs/.test(l) ? 4 : 2;
  if (/^(Strike|Work the bow|Light)/.test(l)) return 5;
  if (/^Boil/.test(l)) return s.dry ? 7 : 5;
  if (/^(Roast|Grill)/.test(l)) return s.hungry ? 7 : 5;
  if (/^Build it up/.test(l)) return lasts(f) > 6 ? 0 : s.late ? 6 : 3;
  if (/^Sit by the fire/.test(l)) return s.cold || s.wet || s.tired ? 5.5 : 3;
  if (/^Bank it/.test(l)) return s.dark ? 4 : 0;
  if (/^Stand my boots/.test(l)) return s.wet ? 5 : 1;
  if (/^Ring the fire/.test(l)) return 2;
  if (/^Build a log wall/.test(l)) return -1;
  return k;
}
function water(l, s, k) {
  if (/^Drink/.test(l)) return s.dry ? 8 : 4;
  if (/^Fill/.test(l)) return s.water ? 3 : 6;
  if (/^Wash/.test(l)) return 1;
  return k;
}
function me(l, s, k, e) {
  if (e.care) return 9;
  if (/^Get up/.test(l)) return 8;
  if (/^Drink/.test(l)) return s.dry ? 7.5 : 1.5;
  if (/^Eat/.test(l)) return s.hungry ? 7 : 1;
  if (/^Sleep/.test(l)) return s.dark || s.tired ? 7 : 1;
  if (/^(Wring out|Empty my boots)/.test(l)) return 5;
  if (/^Put (on|it all back|my boots)/.test(l)) return s.cold ? 6 : 3;
  if (/^Sit down/.test(l)) return s.tired ? 5 : 3;
  if (/^Which way is camp/.test(l)) return s.late ? 4 : 2.5;
  if (/^Look and listen for water/.test(l)) return s.dry && !s.water ? 6 : 2;
  if (/^Take (off|my boots)/.test(l)) return -1;
  return k;
}

function score(m, e, i, s) {
  const l = e.label, k = -i * 0.05;
  if (NEVER.test(l)) return -99;
  if (m.title === 'Ground') return ground(l, s, k - 1) + k * 0.01;
  if (m.self) return me(l, s, k, e) + k * 0.01;
  if (LOOK.test(l)) return -20 + k;
  if (UNDO.test(l)) return -30 + k;
  if (e.in === 'Just one' || e.minor) return -10 + k;
  if (m.target && m.target.type === 'fire') return (i ? 0 : 10) + fire(l, s, k, m.target.fire) + k * 0.01;          // the fire menu has already put the next step on top
  if (m.wet) return water(l, s, k - 1) + k * 0.01;
  if (/^Use the /.test(e.in || '')) return -8 + k;
  if (/^Pick up stones/.test(l)) return 1;
  if (/^(Hang it on my belt|Put it in|Put it down|Put down)/.test(l)) return -3 + k;
  if (/^Sleep/.test(l)) return s.dark ? 8 : s.tired ? 4 : -1;
  if (/^(Lie down|Crawl in)/.test(l)) return s.tired ? 3 : -1.5;
  if (/^Sit with/.test(l)) return -2;
  if (/^Eat it raw/.test(l)) return -5;
  if (/^(Eat|Drink)/.test(l)) return 5 + k;
  if (/^(Saw|Chop) it into lengths/.test(l)) return 1;
  if (/^Cut a blaze/.test(l)) return -3;
  if (/^Tie one end/.test(l)) return !s.roof && /tarp/.test(l) && (s.rain || s.late) ? 1 : -2.5;
  return (e.in ? -2 : 0) + k;
}

const WORTH = -7;          // below this a line is only worth offering when there is nothing better
/** The best three lines of one group, best first: what can be done now, or else the one thing that cannot, with its reason. */
export function best(g, m) {
  const s = state(g), seen = new Set(), can = m.entries.filter(e => !e.why && !e.sub);
  m = { ...m, wet: m.wet || (!m.target && m.entries.some(e => /^Drink from the/.test(e.label))) };
  const all = can.map(e => ({ e, v: score(m, e, m.entries.indexOf(e), s) })).filter(q => q.v > -99).sort((a, b) => b.v - a.v), good = all.filter(q => q.v > WORTH);
  if (!good.length) { const no = m.entries.find(e => e.why && !e.in); return [...(no ? [no] : []), ...all.slice(0, 1).map(q => q.e)]; }
  return good.filter(({ e }) => { const k = same(e); return !seen.has(k) && seen.add(k); }).slice(0, MOST).map(q => q.e);
}
