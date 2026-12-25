// Hollows against boulders and upturned stumps: node tools/shots-hollow.mjs [roots boulder grow stump fire]. HOUR, ZOOM, SCALE, TURN, SNOW, SKIN, OUT (/tmp/hollow).
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const want = process.argv.slice(2), out = process.env.OUT || '/tmp/hollow', hour = +(process.env.HOUR || 13.5); fs.mkdirSync(out, { recursive: true });
const kinds = want.length ? want : ['roots', 'boulder'];
for (let n = 0; n < kinds.length; n += 2) await Promise.all(kinds.slice(n, n + 2).map(async kind => {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('pageerror', e => console.log('[err]', e.stack)); page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.log('[c]', m.text().slice(0, 300)));
  await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 90000 });
  console.log(await page.evaluate(async ([kind, hour, ZOOM, TURN, SNOW, SKIN]) => {
    const H = await import('./src/hollow.js'), w = g.world, p = g.p, real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: .15, rain: 0, snow: 0, wind: 4, from: 0.6 }); g.t = hour * 60; const is = kind === 'roots' || kind === 'stump' ? 'roots' : 'boulder';
    let o, at, D; for (o of w.large(p.x, p.z, 220).filter(o => o.kind === is).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))) { D = is === 'roots' ? o.rot : .8; if (is === 'roots' && Math.cos(o.rot - .8) < .5) continue; at = H.hollowAt(g, o, { x: o.x + Math.sin(D) * 3, z: o.z + Math.cos(D) * 3 }); if (!H.hollowWhy(g, o, at)) break; }
    for (const q of [...w.near(at.x, at.z, 5)]) if (q !== o && q.kind !== 'boulder') w.change(q, { gone: true }); const steps = { roots: 18, boulder: 18, fire: 18, grow: 7, stump: -1 }[kind], put = done => { const t = g.addThing({ type: 'lodge', kind: 'hollow', ...at, done, skin: Array(8).fill(SKIN || 'boughs') }); return t; }; if (steps >= 0) put(steps);
    const s = Math.sin(at.rot), c = Math.cos(at.rot); p.x = at.x + s * 2.0 - c * 1.5 * at.side; p.z = at.z + c * 2.0 + s * 1.5 * at.side; p.dir = at.rot + 3.14; if (kind === 'stump') { p.x = o.x + Math.sin(D) * 2.6; p.z = o.z + Math.cos(D) * 2.6; p.dir = D + 3.1; }
    if (kind === 'fire') { const u = at.side * .55, v = 1.95; g.addThing({ type: 'fire', x: at.x + c * u + s * v, z: at.z - s * u + c * v, fire: { pieces: [1, 2, 3].map(() => ({ cls: 'split', wet: .05, left: 1, lit: true, warm: 0 })), coals: 4, heat: 9, smoke: .4, wind: 0, banked: false, stones: 0, stoneHeat: 0, everLit: true } }); }
    if (SNOW) { g.update = () => {}; Object.assign(g.season, { snow: .34, leaves: 0, bloom: 0, berries: .4, ice: .2, frost: 0 }); }
    g._cover = null; g.simulate(.01, 1); if (SNOW) Object.assign(g.season, { snow: .34, leaves: 0, bloom: 0, frost: 0 }); if (TURN) v.yaw += TURN * Math.PI / 2; v.focus.y = -99; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); v.zoom = v.zoomTo = +ZOOM; v.look = null; v.lookAt = -1e9; step(6, .25); return kind + ' ' + at.side + ' ' + at.rot.toFixed(1);
  }, [kind, hour, process.env.ZOOM || 9, +(process.env.TURN || 0), process.env.SNOW, process.env.SKIN]));
  await page.screenshot({ path: `${out}/${kind}${hour > 19 ? '-night' : ''}${process.env.SNOW ? '-snow' : ''}${process.env.TURN || ''}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); await page.close();
}));
await done();
