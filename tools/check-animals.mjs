// Animals, at the game's real step: homes and tracks agree, hunting is hard but possible, thieves come and are held off, and a moose hurts but never kills.
// node tools/check-animals.mjs [part ...]   parts: land hunt clean thieves moose save speed
import { Game } from '../src/game.js'; import { menuFor, itemMenu, makeEntries } from '../src/actions.js'; import { home, hareUse, clear, sees, SORTS, smell, track, moveBeasts } from '../src/animals.js'; import { beastMenu, readTrack, huntNow } from '../src/hunt.js'; import { sign } from '../src/traps.js'; import { newFire } from '../src/fire.js'; import { CHUNK } from '../src/world.js';
const want = process.argv.slice(2), on = k => !want.length || want.includes(k); let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const hit = g => (g.body.hurts || []).some(q => q.kind === 'bruise');
const S = 1 / 60, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), kit = ['axe', 'ferro', 'tarp'];
const well = g => Object.assign(g.body, { core: 37, quick: 1500, gut: 300, thirst: 0.2, tired: 10, mood: 60, breath: 100, numb: 0, germs: 0, sick: 0, shiver: 0 });
const fine = g => { const at = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...at(t), rain: 0, snow: 0, wind: 2.5, cloud: 0.3, temp: 52 }); };
const all = (g, e) => { g.order(e); let i = 0; while ((g.current || g.queue.length) && i++ < 60 * 400 && !g.over) g.update(S); };
const line = (m, re) => m && m.entries.find(e => re.test(e.label));

if (on('land')) {
  const g = new Game({ seed: 7, kit }), n = { hare: 0, squirrel: 0, grouse: 0 }, X = Math.floor(g.p.x / CHUNK), Z = Math.floor(g.p.z / CHUNK), hs = [];
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (const k in n) { const h = home(g, k, X + i, Z + j); if (h) { n[k]++; if (k === 'hare') hs.push(h); } }
  const h2 = new Game({ seed: 7, kit }); ok(hs.every(h => { const o = home(h2, 'hare', Math.floor(h.x / CHUNK), Math.floor(h.z / CHUNK)); return o && o.x === h.x; }), `homes follow from the seed: ${JSON.stringify(n)} in 17 hectares`);
  const tally = [0, 0, 0]; let truth = 0; for (let i = 0; i < 2500; i++) { const x = g.p.x + (Math.random() - 0.5) * 380, z = g.p.z + (Math.random() - 0.5) * 380; if (g.world.bank(x, z) < 1) continue; const s = sign(g, x, z); tally[s]++; if (s === 2 && hs.some(h => Math.hypot(h.x - x, h.z - z) < 20)) truth++; }
  ok(truth > tally[2] * 0.8 && tally[2] > 20, `snare signs: none ${tally[0]}, some ${tally[1]}, fresh ${tally[2]}, and hares really live at ${truth} of the fresh ones`);
  const h = hs[0], best = sign(g, h.x, h.z); g.beasts.gone = { [h.id]: 1e9 }; ok(hareUse(g, h.x, h.z) < 0.2 || hs.some(o => o !== h && far(o, h) < 20), `trapped out, the sign goes from ${best} to ${sign(g, h.x, h.z)}`);
  g.p.x = h.x + 8; g.p.z = h.z; g.beasts.gone = {}; fine(g); for (let i = 0; i < 120; i++) g.update(S);
  const T = g.beasts.tracks, q = T.find(q => SORTS[q[0]] === 'hare'); ok(q && T.length > 8, `${T.length} prints around his feet`);
  if (q) { g.body.skills.hunt = 1; const a = readTrack(g, q); g.body.skills.hunt = 6; console.log('    new to it:', a, '\n    practised:', readTrack(g, q)); const c0 = clear(g, q); g.t += 2 * 1440; const c1 = clear(g, q); g.beasts.wash += 1.5; ok(c1 < c0 * 0.5 && clear(g, q) < c1 * 0.4, `two days fade a print from ${c0.toFixed(2)} to ${c1.toFixed(2)}, rain takes it to ${clear(g, q).toFixed(2)}`); g.season.snow = 0.1; const fresh = [0, g.p.x, g.p.z, 0, g.t, g.beasts.wash, 1, 0]; ok(clear(g, fresh) > 0.95, 'a print in snow is sharp'); }
}

// Someone who hunts from dawn to dusk through the menus: looks for tracks, follows them, gets close, shoots, goes after what he hit.
function hunter(seed, tool, days, slow = true) {
  const g = new Game({ seed, kit: ['axe', 'ferro', ...(tool === 'bow' ? ['bow'] : tool === 'sling' ? ['slingshot'] : ['tarp'])] }), got = {}, start = { ...g.p }, n = { search: 0, found: 0, close: 0, near: 0, shot: 0, hit: 0 }, re = { stone: /Throw a stone/, sling: /slingshot/, bow: /arrow/, spear: /spear/ }[tool]; fine(g); g.t = 7 * 60;
  const said = []; g.on((t, d) => { if (t === 'say') { said.push(d.text); if (process.env.SHOW) console.log('     ', `D${g.day} ${g.hour.toFixed(1)}`, d.text); } if (t === 'shot') { n.shot++; if (d.hit) n.hit++; } });
  const run = e => { g.order(e); let i = 0; while ((g.current || g.queue.length) && i++ < 60 * 300) { g.update(S); if (i % 600 === 0) well(g); } if (i > 17000) console.log('    never ended:', e.label); };
  for (let day = 0; day < days; day++) {
    const end = g.t + 12.5 * 60; g.beasts.looked = [];
    while (g.t < end) {
      well(g); const give = { stone: ['stone', 2], sling: ['pebble', 6], bow: ['arrow', 2], spear: ['spear', 1] }[tool]; if (!g.has(give[0])) g.give(...give);
      const l = huntNow(g), h = g.beasts.hunt; let e = l.find(q => re.test(q.label)) || l.find(q => (slow ? /slowly/ : /quickly/).test(q.label)) || l.find(q => q.trail);
      if (e) { const was = h.close; run(e); if (!was && g.beasts.hunt && g.beasts.hunt.close) n.close++; if (/Get closer/.test(e.label) && g.beasts.hunt && g.beasts.hunt.close) n.near++; for (let i = 0; i < 200; i++) g.update(S); }
      else { const k = Math.random() * 6.3, d = 16 + Math.random() * 14, home = far(g.p, start) > 220 ? Math.atan2(start.x - g.p.x, start.z - g.p.z) + (Math.random() - 0.5) * 2.6 : k, at = { x: g.p.x + Math.sin(home) * d, z: g.p.z + Math.cos(home) * d }; if (g.world.bank(at.x, at.z) < 0.6) continue; const m = menuFor(g, at, [], []).flatMap(m => m.entries).find(q => q.label === 'Look for tracks'); if (!m) { console.log('no line'); break; } n.search++; run(m); if (g.beasts.hunt) n.found++; }
      for (const t of g.things.filter(t => t.type === 'pile')) for (const s of t.items) if (['hare', 'squirrel', 'grouse'].includes(s.id)) { got[s.id] = (got[s.id] || 0) + s.n; s.n = 0; } g.things = g.things.filter(t => t.type !== 'pile'); g.pack = g.pack.filter(s => s.n > 0); if (g.things.some(t => t.type === 'carcass')) got.moose = 1;
    }
    g.beasts.hunt = null; g.t += 11.5 * 60; g.updateEnv(0);
  }
  console.log(`    ${tool}${slow ? '' : ', in a hurry'}, seed ${seed}: ${JSON.stringify(n)} ${JSON.stringify(got)} in ${days} days, skill ${g.body.skills.hunt.toFixed(1)}, ${Math.round(said.length / days)} thoughts a day`);
  return { kills: Object.values(got).reduce((a, b) => a + b, 0) / days, ...n };
}
if (on('hunt')) {
  const mean = (tool, seeds, days, slow) => { const l = seeds.map(q => hunter(q, tool, days, slow)), k = l.reduce((s, r) => s + r.kills, 0) / l.length; return Object.assign(l.reduce((s, r) => { for (const q in r) s[q] = (s[q] || 0) + r[q]; return s; }, {}), { kills: k }); };
  const st = mean('stone', [7, 12], 2), sl = mean('sling', [7, 12], 2), bo = mean('bow', [7, 12], 2), sp = mean('spear', [7, 12], 2), hu = mean('bow', [7, 12], 2, false), pc = (a, b) => `${Math.round(100 * a / b)}%`;
  console.log(`    small animals a day, hunting from dawn to dusk: stones ${st.kills.toFixed(1)}, slingshot ${sl.kills.toFixed(1)}, bow ${bo.kills.toFixed(1)}, spear ${sp.kills.toFixed(1)}, bow in a hurry ${hu.kills.toFixed(1)}`);
  console.log(`    with the bow: tracks found ${pc(bo.found, bo.search)}, followed to the animal ${pc(bo.close, bo.found)}, hit ${pc(bo.hit, bo.shot)}`);
  ok(bo.kills > 0.5 && bo.kills <= 3 && st.kills <= bo.kills && st.kills + sl.kills > 0, 'worth a day, not a living');
}

if (on('clean')) {
  const g = new Game({ seed: 7, kit }); fine(g); g.give('hare', 1); g.give('grouse', 1); all(g, line(itemMenu(g, g.stack('hare')), /Clean the kill/)); all(g, line(itemMenu(g, g.stack('grouse')), /Clean the kill/));
  ok(g.count('meat') === 5 && g.has('hide') && g.has('sinew') && g.has('bone') && g.things.some(t => t.type === 'pile' && t.items.some(i => i.id === 'guts')), 'one job gives meat, hide, bone and sinew, and leaves the guts on the ground'); ok((g.beasts.spots || []).length >= 1, 'and the place smells of it');
  const make = re => { const e = makeEntries(g).find(e => re.test(e.label)); if (!e || e.why) return e ? e.why : 'missing'; all(g, e); return null; };
  g.give('bone', 2); g.give('sinew', 5); g.give('fat', 1); g.give('pole', 1); g.give('sticks', 1);
  console.log('   ', [/Scrape/, /Bone hooks/, /needles/, /Sinew cord/, /Arrows/, /spear/].map(r => make(r) || 'made').join(', ')); ok(g.has('hooks') && g.has('sewing') && g.has('cord') && g.has('spear') && g.count('arrow') === 2, 'hooks, needles, cord, arrows and a spear');
  ok(/dry first/.test(make(/soft/)), 'a wet hide cannot be worked'); let h = 0; while (g.stack('scraped').wet > 0.25 && h < 60) { for (let i = 0; i < 60; i++) g.simulate(1, 1.2); h++; well(g); } console.log(`    dry after ${h} hours`); ok(!make(/soft/) && g.has('leather'), 'dry, it comes out soft');
}

if (on('thieves')) {
  const night = (fire, asleep) => { let lost = 0, had = 0, visits = 0; for (let n = 0; n < 30; n++) { const g = new Game({ seed: 7 + n % 3, kit }); fine(g); g.t = 22.5 * 60; const x = g.p.x + 5, z = g.p.z; g.drop('meat', 6, 0, undefined, x, z); g.drop('guts', 1, 0, undefined, x, z); if (fire) g.addThing({ type: 'fire', x: x + 2, z, fire: { ...newFire(), everLit: true } }); g.lieDown({ type: 'ground', x: g.p.x, z: g.p.z }); g.sleep({}); g.sleptFrom = g.t; for (let i = 0; i < 60 * 8 * 12; i++) { const f = g.things.find(t => t.type === 'fire'); if (f) f.fire.heat = 5; if (!g.asleep) { g.lying = true; g.asleep = asleep; g.sleptFrom = g.t; } g.simulate(1 / 12, 1); if (i % 6 === 0) moveBeasts(g, 0.1); if (i % 720 === 0) well(g); } const left = g.things.filter(t => t.items).reduce((s, t) => s + t.items.reduce((k, i) => k + (['meat', 'guts'].includes(i.id) ? i.n : 0), 0), 0); had += 7; lost += 7 - left; if (left < 7) visits++; } return { visits: visits / 30, lost: lost / had }; };
  const bare = night(false, true), warm = night(true, true); console.log(`    six pieces of meat and guts left out all night: robbed ${Math.round(bare.visits * 100)}% of nights, ${Math.round(bare.lost * 100)}% of it gone. Beside a fire: ${Math.round(warm.visits * 100)}%, ${Math.round(warm.lost * 100)}%`);
  ok(bare.visits > 0.15 && bare.visits < 0.8 && bare.lost < 0.4, 'thieves come, and never take it all'); ok(warm.visits < bare.visits * 0.7, 'a fire keeps most of them off');
  // Awake: a fox walks in, and leaves when shouted at.
  const g = new Game({ seed: 7, kit }); fine(g); g.t = 21 * 60; g.updateEnv(0); const said = []; g.on((t, d) => t === 'say' && said.push(d.text)); g.drop('meat', 6, 0, undefined, g.p.x + 14, g.p.z); const pile = g.things.find(t => t.type === 'pile'), a = { id: 900, kind: 'fox', x: pile.x + 20, z: pile.z, dir: 0, up: 0, state: 'come', after: pile.id, alarm: 0, gone: 0, wait: 0 }; g.beasts.list.push(a); g.lying = false; g.body.fear = 0;
  let i = 0; for (; i < 60 * 60 && g.beasts.list.includes(a) && a.state !== 'flee'; i++) g.update(S); ok(a.state === 'flee' && pile.items.reduce((s, q) => s + q.n, 0) <= 6, `a fox came to the pile in ${(i / 60).toFixed(0)} s and took ${6 - pile.items.reduce((s, q) => s + (q.id === 'meat' ? q.n : 0), 0)}`); ok(g.beasts.tracks.some(q => SORTS[q[0]] === 'fox'), 'and left its tracks'); console.log('   ', said.slice(-2).join(' / '));
}

if (on('moose')) {
  const g = new Game({ seed: 7, kit: ['axe', 'ferro', 'bow'] }); fine(g); let first = 0, n = 0, heard = 0, close = 0; g.on((t, d) => { if (t === 'beast' && d.what === 'moose') heard++; });
  for (let d = 0; d < 60; d++) { for (let i = 0; i < 1440 * 2; i++) { g.t += 0.5; if (i % 60 === 0) g.updateEnv(0); const was = g.beasts.moose; const s = g.beasts; (globalThis.step ||= (await import('../src/animals.js')).stepBeasts)(g, 0.5); if (!was && s.moose) { n++; first ||= g.day; } if (s.moose && far(s.moose, g.p) < 60 && g.hour > 18.5 && g.hour < 22.5) close++; } }
  ok(n >= 1 && n <= 6, `in sixty days ${n} moose came, the first on day ${first}. Heard ${heard} times, near at dusk ${Math.round(close / 120)} hours`);
  const h = new Game({ seed: 7, kit: ['axe', 'ferro', 'bow'] }); fine(h); h.t = 5 * 1440 + 15 * 60; h.updateEnv(0); const said = []; h.on((t, d) => t === 'say' && said.push(d.text)); const w = h.world; let sp = null; for (let r = 5; r < 90 && !sp; r += 3) for (let a = 0; a < 6.3; a += 0.3) { const x = h.p.x + Math.sin(a) * r, z = h.p.z + Math.cos(a) * r; if (w.bank(x, z) > 3 && w.bank(x, z) < 8) { sp = { x, z }; break; } }
  h.p.x = sp.x; h.p.z = sp.z; h.beasts.moose = { id: 77, x: sp.x + 16, z: sp.z, since: h.t - 2000, ends: h.t + 4000, wound: 0, blood: 1, next: h.t + 9999 }; h.update(S); const M = () => h.beasts.list.find(a => a.kind === 'moose'); ok(M(), 'a moose by the water');
  // Crowd it: walk straight up.
  let warned = 0, charged = 0; for (let i = 0; i < 60 * 40 && M() && !hit(h); i++) { const a = M(), d = far(a, h.p); h.input = d > 5 ? { x: (a.x - h.p.x) / d, z: (a.z - h.p.z) / d } : { x: 0, z: 0 }; h.update(S); if (a.state === 'warn') warned++; if (a.state === 'charge') charged++; } h.input = { x: 0, z: 0 };
  ok(warned > 120 && (charged || hit(h)), `crowded, it warns for ${(warned / 60).toFixed(1)} s, then comes. ${hit(h) ? 'He has a cracked rib' : 'It missed him'}`); ok(!h.over, 'and he lives'); console.log('   ', said.slice(-4).join(' / '));
  // Hunt it, as anyone would: find where it walked, follow, get close, shoot, follow the blood.
  const tally = { found: 0, close: 0, shots: 0, hits: 0, down: 0, hurt: 0, hours: 0 }, N = 24;
  for (let n = 0; n < N; n++) {
    const h = new Game({ seed: 7, kit: ['axe', 'ferro', 'bow'] }); fine(h); h.t = 6 * 1440 + 7 * 60; h.updateEnv(0); h.p.x = sp.x; h.p.z = sp.z; h.body.skills.hunt = 2.5; const w = Math.random() * 6.3; let at = null; for (let k = 0; k < 40 && !at; k++) { const a = w + k * 0.4, q = { x: sp.x + Math.sin(a) * 90, z: sp.z + Math.cos(a) * 90 }; if (h.world.bank(q.x, q.z) > 1 && h.world.bank(q.x, q.z) < 25) at = q; } if (!at) continue;
    h.beasts.moose = { id: 90, ...at, since: h.t - 2000, ends: h.t + 6000, wound: 0, blood: 1, next: h.t + 9999 }; track(h, { kind: 'moose', id: 90 }, 0, h.t - 200, h.p.x + 1, h.p.z, 0); h.on((t, d) => { if (t === 'shot') { tally.shots++; if (d.hit) tally.hits++; } if (process.env.SHOW && t === 'say') console.log('     ', h.hour.toFixed(1), d.text); });
    const go = e => { h.order(e); let i = 0; while (h.current && i++ < 20000) h.update(S); }; tally.found++; go(line(beastMenu(h, h.beasts.tracks.at(-1)), /Follow/)); const t0 = h.t; let c = false, b = false; h.give('arrow', 4);
    for (let k = 0; k < 80 && h.beasts.hunt && !h.things.some(t => t.type === 'carcass'); k++) { well(h); const l = huntNow(h), e = l.find(q => /arrow/.test(q.label)) || l.find(q => /slowly/.test(q.label)) || l.find(q => q.trail); if (h.beasts.hunt.close) c = true; if (e) go(e); for (let i = 0; i < 240; i++) h.update(S); if (hit(h)) b = true; h.body.hurts = []; }
    for (let i = 0; i < 6000 && h.beasts.moose && h.beasts.moose.wound; i++) h.update(0.25); if (h.things.some(t => t.type === 'carcass')) tally.down++; if (c) tally.close++; if (b) tally.hurt++; tally.hours += (h.t - t0) / 60 / N; if (h.over) { console.log('HE DIED'); bad++; }
  }
  console.log('    one moose, hunted with a bow and eight arrows:', JSON.stringify(tally)); ok(tally.down > 0 && tally.down < N * 0.6, 'it can be done, and mostly it gets away');
  const m = new Game({ seed: 7, kit }); fine(m); const k = m.addThing({ type: 'carcass', kind: 'moose', x: m.p.x + 2, z: m.p.z, rot: 0, left: 8, meat: 60 }); const j = line(menuFor(m, k, [], [k])[0], /Clean the kill/); const from = m.t; for (let i = 0; i < 12 && !k.gone; i++) { well(m); m.order(line(menuFor(m, k, [], [k])[0], /Clean the kill/)); let q = 0; while (m.current && q++ < 20000) { m.update(S); if (q % 100 === 0) well(m); } }
  const lb = m.things.filter(t => t.type === 'pile').reduce((s, t) => s + m.weigh(t.items), 0); ok(k.gone && lb > 180, `cleaned in ${((m.t - from) / 60).toFixed(1)} hours, ${lb.toFixed(0)} lb on the ground`); ok(smell(m, m.things.find(t => t.type === 'pile' && t.items.some(i => i.id === 'meat'))) > 30, 'and every nose for miles can tell');
}

if (on('save')) { const g = new Game({ seed: 7, kit }); fine(g); for (let i = 0; i < 600; i++) g.update(S); const s = g.serialize(); console.log(`    ${g.beasts.list.length} alive near him, ${g.beasts.tracks.length} prints, ${Math.round(JSON.stringify(s.state.beasts).length / 1024)} KB`); const h = new Game({ save: s }); for (let i = 0; i < 300; i++) h.update(S); ok(h.beasts.tracks.length >= g.beasts.tracks.length * 0.9, 'saved and loaded'); delete s.state.beasts; delete s.state.body.skills.hunt; const o = new Game({ save: s }); for (let i = 0; i < 300; i++) o.update(S); ok(o.body.skills.hunt === 1 && o.beasts.tracks.length > 0, 'an old save wakes up with animals in it'); }
if (on('speed')) { const g = new Game({ seed: 7, kit }); fine(g); let worst = 0, sum = 0, most = 0, n = 0; g.input = { x: 0.7, z: 0.7 }; for (let i = 0; i < 6000; i++) { g.update(S); const t0 = performance.now(); moveBeasts(g, 0); const t = performance.now() - t0; sum += t; n++; worst = Math.max(worst, t); most = Math.max(most, g.beasts.list.length); } ok(sum / n < 0.5 && most <= 8, `${(sum / n).toFixed(3)} ms a frame on average, worst ${worst.toFixed(1)} ms, at most ${most} animals`); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
