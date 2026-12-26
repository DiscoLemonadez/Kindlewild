// Walls that run up against trees and boulders, and the sloped wall on a forked post: node tools/shots-join.mjs [tree rock both pole brush ghost frame ribs boughs moss mud worn inside plain]
// HOUR, ZOOM, SCALE, TURN (camera, eighths of a turn), OUT (/tmp/join), RAIN, BOUGHS (armfuls already cut from the tree), AT (where he stands: right,up)
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const want = process.argv.slice(2), out = process.env.OUT || '/tmp/join', hour = +(process.env.HOUR || 13.5); fs.mkdirSync(out, { recursive: true });
const kinds = want.length ? want : ['tree', 'rock', 'both', 'frame', 'boughs', 'moss', 'mud'];
for (let n = 0; n < kinds.length; n += 3) await Promise.all(kinds.slice(n, n + 3).map(async kind => {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('pageerror', e => console.log('[err]', e.stack)); page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.log('[c]', m.text().slice(0, 300)));
  await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 90000 });
  console.log(await page.evaluate(async ([kind, hour, ZOOM, TURN, RAIN, BOUGHS, AT]) => {
    const R = await import('./src/rooms.js'), S = await import('./src/shelter.js'), W = await import('./src/walling.js'), w = g.world, p = g.p, real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: RAIN ? .9 : .15, rain: RAIN, snow: 0, wind: 4, from: 0.6 }); g.t = hour * 60;
    let x = Math.round(p.x), z = Math.round(p.z); const like = {}; for (const q of w.near(x, z, 90)) like[q.kind] ||= { ...q }; for (const q of [...w.near(x, z, 11)]) if (q.kind !== 'litter') w.change(q, { gone: true }); const P = (r, u) => [x + (r - u) * .7071, z - (r + u) * .7071], T4 = Math.PI / 4; let said = [], num = 900;
    const plant = (kind, r, u, scale, variant = 0, rot = 0.7) => { const [X, Z] = P(r, u); const c = w.chunk(Math.floor(X / 32), Math.floor(Z / 32)), o = { ...like[kind], m: null, _y: null, fade: 0, id: `${c.cx},${c.cz}:${num++}`, kind, x: X, z: Z, scale, variant, rot, y: w.height(X, Z), left: {} }; c.objects.push(o); c.big = null; return o; };
    const put = (r, u, turned, style, part) => { const t = W.fitPiece(g, W.pieceAt(g, ...P(r, u), turned + T4), style), why = W.pieceWhy(g, t); if (why) return said.push(why); const m = W.setPiece(g, t); m.done = part ?? R.stepsOf(m).length; g.touch(m); said.push(`${(m.len || 1).toFixed(2)} ${(m.grip || []).map(q => (q ? 1 : 0)).join('')}`); return m; };
    [p.x, p.z] = P(+AT[0], +AT[1]); p.dir = 3.9;
    if (['tree', 'rock', 'both', 'pole', 'brush', 'ghost'].includes(kind)) {
      plant('spruce', -2.6, 0.6, 1, 0).left = { boughs: +BOUGHS }; plant('boulder', 3.6, 0.2, 1, 0); const style = { pole: 'pole', brush: 'brush' }[kind] || 'stack';
      if (kind === 'tree') for (const a of [.5, -.5, -1.7]) put(a, .3, 0, style); else if (kind === 'rock') for (const a of [.5, 1.7]) put(a, .3, 0, style); else if (kind !== 'ghost') for (const a of [-2, -1, 0, 1, 2]) put(a, .4, 0, style);
      if (kind === 'ghost') { put(0.5, .3, 0, style); const el = document.createElement('div'); document.body.append(el); el.id = 'tie'; const q = window.lay = new W.Walling(v, g, { style }, el, { x: P(1.7, .3)[0], z: P(1.7, .3)[1] }); q.turned = T4; q.look(); for (let i = 0; i < 12; i++) q.frame(.25); said.push(q.why || 'free', JSON.stringify(q.piece)); }
    } else {
      const T = plant('spruce', -1.7, .4, 1, 0), _ = (T.left = { boughs: +BOUGHS }), post = g.addThing({ type: 'post', fork: kind !== 'plain', x: P(1.6, 0)[0], z: P(1.6, 0)[1], firm: true }), n = { frame: 0, ribs: 2, boughs: 2, moss: 2, mud: 2, worn: 2, inside: 2, plain: 0 }[kind];
      const t = g.addThing({ ...S.between('leanto', S.anchorOf(T), S.anchorOf(post)), bed: kind === 'inside' ? 4 : 0, bedWet: 0, ribs: n, thatch: { boughs: 8, moss: 8, mud: 8, worn: 8, inside: 8 }[kind] || 0, thatchWet: 0, moss: { moss: 4, mud: 4, worn: 2, inside: 4 }[kind] || 0, mud: { mud: 4, worn: 2, inside: 4 }[kind] || 0 }); const V = S.across(t); if (n) t.side = V.x + V.z < 0 ? 1 : -1; if (S.faceFork) S.faceFork(g, t); g.touch(t); if (kind === 'inside') { [p.x, p.z] = P(0, .5); }
      const q = g.roofAt(t.x + V.x * .6 * (t.side || 1), t.z + V.z * .6 * (t.side || 1)); said.push(JSON.stringify([q.rain, q.wind, q.warm].map(n => +n.toFixed(3))));
    }
    g._cover = null; g.simulate(.01, 1); v.face(T4 + TURN * T4); v.focus.y = -99; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); v.zoom = v.zoomTo = +ZOOM; v.look = null; v.lookAt = -1e9; step(6, .25); if (window.lay) for (let i = 0; i < 3; i++) lay.frame(.25); step(1, .05); return kind + ': ' + said.join(' | ');
  }, [kind, hour, process.env.ZOOM || 11, +(process.env.TURN || 0), +(process.env.RAIN || 0), process.env.BOUGHS || 6, (process.env.AT || '.2,-1.9').split(',')]));
  await page.screenshot({ path: `${out}/${kind}${hour > 19 ? '-night' : ''}${process.env.TURN || ''}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); await page.close();
}));
await done();
