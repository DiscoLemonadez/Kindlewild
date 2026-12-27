// Cooking over a fire: on a stick, on a grill of green sticks, on a flat stone, in clay under the coals, and in a pot.
// Whatever goes in comes out again where the player can find it: in his hands, in the coals, or in a pot that says what it holds.
import { ITEMS, aging } from './items.js';
import { LEAN } from './forage.js';
import { THINK } from './voice.js';

const low = id => ITEMS[id].name.toLowerCase(), cap = s => s[0].toUpperCase() + s.slice(1);
const RAW = ['meat', 'fillet'], COOK = 'Cook';
export const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six'];

// ---------- finding the pot ----------
// Where a pot or bottle at hand is, when it is not on him. The meat goes where the pot is, so the player has to know.
export function whereIs(g, v) {
  if (g.pack.includes(v)) return '';
  const b = g.bagNear(); return b && b.items.includes(v) ? 'in my pack' : 'on the ground here';
}
const theSoup = v => `the ${v.brew.name}`;
/** Food in the pot that something else would ruin or wash away, in words, or null. Tea does not count. */
export const holdsFood = v => (v.brew && v.brew.kind === 'broth' && v.water > 0.01 ? `There’s ${v.brew.name} in it. That has to be eaten first` : null);

// ---------- what is in the soup ----------
// Eaten with the water it cooked in, nothing drips into the fire, so a little more comes out of each piece.
const INTO = {
  meat: { kcal: 285, main: 'meat' }, fillet: { kcal: 280, main: 'fish' }, drymeat: { main: 'meat' }, dryfish: { main: 'fish' }, cooked: { main: 'meat' }, cookfish: { main: 'fish' },
  bone: { kcal: 65 }, guts: { kcal: 110 }, marrow: {}, fat: {}, tallow: {}, cranberries: {}, hips: {}, innerbark: {},
};
const kcalOf = id => INTO[id].kcal || ITEMS[id].kcal, ROOM = { pot: 6, barkpot: 4 };
export function soupName(parts) {
  const has = m => parts.some(id => INTO[id] && INTO[id].main === m), meat = has('meat'), fish = has('fish'), stew = parts.length > 2 ? 'stew' : 'soup';
  return meat && fish ? `meat and fish ${stew}` : meat ? `meat ${stew}` : fish ? `fish ${stew}` : parts.includes('bone') ? 'bone broth' : 'thin gut soup';
}
// Soup from a save made before soups kept a list.
const partsOf = q => (q.parts ||= [/fish/.test(q.name) ? 'fillet' : /meat/.test(q.name) ? 'meat' : /bone/.test(q.name) ? 'bone' : 'guts']);
function addTo(g, v, id, x) {
  const q = v.brew, k = kcalOf(id) * x.n, lean = (q.lean || 0) * q.kcal + (LEAN[id] || 0) * ITEMS[id].kcal * x.n;
  q.kcal += k; q.lean = lean / q.kcal; partsOf(q).push(...Array(x.n).fill(id)); q.name = soupName(q.parts); q.hot = g.t + 60;
  if (x.age > 0.75) { q.made = -1e6; q.sour = true; } else if (!sour(g, v)) q.made = g.t;
}
export const sour = (g, v) => { const q = v.brew; return !!q && q.kind === 'broth' && (q.sour || g.t - q.made > 2 * 1440 * (g.env.weather.temp < 40 ? 3 : 1)); };
// Kept up with as time passes, so that the pot can say it has gone off.
export const stepSoup = (g, v) => { if (v.brew && !v.brew.sour && sour(g, v)) v.brew.sour = true; };

// ---------- in clay, under the coals ----------
export const BAKE = 45;                                  // minutes over live coals
export function stepBake(g, t, min) {
  const f = t.fire; if (!f.bake || f.bake.done >= BAKE || !(f.heat > 1 || f.coals > 0.8)) return;
  f.bake.done += min;
  if (f.bake.done >= BAKE && !g.asleep && Math.hypot(t.x - g.p.x, t.z - g.p.z) < 25) g.mull('baked', 0.1, THINK.baked, 'good');
}
const outOf = b => b.items.map(s => ({ ...s, id: b.done >= BAKE ? ITEMS[s.id].raw : s.id }));
/** A fire that is cleared away leaves what was baking in it on the ground. */
export function spillBake(g, t) {
  const b = t.fire && t.fire.bake; if (!b) return; delete t.fire.bake;
  for (const { id, n, ...x } of outOf(b)) g.drop(id, n, 0, x, t.x, t.z);
}

// ---------- the fire's menu ----------
/** job: as in fireMenu. hotFor(v): why this pot cannot cook yet, or null. eat(v): the line for eating out of it. */
export function cookLines(g, t, f, job, hotFor, eat) {
  const put = (label, time, done, more) => job(label, time, 1.5, done, { in: COOK, pose: 'kneel', sound: 'boil', ...more });
  const coals = f.heat > 1.5 || f.coals > 1.5 ? null : 'The fire is too small', raws = RAW.filter(id => g.has(id));
  const turn = (id, n, k = 0.8) => { const x = g.take(id, n); if (x.n) g.give(ITEMS[id].raw, x.n, 0, { age: (x.age || 0) * k, salt: x.salt }); return x.n; };
  const good = line => { g.first('food', ''); g.gain('fire', 0.02); g.mull('roasted', 3, line); };

  // Clay does its work alone. It is offered first once it is done.
  if (f.bake) {
    const b = f.bake, done = b.done >= BAKE, n = b.items.reduce((k, s) => k + s.n, 0), what = [...new Set(outOf(b).map(s => low(s.id)))].join(' and ');
    put(done ? `Break the clay open for the ${what} (${n})` : `Dig the ${what} out of the coals early (${n})`, 1.5, () => {
      if (f.bake !== b) return; const out = outOf(b); delete f.bake; g.touch(t); for (const { id, n, ...x } of out) g.give(id, n, 0, x); if (b.done >= BAKE) good(THINK.bakedOpen);
    }, { sound: 'stone', key: done ? 'ready' : undefined, note: done ? 'Baked through' : b.done > BAKE * 0.6 ? 'Nearly done. It needs a while longer' : coals ? 'The coals have died. It needs a fire over it' : 'Still raw inside. It needs most of an hour, and I don’t have to watch it' });
  }

  for (const id of raws) put(`Roast the ${low(id)} (${g.count(id)})`, 4, () => { if (turn(id, 1)) good(THINK.roasted); }, { rep: id, uses: [id], why: coals, note: 'On a stick, over the coals. One piece at a time' });
  if (f.grill > 0) for (const id of raws) { const n = Math.min(4, g.count(id)); put(`Grill the ${low(id)} (${g.count(id)})`, 5, () => {
    if (!turn(id, 4)) return; f.grill--; if (f.grill < 1) { delete f.grill; g.say(THINK.grillGone); } g.touch(t); good(THINK.grilled);
  }, { rep: 'grill ' + id, uses: [id], why: coals, note: `${n > 1 ? `${cap(NUM[n])} pieces at once, on` : 'On'} the green sticks${f.grill < 3 ? '. They’re nearly charred through' : ''}` }); }
  else if (raws.length || g.has('sticks')) put('Lay a grill of green sticks over it', 4, () => { if (g.take('sticks', 4).n < 4) return; f.grill = 8; g.touch(t); g.say(THINK.grillMade); }, { sound: 'wood', uses: ['sticks', ...RAW], why: g.count('sticks') < 4 ? `Needs four sticks, I have ${g.count('sticks')}` : null, note: 'Cooks four pieces at a time. It chars through in the end' });
  for (const id of raws) { const n = Math.min(3, g.count(id)); put(`Fry the ${low(id)} on a flat stone (${g.count(id)})`, 6, () => { if (turn(id, 3)) good(THINK.fried); }, { rep: 'fry ' + id, uses: [id, 'slate'], why: !g.has('slate') ? 'Needs a flat piece of slate. It lies in the gravel by the stream' : f.heat > 2.6 ? null : 'The fire is too small to heat a stone', note: `${n > 1 ? `${cap(NUM[n])} pieces at once, in their` : 'In its'} own fat. I keep the stone` }); }
  if (!f.bake) for (const id of raws) { const n = Math.min(4, g.count(id)); put(`Bake the ${low(id)} in clay under the coals (${n})`, 4, () => {
    if (f.bake || !g.has('mud')) return; const x = g.take(id, 4); if (!x.n) return; g.take('mud'); f.bake = { done: 0, items: [{ id, n: x.n, ...aging(x) }] }; g.touch(t); g.say(THINK.clayed);
  }, { uses: [id, 'mud'], sound: 'dig', why: !g.has('mud') ? 'Needs wet mud. Dig it up at the edge of any water' : f.coals > 0.8 || f.heat > 2.6 ? null : 'It needs a bed of coals', note: 'Most of an hour, and I can leave it. It won’t burn in there' }); }

  // The pot. What is made in it stays in it, wherever it stands.
  const seen = new Set();
  for (const v of g.atHand()) if (ROOM[v.id] && !seen.has(v.id)) {
    seen.add(v.id);
    const it = ITEMS[v.id], what = it.name.toLowerCase(), at = whereIs(g, v), pot = `${what}${at ? ` ${at}` : ''}`, gone = () => (g.atHand().includes(v) ? null : `The ${what} isn’t here any more.`);
    const soup = v.brew && v.brew.kind === 'broth' && v.water > 0.01 ? v.brew : null, mind = { uses: [v.id], can: gone };
    const steam = () => { if (v.id === 'barkpot') f.stoneHeat = 0.35; g.gain('fire', 0.03); };
    const done = () => { g.emit('pack'); const p = g.things.find(q => q.type === 'pile' && q.items.includes(v)); if (p) g.touch(p); g.emit('haul', `${cap(v.brew.name)}, in the ${pot}`); };
    if (soup) {
      const full = partsOf(soup).length >= ROOM[v.id] ? 'It’s as thick as it gets' : sour(g, v) ? 'It’s gone sour. Nothing will save it' : v.water < 0.3 ? 'There’s hardly any left in it' : hotFor(v);
      put(...eat(v));
      if (g.t > soup.hot) put(`Heat ${theSoup(v)} through again`, 6, () => { if (gone() || !v.brew) return; soup.hot = g.t + 60; if (!sour(g, v)) soup.made = g.t; steam(); done(); }, { ...mind, why: sour(g, v) ? 'It’s gone sour. Heat won’t save it' : hotFor(v), note: `In the ${pot}. Boiled again each day or two, it keeps` });
      for (const id in INTO) if (g.has(id)) put(`Add ${low(id)} to ${theSoup(v)}`, RAW.includes(id) || id === 'bone' ? 10 : 5, () => { if (gone() || !v.brew) return; const x = g.take(id); if (!x.n) return; addTo(g, v, id, x); steam(); done(); }, { ...mind, uses: [id, v.id], why: full, note: `In the ${pot}` });
    } else for (const id of ['meat', 'fillet', 'drymeat', 'dryfish', 'bone', 'guts']) if (g.has(id)) {
      const n = id === 'bone' ? 2 : 1, name = soupName([id]);
      put(`Make ${name}${/^dry/.test(id) ? ` from ${low(id)}` : ''} in the ${what}`, 22, () => {
        if (gone() || v.water < 0.4 || g.count(id) < n) return; const x = g.take(id, n);
        v.clean = true; v.brew = { kind: 'broth', name, kcal: 0, lean: 0, parts: [], made: g.t, hot: g.t + 60 }; addTo(g, v, id, x); steam(); g.first('water', ''); g.say(THINK.brothMade, 'good'); done();
      }, { ...mind, uses: [id, v.id], why: g.count(id) < n ? 'Needs two bones' : v.water < 0.4 ? 'It needs water in it first' : v.brew ? `There’s ${v.brew.name} in it already` : hotFor(v), note: `${at ? `The ${pot}. ` : ''}Hot food and water in one. More can go in after` });
    }
  }
}

// Said on raw meat in the bag, so that nobody has to guess what a fire is for.
export const cookHint = g => (g.thingsNear(g.p.x, g.p.z, 12, 'fire').length ? null : { label: 'Cook it', why: 'Needs a fire. Over one it can be roasted, grilled, fried on a flat stone, baked in clay or made into soup' });
