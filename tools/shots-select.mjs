// The line around the thing under the mouse, on animals and one of every built thing: node tools/shots-select.mjs <out folder> [names...] (WINTER=1 for snow and bare branches)
// Fails if something with a shape gets no line, or bare ground, tracks or water get one.
import { page, done, start } from './ui.mjs';
const [out, ...want] = process.argv.slice(2), winter = process.env.WINTER; let bad = 0; const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text().slice(0, 300)));
await start('7');
await page.evaluate(async winter => {
  const g = game, w = g.world, real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), rain: 0, snow: 0, wind: 1, cloud: .1 }); g.t = 13 * 60; g.p.dir = .8; view.zoom = view.zoomTo = 16;
  for (let r = 0; r < 110; r += 2) { let hit; for (let a = 0; a < 6.3 && !hit; a += .2) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r, b = w.bank(x, z); if (b > 9 && b < 14 && w.open(x, z) > .25) hit = [x, z]; } if (hit) { [g.p.x, g.p.z] = hit; g._cover = null; break; } }
  window.beast = kind => { const x = g.p.x + 3, z = g.p.z + 3, a = { id: g.beasts.next++, kind, x, z, dir: 2.4, up: 0, state: 'still', speed: 0, alarm: 0, gone: 0, wait: 9e9, spotted: true, home: 'x', home0: { x, z }, held: 1e9 }; g.beasts.list = [a]; g.update = () => {}; return a; };                      // held still, or it walks off
  view.focus.y = -99; if (winter) { g.updateEnv(0); g.update = () => {}; Object.assign(g.season, { snow: .38, leaves: 0, bloom: 0, berries: 0, ice: .2, frost: 0 }); view.snowShown = undefined; view.year = null; } await frames(8);
}, !!winter);
const x = 'game.p.x+3', z = 'game.p.z+3', S = {
  hare: "beast('hare')", grouse: "beast('grouse')", moose: "beast('moose')",
  fire: `game.addThing({type:'fire',x:${x},z:${z},fire:{pieces:[],coals:0,heat:0,smoke:0,wind:0,banked:false,stones:0,stoneHeat:0,everLit:false}})`,
  hut: `game.addThing({type:'hut',x:${x},z:${z},rot:.9,ribs:3,lattice:2,debris:8,bed:3,bedWet:0,door:0,debrisWet:0})`,
  sticks: `game.addThing({type:'pile',x:${x},z:${z},items:[{id:'sticks',n:6,wet:.1}]})`, mixed: `game.addThing({type:'pile',x:${x},z:${z},items:[{id:'round',n:2,wet:.1},{id:'boughs',n:1,wet:.1}]})`,
  ground: '', bush: "near('blueberry')[0]", tree: "near('spruce')[0]", birch: "near('birch')[0]", rock: "near('rock')[0]", log: "near('log')[0]",
};
for (const n in S) {
  if (want.length && !want.includes(n)) continue;
  const r = await page.evaluate(async ([n, make]) => {
    let o = make ? eval(make) : null; if (['bush', 'tree', 'birch', 'rock', 'log'].includes(n)) { game.p.x = o.x + 2; game.p.z = o.z + 2; game._cover = null; game.updateEnv(0); view.focus.y = -99; }
    for (let i = 0; i < 5; i++) { game.beasts.list.forEach(a => { a.spotted = true; }); await frames(12); } if (!o) o = { x: game.p.x + 1.5, z: game.p.z + 2.2 }; window.o = o; const s = view.toScreen(o.x, game.world.height(o.x, o.z) + ({ tree: .3, birch: .3, hut: .6, moose: 1.2, ground: 0 }[n] ?? .15), o.z); return [s.x, s.y];
  }, [n, S[n]]);
  await page.mouse.move(r[0] - 2, r[1]); await page.mouse.move(r[0], r[1]); await page.waitForTimeout(700); await page.evaluate(() => frames(12));
  const s = await page.evaluate(() => [document.getElementById('tag').textContent, document.getElementById('tag').hidden, view.select.seen, view.hover, view.spot.visible]);
  const good = n === 'ground' ? !s[2] && s[4] : s[2] > .9 && s[3] && !s[4]; if (!good) bad++; console.log(good ? 'ok  ' : 'FAILED', n, s.join(' | '));
  if (out) await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92, timeout: 60000 });
  if (!good) console.log('    ', JSON.stringify(await page.evaluate(() => ({ list: game.beasts.list.map(a => [a.kind, a.state, a.x - game.p.x, a.z - game.p.z]), shown: [...view.beasts.shown.values()].map(b => [b.a.kind, b.show.value]) }))));
  await page.evaluate(() => { game.beasts.list = []; if (o.home0) delete game.update; const i = game.things.indexOf(o); if (i >= 0) (game.removeThing ? game.removeThing(o) : game.things.splice(i, 1)); });
}
if (errors.length) { bad++; console.log('ERRORS', [...new Set(errors)].slice(0, 5).join('\n')); }
console.log(bad ? `${bad} FAILED` : 'all good'); await done(); process.exit(bad ? 1 : 0);
