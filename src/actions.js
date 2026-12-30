// What a right-click offers. Every job is real steps, done one at a time, by hand.
import { planeMenu, wayEntry } from './pickup.js';
import { is, handful, wears } from './people.js';
import { forageEntries, barkFood, PLANTS } from './forage.js';
import { KINDS, World } from './world.js';
import { roofEntries, slabMenu } from './roofing.js';
import { ITEMS, FUEL, describe, wetWord, waterWord, single, SHARPENS, aging, foodWord } from './items.js';
import { CLOTHES, LOADS, hindrance, loadStep } from './body.js';
import { newFire, isLit, flames, addFuel, fireWords, draft, lasts, lastWords } from './fire.js';
import { Game, isWood } from './game.js';
import { POCKETS, PACK_LB, allowed, bare, findRoom, sizeOf, stowed } from './carry.js';
import { hash2, clamp } from './rng.js';
import { THINK, pick } from './voice.js';
import { windWords } from './lee.js';
import { RECIPES, missing } from './recipes.js';
import { trapEntries, trapMenu, poleOn } from './traps.js';
import { treeTone, seasonEntries, meltEntries, lid, chopJob, holeAt, buried, frozenGround, snowAt, snowOn, clearSnow, greenBy } from './season.js';
import { holdsFood, whereIs, cookHint } from './cooking.js';
import { loftEntry, foodEntries, foodMenu, hoistEntries, foodPit, cookEntries, bite, sip, pourBrew, berriesOn, sore } from './food.js';
import { gearMakes, gearUses, waxed, candleStrike } from './gear.js';
import { carcassMenu, cleaned, huntCrafts } from './animals.js';
import { lampMenu, lampAtHand } from './whole.js';
import { clearEntries, isClear, bushJob } from './clearing.js';
import { beastEntries, beastMenu, huntNow, inSight } from './hunt.js';
import { spotEntries } from './moments.js';
import { careEntries, wearEntries, WEAR } from './hurts.js';
import { INJURY, ifHurts } from './injuries.js';
import { wideAwake } from './mind.js';
import { treeEntries, markMenu, navMakes, mapItem, coalEntry, askHome, skyHelp } from './nav.js';
import { willowJob, streamSoak, eveningMakes, eveningItem, eveningMenu, carvingLine, tableware, describeCraft } from './evening.js';
import { onGrid, layWhy, reachOf, brushUnder, brushTime, pullBrush, moveOver, fitted } from './layout.js';
import { buildingMenu, STYLES, WORD, onSite, fetch, many, roomAt } from './rooms.js';
import { hollowEntry } from './hollow.js';
import { LODGES, LODGE_MENU, lodgeKind, lodgeUp, lodgeMenu } from './lodges.js';
import { edgeOf, trunkLength, fordEntries, logEntry, fallAcross, bootEntry } from './ford.js';
import { iceEntry, shove } from './icefall.js';
import { douseEntries, patchEntry, tooClose } from './blaze.js';
import { clothEntries, clothWords, wornOf } from './canvas.js';
import { dressEntry, branchEntries, clothMenu, bootsByFire, ownCloth } from './drying.js';
import { mossMenu, lookEntry, waterEntries, rainEntries, sapEntries, seepDepth, addRaw } from './finding.js';
import { WATERS, placeMenu, stillAt, viewEntries } from './visits.js';
import { felled, girth, barkOn, thinIn, amount, num, spent, spend, mossAt, rakeMoss, mossRound, rakeRound } from './yields.js';
import { canTie, anchorOf, isRoof, sideName, blockedBy, COAT, faceFork, scraps } from './shelter.js';

const rnd = Math.random;
const digNote = (g, id) => (g.dig(id) > 1 ? '. Deep in the pack, so it takes some digging' : g.dig(id) > 0.3 ? '. In the pack' : '');
const roomFor = (list, k, s) => findRoom(list, k, s.id, s) || list.some(o => o !== s && o.id === s.id && o.in === k && o.n < sizeOf(s.id).cap);
// How a load feels on the back.
export const heft = (g, lb = g.load()) => LOADS[loadStep(g.who, lb)].join('. ').replace(/\.$/, '');
const effort = met => (met < 1.8 ? 'restful' : met < 3 ? 'light work' : met < 4.6 ? 'steady work' : met < 7 ? 'hard work' : 'very hard work');

export function duration(min) {
  if (min < 1) return 'a moment';
  if (min < 55) return `about ${min < 10 ? Math.round(min) : Math.round(min / 5) * 5} min`;
  const h = Math.round(min / 30) / 2;
  return h === 1 ? 'about an hour' : `about ${h} hours`;
}

// The price of a job, in words: time, effort and risk.
export function price(g, e) {
  if (!e.time) return '';
  const min = g.cost(e);
  let s = `${duration(min)}, ${effort(e.met || 1.4)}`;
  if (e.risk) s += `. ${e.risk}`;
  return s;
}

// near: if the exact spot is taken, building and digging look for the closest free ground instead.
export function menuFor(g, spot, objects, things, near = false, beasts = []) {
  const groups = [];
  g.from = spot;                                      // what is in a pack set down there counts as at hand
  for (const a of beasts) { const m = beastMenu(g, a); if (m) groups.push(m); }
  // An animal in sight can be gone after from anywhere. It comes first on open ground, and after whatever else was clicked.
  const about = near ? inSight(g).filter(a => !beasts.includes(a)) : [], others = about.map(a => beastMenu(g, a)).filter(Boolean), first = !(objects.length || things.length) || about.some(a => Math.hypot(a.x - spot.x, a.z - spot.z) < 2.5);
  if (first) groups.push(...others);
  const hunt = [...beasts, ...about].some(a => g.beasts.hunt && (a.id === g.beasts.hunt.a || (a[6] === g.beasts.hunt.id && !g.beasts.hunt.close))) ? [] : huntNow(g);
  if (hunt.length) groups.push({ title: 'The hunt', entries: hunt, target: null });
  for (const t of things) { const m = t.type === 'plane' ? planeMenu(g, t) : thingMenu(g, t); if (m && !(m.burning && groups.some(q => q.burning))) groups.push(m); }      // a wall and its roof burn as one
  for (const o of objects) { const m = objectMenu(g, o); if (m) groups.push(m); }
  if (!first) groups.push(...others);
  const wet = near && !things.some(t => t.type === 'icehole') && waterSpot(g, spot.x, spot.z);      // a click on the bank offers the stream as well
  if (wet) groups.push(groundMenu(g, wet, false));
  const moss = near && !things.length && mossSpot(g, { x: spot.x, z: spot.z }); if (moss) groups.push(moss);
  if (!things.some(t => t.type === 'icehole' && !t.gone)) groups.push(groundMenu(g, spot, near));
  g.from = null;
  return groups;
}
// Lines that come in rounds carry a name in `rep`. After each round the same line is looked up afresh, so it stops by itself
// when there is nothing left to take, nothing left to use, or the work is finished.
function rounds(e, fresh) {
  for (const q of e) if (q.rep) q.again = () => { if (q.more && !q.more()) return null; const m = fresh(), next = (m && m.entries.find(n => n.rep === q.rep && !n.why)) || null; if (next) next.nth = (q.nth || 1) + 1; return next; };
  return e;
}

const mossSpot = (g, at) => { const m = mossMenu(g, at); return m && { ...m, entries: rounds(m.entries, () => mossSpot(g, at)) }; };

// ---------- trees, plants and stones ----------
const axeIn = g => g.stack('axe') || g.stack('hatchet');
const canCut = g => !!axeIn(g) || g.has('saw');
// How much longer chopping takes with what I have: a dull edge drags.
const axeDrag = g => { const a = axeIn(g); return a ? (1 + (a.dull || 0) * 0.5) * (ITEMS[a.id].slow || 1) : 1; };
// Cutting with a loose flake wears it out.
function wearFlake(g) {
  if (g.atHand().some(s => ITEMS[s.id].edge && s.id !== 'flake') || !g.has('flake') || rnd() > 0.12) return;
  g.take('flake'); g.say(g.has('flake') ? THINK.flakeSnap : THINK.flakeGone);
}
const LOW = new Set(['log', 'litter', 'stones', 'blueberry', 'dwarf', 'cranberry', 'charlog', 'gnawed']);
function objectMenu(g, o) {
  if (o.gone) return null;
  const at = { x: o.x, z: o.z }, left = o.left, e = [];
  const used = k => left[k] || 0;
  const take = (k, n = 1) => { left[k] = used(k) + n; g.world.change(o, {}); };
  const low = LOW.has(o.kind) ? buried(g, o.x, o.z) : { k: 1, note: '' };      // snow hides what lies on the ground
  const job = (label, time, met, done, more = {}) => e.push({ label, time: time * low.k, met, at, reach: 0.9 + KINDS[o.kind].solid, store: o, done, ...more, ...(low.note ? { note: [more.note, low.note].filter(Boolean).join('. ') } : {}) });
  const sk = g.body.skills;
  const canChop = canCut(g), edge = g.edge();
  const chopWhy = canChop ? null : 'Needs an axe, a saw or a stone hatchet';
  const edgeWhy = edge ? null : 'Needs a cutting edge';

  const chop = (label, base, green) => {
    const wood = felled(o), time = base * girth(o), about = `About ${num(wood.rounds)} logs in it`;
    const saw = g.has('saw') && !g.has('axe');
    const over = fallAcross(g, o, wood.rounds), fell = (fast, aim) => () => {
      const axe = axeIn(g);
      if (axe) axe.dull = Math.min(1, (axe.dull || 0) + (axe.id === 'hatchet' ? 0.12 : 0.04) * wears(g));
      g.gain('axe', 0.14);
      if (!saw) g.cutHand(fast ? 0.05 : 0.018, 'The axe glances off a knot and opens the back of my hand.');
      const dir = aim !== undefined ? aim + (rnd() - 0.5) * 0.08 : g.p.dir + (rnd() - 0.5) * 0.5;
      g.world.change(o, { gone: true });
      g._cover = null;
      const t = g.addThing({ type: 'trunk', kind: o.kind, x: o.x, z: o.z, rot: dir, scale: o.scale, variant: o.variant, tint: o.tint, turn: o.rot, bare: World.stripped(o), tone: treeTone(o, g.t, g.season.leaves).map(q => +q.toFixed(2)), rounds: wood.rounds, limbs: wood.limbs, poles: wood.poles, boughs: wood.boughs, bark: wood.bark, full: { rounds: wood.rounds, limbs: wood.limbs, boughs: wood.boughs }, wet: green ? 0.75 : clamp(g.looseWet('round', -0.04), 0.05, 0.4), felled: g.t });
      g.emit('fell', { o, t });
      g.untie(o.id);
      g.first('tree', '');
      const n = num(wood.rounds); g.emit('haul', `${n[0].toUpperCase()}${n.slice(1)} logs to cut from it`);
      g.say(green ? THINK.felledGreen : THINK.felledDry);
    };
    const dull = axeDrag(g);
    const k = dull * (1.25 - sk.axe * 0.05);
    if (saw) job(`${label} with the saw`, time * 1.05 * k, 4.6, fell(false), { why: chopWhy, pose: 'saw', sound: 'saw', note: about });
    else {
      job(`${label}, steady strokes`, time * k, 5.4, fell(false), { why: chopWhy, pose: 'chop', sound: 'chop', note: about, risk: ifHurts('Small chance of a slip') });
      job(`${label}, fast`, time * 0.62 * k, 8.4, fell(true), { why: chopWhy, pose: 'chop', sound: 'chop', note: about, risk: ifHurts('Sweaty, and easier to slip', 'Sweaty work') });
    }
    if (over !== null) job('Drop it across the stream', time * 1.15 * k, 5.4, fell(false, over), { why: chopWhy, pose: saw ? 'saw' : 'chop', sound: saw ? 'saw' : 'chop', note: 'Notched on the water side. It would make a bridge' });
  };
  const inspect = text => e.push({ label: 'Inspect', time: 1, met: 1.5, at, reach: 1.7, pose: 'look', done: () => g.say(text()) });

  if (o.kind === 'spruce' || o.kind === 'sapling') {
    const small = o.kind === 'sapling';
    inspect(() => small ? 'Young and straight. It would make a good shelter pole, or a thin log or two for a wall.'  : used('boughs') >= 4 ? 'Bare as high as I can reach, and green above that. It’ll live.' : used('twigs') < 2 ? 'Healthy. Down low, where no light reaches, the small twigs are dead and dry.' : 'Healthy. I have stripped the dead twigs I can reach.');
    if (!small) job('Snap off dead twigs', 2.5, 2.8, () => { take('twigs'); g.give('twigs', 2, g.looseWet('twigs', 0.01)); }, { rep: 'twigs', why: used('twigs') < 2 ? null : 'Nothing dead left in reach', note: 'Goes on top of the tinder, before any real wood', pose: 'reach', sound: 'snap' });
    if (!small) job('Break off dead branches', 2, 3.4, () => { take('dead'); g.give('sticks', 1, g.looseWet('sticks', 0.02)); }, { rep: 'dead', why: used('dead') < 2 ? null : 'The rest are green, or too high', note: 'Firewood that never touched the wet ground', pose: 'reach', sound: 'snap' });
    job(axeIn(g) ? 'Hack off boughs' : edge ? 'Cut boughs' : 'Break off boughs', axeIn(g) ? 0.8 : edge ? 1.2 : 3.5, 3.8, () => { take('boughs'); g._cover = null; g.emit('stripped', o); wearFlake(g); g.give('boughs', 1, clamp(g.fuel.fine * 0.7, 0.05, 0.9)); g.mull('bough', 5, THINK.bough); }, { rep: 'boughs', why: used('boughs') < (small ? 1 : 4) ? null : 'Stripped as high as I can reach', note: small ? '' : 'Keeps going until the low branches are gone or my pack is full', pose: axeIn(g) ? 'chop' : 'reach', sound: axeIn(g) ? 'chop' : 'rustle' });
    if (!small && INJURY.on) job('Scrape off some resin', 3, 2, () => { take('resin'); g.give('resin', 1); g.gain('plants', 0.03); g.mull('gotResin', 10, THINK.gotResin); }, { why: used('resin') ? 'I’ve had what this one had to give' : hash2(Math.round(o.x * 7), Math.round(o.z * 7), g.world.seed + 71) < 0.45 ? null : 'No wounds in the bark, so no resin on it', note: 'Seals a clean cut, and keeps the rot out', pose: 'reach', sound: 'peel' });
    if (!small) barkFood(g, o, job, used, take, edge);
    if (!small) job('Dig up some roots', 9 / digPower(g) * buried(g, o.x, o.z).k * (1 + 2 * frozenGround(g)), 3.8, () => { take('roots'); g.give('roots', 2, 0.3); }, { rep: 'roots', why: used('roots') < 2 ? null : 'I have dug out what is easy to reach', pose: 'kneel', sound: 'dig' });
    if (small) {
      const why = canChop || edge ? null : 'Needs a cutting edge';
      const time = canChop ? (g.has('axe') || g.has('saw') ? 2 : 3.5) : 7, n = thinIn(o), cut = (id, n) => () => {
        g.world.change(o, { gone: true }); g._cover = null; g.gain('axe', 0.05);
        g.addThing({ type: 'stump', kind: o.kind, x: o.x, z: o.z, scale: 0.5 });
        g.emit('fell', { o });
        g.give(id, n, 0.6); if (!used('boughs')) g.give('boughs', 1, g.fuel.fine * 0.7);
      };
      job('Cut it down for a pole', time, 4.8, cut('pole', 1), { why, pose: 'chop', sound: 'chop' });
      job('Cut it down for thin logs', time + n * time * 0.4, 4.8, cut('thinlog', n), { why, pose: 'chop', sound: 'chop', note: `${n > 1 ? 'Two short logs' : 'One short log'} for a wall. Far quicker than felling a big tree` });
    } else chop('Chop it down', 16, true);
  } else if (o.kind === 'birch') {
    inspect(() => 'Paper birch. The bark is full of oil, and it burns even when it’s damp.');
    const curls = barkOn(o);
    job('Peel the loose bark', 0.75 * curls, 2.3, () => { const n = barkOn(o); take('bark', n / 2); g.give('bark', n, g.looseWet('tinder', -0.03)); g.gain('plants', 0.025 * n); }, { why: curls ? null : 'Only tight living bark is left', note: 'The best tinder here. Takes a spark even a little damp', pose: 'reach', sound: 'peel' });
    job('Cut a wide sheet of bark', 5, 2.4, () => { take('sheet'); foldPot(g); }, { why: !edge ? edgeWhy : used('sheet') < 1 ? null : 'There’s no second good sheet', pose: 'reach', sound: 'peel', note: 'Folds into a container that holds water' });
    sapEntries(g, o, job, edgeWhy);
    chop('Chop it down', 14, true);
  } else if (o.kind === 'snag') {
    inspect(() => { const w = g.looseWet('round', -0.04); return `Dead for years, still standing. It rings when I knock on it. ${w < 0.2 ? 'Dry right through.' : 'The outside is damp, but the heart will be dry.'}${o.scale > 1.05 ? ' The top is cracked. I wouldn’t sleep under it.' : ''}`; });
    job('Snap off small dead branches', 2.5, 3, () => { take('twigs'); g.give('twigs', 2, g.looseWet('twigs')); }, { rep: 'twigs', why: used('twigs') < 2 ? null : 'Stripped bare', pose: 'reach', sound: 'snap' });
    job('Break off thicker branches', 2.5, 3.8, () => { take('sticks'); g.give('sticks', 2, g.looseWet('sticks')); }, { rep: 'sticks', why: used('sticks') < 3 ? null : 'The rest is out of reach', pose: 'reach', sound: 'snap' });
    chop('Chop it down', 9, false);
  } else if (o.kind === 'log') {
    const soak = o.rotten ? 0.45 : 0.2;
    inspect(() => o.rotten ? 'Soft and wet. My thumb goes right in. It would only smoke.' : 'On the ground a year or two. Damp underneath, sound on top.');
    job('Break off branches', 2.5, 3.8, () => { take('sticks'); g.give('sticks', 2, g.looseWet('sticks', soak * 0.7)); }, { rep: 'sticks', why: used('sticks') < 3 ? null : 'Nothing left to break off', pose: 'kneel', sound: 'snap' });
    if (o.rotten) job('Dig grubs out of the soft wood', 5, 2.6, () => { take('grubs'); g.give('grubs', 2 + Math.floor(rnd() * 4)); g.mull('grubs', 6, THINK.grubs); }, { rep: 'grubs', why: used('grubs') < 3 ? null : 'I have been all through it', pose: 'kneel', sound: 'wood', note: 'The best bait there is. Food too, if it comes to that' });
    job('Work a long branch free for a pole', 4, 4.4, () => { take('pole'); g.give('pole', 1, 0.3); }, { why: used('pole') < 1 ? null : 'No other branch is long enough', pose: 'kneel', sound: 'snap' });
    job('Cut off a length', 5, 5.2, () => { take('rounds'); g.give('round', 1, g.looseWet('round', soak)); g.gain('axe', 0.05); if (used('rounds') >= 3) { g.world.change(o, { gone: true }); g.emit('fell', { o }); } }, { rep: 'rounds', why: chopWhy, pose: 'chop', sound: 'chop' });
  } else if (o.kind === 'litter') {
    inspect(() => g.fuel.small > 0.35 ? 'Soaked. These would only hiss.' : 'Dead sticks, a little damp from lying on the moss.');
    job('Gather sticks', 1.6, 2.9, () => { const n = used('sticks'); take('sticks'); g.give('sticks', 2, g.looseWet('sticks', 0.12)); if (!n) g.give('twigs', 1, g.looseWet('twigs', 0.12)); else { g.world.change(o, { gone: true }); g.emit('fell', { o }); } }, { rep: 'sticks', pose: 'kneel', sound: 'rustle' });
  } else if (o.kind === 'blueberry') {
    const crop = berriesOn(g, o), good = g.season.berries, spoiled = good < 0.12, none = g.season.ripe < 1;
    inspect(() => spoiled ? (none ? `Only ${g.season.leaves > 0.3 ? 'leaves' : 'buds'} yet. The berries come late in summer.` : 'What’s left is brown and shrivelled. The frost got to them.') : crop < 1 ? 'Bog blueberries, but only leaves and stems left. The birds were here first.' : used('berries') >= crop ? 'Picked clean.' : good < 0.7 ? 'Bog blueberries, gone soft from the frost. Some are still good.' : 'Bog blueberries. Leaves a little blue, fruit dusty and dark. Good to eat.');
    job('Pick berries', 7, 2.2, () => { take('berries'); g.give('berries', 1 + (rnd() < handful(g) ? 1 : 0)); if (used('berries') >= crop) left.berries = 9; g.gain('plants', 0.08); g.first('food', ''); g.mull('berries', 4, THINK.berries); if (used('berries') >= 2) g.emit('fell', { o, picked: true }); }, { rep: 'berries', why: spoiled ? (none ? 'None yet' : 'The frost has spoiled them') : crop < 1 ? 'The birds have had these' : used('berries') < crop ? null : 'Picked clean', pose: 'kneel', sound: 'rustle' });
  } else if (o.kind === 'dwarf' || o.kind === 'willow') {
    inspect(() => o.kind === 'dwarf' ? (g.season.leaves < 0.15 ? 'Dwarf birch, bare for the winter. Thin stems, but they burn.' : greenBy(g.t) > 0.3 ? 'Dwarf birch, green and tough, about knee high. Thin stems, but they burn.' : 'Dwarf birch, already turning red. Summer is nearly done here.') : o.browsed ? 'Willow, and something tall has been at it. The shoots are torn off above my head.' : 'Willow. Where it grows, water is close.');
    if (o.kind === 'willow') job('Strip the bark', edge ? 2 : 3.5, 2.4, () => { take('strips'); g.give('strips', 2, 0.4); g.gain('plants', 0.05); }, { rep: 'strips', why: used('strips') < 3 ? null : 'Only thin shoots are left', pose: 'kneel', sound: 'peel', note: 'Long strips of inner bark. Two make a length of cord' });
    if (o.kind === 'willow') willowJob(g, o, job, take, used);
    job('Break off dry sticks', 3, 2.8, () => { take('sticks'); g.give('twigs', 1, g.looseWet('twigs', 0.05)); }, { why: used('sticks') < 1 ? null : 'The rest is green', pose: 'kneel', sound: 'snap' });
  } else if (o.kind === 'stones') {
    const wet = g.world.bank(o.x, o.z) < 3;
    inspect(() => wet ? 'Smooth stones from the stream. Water hides inside them, and they can burst in a fire.' : 'Loose stones, dry. Good for a fire wall, or for heating.');
    job('Turn them over for tool stone', 2.5, 2.6, () => { take('sorted'); toolStone(g, wet ? [0.45, 0.35, 0.3] : [0.2, 0.35, 0.35]); }, { why: used('sorted') ? 'I have been through these' : null, pose: 'kneel', sound: 'stone', note: 'Chert for flakes, slate for knives, sandstone for grinding' });
    job('Pick up stones', 1, 3.4, () => { take('stone'); g.give('stone', 2, wet ? 0.8 : 0); }, { rep: 'stone', why: used('stone') < 3 ? null : 'Only gravel left', pose: 'kneel', sound: 'stone' });
  } else if (o.kind === 'rock') {
    inspect(() => 'Granite, furred with lichen. It has not moved in ten thousand years.');
    e.push({ label: 'Sit with my back to it', time: 0, at, reach: 1.2, done: () => sit(g) });
  }
  if (o.kind === 'boulder') {
    const r = g.rocks[o.id], warm = r ? r.w : 0;
    inspect(() => warm > 0.35 ? 'The face of it is as warm as a stove. It’ll be hours letting that go.' : warm > 0.08 ? 'There’s still some warmth in it, on the side where the fire was.' : 'Granite, taller than I am, furred with lichen. The ice left it here. It’s a wall somebody already built.');
    e.push({ label: 'Lay my hand on it', time: 0.1, met: 1.4, at, reach: KINDS.boulder.solid * o.scale + 0.6, pose: 'reach', done: () => g.say(pick(warm > 0.35 ? THINK.rockHot : warm > 0.08 ? THINK.rockWarm : THINK.rockCold)) });
    e.push(...roofEntries(g, { x: o.x + (at.x - o.x) * 1.2, z: o.z + (at.z - o.z) * 1.2 }, 'Rest a roof on it'));
    e.push({ label: 'Sit with my back to it', time: 0, at, reach: KINDS.boulder.solid * o.scale + 0.45, done: () => sit(g) });
  }
  if (o.kind === 'crag') {
    inspect('Bare rock, split into slabs by the frost and leaning on itself. The lee side of it is the only calm air up here.');
    e.push({ label: 'Sit with my back to it', time: 0, at, reach: KINDS[o.kind].solid * o.scale + 0.45, done: () => sit(g) });
  }
  if (o.kind === 'roots') { inspect(() => (o.smoke > 40 ? 'It’s smoking down in there. That fire is too close.' : 'A big spruce went over here, years back. The roots stand taller than my chest, and there’s a hole where they came out.')); e.push({ label: 'Sit with my back to it', time: 0, at, reach: 1.3, done: () => sit(g) }); }
  if (o.kind === 'boulder' || o.kind === 'roots') { const d = hollowEntry(g, o, digWith(g)); if (d) e.push(d); }
  placeMenu(g, o, { job, inspect, take, used, chop, chopWhy, edgeWhy, toolStone, gone: () => { g.world.change(o, { gone: true }); g.emit('fell', { o }); } });
  if (['dwarf', 'willow', 'blueberry'].includes(o.kind)) e.push(bushJob(g, o));
  branchEntries(g, e, o); hoistEntries(g, e, o);
  treeEntries(g, o, job, edgeWhy); if (o.kind === 'spruce') poleOn(g, e, o);
  if (canTie(o)) { downEntries(g, e, o); tieEntries(g, e, o); }
  return { title: KINDS[o.kind].name, entries: rounds(e, () => objectMenu(g, o)), target: o };
}

function foldPot(g) {
  if (g.world) g.give('barkpot', 1, 0);
  g.say(THINK.container);
  g.gain('carving', 0.1);
}

// ---------- things the player made ----------
export function thingMenu(g, t) {
  const m = !t.gone && thingLines(g, t);
  return m && { ...m, entries: rounds(m.entries, () => thingMenu(g, t)) };
}
// The spot on a felled trunk nearest the pointer, or nearest the character.
function alongTrunk(g, t) {
  const from = g.from || g.p, L = trunkLength(t), k = clamp((from.x - t.x) * Math.sin(t.rot) + (from.z - t.z) * Math.cos(t.rot), 0.4, L);
  return { x: t.x + Math.sin(t.rot) * k, z: t.z + Math.cos(t.rot) * k };
}
function thingLines(g, t) {
  const w = g.world, at = t.type === 'trunk' ? alongTrunk(g, t) : { x: t.x, z: t.z }, e = [];
  const job = (label, time, met, done, more = {}) => e.push({ label, time, met, at, reach: 1.25, store: t, done, ...more });

  if (t.type === 'fire') return fireMenu(g, t, at, e, job);

  if (t.type === 'trunk') {
    const edge = g.edge(), canChop = canCut(g);
    // Once the last of it is cut away, only the stump is left, and whatever nobody took off it lies where it was.
    const done = () => {
      if (t.rounds > 0 || t.limbs > 0) return g.touch(t);
      g.removeThing(t); for (const [id, k, wet] of [['boughs', 'boughs', g.fuel.fine * 0.7], ['pole', 'poles', 0.5], ['bark', 'bark', g.looseWet('tinder', -0.03)]]) if (t[k] > 0) g.drop(id, t[k], wet, undefined, at.x, at.z);
      g.addThing({ type: 'stump', kind: t.kind, x: t.x, z: t.z, scale: t.scale });
    };
    const reach = 1.1, across = logEntry(g, t); if (across) e.push(across);
    e.push({ label: 'Inspect', time: 1, met: 1.4, at, reach: 2, done: () => g.say(`${t.wet > 0.6 ? 'Green wood, heavy with sap. It needs a season to dry.' : `Good dead wood, ${wetWord(t.wet)} inside.`} ${t.rounds > 0 ? `${num(t.rounds)[0].toUpperCase()}${num(t.rounds).slice(1)} ${t.rounds > 1 ? 'logs' : 'log'} left in it.` : 'Only branches left.'}`) });
    if (t.limbs > 0) job('Strip the branches', 2.5, 4.2, () => { t.limbs--; g.give('sticks', 1, t.wet > 0.6 ? 0.6 : g.looseWet('sticks')); g.give('twigs', 1, t.wet > 0.6 ? 0.5 : g.looseWet('twigs')); done(); }, { rep: 'limbs', reach, pose: 'kneel', sound: 'snap' });
    if (t.boughs > 0) job(`Hack off boughs (${t.boughs} left)`, 0.7, 3.4, () => { t.boughs--; wearFlake(g); g.give('boughs', 1, g.fuel.fine * 0.7); g.touch(t); }, { rep: 'boughs', why: edge ? null : 'Needs a cutting edge', reach, pose: g.has('axe') ? 'chop' : 'kneel', sound: g.has('axe') ? 'chop' : 'rustle' });
    if (t.bark > 0) job('Peel the loose bark', 0.75 * t.bark, 2.3, () => { const n = t.bark; t.bark = 0; g.give('bark', n, g.looseWet('tinder', -0.03)); g.touch(t); }, { reach, pose: 'kneel', sound: 'peel', note: 'The best tinder here. Takes a spark even a little damp' });
    if (t.poles > 0) job('Trim the top into a pole', 2.5, 4.4, () => { t.poles--; g.give('pole', 1, 0.5); g.touch(t); }, { why: canChop ? null : 'Needs an axe, a saw or a stone hatchet', reach, pose: 'chop', sound: 'chop' });
    if (t.rounds > 0) job(`${g.has('saw') ? 'Saw' : 'Chop'} it into lengths (${t.rounds} left)`, g.has('saw') ? 3 : 4 * axeDrag(g), 5, () => { t.rounds--; g.drop('round', 1, t.wet); if (!t.rounds) g.say(THINK.lengths); g.gain('axe', 0.05); g.stats.wood++; done(); }, { rep: 'rounds', why: canChop ? null : 'Needs an axe, a saw or a stone hatchet', reach, pose: g.has('saw') ? 'saw' : 'chop', sound: g.has('saw') ? 'saw' : 'chop' });
    return { title: t.wet > 0.6 ? 'Felled tree, green' : 'Felled dead tree', entries: e, target: t };
  }

  if (t.type === 'post') {
    downEntries(g, e, t); tieEntries(g, e, t); e.push(...roofEntries(g, t, 'Rest a roof on it'));
    const tied = g.things.some(q => (isRoof(q) || q.type === 'line') && (q.a.id === t.id || q.b.id === t.id));
    job('Pull up the post', 2, 3.6, () => { g.removeThing(t); g.give('pole', 1, 0.2); }, { why: tied ? 'Something is tied to it' : null, pose: 'kneel', sound: 'wood' });
    return { title: t.fork ? 'Forked post' : 'Post', entries: e, target: t };
  }

  if (t.type === 'pile') {
    const deep = snowOn(g, t);      // snowed under: it takes digging
    if (deep > 0.04) e.push({ label: 'Brush the snow off', time: 0.5 + deep * 12, met: 3.2, at, reach: 1.1, pose: 'kneel', sound: 'rustle', done: () => { clearSnow(g, t); g.touch(t); } });
    for (const s of t.items) usesFor(g, s.id, e, `Use the ${ITEMS[s.id].name.toLowerCase()} for`);
    for (const s of t.items) {
      const it = ITEMS[s.id], grab = all => pickUp(g, t, s, all);
      const word = it.holds && s.water > 0.02 ? `, ${waterWord(s)}` : foodWord(s) ? `, ${foodWord(s)}` : it.fuel || s.wet > 0.3 ? `, ${wetWord(s.wet)}` : '';
      e.push({ label: `Pick up ${it.name.toLowerCase()}${s.n > 1 ? ` (all ${s.n})` : ''}${word}`, time: Math.min(3, 0.3 + s.n * 0.25) + deep * 8, met: 3, at, reach: 1, pose: 'kneel', sound: 'rustle', done: grab(true) });
      if (it.holds && s.water > 0.02) { const [label, time, done, more] = drinkLine(g, s); e.push({ ...more, label: holdsFood(s) ? label : `Drink from the ${it.name.toLowerCase()}`, time, met: 1.2, at, reach: 1, pose: 'kneel', done, note: holdsFood(s) ? more.note : inIt(s) }); }
      if (s.n > 1) e.push({ label: `Pick up one`, time: 0.4, met: 3, at, reach: 1, pose: 'kneel', sound: 'rustle', done: grab(false), minor: true });
    }
    if (t.stack) {
      job('Stack my wood here', 0.8, 3, () => stackWood(g, t), { why: [...g.pack].some(s => isWood(s.id)) ? null : 'I’m not carrying any wood', pose: 'kneel', sound: 'wood', note: 'Logs, split wood, sticks and poles' });
      if (!t.items.length) job('Clear the pile away', 0.6, 2.6, () => g.removeThing(t), { pose: 'kneel', sound: 'wood' });
    }
    else if (t.items.some(q => isWood(q.id))) {
      const lay = fitted(g, 'stack', t.x, t.z, g.p.dir);
      job('Start a wood pile with this', 1.2, 3.2, () => {
        const wood = t.items.filter(q => isWood(q.id)), s = g.addThing({ type: 'pile', stack: true, ...lay, items: wood }); pullBrush(g, brushUnder(g, 'stack', lay));
        t.items = t.items.filter(q => !isWood(q.id)); if (t.items.length) g.touch(t); else g.removeThing(t);
        stackWood(g, s); g.say(THINK.stack);
      }, { why: layWhy(g, 'stack', lay), pose: 'kneel', sound: 'wood', note: 'Stacks it neatly. Wood put down near it goes on it' });
    }
    const rounds = t.items.find(i => i.id === 'round');
    if (rounds) splitJob(g, e, rounds, () => { t.items = t.items.filter(i => i.n > 0); g.touch(t); }, (n, wet) => { Game.merge(t.items, 'split', n, wet); g.hauled('split', n); g.touch(t); }, at, t);
    const holds = t.stack && t.items.map(s => amount(s.id, s.n)).filter(Boolean).join(', ');
    return { title: t.stack ? 'Wood pile' : 'On the ground', note: t.stack ? (holds ? holds[0].toUpperCase() + holds.slice(1) : 'Empty') : undefined, entries: e, target: t };
  }

  if (t.type === 'pack') {
    e.push({ label: 'Put the pack on', time: 0.5, met: 3, at, reach: 1, pose: 'kneel', sound: 'rustle', note: heft(g, g.load() + g.weigh(t.items) + PACK_LB), done: () => g.wearPack() });
    e.push({ label: 'Open the pack', time: 0, at, reach: 1.1, done: () => g.emit('open') });
    return { title: 'My pack', entries: e, target: t };
  }

  if (t.type === 'stump') {
    e.push({ label: 'Sit down', time: 0, at, reach: 0.9, done: () => sit(g) });
    if (t.seat) job('Pick up the log', 0.5, 4, () => { g.removeThing(t); g.give('round', 1, t.wet || 0.2); }, { pose: 'kneel', sound: 'wood' });
    return { title: t.seat ? 'Log seat' : 'Stump', entries: e, target: t };
  }

  if (t.type === 'blaze') return markMenu(g, t, at, e, job);
  if (t.type === 'cairn') {
    markMenu(g, t, at, e, job);
    job('Take the stones back', 1.5, 3.2, () => { g.removeThing(t); g.drop('stone', 5, 0.1, undefined, t.x, t.z); }, { pose: 'kneel', sound: 'stone' });
    return { title: 'Cairn', entries: e, target: t };
  }
  if (t.type === 'icehole') return { ...groundMenu(g, { x: t.x, z: t.z }, false), title: t.broken ? 'Broken ice' : 'Hole in the ice', target: t };
  if (t.type === 'snowwall') {
    e.push({ label: 'Look at it', time: 0, at, reach: 3, done: () => g.say(t.h > 0.7 ? 'Packed hard. The wind goes over the top.' : 'Slumping. It’s melting faster than I can fix it.') });
    if (t.h < 0.9) job('Pack more snow on it', 5, 4.6, () => { t.h = 1; g.touch(t); }, { pose: 'kneel', sound: 'dig', why: g.season.snow > 0.08 ? null : 'Not enough snow' });
    job('Knock it down', 1, 4, () => g.removeThing(t), { pose: 'kneel', sound: 'dig' });
    return { title: 'Snow wall', entries: e, target: t };
  }
  if (t.type === 'trap' && w.bank(t.x, t.z) < 0.5 && lid(g, t.x, t.z) > 0.03) { const c = chopJob(g, at); e.push({ ...c, label: 'Chop it free of the ice', at }); return { title: 'Frozen in', entries: e, target: t }; }
  if (t.type === 'wall' || t.type === 'roof' || t.type === 'slab' || t.type === 'lodge') { const burning = douseEntries(g, t, at); if (burning.length) { const blaze = t.blaze || g.things.some(q => q.type === 'roof' && q.blaze && (q.b || q.id) === t.b); return { title: blaze ? 'It’s on fire' : 'It’s smoldering', burning: true, entries: burning, target: t }; } }
  if (lodgeKind(t) && !(t.kind === 'cache' && lodgeUp(t))) return lodgeMenu(g, t, at, e, job, kit(g), () => loftEntry(g, roomAt(g, t.x, t.z), job));
  const hung = clothMenu(g, t, at, e); if (hung) return hung;
  const store = foodMenu(g, t, at, e, job); if (store) return store;
  const kill = carcassMenu(g, t, at, e, job) || lampMenu(g, t, at, e, job); if (kill) return kill;
  const own = eveningMenu(g, t, at, e, job); if (own) return own;
  if (t.type === 'trap') return trapMenu(g, t, at, e, job);
  if (t.type === 'pit') return pitMenu(g, t, at, e, job);
  if (t.type === 'slab') return slabMenu(g, t, e, job);
  if (t.type === 'wall') e.push(...roofEntries(g, t, 'Rest a roof on it'));
  if (t.type === 'wall' || t.type === 'roof') return buildingMenu(g, t, t.type === 'wall' ? at : { x: g.p.x, z: g.p.z }, e, job, (style, b) => g.emit(t.free || t.low || STYLES[style].single ? 'piece' : 'plan', { style, line: true, b, low: t.low }));
  if (t.type === 'hut' || t.type === 'bed' || isRoof(t)) return shelterMenu(g, t, at, e, job);
  return null;
}

// Take things off a pile on the ground, one at a time, until there is no room or no strength.
const pickUp = (g, t, s, all) => () => {
  let n = 0;
  while (s.n > 0 && (all || n < 1)) {
    if (g.load() + ITEMS[s.id].lb * (1 + (s.wet || 0) * 0.35) > g.who.maxLb) { g.say(THINK.heavy); break; }
    if (!g.put(s.id, s.wet, bare(s))) { g.say(THINK.full); break; }
    s.n--; n++;
  }
  t.items = t.items.filter(i => i.n > 0);
  if (!t.items.length && !t.stack) g.removeThing(t); else g.touch(t);
  g.emit('pack');
};
export const pickUpJob = (g, t, s) => ({ label: `Pick up ${ITEMS[s.id].name.toLowerCase()}`, time: Math.min(3, 0.3 + s.n * 0.25), met: 3, at: { x: t.x, z: t.z }, reach: 1.8, pose: 'kneel', sound: 'rustle', done: pickUp(g, t, s, true) });

function splitJob(g, e, stack, after, put, at, store) {
  const axe = axeIn(g);
  e.push({
    label: `Split logs (${stack.n})`, rep: 'split', time: 1.8 * (1.2 - g.body.skills.axe * 0.04) * axeDrag(g), met: 5.6, at, reach: 1.1, store, pose: 'chop', sound: 'chop',
    risk: ifHurts('Small chance of a slip'), why: axe ? null : 'Needs an axe or a stone hatchet',
    can: () => (stack.n > 0 ? null : 'There’s nothing left to split.'),
    done: () => {
      const wet = stack.wet; stack.n--; after();
      put(4, clamp(wet > 0.6 ? wet : wet * 0.6, 0.04, 1));      // the heart is drier than the bark
      if (axe) axe.dull = Math.min(1, (axe.dull || 0) + (axe.id === 'hatchet' ? 0.05 : 0.015) * wears(g));
      g.gain('axe', 0.05);
      g.cutHand(0.012, 'The log rolls and the axe catches my hand.');
    },
  });
}

// ---------- fire ----------
// How much of each sort waits on a fire at once, when he goes on laying it.
const ENOUGH = { tinder: 3, twigs: 3, sticks: 4, split: 4, round: 1 };
// Thin stuff on a fire that already burns is gone as fast as it goes on, so it goes on one at a time.
const haulName = (id, n) => { const s = amount(id, n) || `${num(n)} ${ITEMS[id].name.toLowerCase()}`; return s[0].toUpperCase() + s.slice(1); };
const enough = (cls, lit) => (lit && (cls === 'tinder' || cls === 'twigs') ? 1 : ENOUGH[cls]);
function fireMenu(g, t, at, e, job) {
  const f = t.fire, lit = isLit(f), sk = g.body.skills, deep = lit ? 0 : snowOn(g, t);
  if (deep > 0.03) { job('Dig it out of the snow', 1 + deep * 20 / digPower(g), 4, () => { clearSnow(g, t); for (const p of f.pieces) p.wet = Math.min(1, p.wet + 0.1); g.touch(t); }, { pose: 'kneel', sound: 'dig' }); return { title: t.pit ? 'Fire pit' : 'Fire', note: 'Under the snow.', entries: e, target: t }; }
  e.push({ label: 'Look at it', time: 0, at, reach: 3, done: () => g.say(fireWords(f)) });
  coalEntry(g, t, job);
  const ones = [];                                      // laid on until there is enough of it, or a single piece
  const add = (id, label) => {
    const cls = ITEMS[id].fuel;
    if (!g.has(id)) return;
    const line = {
      label: `${lit ? 'Add' : 'Lay'} ${label} (${g.count(id)})`, uses: [id], rep: 'lay ' + id, more: () => (line.nth || 1) < enough(cls, lit) && f.pieces.length < 14 && f.pieces.filter(p => p.cls === cls && !p.lit).length < ENOUGH[cls], time: 0.5 + g.dig(id), met: 2, at, reach: 1.25, pose: 'kneel', sound: 'wood',
      note: `${wetWord(g.stack(id).wet)}, ${g.count(id)} at hand${digNote(g, id)}`, can: () => (g.has(id) ? null : 'That was the last of it.'),
      done: () => {
        const got = g.take(id); if (!got.n) return;
        const left = g.count(id); g.emit('haul', left ? `${haulName(id, left)} left` : ''); if (!left) g.say(THINK.lastFuel);
        const big = cls === 'split' || cls === 'round';
        if (big && lit && f.heat < 3.5) g.say(THINK.tooBig);
        else if (lit && got.wet > 0.38) g.say(THINK.hiss);
        t.fails = 0; addFuel(f, cls, got.wet, ITEMS[id].oily);
        g.touch(t);
      },
    };
    e.push(line);
    if (g.count(id) > 1) ones.push({ ...line, rep: undefined, more: undefined, in: 'Just one' });
  };
  add('bark', 'birch bark'); add('grass', 'dry grass'); add('curls', 'feather sticks');
  add('twigs', 'twigs'); add('sticks', 'thumb-thick sticks'); add('split', 'split wood'); add('thinlog', 'thin logs'); add('round', 'a whole log'); e.push(...ones);

  // One job that keeps laying wood on, thickest last, until it will burn for hours or there is no more.
  if (lit) {
    const next = () => (f.heat < 4 || !(g.has('split') || g.has('thinlog') || g.has('round')) ? ['sticks', 'twigs', 'split', 'thinlog'] : ['split', 'thinlog', 'round', 'sticks']).find(id => g.has(id) && (id !== 'twigs' || f.heat < 3)), id = next(), full = f.pieces.length >= 14;
    const later = g.things.some(q => q.type === 'pile' && Math.hypot(q.x - t.x, q.z - t.z) < 4.3) ? '' : 'Wood stacked beside the fire is used too';
    job('Build it up to last the night', 0.4, 2, () => { const w = next(); if (!w) return; const got = g.take(w); if (!got.n) return; addFuel(f, ITEMS[w].fuel, got.wet, ITEMS[w].oily); g.touch(t); if (f.pieces.length >= 14 || lasts(f) > 8) g.say(`${lastWords(f)}.`, 'good'); else if (!next()) g.say(`${THINK.allWood[Math.floor(rnd() * 2)]} ${lastWords(f)}.`); }, { rep: 'stoke', uses: ['sticks', 'split', 'thinlog', 'round'], pose: 'kneel', sound: 'wood', why: !id ? 'I have no wood at hand' : full || lasts(f) > 8 ? 'It has all it can hold' : null, note: [`${lastWords(f)} on it now`, later].filter(Boolean).join('. ') });
  }

  // With nothing fine to lay, the menu says where to look for it.
  const laid = cls => f.pieces.some(p => p.cls === cls), carries = cls => g.goods().some(s => ITEMS[s.id].fuel === cls);
  if (!flames(f) && !laid('tinder') && !carries('tinder')) e.push({ label: 'Lay tinder', at, why: 'I have none. Loose bark from a white birch is best. Dry grass or feather sticks also work' });
  if (!laid('twigs') && !carries('twigs') && !f.pieces.some(p => p.cls === 'sticks' && p.lit)) e.push({ label: 'Lay twigs', at, why: 'I have none. Snap dead ones off a spruce' });
  const strike = (label, time, base, skillName, tool) => {
    e.push({
      label, uses: [tool], rep: (t.fails || 0) < 3 ? 'strike' : undefined, time, met: tool === 'bowdrill' ? 5.2 : 2, at, reach: 1.2, pose: 'kneel', sound: tool === 'bowdrill' ? 'saw' : 'strike',
      why: f.pieces.some(p => p.cls === 'tinder') ? null : 'Nothing here will take a spark. Lay tinder first, such as birch bark',
      note: tool === 'bowdrill' ? 'Tiring, and it often fails' : 'Laying twigs over the tinder first is wise',
      done: () => {
        const td = f.pieces.filter(p => p.cls === 'tinder' && !p.lit).sort((a, b) => a.wet - b.wet)[0];
        if (!td) return g.say(THINK.noTinder);
        const wind = Math.max(0, g.env.weather.wind * (1 - (t.still || 0)) * draft(f) - 5);
        const rain = (g.env.weather.rain + (g.env.weather.snow || 0) * 0.4) * (1 - (t.canopy || 0)) * (1 - g.roofAt(t.x, t.z).rain);
        const damp = Math.max(0, td.wet - 0.14) * (td.oily ? 1.1 : 2.4) * waxed(g, tool) * (tool === 'bowdrill' ? 1.6 : 1);
        const odds = clamp(base, 0, 0.97) * clamp(1 - damp, 0.02, 1) * (1 - g.body.numb * 0.65) * clamp(1 - wind * 0.06, 0.2, 1) * clamp(1 - rain * 0.9, 0.05, 1);
        g.gain(skillName, 0.22);
        if (rnd() < odds) {
          t.fails = 0; td.lit = true; g.touch(t); g.emit('lit', t);
          const twigs = f.pieces.some(p => p.cls === 'twigs');
          g.say(twigs ? THINK.catches : THINK.catchesBare, 'good');
          g.first('fire', '');
        } else {
          const why = rain > 0.3 ? THINK.rained : damp > 0.2 ? THINK.damp : wind > 3 ? THINK.blown : g.body.numb > 0.4 ? THINK.numb : tool === 'bowdrill' ? THINK.drill : THINK.spark;
          if (why === THINK.damp || why === THINK.rained) t.fails = (t.fails || 0) + 1;      // three tries at something hopeless, then stop and think
          g.say(t.fails === 3 ? THINK.giveUp : why);
        }
      },
    });
  };
  if (!flames(f)) {
    if (g.has('ferro')) strike('Strike the ferro rod', 1 + g.dig('ferro'), 0.42 + sk.fire * 0.09, 'fire', 'ferro');
    candleStrike(g, strike);
    if (g.has('bowdrill')) strike('Work the bow drill', 9 + g.dig('bowdrill'), 0.08 + sk.fire * 0.08, 'fire', 'bowdrill');
    if (!g.has('ferro') && !g.has('bowdrill')) e.push({ label: 'Light it', time: 5, at, why: 'Nothing to make a spark with. A bow drill can be made from sticks and cord' });
  }
  if (lit) {
    job('Blow on it', 1, 2, () => { f.boost = 3; if (f.coals > 0.35) for (const p of f.pieces) if (p.cls === 'tinder') p.lit = true; g.touch(t); }, { pose: 'kneel', sound: 'blow', note: 'Wakes coals and helps wood catch' });
    e.push({ label: 'Sit by the fire', time: 0, at, reach: 1.35, done: () => sit(g, t) });
    if (f.coals > 0.8 && f.heat < 7 && !f.banked) job('Bank it under ash for the night', 2.5, 2.5, () => { f.banked = true; f.pieces = f.pieces.filter(p => !p.lit || p.left > 0.6).map(p => ({ ...p, lit: false })); g.touch(t); g.say('The coals are covered. They should last until morning.'); }, { pose: 'kneel' });
    if (f.banked) job('Uncover the coals', 2, 2, () => { f.banked = false; g.touch(t); g.say(f.coals > 0.5 ? 'Still red underneath.' : 'Barely warm.'); }, { pose: 'kneel' });
  }
  if (lit) meltEntries(g, t, job);
  // Metal goes straight on the fire. Bark would burn, so hot stones go into the water instead.
  for (const v of g.atHand()) if (v.water > 0.05 && !v.clean) {
    const it = ITEMS[v.id], what = it.name.toLowerCase(), bark = v.id === 'barkpot';
    if (!it.metal && !bark) continue;
    job(bark ? 'Boil water in the bark container with hot stones' : `Boil the water in the ${what}`, bark ? 6 : 9, 1.6, () => { v.clean = true; delete v.brew; if (bark) f.stoneHeat = 0.35; g.first('water', ''); g.say(THINK.boiled, 'good'); g.stats.boiled = 1; g.emit('pack'); }, {
      uses: [v.id], why: !bark ? (f.heat > 3.5 ? null : 'The fire is too small. Add sticks or split wood') : f.stones < 4 ? 'First set four dry stones in the fire to heat' : f.stoneHeat > 0.75 ? null : 'The stones are not hot yet. Keep the fire going', pose: 'kneel', sound: 'boil',
    });
  }
  cookEntries(g, t, f, job, v => drinkLine(g, v));
  if (lit) bootsByFire(g, t, job);
  if (g.count('stone') >= 4 && f.stones < 4) job('Set four stones in the fire to heat', 3, 2.4, () => {
    const got = g.take('stone', 4); f.stones = 4; g.touch(t);
    if (got.wet > 0.4 && lit) { g.say('One of the river stones bursts with a crack.', 'bad'); f.stones = 0; g.emit('noise'); g.cutHand(0.3, 'A chip of it cuts my hand.'); }
  }, { pose: 'kneel', sound: 'stone', uses: ['stone'], note: 'Hot in about twenty minutes over a good fire. To boil water in bark, or warm a bed' });
  const rock = { uses: ['stone'], pose: 'kneel', sound: 'stone' };
  if (!f.ring) job('Ring the fire with stones for a hearth', 3, 3.2, () => { g.take('stone', 5); f.ring = 1; g.touch(t); g.say(THINK.hearth, 'good'); }, { ...rock, why: g.count('stone') >= 5 ? null : `Needs five stones, I have ${g.count('stone')}`, note: 'Holds heat for hours after the fire dies, and keeps off some wind' });
  e.push({ label: 'Build a log wall behind it', in: undefined, time: 0, at, reach: 99, instant: true, done: () => g.emit('piece', { style: 'stack', at: { x: t.x + (t.x - g.p.x) * 0.6, z: t.z + (t.z - g.p.z) * 0.6 } }), note: 'Throws heat back and keeps the wind off. Logs between stakes, as high as I like' });
  if (f.wind < 3) job('Pile stones into a wall against the wind', 3, 3.4, () => { g.take('stone', 3); f.wind++; g.touch(t); }, { ...rock, rep: 'wall', why: g.count('stone') >= 3 ? null : `Needs three stones, I have ${g.count('stone')}`, note: 'Shelters the flame' });
  if (f.stones >= 4) {
    const bed = g.things.filter(q => (q.type === 'hut' || q.type === 'bed' || isRoof(q)) && Math.hypot(q.x - t.x, q.z - t.z) < 9).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
    job('Tuck the hot stones into my bed', 2.5, 3, () => { f.stones = 0; f.stoneHeat = 0; bed.hot = 1; g.touch(t); g.touch(bed); g.say('Wrapped in moss under the boughs. That’ll last most of the night.', 'good'); }, { pose: 'kneel', sound: 'stone', why: !bed ? 'No bed or shelter close by' : f.stoneHeat > 0.75 ? null : 'The stones are not hot yet. Keep the fire going', note: 'Gives off warmth for about seven hours' });
    if (!lit) job('Take the stones back out', 1, 2.4, () => { g.give('stone', f.stones); f.stones = 0; f.stoneHeat = 0; g.touch(t); }, { pose: 'kneel', sound: 'stone' });
  }
  if (!lit) job(t.pit ? 'Fill it in' : 'Scatter it and clear the place', 2.5, 3, () => { g.removeThing(t); g.drop('stone', (f.ring ? 5 : 0) + Math.max(0, f.wind - (t.pit ? 2 : 0)) * 3, 0.1, undefined, t.x, t.z); for (const p of f.pieces) if (p.cls !== 'tinder' && p.left > 0.85) { const id = p.cls === 'round' ? 'round' : p.cls; g.drop(id, 1, p.wet, undefined, t.x, t.z); } if (f.stones) g.drop('stone', f.stones, 0, undefined, t.x, t.z); }, { pose: 'kneel', sound: 'dig' });
  const next = nextStep(g, f, e), first = next.find(q => !q.why);
  if (first) { e.splice(e.indexOf(first), 1); e.unshift(first); delete first.in; }
  return { title: t.pit ? 'Fire pit' : 'Fire', note: [fireWords(f), lit ? tooClose(g, t) : '', !first && next[0] ? `${next[0].why.replace('I have none', `I have no ${/tinder/.test(next[0].label) ? 'tinder' : 'twigs'}`)}.` : ''].filter(Boolean).join(' '), entries: e, target: t };
}

// What most likely comes next at a fire, best first. The menu puts it on top.
function nextStep(g, f, e) {
  const food = [...e.filter(q => q.key === 'ready' && !q.why), ...(f.heat < 2.6 ? [] : e.filter(q => q.in === 'Cook' && !q.why && /^(Grill|Roast|Eat)/.test(q.label)).sort((a, b) => /^R/.test(a.label) - /^R/.test(b.label)))];
  if (food.length) return food;
  const has = cls => f.pieces.some(p => p.cls === cls), by = re => e.filter(q => !q.in && re.test(q.label)), laying = (...ids) => ids.flatMap(id => e.filter(q => !q.in && q.rep === 'lay ' + id));
  const tinder = () => [...laying('bark', 'curls', 'grass'), ...by(/^Lay tinder/)], twigs = () => [...laying('twigs'), ...by(/^Lay twigs/)];
  if (f.banked) return by(/^Uncover/);
  if (!isLit(f)) return !has('tinder') ? tinder() : !has('twigs') && twigs().length ? [...twigs(), ...by(/^(Strike|Work the bow)/)] : by(/^(Strike|Work the bow|Light it)/);
  if (f.heat < 2.6) return laying('twigs', 'sticks', 'bark', 'grass');
  if (f.heat < 5) return [...laying('sticks', 'split'), ...by(/^Build it up/)];
  return [...by(/^Boil/).filter(q => !q.why), ...by(/^Build it up/), ...laying('split', 'sticks')];
}

// ---------- shelter ----------
// Tying takes two ends. This picks the first (or none yet), and the player then points at the other.
const POLE_WHY = (g, fork) => (!g.has('pole') ? 'Needs a long pole. A young spruce would do' : !fork && !g.has('cord') ? 'Needs cord. Twist some from willow bark or spruce roots' : null);
function tieEntries(g, e, o, group) {
  const first = o && anchorOf(o), start = type => () => g.emit('tie', { type, first });
  if (g.has('tarp')) e.push({ in: group, label: first ? 'Tie one end of the tarp here' : 'String up the tarp', time: 0, instant: true, done: start('tarp'), note: 'Then pick the tree or post for the other end' });
  if (g.has('cord')) e.push({ in: group, label: first ? 'Tie one end of a clothesline here' : 'Tie up a clothesline', time: 0, instant: true, done: start('line'), note: 'For drying wet clothes. Then pick the tree or post for the other end' });
  if (g.has('pole') || group) e.push({ in: group, label: first ? (o.fork ? 'Lay a ridgepole in the fork' : 'Lash one end of a ridgepole here') : 'Put up a ridgepole for a sloped wall', time: 0, instant: true, why: POLE_WHY(g, first ? o.fork : g.things.some(t => t.fork && Math.hypot(t.x - g.p.x, t.z - g.p.z) < 15)), done: start('leanto'), note: 'Then pick the tree or post for the other end' });
}
// Taking a roof down again. Offered on the roof itself, and on the trees or posts it hangs from.
const takeDown = (g, t, at, reach = 1.4) => ({ label: t.type === 'tarp' ? 'Take the tarp down' : t.ribs ? 'Take the sloped wall down' : 'Take the ridgepole down', time: t.type === 'tarp' ? 1.5 : 4, met: 2.6, at, reach, pose: 'reach', sound: t.type === 'tarp' ? 'rustle' : 'wood',
  note: t.type === 'tarp' ? 'Untied, folded and back in my pack' : 'The pole, sticks and boughs can be used again', can: () => (t.gone ? 'It’s already down.' : null),
  done: () => {
    g.strike(t);
    if (t.type === 'tarp') { g.give('tarp', 1, 0, wornOf(t)); g.say(THINK.tarpDown); return; }
    scraps(g, t);
    g.say('Down again, and in a heap where it stood.');
  } });
function downEntries(g, e, o) { for (const t of g.things) if (isRoof(t) && (t.a.id === o.id || t.b.id === o.id)) e.push(takeDown(g, t, { x: o.x, z: o.z })); }

// ---------- holes ----------
// How fast soil comes up: bare hands are 1.
export const digPower = g => Math.max(1, ...g.atHand().map(s => ITEMS[s.id].digs || 0));
const kit = g => ({ onSite, fetch, many, word: id => WORD[id][1], dig: digPower, frozen: g => 2 * frozenGround(g) });
const digWith = g => (g.has('spade') ? 'With the spade' : g.has('shovel') ? 'With the shovel' : g.has('digstick') ? 'With the digging stick. A shovel would be faster' : 'With bare hands. A digging stick or a shovel is far faster');
const DEEP = ['', 'Ankle deep', 'Knee deep', 'Hip deep'];
function dug(g, t) {
  t.depth++; g.touch(t); g.gain('shelter', 0.03);
  const w = g.world, wet = seepDepth(w, t.x, t.z), found = spent(g, t.x, t.z, 'dug') < 4 ? rnd() : 1; if (found < 0.66) spend(g, t.x, t.z, 'dug');
  if (wet && t.depth >= wet && !t.seep) { t.seep = true; if (w.bank(t.x, t.z) >= 6) t.brown = true; g.touch(t); g.say(t.brown ? THINK.seepBrown : 'Water is seeping in at the bottom. The gravel has cleaned it some.', 'good'); return; }
  if (found < 0.45) { const n = 1 + (rnd() < 0.4); g.drop('stone', n, 0.1, undefined, t.x + 0.8, t.z); g.say(`${DEEP[t.depth]}. ${n > 1 ? 'Two good stones' : 'A good stone'} came up with the soil.`); }
  else if (found < 0.54) { const id = ['chert', 'slate', 'sandstone'][Math.floor(rnd() * 3)]; g.drop(id, 1, 0.1, undefined, t.x + 0.8, t.z); g.say(`${DEEP[t.depth]}. Something different came up: ${id}.`, 'good'); }
  else if (found < 0.66) { g.drop('roots', 1, 0.3, undefined, t.x + 0.8, t.z); g.say(`${DEEP[t.depth]}, and a long root with it.`); }
  else g.say(t.depth === 1 ? 'Moss and black soil. Ankle deep.' : t.depth === 2 ? 'Gray silt now. Knee deep.' : 'Hip deep, and cold as a cellar down there. Deep enough for anything.');
}
function pitMenu(g, t, at, e, job) {
  const by = { pose: 'kneel', sound: 'dig', reach: 1.1 }, b = g.body;
  e.push({ label: 'Look at it', time: 0, at, reach: 2.4, done: () => g.say(`${DEEP[t.depth]}.${t.seep ? t.brown ? ' Brown water stands in the bottom, and it’s settling.' : ' Clear water stands in the bottom.' : t.depth < 2 ? ' Enough to keep the wind off a fire.' : ' Deep enough to hold a post firm.'}`) });
  if (t.depth < 3) job('Dig deeper', 9 * t.depth / digPower(g) * (t.depth < 2 ? 1 + 2 * frozenGround(g) : 1), 5, () => dug(g, t), { ...by, rep: 'dig', note: digWith(g) });
  if (t.seep) {
    job('Drink from the seep', 1, 1.5, () => { const n = atStream(b); b.thirst = Math.max(0, b.thirst - n); if (rnd() < (t.brown ? 0.02 : 0.004) * n / 0.9) g.infect(0.4, 'water'); g.say(t.brown ? THINK.bogDrink : THINK.seepDrink); }, { ...by, sound: 'water', note: t.brown ? 'Brown from the peat, and not boiled' : 'Cleaner than the stream, but not boiled' });
    for (const s of g.goods()) if (ITEMS[s.id].holds) job(`Fill the ${ITEMS[s.id].name.toLowerCase()}`, 1, 1.8, () => { delete s.brew; s.water = ITEMS[s.id].holds; s.clean = false; s.foul = t.brown ? 0.02 : 0.004; g.emit('pack'); }, { ...by, sound: 'water', why: holdsFood(s) || s.water > ITEMS[s.id].holds - 0.05 ? 'It’s already full' : null });
  } else {
    job('Make it a fire pit', 2, 3, () => { g.removeThing(t); g.addThing({ type: 'fire', x: t.x, z: t.z, pit: true, fire: { ...newFire(), wind: 2 } }); g.say('A fire down in there will hardly feel the wind.'); }, { ...by, note: 'Out of the wind. Then lay tinder in it' });
    job('Set a post in it', 2.5, 4, () => { g.take('pole'); g.removeThing(t); g.addThing({ type: 'post', x: t.x, z: t.z, firm: true }); g.say('Packed hard all round. It doesn’t budge.'); }, { ...by, why: t.depth < 2 ? 'Dig it knee deep first' : g.has('pole') ? null : 'Needs a long pole. A young spruce would do', note: 'Something to tie a tarp or a ridgepole to' });
  }
  foodPit(g, t, at, job, by);
  job('Fill it in', 3 / Math.sqrt(digPower(g)), 3.6, () => { g.removeThing(t); g.say('Filled and stamped flat.'); }, by);
  return { title: 'Hole', entries: e, target: t };
}

function shelterMenu(g, t, at, e, job) {
  const sk = 1.2 - g.body.skills.shelter * 0.05;
  const by = { reach: t.type === 'hut' ? 1.7 : 1.3, pose: 'kneel', sound: 'rustle' };
  const learn = n => { g.gain('shelter', n); g.touch(t); }, burning = douseEntries(g, t, at), holes = patchEntry(g, t, at);
  if (burning.length) return { title: t.blaze ? 'It’s on fire' : 'It’s smoldering', entries: burning, target: t };
  if (holes) e.push(holes);
  if (t.type === 'hut') {
    e.push({ label: 'Look it over', time: 0, at, reach: 2.4, done: () => g.say(hutWords(g, t)) });
    if (t.ribs < 3) job(`Lean sticks along the pole for ribs (${t.ribs} of 3)`, 11 * sk, 3.4, () => { g.take('sticks', 2); t.ribs++; learn(0.1); if (t.ribs === 3) g.say(THINK.ribs); }, { ...by, rep: 'ribs', sound: 'wood', why: g.count('sticks') >= 2 ? null : 'Needs two bundles of sticks' });
    else if (t.lattice < 2) job(`Weave brush across the ribs (${t.lattice} of 2)`, 11 * sk, 3, () => { g.take('twigs', 2); t.lattice++; learn(0.1); }, { ...by, rep: 'weave', why: g.count('twigs') >= 2 ? null : 'Needs two bundles of twigs', note: 'Keeps the debris from sliding through' });
    if (t.ribs >= 3 && t.debris < 8) {
      // One layer is four big armfuls all round. What is already raked up saves some of the time, and the rest he rakes from the ground close by.
      const have = Math.min(4, g.count('debris')), bare = have + mossRound(g, t.x, t.z) < 4, raw = clamp(g.fuel.fine * 0.9, 0.05, 1), again = t.stood;
      const layer = wet => { t.debris++; t.settled = 0; t.debrisWet = ((t.debrisWet || 0) * (t.debris - 1) + wet) / t.debris; learn(0.06); if (t.debris === 8) { t.stood = true; g.say(again ? THINK.patched : THINK.hutDone, 'good'); g.first('hut', ''); if (!again) g.cheer('shelter', 8); } };
      job(`Pile on moss and leaves (${t.debris} of 8)`, (15 - have * 1.8) * sk, 4, () => { const x = have ? g.take('debris', have) : { n: 0, wet: 0 }; rakeRound(g, t.x, t.z, 4 - x.n); layer((x.wet * x.n + raw * (4 - x.n)) / 4); }, { ...by, rep: 'pile', why: bare ? 'The ground is bare all round here. It has to be carried in' : null, note: again ? 'It has settled. This brings it back' : 'Raked up from all around, layer on layer' });
      if (g.has('boughs')) job(`Lay boughs over it (${t.debris} of 8)`, 5 * sk, 3.4, () => layer(g.take('boughs', 3).wet), { ...by, rep: 'cover', why: g.count('boughs') >= 3 ? null : 'Needs three armfuls of boughs for a layer' });
    }
    if (t.debris >= 4 && !t.door) job('Make a plug for the door', 9 * sk, 2.8, () => { g.take('debris'); t.door = 1; learn(0.08); }, { ...by, why: g.has('debris') ? null : 'Needs moss and leaves', note: 'Stops the draft' });
  } else e.push({ label: 'Look it over', time: 0, at, reach: 2.4, done: () => g.say(t.type === 'tarp' ? tarpWords(t, g) : t.type === 'leanto' ? leantoWords(t) : bedWords(t)) });
  if (t.type === 'leanto') {
    // The first ribs decide which side is the wall. The other side stays open, for a fire.
    if (!t.ribs) for (const s of [1, -1]) job(`Lean big sticks down the ${sideName(t, s)} side`, 4 * sk, 3.4, () => { g.take('sticks', 2); t.side = s; t.ribs = 1; faceFork(g, t); learn(0.1); }, { ...by, sound: 'wood', why: blockedBy(g, t, s > 0 ? 0.1 : -1.5, s > 0 ? 1.5 : -0.1) || (g.count('sticks') >= 2 ? null : 'Needs two bundles of sticks'), note: 'That side becomes the wall. Turn it to the wind' });
    else if (t.ribs < 2) job('Fill in more sticks, close together', 4 * sk, 3.4, () => { g.take('sticks', 2); t.ribs++; learn(0.1); g.say('That’ll hold boughs.'); }, { ...by, sound: 'wood', why: g.count('sticks') >= 2 ? null : 'Needs two bundles of sticks' });
    else if (t.thatch < 8) job(`Thatch it with boughs, from the ground up (${t.thatch} of 8)`, 3.5 * sk, 3.2, () => { const x = g.take('boughs'); t.thatch++; t.thatchWet = ((t.thatchWet || 0) * (t.thatch - 1) + x.wet * 0.5) / t.thatch; learn(0.07); t.settled = 0; if (t.thatch === 8) { g.say(t.stood ? THINK.patched : THINK.thatchDone, 'good'); g.first('roof', ''); if (!t.stood) g.cheer('shelter', 8); t.stood = true; } }, { ...by, rep: 'thatch', why: g.has('boughs') ? null : 'Needs boughs. A spruce has plenty' });
    if (t.ribs > 1 && t.thatch >= 4 && (t.moss || 0) < COAT) job(`Pack moss over the boughs (${t.moss || 0} of ${COAT})`, 4 * sk, 3.4, () => { g.take('debris'); t.moss = (t.moss || 0) + 1; t.mossWorn = 0; learn(0.06); if (t.moss === COAT) g.say(THINK.mossed, 'good'); }, { ...by, rep: 'moss', why: g.has('debris') ? null : 'Needs moss, raked up from the ground', note: 'Rain runs down over it, and it keeps the boughs from blowing off' });
    if ((t.moss || 0) >= 2 && (t.mud || 0) < COAT) job(`Smear mud over the moss (${t.mud || 0} of ${COAT})`, 4 * sk, 3.6, () => { g.take('mud'); t.mud = (t.mud || 0) + 1; t.mudWorn = 0; learn(0.06); if (t.mud === COAT) { g.say(THINK.mudded, 'good'); g.cheer('daub', 4); } }, { ...by, rep: 'daub', sound: 'dig', why: frozenGround(g) > 0.6 ? 'It would freeze before it stuck' : g.has('mud') ? null : 'Needs wet mud. The bank of a stream has plenty', note: 'Seals the last gaps. Rain slowly washes it off again' });
  }
  if (t.type === 'tarp') {
    clothEntries(g, t, at, job); rainEntries(g, t, job, by);
    if (!t.side) for (const s of [1, -1]) job(`Peg the ${sideName(t, s)} side down to the ground`, 1.5, 2.4, () => { t.side = s; g.touch(t); }, { ...by, why: blockedBy(g, t, s > 0 ? 0.1 : -1.5, s > 0 ? 1.5 : -0.1), note: 'Stops far more wind from that side. Less room to stand' });
    if (t.side) job('Lift the side and stretch it out flat', 1.5, 2.4, () => { t.side = 0; g.touch(t); }, by);
  }
  if (t.type === 'bed' && t.logs && t.slats < 2) job(`Lay sticks across the logs (${t.slats} of 2)`, 2, 3, () => { g.take('sticks'); t.slats++; learn(0.05); if (t.slats === 2) g.say(THINK.raisedDone, 'good'); }, { ...by, rep: 'slats', sound: 'wood', why: g.has('sticks') ? null : 'Needs a bundle of sticks' });
  else if (t.bed < 4 && (t.type !== 'hut' || t.ribs > 0) && (t.type !== 'leanto' || t.ribs > 1)) job(`Lay down boughs for a bed (${t.bed} of 4)`, 0.8, 2.9, () => { const x = g.take('boughs'); t.bed++; t.bedWet = ((t.bedWet || 0) * (t.bed - 1) + x.wet * 0.5) / t.bed; learn(0.05); if (t.bed === 4) g.say(THINK.bedDone); }, { ...by, rep: 'bed', why: g.has('boughs') ? null : 'Needs boughs. A spruce has plenty' });
  if (t.type === 'bed') tieEntries(g, e, null);
  if (isRoof(t)) e.push(takeDown(g, t, at));
  if (t.type === 'bed') job(t.logs ? 'Take the bed apart' : 'Pick the boughs up again', 1.5, 3, () => { g.removeThing(t); const put = (id, n, wet) => { if (n) g.drop(id, n, wet, undefined, t.x, t.z); }; put('boughs', t.bed, t.bedWet || 0); put('sticks', t.slats || 0, 0.2); put('round', t.logs || 0, 0.3); }, by);
  if (t.type === 'hut') job('Pull the hut apart', 4, 3.6, () => { g.removeThing(t); const put = (id, n) => { if (n) g.drop(id, n, 0.2, undefined, t.x, t.z); }; put('pole', 1); put('sticks', t.ribs * 2); put('twigs', t.lattice * 2); put('debris', t.debris); put('boughs', t.bed); }, by);

  const ready = t.type === 'hut' ? t.ribs >= 3 : t.type !== 'leanto' || t.ribs > 1;
  sleepEntries(g, e, at, t, ready ? null : 'It’s only a few sticks so far', t.type === 'hut' ? 1.8 : 1.3);
  return { title: { hut: 'Debris hut', bed: t.logs ? 'Raised bed' : 'Bough bed', tarp: 'Tarp shelter', leanto: 'Sloped wall' }[t.type], entries: e, target: t };
}
const bedWords = t => (t.logs && t.slats < 2 ? 'Two logs side by side. They need sticks laid across.' : t.logs ? (t.bed ? 'Up off the ground, and soft enough.' : 'Up off the ground, but bare sticks make a hard bed.') : !t.bed ? 'Nothing between me and the cold ground yet.' : t.bed < 3 ? 'A thin bed. I’ll feel the ground.' : 'A deep bed of boughs.') + ((t.bedWet || 0) > 0.4 ? ' It’s damp.' : '');
const tarpWords = (t, g) => `${t.side ? `Pegged down on the ${sideName(t, t.side)} side. Wind from there goes over me, but it gets in everywhere else.` : 'High and open. It keeps the rain off, and lets the wind straight through.'} ${clothWords(g, t)} ${bedWords(t)}`.replace(/ +/g, ' ');
const coatWords = t => (t.mud >= COAT ? ' Mud over moss, right to the top. Hardly a drop gets through.' : t.mud ? (t.mud < 3 && t.mudWorn !== undefined && t.moss >= COAT ? ' There’s mud on the lower part. The rest is bare moss.' : ' The mud is thin in places.') : t.moss >= COAT ? ' The moss on top sheds the rain.' : t.moss ? ' Some of it has moss packed over it.' : '');
function leantoWords(t) {
  if (!t.ribs) return 'Only a ridgepole so far. It needs big sticks leaned down one side.';
  if (t.ribs < 2) return `Sticks down the ${sideName(t, t.side)} side, but too few to hold boughs.`;
  return `${t.thatch < 1 ? 'Bare sticks. Nothing to stop the rain yet.' : t.thatch < 5 ? 'I can see sky between the boughs. Rain would drip through.' : t.thatch < 8 ? 'Getting tight. A light rain would run off.' : 'Thick all the way up.'}${coatWords(t)} The wall is on the ${sideName(t, t.side)} side. A fire along the open side would warm it. ${(t.thatchWet || 0) > 0.4 ? 'The boughs are heavy with rain. ' : ''}${bedWords(t)}`;
}
function hutWords(g, t) {
  const s = [];
  if (t.ribs < 3) s.push('The ridgepole is solid. It needs ribs along both sides.');
  else if (!t.lattice) s.push('The ribs hold. Without brush across them, the debris will slide through.');
  if (t.ribs >= 3) s.push(t.debris === 0 ? 'Open to the wind.' : t.debris < 4 ? 'I can see daylight through it. Rain would get in.' : t.debris < 7 ? (t.stood ? 'It has packed down and gone thin in places. Another armful or two would put it right.' : 'Getting thick. It would keep off a shower.') : 'Thick enough to be warm.');
  if (t.debris >= 4 && !t.door) s.push('The doorway lets a draft in.');
  s.push(bedWords(t));
  if ((t.debrisWet || 0) > 0.4) s.push((t.debrisWet || 0) > 0.6 ? 'It’s soaked right through, and starting to drip inside.' : 'The debris is soaking up rain.');
  return s.join(' ');
}

function sleepEntries(g, e, at, place, why, reach, group) {
  const fire = g.nearestFire(at.x, at.z, 4.5), b = g.body;
  const go = mode => () => { g.lieDown(place); g.sleep(mode); };
  const w = why || wideAwake(g);
  if (fire && isLit(fire.fire)) e.push({ label: 'Sleep, getting up to feed the fire', time: 0, at, reach, why: w, done: go({ fire: true }), note: 'Warm, but broken sleep. It burns the wood stacked by it' });
  const from = e.length - (fire && isLit(fire.fire) ? 1 : 0);
  e.push({ label: 'Sleep', time: 0, at, reach, why: w, done: go({}), note: fire && isLit(fire.fire) ? `The fire is left to itself. ${lastWords(fire.fire)}` : 'Until morning, if nothing wakes me' });
  if (!(place && place.type === 'hut') && (g.has('debris') || g.has('boughs'))) e.push({ label: 'Rake it over me and sleep', time: 0, at, reach, why: w, done: () => { g.lieDown(place || { type: 'ground', x: g.p.x, z: g.p.z }, true); g.sleep({}); }, note: 'Moss, leaves and boughs from beside me, for a rough blanket. More is warmer' });
  e.push({ label: place && place.type === 'hut' ? 'Crawl in and rest' : place ? 'Lie down and rest' : 'Lie down here', time: 0, at, reach, why, done: () => { g.lieDown(place || { type: 'ground', x: g.p.x, z: g.p.z }); } });
  if (group) for (const q of e.slice(from)) q.in = group;
}

export function sit(g, fire) {
  g.sitting = true;
  if (fire) g.p.dir = Math.atan2(fire.x - g.p.x, fire.z - g.p.z);
  g.emit('pose');
}

// ---------- open ground, water, and oneself ----------
// One drink is as much as he wants, not a mouthful: down to the bottom of the pot if he is that dry. Broth and tea go down slower.
const swallow = (g, s) => Math.min(s.water, holdsFood(s) ? 1 : s.brew && s.brew.kind !== 'sap' ? 0.5 : Math.max(0.25, g.body.thirst));
// Out of a pot, a bottle or a bowl, whether he holds it or it stands on the ground beside him.
function drinkFrom(g, s) {
  if (!(s.water > 0.02)) return;
  const b = g.body, n = swallow(g, s); sip(g, s, n); s.water -= n; b.thirst = Math.max(0, b.thirst - n);
  if (!s.clean && rnd() < (s.foul ? s.foul * 0.6 : 0.008) * n / 0.5) g.infect(0.4 + rnd() * 0.6, 'water');
  if (s.brew && s.water < 0.02) { s.water = 0; delete s.brew; }
  g.emit('pack');
}
const drinkWhy = (g, s) => (!(s.water > 0.02) ? 'It’s empty' : holdsFood(s) && g.body.gut > 1600 ? 'Too full to eat more' : null);
const inIt = s => (s.brew ? s.brew.name + (s.brew.sour ? ', gone sour' : '') : s.clean ? 'Boiled' : 'Not boiled');
const drinkWord = s => (!holdsFood(s) ? 'Drink' : `${/broth/.test(s.brew.name) ? 'Drink' : 'Eat'} the ${s.brew.name}`);
const drinkLine = (g, s) => [drinkWord(s), 2, () => drinkFrom(g, s), { key: 'soup', uses: [s.id], sound: 'water', why: drinkWhy(g, s), can: () => (g.atHand().includes(s) ? null : 'It isn’t here any more.'), note: `From the ${ITEMS[s.id].name.toLowerCase()}${whereIs(g, s) ? ` ${whereIs(g, s)}` : ''}${s.brew && s.brew.sour ? '. It smells sour' : s.brew && g.t < s.brew.hot ? '. Hot' : ''}` }];
const atStream = b => clamp(b.thirst, 0.9, 2);
function waterSpot(g, x, z) {
  const b = g.world.bank(x, z); if (b < 0.5 || b > 2.4) return null;
  for (let r = 0.4; r < 2.8; r += 0.4) for (let a = 0; a < 6.28; a += 0.52) { const q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (g.world.bank(q.x, q.z) < 0.3) return q; }
  return null;
}
// Everything he carries that belongs on a wood stack, from his arms and the pack.
function stackWood(g, t) {
  for (const s of [...g.pack]) if (isWood(s.id)) { Game.merge(t.items, s.id, s.n, s.wet); s.n = 0; }
  g.tidy(); g.touch(t);
}
function freeSpot(g, x, z) {
  const free = (x, z) => g.world.slope(x, z) <= 0.4 && g.world.bank(x, z) > 0.6 && ![...g.world.near(x, z, 1.1)].some(o => KINDS[o.kind].solid) && !g.thingsNear(x, z, 1.7).some(t => t.type !== 'pile' && t.type !== 'post' && t.type !== 'blaze' && t.type !== 'slab' && !isRoof(t));
  if (free(x, z)) return null;
  for (let r = 0.6; r < 3; r += 0.4) for (let a = 0; a < 6.28; a += 0.52) { const q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (free(q.x, q.z)) return q; }
  return null;
}
function groundMenu(g, spot, near) {
  const w = g.world, at = { x: spot.x, z: spot.z, ...(spot.key ? { rot: spot.rot } : {}) }, bank = w.bank(at.x, at.z), e = [], b = g.body;
  if (bank < 0.5) {
    const ice = lid(g, at.x, at.z), calm = WATERS[stillAt(g, at.x, at.z)], wput = (group, label, time, met, why, done, more = {}) => e.push({ in: group, label, time, met, at, reach: 1.4, why, pose: 'kneel', done, ...more });
    if (ice > 0.022) {                                     // thinner than that breaks under a hand
      e.push({ ...chopJob(g, at, ice), at });
      if (!holeAt(g, at.x, at.z)) e.push(iceEntry(g, at), { label: 'Look at the ice', time: 0.4, met: 1.4, at, reach: 2.2, pose: 'look', done: () => g.say(ice < 0.05 ? THINK.iceThin : ice < 0.1 ? THINK.iceMaybe : THINK.iceSolid) }, { label: 'Walk here', time: 0, at, reach: 0.3, done: () => {} });
      return { title: calm ? `Ice on the ${calm.name.toLowerCase()}` : g.season.ice > 0.07 ? 'Frozen stream' : 'Ice along the bank', entries: e, target: null };
    }
    const wide = { ...at }; Object.assign(at, edgeOf(g, at));           // these are done from the edge
    e.push({ label: calm ? calm.drink : 'Drink from the stream', time: 1, met: 1.5, at, reach: 1.3, pose: 'kneel', sound: 'water', note: calm ? calm.note : 'Cold and clear. Not boiled', done: () => {
      const n = atStream(b); b.thirst = Math.max(0, b.thirst - n);
      if (rnd() < (calm ? calm.risk : 0.013) * n / 0.9) g.infect(0.4 + rnd() * 0.6, 'water');
      g.say(calm ? calm.say() : THINK.streamDrink);
    } });
    for (const s of g.goods()) if (ITEMS[s.id].holds) e.push({ label: `Fill the ${ITEMS[s.id].name.toLowerCase()}`, time: 0.7, met: 1.8, at, reach: 1.3, pose: 'kneel', sound: 'water', why: holdsFood(s) || (s.water > ITEMS[s.id].holds - 0.05 && !s.clean ? 'It’s already full' : null), done: () => { delete s.brew; s.water = ITEMS[s.id].holds; s.clean = false; s.foul = calm ? calm.risk : 0; g.mull('filled', 3, THINK.filled); g.emit('pack'); } });
    e.push({ label: 'Wash hands and face', time: 1, met: 1.6, at, reach: 1.3, pose: 'kneel', sound: 'water', done: () => { g.cheer('wash', 2); g.say(THINK.wash); } });
    e.push(...fordEntries(g, wide)); for (const q of e) if (q.at === at) q.at = { x: at.x, z: at.z }; Object.assign(at, wide);
    streamSoak(g, e, at); trapEntries(g, wput, at, true); foodEntries(g, wput, at, true); seasonEntries(g, wput, at, true);
    return { title: calm ? calm.name : 'Stream', entries: rounds(e, () => groundMenu(g, { x: at.x, z: at.z }, false)), target: null };
  }
  const moved = near && freeSpot(g, at.x, at.z); if (moved) Object.assign(at, moved);
  const close = g.thingsNear(at.x, at.z, 1.7).some(t => t.type !== 'pile' && t.type !== 'post' && t.type !== 'blaze' && t.type !== 'slab' && !isRoof(t)), dig = digPower(g), pole = g.has('pole') ? null : 'Needs a long pole. A young spruce would do';
  const ready = isClear(g, at.x, at.z) ? 0.85 : 1;            // building goes quicker on ground that is already bare
  // What takes squares on the grid is set out with the pointer (see placing.js). Done straight from the menu, it goes to the nearest square that fits.
  const put = (group, label, time, met, why, done, more = {}) => {
    const line = { in: group, label, time: group === 'Build' ? time * ready : time, met, at, reach: 1.2, why, pose: 'kneel', done, ...more };
    if (onGrid(line.key)) {
      const lay = spot.key ? at : fitted(g, line.key, at.x, at.z, g.p.dir); line.lay = true; line.lacks = why; line.why = why || layWhy(g, line.key, lay); line.at = lay; line.reach = Math.max(line.reach, reachOf(line.key));
      const brush = brushUnder(g, line.key, lay); line.time += brushTime(brush); line.done = () => { pullBrush(g, brush); moveOver(g, line.key, lay); done(); };
      if (!spot.key) line.done = () => { const q = groundMenu(g, { ...lay, key: line.key }, false).entries.find(o => o.key === line.key && !o.why); if (q) q.done(); };
    }
    e.push(line);
  };
  // Build
  const under = buried(g, at.x, at.z), white = under.d || 0, hard = 1 + 2 * frozenGround(g), inSnow = t => (under.note ? [t, under.note].filter(Boolean).join('. ') : t);
  put('Build', 'Clear a place for a fire', 2.5, 3.2, (white > 0.08 ? 'On snow it would melt its way down and drown. Clear the snow first' : null), () => { g.addThing({ type: 'fire', x: at.x, z: at.z, fire: newFire() }); g.say(THINK.clearFire); }, { key: 'fire', sound: 'dig', note: 'Then lay tinder on it, such as birch bark' });
  tieEntries(g, e, null, 'Build');
  put('Build', 'Prop up a ridgepole for a debris hut', 10, 4.2, pole, () => { g.take('pole'); g.addThing({ type: 'hut', x: at.x, z: at.z, rot: at.rot ?? g.p.dir, ribs: 0, lattice: 0, debris: 0, debrisWet: 0, bed: 0, bedWet: 0, door: 0 }); g.gain('shelter', 0.1); g.say('One end up, one end on the ground. Just longer than I am.'); }, { key: 'hut', sound: 'wood', reach: 1.4 });
  put('Build', 'Lay a bough bed', 0.8, 2.8, (g.has('boughs') ? null : 'Needs boughs. A spruce has plenty'), () => { const x = g.take('boughs'); const t = g.addThing({ type: 'bed', x: at.x, z: at.z, rot: at.rot ?? g.p.dir, bed: 1, bedWet: x.wet * 0.5 }); layMore(g, t); }, { key: 'bed', sound: 'rustle' });
  put('Build', 'Start a raised bed', 3, 4.4, (g.count('round') >= 2 ? null : 'Needs two log lengths, cut from a felled tree'), () => { g.take('round', 2); const t = g.addThing({ type: 'bed', x: at.x, z: at.z, rot: at.rot ?? g.p.dir, bed: 0, bedWet: 0, logs: 2, slats: 0 }); g.say('Two logs, side by side. Now sticks across them.'); layMore(g, t); }, { key: 'raised', sound: 'wood', note: 'Two logs, sticks across, then boughs. Keeps me off the cold ground' });
  put('Build', 'Set a post', 7 / dig * hard * under.k + 1, 4.4, pole, () => { g.take('pole'); g.addThing({ type: 'post', x: at.x, z: at.z }); g.gain('shelter', 0.05); g.say(THINK.post); }, { key: 'post', sound: 'dig', note: `Something to tie to where no tree stands. ${digWith(g)}` });
  put('Build', 'Set a post with a fork at the top', 8 / dig * hard * under.k + 1, 4.4, pole || (g.edge() ? null : 'Needs something with an edge, to cut it above the fork'), () => { g.take('pole'); g.addThing({ type: 'post', fork: 1, x: at.x, z: at.z }); g.gain('shelter', 0.05); g.say(THINK.forkPost); }, { key: 'forkpost', sound: 'dig', note: `Cut where the trunk splits in two. A ridgepole lies in it, and runs to a tree or another post no more than a pole’s length away. ${digWith(g)}` });
  put('Build', 'Set a log here for a seat', 0.8, 4, (g.has('round') ? null : 'Needs a log length, cut from a felled tree'), () => { const x = g.take('round'); g.addThing({ type: 'stump', seat: true, kind: 'snag', x: at.x, z: at.z, scale: 1.15, wet: x.wet }); g.say('Better than the wet moss.'); }, { key: 'seat', sound: 'wood' });
  put('Build', 'Stack a cairn', 3, 3.4, (g.count('stone') >= 5 ? null : 'Needs five stones'), () => { g.take('stone', 5); g.addThing({ type: 'cairn', x: at.x, z: at.z }); g.say(THINK.cairn); }, { key: 'cairn', sound: 'stone', note: 'A pile that marks the way back' });
  put('Build', 'Start a wood pile', 1, 3, g.pack.some(q => isWood(q.id)) ? null : 'I need some wood in hand to start it: sticks, logs or poles', () => { const t = g.addThing({ type: 'pile', stack: true, x: at.x, z: at.z, rot: at.rot ?? 0, items: [] }); stackWood(g, t); g.say(THINK.stack); }, { key: 'stack', sound: 'wood', note: 'Keeps wood in one tidy place. Wood put down near it goes on it' });
  for (const [style, name, note, more] of [['stack', 'Stacked log wall', 'Logs laid between thin stakes, one at a time. Stop at any height'], ['pole', 'Pole wall', 'Poles set close, side by side'], ['brush', 'Brush wall', 'Quick. Sticks woven together and hung with boughs'], ['stack', 'Low log wall', 'Waist high. Shelters a fire, or me when I sit, and I can see over it', { low: true }], ['brush', 'Low brush wall', 'The same, quicker, and more wind gets through', { low: true }], ['stack', 'Log wall with a window', 'A framed gap at eye height. Something can hang over it', { gap: true }], ['pole', 'Pole wall with a window', 'A framed gap at eye height. Something can hang over it', { gap: true }], ['pole', 'Doorway', 'Two posts, a lintel and a door of split poles', { door: true }]]) e.push({ in: 'A wall, piece by piece', label: name, time: 0, at, instant: true, done: () => g.emit('piece', { style, ...more, at }), note });
  e.push(...roofEntries(g, at, 'A roof, square by square'));
  for (const k in STYLES) if (!STYLES[k].single) e.push({ in: 'Walls and a roof', label: `Lay out a ${STYLES[k].name.toLowerCase()}`, time: 0, at, instant: true, done: () => g.emit('plan', { style: k, at }), note: { brush: 'Quick, from sticks and boughs. Keeps off wind and rain, and some animals', pole: 'Poles set side by side. Keeps food safe from nearly everything', log: 'Days of work, and a great many logs. The warmest there is' }[k] });
  carvingLine(g, put, at);
  for (const k of LODGE_MENU) put('Walls and a roof', `Start ${k === 'aframe' ? 'an A-frame' : 'a ' + LODGES[k].name.toLowerCase()}`, 1, 3, k === 'snowhut' && g.season.snow < 0.12 ? 'Needs deep snow' : null, () => { g.addThing({ type: 'lodge', kind: k, x: at.x, z: at.z, rot: at.rot ?? 0, done: 0 }); g.say(THINK.shape); }, { key: k, sound: 'wood', note: LODGES[k].note });
  put('Build', 'Start a raised cache for food', 1, 3, null, () => { g.addThing({ type: 'store', kind: 'cache', x: at.x, z: at.z, rot: at.rot ?? 0, done: 0, items: [] }); g.say(THINK.shape); }, { key: 'cache', sound: 'wood', note: LODGES.cache.note });
  clearEntries(g, put, at);
  // Dig
  put('Dig', 'Dig a hole', 7 / dig * hard * under.k, 4.8, null, () => { const t = g.addThing({ type: 'pit', x: at.x, z: at.z, depth: 0 }); dug(g, t); }, { key: 'pit', sound: 'dig', note: `For a fire pit, a firm post, or water, near the stream or in low, wet ground. ${hard > 1.5 ? 'The ground is frozen hard. ' : ''}${digWith(g)}` });
  // Trap
  trapEntries(g, put, at, false); foodEntries(g, put, at, false); seasonEntries(g, put, at, false); beastEntries(g, put, at);
  // Gather
  const forest = 1 - w.open(at.x, at.z);
  put('Gather', 'Rake up moss and leaves', 1.6 * under.k * (1 + frozenGround(g) * 0.6), 3.6, mossAt(g, at.x, at.z) < 1 || isClear(g, at.x, at.z) ? 'Raked bare already. Try a few steps away' : null, () => g.give('debris', rakeMoss(g, at.x, at.z, 2), clamp(g.fuel.fine * 0.9 + (forest > 0.5 ? 0 : 0.05), 0.05, 1)), { rep: 'rake', sound: 'rustle', note: inSnow('Thick cover for a debris hut') });
  if (bank < 5) put('Gather', 'Dig up wet mud', 3 / Math.sqrt(dig) * under.k, 4, frozenGround(g) > 0.6 ? 'The bank is frozen hard' : spent(g, at.x, at.z, 'mud') >= 24 ? 'Dug down to gravel here. Try along the bank' : null, () => { spend(g, at.x, at.z, 'mud', 2); g.give('mud', 2, 1); g.mull('mud', 3, THINK.mud); }, { rep: 'mud', sound: 'dig', note: inSnow('Two armfuls. Sticky enough to seal a sloped wall') });
  searchEntries(g, put, at, bank, forest); waterEntries(g, put, at);
  // Rest and look
  e.push({ in: 'Rest', label: 'Sit a while', time: 0, at, reach: 1, done: () => sit(g) });
  if (!close) sleepEntries(g, e, at, null, null, 1, 'Rest');
  e.push({ label: 'Look over this spot', time: 0.6, met: 1.5, at, reach: 1.2, pose: 'look', note: 'Wind, water and what might fall on me', done: () => g.say(spotWords(g, at)) });
  e.push(lookEntry(g, at));
  e.push({ label: 'Feel the wind', time: 0.15, met: 1.3, at, reach: 0.6, pose: 'look', note: 'Where it comes from, and what stops it here', done: () => g.say(windWords(g)) });
  e.push({ label: 'Check the sky', time: 0.4, met: 1.3, at: null, pose: 'look', note: 'The time of day, the weather to come, and which way is north', done: () => { g.say(g.weather.clock(g.t, b.skills.weather)); g.say(g.weather.read(g.t, b.skills.weather, is(g, 'forager') ? 1.5 : 1)); skyHelp(g); if (g.t - (b.skyAt ?? -1e9) > 90) { b.skyAt = g.t; g.gain('weather', 0.12); } } });
  const lit = g.weather.lights(g.t).level; if (lit > 0.14 && g.env.roof.rain < 0.55) e.push({ label: 'Watch the northern lights', time: 15, met: 1.3, at: null, pose: 'look', sky: true, darkOk: true, note: lit > 0.45 ? 'The whole sky is moving. Cold work, standing still' : 'A quiet green band. Cold work, standing still', tick: dt => g.cheer('lights', dt * 0.5 * lit), done: () => g.say(lit > 0.45 ? THINK.lightsBig : THINK.lightsSmall, 'good') });
  viewEntries(g, put, at);
  if (!g.bag) e.push({ label: 'Set my pack down here', time: 0.4, met: 2.4, at, reach: 0.9, pose: 'kneel', sound: 'rustle', note: 'Lighter without it, but what is inside stays here', done: () => g.setPackDown(at.x, at.z) });
  e.push({ in: 'Look around', label: 'Walk here', time: 0, at, reach: 0.3, done: () => {} });
  shelve(e);
  return { title: 'Ground', entries: rounds(e, () => groundMenu(g, { x: at.x, z: at.z }, near)), target: null };
}
// The ground offers a great deal, so it is kept on a few shelves, always in the same order.
const SHELVES = ['Gather', 'Fire and camp', 'Shelter', 'Walls and roofs', 'Hunt and trap', 'Clear and dig', 'Snow', 'Look around', 'Rest'];
const SHELF = { Build: 'Fire and camp', 'A wall, piece by piece': 'Walls and roofs', 'A roof, square by square': 'Walls and roofs', 'Walls and a roof': 'Shelter', Trap: 'Hunt and trap', Hunt: 'Hunt and trap', Clear: 'Clear and dig', Dig: 'Clear and dig', Look: 'Look around' };
const POSTS = new Set(['post', 'forkpost']), ROOFED = /^String up the tarp|ridgepole/;
function shelve(e) {
  for (const q of e) q.in = POSTS.has(q.key) ? 'Walls and roofs' : ROOFED.test(q.label) ? 'Shelter' : /^(Look over this spot|Look and listen for water|Feel the wind|Check the sky|Watch the northern lights|Walk here)$/.test(q.label) ? 'Look around' : /^Set my pack down/.test(q.label) ? 'Rest' : SHELF[q.in] || q.in;
  const at = q => { const i = SHELVES.indexOf(q.in); return i < 0 ? SHELVES.length : i; };
  e.sort((a, b) => at(a) - at(b));
}
// After the first of several layers, carry straight on with the next.
function layMore(g, t) { const m = thingMenu(g, t), n = m && m.entries.find(q => (q.rep === 'bed' || q.rep === 'slats') && !q.why); if (n) g.queue.unshift(n); }

// Searching a patch of ground, about seven paces across. Each patch holds only so much.
// What turns up among ordinary stones: chances of chert, slate and sandstone.
function toolStone(g, [chert, slate, sand]) {
  const got = [];
  if (rnd() < chert) { g.give('chert', 1, 0); got.push('chert, smooth as wax'); }
  if (rnd() < slate) { g.give('slate', 1, 0); got.push('a flat piece of slate'); }
  if (rnd() < sand && !g.has('sandstone')) { g.give('sandstone', 1, 0); got.push('a gritty lump of sandstone'); }
  if (!got.length) return g.say(THINK.noStone);
  const t = got.length > 1 ? `${got.slice(0, -1).join(', ')} and ${got.at(-1)}` : got[0];
  g.say(`${t[0].toUpperCase()}${t.slice(1)}. I can use that.`, 'good');
}
function searchEntries(g, put, at, bank, forest) {
  const cell = `${Math.floor(at.x / 7)},${Math.floor(at.z / 7)}`, found = g.stats.found || (g.stats.found = {}), been = found[cell] || {}, hid = buried(g, at.x, at.z);
  const look = (what, label, note, most, done, time = 2.2) => put('Gather', label, time * hid.k, 2.6, (been[what] || 0) >= most ? 'I have been over this patch. Try a few steps away' : null, () => { (found[cell] || (found[cell] = {}))[what] = (been[what] || 0) + 1; done(); }, { rep: 'look ' + what, note: hid.note ? `${note}. ${hid.note}` : note, sound: 'rustle', pose: 'kneel' });
  const near = bank < 9;
  if (forest < 0.75) look('grass', 'Gather dry grass', 'Tinder. It flares up fast and is gone', 5, () => g.give('grass', 2, g.looseWet('tinder')), 1.6);
  look('rocks', 'Look for rocks', near ? 'Plenty this close to the stream, though they may be wet inside' : 'Under the moss, or where a tree tipped over. More near the stream', near ? 4 : 2, () => {
    const n = near ? 2 + (rnd() < 0.5) : rnd() < 0.35 ? 0 : 1 + (rnd() < 0.4);
    if (!n) return g.say(THINK.noRock);
    g.give('stone', n, near ? 0.7 : 0); g.say(n > 1 ? `${n === 2 ? 'Two' : 'Three'} good ones.` : 'One, about the size of my two fists.');
  });
  forageEntries(g, look, at, bank, forest, been);
  if (near) look('tool', 'Look for tool stone', 'The stream sorts it out of the hills: chert, slate, sandstone', 3, () => toolStone(g, [0.45, 0.45, 0.4]));
  if (forest > 0.25) look('wood', 'Look for dry sticks', 'Dead branches that have come down', 2, () => {
    if (rnd() < 0.2) return g.say(THINK.rotten);
    if (rnd() < 0.5) g.give('sticks', 1, g.looseWet('sticks', 0.1)); g.give('twigs', 1, g.looseWet('twigs', 0.1));
  });
}

function spotWords(g, at) {
  const w = g.world, s = [], still = w.windShelter(at.x, at.z), bank = w.bank(at.x, at.z);
  s.push(still < 0.3 ? 'Wide open. The grass is all bent one way, and any wind will find me here.' : still < 0.6 ? 'Some shelter from the trees.' : 'Still air. The spruce keep the wind off.');
  if (w.canopy(at.x, at.z) > 0.4) s.push('Branches overhead would catch some rain, and maybe sparks.');
  if (bank < 5) s.push('Close to the water. Damp, cold air will settle here at night.');
  else if (bank < 40) s.push('Water is a short walk away.');
  if (w.slope(at.x, at.z) > 0.25) s.push('It slopes. I’d roll all night.');
  for (const o of w.near(at.x, at.z, 9)) if (o.kind === 'snag' && g.body.skills.shelter >= 3) { s.push('That dead tree is close enough to land on me.'); break; }
  if (w.height(at.x, at.z) < 0.6 && bank < 14) s.push('Low ground. A flood would reach it.');
  return s.join(' ');
}

// ---------- things to make by hand ----------
// Everything that can be made here, and what each one still needs. Materials can be carried or lying beside me.
export function makeEntries(g) {
  const e = [], b = g.body, edge = g.edge() ? null : 'Needs a cutting edge';
  const make = (label, time, met, uses, needs, done, more = {}) => e.push({ in: 'Make', uses, label, time: time * (1.15 - b.skills.carving * 0.04) * (is(g, 'crafter') ? 0.8 : 1), met, at: null, pose: 'kneel', sound: 'carve', why: more.bare ? needs() : edge || needs(), can: () => needs(), done, ...more });
  const wood = () => (g.has('split') ? 'split' : g.has('sticks') ? 'sticks' : null), need = (id, what) => () => (g.has(id) ? null : what);
  make('Digging stick', 5, 2, ['sticks', 'pole'], () => (g.has('sticks') || g.has('pole') ? null : 'Needs a bundle of sticks or a long pole'), () => { g.take(g.has('sticks') ? 'sticks' : 'pole'); g.give('digstick', 1, 0.1); g.gain('carving', 0.08); g.say(THINK.digstick); }, { note: 'For holes, posts and roots', why: g.has('digstick') ? 'I have one' : undefined });
  make('Wooden shovel', 16, 2.2, ['split'], need('split', 'Needs a piece of split wood. Split a log for it'), () => { g.take('split'); g.give('shovel', 1, 0.1); g.gain('carving', 0.25); g.say(THINK.shovel, 'good'); }, { note: 'Digs nearly three times as fast as bare hands' });
  make('Feather sticks', 3, 2, ['split', 'sticks'], () => (wood() ? null : 'Needs split wood or sticks'), () => { const x = g.take(wood()); g.give('curls', 3, clamp(x.wet * 0.7, 0.03, 1)); g.gain('carving', 0.08); }, { note: 'Tinder from the dry heart of the wood' });
  const hands = { bare: true };
  const knots = 1.12 - b.skills.knots * 0.05;
  make('Bark cord', 5 * knots, 1.7, ['strips'], () => (g.count('strips') >= 2 ? null : 'Needs two willow bark strips. Willow grows by the stream'), () => { const x = g.take('strips', 2); g.give('cord', 1, x.wet); g.mull('cord', 2, THINK.cordMade); g.gain('knots', 0.15); }, { ...hands, rep: 'barkcord', note: 'Two strands, twisted against each other' });
  make('Stone flakes', 3, 2.4, ['chert', 'stone'], () => (!g.has('chert') ? 'Needs chert. Look in the gravel by the stream' : !g.has('stone') ? 'Needs a hard stone to strike with' : null), () => { g.take('chert'); g.give('flake', 3); g.gain('carving', 0.1); g.say(THINK.flakes, 'good'); g.cutHand(0.05, 'A flake bites my thumb.'); }, { ...hands, sound: 'stone', note: 'Struck off with a hard stone, which I keep' });
  make('Stone knife', 10, 1.8, ['flake'], () => (!g.has('flake') ? 'Needs a stone flake' : !g.has('sticks') ? 'Needs a bundle of sticks for the handle' : !g.has('cord') ? 'Needs cord. Willow bark or spruce roots will do' : null), () => { g.take('flake'); g.take('sticks'); g.take('cord'); g.give('stoneknife', 1); g.gain('carving', 0.25); g.say(THINK.stoneknife, 'good'); }, { ...hands, note: 'Lasts, where a loose flake snaps' });
  make('Slate knife', 25, 2, ['slate', 'sandstone'], () => (!g.has('slate') ? 'Needs slate. Look in the gravel by the stream' : !g.has('sandstone') ? 'Needs sandstone to grind it on' : null), () => { g.take('slate'); g.give('slateknife', 1); g.gain('carving', 0.3); g.say(THINK.slateknife, 'good'); }, { ...hands, sound: 'stone', note: 'Slow grinding. Can be sharpened again and again' });
  make('Stone hatchet', 40, 2.6, ['stone', 'sandstone'], () => (!g.has('stone') ? 'Needs a hard stone' : !g.has('sandstone') ? 'Needs sandstone to grind it on' : !g.has('sticks') ? 'Needs a bundle of sticks for the handle' : g.count('cord') < 2 ? 'Needs two lengths of cord' : null), () => { g.take('stone'); g.take('sticks'); g.take('cord', 2); g.give('hatchet', 1); g.gain('carving', 0.5); g.say(THINK.hatchet, 'good'); }, { store: b, sound: 'stone', note: 'Slow, but it fells and splits. Stop and return any time' });
  make('Root cord', 6 * knots, 1.7, ['roots'], need('roots', 'Needs spruce roots. Dig them up beside a spruce'), () => { const x = g.take('roots'); g.give('cord', 1, x.wet); g.mull('cord', 2, THINK.cordMade); g.gain('knots', 0.15); }, { bare: true, rep: 'cord', note: 'Split and twisted. For lashing' });
  navMakes(g, make);
  make('Bark container', 6, 1.8, ['bark'], () => (g.count('bark') >= 2 ? null : 'Needs two pieces of birch bark. Peel them from a birch'), () => { g.take('bark', 2); foldPot(g); }, { note: 'Carries water, and hot stones boil it' });
  if (!g.has('bowdrill')) make('Bow drill set', 25, 2.2, ['cord', 'sticks'], () => (!g.has('cord') ? 'Needs cord. Willow bark or spruce roots will do' : !g.has('sticks') ? 'Needs a bundle of sticks' : null), () => { const x = g.take('sticks'); g.take('cord'); g.give('bowdrill', 1, x.wet); g.gain('carving', 0.3); }, { note: 'Makes fire without a ferro rod, with patience' });
  huntCrafts(g, make);
  make('Small carved figure', 45, 1.8, ['split', 'sticks'], () => (wood() ? null : 'Needs split wood or sticks'), () => { g.take(wood()); g.give('figure', 1); g.cheer('carving', 13); b.fear = Math.max(0, b.fear - 15); g.gain('carving', 0.5); g.first('craft', THINK.figure); }, { store: b, note: 'Passes the evening. Stop and return any time', tick: dt => { g.cheer('carving', dt * 0.06); b.fear = Math.max(0, b.fear - dt * 0.15); } });
  eveningMakes(g, make, e);
  gearMakes(g, make);
  for (const q of e) if (!q.bare) { const done = q.done; q.done = () => { done(); wearFlake(g); }; }
  // Thrifty hands: some of the cord is left over.
  if (is(g, 'crafter')) for (const q of e) { const done = q.done; q.done = () => { const had = g.count('cord'); done(); const n = had - g.count('cord'); if (n > 0 && (n > 1 || rnd() < 0.4)) { g.give('cord', 1); g.mull('k_cord', 8, THINK.savedCord); } }; }
  for (const q of e) { if (q.why === undefined) q.why = edge || q.can(); if (q.rep) q.again = () => makeEntries(g).find(n => n.rep === q.rep && !n.why) || null; }
  return e;
}

// Everything else this could do: jobs waiting on things close by, and whatever can be built with it.
const FEEDS = { ribs: ['sticks'], weave: ['twigs'], pile: ['debris'], cover: ['boughs'], thatch: ['boughs'], moss: ['debris'], daub: ['mud'], bed: ['boughs'], slats: ['sticks'] };
function usesFor(g, id, e, group = 'Use it for') {
  const seen = new Set();
  for (const t of g.things) if (t.type !== 'pile' && t.type !== 'pack' && Math.hypot(t.x - g.p.x, t.z - g.p.z) < 12) {
    const m = thingMenu(g, t); if (!m) continue;
    for (const q of m.entries) if ((q.uses || FEEDS[q.rep] || []).includes(id) && !seen.has(q.label)) { seen.add(q.label); e.push({ ...q, in: group, note: [`The ${m.title.toLowerCase()} close by`, q.note].filter(Boolean).join('. ') }); }
  }
  for (const r of RECIPES) if (!r.make && (id in r.needs || (r.later && id in r.later))) e.push({ in: group, label: r.name, time: 0, instant: true, why: missing(g, r), note: r.text, done: () => g.emit('build', r) });
  gearUses(g, id, e, group, menuFor);
}

// Soup is not to be thinned with raw water, or poured into something else that is in the way.
const mixes = (s, o) => (!(o.water > 0.02) ? null : (holdsFood(s) || holdsFood(o)) && !(s.clean && o.clean) ? 'The raw water would spoil the soup' : s.brew && o.brew && s.brew.kind !== o.brew.kind ? `There’s ${o.brew.name} in it already` : null);

// ---------- items in hand ----------
export function itemMenu(g, s) {
  const it = ITEMS[s.id], e = [], b = g.body, name = it.name.toLowerCase(); if (s.id === 'map') mapItem(g, s, e);
  const dig = stowed(s).dig;
  const use = (label, time, met, done, more = {}) => e.push({ label, time: time + dig, met, at: null, pose: 'kneel', can: () => (g.goods().includes(s) ? null : 'It isn’t at hand.'), done, ...more });
  e.push({ label: 'Inspect', time: 0, at: null, instant: true, done: () => g.say([describe(s, b.skills.fire), describeCraft(s)].filter(Boolean).join(' ')) });
  eveningItem(g, s, e);
  if (s.id === 'aid') { const c = careEntries(g).filter(q => (q.uses || []).includes('aid')); e.push(...c); if (!c.length) e.push({ label: 'Treat a wound', why: 'Nothing needs it. Good' }); }
  if (s.id !== 'boots' && ownCloth(s.id)) e.push(dressEntry(g, s.id)); else if (s.id === 'boots') e.push(bootEntry(g));
  if (WEAR[s.id]) e.push(...wearEntries(g, s.id).filter(q => /^Put on/.test(q.label)));
  if (it.kill) use('Clean the kill', 4, 2.4, () => { const x = g.take(s.id, 1, s); if (x.n) { wearFlake(g); g.give(it.kill[0], it.kill[1], 0, aging(x)); g.say(THINK.cleaned); cleaned(g, s.id); } }, { why: g.edge() ? null : 'Needs a cutting edge', sound: 'carve' });
  if (it.raw && cookHint(g)) e.push(cookHint(g));
  if (it.kcal) use(it.raw ? 'Eat it raw' : 'Eat', 1, 1.3, () => { const x = g.take(s.id, 1, s); if (x.n) { if (it.raw && rnd() < 0.2) g.infect(0.35 + rnd() * 0.5, 'food'); const good = bite(g, s.id, x); b.gut += good; b.eaten += good; b.thirst = Math.max(0, b.thirst - (it.water || 0)); g.cheer(/^cook/.test(s.id) ? 'hot food' : 'food', /^cook/.test(s.id) ? 4 + tableware(g) : 1.5); if (b.gut > 1400) g.say(THINK.tooFull); } }, { sound: 'eat', note: it.raw ? 'It could make me sick' : '', why: b.gut > 1600 ? 'Too full to eat more' : PLANTS[s.id] ? sore(g) : null });
  if (it.holds) {
    use(drinkWord(s), holdsFood(s) ? 2 : 0.5, 1.2, () => drinkFrom(g, s), { why: drinkWhy(g, s), sound: 'water', note: s.water > 0.02 ? inIt(s) : '' });
    if (s.water > 0.02) for (const o of g.goods()) if (o !== s && ITEMS[o.id].holds) {
      const room = ITEMS[o.id].holds - o.water, raw = !s.clean && o.clean && o.water > 0.02;
      use(`Pour it into the ${ITEMS[o.id].name.toLowerCase()}`, 0.5, 1.3, () => { const n = Math.min(s.water, ITEMS[o.id].holds - o.water); pourBrew(s, o, n); o.clean = s.clean && (o.clean || o.water < 0.02); o.water += n; s.water -= n; if (s.water < 0.01) s.water = 0; g.emit('pack'); }, { why: room < 0.03 ? 'It’s already full' : mixes(s, o), sound: 'water', note: raw ? 'It would spoil the boiled water in there' : '' });
    }
    if (s.water > 0) e.push({ label: holdsFood(s) ? `Pour the ${s.brew.name} away` : 'Pour it out', time: 0, instant: true, done: () => { s.water = 0; delete s.brew; g.emit('pack'); } });
  }
  if (s.id === 'round') splitJob(g, e, s, () => g.tidy(), (n, wet) => g.drop('split', n, wet), null, null);
  for (const q of makeEntries(g)) if (q.uses.includes(s.id) || (it.edge && !q.bare)) e.push(q);
  usesFor(g, s.id, e);
  if (SHARPENS.has(s.id)) use('Sharpen the edge', g.has('whetstone') || g.has('sandstone') ? 3 : 5, 2, () => { if (!g.has('whetstone') && !g.has('sandstone')) g.take('stone'); s.dull = 0; g.say(s.id === 'hatchet' ? 'As keen as stone gets.' : 'It shaves the hair off my arm again.'); }, { why: g.has('whetstone') || g.has('sandstone') || g.has('stone') ? null : 'Needs a stone, best of all sandstone or a whetstone', sound: 'strike' });
  if (s.id === 'tarp' || s.id === 'pole' || s.id === 'cord') tieEntries(g, e, null);
  if (s.id === 'lamp') e.push({ label: g.lampOn ? 'Switch it off' : 'Switch it on', time: 0, instant: true, done: () => { g.lampOn = !g.lampOn; g.emit('pose'); } });
  const dropN = n => () => { const k = Math.min(n, s.n), wet = s.wet; if (!g.goods().includes(s)) return; s.n -= k; g.drop(s.id, k, wet, single(s.id) ? bare(s) : aging(s)); g.tidy(); };
  for (const [k, label] of [['belt', 'Hang it on my belt'], ['pockets', 'Put it in my pocket'], ['bag', 'Put it in the bag']]) if (k !== s.in && allowed(k, s.id) && (k !== 'bag' || !g.bag || g.bagNear()) && roomFor(k === 'bag' && g.bag ? g.bagNear().items : g.pack, k, s))
    e.push({ label, time: 0, instant: true, done: () => { const no = g.move(s, k); if (no) g.say(`${no}.`); } });
  e.push({ label: s.n > 1 ? `Put down all ${s.n}` : 'Put it down', time: 0, instant: true, done: dropN(99) });
  const every = g.goods().filter(o => o.id === s.id), total = every.reduce((n, o) => n + o.n, 0);
  if (every.length > 1) e.push({ label: `Put down every one I have (${total})`, time: 0, instant: true, done: () => { for (const o of every) { g.drop(o.id, o.n, o.wet, single(s.id) ? bare(o) : aging(o)); o.n = 0; } g.tidy(); } });
  if (s.n > 1) e.push({ label: 'Put down one', time: 0, instant: true, minor: true, done: dropN(1) });
  return { title: it.name + (s.n > 1 ? ` (${s.n})` : ''), entries: e, target: null };
}

export function emptyArms(g) {
  for (const s of g.pack) if (s.in === 'arms') { g.drop(s.id, s.n, s.wet, single(s.id) ? bare(s) : aging(s)); s.n = 0; }
  g.tidy();
}
// Beside me, to the right.
export const packDown = g => g.setPackDown(g.p.x - Math.cos(g.p.dir) * 0.75, g.p.z + Math.sin(g.p.dir) * 0.75);
export function selfMenu(g) {
  const b = g.body, e = shove(g);
  e.push(...['jacket', 'sweater', 'shirt'].map(k => dressEntry(g, k)));
  if (g.sitting || g.lying) e.push({ label: 'Get up', time: 0, instant: true, done: () => g.stop(true) });
  if (g.lying && !g.asleep) e.push({ label: 'Sleep', time: 0, instant: true, why: wideAwake(g), done: () => g.sleep({}) });
  // What he could drink or eat this minute, without going through the bag for it.
  const cup = g.goods().find(s => ITEMS[s.id].holds && s.water > 0.05 && (s.clean || s.brew)); if (cup) { const [label, time, done, more] = drinkLine(g, cup); e.push({ ...more, label: holdsFood(cup) ? label : `Drink from the ${ITEMS[cup.id].name.toLowerCase()}`, time, met: 1.2, at: null, pose: 'kneel', done }); }
  const meal = g.goods().find(s => s.n > 0 && ITEMS[s.id].kcal && !ITEMS[s.id].raw), eat = meal && itemMenu(g, meal).entries.find(q => q.label === 'Eat'); if (eat) e.push({ ...eat, label: `Eat the ${ITEMS[meal.id].name.toLowerCase()}` });
  if (Object.values(b.worn).some(v => v > 0.2)) e.push({ label: 'Wring out my clothes', time: 2.5, met: 2, at: null, pose: 'reach', sound: 'water', done: () => { for (const k in b.worn) b.worn[k] = Math.min(b.worn[k], CLOTHES[k].hold * 0.45); g.say('Better than dripping.'); } });
  e.push(...careEntries(g), ...wearEntries(g), bootEntry(g), ...lampAtHand(g));
  if (b.feet > 0.3) e.push({ label: 'Empty my boots and wring out the socks', time: 2.5, met: 1.6, at: null, pose: 'kneel', done: () => { b.feet *= 0.4; } });
  if (g.pack.some(s => s.in === 'arms')) e.push({ label: 'Put down what is in my arms', time: 0, instant: true, done: () => emptyArms(g) });
  if (!g.bag && !g.lying) e.push({ label: 'Set my pack down', time: 0.4, met: 2.4, at: null, pose: 'kneel', sound: 'rustle', done: () => packDown(g) });
  if (!g.sitting && !g.lying) e.push({ label: 'Sit down', time: 0, at: null, done: () => sit(g) });
  if (!g.sitting && !g.lying) e.push({ label: 'Which way is camp?', time: 0.1, met: 1.3, at: null, pose: 'look', done: () => askHome(g) });
  if (!g.sitting && !g.lying && wayEntry(g)) e.push(wayEntry(g));
  if (!g.sitting && !g.lying) e.push(lookEntry(g));
  e.push(...spotEntries(g)); e.push(...makeEntries(g));
  if (!g.asleep && !g.plight) e.push({ label: 'Fire my flare and go home', time: 0, instant: true, done: () => g.emit('flare') });
  return { title: 'Me', self: true, entries: e, target: null };
}
