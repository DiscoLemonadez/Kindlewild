// A skilled person plays the whole game for many days, only through the menus a player has: nets, traps, hunting, a bow drill, snow cleared for the fire. Compare with play-days.mjs, who is careless.
// node tools/play-expert.mjs [seed] expert [days] [first day, 0 is August 15, or a start: spring, summer, winter]. KIT=wire,ferro,knife picks his gear, SNARES and BASKETS how many he keeps set, RANGE how far out he sets them.
// SHOW=1 prints every thought and order, LUCK=2 plays the same land with other dice, LEAVE=1 leaves food lying about, RAW=1 never boils water. WARM=1 keeps cold, tears and illness off him, to see how food alone goes. A start after day 50 begins with a hut and a woodpile.
import { Game } from '../src/game.js'; import { menuFor, itemMenu, selfMenu, makeEntries } from '../src/actions.js'; import { ITEMS } from '../src/items.js';
import { newFire, isLit, flames, lasts } from '../src/fire.js'; import { coreF, waterShare, wetness, weightKg } from '../src/body.js'; import { stepSeason, clearPatch } from '../src/season.js';
import { water, stock, sign } from '../src/traps.js'; import { homes, lives } from '../src/animals.js'; import { sweepRisk } from '../src/ford.js'; import { hang, anchorsNear, whyNot, anchorOf } from '../src/shelter.js'; import { berriesOn } from '../src/food.js'; import { FISH, PLANTS } from '../src/forage.js'; import { huntNow, searchJob } from '../src/hunt.js'; import { BEASTS } from '../src/animals.js';
{ let a = (+process.env.LUCK || 1) * 7919 + (+process.argv[2] || 7); Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }      // the same luck every time, so that a bad run can be looked at again. LUCK=2 for another
const KITS = { expert: ['gillnet', 'ferro', 'knife', 'bow'], fisher: ['gillnet', 'knife', 'ferro'], wood: ['axe', 'ferro', 'tarp'], trapper: ['wire', 'knife', 'ferro', 'steel'], allround: ['gillnet', 'wire', 'knife', 'ferro', 'slingshot'] };
if (process.env.KIT) for (const k in KITS) KITS[k] = process.env.KIT.split(',');
const seed = +process.argv[2] || 7, which = process.argv[3] || 'all', DAYS = +process.argv[4] || 20, START = /^[a-z]/.test(process.argv[5] || '') ? process.argv[5] : undefined, FROM = +process.argv[5] || 0, DT = +process.argv[6] || 0.1;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), WOOD = ['sticks', 'split', 'round'];

function play(name) { const X = name === 'expert', X2 = true;
  const ate = {}, lost = [], got = {};
  const g = new Game({ seed, kit: KITS[name], start: START }), b = g.body, winter = FROM > 50; if (FROM) { g.t = FROM * 1440 + 12 * 60; g._cover = null; g.updateEnv(0); stepSeason(g, 0); }
  const t0 = g.t, day0 = g.day, kg0 = weightKg(b), out = { wood: 0, outs: [], ill: [], hurts: [], thefts: 0, seen: {}, bad: [], stuck: {}, woke: {}, shiver: {}, low: 200, fell: 0, days: [], says: {} }, SHOW = process.env.SHOW, note = {};
  const clock = () => `D${g.day - day0 + 1} ${String(g.hour | 0).padStart(2, 0)}:${String(g.t % 60 | 0).padStart(2, 0)}`;
  let shook = 0, feet = 0, f = null, hut = null, day = g.day, mark = { eaten: 0, burned: 0, wood: 0, kg: kg0 }, moods = [], fed = 0, lit = false, cooked = 0, n = 0, ill = null; const known = new WeakSet();
  g.on((t, d) => { if (t === 'say') { if (SHOW) console.log('  ', clock(), d.tone ? '!' : ' ', d.text); if (d.tone === 'bad') out.says[d.text] = (out.says[d.text] || 0) + 1; } if (t === 'hurt') { const q = b.hurts.at(-1); if (q && !out.hurts.includes(`${q.kind} ${q.part} ${clock()}`)) out.hurts.push(`${q.kind} ${q.part} ${clock()}`); } if (t === 'sleep' && !d) out.woke[g.day - day0 + 1] = (out.woke[g.day - day0 + 1] || 0) + 1; });
  const check = () => { const w = ['core', 'quick', 'thirst', 'tired', 'mood', 'fear', 'gut', 'sick', 'numb', 'breath', 'fatKg', 'leanKg', 'feet'].filter(k => !Number.isFinite(b[k])).concat(['temp', 'wind', 'fire', 'rain'].filter(k => !Number.isFinite(g.env[k])), Number.isFinite(g.p.x + g.p.z + g.t) ? [] : ['place']); for (const t of g.things) { if (t.fire && !Number.isFinite(t.fire.heat + t.fire.coals)) w.push('fire heat'); if (t.items) for (const s of t.items) if (!Number.isFinite(s.n + (s.wet || 0) + (s.age || 0))) w.push('pile ' + s.id); } for (const s of g.pack) if (!Number.isFinite(s.n + (s.wet || 0) + (s.age || 0))) w.push('pack ' + s.id); if (w.length) throw new Error('NaN in ' + [...new Set(w)]); };
  // One real step, and everything worth writing down about it.
  const spent = {}; let sp0 = {}; const spent2 = () => { const o = {}; for (const k in spent) if (spent[k]-(sp0[k]||0) > 20) o[k] = spent[k]-(sp0[k]||0); sp0 = { ...spent }; return o; };
  const step = (dt = DT) => {
    if (process.env.WARM) { b.core = Math.max(b.core, 36.95); b.torn = {}; b.hurts = []; b.sick = 0; b.ill = null; } { const t = g.t; g.update(dt); const k = b.shiver * 0.86 * (g.t - t) / 60, w = (g.asleep ? 'asleep' : 'awake') + (wetness(b) > 0.25 ? ' wet' : '') + (g.env.fire > 25 ? ' by fire' : '') + (b.fever > 0.3 ? ' fever' : ''); if (k > 0) { out.shiver[w] = (out.shiver[w] || 0) + k; shook += k; } if (g.moving) feet += g.t - t; } n++; out.low = Math.min(out.low, coreF(b));
    if (f) { for (const p of f.fire.pieces) if (!known.has(p)) { known.add(p); if (WOOD.includes(p.cls)) out.wood++; fed = g.t; } const l = isLit(f.fire); if (lit && !l && f.fire.pieces) out.outs.push(`${clock()} ${g.asleep ? 'asleep' : 'awake'} ${((g.t - fed) / 60).toFixed(1)}h after wood, ${g.env.weather.rain > 0.1 ? 'rain' : 'dry'}`); lit = l; }
    if (b.ill !== ill) { if (b.ill && !ill) out.ill.push(`${b.ill.kind} D${g.day - day0 + 1}`); ill = b.ill; }
    if (n % 50 === 0) { check(); moods.push(b.mood); for (const a of g.beasts.list) if (a.spotted) (out.seen[a.kind] ||= new Set()).add(a.id); }
    if (g.day !== day) { lost.push(Math.round(100 * (1 - weightKg(b) / kg0))); day = g.day; const kg = weightKg(b); out.days.push({ tired: Math.round(b.tired), mood: Math.round(moods.reduce((a, c) => a + c, 0) / (moods.length || 1)), ate: Math.round(b.eaten - mark.eaten), burned: Math.round(b.burned - mark.burned), wood: out.wood - mark.wood, shook: Math.round(shook), feet: feet / 60, lb: (mark.kg - kg) * 2.2046 }); if (process.env.INV) console.log('INV', g.day-day0, 'ferro', have('ferro'), 'knife', have('knife'), 'tinder', have('bark'), 'pile', pile()|0, 'pot', have('barkpot'), 'traps', g.things.filter(t=>t.type==='trap').map(t=>t.trap+(t.iced?'!':'')).join(), 'home', dist(g.p,home)|0, 'bank', W.bank(g.p.x,g.p.z).toFixed(1), 'ice', (g.season.ice||0).toFixed(2),'T',g.env.weather.temp|0, 'clo', JSON.stringify(b.torn), 'fails', f&&f.fails, JSON.stringify(Object.fromEntries(Object.entries(spent2()).map(([k,v])=>[k,+(v/60).toFixed(1)]))), g.log.at(-1).text); mark = { eaten: b.eaten, burned: b.burned, wood: out.wood, kg }; moods = []; shook = 0; feet = 0; }
  };
  const shy = () => { const a = g.beasts.list.find(a => a.kind === 'moose' && a.spotted && dist(a, g.p) < 20 && a.state !== 'flee'); if (!a || g.asleep || g.lying || note.shy > g.t) return false; note.shy = g.t + 6; const k = Math.atan2(g.p.x - a.x, g.p.z - a.z); g.stop(true); g.order({ label: 'Back away', time: 0, at: { x: g.p.x + Math.sin(k) * 25, z: g.p.z + Math.cos(k) * 25 }, reach: 2, done() {} }); return true; };
  const run = (mins = 240) => { const e = g.t + mins, was = g.current && g.current.label; let i = 0; while ((g.current || g.queue.length) && !g.over && g.t < e && i++ < 60000) { step(); if (i % 5 === 0) shy(); } if (i >= 60000) out.stuck[was] = (out.stuck[was] || 0) + 1; if (g.current) g.stop(true); };
  const wait = m => { const e = g.t + m; let i = 0; while (g.t < e && !g.over) { step(Math.max(DT, g.asleep ? 0.1 : 0.2)); if (i++ % 4 === 0 && shy()) run(20); } };
  let asked = 0, askedAt = 0;                                // too long over one moment: he has nothing left that he can do
  const lines = (at, o, t) => { if (askedAt !== g.t) { askedAt = g.t; asked = 0; } else if (++asked > 4000 && !g.over) { asked = 0; step(); } return menuFor(g, at, o ? [o] : [], t ? [t] : []).flatMap(m => m.entries); };
  const give = (e, mins) => { if (!e || e.why || g.over) return false; if (SHOW) console.log('       >', clock(), e.label); if (g.asleep) { while (g.asleep && !g.over) step(0.1); if (g.lying) g.getUp(); out.fell++; return false; } if (e.instant) { e.done(); return true; } g.order(e); run(mins); return !g.over; };
  const go = (re, at, o, t, mins) => give(lines(at, o, t).find(e => re.test(e.label) && !e.why && e.done), mins);
  const on = (t, re, mins) => !!t && !t.gone && go(re, t, null, t, mins);
  const self = (re, mins) => give(selfMenu(g).entries.find(e => re.test(e.label) && !e.why), mins), make = re => give(makeEntries(g).find(e => re.test(e.label) && !e.why));
  const item = (id, re, ok = () => true) => { const s = g.goods().filter(s => s.id === id && ok(s))[0]; return !!s && give(itemMenu(g, s).entries.find(e => re.test(e.label) && !e.why)); };
  const walk = (at, reach = 0.6) => { if (dist(g.p, at) > reach) { g.order({ label: 'Walk here', time: 0, at: { x: at.x, z: at.z }, reach, done() {} }); run(120); } };
  const bare = {}, near = (kinds, re, r = 60, mins = 60, from = g.p, ok = () => true) => { let i = 0; for (const o of [...g.world.near(from.x, from.z, r)].filter(o => kinds.includes(o.kind) && !o.gone && ok(o) && !(bare[o.id + re] > g.t)).sort((a, c) => dist(a, g.p) - dist(c, g.p))) { if (i++ > 40) break; const e = lines(o, o).find(e => re.test(e.label) && !e.why); if (!e) { bare[o.id + re] = g.t + 4000; continue; } if (give(e, mins)) return true; } return false; };
  const have = id => g.goods().reduce((k, s) => k + (s.id === id ? s.n : 0), 0), carried = () => g.load();
  const spots = (c, lo, hi, ok) => { for (let r = lo; r < hi; r += 0.8) for (let a = 0; a < 6.28; a += 0.5) { const q = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r }; if (ok(q)) return q; } };

  // ---- where to live, and where the water and the fish are ----
  const W = g.world, wet = []; for (let z = -110; z <= 110; z += 2) for (let x = -110; x <= 110; x += 2) { const q = { x: g.p.x + x, z: g.p.z + z }, k = W.bank(q.x, q.z); if (k < -0.25 && k > -1.2) wet.push(q); }
  const pool = () => { let best = null, m = -1; for (const q of wet) { const w = water(g, q.x, q.z), v = (0.1 + 0.9 * w.pool) * w.rich * stock(g, w.key) * (1 - dist(q, home || g.p) / 260); if (v > m) { m = v; best = q; } } return best; };
  let home = null; const P = wet.length ? pool() : null; const from = (name === 'fisher' || name === 'allround' || X) && P ? P : g.p, stream = q => wet.reduce((a, c) => (dist(c, q) < dist(a, q) ? c : a), wet[0]);
  { let m = -1e9; for (let z = -70; z <= 70; z += 4) for (let x = -70; x <= 70; x += 4) { const q = { x: from.x + x, z: from.z + z }, k = W.bank(q.x, q.z); if (k < 7 || k > 45 || W.slope(q.x, q.z) > 0.3) continue; const snags = [...W.near(q.x, q.z, 30)].filter(o => o.kind === 'snag').length, v = snags * 0.8 + W.windShelter(q.x, q.z) * 3 - Math.abs(k - 14) * 0.12 - dist(q, from) * 0.05; if (v > m && lines(q).some(e => /ridgepole for a debris hut/.test(e.label) && /Needs a long pole/.test(e.why || ''))) { m = v; home = q; } } home ||= { x: g.p.x, z: g.p.z }; }
  const edges = []; for (let z = -60; z <= 60; z += 0.7) for (let x = -60; x <= 60; x += 0.7) { const q = { x: home.x + x, z: home.z + z }, k = W.bank(q.x, q.z); if (k < -0.05 && k > -0.35) edges.push(q); } const drinkAt = edges.length ? edges.reduce((a, c) => (dist(c, home) < dist(a, home) ? c : a)) : wet.length ? stream(home) : null, camp = () => (f ? f : home);
  if (winter) { const x = home.x, z = home.z; hut = g.addThing({ type: 'hut', x, z, rot: 0, ribs: 3, lattice: 2, debris: 8, debrisWet: 0.05, door: 1, bed: 4, bedWet: 0, stood: true, f0: 0 }); clearPatch(g, x + 2.4, z, 2.5); f = g.addThing({ type: 'fire', x: x + 2.4, z, fire: { ...newFire(), ring: 1, wind: 2 } }); g.drop('split', 60, 0.12, undefined, x + 3.6, z + 1.6); g.drop('sticks', 12, 0.12, undefined, x + 3.6, z + 1.6); g.drop('twigs', 8, 0.1, undefined, x + 3.6, z + 1.6); g.give('bark', 6, 0.08); g.drop('dryfish', 60, 0, undefined, x + 3.6, z + 1.6); if (process.env.MOOSE) { g.drop('drymeat', 330, 0, undefined, x + 3.6, z + 1.6); g.drop('tallow', 22, 0, undefined, x + 3.6, z + 1.6); } g.p.x = x + 1.5; g.p.z = z + 1.7; }

  // ---- the chores ----
  const pots = () => g.goods().filter(s => ITEMS[s.id].holds), boils = !process.env.RAW && name !== 'wood';
  const rain = () => g.env.weather.rain, night = () => g.env.light < 0.3, late = () => g.env.light < 0.55 && g.hour > 12;
  const tidyWood = () => { if (!f || dist(g.p, f) > 14) return; walk({ x: f.x + 0.9, z: f.z + 1.6 }, 0.5); for (const id of ['round', 'split', 'sticks', 'twigs', 'stone', 'debris', 'boughs', 'pole']) for (const s of g.pack.filter(s => s.id === id)) { if (id === 'twigs' && have('twigs') <= 6 && dist(g.p, f) > 4) continue; give(itemMenu(g, s).entries.find(e => /^Put (down all|it down)/.test(e.label))); } };
  const pile = () => (f ? g.things.filter(t => t.type === 'pile' && dist(t, f) < 4.3).reduce((k, t) => k + t.items.reduce((a, s) => a + (s.id === 'split' ? s.n : s.id === 'sticks' ? s.n * 0.6 : s.id === 'round' ? s.n * 4 : 0), 0), 0) : 0);
  const kindling = () => { while (have('bark') < 6) if (!near(['birch'], /loose bark/, 110)) break; if (!have('bark') && !have('grass')) go(/Gather dry grass/, g.p); let i = 0; while (have('twigs') < 4 && i++ < 5) if (!near(['spruce', 'snag'], /dead twigs|small dead/)) break; };
  function gatherWood(mins) {
    const e = g.t + mins; let any = false; if (!canGo()) return false;
    while (g.t < e && !g.over && !night() && carried() < 95) {
      if (g.has('axe')) {
        const trunk = g.things.filter(t => t.type === 'trunk' && t.rounds > 0 && t.wet < 0.5 && dist(t, home) < 70).sort((a, c) => dist(a, g.p) - dist(c, g.p))[0], logs = g.things.find(t => t.type === 'pile' && t.items.some(s => s.id === 'round') && dist(t, home) < 70);
        if (trunk) { on(trunk, /Strip the branches/, 60); if (!on(trunk, /into lengths/, 90)) break; any = true; continue; }
        if (logs) { if (on(logs, /^Split logs/, 90)) { any = true; continue; } }
        const cut = g.things.filter(t => t.type === 'pile' && f && dist(t, f) > 4.3 && dist(t, home) < 70 && t.items.some(s => s.id === 'split')).sort((a, c) => dist(a, g.p) - dist(c, g.p))[0];
        if (cut) { if (on(cut, /^Pick up split/)) { any = true; if (carried() > 80) break; continue; } }
        if (near(['snag'], /^Chop it down, steady/, 45, 90, home)) { any = true; continue; }
      }
      if (near(['snag'], /thicker/, 60, 60, home) || near(['spruce'], /dead branches/, 60, 60, home) || near(['log', 'litter'], /Break off branches|Gather sticks/, 60, 60, home)) { any = true; continue; }
      break;
    }
    tidyWood(); return any;
  }
  const canGo = () => !(b.sick > 0.35) && b.core > 34.5;
  const sticksNear = () => pile() + have('sticks') * 0.6 + have('split');
  function light() {
    if (!f || flames(f.fire)) return !!f; if (g.env.weather.rain * (1 - (f.canopy || 0)) * (1 - g.roofAt(f.x, f.z).rain) > 0.3) return false; { let i = 0; while (sticksNear() < 2.5 && i++ < 4 && !g.over) if (!near(['snag'], /thicker/, 60, 40, home) && !near(['spruce', 'litter', 'log'], /dead branches|Gather sticks|Break off branches/, 60, 40, home)) break; } on(f, /Dig it out/); let i = 0;
    while (!flames(f.fire) && i++ < 10 && !g.over) {
      if (!isLit(f.fire) || !f.fire.pieces.length) { kindling(); if ((f.fails > 1 || !f.fire.pieces.some(p => p.cls === 'tinder')) && (f.fails > 1 && (g.has('curls') || make(/Feather/)) ? !on(f, /(Lay|Add) feather/) : !on(f, /(Lay|Add) (birch bark|dry grass|feather)/))) { if (!make(/Feather/)) return false; continue; } }
      if (!f.fire.pieces.some(p => p.cls === 'twigs')) on(f, /(Lay|Add) twigs/); if (f.fire.pieces.filter(p => p.cls === 'sticks').length < 2) on(f, /(Lay|Add) thumb/);
      if (isLit(f.fire)) { on(f, /^Blow/); wait(4); if (flames(f.fire)) break; if (on(f, /(Lay|Add) birch/)) on(f, /^Blow/); wait(2); } else if (!on(f, /ferro/, 30)) { if (!X) return false; if (!g.has('bowdrill')) { if (!cord(1) || (!g.has('sticks') && !near(['snag'], /thicker/)) || !make(/^Bow drill/)) return false; out.drill = (out.drill || 0) + 1; } if (!on(f, /bow drill/, 40)) return false; } else wait(4);
    }
    wait(3); if (!flames(f.fire)) note.nolight = (note.nolight || 0) + 1; else feed(2); return flames(f.fire);
  }
  function feed(hours) { let i = 0; while (f && isLit(f.fire) && i++ < 14 && lasts(f.fire) < hours && f.fire.pieces.length < 14) { const e = lines(f, null, f).filter(e => !e.why && !e.in && (f.fire.heat < 3 ? /^Add (twigs|thumb)/ : f.fire.heat < 4.5 ? /^Add (thumb|split)/ : /^Add (split|thumb|a whole)/).test(e.label)); const q = f.fire.heat < 4.5 ? e.find(e => /thumb/.test(e.label)) || e[0] : e.find(e => /split/.test(e.label)) || e[0]; if (!q) { if (!g.has('sticks') && !g.has('split')) return false; if (f.fire.heat < 3) wait(4); else break; continue; } if (!give({ ...q, again: undefined, more: undefined })) break; if (f.fire.heat < 4) wait(3); } return true; }
  const wantFire = () => b.shiver > 5 || wetness(b) > 0.2 || late() || night() || g.env.weather.temp < 42 || b.sick > 0.1 || g.has('fillet') || g.has('meat') || (boils && !g.goods().some(s => s.clean && s.water > 0.2) && waterShare(b) > 0.006) || g.things.some(t => t.type === 'rack' && t.items.some(s => s.id === 'meat' || s.id === 'fillet'));
  function drink() {
    if (waterShare(b) < 0.007) return false; let any = false;
    const sipAll = () => { if (b.hurts.some(q => q.dirt > 0.1) && g.goods().some(s => s.clean && s.water > 0.2)) care(); while (b.thirst > 0.15) { const s = g.goods().find(s => ITEMS[s.id].holds && s.water > 0.02 && (s.clean || !boils)); if (!s || !give(itemMenu(g, s).entries.find(e => e.label === 'Drink' && !e.why))) break; any = true; } }; sipAll();
    if (b.thirst < 0.5) return any;
    if (boils && f && waterShare(b) < 0.018 && !flames(f.fire) && !(hut && hut.debris > 7) && !late()) return any; if (boils && f && waterShare(b) < 0.035) {
      if (!pots().length) { while (have('bark') < 2) if (!near(['birch'], /loose bark/)) break; make(/Bark container/); if (name !== 'trapper') while (have('bark') < 6) if (!near(['birch'], /loose bark/)) break; make(/Bark container/); }
      const hole = g.things.find(t => t.type === 'icehole'); for (const s of pots()) if (!s.clean || s.water < 0.1) { if (s.water < 0.2 || !(s.water > 0)) fill(hole, s); }
      if (pots().some(s => s.water > 0.2 && !s.clean)) {
        if (!flames(f.fire) && !light()) return raw(); feed(1.5);
        for (let k = 0; k < 4 && !g.over; k++) { const s = pots().find(s => s.water > 0.2 && !s.clean); if (!s) break;
          if (s.id === 'barkpot') { if (f.fire.stones < 4) { if (have('stone') < 4 && f && g.count('stone') < 4) stones(4); on(f, /Set four stones/); } let j = 0; while (f.fire.stones >= 4 && f.fire.stoneHeat <= 0.75 && j++ < 12 && flames(f.fire)) { feed(1); sitBy(); wait(4); } if (!on(f, /^Boil water in the bark/)) { note.noboil = (note.noboil || 0) + 1; break; } }
          else { let j = 0; while (f.fire.heat < 3.6 && j++ < 8) { on(f, /^Add (thumb|split)/, 3); wait(3); } if (!on(f, /^Boil the water in the/)) { note.noboil = (note.noboil || 0) + 1; break; } }
          sipAll();
        }
        if (any) return true;
      }
    }
    return raw() || any;
  }
  const fill = (hole, s) => { const at = hole || drinkAt; if (!at) return false; const re = new RegExp(`^Fill the ${ITEMS[s.id].name.toLowerCase()}`); if (go(re, at, null, hole)) return true; if (go(/Chop a hole|open again/, at, null, hole)) { const h = g.things.find(t => t.type === 'icehole'); return !!h && go(re, h, null, h); } return false; };
  const raw = () => { if (!drinkAt) return false; let k = 0; for (; k < 5 && b.thirst > 0.4; k++) { const h = g.things.find(t => t.type === 'icehole'); if (!go(/^Drink from/, h || drinkAt, null, h) && !go(/Chop a hole|open again/, h || drinkAt, null, h)) break; } return k > 0; };
  const stones = k => { let i = 0; while (g.count('stone') < k && i++ < 8) if (!near(['stones'], /Pick up stones/, 80, 10, home, o => W.bank(o.x, o.z) >= 3)) { note.look = (note.look || 0) + 1; const q = { x: home.x + Math.sin(note.look) * (6 + note.look * 1.5), z: home.z + Math.cos(note.look) * (6 + note.look * 1.5) }; if (W.bank(q.x, q.z) > 9.5) go(/Look for rocks/, q, null, null, 8); } };
  const sitBy = () => { if (f) on(f, /^Sit by/); };
  function eat() { let any = false; if (b.quick + b.gut > (winter ? 1500 : 1650)) return false; for (const id of ['berries', 'cranberries', 'hips', 'cookfish', 'cooked', 'fat', 'tallow', 'dryfish', 'drymeat']) while (!g.over && b.quick + b.gut < 1700 && b.gut < 1100 && g.has(id)) { if (['dryfish', 'drymeat'].includes(id) && b.quick + b.gut > 900) break; const s = g.goods().find(s => s.id === id && (s.age || 0) < 0.55); if (PLANTS[id] && (b.fruit || 0) > 7.5) break; if (id === 'cooked' && (b.lean || 0) > 700 && ['cookfish', 'fat', 'tallow'].some(k => g.has(k))) break; if (!s) { const p = !g.goods().some(s => s.id === id) && g.things.find(t => t.type === 'pile' && dist(t, g.p) < 4.3 && t.items.some(s => s.id === id)); if (p && on(p, new RegExp('^Pick up ' + ITEMS[id].name.toLowerCase()))) continue; break; } const e0 = b.eaten; if (!give(itemMenu(g, s).entries.find(e => e.label === 'Eat' && !e.why))) break; ate[id] = (ate[id] || 0) + b.eaten - e0; any = true; } return any; }
  const clean = () => { let id; while ((id = [...FISH, 'hare', 'grouse', 'squirrel'].find(id => g.has(id))) && !g.over) { if (!item(id, /^Clean the kill/)) break; got[id] = (got[id] || 0) + 1; } };
  function traps() {
    let any = false; const all = g.things.filter(t => t.type === 'trap' && g.t - (note[t.id] ?? t.set) > (t.trap === 'gillnet' ? 420 : 660)); if (!all.length || night() || !canGo()) return false;
    for (const t of all) { note[t.id] = g.t; on(t, /^Check it/); on(t, /^Pick the weed/); if (t.wear > 0.35) { cord(1); on(t, /^Mend/); } on(t, /Tie a new loop/); any = true; if (t.trap === 'gillnet' && g.t - t.set > 3.5 * 1440 && !(g.season.ice > 0.02)) { on(t, /Take the net up/); set(); } }
    if (X) for (const t of g.things.filter(t => t.type === 'trap' && t.trap === 'basket' && t.wear > 0.4)) { if (!g.has('twigs')) near(['spruce'], /dead twigs/); on(t, /^Mend/); } clean(); return any;
  }
  const edgeOf = q => { let b = null, m = 1e9; for (let x = -4; x <= 4; x += 0.3) for (let z = -2; z <= 2; z += 0.5) { const p = { x: q.x + x, z: q.z + z }, k = W.bank(p.x, p.z); if (k > -0.12 || k < -0.6 || sweepRisk(g, p.x, p.z, 'walk') > 0.01) continue; const v = Math.abs(k + 0.25) + dist(p, q) * 0.05; if (v < m) { m = v; b = p; } } return b; };
  const pools = () => { const c = {}; for (const q of wet) { if (dist(q, home) > (+process.env.RANGE || 55)) continue; const w = water(g, q.x, q.z), v = (0.1 + 0.9 * w.pool) * w.rich * stock(g, w.key); if (!c[w.key] || v > c[w.key].v) c[w.key] = { q, v, key: w.key }; } return Object.values(c).sort((a, b) => b.v - a.v); };
  const NB = +(process.env.BASKETS ?? 5), NS = +(process.env.SNARES ?? 8);
  function more() {
    if (!X || night() || !canGo() || (note.more || 0) > g.t) return false; const T = g.things.filter(t => t.type === 'trap'), n = k => T.filter(t => t.trap === k).length;
    if (!g.season.ice && g.t - t0 > 1440 && n('basket') < NB) { for (const c of pools()) { if (c.v < 0.18 || T.some(t => t.q && t.q.key === c.key && t.trap === 'basket')) continue; const p = edgeOf(c.q); if (!p) continue; let i = 0; while (g.count('twigs') < 3 && i++ < 4) if (!near(['spruce', 'snag'], /dead twigs|small dead/)) break; if (!cord(1)) break; if (go(/^Weave and set a fish/, p)) return true; } }
    if (n('snare') + n('wiresnare') < NS && (note.sn = (note.sn || 0) + 1) < 60) { const hs = [...homes(g, home.x, home.z, +process.env.RANGE || 55, 'hare')].filter(h => lives(g, h) && !T.some(t => dist(t, h) < 6)).sort((a, b) => dist(a, home) - dist(b, home)); for (const h of hs) { if (!cord(1)) break; if (!g.has('twigs')) near(['spruce'], /dead twigs/); if (!go(/^Look for tracks/, h) && 0) continue; if (sign(g, h.x, h.z) < 2 ) { if (bad.has(h.id)) continue; bad.add(h.id); continue; } if (go(/^Set a snare/, h)) return true; } }
    if (n('birdsnare') < 3) for (const h of homes(g, home.x, home.z, +process.env.RANGE || 55, 'grouse')) { if (!lives(g, h) || T.some(t => dist(t, h) < 6) || bad.has(h.id)) continue; bad.add(h.id); if (!cord(1)) break; let i = 0; while (g.count('twigs') < 2 && i++ < 4) near(['spruce'], /dead twigs/); if (go(/^Set a grouse snare/, h)) return true; }
    note.more = g.t + 500; return false;
  }
  const bad = new Set();
  // Dead places are taken up: a snare where nobody lives any more is wood and cord.
  function craft() {
    if (!X) return false; const worst = Math.max(0, ...Object.values(b.torn || {}));
    if (worst > 0.15) { if (!g.has('sewing') && g.has('bone') && g.has('sinew')) make(/^Bone needles/); if (item('sewing', /^Mend the (jacket|sweater|shirt)/)) return true; }
    if (g.has('hide') && make(/^Scrape the hide, fur/)) return true;
    if ((g.has('fat') || g.has('tallow') || g.has('guts')) && make(/^Work the pelt soft/)) return true;
    const w = b.wear || {}; for (const [id, re] of [['furmitts', /^Hide mittens/], ['hood', /^Fur hood/], ['vest', /^Fur vest/], ['liners', /^Fur boot/], ['robe', /^Fur robe/]]) { if (w[id] || g.has(id)) { if (!w[id] && id !== 'robe') item(id, /^(Wear|Put)/); continue; } if (!g.has('sewing') && !g.has('sinew')) return false; if (make(re)) return true; break; }
    if (g.has('bow') && g.count('arrow') < 5 && g.has('bone') && make(/^Arrows/)) return true;
    return false;
  }
  function set() {
    if (g.has('gillnet') && !(g.season.ice > 0.02)) { const q = pool(); if (!q) return false; for (const p of X ? [edgeOf(q), q].filter(Boolean) : [q, ...wet.filter(w => dist(w, q) < 4)]) { if (g.season.ice > 0.02 && process.env.UNDER) { if (!g.has('axe') && !g.has('stone')) stones(1); go(/Chop a hole|open again/, p, null, null, 90); } if (go(/^Set the gill net/, p)) return true; } }
    if (g.has('wire') && g.things.filter(t => t.trap === 'wiresnare').length < 6) { if (!g.has('twigs')) near(['spruce'], /dead twigs/); note.scout = (note.scout || 0) + 1; if (note.scout > 14) return false; const a = note.scout * 2.4, r = 12 + note.scout * 3; let best = null, m = 0; for (let i = 0; i < 24; i++) { const q = { x: home.x + Math.sin(a + i * 0.05) * (r + i), z: home.z + Math.cos(a + i * 0.05) * (r + i) }; if (W.bank(q.x, q.z) < 3) continue; const s = W.trail(q.x, q.z) + [...W.near(q.x, q.z, 7)].filter(o => ['blueberry', 'dwarf', 'willow'].includes(o.kind)).length * 0.1; if (s > m) { m = s; best = q; } } if (!best) return false; let said = ''; const off = e => (said = e); go(/^Look for tracks/, best); said = g.log.at(-1).text; if (/Fresh|few old/.test(said) && (/Fresh/.test(said) || note.scout > 6)) return go(/^Set a wire snare/, best); return true; }
    return false;
  }
  const cord = k => { let i = 0; while (g.count('cord') < k && i++ < 4) { if (g.count('roots') < 1 && !near(['spruce'], /Dig up some roots/, 50, 25)) return false; if (!make(/^Root cord/)) return false; } return g.count('cord') >= k; };
  function cook() {
    const raws = ['fillet', 'meat'].filter(id => g.has(id)); if (!raws.length || !f) return false; const rack = g.things.find(t => t.type === 'rack'), total = raws.reduce((k, id) => k + g.count(id), 0);
    if (!light()) return false; feed(1); if (rack && total + have('cookfish') + have('cooked') > 6 && rain() < 0.1) for (const id of raws) { const e = lines(rack, null, rack).find(e => /thin and hang/.test(e.label) && !e.why && e.uses[0] === id); if (e) give({ ...e, again: undefined }); if (e && total > 8) give({ ...lines(rack, null, rack).find(q => q.label === e.label) || e, again: undefined }); }
    let j = 0; while (f.fire.heat < 1.6 && j++ < 5) wait(3); for (const id of raws) on(f, new RegExp(`^Roast the ${ITEMS[id].name.toLowerCase()}`), 120); return true;
  }
  function rack() { const r = g.things.find(t => t.type === 'rack'); if (r) { const s = r.items.find(s => /^(dry|cook)/.test(s.id)); return s ? on(r, new RegExp(`^Take down the ${ITEMS[s.id].name.toLowerCase()}`)) : false; } if (!f || !hut || hut.debris < 8 || !['cookfish', 'cooked', 'fillet', 'meat'].some(id => have(id) > 3)) return false; if (!cord(2) || g.count('sticks') < 2) return false; const q = spots(f, 1.3, 2.6, q => lines(q).some(e => /drying rack/.test(e.label) && !e.why)); return !!q && go(/drying rack/, q); }
  function shelter() {
    if (!f && X2 && g.season.snow > 0.02 && !note.dug) { note.dug = 1; const q = spots(home, 2.2, 3.6, q => lines(q).some(e => /^Clear (away )?the snow/.test(e.label) && !e.why)) || { x: home.x + 2.6, z: home.z }; if (go(/^Clear (away )?the snow/, q)) return true; } if (!f) { const q = spots(home, 2.2, 3.6, q => lines(q).some(e => /^Clear a place/.test(e.label) && !e.why)); if (q && go(/^Clear a place/, q)) { f = g.things.filter(t => t.type === 'fire').at(-1); return true; } }
    if (g.has('tarp') && f && !note.tarp) { note.tarp = 1; const as = anchorsNear(g, f.x, f.z, 12); let best = null; as.forEach((a, i) => { for (const c of as.slice(i + 1)) if (!whyNot(g, 'tarp', a, c)) { const d = dist(f, { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }); if (d > 1.6 && (!best || d < best.d)) best = { a, c, d }; } }); if (best) { g.order(hang(g, 'tarp', best.a, best.c)); run(); const t = g.things.find(t => t.type === 'tarp'); if (t) on(t, /^Peg the/); return true; } }
    hut ||= g.things.find(t => t.type === 'hut'); if (!hut) { if (!g.has('pole') && !near(['sapling'], /^Cut it down/, 90)) { if (!near(['log'], /long branch free/, 90)) return false; } if (!go(/ridgepole for a debris hut/, home) && !go(/ridgepole for a debris hut/, spots(home, 0.8, 5, q => (!f || dist(q, f) > 2) && lines(q).some(e => /for a debris hut/.test(e.label) && !e.why)) || home)) return false; hut = g.things.find(t => t.type === 'hut'); return !!hut; }
    if (hut.ribs < 3) { let i = 0; while (g.count('sticks') < 2 && i++ < 5) if (!near(['snag', 'litter', 'spruce'], /thicker|Gather sticks|dead branches/)) return false; if (g.pack.some(s => s.id === 'sticks')) return on(hut, /^Lean sticks/); walk(hut, 2); return on(hut, /^Lean sticks/); }
    if (hut.lattice < 2) { let i = 0; while (g.count('twigs') < 2 && i++ < 4) if (!near(['spruce', 'snag', 'litter'], /dead twigs|small dead|Gather sticks/)) return false; return on(hut, /^Weave/); }
    if (hut.bed < 4 && hut.debris >= 3) { if (!g.has('boughs') && !near(['spruce', 'sapling'], /boughs/)) return false; return on(hut, /^Lay down boughs/); }
    if (hut.debris < (hut.stood ? 7 : 8)) { note.mend = (note.mend || 0) + (hut.stood ? 1 : 0); return on(hut, /^Pile on moss/, 60); }
    if (!hut.door) { if (!g.has('debris')) go(/^Rake up/, { x: hut.x - 3, z: hut.z }, null, null, 3); return on(hut, /plug for the door/); } return false;
  }
  const hearth = () => { if (!f || (f.fire.ring && f.fire.wind >= 2)) return false; if ((note.hearth = (note.hearth || 0) + 1) > 4) return false; stones(5); walk(f, 1.2); on(f, /^Ring the fire/); if (g.count('stone') < 3) stones(6); return on(f, /^Pile stones/); };
  const berries = () => { if (!(g.season.berries > 0.3) || have('berries') > 14 || (b.fruit || 0) > 6 || night() || rain() > 0.3) return false; let i = 0, any = false; while (i++ < 7 && near(['blueberry'], /^Pick berries/, 70, 30, home)) any = true; return any; };
  // A few hours after small game: morning or evening, with whatever he has to throw or shoot.
  function hunt() {
    if ((name !== 'allround' && !X) || night() || !canGo() || rain() > 0.3 || b.tired > 65 || b.shiver > 5 || g.env.weather.temp < (b.wear && b.wear.parka ? -5 : 20) || (note.hunted || 0) > g.t || have('cooked') + have('meat') > 6) return false;
    const end = g.t + 240; note.hunted = g.t + 600; if (g.has('slingshot') && g.count('pebble') < 6 && drinkAt) { const q = spots(drinkAt, 1, 5, q => W.bank(q.x, q.z) > 0.4 && W.bank(q.x, q.z) < 3.5); if (q) go(/round pebbles/, q); }
    while (g.t < end && !g.over && !night() && canGo() && b.shiver < 20) {
      const l = huntNow(g).filter(q => !q.why), e = l.find(q => /slingshot|spear|arrow/.test(q.label)) || l.find(q => /slowly/.test(q.label)) || l.find(q => q.trail);
      if (e) { give(e, 40); for (const t of g.things.filter(t => t.type === 'pile' && dist(t, g.p) < 45 && t.items.some(s => ['hare', 'grouse', 'squirrel'].includes(s.id)))) on(t, /^Pick up (snowshoe|spruce|red)/); continue; }
      const k = Math.random() * 6.3, d = 16 + Math.random() * 14, back = dist(g.p, home) > 150 ? Math.atan2(home.x - g.p.x, home.z - g.p.z) : k, at = { x: g.p.x + Math.sin(back) * d, z: g.p.z + Math.cos(back) * d }; if (W.bank(at.x, at.z) < 0.6) { step(); continue; }
      if (!give(searchJob(g, at), 40)) step();
    }
    clean(); walk(camp(), 3); return true;
  }
  const wild = () => { if ((name !== 'allround' && !X) || night() || rain() > 0.3 || (b.fruit || 0) > 4 || have('cranberries') + have('hips') + have('berries') > 12 || (note.wild || 0) > g.t) return false; note.wild = g.t + 300; let any = false; for (let i = 0; i < 6 && !g.over; i++) { const a = Math.random() * 6.3, r = 10 + Math.random() * 40, q = { x: home.x + Math.sin(a) * r, z: home.z + Math.cos(a) * r }; if (W.bank(q.x, q.z) < 1) continue; for (let k = 0; k < 4; k++) { const n = have('cranberries') + have('hips'); if (!go(/^Look for (cranberries|rose hips)/, q, null, null, 30) || have('cranberries') + have('hips') === n) break; any = true; } } return any; };
  const care = () => { const e = selfMenu(g).entries.filter(e => e.care && !e.why).find(e => /^(Wash|Treat|Bind|Wrap|Rinse)/.test(e.label) || (/^Warm/.test(e.label) && !(note.warmed > g.t - 180) && (note.warmed = g.t))); return !!e && (note.care = (note.care || 0) + 1) < 400 && give(e); };
  function sleep() {
    if (b.core < 35.7 && !(f && isLit(f.fire))) { gatherWood(30); return true; }
    if (!(night() || b.tired > 72 || (late() && b.tired > 58) || (b.sick > 0.3 && b.tired > 22)) || (b.tired < 18 && !(b.sick > 0.3)) || g.selfwake > g.t) return false;
    if (f && (wantFire() || g.env.weather.temp < 50)) { if (!isLit(f.fire)) light(); if (isLit(f.fire)) { let i = 0; while (f.fire.heat < 4 && i++ < 5 && feed(1)) wait(3); on(f, /^Build it up to last/); } }
    const cold = winter || g.env.weather.temp < 38 || !hut || hut.debris < 6, re = cold ? /getting up to feed|^Sleep$/ : /^Sleep$/, tarp = g.things.find(t => t.type === 'tarp'), at = hut && hut.ribs >= 3 && hut.debris > 2 ? hut : tarp;
    if (!(at ? on(at, re) : go(re, f ? { x: f.x - 1.5, z: f.z } : g.p))) return false; const e = g.t + 720; while (g.asleep && !g.over && g.t < e) step(0.1); if (process.env.RAINDBG && /Rain on my face|getting wet/.test(g.log.at(-1).text) && !note.dbg) { note.dbg = 1; console.log('RAIN', clock(), JSON.stringify({ rain: g.env.rain, w: g.env.weather.rain, roof: g.env.roof.rain, name: g.env.roof.name, hut: hut && [hut.debris, hut.debrisWet, hut.lattice, hut.ribs], at: at && at.type, d: at && dist(at, g.p), inside: g.inside && g.inside.type })); } if (g.lying && !g.asleep) self(/^Get up/); if (g.t < (note.slept = (note.slept || 0)) + 3) wait(20); note.slept = g.t; return true;
  }
  // Wet, cold, and no fire to be had: wring out, stuff the jacket with moss, and wait inside.
  const hole = () => { if (!hut || hut.debris < 5) return false; self(/^Wring out/); if (!b.stuff) { if (!g.has('debris') && !g.has('grass')) go(/^Rake up/, { x: hut.x - 3, z: hut.z }, null, null, 3); self(/^Stuff/); } on(hut, /^Crawl in/); wait(60); return true; };
  const tick = () => {
    if (g.lying && !g.asleep) self(/^Get up/); if (g.asleep) { step(); return 'asleep'; }
    if (f && b.shiver > 40 && !flames(f.fire) && g.t - (note.tried || 0) > 15) { note.tried = g.t; if (light() || hole()) return 'light'; } if (b.hurts.length && care()) return 'care'; if (b.tired > 88 && waterShare(b) < 0.03 && sleep()) return 'sleep'; if (drink()) return 'drink'; if (eat()) return 'eat';
    if (b.feet > 0.4 && self(/^Empty my boots/)) return 'boots'; if (g.goods().some(s => s.id === 'axe' && s.dull > 0.5) && (g.count('stone') || (stones(1), g.count('stone'))) && item('axe', /^Sharpen the edge/)) return 'sharpen';
    if ((name === 'fisher' || name === 'allround' || X) && g.has('gillnet') && !night() && set()) return 'net'; if (traps()) return 'traps'; if (cook()) return 'cook';
    if (f && wantFire() && (hut || late() || b.shiver > 5)) { if (dist(g.p, f) > 6 && (late() || night() || b.shiver > 5)) walk({ x: f.x + 0.9, z: f.z + 1.6 }); if (!flames(f.fire)) { if (g.t - (note.tried || 0) > 40) { note.tried = g.t; if (light()) return 'light'; } } else if (dist(g.p, f) < 25 && lasts(f.fire) < 1.2 && feed(2.5)) return 'feed'; }
    if (sleep()) return 'sleep';
    if (b.sick > 0.3 || b.shiver > 25 || wetness(b) > 0.45) { if (f && isLit(f.fire)) { feed(2); sitBy(); wait(20); return 'warm up'; } }
    if (!night() || !hut || hut.debris < 4) { if (shelter()) return 'shelter'; }
    const need = winter ? 45 : g.day - day0 < 2 ? 10 : 22; if (!night() && pile() < need && gatherWood(g.has('axe') ? 90 : 60)) return 'wood';
    if (!night() && have('bark') < 5 && g.t - (note.bark || 0) > 700) { note.bark = g.t; kindling(); } if (!night() && set()) return 'set'; if (rack()) return 'rack'; if (!night() && hearth()) return 'hearth'; if (craft()) return 'craft'; if (!night() && more()) return 'more traps'; if (hunt()) return 'hunt'; if (berries()) return 'berries'; if (wild()) return 'wild food';
    if (process.env.LEAVE && g.pack.some(s => ['cookfish', 'cooked', 'dryfish', 'drymeat'].includes(s.id))) { walk({ x: f.x + 0.9, z: f.z + 1.6 }); for (const id of ['cookfish', 'cooked', 'dryfish', 'drymeat']) item(id, /^Put (down all|it down)/); }
    if (f && isLit(f.fire) && (late() || night())) { if (b.mood < 60 && (g.has('sticks') || g.has('split')) && g.t - (note.carved || 0) > 1000) { note.carved = g.t; walk(f, 1.3); if (make(/carved figure/)) return 'carve'; } sitBy(); wait(15); return 'sit'; }
    if (rain() > 0.3 && hut && hut.debris > 5) { on(hut, /^Crawl in/); wait(30); return 'shelter from rain'; }
    if (drinkAt && g.t - (note.wash || 0) > 900) { note.wash = g.t; go(/^Wash hands/, drinkAt); return 'wash'; }
    g.order({ label: 'Sit a while', time: 0, at: null, done: () => { g.sitting = true; } }); run(1); wait(20); return 'rest';
  };
  let err = ''; const wall = Date.now(); try { while (!g.over && g.t < t0 + DAYS * 1440) { const was = g.t, k = tick(); spent[k] = (spent[k] || 0) + g.t - was; if (g.t === was) step(); } check(); } catch (x) { err = x.stack.split('\n').slice(0, 4).join(' | '); }
  // ---- what became of him ----
  const d = (g.t - t0) / 1440, lb = (kg0 - weightKg(b)) * 2.2046, s = g.serialize(), text = JSON.stringify(s); let trip = 'same'; try { const h = new Game({ save: JSON.parse(text) }), again = JSON.stringify(h.serialize()); if (again !== text) { const a = s.state, c = h.serialize().state; trip = 'DIFFERS in ' + (Object.keys(a).filter(k => JSON.stringify(a[k]) !== JSON.stringify(c[k])).join(', ') || 'land, marks or weather'); } } catch (x) { trip = 'FAILED ' + x.message; }
  const D = out.days, raids = Object.values(g.beasts.raids || []).map(r => `${r.by}:${r.what}`);
  console.log(`== seed ${seed} ${name}${START ? ' ' + START : winter ? ' winter' : ''}: ${g.over ? `ENDED by ${g.over.cause} on day ${d.toFixed(1)}` : `alive after ${d.toFixed(0)} days`} | lost ${lb.toFixed(1)} lb (${(lb / d).toFixed(2)}/day) | ate ${(b.eaten / d) | 0}, burned ${(b.burned / d) | 0} kcal/day | wood ${(out.wood / d).toFixed(1)}/day | mood now ${b.mood | 0} | lowest ${out.low.toFixed(1)}F | torn ${JSON.stringify(Object.fromEntries(Object.entries(b.torn || {}).map(([k, v]) => [k, +v.toFixed(2)])))} | save ${(text.length / 1024) | 0} KB, ${trip} | ${((Date.now() - wall) / 1000) | 0}s`);
  console.log(`   mood ${D.map(q => q.mood).join(' ')}\n   tired ${D.map(q => q.tired).join(' ')} (collapsed ${out.fell})\n   ate ${D.map(q => q.ate).join(' ')}\n   burned ${D.map(q => q.burned).join(' ')}\n   shivered off ${D.map(q => q.shook).join(' ')}: ${Object.entries(out.shiver).map(([k, v]) => `${k} ${v | 0}`).join(', ')}\n   hours on foot ${D.map(q => q.feet.toFixed(1)).join(' ')}\n   wood ${D.map(q => q.wood).join(' ')}\n   lb ${D.map(q => q.lb.toFixed(1)).join(' ')}`);
  console.log(`   ill: ${out.ill.join(', ') || 'never'} | hurts ${out.hurts.length}: ${out.hurts.join(', ')} | raids: ${raids.join(' ') || 'none'} (${spent.sleep ? Object.values(out.woke).join('/') : ''} wakings) | seen ${Object.entries(out.seen).map(([k, v]) => `${k} ${v.size}`).join(', ')}`);
  console.log(`   fire out ${out.outs.length}: ${out.outs.slice(-12).join('; ')} | hut ${hut ? hut.debris : 'none'}, mended ${note.mend || 0}`);
  console.log(`   hours: ${Object.entries(spent).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${(v / 60 / d).toFixed(1)}`).join(', ')} | ${JSON.stringify(note.nolight || 0)} failed lightings, ${note.noboil || 0} failed boils${Object.keys(out.stuck).length ? ' | STUCK ' + JSON.stringify(out.stuck) : ''}${err ? '\n   EXCEPTION ' + err : ''}`);
  if (process.env.SAYS) for (const [k, v] of Object.entries(out.says).sort((a, c) => c[1] - a[1]).slice(0, 14)) console.log('      ', v, k);
  console.log(`   ate by kind, a day: ${Object.entries(ate).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${(v / d) | 0}`).join(', ') || 'nothing'} | cleaned ${JSON.stringify(got)}, ${g.things.filter(t => t.type === 'trap').map(t => t.trap + (t.sign ?? '')).join(' ')} | % of weight lost, every fifth day: ${lost.filter((_, i) => i % 5 === 4).join(' ')}`);
  return g;
}
for (const k of which === 'all' ? Object.keys(KITS) : [which]) play(k);
