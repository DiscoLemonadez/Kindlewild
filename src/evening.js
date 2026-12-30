// What fills the long evenings: baskets, a guitar, big carvings, and the small things he whittles. Each is made in real steps, and what is finished stays.
import { is } from './people.js';
import { calendar } from './starts.js';
import { PLANTS } from './forage.js';
import { ITEMS, single, aging, foodWord } from './items.js';
import { bare, sizeOf } from './carry.js';
import { isLit, fireWatts } from './fire.js';
import { clamp, lerp } from './rng.js';
import { THINK } from './voice.js';
import { ageStack, bite, sore } from './food.js';
import { remember } from './journal.js';

const rnd = Math.random;
const IN = 'Pass the time', SEATED = { pose: 'craft', basic: true };
const fireBy = g => g.thingsNear(g.p.x, g.p.z, 3, 'fire').some(t => isLit(t.fire) && t.fire.heat > 1.5);
// How well a piece of work turns out, 0 to 1: practice, light, and hands that can feel what they do.
function craft(g, skill) {
  const b = g.body, s = b.skills[skill] || 0.5;
  return clamp(0.2 + s * 0.075 + (rnd() - 0.5) * 0.16 - (g.env.dark && !g.env.lit ? 0.2 : 0) - (b.numb || 0) * 0.3, 0.05, 1);
}
const both = (was, now, k = 0.5) => (was === undefined ? now : lerp(was, now, k));
// The work itself steadies him while it goes on. The same work night after night does less (see cheer in mind.js).
const soothe = (g, kind, k = 0.05) => dt => { g.cheer(kind, dt * k); g.body.fear = Math.max(0, g.body.fear - dt * 0.12); };

// ---------- willow ----------
export const SUPPLE = 0.45;
const shoots = g => g.atHand().filter(s => s.id === 'withes').sort((a, b) => b.wet - a.wet);
const supple = (g, n) => { const all = shoots(g), soft = all.reduce((k, s) => k + (s.wet >= SUPPLE ? s.n : 0), 0); return soft >= n ? null : all.reduce((k, s) => k + s.n, 0) >= n ? 'The shoots are too dry. They snap unless they are soaked' : `Needs ${n} bundles of willow shoots`; };
const useShoots = (g, n) => { for (const s of shoots(g)) if (n > 0 && s.wet >= SUPPLE) { const k = Math.min(n, s.n); g.take('withes', k, s); n -= k; } };
// Extra line on a willow bush.
export function willowJob(g, o, job, take, used) {
  job('Cut long shoots', 4, 2.4, () => { take('shoots'); g.give('withes', 2, 0.6); g.gain('plants', 0.04); g.mull('withes', 30, THINK.withes); }, { rep: 'shoots', why: !g.edge() ? 'Needs a cutting edge' : (used('shoots') || 0) < 3 ? null : 'Only old, stiff wood is left', pose: 'kneel', sound: 'snap', note: 'Straight and thin, for weaving. Best worked before they dry' });
}
const water = g => g.goods().find(s => ITEMS[s.id].holds && !s.brew && s.water > 0.5);
const soak = (g, by) => ({ label: 'Soak the willow shoots', time: 30, met: 1.3, at: null, uses: ['withes'], in: IN, ...SEATED, sound: 'water', note: by ? 'They drink it up and bend again' : 'With half a litre from what I carry, wrapped in wet moss',
  why: !g.has('withes') ? 'Needs willow shoots' : shoots(g).every(s => s.wet > 0.8) ? 'They are soaked through already' : by || water(g) ? null : 'Needs the stream, or half a litre of water',
  done: () => { if (!by) { const w = water(g); if (!w) return; w.water -= 0.5; } for (const s of shoots(g)) s.wet = 1; g.say(THINK.soaked_); g.emit('pack'); } });
export function streamSoak(g, e, at) { if (g.has('withes')) e.push({ ...soak(g, true), in: undefined, at, reach: 1.4, pose: 'kneel' }); }

// ---------- everything made by hand ----------
export function eveningMakes(g, make, e) {
  const hands = { ...SEATED, bare: true }, has = id => g.has(id), first = id => g.stack(id);
  const work = (label, time, uses, needs, done, more = {}) => make(label, time, 1.6, uses, needs, done, { ...SEATED, store: g.body, start: () => { const f = g.env.fireThing; if (f && Math.hypot(f.x - g.p.x, f.z - g.p.z) < 4) g.p.dir = Math.atan2(f.x - g.p.x, f.z - g.p.z); }, ...more });
  // A basket: ribs, sides, rim.
  work('Start a basket', 25, ['withes'], () => supple(g, 2), () => { useShoots(g, 2); g.give('weave', 1, 0.5, { work: 0, q: craft(g, 'knots') }); g.gain('knots', 0.12); g.say(THINK.ribsSet); }, { ...hands, sound: 'rustle', note: 'Ribs crossed and tied in the middle, then bent up. A whole one takes eight bundles of shoots', tick: soothe(g, 'weaving') });
  const w = first('weave');
  if (w && w.work < 3) work(['Weave the first rows', 'Weave the sides up', 'Weave the last rows'][w.work], 30, ['weave', 'withes'], () => supple(g, 2), () => { useShoots(g, 2); w.q = both(w.q, craft(g, 'knots')); w.work++; w.wet = 0.5; g.gain('knots', 0.15); g.emit('pack'); if (w.work === 3) g.say(THINK.sidesUp); }, { ...hands, sound: 'rustle', rep: 'weaving', prop: 'weave', note: 'Over, under, and pull it snug', tick: soothe(g, 'weaving') });
  if (w && w.work >= 3) work('Bind the rim', 25, ['weave', 'roots', 'strips'], () => (has('roots') || has('strips') ? null : 'Needs spruce roots or willow bark to bind it'), () => {
    g.take(has('roots') ? 'roots' : 'strips'); const q = both(w.q, craft(g, 'knots'), 0.3); g.take('weave', 1, w); g.give('basket', 1, 0.3, { q, stuff: [] }); g.gain('knots', 0.25); g.cheer('weaving', 9); g.first('basket', ''); g.say(q < 0.42 ? THINK.basketPoor : q < 0.7 ? THINK.basketFair : THINK.basketGood, 'good');
  }, { ...hands, sound: 'rustle', prop: 'weave', note: 'Spruce root, wound round and round. Then it holds', tick: soothe(g, 'weaving') });

  // A guitar: body, top, neck, strings, and putting it together.
  const wood = () => (has('split') ? null : 'Needs a piece of split wood');
  if (!has('gblank')) work('Rough out a guitar body', 50, ['round'], () => (has('round') ? null : 'Needs a log length, cut from a felled tree'), () => { const x = g.take('round'); g.give('gblank', 1, Math.min(0.5, x.wet), { work: 0, q: craft(g, 'carving') }); g.gain('carving', 0.3); g.cutHand(0.015, 'The knife jumps out of the grain and into my hand.'); g.say(THINK.blank); }, { note: 'Half a log, cut to the shape of a long pear', tick: soothe(g, 'guitar') });
  const k = first('gblank');
  if (k) work('Burn and scrape the body hollow', 45, ['gblank'], () => (fireBy(g) ? null : 'Needs a burning fire beside me, for the coals'), () => {
    k.work++; k.q = both(k.q, craft(g, 'carving')); g.gain('carving', 0.2); g.emit('pack');
    if (k.work < 3) return g.mull('hollow', 1, THINK.hollow);
    const q = k.q; g.take('gblank', 1, k); g.give('gbody', 1, 0.05, { q }); g.say(THINK.bodyDone, 'good');
  }, { prop: 'gblank', rep: 'hollow', note: `Coals laid in the wood, blown on, then the black scraped out. ${3 - (k.work || 0)} more to go`, tick: soothe(g, 'guitar') });
  if (!has('gtop')) work('Shave a thin top for a guitar', 45, ['split'], wood, () => { g.take('split'); g.give('gtop', 1, 0.05, { q: craft(g, 'carving') }); g.gain('carving', 0.25); g.say(THINK.topDone); }, { note: 'Straight spruce, shaved till light shows through it. This is what sings', tick: soothe(g, 'guitar') });
  if (!has('gneck')) work('Carve a neck and pegs', 60, ['split'], wood, () => { g.take('split'); g.give('gneck', 1, 0.05, { q: craft(g, 'carving') }); g.gain('carving', 0.3); g.say(THINK.neckDone); }, { note: 'And four pegs, a little too fat, so they hold', tick: soothe(g, 'guitar') });
  if (!has('gstrings')) work('Twist guitar strings', 35, ['guts', 'sinew'], () => (g.count('guts') >= 2 || g.count('sinew') >= 4 ? null : 'Needs guts from two kills, or four lengths of sinew'), () => { if (g.count('guts') >= 2) g.take('guts', 2); else g.take('sinew', 4); g.give('gstrings', 1, 0.8, { q: craft(g, 'knots') }); g.gain('knots', 0.2); g.say(THINK.stringsWet); }, { ...hands, sound: 'rustle', note: 'Scraped clean, twisted tight and stretched. They have to dry before they hold a note', tick: soothe(g, 'guitar') });
  const parts = ['gbody', 'gtop', 'gneck', 'gstrings'], NAME = { gbody: 'a hollowed body', gtop: 'a thin top', gneck: 'a neck and pegs', gstrings: 'strings' };
  if (!has('guitar')) work('Put the guitar together', 60, [...parts, 'cord'], () => {
    const no = parts.filter(id => !has(id)).map(id => NAME[id]); if (no.length) return `Needs ${no.length > 1 ? `${no.slice(0, -1).join(', ')} and ${no.at(-1)}` : no[0]}`;
    return first('gstrings').wet > 0.25 ? 'The strings have to dry first. A night near the fire would do it' : has('cord') ? null : 'Needs cord to bind the neck on';
  }, () => {
    const q = parts.reduce((n, id) => n + (first(id).q ?? 0.5), 0) / 4; for (const id of parts) g.take(id); g.take('cord'); g.give('guitar', 1, 0.05, { q, tune: 1, was: 0.05 });
    g.gain('carving', 0.4); g.cheer('guitar', 16); g.first('guitar', ''); g.say(q < 0.55 ? THINK.guitarPoor : THINK.guitarGood, 'good');
  }, { note: 'Sealed with pitch, bound with cord, strung and tuned by ear', tick: soothe(g, 'guitar') });

  const G = first('guitar');
  if (G) {
    if (G.broke) work('Put on a new string', 12, ['guitar', 'sinew', 'gstrings'], () => (has('sinew') || has('gstrings') ? null : 'Needs a length of sinew or gut'), () => { g.take(has('sinew') ? 'sinew' : 'gstrings'); G.broke = false; G.tune = Math.min(G.tune, 0.6); g.say(THINK.newString); }, { ...hands, in: IN, prop: 'guitar', sound: 'tune' });
    if (G.tune < 0.8) work('Tune the guitar', 4, ['guitar'], () => null, () => { G.tune = clamp(0.8 + (g.body.skills.music || 0.5) * 0.03 - (G.wet > 0.4 ? 0.3 : 0), 0, 1); g.gain('music', 0.02); g.say(G.wet > 0.4 ? THINK.wontTune : THINK.tuned); }, { ...hands, in: IN, prop: 'guitar', sound: 'tune', note: 'Damp air makes the strings go slack', time: 4 });
    work('Play the guitar', 20, ['guitar'], () => (G.broke ? 'A string is gone' : (g.body.numb || 0) > 0.5 ? 'My fingers are too cold to play' : null), () => {
      const s = g.body.skills.music || 0.5; g.gain('music', 0.07); g.stats.played = (g.stats.played || 0) + 1; if (g.stats.played === 1) remember(g, 'first', 'played');
      if (rnd() < 0.035) { G.broke = true; g.say(THINK.snapped, 'bad'); return; }
      if (G.tune < 0.45) g.mull('sour', 3, THINK.sour); else g.mull(s < 2 ? 'play1' : s < 5 ? 'play2' : 'play3', 5, s < 2 ? THINK.playRough : s < 5 ? THINK.playFair : THINK.playWell, 'good');
    }, { ...hands, store: undefined, time: 20, in: IN, pose: 'strum', prop: 'guitar', sound: 'strum', rep: 'strum', play: { skill: g.body.skills.music || 0.5, tune: G.tune, tone: G.q ?? 0.5 }, note: 'Goes on until I stop. Animals keep away from it',
      tick: dt => { g.cheer('music', dt * (0.1 + 0.012 * (g.body.skills.music || 0.5)) * (0.35 + 0.65 * G.tune)); g.body.fear = Math.max(0, g.body.fear - dt * 0.3); } });
  }

  // The small things.
  const stick = () => (has('split') ? 'split' : has('sticks') ? 'sticks' : null), any = () => (stick() ? null : 'Needs split wood or sticks');
  if (!has('spoon')) work('Wooden spoon', 30, ['split', 'sticks'], any, () => { g.take(stick()); g.give('spoon', 1); g.cheer('carving', 7); g.gain('carving', 0.25); g.say(THINK.spoon, 'good'); }, { note: 'Hot food goes down better with one', tick: soothe(g, 'carving') });
  if (!has('bowl')) work('Wooden bowl', 60, ['split'], () => wood() || (fireBy(g) ? null : 'Needs a burning fire beside me, for the coals'), () => { g.take('split'); g.give('bowl', 1); g.cheer('carving', 8); g.gain('carving', 0.3); g.say(THINK.bowl, 'good'); }, { note: 'Burned out with coals and scraped smooth. Holds a drink or a meal', tick: soothe(g, 'carving') });
  if (!has('whistle')) {
    const sap = springSap(g);
    work('Willow whistle', sap ? 15 : 35, ['withes'], () => (!has('withes') ? 'Needs a willow shoot' : sap || has('cord') ? null : 'Needs cord. Outside of spring the bark won’t slip, so it has to be split, hollowed and bound'), () => { g.take('withes'); if (!sap) g.take('cord'); g.give('whistle', 1); g.cheer('carving', 6); g.gain('carving', 0.15); g.say(THINK.whistleMade, 'good'); }, { note: sap ? 'The sap is up, so the bark slips off whole' : 'Split, hollowed, and bound back together', tick: soothe(g, 'carving') });
  } else work('Blow the whistle', 3, ['whistle'], () => null, () => { g.cheer('whistle', 2.5); g.mull('piped', 6, THINK.piped); }, { ...hands, store: undefined, time: 3, in: IN, sound: 'whistle', prop: 'whistle', note: 'It carries. Anything close will hear it' });
  const T = first('tally'), late = T ? g.day - T.marks : 0;
  if (!T) work('Day stick', 10, ['sticks'], () => (has('sticks') ? null : 'Needs a bundle of sticks'), () => { g.take('sticks'); g.give('tally', 1, 0.1, { marks: g.day }); g.cheer('tally', 3); g.gain('carving', 0.05); g.say(THINK.tallyMade); }, { note: 'One notch for every day I have been here' });
  else if (late > 0) work('Notch the day', 1.5, ['tally'], () => null, () => { T.marks = g.day; g.cheer('tally', 3); g.mull('notch', 12, late > 1 ? THINK.tallyLate : g.day > 29 ? THINK.tallyMany : THINK.tallyDay); g.emit('pack'); }, { in: IN, store: undefined, prop: 'tally' });
  if (has('withes')) e.push({ ...soak(g, false), bare: true });
}
// The bark of a willow slips off whole only while the sap runs, from early May to early July.
export const springSap = g => { const late = calendar(g.t); return late > 262 && late < 330; };

// ---------- the basket: what it holds ----------
const HOLDS = 24, room = s => Math.round(HOLDS * (0.55 + 0.55 * (s.q ?? 0.5))), full = list => (list || []).reduce((n, s) => n + s.n, 0);
export const fitsBasket = id => id !== 'basket' && !ITEMS[id].holds && ITEMS[id].lb <= 1.6 && sizeOf(id).w * sizeOf(id).h <= 2;
export const basketRoom = room;
const LOOSE = id => /berr|grubs|mushroom|hips$/.test(id);
// What is picked goes straight into a basket at hand.
export function intoBasket(g, id, wet, extra) {
  if (!LOOSE(id)) return false;
  const s = g.goods().find(q => q.id === 'basket' && full(q.stuff) < room(q)); if (!s || g.load() + ITEMS[id].lb > g.who.maxLb) return false;
  g.constructor.merge(s.stuff ||= [], id, 1, wet, extra); return true;
}
const called = s => `${ITEMS[s.id].name.toLowerCase()}${s.n > 1 ? ` (all ${s.n})` : ''}${foodWord(s) ? ', ' + foodWord(s) : ''}`;
function fillFrom(g, list, most, id) {
  let left = false;
  for (const s of [...g.goods()]) if (s.id === id) while (s.n > 0) { if (full(list) >= most) { left = true; break; } g.constructor.merge(list, id, 1, s.wet || 0, single(id) ? bare(s) : aging(s)); s.n--; }
  g.tidy(); if (left) g.say(THINK.basketFull);
}
function emptyOut(g, list, s) { while (s.n > 0) { if (!g.put(s.id, s.wet || 0, single(s.id) ? bare(s) : aging(s), true)) { g.say(THINK.full); break; } s.n--; } const i = list.indexOf(s); if (s.n < 1 && i >= 0) list.splice(i, 1); g.emit('pack'); }
const insideWords = (list, s) => (list.length ? `In it: ${list.map(q => `${ITEMS[q.id].name.toLowerCase()}${q.n > 1 ? `, ${q.n}` : ''}`).join('; ')}.` : 'Nothing in it yet.') + (s.q < 0.42 ? ' It leans to one side.' : '');
const smallStuff = g => [...new Set(g.goods().filter(s => fitsBasket(s.id)).map(s => s.id))];
// Lines in the menu of the thing itself, held.
export function eveningItem(g, s, e) {
  if (s.id !== 'basket') return;
  const list = s.stuff ||= [], here = () => (g.goods().includes(s) ? null : 'It isn’t at hand.'), use = (label, time, done, more = {}) => e.push({ label, time, met: 1.6, at: null, pose: 'kneel', sound: 'rustle', can: here, done, ...more });
  e.push({ label: 'Look inside', time: 0, instant: true, done: () => g.emit('open', s) });
  for (const q of list) {
    if (ITEMS[q.id].kcal && !ITEMS[q.id].raw) use(`Eat from it: ${ITEMS[q.id].name.toLowerCase()}`, 1, () => { const b = g.body; q.n--; const good = bite(g, q.id, aging(q) || {}); b.gut += good; b.eaten += good; b.thirst = Math.max(0, b.thirst - (ITEMS[q.id].water || 0)); g.cheer('food', 1.5); if (q.n < 1) list.splice(list.indexOf(q), 1); g.emit('pack'); }, { sound: 'eat', why: g.body.gut > 1600 ? 'Too full to eat more' : PLANTS[q.id] ? sore(g) : null });
    use(`Take out the ${called(q)}`, 0.4 + q.n * 0.05, () => emptyOut(g, list, q));
  }
  for (const id of smallStuff(g)) use(ITEMS[id].name, 0.5, () => fillFrom(g, list, room(s), id), { in: 'Put in it' });
  use('Set it down here to keep things in', 0.4, () => { const at = { x: g.p.x + Math.sin(g.p.dir) * 0.7, z: g.p.z + Math.cos(g.p.dir) * 0.7 }; g.take('basket', 1, s); g.addThing({ type: 'wicker', ...at, rot: g.p.dir, q: s.q, items: list }); g.mull('setbasket', 48, THINK.basketDown); });
}

// ---------- the big carving ----------
const SUBJECT = { moose: 'A moose', hare: 'A hare', squirrel: 'A squirrel', grouse: 'A grouse', duck: 'A duck', jay: 'A gray jay', fox: 'A fox', marten: 'A marten', wolverine: 'A wolverine', fish: 'A whitefish' };
// Only what he has really seen out here.
export function known(g) {
  const said = g.said || {}, caught = {}; for (const d of Object.values(g.journal || {})) for (const q of d.e) if (q[1] === 'caught') caught[q[2]] = 1;
  return Object.keys(SUBJECT).filter(k => said['saw ' + k] || caught[k] || (k === 'moose' && (g.stats.firsts.moose || (g.beasts.moose && g.beasts.moose.seen))));
}
export const statueName = t => (t.subj && t.work > 1 ? `Carved ${SUBJECT[t.subj].replace(/^A /, '')}` : 'Carving log');
const STEPS = [
  ['Rough out the shape', 70, 3.4], ['Carve the shape', 90, 2.2], ['Cut the detail', 75, 1.8], ['Smooth it and rub in fat', 35, 2],
];
const GREASE = g => ['tallow', 'fat'].find(id => g.has(id));
export function eveningMenu(g, t, at, e, job) {
  if (t.type === 'wicker') {
    const by = { pose: 'kneel', sound: 'rustle' };
    e.push({ label: 'Look inside', time: 0, at, reach: 2, done: () => g.emit('open', t) });
    for (const s of t.items) job(`Take out the ${called(s)}`, 0.4 + s.n * 0.05, 1.8, () => { emptyOut(g, t.items, s); g.touch(t); }, by);
    for (const id of smallStuff(g)) job(ITEMS[id].name, 0.5, 1.8, () => { fillFrom(g, t.items, room(t), id); g.touch(t); }, { ...by, in: 'Put in it' });
    job('Pick up the basket', 0.5, 2.6, () => { if (g.load() + g.weigh(t.items) + ITEMS.basket.lb > g.who.maxLb) return g.say(THINK.heavy); if (!g.put('basket', 0.1, { q: t.q, stuff: t.items })) return g.say(THINK.full); g.removeThing(t); g.emit('pack'); }, { ...by, note: 'With everything in it' });
    return { title: 'Basket', entries: e, target: t };
  }
  if (t.type !== 'carving') return null;
  const edge = g.edge() ? null : 'Needs a cutting edge', axe = g.has('axe') || g.has('hatchet');
  e.push({ label: 'Look at it', time: 0, at, reach: 3.5, done: () => g.say(t.work >= 4 ? (t.split ? THINK.statueSplit : THINK.statueLook) : t.split ? THINK.statueSplit : t.check > 0.5 ? THINK.checking : THINK.statueBare) });
  if (!t.subj) {
    const seen = known(g);
    for (const k of seen) job(SUBJECT[k], 2, 1.6, () => { t.subj = k; g.touch(t); g.say(THINK.statuePlan); }, { in: 'Decide what is in the wood', why: edge, pose: 'look' });
    if (!seen.length) e.push({ label: 'Decide what is in the wood', time: 0, why: 'I want to carve something I’ve really seen out here. Nothing yet' });
  } else if (t.work < 4) {
    const [label, time, met] = STEPS[t.work], last = t.work === 3, rough = t.work === 0;
    job(label, time * (rough && !axe ? 1.7 : 1) * (1.15 - g.body.skills.carving * 0.04) * (is(g, 'crafter') ? 0.8 : 1), met, () => {
      if (last) g.take(GREASE(g)); t.work++; t.q = both(t.q, craft(g, 'carving'), 0.4); g.gain('carving', 0.45); g.touch(t); g.cutHand(rough ? 0.03 : 0.015, 'The blade slips off a knot and finds my hand.');
      if (!last) return g.say(THINK[['roughed', 'shaped', 'detailed'][t.work - 1]]);
      g.cheer('statue', 18); g.first('statue', ''); g.say(t.q < 0.5 ? THINK.statuePoor : THINK.statueGood, 'good');
    }, { basic: true, why: edge || (last && !GREASE(g) ? 'Needs fat to rub in, so it won’t crack' : null), can: () => (g.edge() ? null : 'I need something sharp.'), pose: rough && axe ? 'chop' : 'kneel', sound: rough && axe ? 'chop' : 'carve', uses: last ? ['fat', 'tallow'] : [],
      note: [`Step ${t.work + 1} of 4. Stop and return any time`, t.wet > 0.35 ? 'The wood is still wet. Close to a fire it would dry too fast and crack' : ''].filter(Boolean).join('. '), tick: soothe(g, 'statue') });
  }
  job('Split it up for firewood', 5, 5, () => { const made = t.work >= 4; g.removeThing(t); g.drop('split', t.work > 1 ? 2 : 4, t.wet, undefined, t.x, t.z); if (made) { g.cheer('loss', -8); g.say(THINK.statueBurn, 'bad'); } }, { why: axe ? null : 'Needs an axe or a stone hatchet', pose: 'chop', sound: 'chop' });
  return { title: statueName(t), entries: e, target: t };
}
export function carvingLine(g, put, at) {
  put('Build', 'Stand a log up to carve', 6, 4.2, g.has('round') ? null : 'Needs a log length, cut from a felled tree', () => { const x = g.take('round'); g.addThing({ type: 'carving', x: at.x, z: at.z, rot: at.rot ?? g.p.dir + Math.PI, wet: x.wet, work: 0, check: 0 }); g.say(THINK.logUp); }, { key: 'carving', sound: 'dig', uses: ['round'], note: 'Sunk a hand deep, so it stands. For a carving to keep me company' });
}

// ---------- time passing over all of it ----------
const CHARM = { carving: 3, wicker: 1, guitar: 1.6, figure: 1, basket: 0.8, whistle: 0.3, spoon: 0.2, bowl: 0.3, tally: 0.2 };
export function stepEvening(g, dt) {
  g.body.skills.music ??= 0.5;
  g.eveDue = (g.eveDue || 0) + dt; if (g.eveDue < 1) return;
  const min = g.eveDue, h = min / 60, w = g.env.weather, days = min / 1440; g.eveDue = 0;
  const strings = s => {
    if (s.id !== 'guitar') return; const dw = Math.abs(s.wet - (s.was ?? s.wet)); s.was = s.wet;
    s.tune = clamp(s.tune - dw * 2.2 - min * (w.rain + w.snow > 0.05 ? 0.0004 : 0.0001), 0, 1);
    if (s.wet > 0.5) { s.q = Math.max(0.1, (s.q ?? 0.5) - 0.02 * h); if (!g.asleep) g.mull('guitarwet', 6, THINK.guitarWet, 'bad'); }
  };
  for (const s of g.pack) { strings(s); if (s.stuff) for (const q of s.stuff) ageStack(q, lerp(w.temp, 60, 0.15), days); }
  const near = {};
  for (const t of g.things) {
    if ((t.type === 'pile' || t.type === 'pack') && t.items) for (const s of t.items) { strings(s); if (s.stuff) for (const q of s.stuff) ageStack(q, w.temp, days); }
    const by = Math.hypot(t.x - g.p.x, t.z - g.p.z) < 6;
    if (t.type === 'pile' && by) for (const s of t.items) if (CHARM[s.id]) near[s.id] = CHARM[s.id];
    if (t.type === 'wicker') { t.canopy ??= g.world.canopy(t.x, t.z); const wet = w.rain * (1 - t.canopy) * (1 - g.roofAt(t.x, t.z).rain); for (const s of t.items) g.wetItem(s, wet, 0, min); if (by) near.wicker = CHARM.wicker; }
    if (t.type === 'carving') {
      // Wood that dries too fast on the outside splits. Fat rubbed in slows it down and closes the grain.
      const f = g.nearestFire(t.x, t.z, 4), heat = f && isLit(f.fire) ? fireWatts(f.fire, Math.max(0.9, Math.hypot(f.x - t.x, f.z - t.z))) : 0;
      t.wet = Math.max(0.1, t.wet - h * (0.0015 + heat * 0.0004));
      if (t.work > 0 && t.work < 4 && !t.split && t.wet > 0.3 && heat > 14) {
        const was = t.check || 0; t.check = was + h * (heat - 14) / 14 * 0.03;
        if (was < 0.5 && t.check >= 0.5 && by && !g.asleep) g.say(THINK.checking, 'bad');
        if (t.check >= 1) { t.split = true; g.touch(t); if (by && !g.asleep) g.say(THINK.cracked, 'bad'); }
      }
      if (by && t.work >= 4) near[t.id] = CHARM.carving * (t.split ? 0.5 : 1);
    }
  }
  // Resting among things he made himself is a small comfort.
  const job = g.current && g.current.phase === 'work' ? g.current : null, rest = g.sitting || g.lying || (job && /^(craft|strum)$/.test(job.pose || ''));
  if (!rest || g.asleep) return;
  const charm = Math.min(5, Object.values(near).reduce((a, b) => a + b, 0)); if (!charm) return;
  g.cheer('home', charm * 0.7 * h); g.body.fear = Math.max(0, g.body.fear - charm * h);
  if (charm > 1.5 && g.body.mood > 25) g.mull('homely', 30, THINK.homely, 'good');
}
// A hot meal is better with something to eat it from.
export const tableware = g => (g.has('spoon') ? 1 : 0) + (g.has('bowl') ? 1 : 0);
export function describeCraft(s) {
  const q = s.q ?? 0.5;
  if (s.id === 'weave') return ['Only the ribs so far.', 'A few rows up.', 'Halfway up the sides.', 'The sides are done. It needs a rim.'][s.work];
  if (s.id === 'gblank') return s.work ? 'Partly hollow, and black inside.' : 'Still solid.';
  if (s.id === 'basket') return `${q < 0.42 ? 'It leans, and there are gaps in it.' : q < 0.7 ? 'A little uneven, but sound.' : 'Even and tight all round.'} ${insideWords(s.stuff || [], { q: 1 })}`;
  if (s.id === 'gstrings') return s.wet > 0.25 ? 'Still damp. They would only stretch.' : 'Dry and tight.';
  if (s.id === 'guitar') return s.broke ? 'One string has snapped.' : s.tune < 0.45 ? 'Badly out of tune.' : s.tune < 0.8 ? 'A little out of tune.' : 'In tune.';
  if (s.id === 'tally') return `${s.marks} ${s.marks === 1 ? 'notch' : 'notches'}.`;
  if (s.id === 'withes') return s.wet >= SUPPLE ? 'They bend without breaking.' : 'Too dry to weave. They need soaking.';
  return '';
}
