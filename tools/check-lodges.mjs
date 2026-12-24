// Builds every old shelter and the raised cache the way a player would, and checks what they are good for. node tools/check-lodges.mjs
import { Game } from '../src/game.js';
import { menuFor } from '../src/actions.js';
import { newFire } from '../src/fire.js';
import * as R from '../src/rooms.js';
import { LODGES, LODGE_MENU, lodgeUp } from '../src/lodges.js';
import { layWhy } from '../src/layout.js';
import { foodSafe } from '../src/food.js';
import * as F from '../src/food.js';
import * as L from '../src/lodges.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const run = (g, n = 60000) => { let i = 0; while ((g.current || g.queue.length) && i++ < n) { g.body.breath = 100; g.body.kcal = 2000; g.body.thirst = 0; g.body.tired = Math.min(g.body.tired, 40); g.update(0.1); } return i < n; };
for (const kind of [...LODGE_MENU, 'cache']) {
  const K = LODGES[kind], g = new Game({ seed: 7, kit: ['axe', 'knife', 'shovel', 'cord'] }); console.log('\n' + K.name); const cold = kind === 'snowhut';
  const real = g.weather.at.bind(g.weather); let T = cold ? 5 : 45; g.weather.at = t => ({ ...real(t), temp: T, rain: 0, snow: 0, wind: 8, cloud: 0.5 }); if (cold) Object.defineProperty(g.season, 'snow', { get: () => 0.5, set() {} });
  let at = null; for (let r = 3; r < 160 && !at; r += 1.5) for (let a = 0; a < 6.28; a += 0.3) { const q = { x: Math.round(g.p.x + Math.sin(a) * r), z: Math.round(g.p.z + Math.cos(a) * r), rot: 0 }; if (!layWhy(g, kind, q)) { at = q; break; } } ok(at, 'there is room for it'); if (!at) continue;
  g.p.x = at.x; g.p.z = at.z + 3.4; g._cover = null; g.updateEnv(0);
  g.drop('pole', 24, 0.1, undefined, at.x + 3.6, at.z + 3); g.drop('sticks', 9, 0.1, undefined, at.x + 3.6, at.z + 3); g.drop('round', 6, 0.1, undefined, at.x + 3.6, at.z + 3); g.drop('bark', 6, 0.1, undefined, at.x + 3.6, at.z + 3); g.drop('boughs', 8, 0.1, undefined, at.x + 3.6, at.z + 3); g.drop('debris', 16, 0.1, undefined, at.x + 3.6, at.z + 3);
  const e = menuFor(g, { ...at, key: kind }, [], []).at(-1).entries.find(q => q.key === kind); ok(e && !e.why, 'the ground menu offers it' + (e && e.why ? ': ' + e.why : '')); g.order(e); run(g);
  const t = g.things.find(q => q.kind === kind); ok(t, 'marked out'); if (!t) continue; const t0 = g.t, menu = () => menuFor(g, { x: t.x, z: t.z }, [], [t])[0];
  { // stopping partway keeps the work already done
    const go = menu().entries.find(q => q.key === 'build'); g.order(go); for (let i = 0; i < 4000 && !(g.current && g.current.phase !== 'walk' && g.current.spent > 0.5); i++) g.update(0.1);
    const spent = g.current ? g.current.spent : 0; g.stop(); g.update(0.1); ok(spent > 0 && Object.values(t.part || {}).some(v => v >= spent * 0.9), `stopped ${(spent * 100).toFixed(0)}% of the way through a ${go.time.toFixed(0)} minute job, and it is kept`);
  }
  for (let i = 0; i < 6 && !lodgeUp(t); i++) { const go = menu().entries.find(q => q.key === 'build'); if (!go || go.why) { if (go && /set/.test(go.why)) { ok(true, 'has to set first'); g.t += 130; g.updateEnv(0); continue; } ok(false, go ? go.why : 'nothing to do'); break; } g.order(go); run(g); if (g.asleep || g.over) break; }
  ok(lodgeUp(t), `built in ${((g.t - t0) / 60).toFixed(1)} hours`); if (!lodgeUp(t)) continue;
  if (K.store) {
    g.give('meat', 3); const m = menu(), put = m.entries.find(q => /all the food/.test(q.label)); ok(put, 'takes food'); g.order(put); run(g); ok(t.items.some(s => s.id === 'meat' && s.n === 3), 'the meat is up there'); ok(foodSafe(g, t) >= 0.94, 'out of reach: ' + foodSafe(g, t)); const out = menu().entries.find(q => /Bring down/.test(q.label)); g.order(out); run(g); ok(g.count('meat') === 3, 'and comes down again');
  } else {
    const r = R.roomAt(g, t.x, t.z); ok(r && r.lodge === t && R.roofShare(r.roof) === 1, 'has an inside');
    g.p.x = t.x; g.p.z = t.z + 5; g._cover = null; g.order({ label: 'Walk', time: 0, at: { x: t.x, z: t.z }, reach: 0.3, done() {} }); run(g, 4000); ok(Math.hypot(g.p.x - t.x, g.p.z - t.z) < 0.6, `walks in (${(g.p.x - t.x).toFixed(1)}, ${(g.p.z - t.z).toFixed(1)})`);
    const walk = (dx, dz) => { g.p.x = t.x; g.p.z = t.z; for (let i = 0; i < 80; i++) g.walk(dx * 100, dz * 100, 0.05); return R.roomAt(g, g.p.x, g.p.z) === r; }; ok(walk(1, 0) && walk(-1, 0) && walk(0, -1), 'the walls hold'); ok(!walk(0, 1), 'the door is a way out');
    g.weather.at = s => ({ ...real(s), temp: cold ? -15 : 20, rain: 1, snow: 0, wind: 14, cloud: 1 }); g.p.x = t.x + 6; g.p.z = t.z + 6; g._cover = null; const o = { ...g.updateEnv(0) }; g.p.x = t.x; g.p.z = t.z; g._cover = null; const n = g.updateEnv(0); ok(n.rain < o.rain * 0.2 + 0.02 && n.wind < o.wind * 0.6, `rain ${o.rain.toFixed(2)} to ${n.rain.toFixed(2)}, wind ${o.wind.toFixed(1)} to ${n.wind.toFixed(1)}, ${o.temp.toFixed(0)} F to ${n.temp.toFixed(0)} F: ${n.roof.name}`); if (K.least) ok(n.temp >= K.least, 'never colder than the ground');
    const bed = { x: t.x - (K.fire ? 0.5 : 0), z: t.z, rot: 0 }; ok(!layWhy(g, 'bed', bed), 'a bed fits inside: ' + layWhy(g, 'bed', bed)); const w = layWhy(g, 'fire', { x: t.x + 1, z: t.z, rot: 0 }); ok(K.fire ? !w : !!w, K.fire ? 'and a fire' : 'no fire in there: ' + w);
    if (K.fire) { const cool = n.temp; g.addThing({ type: 'fire', x: t.x, z: t.z, fire: { ...newFire(), pieces: ['sticks', 'split', 'split'].map(cls => ({ cls, wet: 0.1, left: 0.8, lit: true, warm: 0 })), heat: 5, coals: 2, everLit: true } }); g.updateEnv(0); ok(g.env.temp > cool + 8, `the fire warms it to ${g.env.temp.toFixed(0)} F`); g.give('pole', 2); g.give('cord', 2); const h = menu().entries.find(q => /drying poles/.test(q.label)); ok(h && !h.why, 'drying poles can go up: ' + (h && h.why)); if (h && !h.why) { g.order(h); run(g); const l = g.things.find(q => q.loft); ok(l, 'poles hung'); if (l) { l.items.push({ id: 'meat', n: 20, wet: 0 }); const f = g.things.find(q => q.type === 'fire'); const s0 = g.t; let i = 0; while (l.items[0].id === 'meat' && i++ < 60 * 30) { f.fire.heat = 5; f.fire.coals = 3; g.t += 1; const { stepFood } = F; stepFood(g, 1); } ok(l.items[0].id === 'drymeat', `twenty pieces smoked in ${((g.t - s0) / 60).toFixed(1)} hours`); } } }
    if (kind === 'aframe') { g.addThing({ type: 'fire', x: t.x, z: t.z + 2.4, fire: { ...newFire(), pieces: ['split', 'split'].map(cls => ({ cls, wet: 0.1, left: 0.8, lit: true, warm: 0 })), heat: 8, coals: 2, everLit: true } }); g.p.x = t.x; g.p.z = t.z + 0.6; g.updateEnv(0); ok(g.env.fire > 5, 'a fire in front shines in: ' + g.env.fire.toFixed(1)); }
  }
  const s = new Game({ save: JSON.parse(JSON.stringify(g.serialize())) }); ok(s.things.some(q => q.kind === kind && lodgeUp(q)), 'still there after saving');
  if (cold) { g.weather.at = x => ({ ...real(x), temp: 48 }); g.updateEnv(0); const { stepLodges } = L; for (let i = 0; i < 1440 * 2; i += 10) stepLodges(g, 10); ok(t.gone, 'sags in after a thaw'); }
}
console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
