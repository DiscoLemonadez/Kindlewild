// Can he and the camp be seen? The same places in the light and season that hide them most. node tools/shots-see.mjs <out folder> [names...]   SEED=7 W=1600 H=900 ZOOM=24
// Names: start woods woodsgold woodsgrey winter wintergold winterdusk winternight night moon storm. Run it on two copies of the game to compare them. It prints how dark each picture is.
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/see', want = process.argv.slice(3), W = +process.env.W || 1600, H = +process.env.H || 900; fs.mkdirSync(out, { recursive: true });
// where, day, hour, cloud, rain, snow depth, moon
const ALL = {
  start: ['start', 0, 13, .15, 0, 0], woods: ['woods', 0, 13, .15, 0, 0], woodsgold: ['woods', 0, 19.4, .15, 0, 0], woodsgrey: ['woods', 0, 13, .95, 0, 0],
  winter: ['winter', 75, 13, .1, 0, .38], wintergold: ['winter', 75, 14.6, .1, 0, .38], wintergrey: ['winter', 75, 12.5, 1, 0, .38], winterdusk: ['winter', 75, 16.9, .1, 0, .38], winternight: ['winter', 75, 22, .3, 0, .38],
  night: ['woods', 0, 25, .6, 0, 0], moon: ['woods', 0, 24.6, .05, 0, 0, 1], storm: ['woods', 0, 15, .95, .8, 0],
};
const page = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +process.env.SCALE || 1 }); page.on('pageerror', e => { console.log('[err]', e.stack); process.exit(1); }); page.on('console', m => { const t = m.text(); if (!/GPU stall|swiftshader/i.test(t)) console.log('[c]', t.slice(0, 1200)); });
await page.goto(base + `/test.html?seed=${process.env.SEED || 7}`); await page.waitForFunction('window.ready', null, { timeout: 90000 });
await page.evaluate(() => {
  const w = g.world, home = { x: g.p.x, z: g.p.z }, spots = window.spots = { start: { ...home, p: { ...home } } }, L = (cls, left) => ({ cls, wet: .1, left, lit: true, warm: 0 });
  // A camp in thick spruce, and one at the edge of an open place, where the snow lies deep.
  const find = (lo, hi, trees) => { let best = null; for (let r = 25; r < 130; r += 3) for (let a = 0; a < 6.28; a += 4 / r) {
    const x = home.x + Math.sin(a) * r, z = home.z + Math.cos(a) * r; if (w.bank(x, z) < 9 || Math.abs(w.height(x + 3, z) - w.height(x - 3, z)) > .7 || Math.abs(w.height(x, z + 3) - w.height(x, z - 3)) > .7) continue;
    const all = [...w.near(x, z, 9)].filter(o => ['spruce', 'birch', 'snag'].includes(o.kind)), in4 = all.filter(o => Math.hypot(o.x - x, o.z - z) < 3.6).length; if (in4 > 0) continue;
    // those standing towards the camera, which looks along -x -z
    const front = all.filter(o => (o.x - x) + (o.z - z) > 2 && Math.abs((o.x - x) - (o.z - z)) < 6).length, d = Math.abs(front - trees); if (all.length >= lo && all.length <= hi && (!best || d < best[0])) best = [d, x, z]; }
    return best && best.slice(1); };
  const camp = ([x, z]) => { const T = o => g.addThing(o);
    for (const o of [...w.near(x, z, 5)]) if (!w.constructor || !['spruce', 'birch', 'snag'].includes(o.kind)) if (Math.hypot(o.x - x, o.z - z) < 4.2) w.change(o, { gone: true });
    T({ type: 'fire', x: x + 1.1, z: z + .5, fire: { pieces: [L('twigs', .6), L('sticks', .7), L('split', .7), L('split', .7)], coals: 3, heat: 11, smoke: .1, wind: 0, ring: 1, banked: false, stones: 0, stoneHeat: 0, everLit: true } });
    T({ type: 'hut', x: x + 1.7, z: z - 2.9, rot: 2.5, ribs: 3, lattice: 2, debris: 8, bed: 3, bedWet: 0, door: 0, debrisWet: 0 });
    const rot = .75, s = 1.6, X = x - 2.2, Z = z + .9; T({ type: 'leanto', x: X, z: Z, rot: rot, span: 3.2, side: -1, ribs: 2, thatch: 8, bed: 3, bedWet: 0, a: { kind: 'stick', x: X - Math.sin(rot) * s, z: Z - Math.cos(rot) * s }, b: { kind: 'stick', x: X + Math.sin(rot) * s, z: Z + Math.cos(rot) * s } });
    { const X = x - .6, Z = z - 4.3, rot = 2.2, s = 1.5; T({ type: 'tarp', x: X, z: Z, rot, span: 3, side: 0, bed: 2, bedWet: 0, sag: .4, a: { kind: 'stick', x: X - Math.sin(rot) * s, z: Z - Math.cos(rot) * s }, b: { kind: 'stick', x: X + Math.sin(rot) * s, z: Z + Math.cos(rot) * s } }); }
    T({ type: 'pile', stack: true, x: x + 3.1, z: z - .5, rot: .8, items: [{ id: 'split', n: 12, wet: 0 }] });
    return { x, z, p: { x: x - .1, z: z - .5 } }; };
  spots.woods = camp(find(8, 40, 5)); spots.winter = camp(find(3, 12, 2)); console.log(JSON.stringify(spots));
  const real = g.weather.at.bind(g.weather); window.sky = {}; g.weather.at = t => ({ ...real(t), ...sky }); g.weather.moon = () => sky.moon ? { phase: .5, full: 1, alt: .7, az: 2.2, light: 1 } : { phase: 0, full: 0, alt: .5, az: 2, light: 0 };
  // Lets things settle without drawing each step.
  const draw = v.grading.render; window.settle = (n, dt) => { v.grading.render = () => {}; for (let i = 0; i < n; i++) v.frame(dt); v.grading.render = draw; v.frame(.03); };
});
for (const n in ALL) {
  if (want.length && !want.includes(n)) continue; const [where, day, hour, cloud, rain, snow, moon] = ALL[n];
  await page.evaluate(([where, day, hour, cloud, rain, snow, moon, zoom]) => {
    const s = spots[where]; sky = { cloud, rain, snow: 0, coming: 0, wind: 3, fog: 0, moon }; g.fuel.fine = rain ? .8 : .12; g.t = day * 1440 + hour * 60; Object.assign(g.season, { frost: 0, snow: 0, ice: 0, leaves: 1, bloom: 1, berries: 1 }, snow ? { snow, leaves: 0, bloom: 0, berries: 0, ice: .2 } : {});
    g.p.x = s.p.x; g.p.z = s.p.z; g.p.dir = where === 'start' ? 1.6 : .9; g._cover = null; g.updateEnv(0); v.zoom = v.zoomTo = zoom; v.vista = 0; v.reachOut = () => zoom; v.look = null; v.year = null; v.lookAt = -1e9; v.sunAim = null; v.snowShown = undefined; v.focus.y = -99; v.quality = 1; settle(45, .1);
  }, [where, day, hour, cloud, rain, snow, moon, +process.env.ZOOM || 24]);
  const file = `${out}/${n}.png`; await page.screenshot({ path: file, timeout: 180000 });
  console.log(n, await page.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = 400; c.height = 225; const k = c.getContext('2d'); k.drawImage(i, 0, 0, 400, 225); const d = k.getImageData(0, 0, 400, 225).data; let dark = 0, sum = 0, white = 0; for (let j = 0; j < d.length; j += 4) { const l = .2126 * d[j] + .7152 * d[j + 1] + .0722 * d[j + 2]; sum += l; dark += l < 40; white += l > 235; } const m = d.length / 4; return `average ${(sum / m).toFixed(0)}, very dark ${(dark / m * 100).toFixed(0)}%, burnt out ${(white / m * 100).toFixed(1)}%`; }, 'data:image/png;base64,' + fs.readFileSync(file).toString('base64')));
}
await done();
