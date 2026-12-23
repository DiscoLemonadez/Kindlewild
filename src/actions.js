// What a right-click offers. Every job is real steps, done one at a time, by hand.
import { KINDS } from './world.js';
import { ITEMS, FUEL, describe, wetWord } from './items.js';
import { CLOTHES, hindrance } from './body.js';
import { newFire, isLit, flames, addFuel, fireWords } from './fire.js';
import { Game } from './game.js';
import { POCKETS, bare, findRoom, sizeOf } from './carry.js';
import { clamp } from './rng.js';
import { canTie, anchorOf, isRoof, sideName, blockedBy } from './shelter.js';

const rnd = Math.random;
const digNote = (g, id) => (g.dig(id) > 1 ? '. Deep in the pack, so it takes some digging' : g.dig(id) > 0.3 ? '. In the pack' : '');
const roomFor = (list, k, s) => findRoom(list, k, s.id, s) || list.some(o => o !== s && o.id === s.id && o.in === k && o.n < sizeOf(s.id).cap);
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
  const min = g.cost(e), kcal = Math.round(min / 60 * 81 * (e.met || 1.4) / 5) * 5;
  let s = `${duration(min)}, ${effort(e.met || 1.4)}`;
  if (min >= 5) s += `, ${kcal} kcal`;
  if (e.risk) s += `. ${e.risk}`;
  return s;
}

export function menuFor(g, spot, objects, things) {
  const groups = [];
  g.from = spot;                                      // what is in a pack set down there counts as at hand
  for (const t of things) { const m = thingMenu(g, t); if (m) groups.push(m); }
  for (const o of objects) { const m = objectMenu(g, o); if (m) groups.push(m); }
  groups.push(groundMenu(g, spot, things.some(t => t.type !== 'post')));
  g.from = null;
  return groups;
}

// ---------- trees, plants and stones ----------
function objectMenu(g, o) {
  const at = { x: o.x, z: o.z }, left = o.left, e = [];
  const used = k => left[k] || 0;
  const take = (k, n = 1) => { left[k] = used(k) + n; g.world.change(o, {}); };
  const job = (label, time, met, done, more = {}) => e.push({ label, time, met, at, reach: 0.9 + KINDS[o.kind].solid, store: o, done, ...more });
  const sk = g.body.skills;
  const canChop = g.has('axe') || g.has('saw'), edge = g.edge();
  const chopWhy = canChop ? null : 'Needs an axe or a saw';
  const edgeWhy = edge ? null : 'Needs a cutting edge';

  const chop = (label, time, wood, green) => {
    const saw = !g.has('axe');
    const fell = fast => () => {
      const axe = g.stack('axe');
      if (axe) axe.dull = Math.min(1, (axe.dull || 0) + 0.04);
      g.gain('axe', 0.14);
      if (!saw) g.cutHand(fast ? 0.05 : 0.018, 'The axe glances off a knot and opens the back of my hand.');
      const dir = g.p.dir + (rnd() - 0.5) * 0.5;
      g.world.change(o, { gone: true });
      g._cover = null;
      const t = g.addThing({ type: 'trunk', kind: o.kind, x: o.x, z: o.z, rot: dir, scale: o.scale, variant: o.variant, tint: o.tint, rounds: wood.rounds, limbs: wood.limbs, poles: wood.poles || 0, boughs: wood.boughs || 0, wet: green ? 0.75 : clamp(g.looseWet('round', -0.04), 0.05, 0.4), felled: g.t });
      g.emit('fell', { o, t });
      g.untie(o.id);
      g.first('tree', '');
    };
    const dull = 1 + ((g.stack('axe') || {}).dull || 0) * 0.5;
    const k = dull * (1.25 - sk.axe * 0.05);
    if (saw) job(`${label} with the saw`, time * 1.05 * k, 4.6, fell(false), { why: chopWhy, pose: 'saw', sound: 'saw' });
    else {
      job(`${label}, steady strokes`, time * k, 5.4, fell(false), { why: chopWhy, pose: 'chop', sound: 'chop', risk: 'Small chance of a slip' });
      job(`${label}, fast`, time * 0.62 * k, 8.4, fell(true), { why: chopWhy, pose: 'chop', sound: 'chop', risk: 'Sweaty, and easier to slip' });
    }
  };
  const inspect = text => e.push({ label: 'Inspect', time: 1, met: 1.5, at, reach: 1.7, pose: 'look', done: () => g.say(text()) });

  if (o.kind === 'spruce' || o.kind === 'sapling') {
    const small = o.kind === 'sapling';
    inspect(() => small ? 'Young and straight. The trunk would make a good shelter pole.' : used('twigs') < 2 ? 'Healthy. Down low, where no light reaches, the small twigs are dead and dry.' : 'Healthy. I have stripped the dead twigs I can reach.');
    if (!small) job('Snap off dead twigs', 9, 2.8, () => { take('twigs'); g.give('twigs', 2, g.looseWet('twigs', 0.01)); }, { why: used('twigs') < 2 ? null : 'Nothing dead left in reach', note: 'Goes on top of the tinder, before any real wood', pose: 'reach', sound: 'snap' });
    job(edge ? 'Cut an armful of boughs' : 'Break off an armful of boughs', edge ? 9 : 17, 3.3, () => { take('boughs'); g.give('boughs', 1, clamp(g.fuel.fine * 0.7, 0.05, 0.9)); }, { why: used('boughs') < (small ? 1 : 3) ? null : 'The low branches are gone', pose: 'reach', sound: 'rustle' });
    if (!small) job('Dig up some roots', 12, 3.8, () => { take('roots'); g.give('roots', 2, 0.3); }, { why: used('roots') < 2 ? null : 'I have dug out what is easy to reach', pose: 'kneel', sound: 'dig' });
    if (small) {
      const why = canChop || edge ? null : 'Needs a cutting edge';
      job('Cut it down', canChop ? 7 : 18, 4.8, () => {
        g.world.change(o, { gone: true }); g._cover = null; g.gain('axe', 0.05);
        g.addThing({ type: 'stump', kind: o.kind, x: o.x, z: o.z, scale: 0.5 });
        g.emit('fell', { o });
        g.drop('pole', 1, 0.6, null, o.x + 0.4, o.z + 0.4);
        g.drop('boughs', 1, g.fuel.fine * 0.7, null, o.x + 0.4, o.z + 0.4);
        g.say('One good pole, and boughs besides.');
      }, { why, pose: 'chop', sound: 'chop' });
    } else chop('Chop it down', 42, { rounds: 5, limbs: 2, boughs: 5, poles: 1 }, true);
  } else if (o.kind === 'birch') {
    inspect(() => 'Paper birch. The bark is full of oil, and it burns even when it is damp.');
    job('Peel loose bark', 7, 2.3, () => { take('bark'); g.give('bark', 2, g.looseWet('tinder', -0.03)); g.gain('plants', 0.05); }, { why: used('bark') < 3 ? null : 'Only tight living bark is left', note: 'The best tinder here. Takes a spark even a little damp', pose: 'reach', sound: 'peel' });
    job('Cut a wide sheet of bark', 14, 2.4, () => { take('sheet'); foldPot(g); }, { why: !edge ? edgeWhy : used('sheet') < 1 ? null : 'There is no second good sheet', pose: 'reach', sound: 'peel', note: 'Folds into a container that holds water' });
    chop('Chop it down', 38, { rounds: 4, limbs: 3 }, true);
  } else if (o.kind === 'snag') {
    inspect(() => { const w = g.looseWet('round', -0.04); return `Dead for years, still standing. It rings when I knock on it. ${w < 0.2 ? 'Dry right through.' : 'The outside is damp, but the heart will be dry.'}${o.scale > 1.05 ? ' The top is cracked. I would not sleep under it.' : ''}`; });
    job('Snap off small dead branches', 9, 3, () => { take('twigs'); g.give('twigs', 2, g.looseWet('twigs')); }, { why: used('twigs') < 2 ? null : 'Stripped bare', pose: 'reach', sound: 'snap' });
    job('Break off thicker branches', 12, 3.8, () => { take('sticks'); g.give('sticks', 1, g.looseWet('sticks')); }, { why: used('sticks') < 3 ? null : 'The rest is out of reach', pose: 'reach', sound: 'snap' });
    chop('Chop it down', 17, { rounds: 4, limbs: 2 }, false);
  } else if (o.kind === 'log') {
    const soak = o.rotten ? 0.45 : 0.2;
    inspect(() => o.rotten ? 'Soft and wet. My thumb goes right in. It would only smoke.' : 'On the ground a year or two. Damp underneath, sound on top.');
    job('Break off branches', 13, 3.8, () => { take('sticks'); g.give('sticks', 1, g.looseWet('sticks', soak * 0.7)); }, { why: used('sticks') < 3 ? null : 'Nothing left to break off', pose: 'kneel', sound: 'snap' });
    job('Work a long branch free for a pole', 12, 4.4, () => { take('pole'); g.give('pole', 1, 0.3); }, { why: used('pole') < 1 ? null : 'No other branch is long enough', pose: 'kneel', sound: 'snap' });
    job('Cut off a length', 11, 5.2, () => { take('rounds'); g.give('round', 1, g.looseWet('round', soak)); g.gain('axe', 0.05); if (used('rounds') >= 3) { g.world.change(o, { gone: true }); g.emit('fell', { o }); } }, { why: chopWhy, pose: 'chop', sound: 'chop' });
  } else if (o.kind === 'litter') {
    inspect(() => g.fuel.small > 0.35 ? 'Soaked. These would only hiss.' : 'Dead sticks, a little damp from lying on the moss.');
    job('Gather sticks', 8, 2.9, () => { const n = used('sticks'); take('sticks'); g.give('sticks', 1, g.looseWet('sticks', 0.12)); if (!n) g.give('twigs', 1, g.looseWet('twigs', 0.12)); else { g.world.change(o, { gone: true }); g.emit('fell', { o }); } }, { pose: 'kneel', sound: 'rustle' });
  } else if (o.kind === 'blueberry') {
    inspect(() => used('berries') < 2 ? 'Bog blueberries. Leaves a little blue, fruit dusty and dark. Good to eat.' : 'Picked clean.');
    job('Pick berries', 16, 2.2, () => { take('berries'); g.give('berries', 2 + (rnd() < g.body.skills.plants / 10 ? 1 : 0)); g.gain('plants', 0.08); g.first('food', ''); if (used('berries') >= 2) g.emit('fell', { o, picked: true }); }, { why: used('berries') < 2 ? null : 'Picked clean', pose: 'kneel', sound: 'rustle' });
  } else if (o.kind === 'dwarf' || o.kind === 'willow') {
    inspect(() => o.kind === 'dwarf' ? 'Dwarf birch, already turning red. Summer is nearly done here.' : 'Willow. Where it grows, water is close.');
    job('Break off dry sticks', 12, 2.8, () => { take('sticks'); g.give('twigs', 1, g.looseWet('twigs', 0.05)); }, { why: used('sticks') < 1 ? null : 'The rest is green', pose: 'kneel', sound: 'snap' });
  } else if (o.kind === 'stones') {
    const wet = g.world.bank(o.x, o.z) < 3;
    inspect(() => wet ? 'Smooth stones from the stream. Water hides inside them, and they can burst in a fire.' : 'Loose stones, dry. Good for a fire wall, or for heating.');
    job('Pick up stones', 5, 3.4, () => { take('stone'); g.give('stone', 2, wet ? 0.8 : 0); }, { why: used('stone') < 3 ? null : 'Only gravel left', pose: 'kneel', sound: 'stone' });
  } else if (o.kind === 'rock') {
    inspect(() => 'Granite, furred with lichen. It has not moved in ten thousand years.');
    e.push({ label: 'Sit with my back to it', time: 0, at, reach: 1.2, done: () => sit(g) });
  }
  if (canTie(o)) tieEntries(g, e, o);
  return { title: KINDS[o.kind].name, entries: e, target: o };
}

function foldPot(g) {
  if (g.world) g.give('barkpot', 1, 0);
  g.say('Folded, pinned at the corners with a split twig. It holds water.');
  g.gain('carving', 0.1);
}

// ---------- things the player made ----------
function thingMenu(g, t) {
  const at = { x: t.x, z: t.z }, e = [];
  const job = (label, time, met, done, more = {}) => e.push({ label, time, met, at, reach: 1.25, store: t, done, ...more });

  if (t.type === 'fire') return fireMenu(g, t, at, e, job);

  if (t.type === 'trunk') {
    const edge = g.edge(), canChop = g.has('axe') || g.has('saw');
    const reach = 1.6;
    e.push({ label: 'Inspect', time: 1, met: 1.4, at, reach: 2, done: () => g.say(t.wet > 0.6 ? 'Green wood, heavy with sap. It needs a season to dry.' : `Good dead wood, ${wetWord(t.wet)} inside. ${t.rounds} lengths left in it.`) });
    if (t.limbs > 0) job('Strip the branches', 10, 4.2, () => { t.limbs--; g.give('sticks', 1, t.wet > 0.6 ? 0.6 : g.looseWet('sticks')); g.give('twigs', 1, t.wet > 0.6 ? 0.5 : g.looseWet('twigs')); g.touch(t); }, { reach, pose: 'kneel', sound: 'snap' });
    if (t.boughs > 0) job('Cut an armful of boughs', 6, 3.2, () => { t.boughs--; g.give('boughs', 1, g.fuel.fine * 0.7); g.touch(t); }, { why: edge ? null : 'Needs a cutting edge', reach, pose: 'kneel', sound: 'rustle' });
    if (t.poles > 0) job('Trim the top into a pole', 10, 4.4, () => { t.poles--; g.give('pole', 1, 0.5); g.touch(t); }, { why: canChop ? null : 'Needs an axe or a saw', reach, pose: 'chop', sound: 'chop' });
    if (t.rounds > 0) job(g.has('saw') ? 'Saw off a length' : 'Chop off a length', g.has('saw') ? 7 : 9, 5, () => { t.rounds--; g.give('round', 1, t.wet); g.gain('axe', 0.05); g.stats.wood++; if (t.rounds <= 0 && t.limbs <= 0) { g.removeThing(t); g.addThing({ type: 'stump', kind: t.kind, x: t.x, z: t.z, scale: t.scale }); } else g.touch(t); }, { why: canChop ? null : 'Needs an axe or a saw', reach, pose: g.has('saw') ? 'saw' : 'chop', sound: g.has('saw') ? 'saw' : 'chop' });
    return { title: t.wet > 0.6 ? 'Felled tree, green' : 'Felled dead tree', entries: e, target: t };
  }

  if (t.type === 'post') {
    tieEntries(g, e, t);
    const tied = g.things.some(q => isRoof(q) && (q.a.id === t.id || q.b.id === t.id));
    job('Pull up the post', 7, 3.6, () => { g.removeThing(t); g.give('pole', 1, 0.2); }, { why: tied ? 'Something is tied to it' : null, pose: 'kneel', sound: 'wood' });
    return { title: 'Post', entries: e, target: t };
  }

  if (t.type === 'pile') {
    for (const s of t.items) {
      const it = ITEMS[s.id], grab = all => pickUp(g, t, s, all);
      const word = it.fuel || s.wet > 0.3 ? `, ${wetWord(s.wet)}` : '';
      e.push({ label: `Pick up ${it.name.toLowerCase()}${s.n > 1 ? ` (all ${s.n})` : ''}${word}`, time: Math.min(3, 0.3 + s.n * 0.25), met: 3, at, reach: 1, pose: 'kneel', sound: 'rustle', done: grab(true) });
      if (s.n > 1) e.push({ label: `Pick up one`, time: 0.4, met: 3, at, reach: 1, pose: 'kneel', sound: 'rustle', done: grab(false), minor: true });
    }
    const rounds = t.items.find(i => i.id === 'round');
    if (rounds) splitJob(g, e, rounds, () => { t.items = t.items.filter(i => i.n > 0); g.touch(t); }, (n, wet) => { Game.merge(t.items, 'split', n, wet); g.touch(t); }, at, t);
    return { title: 'On the ground', entries: e, target: t };
  }

  if (t.type === 'pack') {
    e.push({ label: 'Put the pack on', time: 0.5, met: 3, at, reach: 1, pose: 'kneel', sound: 'rustle', note: `${Math.round(g.weigh(t.items) + 4.5)} lb`, done: () => g.wearPack() });
    e.push({ label: 'Open the pack', time: 0, at, reach: 1.1, done: () => g.emit('open') });
    return { title: 'My pack', entries: e, target: t };
  }

  if (t.type === 'stump') {
    e.push({ label: 'Sit down', time: 0, at, reach: 0.9, done: () => sit(g) });
    return { title: 'Stump', entries: e, target: t };
  }

  if (t.type === 'hut' || t.type === 'bed' || isRoof(t)) return shelterMenu(g, t, at, e, job);
  return null;
}

// Take things off a pile on the ground, one at a time, until there is no room or no strength.
const pickUp = (g, t, s, all) => () => {
  let n = 0;
  while (s.n > 0 && (all || n < 1)) {
    if (g.load() + ITEMS[s.id].lb * (1 + (s.wet || 0) * 0.35) > g.who.maxLb) { g.say('I cannot lift any more.'); break; }
    if (!g.put(s.id, s.wet, bare(s))) { g.say('I have no room for it.'); break; }
    s.n--; n++;
  }
  t.items = t.items.filter(i => i.n > 0);
  if (!t.items.length) g.removeThing(t); else g.touch(t);
  g.emit('pack');
};
export const pickUpJob = (g, t, s) => ({ label: `Pick up ${ITEMS[s.id].name.toLowerCase()}`, time: Math.min(3, 0.3 + s.n * 0.25), met: 3, at: { x: t.x, z: t.z }, reach: 1.8, pose: 'kneel', sound: 'rustle', done: pickUp(g, t, s, true) });

function splitJob(g, e, stack, after, put, at, store) {
  const axe = g.stack('axe');
  e.push({
    label: 'Split a log', time: 8 * (1.2 - g.body.skills.axe * 0.04) * (1 + ((axe || {}).dull || 0) * 0.5), met: 5.6, at, reach: 1.1, store, pose: 'chop', sound: 'chop',
    risk: 'Small chance of a slip', why: axe ? null : 'Needs an axe',
    can: () => (stack.n > 0 ? null : 'There is nothing left to split.'),
    done: () => {
      const wet = stack.wet; stack.n--; after();
      put(4, clamp(wet > 0.6 ? wet : wet * 0.6, 0.04, 1));      // the heart is drier than the bark
      if (axe) axe.dull = Math.min(1, (axe.dull || 0) + 0.015);
      g.gain('axe', 0.05);
      g.cutHand(0.012, 'The log rolls and the axe catches my hand.');
    },
  });
}

// ---------- fire ----------
function fireMenu(g, t, at, e, job) {
  const f = t.fire, lit = isLit(f), sk = g.body.skills;
  e.push({ label: 'Look at it', time: 0, at, reach: 3, done: () => g.say(fireWords(f)) });
  const add = (id, label) => {
    const cls = ITEMS[id].fuel;
    if (!g.has(id)) return;
    e.push({
      label: `${lit ? 'Add' : 'Lay'} ${label}`, time: 0.8 + g.dig(id), met: 2, at, reach: 1.25, pose: 'kneel', sound: 'wood',
      note: `${wetWord(g.stack(id).wet)}, ${g.count(id)} at hand${digNote(g, id)}`, can: () => (g.has(id) ? null : 'I have none left.'),
      done: () => {
        const got = g.take(id);
        const big = cls === 'split' || cls === 'round';
        if (big && lit && f.heat < 3.5) g.say('Too much too soon. That could smother it.');
        addFuel(f, cls, got.wet, ITEMS[id].oily);
        g.touch(t);
      },
    });
  };
  add('bark', 'birch bark'); add('grass', 'dry grass'); add('curls', 'feather sticks');
  add('twigs', 'twigs'); add('sticks', 'thumb-thick sticks'); add('split', 'split wood'); add('round', 'a whole log');

  // With nothing fine to lay, the menu says where to look for it.
  const laid = cls => f.pieces.some(p => p.cls === cls), carries = cls => g.goods().some(s => ITEMS[s.id].fuel === cls);
  if (!flames(f) && !laid('tinder') && !carries('tinder')) e.push({ label: 'Lay tinder', at, why: 'I have none. Loose bark from a white birch is best. Dry grass or feather sticks also work' });
  if (!laid('twigs') && !carries('twigs') && !f.pieces.some(p => p.cls === 'sticks' && p.lit)) e.push({ label: 'Lay twigs', at, why: 'I have none. Snap dead ones off a spruce' });
  const strike = (label, time, base, skillName, tool) => {
    e.push({
      label, time, met: tool === 'bowdrill' ? 5.2 : 2, at, reach: 1.2, pose: 'kneel', sound: tool === 'bowdrill' ? 'saw' : 'strike',
      why: f.pieces.some(p => p.cls === 'tinder') ? null : 'Nothing here will take a spark. Lay tinder first, such as birch bark',
      note: tool === 'bowdrill' ? 'Tiring, and it often fails' : 'Laying twigs over the tinder first is wise',
      done: () => {
        const td = f.pieces.filter(p => p.cls === 'tinder' && !p.lit).sort((a, b) => a.wet - b.wet)[0];
        if (!td) return g.say('The tinder is gone.');
        const wind = Math.max(0, g.env.weather.wind * (1 - (t.still || 0)) * (1 - f.wind * 0.25) - 5);
        const rain = g.env.weather.rain * (1 - (t.canopy || 0)) * (1 - g.roofAt(t.x, t.z).rain);
        const damp = Math.max(0, td.wet - 0.14) * (td.oily ? 1.1 : 2.4) * (tool === 'bowdrill' ? 1.6 : 1);
        const odds = clamp(base, 0, 0.97) * clamp(1 - damp, 0.02, 1) * (1 - g.body.numb * 0.65) * clamp(1 - wind * 0.06, 0.2, 1) * clamp(1 - rain * 0.9, 0.05, 1);
        g.gain(skillName, 0.22);
        if (rnd() < odds) {
          td.lit = true; g.touch(t); g.emit('lit', t);
          const twigs = f.pieces.some(p => p.cls === 'twigs');
          g.say(twigs ? 'It catches. A small flame climbs into the twigs.' : 'It catches! Quick, it needs twigs.', 'good');
          g.first('fire', '');
        } else {
          const why = damp > 0.3 ? 'The tinder is too damp. It only blackens.' : rain > 0.3 ? 'The rain puts out every spark.' : wind > 3 ? 'The wind takes the sparks before they land.' : g.body.numb > 0.4 ? 'My fingers are too numb to do it right.' : tool === 'bowdrill' ? 'Smoke, and brown dust, but no coal. My arms are shaking.' : 'Sparks, a little smoke, then nothing.';
          g.say(why);
        }
      },
    });
  };
  if (!flames(f)) {
    if (g.has('ferro')) strike('Strike the ferro rod', 5 + g.dig('ferro'), 0.42 + sk.fire * 0.09, 'fire', 'ferro');
    if (g.has('bowdrill')) strike('Work the bow drill', 20 + g.dig('bowdrill'), 0.08 + sk.fire * 0.08, 'fire', 'bowdrill');
    if (!g.has('ferro') && !g.has('bowdrill')) e.push({ label: 'Light it', time: 5, at, why: 'Nothing to make a spark with. A bow drill can be made from sticks and cord' });
  }
  if (lit) {
    job('Blow on it', 2, 2, () => { f.boost = 3; if (f.coals > 0.35) for (const p of f.pieces) if (p.cls === 'tinder') p.lit = true; g.touch(t); }, { pose: 'kneel', sound: 'blow', note: 'Wakes coals and helps wood catch' });
    e.push({ label: 'Sit by the fire', time: 0, at, reach: 1.35, done: () => sit(g, t) });
    if (f.coals > 0.8 && f.heat < 7 && !f.banked) job('Bank it under ash for the night', 5, 2.5, () => { f.banked = true; f.pieces = f.pieces.filter(p => !p.lit || p.left > 0.6).map(p => ({ ...p, lit: false })); g.touch(t); g.say('The coals are covered. They should last until morning.'); }, { pose: 'kneel' });
    if (f.banked) job('Uncover the coals', 2, 2, () => { f.banked = false; g.touch(t); g.say(f.coals > 0.5 ? 'Still red underneath.' : 'Barely warm.'); }, { pose: 'kneel' });
  }
  const pot = g.stack('pot'), bark = g.stack('barkpot');
  for (const v of [pot, bark]) if (v && v.water > 0.05 && !v.clean) {
    const hot = v === pot || f.stoneHeat > 0.75;
    job(v === pot ? 'Boil the water' : 'Boil the water with hot stones', v === pot ? 14 : 16, 1.6, () => { v.clean = true; if (v === bark) f.stoneHeat = 0.35; g.first('water', 'A rolling boil. Safe to drink.'); g.emit('pack'); }, {
      why: v === pot ? (f.heat > 3.5 ? null : 'The fire is too small') : f.stones < 4 ? 'Needs four stones heating in the fire' : hot ? null : 'The stones are not hot yet', pose: 'kneel', sound: 'boil',
    });
  }
  if (g.count('stone') >= 4 && f.stones < 4) job('Set four stones in to heat', 3, 2.4, () => {
    const got = g.take('stone', 4); f.stones = 4; g.touch(t);
    if (got.wet > 0.4 && lit) { g.say('One of the river stones bursts with a crack.', 'bad'); f.stones = 0; g.emit('noise'); g.cutHand(0.3, 'A chip of it cuts my hand.'); }
  }, { pose: 'kneel', sound: 'stone', note: 'Hot in under an hour. For boiling water in bark' });
  if (f.wind < 3) job('Build up a windbreak', 9, 3.4, () => { g.take('stone', 3); f.wind++; g.touch(t); }, { why: g.count('stone') >= 3 ? null : 'Needs three stones', pose: 'kneel', sound: 'stone', note: 'Shelters the flame' });
  return { title: 'Fire', note: fireWords(f), entries: e, target: t };
}

// ---------- shelter ----------
// Tying takes two ends. This picks the first (or none yet), and the player then points at the other.
const POLE_WHY = g => (!g.has('pole') ? 'Needs a long pole. A young spruce would do' : !g.has('cord') ? 'Needs cord. Dig spruce roots and twist them' : null);
function tieEntries(g, e, o) {
  const first = o && anchorOf(o), start = type => () => g.emit('tie', { type, first });
  if (g.has('tarp')) e.push({ label: first ? 'Tie one end of the tarp here' : 'String up the tarp', time: 0, instant: true, done: start('tarp'), note: 'Then pick the tree or post for the other end' });
  if (g.has('pole')) e.push({ label: first ? 'Lash one end of a ridgepole here' : 'Put up a ridgepole for a bough lean-to', time: 0, instant: true, why: POLE_WHY(g), done: start('leanto'), note: 'Then pick the tree or post for the other end' });
}
function shelterMenu(g, t, at, e, job) {
  const sk = 1.2 - g.body.skills.shelter * 0.05;
  const by = { reach: t.type === 'hut' ? 1.7 : 1.3, pose: 'kneel', sound: 'rustle' };
  const learn = n => { g.gain('shelter', n); g.touch(t); };
  if (t.type === 'hut') {
    e.push({ label: 'Look it over', time: 0, at, reach: 2.4, done: () => g.say(hutWords(g, t)) });
    if (t.ribs < 3) job(`Lean sticks along the pole for ribs (${t.ribs} of 3)`, 13 * sk, 3.4, () => { g.take('sticks', 2); t.ribs++; learn(0.1); if (t.ribs === 3) g.say('The ribs are up. It looks like the bones of something.'); }, { ...by, sound: 'wood', why: g.count('sticks') >= 2 ? null : 'Needs two bundles of sticks' });
    else if (t.lattice < 2) job(`Weave brush across the ribs (${t.lattice} of 2)`, 14 * sk, 3, () => { g.take('twigs', 2); t.lattice++; learn(0.1); }, { ...by, why: g.count('twigs') >= 2 ? null : 'Needs two bundles of twigs', note: 'Keeps the debris from sliding through' });
    if (t.ribs >= 3 && t.debris < 8) {
      const id = g.has('debris') ? 'debris' : 'boughs';
      job(`Pile on ${id === 'debris' ? 'moss and leaves' : 'boughs'} (${t.debris} of 8)`, 6 * sk, 3.6, () => { const x = g.take(id); t.debris++; t.debrisWet = ((t.debrisWet || 0) * (t.debris - 1) + x.wet) / t.debris; learn(0.06); if (t.debris === 8) { g.say('An arm deep all round. That will hold heat.', 'good'); g.first('hut', ''); } }, { ...by, why: g.has('debris') || g.has('boughs') ? null : 'Needs an armful of moss and leaves, or boughs' });
    }
    if (t.debris >= 4 && !t.door) job('Make a plug for the door', 14 * sk, 2.8, () => { g.take('debris'); t.door = 1; learn(0.08); }, { ...by, why: g.has('debris') ? null : 'Needs an armful of moss and leaves', note: 'Stops the draft' });
  } else e.push({ label: 'Look it over', time: 0, at, reach: 2.4, done: () => g.say(t.type === 'tarp' ? tarpWords(t) : t.type === 'leanto' ? leantoWords(t) : bedWords(t)) });
  if (t.type === 'leanto') {
    // The first ribs decide which side is the wall. The other side stays open, for a fire.
    if (!t.ribs) for (const s of [1, -1]) job(`Lean ribs down the ${sideName(t, s)} side`, 13 * sk, 3.4, () => { g.take('sticks', 2); t.side = s; t.ribs = 1; learn(0.1); }, { ...by, sound: 'wood', why: blockedBy(g, t, s > 0 ? 0.1 : -1.5, s > 0 ? 1.5 : -0.1) || (g.count('sticks') >= 2 ? null : 'Needs two bundles of sticks'), note: 'That side becomes the wall. Turn it to the wind' });
    else if (t.ribs < 2) job('Lean more ribs and tie in cross sticks', 13 * sk, 3.4, () => { g.take('sticks', 2); t.ribs++; learn(0.1); g.say('That will hold boughs.'); }, { ...by, sound: 'wood', why: g.count('sticks') >= 2 ? null : 'Needs two bundles of sticks' });
    else if (t.thatch < 8) job(`Thatch it with boughs, from the ground up (${t.thatch} of 8)`, 7 * sk, 3.2, () => { const x = g.take('boughs'); t.thatch++; t.thatchWet = ((t.thatchWet || 0) * (t.thatch - 1) + x.wet * 0.5) / t.thatch; learn(0.07); if (t.thatch === 8) { g.say('Row over row, like shingles. The rain will have to work to find me.', 'good'); g.first('roof', ''); } }, { ...by, why: g.has('boughs') ? null : 'Needs an armful of boughs' });
  }
  if (t.type === 'tarp') {
    if (!t.side) for (const s of [1, -1]) job(`Peg the ${sideName(t, s)} side down to the ground`, 4, 2.4, () => { t.side = s; g.touch(t); }, { ...by, why: blockedBy(g, t, s > 0 ? 0.1 : -1.5, s > 0 ? 1.5 : -0.1), note: 'Stops far more wind from that side. Less room to stand' });
    else job('Lift the side and stretch it out flat', 4, 2.4, () => { t.side = 0; g.touch(t); }, by);
  }
  if (t.bed < 4 && (t.type !== 'hut' || t.ribs > 0) && (t.type !== 'leanto' || t.ribs > 1)) job(`Lay down boughs for a bed (${t.bed} of 4)`, 7 * sk, 2.9, () => { const x = g.take('boughs'); t.bed++; t.bedWet = ((t.bedWet || 0) * (t.bed - 1) + x.wet * 0.5) / t.bed; learn(0.05); if (t.bed === 4) g.say('Four layers deep. The ground cannot reach me through that.'); }, { ...by, why: g.has('boughs') ? null : 'Needs an armful of boughs' });
  if (t.type === 'bed') tieEntries(g, e, null);
  if (t.type === 'tarp') job('Take the tarp down', 6, 2.4, () => { g.strike(t); g.give('tarp', 1); }, by);

  const ready = t.type === 'hut' ? t.ribs >= 3 : t.type !== 'leanto' || t.ribs > 1;
  sleepEntries(g, e, at, t, ready ? null : 'It is only a few sticks so far', t.type === 'hut' ? 1.8 : 1.3);
  return { title: { hut: 'Debris hut', bed: 'Bough bed', tarp: 'Tarp shelter', leanto: 'Bough lean-to' }[t.type], entries: e, target: t };
}
const bedWords = t => (!t.bed ? 'Nothing between me and the cold ground yet.' : t.bed < 3 ? 'A thin bed. I will feel the ground.' : 'A deep bed of boughs.') + ((t.bedWet || 0) > 0.4 ? ' It is damp.' : '');
const tarpWords = t => `${t.side ? `Pegged down on the ${sideName(t, t.side)} side. Wind from there goes over me, but it gets in everywhere else.` : 'High and open. It keeps the rain off, and lets the wind straight through.'} ${bedWords(t)}`;
function leantoWords(t) {
  if (!t.ribs) return 'Only a ridgepole so far. It needs ribs leaned down one side.';
  if (t.ribs < 2) return `Ribs down the ${sideName(t, t.side)} side, but too few to hold boughs.`;
  return `${t.thatch < 1 ? 'Bare ribs. Nothing to stop the rain yet.' : t.thatch < 5 ? 'I can see sky between the boughs. Rain would drip through.' : t.thatch < 8 ? 'Getting tight. A light rain would run off.' : 'Thick all the way up.'} The wall is on the ${sideName(t, t.side)} side. A fire along the open side would warm it. ${(t.thatchWet || 0) > 0.4 ? 'The boughs are heavy with rain. ' : ''}${bedWords(t)}`;
}
function hutWords(g, t) {
  const s = [];
  if (t.ribs < 3) s.push('The ridgepole is solid. It needs ribs along both sides.');
  else if (!t.lattice) s.push('The ribs hold. Without brush across them, the debris will slide through.');
  if (t.ribs >= 3) s.push(t.debris === 0 ? 'Open to the wind.' : t.debris < 4 ? 'I can see daylight through it. Rain would get in.' : t.debris < 7 ? 'Getting thick. It would keep off a shower.' : 'Thick enough to be warm.');
  if (t.debris >= 4 && !t.door) s.push('The doorway lets a draft in.');
  s.push(bedWords(t));
  if ((t.debrisWet || 0) > 0.4) s.push('The debris is soaking up rain.');
  return s.join(' ');
}

function sleepEntries(g, e, at, place, why, reach) {
  const fire = g.nearestFire(at.x, at.z, 4.5), b = g.body;
  const go = mode => () => { g.lieDown(place); g.sleep(mode); };
  const w = why || (b.tired < 22 && !g.env.dark ? 'Not tired enough to sleep' : null);
  if (fire && isLit(fire.fire)) e.push({ label: 'Sleep, waking to feed the fire', time: 0, at, reach, why: w, done: go({ fire: true }), note: 'Broken sleep, but a warm one' });
  e.push({ label: 'Sleep', time: 0, at, reach, why: w, done: go({}), note: 'The night passes quickly' });
  e.push({ label: place && place.type === 'hut' ? 'Crawl in and rest' : place ? 'Lie down and rest' : 'Lie down here', time: 0, at, reach, why, done: () => { g.lieDown(place || { type: 'ground', x: g.p.x, z: g.p.z }); } });
}

export function sit(g, fire) {
  g.sitting = true;
  if (fire) g.p.dir = Math.atan2(fire.x - g.p.x, fire.z - g.p.z);
  g.emit('pose');
}

// ---------- open ground, water, and oneself ----------
function groundMenu(g, spot, crowded) {
  const w = g.world, at = { x: spot.x, z: spot.z }, bank = w.bank(at.x, at.z), e = [], b = g.body;
  if (bank < 0.5) {
    e.push({ label: 'Drink from the stream', time: 3, met: 1.5, at, reach: 1.3, pose: 'kneel', sound: 'water', note: 'Cold and clear. Not boiled', done: () => {
      b.thirst = Math.max(0, b.thirst - 0.9);
      if (rnd() < 0.12) b.germs = Math.max(b.germs, 0.4 + rnd() * 0.6);
      g.say('So cold it hurts my teeth.');
    } });
    for (const s of g.goods()) if (ITEMS[s.id].holds) e.push({ label: `Fill the ${ITEMS[s.id].name.toLowerCase()}`, time: 1.5, met: 1.8, at, reach: 1.3, pose: 'kneel', sound: 'water', why: s.water > ITEMS[s.id].holds - 0.05 && !s.clean ? 'It is already full' : null, done: () => { s.water = ITEMS[s.id].holds; s.clean = false; g.emit('pack'); } });
    e.push({ label: 'Wash hands and face', time: 3, met: 1.6, at, reach: 1.3, pose: 'kneel', sound: 'water', done: () => { b.mood = Math.min(100, b.mood + 2); g.say('That is better.'); } });
    return { title: 'Stream', entries: e, target: null };
  }
  const slope = w.slope(at.x, at.z);
  const blocked = [...w.near(at.x, at.z, 1.1)].some(o => KINDS[o.kind].solid);
  const flat = slope > 0.4 ? 'Too steep' : blocked ? 'Too close to a tree or rock' : null;
  const close = crowded || g.thingsNear(at.x, at.z, 1.7).some(t => t.type !== 'pile' && t.type !== 'post');
  if (!close) {
    e.push({ label: 'Look over this spot', time: 2, met: 1.5, at, reach: 1.2, pose: 'look', done: () => g.say(spotWords(g, at)) });
    e.push({ label: 'Clear a place for a fire', time: 8, met: 3.2, at, reach: 1.2, why: flat, pose: 'kneel', sound: 'dig', note: 'Scrapes down to bare earth. Then lay tinder, such as birch bark', done: () => { g.addThing({ type: 'fire', x: at.x, z: at.z, fire: newFire() }); g.say('Bare earth, and nothing overhead to catch.'); } });
    e.push({ label: 'Prop up a ridgepole for a debris hut', time: 18, met: 4.2, at, reach: 1.4, why: flat || (g.thingsNear(at.x, at.z, 1.6, 'pile').length ? 'My things on the ground are in the way' : g.has('pole') ? null : 'Needs a long pole. A young spruce would do'), pose: 'kneel', sound: 'wood', done: () => { g.take('pole'); g.addThing({ type: 'hut', x: at.x, z: at.z, rot: g.p.dir, ribs: 0, lattice: 0, debris: 0, debrisWet: 0, bed: 0, bedWet: 0, door: 0 }); g.gain('shelter', 0.1); g.say('One end up, one end on the ground. Just longer than I am.'); } });
    tieEntries(g, e, null);
    if (g.has('pole')) e.push({ label: 'Set the pole upright as a post', time: 15, met: 4.4, at, reach: 1.1, why: flat, pose: 'kneel', sound: 'dig', note: 'Something to tie to where no tree stands', done: () => { g.take('pole'); g.addThing({ type: 'post', x: at.x, z: at.z }); g.gain('shelter', 0.05); g.say('Wedged and tamped. It will take a pull.'); } });
    if (g.has('boughs')) e.push({ label: 'Lay a bough bed here', time: 7, met: 2.8, at, reach: 1.2, why: flat, pose: 'kneel', sound: 'rustle', done: () => { const x = g.take('boughs'); g.addThing({ type: 'bed', x: at.x, z: at.z, rot: g.p.dir, bed: 1, bedWet: x.wet * 0.5 }); } });
  }
  const forest = 1 - w.open(at.x, at.z);
  e.push({ label: 'Rake up moss and leaves', time: 9, met: 3.6, at, reach: 1.1, pose: 'kneel', sound: 'rustle', done: () => g.give('debris', 2, clamp(g.fuel.fine * 0.9 + (forest > 0.5 ? 0 : 0.05), 0.05, 1)) });
  if (forest < 0.75) e.push({ label: 'Gather dry grass', note: 'Tinder. It flares up fast and is gone', time: 7, met: 2.4, at, reach: 1.1, pose: 'kneel', sound: 'rustle', done: () => g.give('grass', 2, g.looseWet('tinder')) });
  e.push({ label: 'Check the sky', time: 1, met: 1.3, at: null, pose: 'look', note: 'The time of day, and the weather to come', done: () => { g.say(g.weather.clock(g.t, b.skills.weather)); g.say(g.weather.read(g.t, b.skills.weather)); } });
  if (!g.bag) e.push({ label: 'Set my pack down here', time: 0.4, met: 2.4, at, reach: 0.9, pose: 'kneel', sound: 'rustle', note: 'Lighter without it, but what is inside stays here', done: () => g.setPackDown(at.x, at.z) });
  e.push({ label: 'Sit a while', time: 0, at, reach: 1, done: () => sit(g) });
  if (!close && (g.env.dark || b.tired > 50)) sleepEntries(g, e, at, null, null, 1);
  e.push({ label: 'Walk here', time: 0, at, reach: 0.3, done: () => {} });
  return { title: 'Ground', entries: e, target: null };
}

function spotWords(g, at) {
  const w = g.world, s = [], still = w.windShelter(at.x, at.z), bank = w.bank(at.x, at.z);
  s.push(still < 0.3 ? 'Wide open. The grass is all bent one way, and any wind will find me here.' : still < 0.6 ? 'Some shelter from the trees.' : 'Still air. The spruce keep the wind off.');
  if (w.canopy(at.x, at.z) > 0.4) s.push('Branches overhead would catch some rain, and maybe sparks.');
  if (bank < 5) s.push('Close to the water. Damp, cold air will settle here at night.');
  else if (bank < 40) s.push('Water is a short walk away.');
  if (w.slope(at.x, at.z) > 0.25) s.push('It slopes. I would roll all night.');
  for (const o of w.near(at.x, at.z, 9)) if (o.kind === 'snag' && g.body.skills.shelter >= 3) { s.push('That dead tree is close enough to land on me.'); break; }
  if (w.height(at.x, at.z) < 0.6 && bank < 14) s.push('Low ground. A flood would reach it.');
  return s.join(' ');
}

// ---------- items in hand ----------
export function itemMenu(g, s) {
  const it = ITEMS[s.id], e = [], b = g.body, name = it.name.toLowerCase();
  const dig = POCKETS[s.in].dig;
  const use = (label, time, met, done, more = {}) => e.push({ label, time: time + dig, met, at: null, pose: 'kneel', can: () => (g.goods().includes(s) ? null : 'It is not at hand.'), done, ...more });
  e.push({ label: 'Inspect', time: 0, at: null, instant: true, done: () => g.say(describe(s, b.skills.fire)) });
  if (it.kcal) use('Eat', 2, 1.3, () => { const x = g.take(s.id, 1, s); if (x.n) { b.gut += it.kcal; b.eaten += it.kcal; b.thirst = Math.max(0, b.thirst - (it.water || 0)); b.mood = Math.min(100, b.mood + 1.5); if (b.gut > 1400) g.say('Full. More would sit like a stone.'); } }, { sound: 'eat', why: b.gut > 1600 ? 'Too full to eat more' : null });
  if (it.holds) {
    use('Drink', 1, 1.2, () => { const n = Math.min(0.5, s.water); s.water -= n; b.thirst = Math.max(0, b.thirst - n); if (!s.clean && rnd() < 0.07) b.germs = Math.max(b.germs, 0.4 + rnd() * 0.6); g.emit('pack'); }, { why: s.water > 0.02 ? null : 'It is empty', sound: 'water', note: s.water > 0.02 ? (s.clean ? 'Boiled' : 'Not boiled') : '' });
    if (s.water > 0) e.push({ label: 'Pour it out', time: 0, instant: true, done: () => { s.water = 0; g.emit('pack'); } });
  }
  if (s.id === 'round') splitJob(g, e, s, () => g.tidy(), (n, wet) => g.drop('split', n, wet), null, null);
  if (s.id === 'split' || s.id === 'sticks') {
    use('Shave feather sticks', 12, 2, () => { const x = g.take(s.id, 1, s); if (x.n) g.give('curls', 3, clamp(x.wet * 0.7, 0.03, 1)); g.gain('carving', 0.08); }, { why: g.edge() ? null : 'Needs a cutting edge', sound: 'carve', note: 'Tinder from the dry heart of the wood' });
    use('Carve a small figure', 85, 1.8, () => { g.take(s.id, 1, s); g.give('figure', 1); b.mood = Math.min(100, b.mood + 14); b.fear = Math.max(0, b.fear - 15); g.gain('carving', 0.5); g.first('craft', 'It might be a bear. It is good to have made something.'); }, {
      why: g.edge() ? null : 'Needs a cutting edge', sound: 'carve', store: b, note: 'Passes the evening. Stop and return any time', tick: dt => { b.mood = Math.min(100, b.mood + dt * 0.04); b.fear = Math.max(0, b.fear - dt * 0.12); },
    });
  }
  if (s.id === 'roots') use('Split and twist into cord', 22, 1.7, () => { const x = g.take('roots', 1, s); if (x.n) g.give('cord', 1, x.wet); g.gain('knots', 0.15); }, { sound: 'carve', note: 'Quiet work for the hands' });
  if (s.id === 'cord' || s.id === 'sticks') if (!g.has('bowdrill')) use('Carve a bow drill set', 70, 2.2, () => { const x = g.take('sticks'); g.take('cord'); g.give('bowdrill', 1, x.wet); g.gain('carving', 0.3); }, { why: !g.edge() ? 'Needs a cutting edge' : !g.has('cord') ? 'Needs cord. Spruce roots will do' : !g.has('sticks') ? 'Needs a bundle of sticks' : null, sound: 'carve', store: b });
  if (s.id === 'axe' || s.id === 'knife') use('Sharpen the edge', 14, 2, () => { g.take('stone'); s.dull = 0; g.say('It shaves the hair off my arm again.'); }, { why: g.has('stone') ? null : 'Needs a stone', sound: 'strike' });
  if (s.id === 'tarp' || s.id === 'pole') tieEntries(g, e, null);
  if (s.id === 'lamp') e.push({ label: g.lampOn ? 'Switch it off' : 'Switch it on', time: 0, instant: true, done: () => { g.lampOn = !g.lampOn; g.emit('pose'); } });
  const dropN = n => () => { const k = Math.min(n, s.n), wet = s.wet; if (!g.goods().includes(s)) return; s.n -= k; g.drop(s.id, k, wet, it.holds || it.gear ? bare(s) : undefined); g.tidy(); };
  e.push({ label: 'Move it to…', time: 0, instant: true, done: () => g.emit('move', s) });
  e.push({ label: s.n > 1 ? `Put down all ${s.n}` : 'Put it down', time: 0, instant: true, done: dropN(99) });
  const every = g.goods().filter(o => o.id === s.id), total = every.reduce((n, o) => n + o.n, 0);
  if (every.length > 1) e.push({ label: `Put down every one I have (${total})`, time: 0, instant: true, done: () => { for (const o of every) { g.drop(o.id, o.n, o.wet, it.holds || it.gear ? bare(o) : undefined); o.n = 0; } g.tidy(); } });
  if (s.n > 1) e.push({ label: 'Put down one', time: 0, instant: true, minor: true, done: dropN(1) });
  return { title: it.name + (s.n > 1 ? ` (${s.n})` : ''), entries: e, target: null };
}

export function emptyArms(g) {
  for (const s of g.pack) if (s.in === 'arms') { g.drop(s.id, s.n, s.wet, ITEMS[s.id].holds || ITEMS[s.id].gear ? bare(s) : undefined); s.n = 0; }
  g.tidy();
}
// Beside me, to the right.
export const packDown = g => g.setPackDown(g.p.x - Math.cos(g.p.dir) * 0.75, g.p.z + Math.sin(g.p.dir) * 0.75);
// Asks where a thing should go, listing only the pockets with room.
export function moveMenu(g, s) {
  const e = [];
  for (const k in POCKETS) if (k !== s.in && (POCKETS[k].body || !g.bag || g.bagNear())) {
    const list = POCKETS[k].body || !g.bag ? g.pack : g.bagNear().items;
    if (roomFor(list, k, s)) e.push({ label: POCKETS[k].name, note: POCKETS[k].note, time: 0, instant: true, done: () => { const no = g.move(s, k); if (no) g.say(`${no}.`); } });
  }
  return { title: `Move ${ITEMS[s.id].name.toLowerCase()}`, note: e.length ? '' : 'There is no room for it anywhere else.', entries: e.length ? e : [{ label: 'Leave it where it is', time: 0, instant: true, done() {} }], target: null };
}

export function selfMenu(g) {
  const b = g.body, e = [];
  for (const k of ['jacket', 'sweater']) {
    const c = CLOTHES[k], w = b.worn[k] / c.hold;
    e.push({ label: `${b.off[k] ? 'Put on' : 'Take off'} the ${c.name.toLowerCase()}`, note: wetWord(w), time: 1, met: 1.5, at: null, pose: 'reach', done: () => { b.off[k] = !b.off[k]; g.emit('pose'); } });
  }
  if (g.sitting || g.lying) e.push({ label: 'Get up', time: 0, instant: true, done: () => g.stop(true) });
  if (g.lying && !g.asleep) e.push({ label: 'Sleep', time: 0, instant: true, why: b.tired < 22 && !g.env.dark ? 'Not tired enough to sleep' : null, done: () => g.sleep({}) });
  if (Object.values(b.worn).some(v => v > 0.2)) e.push({ label: 'Wring out my clothes', time: 6, met: 2, at: null, pose: 'reach', sound: 'water', done: () => { for (const k in b.worn) b.worn[k] = Math.min(b.worn[k], CLOTHES[k].hold * 0.45); g.say('Better than dripping.'); } });
  if (b.hand > 0 && !b.bound) e.push({ label: 'Bind the cut', time: 9, met: 1.5, at: null, pose: 'kneel', done: () => { b.bound = true; g.say('Rinsed, packed with clean moss, and tied off.'); } });
  if (b.feet > 0.3) e.push({ label: 'Empty my boots and wring out the socks', time: 6, met: 1.6, at: null, pose: 'kneel', done: () => { b.feet *= 0.4; } });
  if (g.pack.some(s => s.in === 'arms')) e.push({ label: 'Put down what is in my arms', time: 0, instant: true, done: () => emptyArms(g) });
  if (!g.bag && !g.lying) e.push({ label: 'Set my pack down', time: 0.4, met: 2.4, at: null, pose: 'kneel', sound: 'rustle', done: () => packDown(g) });
  if (!g.sitting && !g.lying) e.push({ label: 'Sit down', time: 0, at: null, done: () => sit(g) });
  return { title: g.who.name, entries: e, target: null };
}
