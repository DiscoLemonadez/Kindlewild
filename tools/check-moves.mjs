// Does he move like a person on his feet? Feet that are down must stay put while he walks, both hands must be on the axe,
// and nothing may jump when he starts, stops or changes what he does.   node tools/check-moves.mjs
import { page, done, start } from './ui.mjs';
await start('7');
const out = await page.evaluate(async () => {
  const p = view.person, V = view.person.group.position.constructor, w = game.world, rows = []; let bad = 0; window.requestAnimationFrame = () => 0; await new Promise(r => setTimeout(r, 60));
  const at = (o, x = 0, y = 0, z = 0) => o.localToWorld(new V(x, y, z)), tell = (ok, name, text) => { if (!ok) bad++; rows.push(`${ok ? 'ok    ' : 'FAILED'} ${name.padEnd(22)} ${text}`); }, D = 1 / 60;
  // The longest clear, dry, fairly flat run nearby, and a slope.
  const free = (x, z, a, n, most) => { for (let d = 0; d < n; d += 0.7) { const X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; if (w.bank(X, Z) < 5 || w.slope(X, Z) > most || game.obstacles(X, Z, 1.6).some(o => Math.hypot(o.x - X, o.z - Z) < o.r + 0.5)) return false; } return true; };
  const find = (least, most) => { for (let r = 0; r < 200; r += 4) for (let b = 0; b < 6.3; b += 0.4) { const x = game.p.x + Math.sin(b) * r, z = game.p.z + Math.cos(b) * r; if (w.slope(x, z) < least) continue; for (let a = 0; a < 6.3; a += 0.4) if (free(x, z, a, 13, most)) return { x, z, a }; } return null; };
  const flat = find(0, 0.16), hill = find(0.17, 0.5) || flat, limbs = () => ({ 'foot L': at(p.feet[0]), 'foot R': at(p.feet[1]), 'knee L': at(p.legL[1]), 'knee R': at(p.legR[1]), hips: at(p.legL[0].parent), head: at(p.head), 'hand L': at(p.hands[0]), 'hand R': at(p.hands[1]) });
  const film = (name, spot, n, drive, most, seen = () => {}) => {
    game.stop(true); game.sitting = game.lying = false; game.moving = 0; game.input = { x: 0, z: 0 }; Object.assign(game.p, { x: spot.x, z: spot.z, dir: spot.a }); const tick = () => { game._cover = null; p.update(game, w.height(game.p.x, game.p.z), D); p.group.updateMatrixWorld(true); }; for (let i = 0; i < 90; i++) tick();
    let old, vel = {}, jerk = 0, who = ''; for (let i = 0; i < n; i++) { drive(i); tick(); const now = limbs(); for (const k in now) now[k].sub(p.group.position); if (old) for (const k in now) { const d = now[k].clone().sub(old[k]); if (vel[k] && i > 2) { const j = d.clone().sub(vel[k]).length(); if (j > jerk) jerk = j, who = `${k} @${i}`; } vel[k] = d; } old = now; seen(i); }
    tell(jerk < most, name, `sharpest change ${(jerk * 100).toFixed(1)} cm (${who})`);
  };
  for (const [place, spot] of [['flat', flat], ['on a slope', hill]]) for (const [pace, v] of [['walk', 2.2], ['hike', 3.2], ['run', 4.1], ['slow', 1.1]]) {
    const was = [null, null]; let slid = 0, float = 0, sunk = 0, n = 0;
    film(`${pace} ${place}`, spot, 170, i => { const go = i > 5 && i < 140; game.moving = go ? v : 0; if (go) { game.p.x += Math.sin(spot.a) * v * D; game.p.z += Math.cos(spot.a) * v * D; } }, 0.1, i => {
      if (i < 30 || i >= 139) return; p.real.feet.forEach((f, k) => { const foot = p.feet[k], toe = at(foot, 0, -0.095, 0.125), heel = at(foot, 0, -0.095, -0.06), over = q => q.y - w.height(q.x, q.z), low = Math.min(over(toe), over(heel)); sunk = Math.min(sunk, low); if (f.down) { if (was[k]) { /* he turns on his heel or on his toes */ slid = Math.max(slid, Math.min(...[[toe, was[k][0]], [heel, was[k][1]]].map(([a, b]) => Math.hypot(a.x - b.x, a.z - b.z)))); n++; } float = Math.max(float, low); was[k] = [toe, heel]; } else was[k] = null; });
    });
    tell(slid < 0.35 * v / 60 + 0.002 && float < 0.05 && sunk > -0.05 && n > 30, `  feet, ${pace} ${place}`, `a foot on the ground slides ${(slid * 100).toFixed(1)} cm a frame at most (he moves ${(v / 60 * 100).toFixed(1)}), floats ${(float * 100).toFixed(1)}, sinks ${(-sunk * 100).toFixed(1)}`);
  }
  const job = (pose, more = {}) => i => { if (i === 10) game.current = { label: 'x', time: 9, spent: 0, at: null, pose, sound: 'wood', phase: 'work', ...more }; if (game.current) game.current.spent = Math.min(1, (i - 10) / 140); if (i === 200) game.current = null; };
  if (!game.has('axe')) game.give('axe', 1);
  for (const [label, name] of [['Split logs', 'chop at a log'], ['Chop it down', 'chop at a tree']]) { let off = 0, when = ''; film(name, flat, 260, job('chop', { label, sound: 'chop' }), 0.25 /* the axe stops dead where it bites */, i => { if (i < 60 || i > 195) return; const inv = p.hands[1].matrixWorld.clone().invert(); /* the handle runs along z through his right palm */ const q = at(p.hands[0], 0, -0.075, 0).applyMatrix4(inv); { const o = Math.hypot(q.x, q.y + 0.075); if (o > off) off = o, when = `@${i} beat ${p.moves.beat.toFixed(2)} at ${q.x.toFixed(2)} ${q.y.toFixed(2)} ${q.z.toFixed(2)}`; } }); tell(off < 0.05, `  hands, ${name}`, `left palm at most ${(off * 100).toFixed(1)} cm from the handle ${when}`); }
  for (const pose of ['saw', 'reach', 'look', 'crawl', 'throw', 'draw']) film(pose, flat, 280, job(pose), 0.1);
  film('sit and stand', flat, 260, i => { game.sitting = i > 9 && i < 140; }, 0.06); film('lie and get up', flat, 420, i => { game.lying = i > 9 && i < 200; }, 0.08);
  return { rows, bad };
});
console.log(out.rows.join('\n')); console.log(out.bad ? `${out.bad} FAILED` : 'all good'); await done(); process.exit(out.bad ? 1 : 0);
