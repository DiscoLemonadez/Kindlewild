// Moments: something happens, time stops, and he chooses what to do about it. No choice is the right one. Each costs something and may give something.
// This file runs them. What can happen is written in src/moments/*.js, and meetings with animals that are really there are in encounter.js.
// g.tales (saved): { day, n: moments so far that day, last, seen: { id: when }, spots: places he means to come back to, flags }.
// g.moment (never saved): { c, a: the animal it is about, scene: the card that is up, or null while he is doing what was chosen, job, choice, done, held, lines }.
// Nothing here happens unless g.asks is set, which the screen does. Test scripts that never answer are left in peace.
import { chance } from './hunt.js';
import { heardMoose, sighted } from './encounter.js';
import { ITEMS } from './items.js';
import { water, stock } from './traps.js';
import { spill } from './animals.js';
import { soak } from './ford.js';
import { tear } from './hurts.js';
import { flames } from './fire.js';
import { compass } from './shelter.js';
import { cranberries, roseHips } from './forage.js';
import { wetness, waterShare } from './body.js';
import { remember, spell } from './journal.js';
import { clamp } from './rng.js';
import WATER from './moments/water.js';
import SOUNDS from './moments/sounds.js';
import FINDS from './moments/finds.js';
import SKY from './moments/sky.js';
import CAMP from './moments/camp.js';
import WINTER from './moments/winter.js';
import WALKING from './moments/walking.js';
import FOOD from './moments/food.js';
import NIGHT from './moments/night.js';
import SIGNS from './moments/signs.js';
import BEAR from './moments/bear.js';
import WOLVES from './moments/wolves.js';
import MOOSE from './moments/moose.js';
import { INJURY } from './injuries.js';
import { fatal, pledged } from './risk.js';
import { embolden, learnt, pull } from './haunts.js';

export const ALL = [...WATER, ...SOUNDS, ...FINDS, ...SKY, ...CAMP, ...WINTER, ...WALKING, ...FOOD, ...NIGHT, ...SIGNS, ...BEAR, ...WOLVES, ...MOOSE];
export const MOST = 3;                             // in one day. About two is usual, and there is no least: it is all chance
const EVERY = 330, RARE = 0.25, GAP = 25, REST = 25 * 1440;     // game minutes: how long between two on average when he is free, the least between two, and before the same one can come again. RARE: how much rarer the ones are that can feed him. Trapping, fishing, gathering and hunting are how he eats
export const newTales = () => ({ day: 0, n: 0, last: -1e9, seen: {}, spots: [], flags: {} });
// Something with teeth comes close once in several days at most, however much he leaves lying about.
export const CLOSE = 3 * 1440; export const braced = g => g.t - (g.tales.flags.danger ?? -1e9) > CLOSE;
const rnd = Math.random, one = l => l[Math.floor(rnd() * l.length)], call = (v, c) => (typeof v === 'function' ? v(c) : v);
export const today = g => { const t = g.tales; if (t.day !== g.day) { t.day = g.day; t.n = 0; } return t.n; };
// Something to eat is offered by chance once a day at most, animals he happens on included.
export const fed = g => g.tales.fed === g.day;
export const room = g => today(g) < MOST && g.t - g.tales.last > GAP;
// In trouble he has no eyes for anything else.
export const calm = g => !g.asleep && !g.lying && !g.plight && !g.over && !g.moment && !g.inWater && !(g._cover && g._cover.high > 0.3) && g.body.shiver < 45 && g.body.core > 35.6 && !g.beasts.list.some(a => a.state === 'charge');          // nor above the trees, where nothing lives and he only wants down

// ---------- what a moment can ask about, and what it can do ----------
const near = (g, r) => { const k = {}; for (const o of g.world.near(g.p.x, g.p.z, r)) if (!o.gone) k[o.kind] = (k[o.kind] || 0) + 1; return k; };
function riverAt(g) { for (let r = 0.5; r < 7; r += 0.8) for (let a = 0; a < 6.28; a += 0.5) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r; if (g.world.bank(x, z) < -0.7) return { x, z }; } return null; }
export function context(g, a) {
  const b = g.body, e = g.env, w = e.weather, s = g.season, d = ((g.t / 1440) + 226) % 365, add = (k, v) => { b[k] = clamp((b[k] || 0) + v, 0, 100); };
  let kinds, river, pool;
  const c = {
    g, a, env: e, hour: g.hour, day: g.day, light: e.light, dark: e.dark, low: !e.dark && e.light < 0.7, rain: w.rain, falling: w.snow || 0, fog: w.fog || 0, wind: w.wind, gusts: e.wind, cloud: w.cloud, temp: w.temp, moon: e.light < 0.25 ? g.weather.moon(g.t).light * (1 - w.cloud) : 0,
    snow: s.snow || 0, ice: s.ice || 0, leaves: s.leaves, berries: s.berries > 0.3 && s.snow < 0.03, cranberries: cranberries(g) > 0.2 && s.snow < 0.1, hips: roseHips(g) > 0.2,
    season: d < 80 || d >= 335 ? 'winter' : d < 152 ? 'spring' : d < 244 ? 'summer' : d < 305 ? 'fall' : 'winter',
    bank: g.world.bank(g.p.x, g.p.z), open: e.shelter.open, trees: e.shelter.rain, trail: g.world.trail(g.p.x, g.p.z), roof: (e.roof.rain || 0) > 0.55, load: g.load(),
    fire: e.fireThing && flames(e.fireThing.fire) ? e.fireThing : null, camp: g.things.some(t => ['tarp', 'hut', 'leanto', 'lodge', 'roof', 'slab', 'bed'].includes(t.type) && Math.hypot(t.x - g.p.x, t.z - g.p.z) < 12), sitting: !!g.sitting, walking: g.moving > 0,
    cold: b.shiver > 12, numb: b.numb, wet: wetness(b), thirsty: waterShare(b) > 0.012, hungry: b.quick < 700, tired: b.tired, mood: b.mood, fear: b.fear, skill: k => b.skills[k] || 1,
    get near() { return kinds ||= near(g, 6); },
    get river() { return river === undefined ? (river = riverAt(g)) : river; },
    // The water beside him: { pool 0 to 1, rich, left: how much is still in it, deep }. Null away from open water.
    get pool() { if (pool === undefined) { const q = c.river && s.ice < 0.02 && water(g, c.river.x, c.river.z); pool = q ? { ...q, left: q.rich * stock(g, q.key) } : null; } return pool; },
    has: id => g.has(id), count: id => g.count(id), any: (...ids) => ids.find(id => g.has(id)), edge: g.edge() > 0, food: () => ['cooked', 'cookfish', 'drymeat', 'dryfish', 'meat', 'fillet', 'pemmican', 'trailmix', 'berries', 'cranberries'].find(id => g.has(id)),
    odds: (p, ...why) => [chance(p), ...why.filter(Boolean)].join('. '), roll: p => rnd() < p,
    // What it gives and takes. Things are told on the card by themselves.
    give(id, n = 1, wet = 0) { if (!(n > 0)) return; g.give(id, n, wet); c.got.push([id, n]); }, got: [], lost: [],
    take(id, n = 1) { const k = g.take(id, Math.min(n, g.count(id))).n; if (k) c.lost.push([id, k]); return k; },
    lift: (n, kind = 'moment') => g.cheer(kind, n), sink: n => add('mood', -n), scare: n => add('fear', n), ease: n => add('fear', -n), tire: n => add('tired', n), winded: n => add('breath', -n),
    // soak: 0 to 1, all of him and some of the pack. feet: 0 to 1. chill: degrees off his core, never enough to kill by itself.
    soak: k => soak(g, k), feet: k => { if (!b.off.boots) b.feet = Math.min(1, b.feet + k); }, chill: k => { b.core = Math.max(Math.min(b.core, 35.8), b.core - Math.min(0.5, k)); }, thaw: k => { b.numb = Math.max(0, b.numb - k); }, freeze: k => { b.numb = Math.min(0.85, b.numb + k); },
    eat: kcal => { b.gut += kcal; b.eaten += kcal; }, drink: l => { b.thirst = Math.max(0, b.thirst - l); }, ill: (k, kind = 'food') => g.infect(k, kind), tear: k => tear(g, k), learn: (k, n) => g.gain(k, n), dull: k => { const s = g.stack('axe') || g.stack('hatchet') || g.stack('knife'); if (s) s.dull = Math.min(1, (s.dull || 0) + k); },
    smell: () => spill(g, g.p.x, g.p.z), wood: (id, n) => g.drop(id, n, g.looseWet(ITEMS[id].fuel)), damp: k => { for (const s of g.pack) s.wet = Math.min(1, (s.wet || 0) + k); }, burn: k => { if (c.fire) c.fire.fire.heat *= k; },
    // Outcomes of a choice in Hardcore. deadly: true when this is the time it kills him, which is hardly ever.
    hurt: (kind, part, size) => pledged(g, () => g.hurt(kind, part, size)), deadly: k => pledged(g, () => rnd() < fatal(g, k)),
    // Another sign of 'bear' or 'wolves' read. True the moment he has worked out where its ground is.
    sign(who) { if (!learnt(g, who)) return false; const q = g.tales.land[who]; note(g, who, who === 'bear' ? 'The bear’s ground' : 'The wolves’ road', q); return true; },
    // What something big takes: from food left lying in camp, and from a dead moose.
    raid(by, n) { for (const t of [...g.things]) { if (!(n > 0)) break; if (!t.items || t.kind === 'cache' || t.kind === 'hoist' || t.type === 'pack' && g.bagNear() === t || Math.hypot(t.x - g.p.x, t.z - g.p.z) > 18) continue; let took = false; for (const s of t.items) if (n > 0 && s.n > 0 && ITEMS[s.id].kcal) { const k = Math.min(n, s.n); s.n -= k; n -= k; took = true; c.lost.push([s.id, k]); } if (took) { t.items = t.items.filter(s => s.n > 0); if (t.items.length || t.type !== 'pile' || t.stack) g.touch(t); else g.removeThing(t); embolden(g, 0.5); } } },
    gnaw(n) { const t = g.things.filter(t => t.type === 'carcass' && Math.hypot(t.x - g.p.x, t.z - g.p.z) < 45)[0]; if (!t) return; t.eaten = (t.eaten || 0) + n * 9; if (n >= 3 && t.left > 1) t.left--; g.touch(t); },
    flag: (k, v = 1) => (g.tales.flags[k] = v), is: k => g.tales.flags[k], note: (kind, name, at) => note(g, kind, name, at),
  };
  return c;
}

// ---------- places he means to come back to ----------
export function note(g, kind, name, at = g.p) {
  const s = g.tales.spots.filter(q => Math.hypot(q.x - at.x, q.z - at.z) > 9 || q.kind !== kind); s.push({ kind, name, x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10, t: Math.round(g.t) }); g.tales.spots = s.slice(-8);
}
const ago = m => (m < 90 ? 'just now' : m < 900 ? 'earlier today' : m < 2160 ? 'yesterday' : 'some days ago');
// Lines for his own menu. The walk is his to make.
export function spotEntries(g) {
  return g.tales.spots.filter(s => g.t - s.t < 20 * 1440 && Math.hypot(s.x - g.p.x, s.z - g.p.z) < 450).sort((a, b) => b.t - a.t).map(s => {
    const d = Math.hypot(s.x - g.p.x, s.z - g.p.z), here = d < 6;
    return { label: s.name, in: 'Go back to', time: 0, at: { x: s.x, z: s.z }, reach: 2.5, why: here ? 'I’m standing in it' : null, note: `${d < 40 ? 'Close by' : d < 130 ? 'A short walk' : 'A long way'}, ${compass(s.x - g.p.x, s.z - g.p.z)}. I was there ${ago(g.t - s.t)}`, done: () => g.say(['This is the place.', 'Here. I remember that crooked tree.', 'This was it.']) };
  });
}

// ---------- running one ----------
// hear: what the words describe, so that it is really heard. 'wolves', 'ice', 'tree', or 'quiet' for wolves that stop.
const far = (g, what) => g.emit('far', { what, a: rnd() * 6.283, near: what === 'tree' ? 0.95 : 0.75, pack: true });
const listed = l => l.map(([id, n]) => (n > 1 ? `${ITEMS[id].name.toLowerCase()} (${spell(n)})` : ITEMS[id].name.toLowerCase())).join(', ');
const words = (t, c) => { t = call(t, c); return Array.isArray(t) ? one(t) : t || ''; };
// scene: { text, title, choices }. A card without choices is only read.
export function show(g, scene) {
  if (scene.hear) far(g, scene.hear);
  const m = g.moment, c = m.c, body = words(scene.text, c), text = [...m.lines, ...(body ? [body] : [])].join(' '), choices = (call(scene.choices, c) || []).filter(Boolean).slice(0, 5); m.lines = [];
  const kept = [c.got.length && `Into my bag: ${listed(c.got)}.`, c.lost.length && `Gone: ${listed(c.lost)}.`].filter(Boolean).join(' '); c.got.length = c.lost.length = 0;
  m.scene = { title: scene.title || m.title || '', text, kept, choices: choices.length ? choices : [{ label: 'Go on', over: true }] };
  if (m.a) m.a.held = Math.max(m.a.held || 0, g.t + 6);
  g.emit('moment', m);
}
export function open(g, scene, { a, free, id, food } = {}) {
  const t = g.tales; today(g); if (!free) { t.n++; t.last = g.t; if (food) t.fed = g.day; } if (id) { t.seen[id] = Math.round(g.t); if (scene.hard) t.flags.danger = Math.round(g.t); }
  g.moment = { c: context(g, a), a, title: scene.title, lines: [], held: g.current || g.queue.length ? { job: g.current, queue: [...g.queue], x: g.p.x, z: g.p.z } : null, sat: g.sitting, x: g.p.x, z: g.p.z };
  show(g, scene);
}
// The line under a choice: how it looks to him, and why.
export const hint = (g, q) => { const c = g.moment && g.moment.c, n = call(q.note, c); return q.why || (q.p === undefined ? n || '' : [chance(clamp(call(q.p, c), 0, 1)), n].filter(Boolean).join('. ')); };
export function choose(g, i) {
  const m = g.moment, q = m && m.scene && m.scene.choices[i]; if (!q || q.why) return false;
  m.scene = null; m.choice = q; m.done = false; g.emit('moment', null);
  if (q.over) { close(g); return true; }
  const job = q.job ? { ...q.job } : q.min ? { label: q.doing || q.label, time: q.min, met: q.met || 1.6, at: q.at || null, reach: q.reach || 1.2, pose: q.pose || 'look', sound: q.sound, creep: q.creep, sky: q.sky, basic: true, darkOk: true } : null;
  if (!job) { m.done = true; settle(g, m); return true; }
  const done = job.done; job.done = () => { m.done = true; if (done) hear(g, () => done.call(job)); };
  g.current = null; g.queue = []; m.job = job; g.order(job); return true;
}
// Whatever is said while fn runs goes on the card instead of over the picture.
export function hear(g, fn) { const m = g.moment; if (!m) return fn(); g.hearing = m.lines; try { return fn(); } finally { g.hearing = null; } }
function settle(g, m) {
  const q = m.choice, c = m.c = Object.assign(context(g, m.a), { was: m.c }); let r;
  if (!m.done) r = q.broke; else if (q.p !== undefined) r = rnd() < call(q.p, m.c.was) ? q.yes : q.no; else r = q.then;
  result(g, r);
}
// r: null, words, one of a list, a function, or { text | say, do, log, choices }. say: only a thought, no card.
function result(g, r) {
  const m = g.moment, c = m.c; r = call(r, c); if (Array.isArray(r)) r = call(one(r), c); if (typeof r === 'string') r = { text: r };
  if (!r) { const l = m.lines; m.lines = []; close(g); for (const t of l) g.say(t); return; }
  if (r.do) hear(g, () => r.do(c)); if (r.log) remember(g, 'tale', words(r.log, c)); if (g.over) return close(g);
  if (r.say && !m.lines.length && !c.got.length && !c.lost.length) { if (r.hear) far(g, r.hear); close(g); g.say(words(r.say, c)); return; }
  show(g, r.say ? { ...r, text: r.say } : r);
}
// Over. He goes back to what he was doing, if he is still beside it.
export function close(g) {
  const m = g.moment; g.moment = null; g.emit('moment', null); if (!m || g.over) return; const h = m.held, still = Math.hypot(g.p.x - m.x, g.p.z - m.z) < 3;
  if (h && !g.current && still) { const j = h.job; if (j) { Object.assign(j, { phase: 'walk', path: null, stuck: 0, best: undefined, tries: 0 }); g.current = j; } g.queue = h.queue; if (!j) g.nextAction(); g.emit('queue'); }
  else if (m.sat && still && !g.current) g.sitting = true;
}

// ---------- every frame ----------
export function stepMoments(g) {
  const m = g.moment;
  if (m) {
    if (m.scene) return;
    if (g.input.x || g.input.z || g.asleep || g.plight || (g.current && g.current !== m.job && !(m.done && g.current.trail))) { m.held = null; m.sat = false; return close(g); }          // he was told to do something else
    if (!g.current && !g.queue.length) settle(g, m);
    return;
  }
  if (!g.asks || !g.asks()) return; if (sighted(g) || heardMoose(g)) return;
  if (g._asked === undefined || g.t < g._asked) g._asked = g.t; const dt = g.t - g._asked; if (dt < 1) return; g._asked = g.t;
  if (g.t - g.began < 30 || !room(g) || !calm(g) || rnd() > Math.min(dt, 10) / EVERY) return;
  const q = draw(g); if (q) open(g, q, { id: q.id, food: q.food });
}
// What could really happen here and now. At work he only stops for what is loud, close or sudden.
export function able(g, c = context(g)) { const busy = g.current && g.current.phase === 'work' && g.current.time > 0; const full = fed(g); return ALL.filter(q => (!q.hard || (INJURY.on && braced(g))) && (!busy || q.loud) && !(q.food && full) && g.t - (g.tales.seen[q.id] ?? -1e9) > (q.rest ? q.rest * 1440 : REST) && q.when(c)); }
export function draw(g) {
  const l = able(g).map(q => [q, (q.w || 1) * (q.food ? RARE : 1) * pull(g, q) * (g.tales.seen[q.id] === undefined ? 1 : 0.35)]); let r = rnd() * l.reduce((s, q) => s + q[1], 0);
  for (const [q, w] of l) if ((r -= w) <= 0) return q; return null;
}
