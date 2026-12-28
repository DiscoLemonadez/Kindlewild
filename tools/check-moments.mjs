// Every moment can come up somewhere, every choice in it runs both ways, and the words keep the rules. node tools/check-moments.mjs [water sounds finds sky camp winter walking food night signs bear wolves moose | pace | animals]
import { Game } from '../src/game.js'; import { ALL, MOST, choose, context, draw, hint, open } from '../src/moments.js'; import { ITEMS } from '../src/items.js'; import { FATAL } from '../src/ford.js'; import { newFire, addFuel } from '../src/fire.js';
Game.mode = 'hard'; FATAL.maul = FATAL.bite = 0;          // the Hardcore ones are tried too
const part = process.argv[2], S = 1 / 30; let bad = 0; const ok = (c, t) => { if (!c) bad++; if (!c || !/^\s/.test(t)) console.log(c ? 'ok  ' : 'FAILED', t); };
const files = ['water', 'sounds', 'finds', 'sky', 'camp', 'winter', 'walking', 'food', 'night', 'signs', 'bear', 'wolves', 'moose'], lists = Object.fromEntries(await Promise.all(files.map(async f => [f, (await import(`../src/moments/${f}.js`)).default])));
const poses = ['stand', 'look', 'kneel', 'reach', 'chop', 'crawl', 'craft', 'saw', undefined], sounds = ['water', 'rustle', 'wood', 'stone', 'carve', 'chop', 'snap', 'peel', 'saw', undefined];
const words = (t, where, most = 200) => { for (const s of [t].flat().filter(s => typeof s === 'string')) { if (s.length > most) ok(false, `${where}: too long (${s.length}): ${s}`); if (/['"—–→]| - /.test(s)) ok(false, `${where}: straight quote or dash: ${s}`); if (/\d|%|\bpercent/.test(s)) ok(false, `${where}: a number: ${s}`); if (/undefined|null|NaN|\[object/.test(s)) ok(false, `${where}: broken: ${s}`); } };
const well = g => Object.assign(g.body, { core: 37, quick: 1500, gut: 300, thirst: 0.2, tired: 30, mood: 55, breath: 100, numb: 0, germs: 0, sick: 0, shiver: 0, fear: 5, feet: 0 });

// Places, hours, seasons and weathers to try them in.
function* scenes() {
  for (const start of ['fall', 'winter', 'spring', 'summer']) {
    let base; try { base = new Game({ seed: 7, start, kit: ['axe', 'ferro', 'pot'] }); } catch { continue; }
    const spots = [{ ...base.p }]; let wet = null, open_ = null, wood = null; for (let r = 4; r < 130; r += 4) for (let a = 0; a < 6.3; a += 0.5) { const x = base.p.x + Math.sin(a) * r, z = base.p.z + Math.cos(a) * r, d = base.world.bank(x, z), o = base.world.open(x, z); if (!wet && d > 0.6 && d < 2) wet = { x, z }; if (d > 8 && (!open_ || o > open_.o)) open_ = { x, z, o }; if (d > 8 && (!wood || o < wood.o)) wood = { x, z, o }; }
    spots.push(...[wet, open_, wood].filter(Boolean)); for (let i = 0; i < 6; i++) { const a = i * 1.7, x = base.p.x + Math.sin(a) * (30 + i * 12), z = base.p.z + Math.cos(a) * (30 + i * 12); if (base.world.bank(x, z) > 1) spots.push({ x, z }); }
    // and beside fallen logs, wherever this land has them: a rotten one, a sound one, and two together
    { const w = base.world, logs = [...w.near(base.p.x, base.p.z, 150)].filter(o => o.kind === 'log'), by = l => { for (const d of l ? [2, -2] : []) if (w.bank(l.x + d, l.z) > 1) { spots.push({ x: l.x + d, z: l.z }); break; } }; by(logs.find(o => o.rotten)); by(logs.find(o => !o.rotten)); by(logs.find(o => logs.some(q => q !== o && Math.hypot(q.x - o.x, q.z - o.z) < 3.5))); }
    const first = base.t;
    for (const later of [0, 20, 45, 70, 120]) for (const hour of [5.5, 8, 13, 18.5, 21, 23.5]) for (let k = 0; k < 6; k++) yield { start, later, hour, k, spots, first };
  }
}
const SKY = [{}, { rain: 0.6, cloud: 1, wind: 3 }, { wind: 10, cloud: 0.6 }, { fog: 0.7, wind: 0.5, cloud: 0.8 }, { cloud: 0, wind: 0.6 }, { snow: 0.6, cloud: 1, temp: 22, wind: 4 }];
function place(s, i, rich) {
  const g = new Game({ seed: 7, start: s.start, kit: rich ? ['axe', 'ferro', 'pot', 'knife', 'bow', 'blanket'] : ['axe', 'ferro', 'pot'] }), at = s.spots[i % s.spots.length]; g.t = Math.floor(s.first / 1440 + s.later) * 1440 + s.hour * 60; g.p.x = at.x; g.p.z = at.z; g._cover = null;
  const w = g.weather.at.bind(g.weather), over = SKY[s.k]; g.weather.at = t => ({ ...w(t), rain: 0, snow: 0, fog: 0, wind: 2.5, cloud: 0.4, ...over }); g.beasts.list = []; g._wild = { scan: 9e9, first: false, quiet: 0, x: at.x, z: at.z };
  // a year that has moved on: near enough for asking about
  const d = ((g.t / 1440) + 226) % 365; Object.assign(g.season, d > 300 || d < 100 ? { snow: 0.3, ice: 0.2, leaves: 0, berries: 0, bloom: 0 } : d > 268 ? { snow: 0, ice: 0, leaves: 0.4, berries: 0.2, frost: 0.3 } : d < 140 ? { snow: 0, ice: 0, leaves: 0, berries: 0 } : { snow: 0, ice: 0, leaves: 1, berries: d > 195 ? 1 : 0 });
  if (rich) { for (const [id, n] of [['spear', 1], ['cooked', 1], ['guts', 1], ['bark', 2], ['cord', 2], ['twigs', 1], ['stone', 1], ['wire', 2], ['charcoal', 1], ['bone', 1]]) g.give(id, n); if (i % 2) { const f = newFire(); f.heat = 5; f.everLit = true; addFuel(f, 'split', 0.05); f.pieces[0].lit = true; g.addThing({ type: 'fire', x: at.x + 1.6, z: at.z, fire: f }, true); g.addThing({ type: 'bed', x: at.x - 2, z: at.z, rot: 0, bed: 3 }, true); g.sitting = i % 4 === 1; } }
  // Whose ground this is, and what lies on it, for the animal stories: a dead moose, a live one out of sight, food left out, and feet that are moving.
  if (part ? /bear|wolves|moose/.test(part) : (i * 7919 >> 4) % 2) {
    g.tales.land = { bear: { x: at.x, z: at.z, r: 130, bold: 1, t: g.t, seen: i % 4 }, wolves: { x: at.x, z: at.z, r: 260, seen: i % 4 } };
    if (i % 3 === 0) g.addThing({ type: 'carcass', kind: 'moose', x: at.x + 14, z: at.z, rot: 0, left: 7 }, true); if (i % 3 === 1) g.beasts.moose = { id: 999, x: at.x + 70, z: at.z, since: g.t, ends: g.t + 9000, wound: 0, blood: 1, next: 9e9 }; if (rich) g.drop('meat', 6, 0, undefined, at.x + 2, at.z + 1); if (i % 2) g.moving = 1.4;
  }
  well(g); g.updateEnv(0); g.asks = () => false; return g;
}
const asked = {}, seenIn = {};
function play(q, s, i, rich, path) {                     // path: which choice at each step, and which way it goes
  const g = place(s, i, rich); if (!q.when(context(g))) return []; let ways = []; const shownAt = [], said = []; g.on((t, d) => { if (t === 'say') said.push(d.text); }); open(g, q, { id: q.id });
  for (let step = 0; step < 7 && g.moment && g.moment.scene; step++) {
    const sc = g.moment.scene, where = `${q.id} ${path.map(p => p.join('')).join('>')}`; words(sc.text, where, 420); words(sc.kept, where, 300); if (step === 0) { if (!sc.text) ok(false, `${where}: no text`); if (sc.choices.length < 2) ok(false, `${where}: only ${sc.choices.length} choice`); } for (const c of sc.choices) { words(c.label, where, 60); if (/[.!]$/.test(c.label)) ok(false, `${where}: full stop in a label: ${c.label}`); words(hint(g, c), where, 130); if (!poses.includes(c.pose)) ok(false, `${where}: pose ${c.pose}`); if (!sounds.includes(c.sound)) ok(false, `${where}: sound ${c.sound}`); if (!c.over && !c.then && !(c.yes && c.no) && !c.job) ok(false, `${where}: ${c.label} leads nowhere`); }
    if (step >= path.length) { sc.choices.forEach((c, n) => { if (c.over) return; for (const y of c.p === undefined ? ['y'] : ['y', 'n']) ways.push([...path, [n, y]]); }); return ways; }
    const [n, y] = path[step], c = sc.choices[n]; if (!c) return []; if (c.p !== undefined) sc.choices[n] = { ...c, p: y === 'y' ? 1 : 0 }; choose(g, n); let t = 0; while (g.moment && !g.moment.scene && t++ < 9000) { g.update(S); } if (t >= 9000) ok(false, `${where}: never ended`); if (g.over) ok(false, `${where}: it killed him`);
  }
  for (const t of said) words(t, q.id); for (const d in g.journal) for (const e of g.journal[d].e) if (e[1] === 'tale') { words(e[2], q.id, 90); if (/[.!?]$|^I /.test(e[2]) || !/^[A-Z]/.test(e[2])) ok(false, `${q.id}: log line: ${e[2]}`); }
  return ways;
}
if (part !== 'pace' && part !== 'animals') {
  const l = part ? lists[part] : ALL, ids = new Set(); for (const q of ALL) { if (ids.has(q.id)) ok(false, `twice: ${q.id}`); ids.add(q.id); }
  const all = [...scenes()], games = new Map(); let n = 0;
  const missing = new Set(l); let tries = 0;
  for (let j = 0; j < all.length && missing.size; j++) { const s = all[(j * 97) % all.length]; for (const rich of [true, false]) for (let i = 0; i < 4; i++) { tries++; const g = place(s, i + j, rich), c = context(g); for (const q of [...missing]) { let yes; try { yes = q.when(c); } catch (e) { ok(false, `${q.id}: when: ${e.message}`); missing.delete(q); continue; } if (yes) { seenIn[q.id] = [s, i + j, rich]; missing.delete(q); } } } }
  for (const q of missing) ok(false, `${q.id}: never came up in ${tries} places and hours`);
  for (const q of l) if (seenIn[q.id]) { let todo = [[]]; const at = seenIn[q.id]; while (todo.length) { const p = todo.shift(); if (p.length > 7) { ok(false, `${q.id}: too deep`); break; } try { todo.push(...play(q, ...at, p)); n++; } catch (e) { ok(false, `${q.id} ${JSON.stringify(p)}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); } } }
  ok(true, `${l.length} moments, ${n} ways through them`);
}
globalThis.TOOLS = { Game, ok, place, scenes, well };
if (!part || part === 'pace' || part === 'animals') await import('./check-moments-live.mjs').catch(e => { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; });
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
