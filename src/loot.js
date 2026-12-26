// Everything that stands open beside him and can be reached into: the ground, a wood pile, baskets, caches and the drying rack.
// The screen shows each as the same kind of grid. What may go in, and how long it takes, stays with the thing itself.
import { ITEMS, single, aging } from './items.js';
import { bare, sizeOf } from './carry.js';
import { basketRoom, fitsBasket } from './evening.js';
import { storeHand, storeHolds, storeName } from './food.js';
import { isCloth } from './drying.js';
import { isWood } from './game.js';
import { lodgeUp } from './lodges.js';
import { clamp } from './rng.js';
import { THINK } from './voice.js';

const GROUND = 1.8, REACH = 2.8;
const ids = new WeakMap(); let last = 0;
const idOf = o => { if (!ids.has(o)) ids.set(o, ++last); return ids.get(o); };

/** The open places in reach, the ground first. thing is what stands there, held a basket he carries. */
export function boxes(g) {
  const near = g.thingsNear(g.p.x, g.p.z, REACH), piles = near.filter(t => t.type === 'pile' && !t.stack && Math.hypot(t.x - g.p.x, t.z - g.p.z) <= GROUND);
  const out = [{ key: 'ground', kind: 'ground', name: 'Ground', piles, items: piles.flatMap(t => t.items) }], add = (kind, name, t) => out.push({ key: t.id, kind, name, thing: t, items: t.items ||= [] });
  for (const t of near) {
    if (t.type === 'pile' && t.stack) add('wood', 'Wood pile', t);
    else if (t.type === 'wicker') add('basket', 'Basket', t);
    else if (t.type === 'rack') add('rack', t.loft ? 'Drying poles' : 'Drying rack', t);
    else if (t.type === 'store' && (t.kind !== 'cache' || lodgeUp(t))) add('store', storeName(t), t);
  }
  for (const s of g.goods()) if (s.id === 'basket' && s.n > 0) out.push({ key: 'held' + idOf(s), kind: 'basket', name: 'Basket I carry', held: s, items: s.stuff ||= [] });
  return out;
}
export const keyOf = q => (q.type ? q.id : 'held' + idOf(q));

/** Why a thing cannot go in there, or null. */
export function refuses(g, box, s) {
  if (box.held === s) return 'Not into itself';
  if (box.kind === 'wood') return isWood(s.id) ? null : 'Only wood goes on the wood pile';
  if (box.kind === 'basket') return fitsBasket(s.id) ? null : 'That doesn’t fit in a basket';
  if (box.kind === 'store') return ['pole', 'round', 'thinlog'].includes(s.id) ? 'That doesn’t fit in there' : null;
  if (box.kind === 'rack') return isCloth(s.id) || /^(meat|fillet)$/.test(s.id) ? null : 'That isn’t something to dry';
  return null;
}
const more = s => (single(s.id) ? bare(s) : aging(s));
// One more of it goes in. False once there is no room.
function add(g, box, s) {
  const M = g.constructor.merge, extra = more(s);
  if (box.kind === 'ground') { const p = box.piles.find(t => !t.gone); return g.drop(s.id, 1, s.wet || 0, extra, ...(p ? [p.x, p.z] : [])); }
  if (box.kind === 'basket' && box.items.reduce((n, q) => n + q.n, 0) >= basketRoom(box.held || box.thing)) { g.say(THINK.basketFull); return false; }
  if (box.kind === 'store' && !storeHolds(g, box.thing, s)) { g.say(THINK.storeFull); return false; }
  M(box.items, s.id, 1, s.wet || 0, extra); return true;
}
// Clear away what was emptied.
function clean(g, box) {
  if (box.held) for (let i = box.items.length; i--;) { if (box.items[i].n < 1) box.items.splice(i, 1); }
  for (const t of box.piles || (box.thing ? [box.thing] : [])) if (!t.gone) { t.items = t.items.filter(q => q.n > 0); if (box.kind === 'ground' && !t.items.length) g.removeThing(t); else g.touch(t); }
}
const holds = (g, box, s) => s.n > 0 && (box ? box.held ? g.goods().includes(box.held) && box.items.includes(s) : (box.piles || [box.thing]).some(t => !t.gone && t.items.includes(s)) : g.goods().includes(s));
const takes = (box, n) => (box.kind === 'store' ? storeHand(box.thing) : box.kind === 'ground' || box.kind === 'wood' ? { time: Math.min(3, 0.3 + n * 0.25), met: 3, reach: 1.8, pose: 'kneel', sound: box.kind === 'wood' ? 'wood' : 'rustle' } : { time: 0.4 + n * (box.kind === 'rack' ? 0.15 : 0.05), met: 1.8, reach: 1.6, pose: box.kind === 'rack' ? 'reach' : 'kneel', sound: 'rustle' });

/** The job of moving a stack from one place to another. from and to are boxes, or null for what he carries.
    landed is called with the stack where it ended up, so that the screen can put it on the square it was dropped on. */
export function moveJob(g, s, from, to, { n = s.n, landed } = {}) {
  const name = ITEMS[s.id].name.toLowerCase(), hand = from && to ? { ...takes(from, n), time: takes(from, n).time + takes(to, n).time * 0.5 } : takes(from || to, n);
  const spot = from ? (from.piles || [from.thing]).find(t => t && t.items.includes(s)) : to.thing;
  return { ...hand, label: to ? `Put away ${name}` : `${from.kind === 'ground' || from.kind === 'wood' ? 'Pick up' : 'Take out'} ${name}`, loot: s, at: spot ? { x: spot.x, z: spot.z } : null, can: () => (holds(g, from, s) ? null : 'It’s gone from there.'),
    done: () => {
      const had = new Map((to ? [] : g.goods()).map(q => [q, q.n])), id = s.id; let k = Math.min(n, s.n), moved = 0;
      if (isCloth(id)) { delete s.cold; delete s.grass; }
      while (k-- > 0) {
        if (to) { if (!add(g, to, s)) break; }
        else {
          if (!g.bagNear() && g.load() + g.weigh([{ ...s, n: 1 }]) > g.who.maxLb) { g.say(THINK.heavy); break; }
          if (!g.put(id, s.wet || 0, more(s), !!landed || from.kind === 'basket')) { g.say(THINK.full); break; }
        }
        s.n--; moved++;
      }
      if (from) clean(g, from); g.tidy(); if (to && to.thing) g.touch(to.thing);
      if (landed && moved) { const end = to ? (to.piles ? g.thingsNear(g.p.x, g.p.z, REACH, 'pile').flatMap(t => t.items) : to.thing ? to.thing.items : to.items).find(q => q.id === id && q !== s) : g.goods().find(q => q.id === id && !had.has(q)); if (end) landed(end); }
      g.emit('pack');
    } };
}

// ---------- where things lie in an open place ----------
// Nobody sorted what lies there, so the screen gives each thing a square and remembers it.
const seats = new WeakMap(), area = s => sizeOf(s.id).w * sizeOf(s.id).h;
const spanAt = (id, turn) => { const z = sizeOf(id); return turn ? [z.h, z.w] : [z.w, z.h]; };
const free = (out, w, h, x, y, but) => !out.some(q => q.s !== but && x < q.x + q.w && q.x < x + w && y < q.y + q.h && q.y < y + h);
export function layOut(items, wide) {
  const out = [], put = (s, x, y, turn) => { const [w, h] = spanAt(s.id, turn), q = { s, x, y, turn, w, h }; out.push(q); seats.set(s, { x, y, turn }); };
  const later = [];
  for (const s of items) if (s.n > 0) { const at = seats.get(s), [w, h] = at ? spanAt(s.id, at.turn) : []; if (at && at.x + w <= wide && free(out, w, h, at.x, at.y)) put(s, at.x, at.y, at.turn); else later.push(s); }
  for (const s of later.sort((a, b) => area(b) - area(a))) {
    const turn = false, [w, h] = spanAt(s.id, turn); let y = 0, x = 0;
    find: for (y = 0; ; y++) for (x = 0; x + w <= wide; x++) if (free(out, w, h, x, y)) break find;
    put(s, x, y, turn);
  }
  return out;
}
/** Give a thing a square by hand. False if something else is there. */
export function seat(items, wide, s, x, y, turn) {
  const [w, h] = spanAt(s.id, turn), out = layOut(items.filter(q => q !== s), wide); x = clamp(x, 0, wide - w); if (!free(out, w, h, x, y)) return false;
  seats.set(s, { x, y, turn }); return true;
}
export const roomAtSquare = (items, wide, s, w, h, x, y) => free(layOut(items, wide), w, h, x, y, s);
