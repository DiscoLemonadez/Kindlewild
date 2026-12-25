// A tarp in wind and snow: node tools/shots-tarp.mjs [calm wind loose torn mended weighed logs snow knocked holes]. WALLS=1 stretches it over walls, SIDE=1 pegs one side down.
// HOUR, ZOOM, SCALE, TURN (camera, quarter turns), OUT (/tmp/tarp). MOVE=1 takes three pictures a moment apart.
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const want = process.argv.slice(2), out = process.env.OUT || '/tmp/tarp', E = process.env; fs.mkdirSync(out, { recursive: true });
const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(E.SCALE || 1) }); page.on('pageerror', e => console.log('[err]', e.stack)); page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.log('[c]', m.text().slice(0, 900)));
await page.goto(base + '/test.html?seed=7'); await page.waitForFunction('window.ready', null, { timeout: 90000 });
for (const kind of want.length ? want : ['calm', 'loose', 'torn', 'weighed', 'snow', 'holes']) {
  await page.evaluate(async ([kind, hour, ZOOM, TURN, walls, side]) => {
    const R = await import('./src/rooms.js'), S = await import('./src/shelter.js'), C = await import('./src/canvas.js'), w = g.world, p = g.p, first = !window.home; window.real ||= g.weather.at.bind(g.weather); const wind = /calm|snow|knocked|holes|mended/.test(kind) ? 2 : 14, cold = /snow|knocked/.test(kind);
    g.weather.at = t => ({ ...real(t), cloud: .15, rain: 0, snow: 0, wind, from: 0.6, coming: 0 }); g.t = Math.floor(g.t / 1440) * 1440 + hour * 60; window.home ||= { x: Math.round(p.x), z: Math.round(p.z) }; const { x, z } = home; if (first) for (const q of [...w.near(x, z, 7)]) w.change(q, { gone: true });
    for (const t of [...g.things]) g.removeThing(t); g._rooms = null; let t; const more = { loose: /loose|torn/.test(kind) ? 1 : 0, tear: kind === 'torn' ? 0.6 : 0, seam: kind === 'mended' ? 0.6 : 0, holes: kind === 'holes' ? 0.5 : 0, sag: kind === 'snow' ? 0.9 : 0, bare: kind === 'knocked', weights: /weighed|logs/.test(kind) ? 4 : 0, weighed: kind === 'logs' ? 'round' : 'stone', told: 0 };
    if (walls) { const b = R.layOut(g, { style: 'pole', x0: x - 1, z0: z - 1, w: 3, d: 3, side: 0 }), q = R.parts(g, b); for (const k of q.walls) { k.done = R.stepsOf(k).length; g.touch(k); } for (const r of q.roofs) g.removeThing(r); t = g.addThing({ type: 'roof', skin: 'tarp', b, style: 'pole', x: x + .5, z: z + .5, w: 3, d: 3, base: q.walls[0].base, rafters: 1, cover: 1, rot: 0, ...more }); p.x = x - 1.9; p.z = z + 2.6; }
    else { const rot = 0.5, a = [-1.7, 1.7].map(k => S.anchorOf(g.addThing({ type: 'post', x: x + Math.sin(rot) * k, z: z + Math.cos(rot) * k, firm: true }))); t = g.addThing({ ...S.between('tarp', ...a), side, bed: 0, bedWet: 0, ...more }); p.x = x + 1.9; p.z = z - 1.7; }
    for (const q of g.things) for (const o of w.near(q.x, q.z, 1)) w.change(o, { gone: true }); p.dir = 3.6; t.calm = 0; g._cover = null; g.lying = g.sitting = false; g.updateEnv(0);
    { const s = g.season, deep = cold ? 0.22 : 0; for (const q of [s.a || s, s.b || s]) q.snow = deep; s.snow = deep; v.year = null; }
    if (TURN) v.yaw = Math.PI / 4 + TURN * Math.PI / 2; v.focus.y = -99; v.zoom = v.zoomTo = +ZOOM; v.look = null; v.lookAt = -1e9; if (first) { v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); } g.touch(t); step(6, .25); if (cold) { g.season.snow = 0.22; step(2, .01); } window.cloth = t;
  }, [kind, +(E.HOUR || 13.5), E.ZOOM || 9, +(E.TURN || 0), !!E.WALLS, +(E.SIDE || 0)]);
  for (let n = 0; n < (E.MOVE ? 3 : 1); n++) { if (n) await page.evaluate(() => step(1, .3)); await page.screenshot({ path: `${out}/${E.WALLS ? 'walls-' : E.SIDE ? 'side-' : ''}${kind}${E.MOVE ? n : ''}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); }
}
await done();
