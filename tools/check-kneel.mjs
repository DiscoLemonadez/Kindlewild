// Does he get down to work and up again like a person? On flat ground and on a slope, for every kind of job done low:
// knees and soles on the ground, nothing through it, no jumps, and hands that reach their work.   node tools/check-kneel.mjs
import { page, done, start } from './ui.mjs';
await start('7');
const out = await page.evaluate(async () => {
  const p = view.person, V = view.person.group.position.constructor, w = game.world; window.requestAnimationFrame = () => 0; await new Promise(r => setTimeout(r, 60));
  let steep = [0, 0, 0]; for (let x = -90; x < 90; x += 3) for (let z = -90; z < 90; z += 3) { const X = game.p.x + x, Z = game.p.z + z, s = w.slope(X, Z); if (s > steep[0] && s < 0.4 && w.bank(X, Z) > 4) steep = [s, X, Z]; }
  const flat = { x: game.p.x, z: game.p.z }, S = { x: steep[1], z: steep[2] }, rows = []; let bad = 0;
  const over = v => v.y - w.height(v.x, v.z), at = (o, x = 0, y = 0, z = 0) => o.localToWorld(new V(x, y, z));
  for (const [name, spot, dir] of [['flat', flat, 1], ['uphill', S, 0], ['downhill', S, Math.PI], ['across', S, Math.PI / 2]]) for (const [sound, time] of [['rustle', 0.35], ['rustle', 6], ['snap', 6], ['stone', 6], ['dig', 6], ['carve', 6], ['peel', 6], ['strike', 6], ['saw', 6], ['boil', 6], ['blow', 6], ['water', 6], [undefined, 6]]) {
    game.stop(true); game.sitting = game.lying = false; game.input = { x: 0, z: 0 }; Object.assign(game.p, spot); const e = 0.5, up = Math.atan2(w.height(spot.x + e, spot.z) - w.height(spot.x - e, spot.z), w.height(spot.x, spot.z + e) - w.height(spot.x, spot.z - e)); game.p.dir = name === 'flat' ? 1 : up + dir;
    const y = w.height(spot.x, spot.z), tick = () => { p.update(game, y, 1 / 60); p.group.updateMatrixWorld(true); }; game.current = null; for (let i = 0; i < 90; i++) tick();
    const job = { label: 'x', time, spent: 0, at: null, pose: 'kneel', sound, phase: 'work' }, old = {}, speed = {}; let jerk = 0, who = '', deep = 9, stood = 9, where = '', gap = 0, hand = 9, down = 0;
    for (let i = 0; i < 300; i++) {
      if (i === 10) game.current = job; if (i === 200) game.current = null; tick();
      const as = p.kneeling.as, still = p.kneeling.u === 1, spots = { 'knee L': at(p.legL[1]), 'knee R': at(p.legR[1]), 'foot L': at(p.feet[0]), 'foot R': at(p.feet[1]), 'hand L': at(p.hands[0]), 'hand R': at(p.hands[1]), head: at(p.head) };
      for (const k in spots) { const v = spots[k], d = old[k] && v.clone().sub(old[k]); if (d && speed[k]) { const j = d.clone().sub(speed[k]).length(); if (j > jerk) jerk = j, who = `${k} @${i}`; } old[k] = v.clone(); speed[k] = d; }
      if (i < 10) for (const f of p.feet) for (const z of [-0.06, 0.16]) stood = Math.min(stood, over(at(f, 0, -0.095, z)));          // how he stands there is not this check's business
      else for (const f of p.feet) for (const z of [-0.06, 0.16]) { const o = over(at(f, 0, -0.095, z)); if (o < deep) deep = o, where = `foot ${p.feet.indexOf(f) ? 'R' : 'L'} @${i}`; } for (const s of [p.legL[1], p.legR[1]]) { const o = over(at(s)) - 0.06; if (o < deep) deep = o, where = `knee ${s === p.legL[1] ? 'L' : 'R'} @${i}`; }
      if (still && i < 200) { down++; if (as !== 'squat') gap = Math.max(gap, over(spots['knee R']) - 0.09); hand = Math.min(hand, over(spots['hand L']), over(spots['hand R'])); }
    }
    const ok = down > 60 && deep > Math.min(-0.045, stood - 0.015) && gap < 0.05 && hand > 0.05 && jerk < 0.045 && p.kneeling.u === 0; if (!ok) bad++;
    rows.push(`${ok ? 'ok    ' : 'FAILED'} ${name.padEnd(9)}${(sound || 'other').padEnd(7)} ${p.kneeling.as.padEnd(6)} knee off the ground ${(gap * 100).toFixed(1)}, deepest ${(deep * 100).toFixed(1)} (${where}), lowest hand ${(hand * 100).toFixed(0)}, sharpest change ${(jerk * 100).toFixed(1)} cm (${who})`);
  }
  return { rows, bad };
});
console.log(out.rows.join('\n')); console.log(out.bad ? `${out.bad} FAILED` : 'all good'); await done(); process.exit(out.bad ? 1 : 0);
