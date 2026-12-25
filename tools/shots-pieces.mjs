// Walls placed one at a time: node tools/shots-pieces.mjs [tarp place fire canvas low]. HOUR, ZOOM, SCALE, TURN (camera, quarter turns), OUT (/tmp/pieces).
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const want = process.argv.slice(2), out = process.env.OUT || '/tmp/pieces', hour = +(process.env.HOUR || 13.5); fs.mkdirSync(out, { recursive: true });
const kinds = want.length ? want : ['tarp', 'place', 'fire', 'canvas'];
for (let n = 0; n < kinds.length; n += 2) await Promise.all(kinds.slice(n, n + 2).map(async kind => {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('pageerror', e => console.log('[err]', e.stack)); page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.log('[c]', m.text().slice(0, 300)));
  await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 90000 });
  console.log(await page.evaluate(async ([kind, hour, ZOOM, TURN]) => {
    const R = await import('./src/rooms.js'), S = await import('./src/shelter.js'), W = await import('./src/walling.js'), w = g.world, p = g.p, real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: .15, rain: 0, snow: 0, wind: 4, from: 0.6 }); g.t = hour * 60;
    let x = Math.round(p.x), z = Math.round(p.z); for (const q of [...w.near(x, z, 7)]) w.change(q, { gone: true }); let said = [];
    const put = (a, b, turned, style, door, part) => { const t = W.fitPiece(g, W.pieceAt(g, a, b, turned), style, door), why = W.pieceWhy(g, t); if (why) return said.push(why); const m = W.setPiece(g, t); m.done = part ?? R.stepsOf(m).length; g.touch(m); return m; };
    const fire = (a, b) => g.addThing({ type: 'fire', x: a, z: b, fire: { pieces: [1, 2, 3].map(() => ({ cls: 'split', wet: .05, left: 1, lit: true, warm: 0 })), coals: 4, heat: 9, smoke: .4, wind: 0, banked: false, stones: 0, stoneHeat: 0, everLit: true } });
    if (kind === 'tarp' || kind === 'place') {
      const rot = 0.5, c = Math.cos(rot), s = Math.sin(rot), posts = [-1.7, 1.7].map(k => S.anchorOf(g.addThing({ type: 'post', x: x + s * k, z: z + c * k, firm: true }))), tarp = g.addThing({ ...S.between('tarp', ...posts), side: 0, bed: 0 }), u = [Math.sin(tarp.rot), Math.cos(tarp.rot)], v2 = S.across(tarp), P = (a, b) => [tarp.x + u[0] * a + v2.x * b, tarp.z + u[1] * a + v2.z * b];
      for (const a of [-1, 0, 1]) if (kind === 'tarp' || a < 1) put(...P(a, -1), tarp.rot + 1.6, 'stack'); if (kind === 'tarp') { for (const b of [-0.5, 0.5]) put(...P(-1.65, b), tarp.rot, 'pole'); put(...P(1.65, -0.5), tarp.rot, 'brush'); fire(...P(0.3, 2.1)); put(...P(0.3, 3.2), tarp.rot + 1.6, 'stack', false, 3); }
      [p.x, p.z] = P(1.6, 2.6); p.dir = 3.8;
      if (kind === 'place') { const el = document.createElement('div'), [a, b] = P(1, -1); document.body.append(el); el.id = 'tie'; el.className = 'tie'; const q = window.lay = new W.Walling(v, g, { style: 'stack' }, el, { x: a, z: b }); q.turned = tarp.rot + 1.6; q.look(); for (let i = 0; i < 12; i++) q.frame(.25); said.push(q.why || 'free', JSON.stringify(q.piece)); }
    }
    if (kind === 'fire') { fire(x, z); for (const a of [-1, 0, 1]) put(x + a, z - 1.1, 0, 'stack', false, a ? 3 : 4); p.x = x + .5; p.z = z + 1.5; p.dir = 3.3; }
    if (kind === 'low') { ['stack', 'stack', 'stack', 'stack'].forEach((s, i) => put(x - 1.5 + i, z, 0, s, false, i + 2)); put(x + 2.5, z, 0, 'pole'); put(x - 2.5, z, 0, 'brush'); p.x = x; p.z = z + 1.6; p.dir = 3.1; }
    if (kind === 'canvas') { const T = Math.PI / 2; for (let i = 0; i < 3; i++) { put(x + i + .5, z, 0, 'stack'); put(x + i + .5, z + 3, 0, i === 1 ? 'pole' : 'stack', i === 1); put(x, z + i + .5, T, 'stack'); put(x + 3, z + i + .5, T, 'stack'); } g._rooms = null; const r = R.rooms(g)[0]; if (!r) said.push('no room'); else { const q = g.addThing({ type: 'roof', skin: 'tarp', b: r.walls[0].b, style: 'stack', x: r.x, z: r.z, w: r.w, d: r.d, base: r.walls[0].base, rafters: 1, cover: 1, rot: 0 }); g.touch(q); } p.x = x + 1.5; p.z = z + 4.6; p.dir = 3.1; }
    g._cover = null; g.simulate(.01, 1); if (TURN) v.yaw += TURN * Math.PI / 2; v.focus.y = -99; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); v.zoom = v.zoomTo = +ZOOM; v.look = null; v.lookAt = -1e9; step(6, .25); if (window.lay) for (let i = 0; i < 3; i++) lay.frame(.25); step(1, .05); return kind + ': ' + said.join(' | ');
  }, [kind, hour, process.env.ZOOM || 11, +(process.env.TURN || 0)]));
  await page.screenshot({ path: `${out}/${kind}${hour > 19 ? '-night' : ''}${process.env.TURN || ''}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); await page.close();
}));
await done();
