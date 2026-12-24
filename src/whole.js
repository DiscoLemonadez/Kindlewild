// Using the whole animal: fur left on or taken off, smoked hide, sewing, rawhide, bone, marrow, and fat for light and for boots.
import { ITEMS } from './items.js';
import { THINK } from './voice.js';
import { clamp } from './rng.js';
import { isLit } from './fire.js';
import { useUp } from './gear.js';
import { roomAt, roofShare } from './rooms.js';
import { GARMENTS, canStiffen, stepFurs } from './furs.js';

const lower = id => ITEMS[id].name.toLowerCase();
const grease = g => (g.has('tallow') ? 'tallow' : g.has('fat') ? 'fat' : null);

// ---------- sewing ----------
// A sewing kit, or a point of bone and something to pull through the hole.
const sews = g => g.has('sewing') || ((g.has('awl') || (g.has('bone') && g.edge() > 0)) && g.has('sinew'));
const NO_NEEDLE = 'Needs a needle and thread: a sewing kit, or a bone awl and sinew';
function stitch(g, k) { if (g.has('sinew') && (g.has('awl') || !g.has('sewing'))) g.take('sinew'); else useUp(g, 'sewing', k); }

const SEWN = [
  // id, minutes, soft furs, whether bare hide does as well, thread, note, thought
  ['furmitts', 'Hide mittens', 45, 2, true, 0.12, 'Fur inside, if I have it. Warmer than wool, and the wind stays out', 'mittsSewn'],
  ['hood', 'Fur hood', 50, 2, false, 0.12, 'Most of the cold gets in at the neck and ears', 'hoodSewn'],
  ['liners', 'Fur boot liners', 35, 2, false, 0.1, 'Fur against the feet. Toes are the first thing to freeze', 'linersSewn'],
  ['vest', 'Fur vest', 80, 4, false, 0.22, 'Worn under the jacket', 'vestSewn'],
  ['robe', 'Fur robe', 150, 8, false, 0.4, 'Eight furs, edge to edge. A winter bed. Stop and return any time', 'robeSewn'],
];

// Called from makeEntries in actions.js.
export function wholeMakes(g, make) {
  const has = id => g.has(id), b = g.body, bare = { bare: true };
  make('Scrape the hide, fur left on', 26, 2.4, ['hide'], () => (!has('hide') ? 'Needs a raw hide' : g.stack('hide').age > 0.75 ? 'The hair is slipping off it. It’s only good for bare hide now' : null), () => { const x = g.take('hide'); g.give('pelt', 1, Math.max(0.5, x.wet)); g.gain('carving', 0.15); g.say(THINK.peltScraped); }, { rep: 'pelt', note: 'Only the flesh side. Slower, and the fur keeps its warmth. Then it has to dry' });
  make('Work the pelt soft', 40, 3, ['pelt', 'fat', 'tallow'], () => (!has('pelt') ? 'Needs a scraped pelt' : g.stack('pelt').wet > 0.25 ? 'It has to dry first. Near a fire is quickest' : grease(g) || has('guts') ? null : 'Needs fat to rub in'), () => { g.take('pelt'); g.take(has('fat') ? 'fat' : has('tallow') ? 'tallow' : 'guts'); g.give('fur', 1); g.gain('carving', 0.3); g.say(THINK.furDone, 'good'); }, { ...bare, rep: 'fur', store: b, note: 'Greased on the skin side, then pulled until it stays soft' });
  make('Rawhide cord', 9, 1.8, ['scraped'], () => (has('scraped') ? null : 'Needs a scraped hide'), () => { g.take('scraped'); g.give('cord', 3); g.gain('knots', 0.15); g.say(THINK.rawhide); }, { rep: 'rawhide', note: 'Cut round and round in one long strip. Three good lengths from a hide' });
  make('Bone awl', 10, 1.7, ['bone'], () => (has('bone') ? null : 'Needs a bone'), () => { g.take('bone'); g.give('awl', 1); g.gain('carving', 0.15); g.say(THINK.awl); }, { why: has('awl') ? 'I have one' : undefined, note: 'Punches holes for sinew thread, and sewing goes quicker' });
  make('Crack a leg bone for the marrow', 3, 2.4, ['legbone', 'stone'], () => (!has('legbone') ? 'Needs a leg bone from something big' : !has('stone') && !has('axe') && !has('hatchet') ? 'Needs a stone to crack it with' : null), () => { const x = g.take('legbone'); g.give('marrow', 1, 0, { age: x.age || 0 }); g.give('bone', 2); g.say(THINK.marrow, 'good'); }, { ...bare, rep: 'marrow', sound: 'stone', note: 'The marrow is nearly all fat, and the bone is still good for tools' });
  make('Stone lamp', 50, 2.2, ['sandstone', 'stone'], () => (!has('sandstone') ? 'Needs a lump of sandstone. Look in the gravel by the stream' : !has('stone') ? 'Needs a harder stone to peck with' : null), () => { g.take('sandstone'); g.give('fatlamp', 1); g.gain('carving', 0.3); g.say(THINK.lampMade, 'good'); }, { ...bare, store: b, sound: 'stone', note: 'A hollow pecked in soft stone. It burns fat on a wick of moss' });
  const quick = has('awl') ? 0.75 : 1;
  for (const [id, label, min, n, either, thread, note, line] of SEWN) {
    const kinds = either ? ['fur', 'leather'] : ['fur'], sum = () => kinds.reduce((k, i) => k + g.count(i), 0);
    make(label, min * quick, 1.6, [...kinds, 'sewing', 'awl', 'sinew'], () => (sum() < n ? `Needs ${{ 2: 'two', 4: 'four', 8: 'eight' }[n]} soft ${either ? 'furs or hides' : 'furs'}` : sews(g) ? null : NO_NEEDLE), () => {
      let left = n, smoke = 0; for (const k of kinds) { const x = g.take(k, Math.min(left, g.count(k))); left -= x.n; smoke += (x.smoke || 0) * x.n; }
      stitch(g, thread); g.give(id, 1, 0, smoke / n > 0.6 ? { smoke: 1 } : undefined); g.gain('knots', 0.3); g.cheer('craft', 5); g.say(THINK[line], 'good');
    }, { ...bare, store: b, note });
  }
  for (const s of g.goods()) if (canStiffen(s.id) && s.stiff > 0.3) make(`Work the ${lower(s.id)} soft again`, 14, 2.8, [s.id], () => (s.wet > 0.25 ? 'It has to dry first' : null), () => { delete s.stiff; g.emit('pack'); g.say(THINK.softAgain); }, { ...bare, note: 'Pulled and rubbed until it gives. Smoked hide wouldn’t need it' });
  make('Grease my boots', 6, 1.6, ['tallow', 'fat'], () => (!grease(g) ? 'Needs fat, best of all rendered' : (b.grease || 0) > 0.7 ? 'They’ve had enough for now' : b.feet > 0.3 ? 'They have to dry first' : null), () => { g.take(grease(g)); b.grease = 1; g.say(THINK.greased, 'good'); }, { ...bare, note: 'Fat I could have eaten. Snow and splashes stay out for about a week' });
}

// ---------- at the fire ----------
// job: as in fireMenu. f: the fire itself.
export function wholeFire(g, t, f, job) {
  for (const id of ['fur', 'leather']) {
    const raw = g.goods().find(s => s.id === id && !(s.smoke > 0.5)); if (!raw) continue;
    job(`Smoke the ${lower(id)}`, 30, 1.6, () => { const s = g.goods().find(s => s.id === id && !(s.smoke > 0.5)); if (!s) return; const { n, wet, ...rest } = g.take(id, 1, s); if (n) g.give(id, 1, wet * 0.3, { ...rest, smoke: 1 }); g.gain('carving', 0.1); g.mull('smoked', 3, THINK.smoked); },
      { rep: 'smoke ' + id, uses: [id], pose: 'kneel', sound: 'rustle', why: !isLit(f) ? 'The fire has to be burning' : f.heat > 7 ? 'Too hot. It would shrivel. Let the fire die down' : null, note: 'Hung in the smoke, it stays soft even after it’s been wet' });
  }
  if (g.has('tallow')) job('Dip two candles', 25, 1.6, () => { g.take('tallow', 3); g.take('cord'); g.give('candle', 2); g.say(THINK.dipped, 'good'); }, { uses: ['tallow', 'pot', 'cord'], pose: 'kneel', sound: 'boil', why: !g.has('pot') ? 'Needs a pot to melt it in' : g.stack('pot').water > 0.05 ? 'The pot has to be empty first' : g.count('tallow') < 3 ? 'Needs three pieces of rendered fat' : !g.has('cord') ? 'Needs cord for the wicks' : f.heat > 2 ? null : 'The fire is too small. Add sticks', note: 'Fat on a string, over and over. About nine hours of light each' });
}

// ---------- the stone lamp ----------
// Set down it is a thing in the world: { type: 'fatlamp', lit, fuel: hours left }. Moss for the wick is everywhere, so nobody has to carry it.
const HOURS = { tallow: 12, fat: 9 }, FULL = 24;
const flat = (g, r, ok = () => true) => g.things.filter(t => t.type === 'fatlamp' && ok(t) && Math.hypot(t.x - g.p.x, t.z - g.p.z) < r).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0] || null;
/** The burning lamp whose light reaches him, or null. */
export const lampBy = g => { const t = flat(g, 5, t => t.lit); return t && roomAt(g, t.x, t.z) === roomAt(g, g.p.x, g.p.z) ? t : null; };
/** Degrees a lamp adds inside a hut or a closed room. A flame that size warms only a very small place. */
export function lampWarm(g) {
  if (g.inside && g.inside.type === 'hut') return flat(g, 2.2, t => t.lit) ? 5 : 0;
  const t = g.glow, r = t && roomAt(g, t.x, t.z); return r && roofShare(r.roof) >= 1 ? Math.min(4, 10 / r.tiles.size) : 0;
}
const hutOver = (g, t) => g.things.find(h => h.type === 'hut' && h.debris > 3 && Math.hypot(h.x - t.x, h.z - t.z) < 1.4);
function airAt(g, t) {
  if (hutOver(g, t)) return { wind: 0, rain: 0 };
  const w = g.env.weather, roof = g.roofAt(t.x, t.z); t.still ??= g.world.windShelter(t.x, t.z); t.canopy ??= g.world.canopy(t.x, t.z);
  return { wind: w.wind * (1 - t.still) * (1 - roof.wind), rain: (w.rain + (w.snow || 0) * 0.4) * (1 - t.canopy) * (1 - roof.rain) };
}
const tooRough = q => q.wind > 7 || q.rain > 0.12;
function light(g, t, on) { t.lit = on; g.touch(t); }
function flame(g) {
  if (g.candleOn || g.thingsNear(g.p.x, g.p.z, 3, 'fire').some(t => isLit(t.fire)) || flat(g, 3, t => t.lit)) return { ok: true };
  const tinder = g.goods().find(s => ITEMS[s.id].fuel === 'tinder' && s.wet < 0.25);
  return g.has('ferro') && tinder ? { ok: true, tinder } : { why: g.has('ferro') ? 'Needs a pinch of dry tinder to take the spark' : 'Needs a flame to light it from' };
}
export function lampMenu(g, t, at, e, job) {
  if (t.type !== 'fatlamp') return null;
  const by = { reach: 1.4, pose: 'kneel' }, q = flame(g);
  if (t.lit) job('Pinch it out', 0.2, 1.3, () => light(g, t, false), by);
  else job('Light the lamp', 0.8, 1.4, () => { if (tooRough(airAt(g, t))) return g.say(THINK.lampOut, 'bad'); if (q.tinder) g.take(q.tinder.id); light(g, t, true); g.say(THINK.lampLit, 'good'); }, { ...by, sound: 'strike', why: t.fuel > 0.05 ? q.why || null : 'There’s no fat in it' });
  for (const id of ['tallow', 'fat']) if (g.has(id)) job(`Put ${id === 'fat' ? 'raw' : 'rendered'} fat in it`, 0.4, 1.4, () => { g.take(id); t.fuel = Math.min(FULL, (t.fuel || 0) + HOURS[id]); g.touch(t); }, { ...by, uses: [id], why: (t.fuel || 0) > FULL - HOURS[id] ? 'It’s full' : null, note: id === 'fat' ? 'About nine hours, and it smokes. Rendered fat lasts longer' : 'About twelve hours of light, or a good meal' });
  if (!grease(g) && !(t.fuel > 0.05)) e.push({ label: 'Put fat in it', at, why: 'I have no fat to burn' });
  job('Pick it up', 0.4, 2, () => { const fuel = t.fuel || 0; g.removeThing(t); g.give('fatlamp', 1, 0, fuel > 0.05 ? { oil: fuel } : undefined); }, { ...by, note: t.lit ? 'It goes out when I move it' : '' });
  return { title: `Stone lamp${t.lit ? ', burning' : ''}`, note: (t.fuel || 0) < 0.05 ? 'Dry. It needs fat.' : t.fuel < 3 ? 'Nearly dry.' : t.fuel < 11 ? 'Fat enough for the night.' : 'Full of fat.', entries: e, target: t };
}
// From the pack: set it down beside him, and light it if there is something in it.
export function wholeUses(g, id, add) {
  if (id !== 'fatlamp') return;
  add({ label: 'Set it down here', time: 0.4, met: 1.6, at: null, pose: 'kneel', sound: 'stone', note: 'Then put fat in it and light it', done: () => {
    const s = g.stack('fatlamp'); if (!s) return; const fuel = s.oil || 0; g.take('fatlamp', 1, s);
    g.addThing({ type: 'fatlamp', x: g.p.x + Math.sin(g.p.dir + 0.9) * 0.6, z: g.p.z + Math.cos(g.p.dir + 0.9) * 0.6, rot: g.p.dir, fuel, lit: false });
  } });
}
// Within reach even from bed, where the pointer can hardly find it.
export function lampAtHand(g) {
  const t = flat(g, 1.8); if (!t) return [];
  const e = [], at = null; lampMenu(g, t, at, e, (label, time, met, done, more = {}) => e.push({ label, time, met, done, ...more, at }));
  return e.filter(q => q.done && !/^Pick/.test(q.label)).map(q => ({ ...q, in: 'Stone lamp' }));
}

// ---------- time ----------
export function stepWhole(g, dt) {
  stepFurs(g, dt);
  for (const t of g.things) if (t.type === 'fatlamp' && t.lit) {
    t.fuel = Math.max(0, (t.fuel || 0) - dt / 60);
    const near = Math.hypot(t.x - g.p.x, t.z - g.p.z) < 12 && !g.asleep;
    if (t.fuel <= 0) { light(g, t, false); if (near) g.say(THINK.lampDry); }
    else if (tooRough(airAt(g, t))) { light(g, t, false); if (near) g.say(THINK.lampOut, 'bad'); }
  }
}
// What a big animal gives besides meat. Called while it is being cleaned, once for each round.
export function bigParts(t, put) { if (t.left % 2 === 0) put('legbone', 1); }
export function carcassExtras(g, t, job) {
  if (t.left <= 6 && !t.bladder) job('Clean out the bladder for water', 14, 2, () => { t.bladder = true; g.touch(t); g.give('waterskin', 1); g.say(THINK.waterskin, 'good'); }, { reach: 1.7, pose: 'kneel', sound: 'water', why: g.edge() ? null : 'Needs a cutting edge', note: 'Scraped, rinsed and tied off, it carries two litres' });
}
