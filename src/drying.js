// Clothes taken off and hung up to dry: on a line, a branch, the drying rack or poles under a roof, and boots stood by a fire.
// A piece he wears keeps its water in the body (worn, feet, wear). Off him it is an ordinary thing with wet and torn, 0 to 1, and body.away says so.
// Boots he only slips off to wade hang from the pack by their laces: off, but not away. Fire dries clothes and never harms them, as Zack asked.
import { STYLE } from './style.js';
import { CLOTHES } from './body.js';
import { ITEMS, wetWord } from './items.js';
import { bare } from './carry.js';
import { fireWatts } from './fire.js';
import { between, isRoof, local } from './shelter.js';
import { roomAt } from './rooms.js';
import { useUp } from './gear.js';
import { clamp } from './rng.js';
import { THINK } from './voice.js';

const LAYERS = ['jacket', 'sweater', 'shirt'], ORDER = ['shirt', 'sweater', 'jacket', 'boots'];
// wide: how much line it takes, in metres. dries: how fast beside a wool shirt.
const HANGS = {
  jacket: { wide: 0.62, dries: 1.1 }, sweater: { wide: 0.6, dries: 0.9 }, shirt: { wide: 0.95, dries: 1 }, boots: { wide: 0.34, dries: 0.42 }, poncho: { wide: 0.8, dries: 3 },
  mitts: { wide: 0.42, dries: 1.2 }, furmitts: { wide: 0.36, dries: 0.6 }, hood: { wide: 0.36, dries: 0.6 }, vest: { wide: 0.5, dries: 0.5 }, liners: { wide: 0.36, dries: 1 },
};
if (STYLE.man) { HANGS.jacket.wide = 0.68; HANGS.sweater.wide = 0.65; HANGS.shirt.wide = 1.12; }          // his clothes in their real size
export const isCloth = id => id in HANGS;
export const wideOf = id => HANGS[id].wide;
const own = id => id === 'boots' || id in CLOTHES;          // the four things he walked in wearing
const nameOf = id => (id === 'boots' ? 'boots' : ITEMS[id].name.toLowerCase());
const DAMP = 0.18, FROZEN = 27;

// ---------- on and off ----------
const wetOn = (b, k) => (k === 'boots' ? b.feet : clamp(b.worn[k] / CLOTHES[k].hold, 0, 1));
// Takes a piece off him and returns what it is like, ready to be put somewhere.
function strip(g, k) {
  const b = g.body, s = { wet: wetOn(b, k), torn: (b.torn && b.torn[k]) || 0 };
  b.off[k] = true; (b.away ||= {})[k] = true;
  if (k === 'boots') { if (b.grease) s.grease = b.grease; b.grease = 0; b.feet = 0; } else b.worn[k] = 0;
  if (k === 'shirt') b.under = Math.max(b.under || 0, s.wet * 0.6);          // what is under wet clothes is wet too
  if (b.torn) b.torn[k] = 0;
  return s;
}
function dress(g, k, s) {
  const b = g.body; delete b.off[k]; if (b.away) delete b.away[k];
  if (k === 'boots') { b.feet = s.wet || 0; b.grease = s.grease || 0; } else b.worn[k] = (s.wet || 0) * CLOTHES[k].hold;
  if (k === 'shirt') { b.worn.shirt = Math.max(b.worn.shirt, (b.under || 0) * 0.15); b.under = 0; }
  if (s.torn) (b.torn ||= { shirt: 0, sweater: 0, jacket: 0 })[k] = s.torn;
}
const changed = g => { g.updateEnv(0); g.emit('pose'); g.emit('pack'); };
const stowOr = (g, id, s) => { const { wet, ...more } = s; if (!g.put(id, wet || 0, more)) { g.drop(id, 1, wet || 0, more); g.say(THINK.full); } };
const under = g => (!g.body.off.jacket ? 'The jacket comes off first' : !g.body.off.sweater ? 'The sweater comes off first' : null);

// Where a piece is when it is not on him: { s, list, t } or null.
export function find(g, id) {
  for (const t of g.things) if (t.items && (t.type !== 'pile' || Math.hypot(t.x - g.p.x, t.z - g.p.z) < 60)) { const s = t.items.find(q => q.id === id && q.n > 0); if (s) return { s, t }; }
  const s = g.pack.find(q => q.id === id && q.n > 0); return s ? { s, t: null } : null;
}
const near = (g, t, r) => Math.hypot(t.x - g.p.x, t.z - g.p.z) < r;
/** Where it is, in words. */
export function whereIs(g, id) {
  if (own(id) ? !g.body.off[id] : g.body.wear && g.body.wear[id]) return 'on me';
  if (own(id) && !(g.body.away && g.body.away[id])) return 'tied to my pack';
  const at = find(g, id); if (!at) return 'lost';
  if (!at.t || at.t.type === 'pack') return 'in the bag';
  return at.t.type === 'pile' ? 'on the ground' : at.t.type === 'store' ? 'put away' : near(g, at.t, 25) ? 'hung up to dry' : 'hanging in camp';
}
// Takes one piece from wherever it lies.
function lift(g, at) {
  const { s, t } = at, x = { ...bare(s), wet: s.wet || 0 }; s.n = 0; delete x.cold; delete x.grass;
  if (t) { t.items = t.items.filter(q => q.n > 0); if ((t.type === 'pile' && !t.items.length && !t.stack) || (GONE.has(t.type) && !t.items.length)) g.removeThing(t); else g.touch(t); }
  g.tidy(); return x;
}
const GONE = new Set(['limb', 'boots']);          // these are nothing without what hangs on them

/** Put one of his four pieces on, or take it off. The line goes on his own menu and on the screen beside the bag. */
export function dressEntry(g, k) {
  const b = g.body, name = CLOTHES[k].name.toLowerCase(), job = { met: 1.5, at: null, pose: 'reach', time: k === 'shirt' ? 1 : 0.4 };
  if (!b.off[k]) return { ...job, label: `Take off the ${name}`, note: [wetWord(wetOn(b, k)), k === 'shirt' ? 'Down to my long underwear' : ''].filter(Boolean).join('. '), why: k === 'shirt' ? under(g) : null, can: () => (b.off[k] ? 'It’s off already.' : k === 'shirt' && under(g) ? `${under(g)}.` : null),
    done: () => { stowOr(g, k, strip(g, k)); changed(g); } };
  const at = find(g, k), far = at && at.t && !near(g, at.t, 12), why = !at ? 'I don’t have it any more' : far ? 'It isn’t here' : null;
  return { ...job, label: `Put on the ${name}`, note: at ? wetWord(at.s.wet || 0) : '', why, ...(at && at.t ? { at: { x: at.t.x, z: at.t.z }, reach: 1.6 } : {}), can: () => { const q = find(g, k); return !q ? 'I don’t have it any more.' : q.t && !near(g, q.t, 12) ? 'It isn’t here.' : null; },
    done: () => { const q = find(g, k); if (q) wearIt(g, k, q); } };
}
/** Boots that are really somewhere else, so they cannot just be pulled back on. null while they are on him or tied to the pack. */
export function bootsAway(g) {
  if (!g.body.off.boots || !(g.body.away && g.body.away.boots)) return null;
  const at = find(g, 'boots'), why = !at ? 'I don’t have them any more' : at.t && !near(g, at.t, 12) ? 'They’re not here' : null;
  return { why, note: at ? `They’re ${wetWord(at.s.wet || 0)}` : '', at: at && at.t ? { x: at.t.x, z: at.t.z } : null, can: () => { const q = find(g, 'boots'); return !q ? 'I don’t have them any more.' : q.t && !near(g, q.t, 12) ? 'They’re not here.' : null; }, done: () => { const q = find(g, 'boots'); if (q) wearIt(g, 'boots', q); } };
}
function wearIt(g, id, at) {
  const cold = at.s.cold, x = lift(g, at), felt = x.wet < DAMP ? 'dryOn' : x.wet > 0.38 ? 'wetOn' : null;
  if (own(id)) dress(g, id, x); else (g.body.wear ||= {})[id] = { ...x, id };
  if (cold) g.mull('stiffon', 0.5, THINK.stiffOn, 'bad'); else if (felt) g.mull(felt, 3, THINK[felt], felt === 'dryOn' ? 'good' : 'bad');
  if (felt === 'dryOn') g.cheer('dry clothes', 1.5);
  changed(g);
}

// ---------- hanging up ----------
export const spaceOf = t => (t.type === 'line' ? Math.max(1.3, t.span - 0.5) : t.type === 'limb' ? 1.0 : t.type === 'boots' ? 0.4 : t.loft ? 2.6 : 1.5);
const used = t => t.items.reduce((n, s) => n + (isCloth(s.id) ? wideOf(s.id) : t.type === 'rack' ? 0.085 * s.n : 0), 0);
const fitsOn = (t, id) => used(t) + wideOf(id) <= spaceOf(t) + 0.01;
/** How many strips of meat the clothes on a rack leave no room for. */
export const clothSpace = t => Math.round(t.items.reduce((n, s) => n + (isCloth(s.id) ? wideOf(s.id) : 0), 0) / 0.085);

// Everything that could be hung: worn, carried, or lying beside him. take() gets it off him and into the hand.
function wearables(g) {
  const b = g.body, out = [], add = (id, wet, take, more = {}) => out.push({ id, wet, take, name: nameOf(id), ...more });
  for (const k of [...LAYERS, 'boots']) {
    const slung = k === 'boots' && b.off.boots && !(b.away && b.away.boots);
    if (!b.off[k] || slung) add(k, wetOn(b, k), () => strip(g, k), { on: !slung, why: k === 'shirt' ? under(g) : null });
  }
  for (const k in b.wear || {}) if (isCloth(k)) add(k, b.wear[k].wet || 0, () => { const s = { ...bare(b.wear[k]), wet: b.wear[k].wet || 0 }; delete b.wear[k]; return s; }, { on: true });
  const seen = new Set(out.map(q => q.id));
  for (const s of g.atHand()) if (isCloth(s.id) && s.n > 0 && !seen.has(s.id)) { seen.add(s.id); add(s.id, s.wet || 0, () => { const t = g.things.find(q => q.items && q.items.includes(s)); return lift(g, { s, t: t || null }); }); }
  return out;
}
function putUp(g, t, q) {
  const s = q.take(), wrung = s.wet > 0.5;
  if (wrung) s.wet = q.id === 'boots' ? 0.7 : 0.5;          // the worst of the water is wrung out first
  t.items.push({ id: q.id, n: 1, ...s }); if (t.id) g.touch(t); changed(g);
  if (wrung) g.mull('wrung', 4, THINK.wrung); else g.mull('hungup', 8, THINK.hungUp);
}
const hangTime = q => (q.on ? 0.9 : 0.6) + (q.wet > 0.5 ? 1.5 : 0);
// Lines for hanging things on t, or on something made by make() with the first piece.
function hangLines(g, t, e, base, make, group) {
  const all = wearables(g), space = t || make.like, wet = all.filter(q => q.wet >= DAMP), target = () => (t && !t.gone ? t : t = make());
  const again = id => wearables(g).find(q => q.id === id), full = 'No room left on it';
  if (wet.length > 1) e.push({ ...base, in: group, label: 'Hang up everything that’s wet', time: wet.reduce((n, q) => n + hangTime(q), 0), sound: 'rustle', why: wet.some(q => fitsOn(space, q.id)) ? null : full, note: `${list(wet.map(q => q.name))}. ${wet.some(q => q.id === 'shirt') ? 'Cold work until I’m dressed again' : 'Wrung out first'}`,
    done: () => { let left = false; for (const { id } of wet) { const q = again(id); if (!q || q.why) continue; if (fitsOn(t || space, id)) putUp(g, target(), q); else left = true; } if (left) g.say(THINK.lineFull); } });
  for (const q of all) e.push({ ...base, in: group, uses: [q.id], label: `Hang up the ${q.name}, ${wetWord(q.wet)}`, time: hangTime(q), sound: 'rustle', why: q.why || (fitsOn(space, q.id) ? null : full), note: q.on ? `I’m wearing ${/s$/.test(q.name) ? 'them' : 'it'}` : '',
    can: () => { const n = again(q.id); return !n ? 'It isn’t at hand.' : n.why ? `${n.why}.` : null; }, done: () => { const n = again(q.id); if (n) putUp(g, target(), n); } });
}
const list = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`).replace(/^./, c => c.toUpperCase());

// ---------- what hangs there ----------
const HAND = { met: 1.8, pose: 'reach', sound: 'rustle' };
/** Lines for the clothes on a line, branch or rack: put them on, or take them down. */
export function clothLines(g, t, e, at, reach = 1.5) {
  const base = { ...HAND, at, reach, store: t }, up = t.items.filter(s => isCloth(s.id)), has = s => (t.items.includes(s) && s.n > 0 ? null : 'It’s gone from there.');
  const order = s => { const i = ORDER.indexOf(s.id); return i < 0 ? 9 : i; };
  const free = s => (own(s.id) || !(g.body.wear && g.body.wear[s.id])) && !(s.id === 'shirt' && under(g));
  if (up.length > 1) {
    e.push({ ...base, label: 'Put it all back on', time: up.length * 0.6, note: up.some(s => s.wet >= DAMP) ? 'Not all of it is dry yet' : 'All dry', done: () => { for (const s of [...up].sort((a, c) => order(a) - order(c))) if (!has(s) && free(s)) wearIt(g, s.id, { s, t }); } });
    e.push({ ...base, label: 'Take it all down', time: up.length * 0.3, note: 'Into the bag', done: () => { for (const s of up) if (!has(s)) takeDown(g, s, t); } });
  }
  for (const s of up) {
    e.push({ ...base, label: `Put on the ${nameOf(s.id)}, ${s.cold ? 'frozen stiff' : wetWord(s.wet || 0)}`, time: 0.7, why: free(s) ? null : s.id === 'shirt' ? under(g).replace('comes off', 'has to come off') : 'I have one on', can: () => has(s), done: () => wearIt(g, s.id, { s, t }) });
    e.push({ ...base, label: `Take down the ${nameOf(s.id)}`, time: 0.3, can: () => has(s), done: () => takeDown(g, s, t) });
    if (s.id === 'boots' && !s.grass) e.push({ ...base, label: 'Stuff the boots with dry grass', time: 0.8, pose: 'kneel', uses: ['grass'], why: s.wet < DAMP ? 'They’re dry already' : g.has('grass') ? null : 'Needs dry grass. It grows in open ground', note: 'It draws the water out from the inside', can: () => has(s) || (g.has('grass') ? null : 'I’ve no grass left.'), done: () => { g.take('grass'); s.grass = 1; g.touch(t); g.say(THINK.bootGrass); } });
  }
}
function takeDown(g, s, t) {
  const x = lift(g, { s, t });
  if (s.id === 'boots') { const b = g.body; b.away && delete b.away.boots; b.feet = x.wet; b.grease = x.grease || 0; } else stowOr(g, s.id, x);          // boots go back on their laces, tied to the pack
  changed(g);
}
export function hangEntries(g, t, e, at, reach = 1.5) { hangLines(g, t, e, { ...HAND, at, reach, store: t }, null, 'Hang up'); }
export function clothMenu(g, t, at, e) {
  if (!['line', 'limb', 'boots'].includes(t.type)) return null;
  // He walks to the nearest part of a long line.
  if (t.type === 'line') { const k = clamp((g.p.x - t.x) * Math.sin(t.rot) + (g.p.z - t.z) * Math.cos(t.rot), -t.span / 2 + 0.6, t.span / 2 - 0.6); at = { x: t.x + Math.sin(t.rot) * k, z: t.z + Math.cos(t.rot) * k }; }
  e.push({ label: 'Look at it', time: 0, at, reach: 3.5, done: () => g.say(clothWords(g, t)) });
  clothLines(g, t, e, at);
  if (t.type !== 'boots') hangEntries(g, t, e, at);
  if (t.type === 'line') e.push({ ...HAND, at, reach: 1.5, store: t, label: 'Take the line down', time: 1 + t.items.length * 0.3, note: t.items.length ? 'What hangs on it goes in the bag' : '', done: () => { for (const s of [...t.items]) takeDown(g, s, t); g.removeThing(t); g.give('cord', t.cords || 1, 0); } });
  return { title: { line: 'Clothesline', limb: 'Clothes on a branch', boots: 'My boots, drying' }[t.type], entries: e, target: t };
}

// ---------- making a place ----------
export const LINE = [1.6, 4.6, 7];          // the shortest, the longest on one cord, and on two
export function lineWhy(g, a, b) {
  const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < LINE[0]) return 'Too close together';
  if (d > LINE[2]) return 'Too far for a line'; if (d > LINE[1] && g.count('cord') < 2) return 'Too far for one length of cord';
  if (Math.abs(g.world.height(a.x, a.z) - g.world.height(b.x, b.z)) > 0.8) return 'The ground is too steep here';
  if (g.things.some(t => t.type === 'line' && [t.a.id, t.b.id].includes(a.id) && [t.a.id, t.b.id].includes(b.id))) return 'There’s a line here already';
  const on = (o, r) => { const L = d * d, k = ((o.x - a.x) * (b.x - a.x) + (o.z - a.z) * (b.z - a.z)) / L; return k > 0.03 && k < 0.97 && Math.hypot(a.x + (b.x - a.x) * k - o.x, a.z + (b.z - a.z) * k - o.z) < r; };
  for (const o of g.world.near((a.x + b.x) / 2, (a.z + b.z) / 2, d / 2 + 1)) if (['spruce', 'birch', 'snag', 'sapling', 'boulder'].includes(o.kind) && !o.gone && o.id !== a.id && o.id !== b.id && on(o, 0.35)) return 'There’s a tree or rock in the way';
  for (const t of g.things) if (t.id !== a.id && t.id !== b.id && (['wall', 'hut', 'lodge', 'post', 'fire'].includes(t.type) || (isRoof(t) && t.side)) && on(t, t.type === 'fire' || t.type === 'post' ? 0.6 : 1)) return t.type === 'fire' ? 'The fire is right underneath' : 'Something is in the way';
  // Along the ridge of a tarp is fine, and dry. Out toward its edges the cloth is too low.
  for (const t of g.things) if (t.type === 'tarp') for (let k = 0.05; k < 1; k += 0.1) { const q = local(t, a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k); if (Math.abs(q.u) < t.span / 2 && Math.abs(q.v) > 0.35 && Math.abs(q.v) < 1.7) return 'The tarp hangs too low there. Along its ridge there’s room'; }
  return null;
}
export function lineJob(g, a, b) {
  const t = between('line', a, b), n = t.span > LINE[1] ? 2 : 1;
  return { label: 'Tie up a clothesline', time: 2 * (1.1 - g.body.skills.knots * 0.04), met: 2, at: { x: t.x, z: t.z }, reach: 1.4, pose: 'reach', sound: 'rustle', can: () => (g.count('cord') < n ? 'I need cord for that.' : lineWhy(g, a, b)),
    done: () => { g.take('cord', n); g.addThing({ ...t, cords: n, items: [] }); g.gain('knots', 0.06); g.say(THINK.lineUp); } };
}
const BOUGH = { spruce: 1.25, birch: 0.62, snag: 0.55 };
/** A branch he can reach. Offered on the tree while there is something wet to hang. */
export function branchEntries(g, e, o) {
  if (!BOUGH[o.kind] || o.gone || o.scale < 0.55 || g.things.some(t => t.type === 'limb' && t.tree === o.id) || !wearables(g).some(q => q.wet >= DAMP)) return;
  const a = Math.atan2(g.p.x - o.x, g.p.z - o.z), r = BOUGH[o.kind] * (o.kind === 'spruce' ? o.scale : 1), t = { type: 'limb', tree: o.id, kind: o.kind, r, x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r, rot: a, items: [] };
  const make = () => g.addThing(t); make.like = t;
  hangLines(g, null, e, { ...HAND, at: { x: t.x, z: t.z }, reach: 1.3 }, make, 'Hang on a branch');
}
/** Boots do best standing up near the heat, a pace or so from the flames. */
export function bootsByFire(g, f, job) {
  const q = wearables(g).find(q => q.id === 'boots'); if (!q || g.things.some(t => t.type === 'boots' && near({ p: f }, t, 2.5))) return;
  job(`Stand my boots by the fire, ${wetWord(q.wet)}`, 0.8, 1.6, () => {
    const n = wearables(g).find(q => q.id === 'boots'); if (!n) return;
    const a = Math.atan2(g.p.x - f.x, g.p.z - f.z) + 0.6, t = g.addThing({ type: 'boots', x: f.x + Math.sin(a) * 1.05, z: f.z + Math.cos(a) * 1.05, rot: a + Math.PI, items: [] }); putUp(g, t, n);
  }, { pose: 'kneel', sound: 'rustle', why: q.wet < DAMP ? 'They’re dry' : null, note: q.on ? 'In my socks until they’re dry' : 'They dry slowly, even here' });
}
/** When the tree or post goes, so does what was tied to it. */
export function lineDown(g, id) {
  for (const t of [...g.things]) if ((t.type === 'line' && (t.a.id === id || t.b.id === id)) || (t.type === 'limb' && t.tree === id)) {
    for (const s of t.items) g.drop(s.id, 1, s.wet || 0, bare(s), t.x, t.z); if (t.type === 'line') g.drop('cord', t.cords || 1, 0, undefined, t.x, t.z);
    t.items = []; g.removeThing(t); g.say('My wet things end up on the ground.', 'bad');
  }
}

// ---------- drying ----------
/* The share of its water a wool shirt loses in an hour. Sun and moving air do most of it, warm air holds more than cold, and night air hardly takes any.
   Below freezing the ice still leaves cloth, only far more slowly. heat: watts from a fire, as he would feel them there. */
export function dryRate({ temp, wind, sun, light, heat }) {
  const air = temp < FROZEN ? 0.3 : clamp((temp - 18) / 45, 0.3, 1.3), night = light < 0.2 && temp >= FROZEN ? 0.45 : 1;
  return (0.025 + 0.07 * sun + 0.008 * Math.min(12, wind)) * air * night + heat / 130 * 0.22;
}
/** What reaches a place where things hang. */
export function airAt(g, t) {
  const w = g.env.weather, roof = g.roofAt(t.x, t.z), room = roomAt(g, t.x, t.z);
  t.shade = roof.wind; t.canopy ??= g.world.canopy(t.x, t.z); t.still ??= g.world.windShelter(t.x, t.z); t.open ??= g.world.open(t.x, t.z);
  let heat = 0; for (const f of g.things) if (f.type === 'fire') { const d = Math.hypot(f.x - t.x, f.z - t.z); if (d < 6 && roomAt(g, f.x, f.z) === room) heat = Math.max(heat, fireWatts(f.fire, Math.max(0.9, d))); }
  const high = t.type === 'boots' ? 0.4 : 1;
  return { temp: w.temp + (roof.warm || 0) * 0.5, wind: w.wind * (1 - t.still) * (1 - roof.wind) * high, light: g.env.light, sun: roof.rain > 0.5 ? 0 : (1 - w.cloud) * g.env.light * (0.3 + 0.7 * t.open), heat, rain: (w.rain + (w.snow || 0) * 0.25) * (1 - t.canopy) * (1 - roof.rain) * (t.cover === 'poncho' ? 0.12 : 1) };
}
const PLACES = new Set(['line', 'limb', 'boots', 'rack']);
export function stepDrying(g, dt) {
  const b = g.body;
  if (b.off.shirt) {          // long underwear alone: rain goes straight to the skin, and so does everything that would have wet the shirt
    if (b.worn.shirt > 0) { b.under = Math.max(b.under || 0, clamp(b.worn.shirt / CLOTHES.shirt.hold, 0, 1)); b.worn.shirt = 0; }
  }
  g.dryDue = (g.dryDue || 0) + dt; if (g.dryDue < 1) return;
  const min = g.dryDue, h = min / 60; g.dryDue = 0;
  for (const t of g.things) if (PLACES.has(t.type) && t.items.some(s => isCloth(s.id))) {
    const air = airAt(g, t), rate = dryRate(air); let redraw = false, dried = 0;
    for (const s of t.items) if (isCloth(s.id)) {
      const was = s.wet || 0, k = air.rain > 0.03 ? air.rain * 0.45 * (s.id === 'poncho' ? 0.3 : 1) - air.heat / 130 * 0.2 : -rate * HANGS[s.id].dries * (s.grass ? 1.7 : 1);
      s.wet = clamp(was + k * h, 0.02, 1); if (air.rain > 0.03 && k < 0 && was < 0.02) s.wet = was;
      const cold = air.temp < FROZEN && air.heat < 25 && s.wet > 0.2; if (cold !== !!s.cold) { if (cold) s.cold = 1; else delete s.cold; redraw = true; }
      if (Math.floor(s.wet * 6) !== Math.floor(was * 6)) redraw = true;
      if (was >= 0.1 && s.wet < 0.1) dried++;
    }
    if (redraw) g.touch(t);
    const left = t.items.some(s => isCloth(s.id) && s.wet >= 0.1), here = near(g, t, 30) && !g.asleep;
    if (dried && !left && here) g.mull('clothesdry', 1, THINK.clothesDry, 'good');
    if (air.rain > 0.12 && here && t.items.some(s => isCloth(s.id))) g.mull('clothesrain', 6, THINK.clothesRain, 'bad');
    if (here && t.items.some(s => s.cold)) g.mull('clothesfrozen', 30, THINK.clothesFrozen);
  }
}
/** Clothes stuffed in the bag or lying in a heap hardly dry at all. */
export function dampStep(s, rain, heat, dt) { s.wet = clamp((s.wet || 0) + (rain > 0.03 ? rain * 0.35 : -(s.wet > 0.03 ? 0.008 + heat / 130 * 0.08 : 0)) * dt / 60, 0, 1); }
export const ownCloth = id => own(id);

/** Runs saved before clothes were real things: what was off goes in the bag. */
export function oldClothes(g) {
  const b = g.body; for (const k of LAYERS) if (b.off[k] && !(b.away && b.away[k])) stowOr(g, k, strip(g, k));
}

export function clothWords(g, t) {
  const up = t.items.filter(s => isCloth(s.id)); if (!up.length) return 'Just the cord, for now.';
  const air = airAt(g, t), wet = up.filter(s => s.wet >= DAMP), how = air.rain > 0.03 ? 'And it’s raining on it.' : air.heat > 40 ? 'The fire’s doing most of the work.' : air.heat > 12 ? 'A little warmth from the fire reaches it.' : air.temp < FROZEN ? 'Frozen things dry, but it takes an age.' : air.light < 0.2 ? 'Nothing dries much at night, away from a fire.' : air.sun > 0.4 && air.wind > 2 ? 'Sun and a breeze. Good drying weather.' : air.sun > 0.4 ? 'The sun is on it.' : air.wind > 3 ? 'The wind is helping.' : 'Slow, in still gray air.';
  return `${list(up.map(s => `${nameOf(s.id)} ${s.cold ? 'frozen stiff' : wetWord(s.wet)}`))}. ${wet.length ? how : 'It can all come down.'}`;
}
/** Mending what is off him but at hand. my(label, minutes, effort, why, done) adds a line. */
export function mendEntries(g, my) {
  let n = 0;
  for (const s of g.atHand()) if (own(s.id) && s.torn > 0.05) { n++; my(`Mend the ${s.id === 'shirt' ? 'shirt and trousers' : s.id}`, 12, 1.5, null, () => { useUp(g, 'sewing', 0.06); s.torn = 0; g.say(THINK.mended); }); }
  return n;
}
