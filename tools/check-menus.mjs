// Nothing is out of reach: every recipe is in the Make menu, only what can really be finished is on top, and the ground keeps a short list. node tools/check-menus.mjs
import { Game } from '../src/game.js';
import { ITEMS } from '../src/items.js';
import { menuFor, selfMenu } from '../src/actions.js';
import { makeMenu } from '../src/making.js';
import { RECIPES, GROUPS, standing, find } from '../src/recipes.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const start = (kit = ['axe', 'knife', 'ferro', 'tarp', 'pot']) => new Game({ seed: 7, kit });
const lay = (g, o) => { for (const id in o) g.drop(id, o[id], 0.05, undefined, g.p.x + 0.4, g.p.z + 0.4); };
const under = m => m.rows.flatMap(q => q.sub || []), top = m => m.rows.filter(q => !q.sub && !q.text), name = q => q.recipe.name;
const ground = g => menuFor(g, { x: g.p.x + 3, z: g.p.z }, [], [], true).find(m => m.title === 'Ground').entries;

ok(RECIPES.every(r => GROUPS.includes(r.group)) && GROUPS.every(k => RECIPES.some(r => r.group === k)), `${RECIPES.length} recipes in ${GROUPS.length} kinds`);
{ const g = start(), m = makeMenu(g), has = new Set(under(m).map(q => q.recipe)), lost = RECIPES.filter(r => !has.has(r));
  ok(!lost.length, 'day one: every recipe is one click from Make ' + lost.map(r => r.name)); ok(RECIPES.every(r => m.search(r.name).some(q => q.recipe === r)), 'and the search box finds each by its name');
  const now = top(m).map(name); console.log('     on top:', now.join(', ')); ok(now.includes('Tarp shelter') && !now.some(n => /cabin|wigwam|shed|wall|roof|house|cache/i.test(n)), 'nothing on top that cannot be finished'); ok(m.rows.length <= 16, `${m.rows.length} lines`);
  ok(/log length × 52/.test(under(m).find(q => name(q) === 'Log cabin').still), 'the cabin says what it still takes'); }
// With a camp full of everything, whatever can be made by hand is still in there.
{ const g = start(); lay(g, Object.fromEntries(Object.keys(ITEMS).filter(id => !ITEMS[id].gear && !ITEMS[id].holds && !['gbody', 'gtop', 'gneck', 'gstrings', 'guitar', 'gblank', 'weave'].includes(id)).map(id => [id, 60])));
  const m = makeMenu(g), jobs = new Set(under(m).filter(q => q.job).map(q => q.job.label)), lost = selfMenu(g).entries.filter(e => e.in === 'Make' && !e.why && !jobs.has(e.label)); ok(!lost.length, 'a rich camp: no job is lost ' + lost.map(e => e.label));
  const now = standing(g).filter(q => q.ready); ok(now.some(q => q.r.name === 'Log cabin'), `${now.length} can be finished, the cabin too`); ok(top(m).length === 7 && m.rows.some(q => /^More/.test(q.label)), 'seven on top, the rest behind one line'); ok([...top(m), ...m.rows.find(q => /^More/.test(q.label)).sub].length === now.length, 'none left out'); }
{ const g = start(['axe', 'ferro']), is = n => standing(g).find(q => q.r.name === n); lay(g, { boughs: 3 }); ok(!is('Bough bed').ready && is('Bough bed').short[0][1] === 1, 'three boughs start a bed of four but do not finish it'); lay(g, { boughs: 1 }); ok(is('Bough bed').ready, 'a fourth does');
  lay(g, { pole: 1, thinlog: 4 }); ok(is('Log wall').ready, 'thin logs do for a wall'); lay(g, { pole: 4, sticks: 4 }); ok(!is('A-frame').ready, 'no cover, no A-frame'); lay(g, { debris: 10 }); ok(is('A-frame').ready, 'moss covers one as well as boughs'); }
{ const g = start(); ok(/deep snow/.test(standing(g).find(q => q.r.name === 'Snow hut').why), 'no snow hut in August'); }
for (const [w, n] of [['spoons', 'Wooden spoon'], ['house', 'Smokehouse'], ['willow', 'Bark cord'], ['trap', 'Snare']]) ok(find(w).some(r => r.name === n), `"${w}" finds ${n}`); ok(!find('xyzzy').length && !find('  ').length, 'nonsense finds nothing');
{ const g = start(), e = ground(g), lines = [...new Set(e.map(q => q.in || q.label))]; console.log('     ground:', lines.join(', ')); ok(lines.length <= 9, `the ground has ${lines.length} lines`); const most = Math.max(...lines.map(k => e.filter(q => q.in === k).length)); ok(most <= 12, `and no more than ${most} behind any of them`); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
