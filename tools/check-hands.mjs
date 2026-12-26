// Repeated hand work carries on until done, full or stopped; the fire menu leads with the next step; the journal keeps; old saves load.
import { Game } from '../src/game.js'; import { menuFor } from '../src/actions.js'; import { nightWords, pages, story } from '../src/journal.js'; import { newFire, isLit } from '../src/fire.js';
import { KITS, cleanKit } from '../src/kits.js'; import { ITEMS, POINTS } from '../src/items.js'; import { icon } from '../src/icons.js'; import { WHERE, RECIPES } from '../src/recipes.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const g = new Game({ seed: 7, kit: ['ferro', 'knife'] }), DT = 1 / 60, said = []; g.on((t, d) => t === 'say' && said.push(d.text));
for (const d of [0, 1, 2]) g.weather.day(d).spells = [];
const idle = () => { let i = 0; while ((g.current || g.queue.length) && i++ < 60000) g.update(DT); return i; };
const at = { x: g.p.x + 1.2, z: g.p.z + 1 }, line = (label, things = []) => menuFor(g, at, [], things).flatMap(m => m.entries).find(e => !e.in?.startsWith('Just') && e.label.startsWith(label) && !e.why);
g.order(line('Rake up')); let n = 0; while (g.count('debris') < 5 && n++ < 60000) g.update(DT); g.stop(); ok(g.count('debris') === 6 && !g.current, `raking goes on, and stops when told: ${g.count('debris')}`);
g.order(line('Rake up')); idle(); ok(g.full === true || g.count('debris') > 12, `raking ends when full: ${g.count('debris')}`);
for (const s of g.goods()) if (s.id === 'debris') s.n = 0; g.tidy(); g.things = g.things.filter(t => t.type !== 'pile');
const grass = (() => { for (let r = 1; r < 40; r += 2) for (let a = 0; a < 6; a += .5) { const p = { x: g.p.x + Math.sin(a) * r, z: g.p.z + Math.cos(a) * r }, e = menuFor(g, p, [], []).at(-1).entries.find(e => /dry grass/.test(e.label) && !e.why); if (e) return e; } })();
g.order(grass); idle(); ok(g.count('grass') === 10, `grass until the patch is picked over: ${g.count('grass')}`);
const t = g.addThing({ type: 'fire', x: at.x, z: at.z, fire: newFire() }), f = t.fire, menu = () => menuFor(g, at, [], [t])[0];
g.p.x = at.x + 1; g.p.z = at.z; g.take('grass', 10); g._cover = null; ok(/birch/.test(menu().note), `with no tinder the fire says so: ${menu().note}`);
g.give('bark', 6, .05); g.give('twigs', 6, .05); g.give('sticks', 8, .05); g.give('split', 6, .05);
ok(menu().entries[0].label === 'Lay birch bark (6)', `first: ${menu().entries[0].label}`); g.order(menu().entries.find(e => e.in === 'Just one' && /bark/.test(e.label))); idle(); ok(f.pieces.length === 1 && g.count('bark') === 5, `just one laid, and one fewer to lay: ${g.count('bark')}`);
ok(menu().entries[0].label === 'Lay twigs (6)', `then: ${menu().entries[0].label}`); g.order(menu().entries[0]); idle(); ok(f.pieces.filter(p => p.cls === 'twigs').length === 3 && g.count('twigs') === 3, `laid until there is enough, and the rest is still his: ${f.pieces.length}`);
ok(/^Strike/.test(menu().entries[0].label), `then: ${menu().entries[0].label}`); let k = 0; while (!isLit(f) && k++ < 20) { g.order(menu().entries.find(e => /^Strike/.test(e.label))); idle(); if (!f.pieces.some(p => p.cls === 'tinder')) f.pieces.push({ cls: 'tinder', wet: .05, left: 1, warm: 0 }); }
for (let i = 0; i < 900; i++) g.update(DT); console.log('     lit, heat', f.heat.toFixed(1), '| leads with', menu().entries[0].label);
f.stones = 4; f.stoneHeat = 0; f.heat = 8; f.coals = 5; f.pieces = [1, 2, 3].map(() => ({ cls: 'split', wet: .05, left: 1, lit: true, warm: 1 })); said.length = 0; for (let i = 0; i < 60 * 150 && !said.some(s => /stones|ticking/.test(s)); i++) g.update(DT); ok(said.some(s => /stones|ticking/.test(s)), 'a thought when the stones are hot: ' + said.at(-1)); const once = said.filter(s => /stones/.test(s)).length; for (let i = 0; i < 1200; i++) g.update(DT); ok(said.filter(s => /stones/.test(s)).length === once, 'said once');
const save = g.serialize(); ok(JSON.stringify(save.state.journal).length < 600, `a day of journal is ${JSON.stringify(save.state.journal).length} letters`); const again = new Game({ save: JSON.parse(JSON.stringify(save)) }); ok(JSON.stringify(pages(again)) === JSON.stringify(pages(new Game({ save }))), 'the journal comes back');
delete save.state.journal; const old = new Game({ save }); old.update(DT); ok(pages(old)[0].parts.length > 0 && story(old).length === 1, 'a save from before the journal loads and keeps its firsts'); ok(nightWords(undefined).length === 0, 'no night, no claims');
ok(KITS.every(([, ids]) => ids.slice(0, 3).every(k => cleanKit(ids, POINTS[0]).includes(k)) && POINTS.every(n => n - cleanKit(ids, n).reduce((s, k) => s + ITEMS[k].gear, 0) <= 1)), 'every kit uses the points, few or many'); ok(Object.keys(ITEMS).every(k => k === 'stone' || icon(k) !== icon('stone')), 'every item has its own picture');
ok(RECIPES.flatMap(r => Object.keys({ ...r.needs, ...r.later })).every(k => WHERE[k]), 'every material says where it is found');
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
