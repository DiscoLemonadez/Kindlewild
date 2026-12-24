// Four days in camp at different times of the year: one player with a hut, a woodpile and food, one who only has what he can find,
// and one who lies down without a fire. node tools/winter-camp.mjs [seed]
import { Game } from '../src/game.js'; import { menuFor, itemMenu } from '../src/actions.js'; import { stepSeason, clearPatch } from '../src/season.js'; import { newFire, addFuel, isLit, flames, lasts } from '../src/fire.js'; import { coreF, waterShare } from '../src/body.js'; import { KINDS } from '../src/world.js';
const seed = +process.argv[2] || 7, DAYS = 4;
function camp(day, who) {
  const g = new Game({ seed, kit: who === 'prepared' ? ['axe', 'ferro', 'pot'] : ['axe', 'ferro', 'tarp'] }); g.t = day * 1440 + 12 * 60; g._cover = null; g.updateEnv(0); stepSeason(g, 0); g.season.told = { frost: 1 };
  const x = g.p.x, z = g.p.z, t0 = g.t, out = { low: 200, coldest: 200, wood: 0, woke: 0, fireOut: 0 }; let hut, f;
  g.on((t, d) => { if (process.env.SHOW && t === 'say') console.log('   ', `D${g.day} ${g.hour.toFixed(1)}`, d.text); });
  const watch = () => { out.low = Math.min(out.low, coreF(g.body)); out.coldest = Math.min(out.coldest, g.env.weather.temp); };
  const run = (mins = 240) => { const e = g.t + mins; let i = 0; while ((g.current || g.queue.length) && !g.over && g.t < e && i++ < 6000) { g.update(0.1); watch(); } if (g.current && g.t >= e) g.stop(true); };
  const wait = m => { const e = g.t + m; while (g.t < e && !g.over) { g.update(0.25); watch(); } };
  const lines = (spot, o, t) => menuFor(g, spot, o ? [o] : [], t ? [t] : []).flatMap(m => m.entries);
  const go = (spot, re, o, t) => { const e = lines(spot, o, t).find(e => re.test(e.label) && !e.why); if (!e) return false; e.again = undefined; g.order(e); run(); return true; };
  const near = (kinds, re, r = 70) => { for (const o of [...g.world.near(g.p.x, g.p.z, r)].filter(o => kinds.includes(o.kind)).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z)).slice(0, 25)) { const e = lines(o, o).find(e => re.test(e.label) && !e.why); if (e) { g.order(e); run(); return true; } } return false; };
  const water = () => { for (let r = 2; r < 120; r += 2) for (let a = 0; a < 6.3; a += 0.12) { const q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }, b = g.world.bank(q.x, q.z); if (b < -0.1 && b > -0.4) return q; } }, w = water();
  const drink = () => { for (let i = 0; i < 3; i++) { const h = g.things.find(t => t.type === 'icehole'); if (go(h || w, /^Drink from/, null, h)) { for (let k = 0; k < 4; k++) go(h || w, /^Drink from/, null, h); return; } if (!go(h || w, /Chop a hole|open again/, null, h)) return; } };
  const eat = () => { while (g.body.quick + g.body.gut < 1500 && g.has('pemmican')) { const e = itemMenu(g, g.stack('pemmican')).entries.find(e => e.label === 'Eat' && !e.why); if (!e) break; g.order(e); run(); } };
  const feed = () => { if (!f || !isLit(f.fire)) return; for (let i = 0; i < 14 && lasts(f.fire) < 6 && f.fire.pieces.length < 13; i++) if (go(f, f.fire.heat < 4 ? /Add (thumb|twigs)|Add split/ : /Add split|Add a whole|Add thumb/, null, f)) out.wood++; else break; };
  const light = () => { for (let i = 0; i < 12 && !flames(f.fire); i++) { if (!f.fire.pieces.some(p => p.cls === 'tinder') && !go(f, /(Lay|Add) birch bark/, null, f)) return; if (!f.fire.pieces.some(p => p.cls === 'twigs')) go(f, /(Lay|Add) twigs/, null, f); if (!f.fire.pieces.some(p => p.cls === 'sticks')) go(f, /(Lay|Add) thumb/, null, f); if (!go(f, /ferro/, null, f)) return; } wait(5); };
  if (who === 'prepared') {
    hut = g.addThing({ type: 'hut', x, z, rot: 0, ribs: 3, lattice: 2, debris: 8, debrisWet: 0.05, door: 1, bed: 4, bedWet: 0, f0: 0 }); clearPatch(g, x + 2.4, z, 2.5);
    f = g.addThing({ type: 'fire', x: x + 2.4, z, fire: { ...newFire(), ring: 1, wind: 2 } }); g.drop('split', 140, 0.12, undefined, x + 3.4, z + 1.6); g.drop('sticks', 30, 0.12, undefined, x + 3.4, z + 1.6); g.drop('twigs', 12, 0.1, undefined, x + 3.4, z + 1.6); g.give('bark', 6, 0.08); g.give('pemmican', 40, 0); g.p.x += 1.4; g.p.z += 1.6;
  }
  while (!g.over && g.t < t0 + DAYS * 1440) {
    const night = g.env.dark || g.env.light < 0.3, b = g.body;
    if (who === 'nothing') { if (night && b.tired > 25) { go({ x: g.p.x + 1, z: g.p.z }, /^Sleep$/); while (g.asleep && !g.over) wait(5); } wait(20); continue; }
    if (waterShare(b) > 0.012 && b.core > 36) drink();
    if (who === 'prepared') eat();
    if (!f) {                                        // from nothing: tinder, twigs, dead branches, a cleared spot
      near(['birch'], /loose bark/); near(['birch'], /loose bark/); near(['spruce', 'snag'], /dead twigs|small dead/); near(['spruce', 'snag'], /dead twigs|small dead/); for (let i = 0; i < 5; i++) near(['snag', 'spruce'], /thicker|dead branches/);
      for (let r = 1; r < 14 && !f; r++) for (let a = 0; a < 6.3 && !f; a += 0.6) { const q = { x: g.p.x + Math.sin(a) * r, z: g.p.z + Math.cos(a) * r }; if (lines(q).some(e => /Clear the snow here/.test(e.label) && !e.why)) go(q, /Clear the snow here/); if (go(q, /Clear a place/)) f = g.things.filter(t => t.type === 'fire').at(-1); }
      if (!f) { wait(10); continue; }
    }
    if (!isLit(f.fire)) { out.fireOut++; if (!g.has('bark')) near(['birch'], /loose bark/); if (!g.has('twigs')) near(['spruce', 'snag'], /dead twigs|small dead/); if (!g.has('sticks')) near(['snag', 'spruce'], /thicker|dead branches/); light(); }
    feed();
    if ((night || b.tired > 70) && b.tired > 22) { if (hut) { if (!go(hut, /waking to feed|^Sleep$/, null, hut)) wait(10); } else if (!go({ x: f.x - 1.5, z: f.z }, /waking to feed|^Sleep$/)) wait(10); const e = g.t + 720; while (g.asleep && g.t < e && !g.over) wait(4); out.woke++; }
    else if (who === 'prepared') { if (b.quick > 300 && !night) near(['snag'], /thicker|small dead/); else wait(5); go(f, /Sit by/, null, f); wait(night ? 45 : 90); }
    else { for (let i = 0; i < 4; i++) near(['snag', 'spruce'], /thicker|dead branches/); if (g.p && f) { g.order({ label: 'back', time: 0, at: { x: f.x, z: f.z }, reach: 1.3, done() {} }); run(60); } feed(); go(f, /Sit by/, null, f); wait(25); }
    if (g.lying && !g.asleep) g.getUp();
  }
  const b = g.body, days = (g.t - t0) / 1440;
  console.log(`day ${String(day).padEnd(4)} ${who.padEnd(11)} air down to ${out.coldest.toFixed(0)}F, snow ${(g.season.snow * 100).toFixed(0)} cm, ice ${(g.season.ice * 100).toFixed(0)} cm | ${g.over ? `DIED of ${g.over.cause} after ${days.toFixed(1)} days` : `alive after ${days.toFixed(0)} days`}, core lowest ${out.low.toFixed(1)}F now ${coreF(b).toFixed(1)}, burned ${(b.burned / days).toFixed(0)} kcal a day, quick ${b.quick | 0}, water lost ${(waterShare(b) * 100).toFixed(1)}%, mood ${b.mood | 0}, wood ${(out.wood / days).toFixed(0)} pieces a day, fire out ${out.fireOut} times`);
  return g;
}
for (const day of process.argv[3] ? [+process.argv[3]] : [30, 50, 70, 100, 135]) for (const who of process.argv[4] ? [process.argv[4]] : ['prepared', 'unprepared', 'nothing']) camp(day, who);
