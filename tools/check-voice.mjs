// How often he thinks out loud, whether anything repeats too soon, and whether every thought can come up.
// node tools/check-voice.mjs [days]
import { Game } from '../src/game.js'; import { menuFor } from '../src/actions.js'; import { THINK, NOTICE, MUSE } from '../src/voice.js';
const DAYS = +process.argv[2] || 3, sets = [THINK, NOTICE, MUSE].map(o => Object.values(o).map(v => v.lines || v)), all = sets.flat(2);
let bad = 0; const fail = t => { bad++; console.log('BAD', t); };
console.log(`${all.length} lines: ${sets.map(s => s.flat().length).join(' for events, ')} idle`);
for (const [k, v] of [...Object.entries(THINK), ...Object.entries(NOTICE), ...Object.entries(MUSE).map(([k, v]) => [k, v.lines])]) if (v.length < 2) fail(`${k} has only one line`);
if (new Set(all).size < all.length) fail(`the same line twice: ${all.filter((l, i) => all.indexOf(l) !== i)}`);
for (const l of all) if (l.length > 100 || /['"—→]/.test(l)) fail(`too long, or a straight quote or dash: ${l}`);
const met = new Set(), idle = new Set(sets.slice(1).flat(2));
for (const seed of [7, 1, 42, 99]) {
  let g = new Game({ seed, kit: ['axe', 'ferro', 'tarp'] }), real = 0, last = -99, gaps = [], count = 0, when = new Map(), soon = 0, close = 0;
  const hear = (t, d) => {
    if (t !== 'say') return; count++; met.add(d.text);
    if (idle.has(d.text)) { if (real - last < 13) close++; if (when.has(d.text) && g.t - when.get(d.text) < 24 * 60) soon++; when.set(d.text, g.t); if (process.env.SHOW) console.log(`  D${g.day} ${g.hour.toFixed(1)}  ${d.text}`); }
    gaps.push(real - last); last = real;
  };
  g.on(hear);
  const step = n => { for (let i = 0; i < n && !g.over; i++) { g.update(0.1); real += 0.1; Object.assign(g.body, { core: 37, quick: 900 + 500 * Math.sin(g.t / 700), thirst: 0.3 + 0.3 * Math.sin(g.t / 500), mood: 50 + 40 * Math.sin(g.t / 900) }); } };
  while (g.day <= DAYS && !g.over) {                       // wander, gather, sit, and at night light a fire or stand in the dark
    const a = Math.random() * 6.28; g.input = { x: Math.sin(a), z: Math.cos(a) }; step(40 + Math.random() * 120); g.input = { x: 0, z: 0 };
    const o = [...g.world.near(g.p.x, g.p.z, 6)][0], m = o && menuFor(g, o, [o], [])[0].entries.filter(e => !e.why && e.done && e.time); if (m && m.length) { g.order(m[Math.floor(Math.random() * m.length)]); step(150); g.stop(true); }
    if (Math.random() < 0.15) { g.sitting = true; step(500); g.sitting = false; }
    if (Math.random() < 0.02) { const s = g.serialize(); g = new Game({ save: s }); g.on(hear); }
    if (g.pack.length > 12) g.pack.length = 3;
  }
  gaps.sort((x, y) => x - y);
  console.log(`seed ${seed}: ${count} thoughts in ${(real / 60).toFixed(0)} real minutes, middle gap ${gaps[gaps.length >> 1].toFixed(0)} s, idle ones repeated within a day ${soon}, too close behind another ${close}`);
  if (soon) fail('an idle thought came back within a day'); if (close) fail('an idle thought came too soon after another'); if (count / real * 60 > 3) fail('he never shuts up');
}
console.log(`${[...met].filter(t => idle.has(t)).length} of ${idle.size} idle lines came up`, bad ? `${bad} BAD` : 'all good'); process.exit(bad ? 1 : 0);
