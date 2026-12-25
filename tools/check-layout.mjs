// The building grid without a browser: things land on whole squares, stand side by side, and never overlap. node tools/check-layout.mjs
import { Game } from '../src/game.js'; import { DEFAULT_KIT } from '../src/items.js'; import { menuFor } from '../src/actions.js'; import { settle, layWhy, overlap, boxAt, QUARTER, CELL } from '../src/layout.js';
import { KINDS } from '../src/world.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const g = new Game({ seed: 7, kit: DEFAULT_KIT }); g.updateEnv(0);
let spot; for (let r = 0; r < 200 && !spot; r += 1) for (let a = 0; a < 6.3 && !spot; a += 0.3) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r; if (g.world.bank(x, z) > 8 && ![...g.world.near(x, z, 5.5)].some(o => KINDS[o.kind].solid)) spot = [x, z]; }
ok(spot, 'an open place'); [g.p.x, g.p.z] = spot; g._cover = null;
const build = (key, dx, dz, turn = 0) => {
  g.pack.length = 0;
  for (const [id, n] of [['round', 4], ['sticks', 3], ['pole', 2], ['boughs', 2], ['stone', 6], ['cord', 3]]) g.pack.push({ id, n, wet: 0.1, in: 'arms' });
  const at = settle(key, spot[0] + dx, spot[1] + dz, turn * QUARTER), e = menuFor(g, { ...at, key }, [], []).at(-1).entries.find(e => e.key === key); if (!e || e.why) return e ? e.why : 'no line';
  const n = g.things.length; e.done(); const t = g.things.find(t => t.x === at.x && t.z === at.z); return t || 'nothing there';
};
const whole = v => Math.abs(v / CELL * 2 - Math.round(v / CELL * 2)) < 1e-6, on = t => typeof t === 'object' && whole(t.x) && whole(t.z);
const fire = build('fire', 0, 0); ok(on(fire), 'fire on the grid');
const stack = build('stack', 1.75, 0); ok(on(stack) && stack.items.length, 'log stack beside it, with the wood I carried on it: ' + (stack.items ? stack.items.map(s => s.n + ' ' + s.id) : stack));
const bed = build('bed', -1.6, 0, 0), bed2 = build('raised', -2.95, 0, 0); ok(on(bed) && on(bed2), 'two beds side by side ' + [bed, bed2].filter(t => typeof t === 'string'));
ok(on(build('rack', 0, 2, 0)), 'rack behind the fire'); ok(on(build('seat', 0, -1.6)), 'seat'); const post = build('post', 3, 3), hut = build('hut', 0, -4, 1); ok(on(post), 'post ' + (post.type || post)); ok(on(hut), 'hut, turned ' + (hut.type || hut));
ok(/fire is in the way/.test(build('pit', 0.2, 0.2)), 'nothing goes on top of the fire'); ok(typeof build('bed', -1.2, 0.4) === 'string', 'nor over a bed');
const list = g.things.filter(t => ['fire', 'pile', 'bed', 'rack', 'stump', 'post', 'hut'].includes(t.type)), key = t => (t.stack ? 'stack' : t.type === 'stump' ? 'seat' : t.logs ? 'raised' : t.type);
ok(list.filter(t => t.type !== 'pile' || t.stack).every((a, i, L) => L.slice(i + 1).every(b => !overlap(boxAt(key(a), a), boxAt(key(b), b)))), 'nothing overlaps');
const n = stack.items.find(s => s.id === 'split')?.n || 0; g.drop('split', 4, 0.1, undefined, stack.x + 1.8, stack.z); ok((stack.items.find(s => s.id === 'split')?.n || 0) === n + 4, 'wood put down nearby goes on the stack');
for (const s of [...stack.items]) g.from = { x: stack.x, z: stack.z }, g.take(s.id, s.n); g.from = null; ok(g.things.includes(stack), 'an empty stack stays');
const free = settle('bed', 1.234, 5.678, 0.3, true); ok(free.x === 1.234 && free.rot === 0.3, 'off the grid it goes exactly there');
const straight = menuFor(g, { x: spot[0] + 3.13, z: spot[1] - 1.9 }, [], []).at(-1).entries.find(e => e.key === 'cairn'); g.give('stone', 5, 0); if (!straight.why) straight.done(); ok(straight.why || on(g.things.find(t => t.type === 'cairn')), 'straight from the menu it finds a square too ' + (straight.why || ''));
g.p.x = spot[0] - 3; g.p.z = spot[1] + 2; g.pack.length = 0; g.drop('sticks', 3, 0.1); const loose = g.things.find(t => t.type === 'pile' && !t.stack && t.items.some(s => s.id === 'sticks') && Math.hypot(t.x - g.p.x, t.z - g.p.z) < 2), tidy = loose && menuFor(g, { x: loose.x, z: loose.z }, [], [loose]).flatMap(m => m.entries).find(e => /Start a wood pile with/.test(e.label));
ok(loose && tidy && !tidy.why, 'sticks put down lie loose until a pile is started ' + (tidy ? tidy.why || '' : 'no line')); if (tidy && !tidy.why) { tidy.done(); ok(!g.things.includes(loose) && g.things.filter(t => t.stack).length === 2, 'then they are a neat pile'); }
{ g.drop('twigs', 2, 0.1, undefined, spot[0] + 1.5, spot[1] + 3.6); const t = g.things.find(t => t.items && t.items.some(s => s.id === 'twigs') && !t.stack), at = [t.x, t.z], bed = build('bed', 1.5, 3.6); ok(on(bed) && Math.hypot(t.x - at[0], t.z - at[1]) > 0.4, 'loose things are moved over, out of the way ' + (bed.type || bed)); }
{ const o = [...g.world.near(spot[0], spot[1], 60)].filter(o => ['dwarf', 'blueberry', 'litter'].includes(o.kind)).find(o => !layWhy(g, 'bed', settle('bed', o.x, o.z))); const s = settle('bed', o.x, o.z); g.p.x = o.x + 1.5; g.p.z = o.z; build('bed', s.x - spot[0], s.z - spot[1]); ok(o.gone, `a ${o.kind} under a new bed comes out first`); }
console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
