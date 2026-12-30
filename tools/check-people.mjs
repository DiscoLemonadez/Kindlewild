// The five people: each one's strength shows in the rules, nobody else's rules moved, and old saves load as the Builder. node tools/check-people.mjs
import { Game } from '../src/game.js'; import { PEOPLE, personOf, handful, bites } from '../src/people.js'; import { makeEntries, menuFor } from '../src/actions.js'; import { spook, odds, beastMenu, readTrack } from '../src/hunt.js';
import { track, newOne } from '../src/animals.js'; import { notice } from '../src/knacks.js'; import { loadStep } from '../src/body.js'; import { TRAPS, stepTraps } from '../src/traps.js'; import { wearNet } from '../src/gear.js'; import { cheer } from '../src/mind.js'; import { THINK } from '../src/voice.js'; import { berriesOn } from '../src/food.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); }, ids = PEOPLE.map(p => p.id), kit = ['axe', 'ferro', 'tarp'], fresh = (who, more = {}) => new Game({ seed: 7, kit, who, ...more });
const each = fn => Object.fromEntries(ids.map(id => [id, fn(id)])), most = (o, id, k = 1.1) => ids.every(n => n === id || o[id] > o[n] * k), show = o => ids.map(n => `${n} ${(+o[n]).toFixed(2)}`).join(', '), said = g => { const l = []; g.on((t, d) => t === 'say' && l.push(d.text)); return l; };
const has = (l, k) => l.some(t => [THINK[k]].flat().some(q => { const [a, b = ''] = q.split('{way}'); return t.startsWith(a) && t.endsWith(b); }));

// ---- who they are, and saves
ok(ids.length === 5 && PEOPLE.every(p => p.height && p.weightLb && p.back && p.why && p.good && p.weak && p.load && !/\d/.test(p.good + p.weak + p.load)), 'five people, with height, weight and words, no numbers in what they are good at');
for (const id of ids) { const g = fresh(id); for (let i = 0; i < 900; i++) g.update(1 / 60); const s = JSON.parse(JSON.stringify(g.serialize())), h = new Game({ save: s }); if (h.who.id !== id || Math.abs(h.body.startKg - personOf(id).weightLb / 2.2046) > 0.01 || h.body.skills.fish === undefined) ok(false, `${id} is not the same after a save`); }
ok(true, 'all five play and come back from a save as themselves');
{ const s = JSON.parse(JSON.stringify(fresh('builder').serialize())); delete s.state.who; delete s.state.body.skills.fish; s.state.body.skills.knots = 4; const g = new Game({ save: s }); ok(g.who.id === 'builder' && Math.abs(bites(g) - (0.9 + 4 * 0.03)) < 0.001, 'a run from before is the Builder’s, and fishes exactly as it did'); }
ok(Math.abs(bites(fresh('builder')) - 0.96) < 1e-9, 'the Builder fishes as before');

// ---- load and hunger
{ const l = each(id => personOf(id).maxLb); ok(most(l, 'builder', 1.001) && Math.min(...Object.values(l)) === l.forager, `the most each can lift: ${show(l)}`); ok(loadStep(personOf('forager'), 55) === 2 && loadStep(personOf('builder'), 55) === 1, 'fifty-five pounds is heavy for the Forager and nothing much for the Builder'); }

// ---- hunter
{
  const near = each(id => { const g = fresh(id), a = newOne(g, 'hare', g.p.x + 10, g.p.z, {}); a.state = 'feed'; Object.assign(g.weather, { at: (at => t => ({ ...at(t), rain: 0, wind: 2 }))(g.weather.at.bind(g.weather)) }); g.updateEnv(0); return odds(g, a, 'stone') || 0; }); ok(most(near, 'hunter', 1.1), `steadier hand: ${show(near)}`);
  const stay = each(id => { let n = 0, all = 0; const g = fresh(id); for (let i = 0; i < 60; i++) { g.beasts.list = []; g.beasts.hunt = null; const a = newOne(g, 'hare', g.p.x + 10, g.p.z, {}); a.state = 'feed'; a.spotted = true; const e = beastMenu(g, a).entries.find(q => q.label === 'Get closer, quickly'); g.body.skills.hunt = 1; let r = 0; e.stalk.nerves = 0; while (!(a.nerves > 0) && r++ < 60) { e.rolled = false; a.held = g.t + 5; a.state = 'feed'; e.done(); } all++; if (a.state !== 'flee') n++; } return n / all; });
  ok(stay.hunter > 0.55 && ids.every(n => n === 'hunter' || stay[n] < 0.05), `startled for the first time, it stays: ${show(stay)}`);
  const tell = each(id => { const g = fresh(id), l = said(g); g.beasts.tracks = []; track(g, { kind: 'hare', id: 999 }, 0, g.t - 30, g.p.x + 1.5, g.p.z, 0); g.updateEnv(0); for (let i = 0; i < 3; i++) notice(g, 1); return l.filter(t => /hare/i.test(t)).length; }); ok(tell.hunter === 1 && ids.every(n => n === 'hunter' || !tell[n]), `reads a trail in passing, once: ${show(tell)}`);
  const g = fresh('hunter'); track(g, { kind: 'hare', id: 5 }, 0, g.t - 30, g.p.x + 1.5, g.p.z, 0); const m = beastMenu(g, g.beasts.tracks.at(-1)); ok(/hare/i.test(m.entries.find(e => e.label === 'Read them').note), 'and the menu says what they are before stopping');
}

// ---- forager
{
  const h = each(id => 1 + Math.min(1, handful(fresh(id)))); ok(most(h, 'forager', 1.25), `handfuls: ${show(h)}`);
  const saw = each(id => { const g = fresh(id), l = said(g), w = g.world, at = w.findStart(); let n = 0; for (let k = 0; k < 40 && !n; k++) { const x = at.x + Math.sin(k * 2.4) * k * 7, z = at.z + Math.cos(k * 2.4) * k * 7; if (w.bank(x, z) < 3) continue; g.p.x = x; g.p.z = z; g.glance = null; g.said = {}; g._eyes = 0; notice(g, 1); if (g.glance && g.glance.a.kind) n++; } return n + (has(l, 'seesBerries') || has(l, 'seesCranberries') ? 1 : 0); }); ok(saw.forager === 2 && ids.every(n => n === 'forager' || !saw[n]), `sees berries in passing: ${show(saw)}`);
  const g = fresh('forager'), l = said(g), T = g.t; g.weather.at = (at => t => ({ ...at(t), rain: t > T + 200 ? 0.6 : 0, snow: 0 }))(g.weather.at.bind(g.weather)); g.season.berries = 0; g.updateEnv(0); for (let i = 0; i < 4; i++) { g._eyes = 0; g.glance = null; notice(g, 1); } ok(has(l, 'farRain'), 'feels rain that is more than three hours off');
  const b = fresh('builder'); b.weather.at = g.weather.at; ok(g.weather.read(T, 4, 1.5) !== b.weather.read(T, 2), 'and reads it in the sky when the Builder can’t');
}

// ---- builder
{
  const wet = each(id => { const g = fresh(id); g.body.skills.shelter = 5; const t = { id: 90, type: 'leanto', x: g.p.x, z: g.p.z, rot: 0, span: 3, side: 1, ribs: 8, thatch: 8, wide: 3, a: { x: g.p.x - 1.5, z: g.p.z, y: 1.4 }, b: { x: g.p.x + 1.5, z: g.p.z, y: 1.4 } }; g.things.push(t); let r = 0; for (let x = -1.5; x <= 1.5; x += 0.25) for (let z = -1.5; z <= 1.5; z += 0.25) r = Math.max(r, g.roofAt(g.p.x + x, g.p.z + z).rain); return 1 - r; });
  ok(ids.every(n => n === 'builder' || (wet[n] > 0 && wet.builder < wet[n] * 0.75)), `rain through the same sloped wall: ${show(wet)}`);
  const axe = each(id => 1 / (1.25 - personOf(id).skills.axe * 0.05)); ok(most(axe, 'builder', 1.1), `speed with an axe: ${show(axe)}`);
}

// ---- fisher
{
  const f = each(id => bites(fresh(id))); ok(most(f, 'fisher', 1.25), `bites: ${show(f)}`);
  const w = each(id => { const g = fresh(id), s = { wear: 0 }; for (let i = 0; i < 10; i++) wearNet(g, s, 0.05); return s.wear; }); ok(w.fisher < w.builder * 0.6 && w.hunter === w.builder, `wear on a net: ${show(w)}`);
  // On thin ice he stops before it, everyone else only once they are on it.
  const walk = id => { const g = fresh(id), l = said(g), W = g.world; let at = null; for (let z = g.p.z - 60; z < g.p.z + 60 && !at; z += 2) { const k = W.nearest(g.p.x, z), c = W.riverCentre(k, z); if (W.bank(c, z) < -1) { let x = c; while (W.bank(x, z) < 1.2) x += 0.2; at = { x, z, c }; } } g.season.fdd = 25; g.season.ice = 0.025; g.p.x = at.x; g.p.z = at.z; g.p.dir = -Math.PI / 2; let warned = null; for (let i = 0; i < 200 && warned === null; i++) { g.p.x -= 0.05; g.moving = 1.3; g._ice = 0; notice(g, 0.05); if (has(l, 'readsBadIce')) warned = W.bank(g.p.x, g.p.z); } return warned; };
  const fi = walk('fisher'); ok(fi !== null && fi > -0.15 && walk('builder') === null, `bad ice is seen from the bank (${fi === null ? 'never' : fi.toFixed(1) + ' m from the water'})`);
  let pool = 0; for (const seed of [7, 11, 21]) { const g = fresh('fisher', { seed }), l = said(g), W = g.world; for (let z = -150; z < 150 && !has(l, 'seesPool'); z += 3) { const Z = g.p.z + z, k = W.nearest(g.p.x, Z), c = W.riverCentre(k, Z); let x = c; while (W.bank(x, Z) < 1.5 && x < c + 40) x += 0.4; const was = { ...g.p }; g.p.x = x; g.p.z = Z; g.said = {}; for (let i = 0; i < 8; i++) { g._eyes = 0; notice(g, 0); } g.p.x = was.x; g.p.z = was.z; } if (has(l, 'seesPool')) pool++; } ok(pool === 3, `sees where fish hold, on ${pool} of 3 rivers`);
}

// ---- craftsperson
{
  const t = each(id => { const g = fresh(id); g.give('sticks', 2); g.give('cord', 2); return 60 / makeEntries(g).find(e => e.label === 'Bow drill set').time; }); ok(most(t, 'crafter', 1.12), `speed at the bench: ${show(t)}`);
  const left = each(id => { let n = 0; const g = fresh(id); for (let i = 0; i < 150; i++) { g.pack = g.pack.filter(s => !['tarp', 'cord', 'bowdrill', 'sticks'].includes(s.id)); g.things = []; g.give('cord', 1); g.give('sticks', 1); const e = makeEntries(g).find(e => e.label === 'Bow drill set'); e.done(); n += g.count('cord'); } return n / 150; }); ok(left.crafter > 0.25 && left.crafter < 0.55 && ids.every(n => n === 'crafter' || !left[n]), `cord left over from a bow drill: ${show(left)}`);
  const up = each(id => { const g = fresh(id); g.body.mood = 40; cheer(g, 'carving', 10); return g.body.mood - 40; }); ok(most(up, 'crafter', 1.15) && Math.abs(up.hunter - up.builder) < 1e-9, `lift from a carving: ${show(up)}`);
}
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
