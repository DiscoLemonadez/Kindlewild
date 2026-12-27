// Every piece of clothing he has on or has just taken off: its condition, how wet it is, and what it covers. The overview reads only from here.
import { CLOTHES, warmth } from './body.js';
import { find, whereIs } from './drying.js';
import { WEAR } from './hurts.js';
import { ITEMS } from './items.js';

const TORSO = ['chest', 'belly'], ARMS = ['armL', 'armR'], LEGS = ['legL', 'legR'], HANDS = ['handL', 'handR'], FEET = ['footL', 'footR'];
// Outermost first, the way a hand would meet them.
const COVERS = { poncho: [...TORSO, ...ARMS], parka: [...TORSO, ...ARMS], vest: TORSO, jacket: [...TORSO, ...ARMS], sweater: [...TORSO, ...ARMS], shirt: [...TORSO, ...ARMS, ...LEGS], under: [...TORSO, ...ARMS, ...LEGS], hood: ['head'], furmitts: HANDS, mitts: ['head', ...HANDS], boots: FEET, liners: FEET };

/** torn and wet run from 0 (whole, dry) to 1 (in rags, soaked). Given the game, a piece he has taken off also tells where it is and how it is doing there.
    Long underwear counts as part of the shirt and trousers, and shows once those are off. */
export function pieces(b, g) {
  const torn = b.torn || {}, out = [], off = id => { const at = g && b.away && b.away[id] && find(g, id); return { where: g ? whereIs(g, id) : '', ...(at && { torn: at.s.torn || 0, wet: at.s.wet || 0, frozen: !!at.s.cold }) }; };
  for (const id in COVERS) {
    const more = { id, torn: torn[id] || 0, stiff: 0, covers: COVERS[id] };
    if (CLOTHES[id]) out.push({ ...more, name: CLOTHES[id].name, on: !b.off[id], wet: b.worn[id] / CLOTHES[id].hold, ...(b.off[id] && off(id)) });
    else if (id === 'under') { if (b.off.shirt) out.push({ ...more, name: 'Long underwear', on: true, wet: b.under || 0 }); }
    else if (id === 'boots') out.push({ ...more, name: 'Boots', on: !b.off.boots, wet: b.feet, ...(b.off.boots && off(id)) });
    else if (WEAR[id] && b.wear && b.wear[id]) out.push({ ...more, name: ITEMS[id].name, on: true, wet: b.wear[id].wet || 0, stiff: b.wear[id].stiff || 0 });
  }
  return out;
}
export const condWord = t => (t < 0.06 ? 'fine condition' : t < 0.3 ? 'a little worn' : t < 0.65 ? 'torn' : 'tattered');
export const dampWord = w => (w < 0.15 ? 'dry' : w < 0.38 ? 'damp' : w < 0.68 ? 'wet' : 'soaked');
export const pieceWords = q => [condWord(q.torn), q.stiff > 0.3 ? 'stiff' : '', dampWord(q.wet)].filter(Boolean).join(', ');

// How warm each part is, on the ten steps of WARMTH. Hands and feet run colder than the core when they are numb or wet.
export function heatOf(b, env) {
  const step = warmth(b).step, cold = n => Math.max(0, step - n), hand = b.numb > 0.15 ? cold(Math.round(1 + b.numb * 4)) : step;
  const foot = step < 8 && env.temp < 60 && (b.off.boots || b.feet > 0.45) ? cold(2) : step;
  return Object.fromEntries(['head', ...TORSO, ...ARMS, ...LEGS].map(k => [k, step]).concat(HANDS.map(k => [k, hand]), FEET.map(k => [k, foot])));
}
// Deep blue through green to red, freezing to overheating.
export const HEAT = ['#2f55e8', '#3d78ee', '#4b9bf2', '#5fb9ee', '#8ad0df', '#9fd0b0', '#8fc46c', '#dfb84c', '#ec8a3a', '#e2402b'];
