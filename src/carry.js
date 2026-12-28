// Where things are carried: in the bag, which is one open space, and a few things on the body.
// The space is a grid the player never has to think about. A square is about a fist across, and big things take many.

// body: stays on when the bag comes off.
export const POCKETS = {
  arms:    { name: 'In my arms', w: 6, h: 6, body: true },          // only while the bag is off and out of reach
  belt:    { name: 'On my belt', w: 4, h: 3, body: true },
  pockets: { name: 'In my pockets', w: 4, h: 1, body: true },
  bag:     { name: 'In the bag', w: 10, h: 10 },
};
export const PACK_LB = 4.5;                     // the empty bag
export const inPack = p => !POCKETS[p].body;

// How anybody would stow a thing: deep inside, near the top, in reach, or lashed to the outside.
// dig: minutes to get it out. rain: how much of the rain gets to it. The player only sees what comes of it.
const STOWED = {
  main: { dig: 1.2, rain: 0.08 }, lid: { dig: 0.4, rain: 0.15 }, front: { dig: 0.4, rain: 0.5 }, left: { dig: 0.2, rain: 0.8 }, right: { dig: 0.2, rain: 0.8 }, hip: { dig: 0, rain: 0.3 }, straps: { dig: 0.4, rain: 1 },
};
const WORN = { arms: { dig: 0, rain: 0.9 }, belt: { dig: 0, rain: 0.8 }, pockets: { dig: 0, rain: 0.3 } };
const spot = id => SIZES[id].first.find(k => STOWED[k]) || 'main';
export const stowed = s => WORN[s.in] || STOWED[spot(s.id)];
export const lashed = s => s.in === 'bag' && spot(s.id) === 'straps';
export const deep = s => s.in === 'bag' && spot(s.id) === 'main';

// Squares across and down, how many share a stack, and where it goes first: on the body, or somewhere in the bag.
const S = (w, h, cap, ...first) => ({ w, h, cap, first });
const SIZES = {
  axe: S(2, 3, 1, 'belt', 'straps', 'main'), saw: S(1, 3, 1, 'front', 'main', 'belt'), knife: S(1, 2, 1, 'belt', 'main'), ferro: S(1, 1, 1, 'pockets', 'hip', 'lid'),
  tarp: S(2, 3, 1, 'main', 'straps'), pot: S(2, 2, 1, 'main', 'front'), bag: S(5, 2, 1, 'straps', 'main'), blanket: S(3, 2, 1, 'main', 'straps'),
  pemmican: S(1, 1, 10, 'lid', 'main'), bottle: S(1, 2, 1, 'left', 'right', 'belt'), steel: S(1, 2, 1, 'left', 'right', 'belt'), lamp: S(1, 1, 1, 'hip', 'lid', 'pockets'),
  bark: S(1, 1, 6, 'lid', 'main', 'pockets'), grass: S(1, 1, 4, 'lid', 'main', 'pockets'), curls: S(1, 1, 6, 'lid', 'main', 'pockets'),
  twigs: S(1, 3, 2, 'main', 'front', 'straps'), sticks: S(1, 4, 2, 'main', 'straps'), split: S(1, 3, 2, 'main', 'straps'),
  round: S(2, 5, 1, 'straps', 'main'), thinlog: S(1, 5, 1, 'straps', 'main'), pole: S(1, 6, 1, 'straps', 'main'), boughs: S(3, 3, 2, 'main', 'straps'), debris: S(3, 2, 2, 'main', 'straps'), mud: S(2, 2, 2, 'main', 'straps'),
  digstick: S(1, 4, 1, 'straps', 'main'), shovel: S(1, 5, 1, 'straps', 'main'),
  hare: S(2, 3, 1, 'front', 'main', 'straps'), squirrel: S(1, 2, 1, 'front', 'main'), grayling: S(1, 2, 2, 'front', 'main'), bigfish: S(1, 4, 1, 'front', 'main'), cranberries: S(1, 1, 7, 'lid', 'front', 'pockets'), hips: S(1, 1, 7, 'lid', 'front', 'pockets'), innerbark: S(1, 1, 6, 'lid', 'front', 'main'), fish: S(1, 3, 1, 'front', 'main'),
  meat: S(1, 1, 3, 'front', 'lid', 'main'), fillet: S(1, 1, 3, 'front', 'lid', 'main'), cooked: S(1, 1, 3, 'lid', 'front', 'main'), cookfish: S(1, 1, 3, 'lid', 'front', 'main'),
  roots: S(1, 2, 3, 'front', 'main'), strips: S(1, 2, 4, 'front', 'main'), cord: S(1, 1, 4, 'hip', 'lid', 'pockets'), stone: S(1, 1, 2, 'front', 'main'),
  chert: S(1, 1, 2, 'front', 'main'), slate: S(1, 2, 2, 'front', 'main'), sandstone: S(1, 1, 1, 'front', 'main'), flake: S(1, 1, 6, 'hip', 'lid', 'pockets'),
  stoneknife: S(1, 2, 1, 'belt', 'main'), slateknife: S(1, 2, 1, 'belt', 'main'), hatchet: S(1, 3, 1, 'belt', 'straps', 'main'),
  gillnet: S(2, 2, 1, 'main', 'front'), netting: S(2, 2, 1, 'main', 'front'), hooks: S(1, 1, 1, 'hip', 'lid', 'pockets'), wire: S(1, 1, 6, 'hip', 'lid', 'pockets'), rope: S(2, 2, 1, 'main', 'front'),
  bow: S(1, 5, 1, 'straps', 'main'), arrow: S(1, 4, 12, 'straps', 'main'), slingshot: S(1, 2, 1, 'hip', 'belt', 'main'), aid: S(2, 1, 1, 'lid', 'main'), sewing: S(1, 1, 1, 'lid', 'pockets'), salt: S(1, 1, 1, 'main', 'lid'),
  jacket: S(3, 2, 1, 'main', 'straps'), sweater: S(2, 2, 1, 'main', 'straps'), shirt: S(3, 2, 1, 'main', 'straps'), boots: S(2, 2, 1, 'straps', 'main'),
  mitts: S(2, 1, 1, 'lid', 'main'), parka: S(3, 3, 1, 'main', 'straps'), poncho: S(2, 1, 1, 'lid', 'main'), whetstone: S(1, 1, 1, 'hip', 'lid', 'pockets'), spade: S(1, 3, 1, 'straps', 'main'), candle: S(1, 1, 1, 'lid', 'main'), trailmix: S(1, 1, 8, 'lid', 'main'),
  spear: S(1, 6, 1, 'straps', 'main'), grouse: S(2, 2, 1, 'front', 'main'), duck: S(2, 2, 1, 'front', 'main'), hide: S(2, 2, 2, 'main', 'straps'), leather: S(2, 1, 2, 'main', 'straps'), bone: S(1, 1, 4, 'front', 'main'), sinew: S(1, 1, 8, 'lid', 'hip', 'main'), guts: S(1, 1, 3, 'front', 'main'),
  scraped: S(2, 2, 2, 'main', 'straps'), pebble: S(1, 1, 12, 'pockets', 'hip', 'front'),
  fat: S(1, 1, 4, 'main', 'lid'), drymeat: S(1, 1, 10, 'main', 'lid'), dryfish: S(1, 1, 10, 'main', 'lid'),
  barkpot: S(2, 2, 1, 'main', 'front'), bowdrill: S(1, 4, 1, 'main', 'straps'), figure: S(1, 1, 1, 'lid', 'pockets'), berries: S(1, 1, 7, 'lid', 'front', 'pockets'),
  peat: S(1, 1, 3, 'main', 'front'), resin: S(1, 1, 4, 'pockets', 'main', 'front'), tin: S(1, 1, 1, 'main', 'front', 'lid'),
  charcoal: S(1, 1, 8, 'lid', 'pockets', 'front'), map: S(2, 1, 1, 'lid', 'main', 'front'),
  withes: S(1, 4, 4, 'straps', 'main'), weave: S(2, 2, 1, 'main', 'straps'), basket: S(3, 2, 1, 'straps', 'main'), gblank: S(2, 4, 1, 'straps', 'main'), gbody: S(2, 4, 1, 'main', 'straps'), gtop: S(2, 3, 1, 'main', 'straps'), gneck: S(1, 4, 1, 'main', 'straps'),
  gstrings: S(1, 1, 1, 'lid', 'hip', 'pockets'), guitar: S(2, 6, 1, 'main', 'straps'), spoon: S(1, 1, 1, 'lid', 'pockets'), bowl: S(2, 1, 1, 'main', 'front'), whistle: S(1, 1, 1, 'pockets', 'lid', 'hip'), tally: S(1, 2, 1, 'belt', 'front', 'main'),
  pelt: S(2, 2, 2, 'main', 'straps'), fur: S(2, 2, 3, 'main', 'straps'), furmitts: S(2, 1, 1, 'lid', 'main'), hood: S(2, 2, 1, 'main', 'front'), vest: S(2, 3, 1, 'main', 'straps'), liners: S(2, 2, 1, 'main', 'front'), robe: S(3, 2, 1, 'main', 'straps'),
  awl: S(1, 2, 1, 'hip', 'lid', 'main'), legbone: S(1, 3, 1, 'main', 'straps', 'front'), marrow: S(1, 1, 6, 'lid', 'main'), fatlamp: S(2, 1, 1, 'main', 'front'), waterskin: S(2, 2, 1, 'main', 'front'),
  tallow: S(1, 1, 4, 'main', 'lid'), grubs: S(1, 1, 20, 'lid', 'pockets', 'front'), netbag: S(1, 1, 1, 'front', 'main'), dipnet: S(1, 5, 1, 'straps', 'main'), seine: S(2, 3, 1, 'main', 'straps'),
};
export const sizeOf = id => SIZES[id];
export const spanOf = s => { const z = SIZES[s.id]; return s.turn ? [z.h, z.w] : [z.w, z.h]; };
// Anything can go in the bag. The belt and the pockets take only what belongs there.
export const allowed = (place, id) => place === 'bag' || place === 'arms' || SIZES[id].first.includes(place);

// Does a w by h thing fit here, ignoring one stack (the one being moved)?
export function fits(list, pocket, w, h, x, y, skip) {
  const p = POCKETS[pocket];
  if (x < 0 || y < 0 || x + w > p.w || y + h > p.h) return false;
  return !list.some(s => { if (s === skip || s.in !== pocket) return false; const [a, b] = spanOf(s); return x < s.x + a && s.x < x + w && y < s.y + b && s.y < y + h; });
}
export function findRoom(list, pocket, id, skip) {
  if (!allowed(pocket, id)) return null;
  const z = SIZES[id], p = POCKETS[pocket];
  for (const turn of z.w === z.h ? [false] : [false, true]) {
    const w = turn ? z.h : z.w, h = turn ? z.w : z.h;
    for (let y = 0; y + h <= p.h; y++) for (let x = 0; x + w <= p.w; x++) if (fits(list, pocket, w, h, x, y, skip)) return { in: pocket, x, y, turn };
  }
  return null;
}
// Pack it tighter to make room for one more. Null if it cannot be done.
export function shuffle(list, pocket, id) {
  if (!allowed(pocket, id)) return null;
  const all = [...list.filter(s => s.in === pocket), { id, fresh: true }].sort((a, b) => area(b.id) - area(a.id)), out = [];
  for (const s of all) { const at = findRoom(out, pocket, s.id); if (!at) return null; out.push({ id: s.id, s, ...at }); }
  for (const o of out) if (!o.s.fresh) Object.assign(o.s, { x: o.x, y: o.y, turn: o.turn });
  const n = out.find(o => o.s.fresh);
  return { in: pocket, x: n.x, y: n.y, turn: n.turn };
}
const area = id => SIZES[id].w * SIZES[id].h;
// The places to try for a thing, its usual one first. The arms come last, and only count while the bag is off.
export const tryOrder = id => [...new Set([...SIZES[id].first.map(k => (WORN[k] ? k : 'bag')), 'bag', 'arms'])];
// What makes one stack different from another of its kind, without where it is kept.
export function bare({ id, n, wet, in: _in, x, y, turn, ...rest }) { return rest; }
export const fill = (list, place) => { const p = POCKETS[place]; return list.reduce((s, i) => (i.in === place ? s + area(i.id) : s), 0) / (p.w * p.h); };
// Runs saved when the bag had separate pockets: everything moves into the one space, biggest first. Returns what finds no room.
export function gather(list) {
  const old = list.filter(s => !POCKETS[s.in] || !allowed(s.in, s.id)).sort((a, b) => area(b.id) - area(a.id)), left = [];
  for (const s of old) s.in = null;
  for (const s of old) { const at = findRoom(list, 'bag', s.id); if (at) Object.assign(s, at); else { list.splice(list.indexOf(s), 1); left.push(s); } }
  return left;
}
