// The run: one person, one clock, and everything they have changed.
// No drawing happens here, so it can also be stepped by a test script.
import { notice } from './knacks.js';
import { spillBake } from './cooking.js';
import { Marks } from './marks.js';
import { THINK, NOTICE, MUSE, pick } from './voice.js';
import { World, KINDS } from './world.js';
import { Weather } from './weather.js';
import { ITEMS, single, aging, alike, mixIn } from './items.js';
import { stepDrying, oldClothes, lineDown, dampStep, ownCloth } from './drying.js';
import { is, personOf } from './people.js';
import { CLOTHES, newBody, stepBody, hindrance, coreF, wetness, waterShare, DRY, lostShare, legSlow, sprained, loadStep, RUNS } from './body.js';
import { startOf, dayAt } from './starts.js';
import { newFire, stepFire, fireWatts, isLit, flames, draft, starved, life } from './fire.js';
import { clamp, lerp } from './rng.js';
import { findPath } from './path.js';
import { POCKETS, PACK_LB, inPack, sizeOf, findRoom, fits, allowed, tryOrder, spanOf, bare, shuffle, stowed, gather } from './carry.js';
import { TRAPS, stepTraps } from './traps.js';
import { stepWater, waterHints, sapRun } from './finding.js';
import { deepStep, faceStep, going, shelterAt, stepVisits, treadPlace } from './visits.js';
import { newSeason, stepSeason, seasonHints, newcomer, dayOf, greenBy, footing, stepOn, roofSnow, snowOn, clearSnow, breakup } from './season.js';
import { stepFood, comeDown } from './food.js';
import { stepWhole, lampBy, lampWarm } from './whole.js'; import { handsCovered, hideCover, bootLeak } from './furs.js';
import { newBeasts, stepBeasts, moveBeasts } from './animals.js';
import { cheer, stepMind, balks } from './mind.js';
import { stepEvening, intoBasket } from './evening.js';
import { hurt, stepHurts, soothe, takeIn, onFoot, nearFire } from './hurts.js';
import { INJURY, injuries } from './injuries.js';
import { afterJob, asking, careful, minds, stepRisk } from './risk.js';
import { modeOf } from './modes.js';
import { newNav, stepNav, veer, treeGone } from './nav.js';
import { isRoof, under, quality, settle, footprint, headroom, bedSpot, across, local, scraps } from './shelter.js';
import { settleRoof, slabQuality } from './roofing.js';
import { roomQuality, roomHeat, sameAir, wallCircles, leaveHole } from './rooms.js';
import { windAt, closedIn, heatShare, stepRocks, rockWatts } from './lee.js';
import { lodgeCircles, stepLodges } from './lodges.js';
import { stepRoots } from './hollow.js';
import { wadeOn, logUnder, stepPlight } from './ford.js';
import { onSlope, heights } from './steep.js';
import { haul } from './yields.js';
import { bedtime, stepSleep, upAgain } from './sleep.js';
import { stepBlaze, homecoming } from './blaze.js';
import { stepCanvas, weaken, dropWeights, wornOf } from './canvas.js';
import { newTales, stepMoments } from './moments.js';
import { remember, built, fromOld, slim, stepJournal } from './journal.js';

import { MINUTES_PER_SECOND } from './pace.js'; export { MINUTES_PER_SECOND };
import { newPickup, planeCircles, stepPickup } from './pickup.js';

export const START_TIME = 13 * 60;              // early afternoon
// Meters per real second. Noise (animals.js), the candle (gear.js), birds and breath (alive.js) and his gait (person.js) go by these speeds too.
export const PACES = {
  walk: { name: 'Walk', speed: 2.2, met: 3.7 },
  hike: { name: 'Hike', speed: 3.2, met: 6 },
  run:  { name: 'Run', speed: 4.1, met: 9 },
};
const CREEP = 0.78;                              // stalking stays slow, however quick his walk is
// How many real seconds a job of so many game minutes takes to play. Small jobs are over in a moment and long ones never drag:
// the clock runs ahead while the hands are busy, so the day still pays for the work.
export const playSeconds = min => Math.min(min / MINUTES_PER_SECOND, 0.8 + 1.5 * Math.sqrt(min));
const FAST = 45;                                 // only sleep passes this quickly
const KIT_STACK = id => (ITEMS[id].pack ? { id, n: ITEMS[id].pack, wet: 0 } : ITEMS[id].holds ? { id, n: 1, wet: 0, water: 0, clean: false } : { id, n: 1, wet: 0 });

// Something long, as a row of circles.
const blocksOf = o => { const c = Math.cos(o.rot), s = Math.sin(o.rot); return KINDS[o.kind].blocks.map(([x, z, r]) => ({ x: o.x + x * c + z * s, z: o.z - x * s + z * c, r: r + 0.22 })); };
const digOf = s => (s.in ? stowed(s).dig : 0);          // things on the ground are right there

export const isWood = id => ['round', 'thinlog', 'split', 'sticks', 'pole', 'twigs'].includes(id);
export class Game {
  static mode = 'casual';          // for runs that do not say. Checks set it
  constructor({ seed, kit, save, start, mode, who }) {
    this.listeners = [];
    this.who = personOf(save ? save.state.who : who); this.mode = modeOf(save ? save.state.mode || 'casual' : mode || Game.mode).id; injuries(this.mode === 'hard');          // runs from before there was a choice are Casual
    this.rocks = {}; this.calm = new Map();          // how warm each boulder is, and how much wind gets to each fire
    if (save) {
      const { mode: _, who: __, ...state } = save.state; Object.assign(this, state); this.came ||= 0;       // runs from before there was a choice all began on August 15
      this.world = new World(save.state.seed, save.changes, save.land || 1);
      this.weather = new Weather(save.state.seed, save.weather, this.came);
      // The first version's tarps stood on their own two sticks.
      for (const t of this.things) if (t.type === 'roof' && t.vent === undefined) leaveHole(this, t);          // from before smoke holes
      for (const t of this.things) if (t.type === 'tarp' && !t.a) {
        const x = Math.sin(t.rot) * 1.6, z = Math.cos(t.rot) * 1.6;
        Object.assign(t, { span: 3.2, side: 0, a: { kind: 'stick', x: t.x - x, z: t.z - z }, b: { kind: 'stick', x: t.x + x, z: t.z + z } });
      }
      if (this.pack.some(s => !s.in)) this.repack();         // saved before things had a place
      for (const [list, at] of [[this.pack, this.p], ...this.things.filter(t => t.type === 'pack').map(t => [t.items, t])]) for (const s of gather(list)) this.drop(s.id, s.n, s.wet || 0, single(s.id) ? bare(s) : aging(s), at.x, at.z);          // saved when the bag had pockets
      if (!this.bag) this.stow();                            // saved when wood was carried in the arms
    } else {
      this.seed = seed;
      this.world = new World(seed);
      this.came = startOf(start).first;                      // days after August 15
      this.weather = new Weather(seed, undefined, this.came);
      const s = this.world.findStart();
      this.world.chunks.clear();
      this.t = this.began;
      this.p = { x: s.x, z: s.z, dir: 2.4, pace: 'walk' };
      this.body = newBody(this.who);
      this.body.wear = Object.fromEntries((startOf(start).wears || []).map(id => [id, { wet: 0 }]));
      this.pack = kit.map(KIT_STACK); if (kit.includes('bow')) this.pack.push({ id: 'arrow', n: 9, wet: 0 });
      this.things = [];
      this.nextId = 1;
      this.repack();
      this.fuel = { fine: 0.1, small: 0.12, branch: 0.14, log: 0.2 };   // how wet loose wood of each size is
      this.stats = { walked: 0, firsts: {}, wood: 0 };
      this.log = [];
      this.over = null; this.pickup = newPickup();
    }
    this.season ||= newSeason(); this.beasts ||= newBeasts(); this.tales = { ...newTales(), ...this.tales };       // runs saved before these existed begin with them now
    this.nav = { ...newNav(this.p), ...this.nav };
    if (!this.journal) { this.journal = {}; fromOld(this); }
    this.marks = new Marks(save && save.marks);
    if (save) oldClothes(this);
    this.body.skills.fish ??= is(this, 'builder') ? Math.max(1, 0.75 * this.body.skills.knots - 0.5) : this.who.skills.fish;          // before fishing was a skill of its own, knots stood in for it
    this.queue = [];
    this.current = null;
    this.asleep = false;
    this.env = null;
    this.input = { x: 0, z: 0 };
    this.moving = 0;
    if (!INJURY.on) soothe(this.body);
    this.updateEnv(0); stepSeason(this, 0);
    if (!save && this.came) { this.pastWeather(); newcomer(this); this.updateEnv(0); }
  }

  on(fn) { this.listeners.push(fn); }
  emit(type, data) { for (const f of this.listeners) f(type, data); }
  // One line, or a list of ways to say it.
  say(text, tone = '') {
    text = pick(text, this.heard || (this.heard = {}));
    this.quiet = 0;
    if (this.hearing) { this.hearing.push(text); this.log.push({ t: this.t, text, tone }); return; }                 // it goes on the card that comes up next
    this.log.push({ t: this.t, text, tone });
    if (this.log.length > 60) this.log.shift();
    this.emit('say', { text, tone });
  }
  // Something good for the spirits. kind: 'food', 'craft', 'wash', 'catch' and so on.
  cheer(kind, amount) { cheer(this, kind, amount); }
  // Something taken in that will make him ill in a day or more, 0 to 1. kind: 'water' or 'food'.
  infect(amount, kind) { takeIn(this.body, amount, kind); }
  // kind: cut, burn, bruise, sprain, blister or frost. part: as on the body screen, such as handL or legR.
  hurt(kind, part, size, how) { hurt(this, kind, part, size, how); }
  remember(kind, key, n) { remember(this, kind, key, n); }
  first(key, text) {
    if (this.stats.firsts[key]) return;
    this.stats.firsts[key] = this.t; remember(this, 'first', key);
    this.cheer('first', 6);
    if (text) this.say(text, 'good');
  }

  get day() { return dayAt(this.t, this.came); }     // his own days, from 1. The count turns over at sunrise
  get began() { return this.came * 1440 + START_TIME; }
  get hour() { return (this.t % 1440) / 60; }

  // ---- carrying ----
  // this.pack is everything on the character, each with its place. A pack set down is a thing in the world with its own list.
  get bag() { return this.things.find(t => t.type === 'pack') || null; }
  // The set-down pack, if it is close enough to reach into. A menu asks for the spot where the job would be done.
  bagNear() { const b = this.bag, at = this.from || this.p; return b && Math.hypot(b.x - at.x, b.z - at.z) < (this.from ? 3 : 4.5) ? b : null; }
  // What can be used without picking it up first: everything carried, and what lies on the ground beside the work.
  atHand() {
    const at = this.from || this.p, r = this.from ? 2.8 : 4.3, piles = this.things.filter(t => t.type === 'pile' && Math.hypot(t.x - at.x, t.z - at.z) < r);
    return piles.length ? [...this.goods(), ...piles.flatMap(t => t.items)] : this.goods();
  }
  goods() { const b = this.bagNear(); return b ? [...this.pack, ...b.items] : this.pack; }
  load() { return (this.bag ? 0 : PACK_LB) + this.weigh(this.pack); }
  weigh(list) { return list.reduce((s, i) => s + (ITEMS[i.id].lb * (1 + (i.wet || 0) * (ITEMS[i.id].fuel ? 0.35 : 0.5)) + ((i.water || 0) + (i.snow || 0)) * 2.2 + (i.stuff ? this.weigh(i.stuff) : 0)) * i.n, 0); }
  count(id) { return this.atHand().reduce((s, i) => s + (i.id === id ? i.n : 0), 0); }
  has(id) { return this.count(id) > 0; }
  // The one that comes to hand first.
  stack(id) { return this.atHand().filter(i => i.id === id).sort((a, b) => digOf(a) - digOf(b) || a.n - b.n)[0]; }
  dig(id) { const s = this.stack(id); return s ? digOf(s) : 0; }
  edge() { return Math.max(0, ...this.atHand().map(i => ITEMS[i.id].edge || 0)); }
  static merge(list, id, n, wet = 0, extra) {
    if (n <= 0) return;
    const plain = !single(id);
    const s = plain && list.find(i => i.id === id && alike(i, extra));
    if (s) { mixIn(s, n, extra); s.wet = (s.wet * s.n + wet * n) / (s.n + n); s.n += n; }
    else list.push({ id, n, wet, ...(ITEMS[id].holds ? { water: 0, clean: false } : {}), ...extra });
  }
  // Give items, dropping whatever is too heavy at the character's feet.
  give(id, n, wet = 0, extra) {
    if (ITEMS[id].kill) remember(this, 'caught', id, n);
    const tally = this.hauling; this.hauled(id, n); this.hauling = null;          // what falls beside him is already counted
    let kept = 0;
    for (let i = 0; i < n; i++) {
      if (!this.put(id, wet, extra)) break;
      kept++;
    }
    if (kept < n) { this.full = true; const full = this.load() + ITEMS[id].lb <= this.who.maxLb; this.drop(id, n - kept, wet, extra); this.say(full ? THINK.full : THINK.heavy); }
    this.hauling = tally; this.emit('pack');
  }
  // Counts what the job in hand brings in, so that he knows how much he got.
  hauled(id, n) { if (this.hauling && n > 0) this.hauling[id] = (this.hauling[id] || 0) + n; }
  // Everything in the arms goes into the pack. What finds no room is left on the ground. Returns the names of those things.
  stow() {
    const held = this.pack.filter(s => s.in === 'arms'), left = [];
    if (!held.length) return left;
    this.pack = this.pack.filter(s => s.in !== 'arms');
    held.sort((a, b) => sizeOf(b.id).w * sizeOf(b.id).h - sizeOf(a.id).w * sizeOf(a.id).h);
    for (const s of held) for (let i = 0; i < s.n; i++) if (!this.put(s.id, s.wet || 0, bare(s))) { this.drop(s.id, 1, s.wet || 0, single(s.id) ? bare(s) : aging(s)); left.push(ITEMS[s.id].name.toLowerCase()); }
    this.emit('pack');
    return [...new Set(left)];
  }
  // Stow one of something: with others of its kind, or in the first place with room. False if there is none.
  put(id, wet = 0, extra, out) {
    if (!out && intoBasket(this, id, wet, extra)) return true;
    const near = this.bagNear(), lists = [[this.pack, k => (this.bag ? POCKETS[k].body && (k !== 'arms' || !near) : k !== 'arms')]];
    if (near) lists.unshift([near.items, inPack]);
    const cap = sizeOf(id).cap;
    for (const [list, open] of lists) {
      if (list === this.pack && this.load() + this.weigh([{ id, n: 1, wet, water: extra && extra.water }]) > this.who.maxLb) continue;
      const with_ = cap > 1 && list.find(s => s.id === id && s.n < cap && open(s.in) && alike(s, extra));
      if (with_) { mixIn(with_, 1, extra); with_.wet = (with_.wet * with_.n + wet) / (with_.n + 1); with_.n++; return true; }
      for (const k of tryOrder(id)) if (open(k)) {
        const at = findRoom(list, k, id);
        if (at) { list.push({ id, n: 1, wet, ...(ITEMS[id].holds ? { water: 0, clean: false } : {}), ...extra, ...at }); return true; }
      }
    }
    // Full as it lies. Pack it tighter before giving up.
    for (const [list, open] of lists) {
      if (list === this.pack && this.load() + this.weigh([{ id, n: 1, wet, water: extra && extra.water }]) > this.who.maxLb) continue;
      for (const k of ['bag', 'arms']) if (open(k)) { const at = shuffle(list, k, id); if (at) { list.push({ id, n: 1, wet, ...(ITEMS[id].holds ? { water: 0, clean: false } : {}), ...extra, ...at }); return true; } }
    }
    return false;
  }
  // Move a stack to another place, at a square or wherever it fits. Returns null, or why not.
  move(s, pocket, x, y, turn = s.turn) {
    const bag = this.bagNear(), from = this.pack.includes(s) ? this.pack : bag && bag.items.includes(s) ? bag.items : null;
    if (!from) return 'It’s out of reach';
    if (inPack(pocket) && this.bag && !bag) return 'My pack isn’t here';
    const to = inPack(pocket) && bag ? bag.items : this.pack;
    if (!allowed(pocket, s.id)) return 'That belongs in the bag';
    if (pocket === 'arms' && !this.bag) return 'It goes in my pack';
    if (to === this.pack && from !== to && this.load() + this.weigh([s]) > this.who.maxLb) return 'Too heavy to carry as well';
    const cap = sizeOf(s.id).cap, [w, h] = spanOf({ ...s, turn });
    const on = cap > 1 && to.find(o => o !== s && o.id === s.id && o.in === pocket && o.n < cap && (x === undefined || (() => { const [a, b] = spanOf(o); return x < o.x + a && o.x < x + w && y < o.y + b && o.y < y + h; })()));
    if (on) {
      const k = Math.min(cap - on.n, s.n); mixIn(on, k, s);
      on.wet = (on.wet * on.n + s.wet * k) / (on.n + k); on.n += k; s.n -= k;
      if (s.n < 1) { this.tidy(); return null; }
      if (x !== undefined) { this.tidy(); return null; }
    }
    const at = x === undefined ? findRoom(to, pocket, s.id, s) : fits(to, pocket, w, h, x, y, s) ? { in: pocket, x, y, turn } : null;
    if (!at) { this.tidy(); return 'No room for it there'; }
    if (from !== to) { from.splice(from.indexOf(s), 1); to.push(s); }
    Object.assign(s, at);
    this.tidy();
    return null;
  }
  // Clear away what is used up, and tell the screen.
  tidy() {
    this.pack = this.pack.filter(s => s.n > 0);
    const b = this.bag;
    if (b) { b.items = b.items.filter(s => s.n > 0); this.touch(b); }
    this.emit('pack');
  }
  // Sort everything carried afresh. What finds no room goes on the ground.
  repack() {
    const all = this.pack.sort((a, b) => sizeOf(b.id).w * sizeOf(b.id).h - sizeOf(a.id).w * sizeOf(a.id).h), left = [];
    this.pack = [];
    for (const s of all) for (let i = 0; i < s.n; i++) if (!this.put(s.id, s.wet || 0, bare(s))) left.push([s.id, 1, s.wet || 0, single(s.id) ? bare(s) : aging(s)]);
    for (const a of left) this.drop(...a);
  }
  // The pack itself comes off and goes on, with everything in it.
  setPackDown(x, z) {
    if (this.bag) return;
    const items = this.pack.filter(s => inPack(s.in));
    this.pack = this.pack.filter(s => POCKETS[s.in].body);
    this.addThing({ type: 'pack', x, z, rot: this.p.dir, items, since: this.t });
    this.emit('pack');
  }
  wearPack() {
    const b = this.bag;
    if (!b) return;
    if (this.load() + PACK_LB + this.weigh(b.items) > this.who.maxLb) return this.say(THINK.heavy);
    this.removeThing(b);
    this.pack.push(...b.items);
    const left = this.stow();
    if (left.length) this.say(`No room in the pack for ${left.join(', ')}. I left it on the ground.`);
    this.emit('pack');
  }
  take(id, n = 1, first) {
    let wet = 0, got = 0; const mix = { n: 0 };
    const by = s => (s === first ? -1 : digOf(s));
    for (const s of this.atHand().filter(s => s.id === id).sort((a, b) => by(a) - by(b) || a.n - b.n)) if (got < n) {
      const k = Math.min(n - got, s.n);
      wet += s.wet * k; got += k; mixIn(mix, k, s); mix.n += k; s.n -= k;
    }
    for (const t of this.things.filter(t => t.type === 'pile' && t.items.some(s => s.n < 1))) { t.items = t.items.filter(s => s.n > 0); if (t.items.length || t.stack) this.touch(t); else this.removeThing(t); }
    this.tidy();
    return { ...aging(mix), n: got, wet: got ? wet / got : 0 };
  }
  // The pile something put down here joins. A new one goes on the grid, and wood goes to a wood stack within a step or two.
  pileAt(x, z, make = true, id = '') {
    const near = r => t => t.type === 'pile' && Math.hypot(t.x - x, t.z - z) < r;
    let p = (isWood(id) && this.things.find(t => t.stack && near(2.6)(t))) || this.things.find(t => !t.stack && near(1.1)(t));
    if (!p && make) p = this.addThing({ type: 'pile', x: (Math.floor(x * 2) + 0.5) / 2, z: (Math.floor(z * 2) + 0.5) / 2, items: [] });
    return p;
  }
  drop(id, n, wet, extra, x = this.p.x + Math.sin(this.p.dir) * 0.7, z = this.p.z + Math.cos(this.p.dir) * 0.7) {
    if (n <= 0) return null;
    this.hauled(id, n);
    const p = this.pileAt(x, z, true, id);
    Game.merge(p.items, id, n, wet, extra);
    this.touch(p);
    return p;
  }

  // ---- things the player has made or moved ----
  addThing(t, quiet) {
    if (!quiet) built(this, t);
    t.id = 't' + this.nextId++; t.v = 1; t.y = this.world.height(t.x, t.z);
    this.things.push(t); this._rooms = null; this.built = (this.built || 0) + 1;
    this.emit('thing', t);
    return t;
  }
  touch(t) { t.v++; this.built = (this.built || 0) + 1; if (t.type === 'wall' || t.type === 'roof' || t.type === 'slab' || t.type === 'lodge') this._rooms = null; this.emit('thing', t); }
  removeThing(t) { dropWeights(this, t); spillBake(this, t); this.things = this.things.filter(o => o !== t); t.gone = true; this._rooms = null; this.built = (this.built || 0) + 1; this.emit('unthing', t); if (t.type === 'wall' || t.type === 'post' || t.type === 'slab') settleRoof(this); }
  thingsNear(x, z, r, type) { return this.things.filter(t => (!type || t.type === type) && Math.hypot(t.x - x, t.z - z) <= r); }
  nearestFire(x, z, r) {
    return this.thingsNear(x, z, r, 'fire').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  }

  // ---- surroundings ----
  // The best roof over a spot, and what it stops. Its name is empty in the open.
  roofAt(x, z) {
    const r = this.coverAt(x, z), t = r.thing; if (!is(this, 'builder') || !(r.rain > 0) || !t || !t.type || t.type === 'tarp' || t.skin === 'tarp') return r;
    return { ...r, rain: 1 - (1 - r.rain) * 0.7 };          // a builder's hands: what was laid leaks less
  }
  coverAt(x, z) {
    const inn = roomQuality(this, x, z); if (inn && inn.thing && inn.thing.skin === 'tarp' && inn.head < 9) { weaken(inn, inn.thing); inn.head -= 0.25 * (inn.thing.sag || 0); }          // cloth over walls
    if (inn && inn.rain > 0.3) return inn;
    let best = shelterAt(this, x, z) || inn || { rain: 0, wind: 0, warm: 0, back: 0, head: 9, name: '', thing: null };
    if (!inn) { const q = slabQuality(this, x, z); if (q && q.rain > best.rain) best = q; }
    const from = this.weather.at(this.t).from;
    for (const t of this.things) if (isRoof(t) && (t.type === 'tarp' || t.ribs) && Math.hypot(t.x - x, t.z - z) < 4 && under(t, x, z)) {
      const q = quality(t, this.body.skills.shelter, Math.sin(from), Math.cos(from));
      if (t.holes) { q.rain *= 1 - 0.5 * t.holes; q.wind *= 1 - 0.2 * t.holes; }                // burnt by sparks
      if (t.type === 'tarp') weaken(q, t);                                                        // sagging, slack or torn
      if (t.type === 'leanto' && this.season.snow > 0.02) { const k = roofSnow(this, t); q.wind += (0.92 - q.wind) * k * 0.5; q.warm += 3 * k * (t.thatch || 0) / 8; }
      if (!(best.thing && best.head < 9) || q.rain > best.rain) best = { ...q, head: headroom(t, x, z) * (1 - 0.35 * (t.sag || 0)), name: t.type === 'tarp' ? 'Under the tarp' : 'Under the sloped wall', thing: t };
    }
    return best;
  }
  // When a tree or post goes, whatever was tied to it comes down.
  untie(id) {
    for (const t of [...this.things]) if (isRoof(t) && (t.a.id === id || t.b.id === id)) {
      this.strike(t);
      if (t.type === 'leanto') scraps(this, t);
      else this.drop('tarp', 1, 0, wornOf(t), t.x, t.z);
      this.say('What I had tied to it comes down too.', 'bad');
    }
    for (const t of [...this.things]) if (t.trap === 'squirrelpole' && t.tree === id) { this.removeThing(t); this.drop('pole', 1, 0.3, undefined, t.x, t.z); this.drop('cord', 2, 0.3, undefined, t.x, t.z); if (t.n) { this.drop('squirrel', t.n, 0, undefined, t.x, t.z); remember(this, 'caught', 'squirrel', t.n); } }
    lineDown(this, id); comeDown(this, id); treeGone(this, id);
  }
  // Take a roof away, leaving the bed that was under it.
  strike(t) {
    const at = bedSpot(t);
    this.removeThing(t); if (t.rope) this.drop('rope', 1, 0, t.rope, t.x, t.z);
    if (t.bed) this.addThing({ type: 'bed', ...at, rot: t.rot, bed: t.bed, bedWet: t.bedWet }, true);
  }
  updateEnv(dt) {
    let w = this.weather.at(this.t); const sun = this.weather.sun(this.t), p = this.p, b = this.body;
    // Trees move slowly, so only look around now and then.
    if (!this._cover || Math.hypot(this._cover.x - p.x, this._cover.z - p.z) > 1.5) {
      this._cover = { x: p.x, z: p.z, wind: this.world.windShelter(p.x, p.z), rain: this.world.canopy(p.x, p.z), open: this.world.open(p.x, p.z), bank: this.world.bank(p.x, p.z), high: heights(this.world, p.x, p.z) };
    }
    const c = this._cover, roof = this.roofAt(p.x, p.z), inn = this.inside;
    this.lull = windAt(this, p.x, p.z, { thing: roof.thing || inn, room: roof.room }, this.lying ? 0.5 : this.sitting ? 0.9 : 1.5, 'him');          // what stands between him and the wind
    const up = c.high; if (w.rain && up > 0.2 && w.temp - 19 * up < 33) w = { ...w, rain: 0, snow: Math.max(w.snow || 0, w.rain) };          // what is rain in the forest is snow up there
    // 0 in the forest, 1 on the ridge: far colder, and the wind has nothing to stop it
    let wind = (w.wind * (1 + 1.1 * up) + 5 * up) * (1 - c.wind) * (1 - roof.wind) * this.lull, rain = w.rain * (1 - c.rain) * (1 - roof.rain), snow = (w.snow || 0) * (1 - c.rain) * (1 - roof.rain);
    let temp = w.temp - 19 * up - (c.bank < 12 && !sun.up ? 2 : 0) + c.wind * (sun.up ? 0 : 1.5) + roof.warm * (sun.up ? 0.35 : 1) + roomHeat(this, roof);
    const nook = roof.thing && (isRoof(roof.thing) || roof.thing.type === 'slab') ? closedIn(this, p.x, p.z) : 0; if (nook) temp += 6 * nook * nook * roof.rain * (sun.up ? 0.35 : 1);          // walls round a tarp hold some warmth in
    if (roof.least !== undefined) temp = Math.max(temp, roof.least);          // earth and snow never let it get colder than this
    if (!(inn && inn.type === 'hut')) temp += lampWarm(this);
    let bed = 0, cover = 0, fire = 0, fireThing = null;
    for (const t of this.things) if (t.type === 'fire') {
      const d = Math.hypot(t.x - p.x, t.z - p.z), f = fireWatts(t.fire, Math.max(0.9, d)) * (sameAir(this, t, p) ? d < 14 ? heatShare(this, t, p, { thing: roof.thing || inn, room: roof.room }) : 1 : 0.12);
      if (f > fire) { fire = f; fireThing = t; }
    }
    const lying = !!this.lying, wear = b.wear || {}, rock = rockWatts(this, p.x, p.z);
    if (wear.poncho) { rain *= 0.2; wind *= 0.92; }
    const mitts = handsCovered(this); this.glow = lampBy(this);
    if (inn && lying && inn.hot > 0) cover += 1.4 * inn.hot;                 // stones from the fire, tucked in
    if (inn && inn.type === 'hut') {
      const q = this.hutQuality(inn);
      wind *= 1 - q.wind; rain *= 1 - q.rain; snow *= 1 - q.rain; temp += q.warm + lampWarm(this); cover += q.cover; bed = q.bed;
      fire *= 0.75;
      Object.assign(roof, { rain: q.rain, wind: q.wind, warm: q.warm, back: 0, head: 9, name: 'Inside the debris hut', thing: inn });
    } else if (roof.back && fireThing && local(roof.thing, fireThing.x, fireThing.z).v < 0) fire *= 1 + roof.back;      // the wall throws the heat back
    if (inn && inn.type !== 'hut') bed = (inn.bed || 0) * 0.55 * (1 - 0.5 * (inn.bedWet || 0)) + (inn.slats || 0) * 0.45;      // a raised bed keeps the body off the ground
    if (lying || this.sitting) {
      if (this.has('bag')) { const s = this.stack('bag').wet; cover += lying ? 3.6 * (1 - 0.7 * s) : 0.8; bed += lying ? 0.5 : 0; }
      if (this.has('blanket')) cover += 1.2 * (1 - 0.35 * this.stack('blanket').wet);
      cover += hideCover(this, lying);
      if (this.heaped && !(inn && inn.type === 'hut')) for (const [id, most, k] of [['debris', 6, 0.32], ['boughs', 4, 0.2]]) if (this.has(id)) cover += Math.min(most, this.count(id)) * k * (1 - 0.6 * this.stack(id).wet);      // whatever is raked over him
    }
    const moonlit = this.weather.moon(this.t).light * (1 - w.cloud);
    const dark = sun.light < 0.25;
    const lit = !dark || (fireThing && flames(fireThing.fire) && fire > 9) || this.lampOn || this.candleOn || !!this.glow || moonlit > 0.55 || this.weather.lights(this.t).level * (1 - roof.rain) > 0.8;          // a strong night of northern lights is bright enough to work by
    this.env = {
      temp, wind, rain, snow, fire: fire + rock.watts, rock, bed, cover, lying, mitts, load: this.load(), dark, lit,
      sun: sun.light > 0.6 && roof.rain < 0.5 ? (1 - w.cloud) * (sun.light) * clamp(Math.sin(Math.max(0, sun.alt)) * 1.8, 0, 1) * (0.35 + 0.65 * c.open) : 0,
      sheltered: roof.rain > 0.55, roof, weather: w, light: sun.light, shelter: c, fireThing,
    };
    return this.env;
  }
  hutQuality(h) {
    const skill = this.body.skills.shelter, dry = 1 - 0.55 * (h.debrisWet || 0), full = h.debris / 8;
    const base = h.lattice > 0 ? 1 : 0.6;                       // without a lattice, debris slides through
    const leak = 1 - 0.4 * clamp(((h.debrisWet || 0) - 0.35) / 0.5, 0, 1);      // soaked right through, it starts to drip
    const drift = this.season.snow > 0.02 ? roofSnow(this, h) * full : 0;      // a blanket of snow on top seals it and holds the heat
    return {
      wind: clamp(0.2 + full * 0.9, 0, 0.97) * base,
      rain: clamp(full * (1.02 + skill * 0.02) - (h.lattice ? 0 : 0.2), 0, 0.98) * leak,
      warm: Math.pow(full, 1.2) * 9 * dry * (h.door ? 1.25 : 0.8) + drift * 9,
      cover: full * 2.4 * dry * base * (h.door ? 1.2 : 0.85) + drift * 0.9,
      bed: h.bed * 0.6 * (1 - 0.5 * (h.bedWet || 0)),
    };
  }

  // Wetness of wood as it lies in the forest, by size.
  looseWet(cls, extra = 0) {
    const key = { tinder: 'fine', twigs: 'fine', sticks: 'small', split: 'branch', round: 'log' }[cls] || 'small';
    return clamp(this.fuel[key] + extra, 0.02, 1);
  }
  // What the last month of weather has done to the wood lying about, for a start in another season.
  pastWeather() { for (let t = this.t - 30 * 1440; t < this.t; t += 60) { const sun = this.weather.sun(t); this.dryLoose(60, this.weather.at(t), sun.light); } }
  dryLoose(dt, w, light) {
    const humid = w.temp < 28 ? 0.13 : 0.1 + (light < 0.25 ? 0.09 : 0) + (1 - light) * 0.04 + (this.season.snow > 0.03 && w.temp > 32 ? 0.2 : 0);      // frozen air is dry, thawing snow is not
    const drift = (key, hours, soak) => {
      const goal = w.rain > 0.05 ? 0.95 : humid, tau = w.rain > 0.05 ? soak * 60 / Math.max(0.4, w.rain) : hours * 60;
      this.fuel[key] += (goal - this.fuel[key]) * (1 - Math.exp(-dt / tau));
    };
    drift('fine', 2.5, 1); drift('small', 10, 5); drift('branch', 100, 30); drift('log', 1000, 160);
    return humid;
  }
  weatherWood(dt) {
    const w = this.env.weather, humid = this.dryLoose(dt, w, this.env.light);
    for (const t of this.things) if (t.type === 'pile' || t.type === 'pack') {
      const roof = this.roofAt(t.x, t.z), f = this.nearestFire(t.x, t.z, 3);
      const heat = f ? fireWatts(f.fire, Math.max(0.9, Math.hypot(f.x - t.x, f.z - t.z))) : 0;
      if (!t.canopy) t.canopy = this.world.canopy(t.x, t.z) + 0.001;
      const rain = w.rain * (1 - roof.rain) * (1 - t.canopy);
      const inside = s => (t.type === 'pack' ? stowed(s).rain : 1);
      for (const s of t.items) this.wetItem(s, rain * inside(s), heat * (t.type === 'pack' ? 0.5 : 1), dt);
    } else if (t.type === 'hut' || t.type === 'bed' || isRoof(t)) {
      if (t.hot > 0 && (t.hot -= dt / 420) <= 0) { t.hot = 0; this.drop('stone', 4, 0, undefined, t.x, t.z); this.touch(t); }      // cold by morning
      const r = w.rain * (1 - (t.type === 'hut' ? 0 : t.canopy ??= this.world.canopy(t.x, t.z)));
      const soak = (key, rain, dry) => { t[key] = clamp((t[key] || 0) + (rain - (r < 0.05 ? dry : 0)) * dt / 60, 0, 1); }, at = bedSpot(t);
      if (t.type === 'hut') soak('debrisWet', r * 0.1, 0.015);
      settle(this, t, r, dt);
      if (t.type === 'leanto') soak('thatchWet', r * 0.14, 0.03);
      soak('bedWet', r * (1 - (t.type === 'hut' ? this.hutQuality(t) : this.roofAt(at.x, at.z)).rain) * 0.35, 0.03);
    }
    for (const s of this.pack) this.wetItem(s, this.env.rain * stowed(s).rain, this.env.fire * (inPack(s.in) ? 0.5 : 1), dt);
    stepWhole(this, dt); stepDrying(this, dt);
  }
  wetItem(s, rain, heat, dt) {
    if (ownCloth(s.id)) return dampStep(s, rain, heat, dt);
    const hours = { tinder: 1.5, twigs: 1.5, sticks: 8, split: 22, round: 200 }[ITEMS[s.id].fuel] || 8;
    s.wet = clamp((s.wet || 0) + (rain * 0.9 / hours * 1.6 - (rain < 0.03 ? Math.max(0, s.wet - 0.09) * 0.5 / hours : 0) - (s.wet > 0.03 ? heat / 100 * 0.9 / hours : 0)) * dt / 60, 0, 1);
  }

  // ---- actions ----
  /* An action: { label, at:{x,z}, reach, time (game minutes), met, pose, sound, store, tick, done }.
     Unfinished work is kept on `store`, so stopping never loses it. */
  order(a, now = true) {
    if (this.over || (this.asleep && this.sleepMode.out > this.t)) return;      // out cold: nothing gets through for a while
    if (this.asleep) this.wake('');
    if (now) this.stop(true);
    this.queue.push(a);
    if (!this.current) this.nextAction();
    this.emit('queue');
  }
  stop(quiet) {
    if (this.current && !quiet && this.current.phase === 'work' && this.current.time > 1) this.say('That can wait.');
    if (this.current && this.current.halt) this.current.halt();
    this.current = null; this.queue = [];
    this.sitting = false;
    if (this.lying && !this.asleep) this.getUp();
    this.emit('queue');
  }
  nextAction() {
    this.current = this.queue.shift() || null;
    const a = this.current;
    if (a) { a.phase = 'walk'; a.stuck = 0; a.spent = a.store ? (a.store.part && a.store.part[a.label]) || 0 : 0; }
    this.emit('queue');
  }
  // What a job really takes, given the state of the character.
  cost(a) {
    let k = hindrance(this.body);
    if (this.env.dark && !this.env.lit && !a.darkOk) k *= 1.6;
    return a.time * k * careful(this, a);
  }
  finish(a) {
    if (a.store && a.store.part) delete a.store.part[a.label];
    this.current = null;
    this.full = false;
    const got = this.hauling = a.haul || {}, had = Object.values(got).reduce((n, k) => n + k, 0);
    a.done && a.done();
    this.hauling = null; const more = Object.values(got).reduce((n, k) => n + k, 0) > had;
    this.litter(a); nearFire(this, a); afterJob(this, a); if (this.over) return;
    // Work that comes in rounds goes on until it is done, the hands are full, or the player stops it.
    if (a.again && !this.current && !this.lying && !this.over && !this.full && this.body.breath > 6) { const next = a.again(); if (next) { next.haul = got; this.queue.unshift(next); } }
    if (more && haul(got)) this.emit('haul', haul(got));
    if (!this.current && !this.lying) this.nextAction();
    this.emit('queue');
  }
  // Work leaves its traces: chips and dust where wood was cut, trodden ground where he knelt or stood.
  litter(a) {
    const p = this.p, at = a.at || p, much = { chop: 0.3, saw: 0.2, wood: 0.05, carve: 0.1 }[a.sound];
    if (!(a.time > 0)) return;
    if (much) this.marks.chips((at.x + p.x) / 2, (at.z + p.z) / 2, much, a.sound === 'carve' ? 0.55 : 0.95);
    if (a.pose) this.marks.add(0, p.x, p.z, 0.6, Math.min(0.06, a.time * 0.01));
  }
  gain(skill, amount) {
    const s = this.body.skills, k = { axe: 1.25, shelter: 1.25, hunt: 0.3 }[skill] || 1;
    s[skill] = Math.min(10, s[skill] + amount * k * Math.max(0.15, 1 - s[skill] / 11));
  }
  cutHand(chance, how) {
    if (!INJURY.on || asking(this)) return false;          // when he is asked first, risk.js rolls once for each job
    const b = this.body;
    const c = chance * hindrance(b) * (this.env.dark && !this.env.lit ? 2.5 : 1) * (1 + clamp((b.tired - 75) / 25, 0, 1));
    if (Math.random() < c) {
      hurt(this, 'cut', 'handL', 0.25 + Math.random() * 0.5, how); remember(this, 'close', 'cut');
      return true;
    }
    return false;
  }

  // ---- lying down and sleep ----
  lieDown(place, heaped) {
    this.heaped = !!heaped;
    this.inside = place && place.type !== 'ground' ? place : null;
    this.lying = true;
    if (place) { const at = place.type === 'ground' ? place : bedSpot(place); this.back = { x: this.p.x, z: this.p.z }; this.p.x = at.x; this.p.z = at.z; if (place.rot !== undefined) this.p.dir = place.rot; }
    this.emit('pose');
  }
  sleep(mode = {}) {
    this.asleep = true; this.sleepMode = mode; this.sleptFrom = this.t; bedtime(this, mode);
    this.emit('sleep', true);
  }
  wake(text, tone) {
    if (!this.asleep) return;
    this.asleep = false; if (this.night && this.night.mode === this.sleepMode) this.night.broke = this.env.dark;
    this.emit('sleep', false);
    if (text) this.say(text, tone);
  }
  getUp() {
    if (this.back) { this.p.x = this.back.x; this.p.z = this.back.z; this.back = null; }
    this.lying = false; this.heaped = false; this.inside = null; this.asleep = false; upAgain(this);
    this.emit('sleep', false); this.emit('pose');
  }

  // ---- walking ----
  speedNow() {
    const b = this.body, lb = this.load(), w = this.who;
    let pace = this.p.pace;
    if (pace === 'run' && (b.breath < 4 || lb > RUNS || this.winded)) pace = b.breath < 4 || this.winded ? 'walk' : 'hike';
    if (pace !== 'walk' && (lb > w.workLb || footing(this).slow)) pace = 'walk';
    if (sprained(b) || b.fever > 0.5 || minds(this)) pace = 'walk'; else if (pace === 'run' && legSlow(b) > 0.12) pace = 'hike';
    this.winded = pace !== this.p.pace && b.breath < 30 ? true : b.breath < 4;
    const P = PACES[pace], bank = this._cover ? this._cover.bank : 9;
    let k = 1 / (1 + Math.max(0, hindrance(b) - 1) * 0.55);
    k *= 1 - legSlow(b);
    k *= lerp(1, 0.55, clamp((lb - RUNS) / (w.maxLb - RUNS), 0, 1));
    const foot = footing(this), wading = bank < -0.2 && !foot.iced && !this.onLog;      // deep snow and slick ice
    k *= foot.speed * going(this); if (wading) k *= 0.5;
    if (this.current && this.current.creep && !this.input.x && !this.input.z) k *= CREEP / P.speed;      // slow and quiet
    if (this.env.dark && !this.lampOn && !this.candleOn) k *= 0.75;
    return { pace, speed: P.speed * k, met: P.met * (1 + lb * 0.005) * (wading ? 1.3 : 1) * foot.met };
  }
  // Everything solid nearby, as circles.
  obstacles(x, z, r) {
    const out = [];
    for (const o of this.world.near(x, z, r)) { if (KINDS[o.kind].solid) out.push({ x: o.x, z: o.z, r: KINDS[o.kind].solid * o.scale + 0.24 }); if (KINDS[o.kind].blocks) out.push(...blocksOf(o)); }
    for (const t of this.things) {
      if (t.type === 'wall') { wallCircles(t, out, x, z, r); continue; }
      if (t.type === 'lodge' || t.kind === 'cache') { lodgeCircles(t, out, x, z, r); continue; }
      if (isRoof(t) && t.side && (t.type === 'tarp' || t.ribs)) {      // the edge that meets the ground
        const v = across(t), f = footprint(t);
        for (const to of [f.to, 1.17]) for (let u = -f.half + 0.2; u <= f.half; u += 0.5) { const o = { x: t.x + Math.sin(t.rot) * u + v.x * t.side * to, z: t.z + Math.cos(t.rot) * u + v.z * t.side * to, r: 0.42 }; if (Math.hypot(o.x - x, o.z - z) < r + 0.42) out.push(o); }
        continue;
      }
      const size = t.type === 'post' ? 0.3 : t.type === 'cairn' ? 0.4 : t.type === 'fire' ? 0.62 : t.type === 'pit' && t.depth > 1 ? 0.5 : t.type === 'hut' && t.ribs ? 1.05 : t.stack ? 0.62 : 0;
      if (size && Math.hypot(t.x - x, t.z - z) < r + size) out.push({ x: t.x, z: t.z, r: size });
    }
    planeCircles(this, out, x, z, r);
    return out;
  }
  walk(dx, dz, dt) {
    const s = this.speedNow(), len = Math.hypot(dx, dz) || 1; [dx, dz] = veer(this, dx, dz, len);
    const step = Math.min(s.speed * dt, len);
    let nx = this.p.x + dx / len * step, nz = this.p.z + dz / len * step;
    const push = (x, z, r) => {
      const d = Math.hypot(nx - x, nz - z);
      if (d < r && d > 1e-4) {
        // Slide round the obstacle instead of stopping dead.
        const ox = (nx - x) / d, oz = (nz - z) / d, side = ox * dz - oz * dx >= 0 ? 1 : -1;
        nx = x + ox * r + -oz * -side * step * 0.6; nz = z + oz * r + ox * -side * step * 0.6;
      }
    };
    for (const o of this.obstacles(nx, nz, 1.6)) push(o.x, o.z, o.r);
    [nx, nz] = faceStep(this, this.p.x, this.p.z, nx, nz); [nx, nz] = deepStep(this, this.p.x, this.p.z, nx, nz);
    const moved = Math.hypot(nx - this.p.x, nz - this.p.z);
    const want = Math.atan2(dx, dz);
    let turn = want - this.p.dir;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.p.dir += turn * Math.min(1, dt * 11);
    this.p.x = nx; this.p.z = nz;
    this.stats.walked += moved; this.marks.tread(nx, nz, moved);
    this.moving = s.speed; this.movePace = s.pace; onFoot(this, dt * MINUTES_PER_SECOND, s.pace); treadPlace(this, moved, s.pace);
    const bank = this.world.bank(nx, nz), log = logUnder(this, nx, nz), dry = !log && stepOn(this, nx, nz, moved, bank); this.onLog = !!log;
    if (!this.plight) wadeOn(this, nx, nz, moved, dt, bank, dry, log);
    if (!this.plight) onSlope(this, nx, nz, dx, dz, moved, !!log);
    return s.met;
  }

  // ---- one frame ----
  update(real) {
    if (this.over) return; if (this.moment && this.moment.scene) { if (!this._cover) this.updateEnv(0); return; }          // time waits while he makes up his mind, but the picture and the sound still ask where he is
    real = Math.min(real, 0.25);
    this.quiet = (this.quiet || 0) + real / (this.speed || 1); this.sinceMuse = (this.sinceMuse || 0) + real / (this.speed || 1);
    const slept = this.asleep, job = this.current, busy = !slept && job && job.phase === 'work' && job.time > 0 && !this.input.x && !this.input.z;
    const need = busy ? Math.max(0.01, this.cost(job)) : 0, rate = slept ? FAST : busy ? Math.max(1, need / playSeconds(need) / MINUTES_PER_SECOND) : 1;
    let left = real * MINUTES_PER_SECOND * rate;
    let met = this.lying ? 0.95 : this.sitting ? 1.2 : 1.4;
    this.moving = 0;

    const inp = this.input;
    if (this.plight && !this.asleep) met = stepPlight(this, real);
    else if ((inp.x || inp.z) && !this.asleep) {
      if (this.current || this.queue.length || this.lying || this.sitting) this.stop();
      met = this.walk(inp.x * 100, inp.z * 100, real);
    } else if (this.current && !this.asleep) {
      const a = this.current;
      if (a.phase === 'walk') {
        const dx = a.at ? a.at.x - this.p.x : 0, dz = a.at ? a.at.z - this.p.z : 0, d = Math.hypot(dx, dz);
        if (!a.at || d <= (a.reach || 1.1)) {
          a.phase = 'work';
          if (a.at && d > 0.05 && a.time) this.p.dir = Math.atan2(dx, dz);
          if (a.can) { const why = a.can(); if (why) { this.say(why); this.current = null; this.nextAction(); this.emit('queue'); } }
          if (this.current === a && balks(this, a)) this.stop(true);
          a.start && this.current === a && a.start();
        } else {
          if (!a.path) a.path = findPath(this, a.at, a.reach || 1.1);
          const wp = a.path[0];
          if (wp && Math.hypot(wp.x - this.p.x, wp.z - this.p.z) < 0.3) { a.path.shift(); a.best = undefined; if (!a.path.length && (d > 20 || a.path.more)) a.path = findPath(this, a.at, a.reach || 1.1); }
          const to = a.path[0] || a.at;
          met = this.walk(to.x - this.p.x, to.z - this.p.z, real);
          // If something is in the way after all, look for another way round.
          const gap = Math.hypot(to.x - this.p.x, to.z - this.p.z);                     // to the next turn: the way round a lake leads away from it for a while
          if (a.best === undefined || gap < a.best - 0.05) { a.best = gap; a.stuck = 0; } else a.stuck += real;
          if (a.stuck > 2 && !(a.tries > 3) && a.stuck > 2 * ((a.tries || 0) + 1)) { a.tries = (a.tries || 0) + 1; a.path = null; a.best = gap; }
          if (a.stuck > 14) { this.say('I can’t get to it from here.'); this.stop(true); }
        }
      }
      if (this.current === a && a.phase === 'work') {
        met = a.met || 1.4;
        a.total = Math.max(0.01, this.cost(a));
        const step = left / a.total;
        a.spent = Math.min(1, a.spent + step);
        if (a.store && a.time > 3) { a.store.part = a.store.part || {}; a.store.part[a.label] = a.spent; }
        a.tick && a.tick(left, a.spent);
        if (a.spent >= 1 && this.current === a) this.finish(a);
      }
    }
    this.met = met;

    while (left > 1e-6 && !this.over) {
      const dt = Math.min(0.5, left);
      left -= dt; this.t += dt;
      this.simulate(dt, met);
      if (slept && !this.asleep) break;
    }
    if (!this.over) { moveBeasts(this, real); notice(this, real); }
    if (!this.over && this.asks && !stepRisk(this)) stepMoments(this);
  }

  simulate(dt, met) {
    const b = this.body, env = this.updateEnv(dt);
    this.weatherWood(dt); stepRocks(this, dt, env.weather.rain); stepRoots(this, dt); stepSeason(this, dt); stepFood(this, dt); stepLodges(this, dt); stepTraps(this, dt); stepBeasts(this, dt); stepVisits(this, dt); stepBlaze(this, dt); stepCanvas(this, dt); stepWater(this, dt); homecoming(this);
    for (const t of this.things) if (t.type === 'fire') {
      if (t.fire.heat > 1) this.marks.ash(t.x, t.z, dt / 150);
      if (t.canopy === undefined) { t.canopy = this.world.canopy(t.x, t.z); t.still = this.world.windShelter(t.x, t.z); }
      const roof = this.roofAt(t.x, t.z), w = env.weather, calm = windAt(this, t.x, t.z, roof, 0.45, t.id); this.calm.set(t.id, calm * (1 - roof.wind));
      const ev = stepFire(t.fire, dt, { rain: (w.rain + (w.snow || 0) * 0.25) * (1 - t.canopy) * (1 - roof.rain), wind: w.wind * (1 - t.still) * draft(t.fire) * (1 - roof.wind) * calm });
      const hot = t.fire.stones >= 4 && t.fire.stoneHeat > 0.75; if (!hot && t.fire.stoneHeat < 0.5) t.fire.ticking = false;
      const far = Math.hypot(t.x - this.p.x, t.z - this.p.z), near = far < 12, seen = far < 30;     // the glow and the crackle carry
      for (const e of ev) {
        if (e === 'out') { this.touch(t); if (seen && !this.asleep) this.say(w.rain * (1 - t.canopy) * (1 - roof.rain) > 0.2 ? THINK.rainedOut : THINK.out, 'bad'); }
        if (e === 'embers') { this.touch(t); if (seen && !this.asleep && !t.fire.banked) this.say(THINK.embers, 'bad'); }
        if (e === 'gust' && near && !this.asleep) this.say(THINK.gust, 'bad');
        if (e === 'caught') this.touch(t);
      }
      if (near && !this.asleep && flames(t.fire) && t.fire.lived > 6 && w.rain * (1 - t.canopy) * (1 - roof.rain) > 0.25) this.mull('rainfire', 10, THINK.rainFire);
      if (hot && near && !this.asleep && !t.fire.ticking) { t.fire.ticking = true; this.say(THINK.stonesHot, 'good'); }
      if (near && !this.asleep && t.fire.heat > 1.2 && starved(t.fire)) { if (!t.fire.starved) { t.fire.starved = true; this.say(THINK.starved, 'bad'); } } else if (t.fire.heat > 3.5) t.fire.starved = false;
      if (!this.asleep && seen && t.fire.everLit && !t.fire.banked) { const l = life(t.fire); if (l >= 1 && t.fire.heat > 3.2) t.fire.low = false; else if (flames(t.fire) && l < 0.9 && t.fire.low === false) { t.fire.low = true; this.mull('firelow', 0.4, THINK.low, 'bad'); } }
    }
    if (this.lampOn) { const l = this.stack('lamp'); if (!l) this.lampOn = false; else { l.used = (l.used || 0) + dt / 60; if (l.used > 40) { this.lampOn = false; this.say('And there goes the headlamp.', 'bad'); } } }

    const wasDay = this.lastDay || this.day, wasDark = this.wasDark;
    this.flow = stepBody(b, env, met, dt, this.asleep); stepJournal(this, dt);
    if (b.dead) { this.end(b.dead); return; }
    stepHurts(this, dt); stepMind(this, dt); stepEvening(this, dt); if (this.over) return;

    stepPickup(this); if (this.asleep) stepSleep(this, dt);
    if (this.day !== wasDay) { this.lastDay = this.day; this.dawn(); }
    this.lastDay = this.day;
    if (env.dark && wasDark === false && !this.asleep) this.say(env.lit ? THINK.darkFire : THINK.dark);
    this.wasDark = env.dark; stepNav(this, dt);
    this.hints(env, b);
  }

  // Whether there is any way left to have a fire: something to strike or drill with, wherever he left it, or a flame or live coal to take it from.
  sparks() {
    const makes = s => s.id === 'ferro' || s.id === 'bowdrill';
    return this.lampOn || this.candleOn || !!this.glow || this.pack.some(makes) || this.things.some(t => (t.items && t.items.some(makes)) || (t.type === 'fire' && (isLit(t.fire) || t.fire.coals > 0.3)));
  }
  // Remarks the character makes once, when the world changes. Never an alarm.
  mull(k, hours, text, tone) {
    const s = this.said || (this.said = {});
    if (this.asleep || (this.plight && tone !== 'bad') || (s[k] && this.t - s[k] < hours * 60)) return;
    s[k] = this.t; this.say(text, tone);
  }
  hints(env, b) {
    if (this.plight || this.things.some(t => t.smolder > 0 && t.told && Math.hypot(t.x - this.p.x, t.z - this.p.z) < 16)) return;      // nothing else is on his mind
    const once = (...a) => this.mull(...a);
    if (env.weather.fog > 0.4) once('fog', 9, THINK.fog);
    if (env.weather.rain > 0.12) once('rain', 5, THINK.rain);
    const bag = this.bag;
    if (bag && env.weather.rain > 0.12 && this.roofAt(bag.x, bag.z).rain < 0.5) once('packrain', 5, THINK.packRain, 'bad');
    if (env.weather.rain + env.weather.snow <= 0.12 && env.weather.coming > 0.5) once('coming', 7, env.weather.temp < 31 ? THINK.skySnow : THINK.sky);
    if (this.hour > 12 && !env.dark && this.weather.sun(this.t + 70).light < 0.25) once('dusk', 12, THINK.dusk);
    seasonHints(this, env);
    const load = loadStep(this.who, env.load || 0); if (this.moving && load > 1) load > 2 ? once('crushed', 0.7, THINK.crushed, 'bad') : once('laden', 3, THINK.laden);
    if (this.t - this.began > 40 && !this.sparks()) once('noSpark', 10, THINK.noSpark);
    if (b.shiver > 45) once('shiver', 3, THINK.shiver, 'bad');
    if (wetness(b) > 0.35 && env.weather.rain < 0.05 && this.met > 4 && this.t - ((this.said || {}).soaked ?? -1e9) > 240) once('sweat', 4, THINK.sweat);
    if (waterShare(b) > DRY.ache) once('dryhead', 6, THINK.dryHead, 'bad'); else if (waterShare(b) > 0.02) once('thirst', 6, THINK.thirst);
    if (b.quick < 450) once('hunger', 5, THINK.hunger);
    if (b.numb > 0.4) once('numb', 3, THINK.numbed, 'bad');
    if (wetness(b) > 0.55 && env.weather.rain < 0.05) once('soaked', 4, THINK.soaked, 'bad');
    const blade = this.current && this.current.pose === 'chop' && this.current.phase !== 'walk' && (this.stack('axe') || this.stack('hatchet'));
    if (blade && (blade.dull || 0) > 0.55) once('dull', 4, THINK.dull);
    if (coreF(b) < 91) once('danger', 1.5, THINK.worn, 'bad');
    if (this.lull < 0.45 && env.weather.wind * (1 - this._cover.wind) > 3.5 && !env.roof.name) once('lee', 60, THINK.behindWall);
    if (env.rock.watts > 10 && env.fire - env.rock.watts < 8) once('rockwarm', 30, THINK.rockNight, 'good'); else if (env.rock.rock && this.rocks[env.rock.rock.id].w > 0.12 && env.fire > 20) once('rockfire', 90, THINK.rockFire);
    if (this._cover.bank < 7 && !(this.season.ice > 0.03)) once('stream', 72, THINK.stream);
    if (!this.asleep && this.env.roof.rain < 0.55 && this.env.dark && this.weather.lights(this.t).level > 0.4) once('lights', 20, THINK.lightsUp, 'good');
    if (!this.asleep && this._cover.bank < 30 && breakup(this).run > 0.15) once('goes', 2000, THINK.riverGoes);
    waterHints(this, once);
    this.muse(env, b);
  }

  // Idle thoughts: something he has just come across, or whatever is on his mind. Counted in the player's own seconds, so that
  // they come at the same calm pace at every speed, and always after a silence.
  muse(env, b) {
    if (this.asleep || this.lying || this.quiet < 14) return;
    const c = this._cover;
    if (this.quiet > 22 && env.lit && !this.current) {
      const seen = {};
      for (const o of this.world.near(this.p.x, this.p.z, 4.5)) seen[o.kind] = 1;
      if (this.world.bogmoss(this.p.x, this.p.z) > 0.5) seen.bogmoss = 1; if (seen.birch && sapRun(this) > 0.3) seen.sap = 1;
      if (c.open > 0.85) seen.open = 1; else if (c.wind > 0.8) seen.still = 1;
      const y = this.season, off = { blueberry: y.berries < 0.5 || y.snow > 0.1, dwarf: y.leaves < 0.2 || greenBy(this.t) > 0.3, litter: y.snow > 0.04, bogmoss: y.snow > 0.04, stones: y.snow > 0.04, log: y.snow > 0.15 };      // not in this season
      for (const k in seen) if (NOTICE[k] && !off[k] && !(this.said || {})['see ' + k]) { this.mull('see ' + k, 1, NOTICE[k]); this.sinceMuse = Math.min(this.sinceMuse, 30); return; }
    }
    if (this.sinceMuse < (this.museGap || 28)) return;
    this.museGap = this.t - this.began < 240 ? 45 + Math.random() * 25 : 75 + Math.random() * 55; this.sinceMuse = 0;      // more on his mind in the first hours
    const m = this.mind(env, b), said = this.said || {}, heard = this.heard || {}, ways = [];
    for (const [k, v] of Object.entries(MUSE)) {
      const since = this.t - (said['muse ' + k] ?? -1e9), done = (heard['muse ' + k] || []).length >= v.lines.length;
      if (since < (done ? 48 : v.early ? 1 : v.nudge ? 4 : 1.5) * 60 || (m.trouble && !v.grim) || !v.when(m)) continue;      // a thought he has worn out rests for two days
      ways.push(...Array(v.nudge ? 5 : v.close ? 3 : 1).fill(k));
    }
    if (ways.length) { const k = ways[Math.floor(Math.random() * ways.length)]; this.mull('muse ' + k, 0, MUSE[k].lines); }
  }
  // What is true right now, for choosing a thought that fits.
  mind(env, b) {
    const close = (t, r) => Math.hypot(t.x - this.p.x, t.z - this.p.z) < r, job = this.current && this.current.phase !== 'walk' ? this.current : null;
    const near = this.things.filter(t => close(t, 80)), roofs = this.things.filter(t => t.type === 'tarp' || t.type === 'hut' || t.type === 'leanto' || (t.type === 'roof' && t.cover) || t.type === 'lodge'), traps = this.things.filter(t => t.type === 'trap' && !TRAPS[t.trap].water);
    const own = [...this.pack, ...near.filter(t => t.items).flatMap(t => t.items)], vessels = own.filter(s => ITEMS[s.id].holds);
    const w = env.weather;
    return {
      snow: this.season.snow, falling: w.snow || 0, ice: this.season.ice, frost: this.season.frost, leaves: this.season.leaves, turn: this.season.turn || 0, air: w.temp, light: env.light,
      since: this.t - this.began, seenStream: !!(this.said || {}).stream, tinder: own.some(s => ITEMS[s.id].fuel === 'tinder'), kindling: own.some(s => s.id === 'twigs'), hasRoof: own.some(s => s.id === 'tarp'),
      sure: this.nav.sure, fog: w.fog || 0, marks: this.things.some(t => t.type === 'blaze' || t.type === 'cairn'), away: roofs.length > 0 && !roofs.some(t => close(t, 140)),
      hour: this.hour, day: this.day, late: dayOf(this), dark: env.dark, rain: w.rain, cloud: w.cloud, wind: env.wind, temp: env.temp, sun: env.sun, moon: this.weather.moon(this.t).light,
      roof: env.roof.rain || 0, fire: env.fire, bank: this._cover.bank, everFire: this.things.some(t => t.type === 'fire' && t.fire.everLit), camp: roofs.length > 0, nearCamp: roofs.some(t => close(t, 8)),
      bed: near.some(t => t.bed > 0) || own.some(s => s.id === 'bag'), wood: own.reduce((n, s) => n + (s.id === 'round' || s.id === 'split' || s.id === 'thinlog' ? s.n : s.id === 'sticks' ? s.n * 0.5 : 0), 0),
      dry: waterShare(b), vessel: vessels.length > 0, rawWater: vessels.some(s => s.water > 0.05 && !s.clean), traps: traps.length > 0, edge: own.some(s => ITEMS[s.id].edge),
      load: env.load, walking: this.moving > 0, pace: this.p.pace, pose: job && job.pose, sound: job && job.sound, busy: !!job, sitting: !!this.sitting,
      trouble: b.shiver > 25 || b.quick < 250 || waterShare(b) > 0.05 || b.sick > 0.3, mood: b.mood, fear: b.fear, tired: b.tired, quick: b.quick, hand: b.hand, bound: b.bound, sick: b.sick, fever: b.fever || 0, lame: legSlow(b) > 0.15, thin: roofs.some(t => t.stood && close(t, 20) && (t.debris ?? t.thatch) < 7),
    };
  }

  dawn() {
    const b = this.body; this.marks.heal();
    if (this.day === 2) {
      this.cheer('dawn', 12);
      this.stats.night = { core: coreF(b), burned: Math.round(b.burned) };
    }
    this.emit('save');                                     // first, because his page stops the game until it is read
    this.emit('dawn', this.day);
  }
  end(cause) { this.over = { cause, day: this.day, t: this.t }; this.asleep = false; this.current = null; this.queue = []; this.emit('over', this.over); }

  serialize() {
    const { seed, mode, came, t, p, body, pack, things, nextId, fuel, stats, log, over, said, heard, lampOn, candleOn, lastDay, season, beasts, tales, journal, clearings, pulled, heap, nav, lostCamp, rocks, pickup } = this;
    const here = this.back ? { ...p, x: this.back.x, z: this.back.z } : p;
    return JSON.parse(JSON.stringify({ v: 1, land: this.world.land, state: { seed, who: this.who.id, mode, came, t, p: here, body, pack, things, nextId, fuel, stats, log, over, said, heard, lampOn, candleOn, lastDay, season, beasts, tales, journal: slim(journal), clearings, pulled, heap, lostCamp, rocks, pickup, nav: { ...nav, sure: Math.round(nav.sure * 1000) / 1000, err: nav.err.map(Math.round) } }, changes: this.world.changes, marks: this.marks.save(), weather: this.weather.days }));
  }
}
