// Knowing where he is. By day, near camp and along his own marks he is sure of his way. In the dark, in fog and in thick snow on
// ground he does not know it slips, slowly: he walks in curves, points the wrong way and draws the wrong map.
// He keeps his own idea of where he is (the real spot plus an error that grows while he is lost), and the bark map is drawn from that.
// No drawing happens here.
import { compass, isRoof } from './shelter.js';
import { hash2, noise, clamp, lerp, smooth } from './rng.js';
import { PLACES, drawn } from './places.js';
import { THINK } from './voice.js';

const SQUARE = 16, UNSURE = 0.6, LOST = 0.34, MOST = 9000;
const MARKS = { blaze: 1, cairn: 1 }, WORTH = { blaze: 1, cairn: 1, trap: 1, store: 1, pit: 0 };
const key = (x, z) => Math.floor(x / SQUARE) + ',' + Math.floor(z / SQUARE);
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* sure: 1 is certain, 0 is no idea. err: how far off he has it. start: where he came in. been: squares of ground he has walked.
   trek: new ground as he walked it, x and z in turn, null where he lifted the line. water and places: what he has seen. charts: his maps. */
export const newNav = p => ({ sure: 1, err: [0, 0], start: [Math.round(p.x), Math.round(p.z)], been: {}, trek: [], water: {}, places: {}, charts: {} });

// ---------- camp ----------
const HOMES = { lodge: 6, roof: 6, hut: 5, leanto: 4, tarp: 4, bed: 3, fire: 2 };
const isHome = t => HOMES[t.type] && (t.type !== 'fire' || t.fire.everLit);
/** Where he thinks of as home: the best shelter, the newest of its kind, or the place he walked in. */
export function home(g) {
  let best = null; for (const t of g.things) if (isHome(t) && (!best || HOMES[t.type] >= HOMES[best.type])) best = t;
  return best ? { x: best.x, z: best.z, camp: true } : { x: g.nav.start[0], z: g.nav.start[1], camp: false };
}
const nearHome = (g, r) => g.things.some(t => isHome(t) && far(t, g.p) < r) || (!g.things.some(isHome) && Math.hypot(g.nav.start[0] - g.p.x, g.nav.start[1] - g.p.z) < r);

// ---------- how sure he is ----------
/** What takes his bearings away here and now, 0 to 1. */
export function blind(g) {
  const w = g.env.weather, s = g.weather.sun(g.t), m = g.weather.moon(g.t), clear = 1 - smooth(0.35, 0.85, w.cloud), c = g._cover;
  const moon = m.light * (1 - w.cloud * 0.9), black = (1 - smooth(0.12, 0.6, s.light)) * (1 - 0.6 * moon) * (1 - 0.15 * clear);
  const grey = 0.3 * smooth(0.6, 0.95, w.cloud) * (1 - c.open * 0.6), fog = 0.95 * smooth(0.15, 0.75, w.fog || 0), snow = 0.85 * smooth(0.5, 1.6, w.snow || 0);
  return 1 - (1 - black) * (1 - grey) * (1 - fog) * (1 - snow);
}
/** Something here that he knows for certain. Returns how quickly it sets him right, per minute. */
export function anchor(g) {
  const p = g.p, n = g.nav; let k = 0;
  if (nearHome(g, 40)) k = 0.3; else if (nearHome(g, 75)) k = 0.08;
  const lit = g.env.lit || g.env.light > 0.3, r = lit ? 13 : 4.5;
  for (const t of g.things) if (MARKS[t.type] && !t.astray && Math.abs(t.x - p.x) < r && Math.abs(t.z - p.z) < r) k = Math.max(k, 0.16);
  if ((n.been[key(p.x, p.z)] || 0) > 2 && g.marks.wear(p.x, p.z) > 0.3) k = Math.max(k, 0.06);          // his own worn path
  if (g._cover.bank < 10) k = Math.max(k, 0.05);                                           // water only runs one way
  if (lit && g.world.places && g.world.places.around(p.x, p.z, 0, q => q.r + 12).some(q => (n.places[q.id] || {}).again)) k = Math.max(k, 0.08);
  return k;
}
export const LOST_AT = LOST;
export const isLost = g => g.nav.sure < LOST;
export const isUnsure = g => g.nav.sure < UNSURE;

export function stepNav(g, dt) {
  const n = g.nav, p = g.p, was = n.sure, moved = Math.min(20, Math.max(0, g.stats.walked - (g.navWalked ?? g.stats.walked))); g.navWalked = g.stats.walked;
  if (g.asleep) return;
  g.navWait = (g.navWait || 0) - dt; if (!g.navNow || g.navWait <= 0 || far(g.navNow, p) > 2) { g.navWait = 0.7; g.navNow = { x: p.x, z: p.z, blind: blind(g), hold: anchor(g), known: (n.been[key(p.x, p.z)] || 0) > 1 }; }
  const { blind: dim, hold, known } = g.navNow, goal = 1 - dim;
  if (hold) n.sure += (1 - n.sure) * (1 - Math.exp(-dt * hold));
  else if (goal > n.sure) n.sure += (goal - n.sure) * (1 - Math.exp(-dt * 0.035));
  else if (moved) n.sure += (goal - n.sure) * (1 - Math.exp(-dt * (known ? 0.012 : 0.042)));      // standing still, he keeps what he has
  // His own idea of where he is slides off while he walks unsure, and comes right again at something he knows.
  if (moved && n.sure < UNSURE) { const a = (hash2(Math.floor(g.t / 90), 3, g.seed + 71)) * 6.283 + noise(g.t / 40, 5, g.seed + 72) * 3, k = moved * 0.5 * (1 - n.sure / UNSURE); n.err[0] += Math.sin(a) * k; n.err[1] += Math.cos(a) * k; }
  const back = Math.exp(-dt * (hold ? hold * 1.6 : n.sure > 0.75 ? 0.012 : 0)); n.err[0] *= back; n.err[1] *= back;
  if (moved) walked(g);
  // What he makes of it, once each time.
  if (n.sure < UNSURE && was >= UNSURE) g.mull('unsure', 3, (g.env.weather.fog || 0) > 0.4 ? THINK.fogUnsure : THINK.unsure);
  if (n.sure < LOST && was >= LOST) { n.lost = 1; g.mull('lost', 2, THINK.lost, 'bad'); }
  if (n.lost && n.sure > 0.72) { n.lost = 0; g.mull('found', 0.5, THINK.found, 'good'); }
}

// Every few steps: the ground he covers, and what he can see from it.
function walked(g) {
  const n = g.nav, p = g.p, w = g.world, at = g.navAt;
  if (at && far(at, p) < 4) return;
  const jump = !at || far(at, p) > 30, k = key(p.x, p.z), seen = n.been[k] || 0, fresh = k !== g.navKey; g.navAt = { x: p.x, z: p.z }; g.navKey = k;
  if (jump) lift(n);
  if (fresh) {
    g.navLast ||= {}; const ago = g.t - (g.navLast[k] ?? g.t);
    if (seen && ago > 12 && ago < 600 && isUnsure(g) && !g.navNow.hold) g.mull('circle', 3, THINK.circle, 'bad');
    g.navLast[k] = g.t; n.been[k] = Math.min(9, seen + 1);
    if (!seen && n.trek.length < MOST) n.trek.push(Math.round(p.x + n.err[0]), Math.round(p.z + n.err[1])); else if (seen) lift(n);
  }
  const view = (g.env.lit ? 1 : 0.35) * (1 - 0.6 * (g.env.weather.fog || 0)), reach = 38 * view;
  if (w.riverCentre && g._cover.bank < reach) {                       // the stream, row by row
    const i = Math.round(p.x / 420), j = Math.round(p.z / 14);
    for (let a = -1; a <= 1; a++) for (let b = -4; b <= 4; b++) { const id = `${i + a},${j + b}`, z = (j + b) * 14; if (n.water[id] || !w.runs(i + a, z)) continue; const x = w.riverCentre(i + a, z); if (Math.hypot(x - p.x, z - p.z) < reach + 14) n.water[id] = [Math.round(x + n.err[0]), Math.round(z + n.err[1]), ...(w.isRiver(i + a, z) ? [Math.round(w.riverWidth(i + a, z))] : [])]; }
  }
  if (w.places) for (const q of w.places.around(p.x, p.z, 0, q => q.r + 26 * view)) {
    if (q.kind === 'lake' && w.places.edge(q, p.x, p.z) > 40 * view) continue;                          // it reaches much farther one way than the other
    const old = n.places[q.id], close = far(q, p) < q.r + 12;
    if (!old) n.places[q.id] = { kind: q.kind, x: Math.round(q.x + n.err[0]), z: Math.round(q.z + n.err[1]), ...drawn(w, q) };
    else { if (!close) old.left = 1; else if (old.left) old.again = 1; if (close && !isUnsure(g)) { old.x = Math.round(q.x); old.z = Math.round(q.z); } }
  }
}
function lift(n) { if (n.trek.length && n.trek.at(-1) !== null) n.trek.push(null); }

/** Unsure, he does not walk straight. The line he takes bends slowly to one side, then the other, the way it does for everyone. */
export function veer(g, dx, dz, len) {
  const n = g.nav; if (!n || n.sure >= UNSURE || len < 6) return [dx, dz];
  const most = 0.46 * (1 - n.sure / UNSURE), a = most * clamp((noise(g.stats.walked / 45, 11, g.seed + 73) - 0.5) * 4, -1, 1), c = Math.cos(a), s = Math.sin(a);
  return [dx * c + dz * s, dz * c - dx * s];
}

// ---------- in words ----------
export const how = d => (d < 60 ? 'close by' : d < 160 ? 'a short walk' : d < 400 ? 'a good walk' : d < 1000 ? 'a long walk' : 'a very long way');
/** The way he believes something lies, as an angle, and how far. */
export function guess(g, to) {
  const n = g.nav, x = to.x - g.p.x - n.err[0], z = to.z - g.p.z - n.err[1], off = n.sure < UNSURE ? (1 - n.sure / UNSURE) * 1.9 * (hash2(Math.floor(g.t / 45), 9, g.seed + 74) - 0.5) * 2 : 0;
  const a = Math.atan2(x, z) + off; return { a, d: Math.hypot(x, z), way: compass(Math.sin(a), Math.cos(a)) };
}
export function wayHome(g) {
  const h = home(g), q = guess(g, h), it = h.camp ? 'camp' : 'where I came in', It = h.camp ? 'Camp' : 'The place I came in';
  if (nearHome(g, 22)) return h.camp ? 'I’m standing in it.' : 'Right about here is where I came in.';
  if (isLost(g)) return [`${q.way[0].toUpperCase()}${q.way.slice(1)}? I’m guessing. I don’t know.`, `If I had to bet, ${q.way}. I wouldn’t bet much.`][Math.floor(g.t) % 2];
  if (isUnsure(g)) return `I think ${it} is to the ${q.way}. I think.`;
  return `${It} is to the ${q.way}. ${how(q.d)[0].toUpperCase()}${how(q.d).slice(1)}.`;
}
/** Turns him to face the way he believes. */
const face = (g, a) => { g.p.dir = a; };
export function askHome(g) { const h = home(g); if (!nearHome(g, 22)) face(g, guess(g, h).a); g.say(wayHome(g)); }

/** The sun, or the stars, give him north back. Said after the time and the weather. */
export function skyHelp(g) {
  const w = g.env.weather, s = g.weather.sun(g.t), n = g.nav; if (!isUnsure(g)) return;
  const seen = Math.max(w.cloud, smooth(0.2, 0.6, w.fog || 0)) < 0.65 && (s.up || s.light < 0.35);
  if (!seen) return g.say((w.fog || 0) > 0.4 ? THINK.noSkyFog : THINK.noSky);
  if (g.t - (n.sky ?? -1e9) > 25) { n.sky = g.t; n.sure = Math.max(n.sure, Math.min(0.66, n.sure + 0.34)); for (const i of [0, 1]) n.err[i] *= 0.55; }
  g.say(s.up ? THINK.sunWay : THINK.starWay); if (!isUnsure(g)) g.say(wayHome(g));
}
/** The word at the top right of the screen, or null. */
export function word(g) {
  return isLost(g) ? { level: 2, word: 'Lost', note: 'Nothing here looks familiar. Something I know would set me right: water, a mark, my own path.' }
    : isUnsure(g) ? { level: 1, word: 'Unsure of the way', note: 'My feet pull to one side. The sky or a mark would help.' } : null;
}

// ---------- marks ----------
// What a mark tells him: which way camp lay when he made it, unless he was lost himself.
function stamp(g, t) { const h = home(g); if (isUnsure(g)) t.astray = 1; t.home = [Math.round(h.x), Math.round(h.z)]; return t; }
export function readMark(g, t) {
  const n = g.nav, h = home(g), name = t.type === 'blaze' ? 'My blaze' : 'My stones';
  if (t.astray) return g.say(THINK.astray);
  n.sure = Math.max(n.sure, 0.8); n.err = [0, 0];
  const a = Math.atan2(h.x - t.x, h.z - t.z), next = g.things.filter(q => q !== t && MARKS[q.type] && !q.astray && far(q, t) < 60 && far(q, h) < far(t, h) - 4).sort((p, q) => far(p, t) - far(q, t))[0];
  const it = h.camp ? 'Camp' : 'Where I came in'; if (far(t, h) > 15) face(g, a);
  if (far(t, h) < 25) return g.say(`${name}. ${it} is just past it.`);
  g.say(`${name}. ${it} is to the ${compass(h.x - t.x, h.z - t.z)}${next ? `, and the next mark is ${compass(next.x - t.x, next.z - t.z) === compass(h.x - t.x, h.z - t.z) ? 'that way too' : `to the ${compass(next.x - t.x, next.z - t.z)}`}` : ''}.`);
}
const BARKED = { spruce: 1, birch: 1, snag: 1, char: 1 };
export const blazeOn = (g, o) => g.things.find(t => t.type === 'blaze' && t.tree === o.id);
/** For the menu of a standing tree. */
export function treeEntries(g, o, job, edgeWhy) {
  if (!BARKED[o.kind]) return;
  if (blazeOn(g, o)) return;
  const axe = g.stack('axe') || g.stack('hatchet');
  job('Cut a blaze', axe ? 0.6 : 1.4, 3.2, () => {
    // The lowest boughs of a spruce have to go first, or nobody would see the trunk.
    const had = o.left.boughs || 0; if (o.kind === 'spruce' && had < 2) { g.world.change(o, { left: { ...o.left, boughs: 2 } }); g._cover = null; g.emit('stripped', o); g.drop('boughs', 2 - had, clamp(g.fuel.fine * 0.7, 0.05, 0.9)); }
    g.addThing(stamp(g, { type: 'blaze', tree: o.id, kind: o.kind, variant: o.variant, turn: o.rot, scale: o.scale, x: o.x, z: o.z, rot: Math.atan2(g.p.x - o.x, g.p.z - o.z) })); g.say(isUnsure(g) ? THINK.blazeLost : THINK.blaze); }, { why: edgeWhy, pose: axe ? 'chop' : 'reach', sound: axe ? 'chop' : 'carve', note: 'Bare wood shows a long way off. A line of them leads back' });
}
/** For the menu of a blaze or a cairn. */
export function markMenu(g, t, at, e, job) {
  if (t.type === 'cairn' && !t.home) stamp(g, t);
  e.push({ label: 'Which way from here?', time: 0.15, met: 1.3, at, reach: 5, pose: 'look', note: 'I made this mark. It remembers better than I do', done: () => readMark(g, t) });
  if (t.type === 'blaze') { if (t.astray && !isUnsure(g)) job('Cut it over', 0.8, 3, () => { delete t.astray; stamp(g, t); g.touch(t); g.say(THINK.blaze); }, { why: g.edge() ? null : 'Needs a cutting edge', pose: 'chop', sound: 'chop', note: 'I made it while I was lost. Now I know better' }); return { title: 'Blazed tree', entries: e, target: t }; }
}
/** When a tree goes, its mark goes with it. */
export function treeGone(g, id) { for (const t of [...g.things]) if (t.type === 'blaze' && t.tree === id) g.removeThing(t); }

// ---------- the bark map ----------
export const chartOf = (g, s = g.stack('map')) => (s ? (g.nav.charts[s.chart] ||= blank(g)) : null);
const blank = g => ({ lines: [], water: {}, places: {}, marks: [], camp: null, upTo: 0, day: g.day });
const drawWhy = g => (!g.has('charcoal') ? 'Needs charcoal. There’s some in any dead fire' : !g.env.lit ? 'Too dark to draw' : g.env.rain > 0.08 ? 'The rain would wash it off. Under a roof, maybe' : isLost(g) ? 'I’m lost. Anything I drew now would be a lie' : null);
/** How much he knows that is not on the map yet. */
export function news(g, c) { const n = g.nav; return Math.floor((n.trek.length - c.upTo) / 2) + Object.keys(n.places).filter(k => !c.places[k]).length * 4 + Object.keys(n.water).filter(k => !c.water[k]).length * 0.3 + marksNow(g).filter(m => !c.marks.some(q => q[3] === m[3])).length * 2; }
const marksNow = g => g.things.filter(t => WORTH[t.type]).map(t => [t.type, Math.round(t.x), Math.round(t.z), t.id]);
export function drawOn(g, c) {
  const n = g.nav, new_ = n.trek.slice(c.upTo); let line = null;
  for (let i = 0; i < new_.length;) { if (new_[i] === null) { line = null; i++; continue; } if (!line) c.lines.push(line = []); line.push(new_[i], new_[i + 1]); i += 2; }
  lift(n); c.upTo = n.trek.length;
  // What is already drawn stays as it was drawn, right or wrong. Only marks that are gone get rubbed out.
  for (const k in n.water) c.water[k] ||= [...n.water[k]];
  for (const k in n.places) c.places[k] ||= { ...n.places[k] };
  const now = marksNow(g); c.marks = c.marks.filter(m => now.some(q => q[3] === m[3])); for (const m of now) if (!c.marks.some(q => q[3] === m[3])) c.marks.push([m[0], m[1] + Math.round(n.err[0]), m[2] + Math.round(n.err[1]), m[3]]);
  const h = home(g); c.camp = [Math.round(h.x), Math.round(h.z), h.camp ? 1 : 0]; c.day = g.day;
}
const rub = g => { if (Math.random() < 0.3) { g.take('charcoal'); if (!g.has('charcoal')) g.say(THINK.coalGone); } };
/** The job of drawing in what is new. */
export function addToMap(g, s) {
  const c = chartOf(g, s), k = news(g, c);
  return { label: 'Add to the map', time: clamp(2 + k * 0.12, 2, 25), met: 1.3, at: null, pose: 'kneel', sound: 'carve', uses: ['charcoal'], why: drawWhy(g) || (k < 1 ? 'Everything I know is on it' : null), can: () => drawWhy(g), note: 'Only what I’ve walked and seen myself', done: () => { drawOn(g, c); rub(g); g.gain('carving', 0.04); g.say(isUnsure(g) ? THINK.mapDoubt : THINK.mapAdd); g.emit('map'); } };
}
export function navMakes(g, make) {
  make('Bark map', 8, 1.4, ['bark', 'charcoal'], () => (!g.has('bark') ? 'Needs a piece of birch bark' : drawWhy(g)), () => {
    g.take('bark'); const id = (g.nav.chart = (g.nav.chart || 0) + 1), c = (g.nav.charts[id] = blank(g)); g.nav.trek = tidy(g.nav.trek); drawOn(g, c); g.give('map', 1, 0, { chart: id }); g.cheer('craft', 3); g.say(THINK.mapMade); }, { bare: true, note: 'Shows only where I have been and what I have seen' });
}
const tidy = t => t.filter((v, i) => v !== null || t[i - 1] !== null);
export function mapItem(g, s, e) { e.push({ label: 'Look at the map', time: 0, at: null, instant: true, done: () => g.emit('showmap', s) }, addToMap(g, s)); }
export function coalEntry(g, t, job) {
  const f = t.fire; if (!f.everLit || f.heat > 0.8) return;
  job('Pick out some charcoal', 1, 1.8, () => { t.coal = (t.coal || 0) + 1; g.give('charcoal', 2, 0); }, { why: (t.coal || 0) < 4 ? null : 'Only ash and crumbs left', pose: 'kneel', sound: 'dig', note: 'Draws on bark as well as any pencil' });
}
/** What he says when he opens it: his best guess at where he is on it. Never more than that. */
export function whereWords(g, c) {
  if (isLost(g)) return 'I can’t find myself on here. Nothing around me matches.';
  const n = g.nav, me = { x: g.p.x + n.err[0], z: g.p.z + n.err[1] }, all = [];
  if (c.camp) all.push([c.camp[2] ? 'camp' : 'where I came in', c.camp[0], c.camp[1], 1]);
  for (const q of Object.values(c.places)) all.push([`the ${PLACES[q.kind] ? PLACES[q.kind].name.toLowerCase() : q.kind}`, q.x, q.z, 1.2]);
  for (const m of c.marks) all.push([m[0] === 'cairn' ? 'my stones' : m[0] === 'blaze' ? 'a blaze of mine' : m[0] === 'trap' ? 'one of my traps' : 'my food cache', m[1], m[2], 1.6]);
  const best = all.map(([t, x, z, k]) => [t, Math.hypot(me.x - x, me.z - z), k, x, z]).sort((a, b) => a[1] * a[2] - b[1] * b[2])[0]; if (!best) return 'There’s hardly anything on it yet.';
  const [t, d, , x, z] = best, side = compass(me.x - x, me.z - z), nearWater = Object.values(c.water).some(q => Math.hypot(q[0] - me.x, q[1] - me.z) < 22), spot = d < 18 ? `right by ${t}` : d < 90 ? `just ${side} of ${t}` : d < 300 ? `a fair way ${side} of ${t}` : `far off to the ${side} of ${t}`;
  return isUnsure(g) ? `I might be ${spot}. Or I might not.` : `I must be ${spot}${nearWater ? ', by the water' : ''}.`;
}
