// The northern lights: node tools/shots-aurora.mjs <out folder> [plain quiet strong wide lake lakeplain up uplake]   SCALE=2 for sharp ones, SEED for another land.
import { page, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/aurora', want = process.argv.slice(3); fs.mkdirSync(out, { recursive: true });
const SNOW = { snow: .38, leaves: 0, bloom: 0, berries: 0, ice: .2 }, FALL = { snow: 0, leaves: .35, bloom: .2, berries: .4, ice: 0, frost: .5 };
// level, pink, zoom, where, season, then where he looks up to
const ALL = { plain: [0, 0, 25, 'camp', SNOW], quiet: [.32, 0, 25, 'camp', SNOW], strong: [1, .6, 25, 'camp', SNOW], wide: [1, .6, 44, 'camp', SNOW], lake: [.95, .5, 44, 'shore', FALL], lakeplain: [0, 0, 44, 'shore', FALL],
  up: [1, .7, 60, 'camp', SNOW, { yaw: -2.356, pitch: .38, off: 10, high: 2.2, fov: 74 }], uplake: [.95, .6, 60, 'shore', FALL, { yaw: -2.356, pitch: .30, off: 5, high: 2.0, fov: 72 }] };
await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 60000 });
await page.evaluate(() => {
  const w = g.world, open = () => { for (let r = 0; r < 110; r += 2) for (let a = 0; a < 6.3; a += .2) { const x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r, b = w.bank(x, z); if (b > 9 && b < 14 && w.open(x, z) > .25) return [x, z]; } return [g.p.x, g.p.z]; };
  const L = w.lake, up = [v.back.x, v.back.z].map((q, i, l) => q / Math.hypot(...l)), a = Math.atan2(up[0], up[1]); let shore = null; for (let d = 340; d > 20 && !shore; d -= .5) { const x = L.x + Math.sin(a) * d, z = L.z + Math.cos(a) * d; if (w.places.edge(L, x, z) < 1.5) shore = [x, z, a + Math.PI]; }
  const [x, z] = open(), T = o => g.addThing(o), bit = (cls, left) => ({ cls, wet: .1, left, lit: true, warm: 0 }); window.spots = { camp: [x, z, .9], shore };
  for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283; g.marks.tread(x + Math.cos(a) * 3.1 + Math.sin(a * 3) * .5, z + Math.sin(a) * 2.6, .9); }
  T({ type: 'fire', x: x + 1.5, z: z - .4, fire: { pieces: [bit('twigs', .6), bit('sticks', .7), bit('split', .7), bit('split', .7)], coals: 3, heat: 11, smoke: .6, wind: 2, banked: false, stones: 0, stoneHeat: 0, everLit: true } });
  T({ type: 'leanto', x: x - 2.6, z: z + 2.6, rot: .5, span: 3.2, side: 1, ribs: 2, thatch: 8, bed: 3, bedWet: 0, a: { kind: 'stick', x: x - 2.6 - Math.sin(.5) * 1.6, z: z + 2.6 - Math.cos(.5) * 1.6 }, b: { kind: 'stick', x: x - 2.6 + Math.sin(.5) * 1.6, z: z + 2.6 + Math.cos(.5) * 1.6 } });
  T({ type: 'pile', x: x + 3.2, z: z - 1.8, items: [{ id: 'split', n: 14, wet: .1 }] });
  const real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: .05, rain: 0, snow: 0, coming: 0, wind: 2, fog: 0 }); g.weather.moon = () => ({ phase: 0, full: 0, alt: .5, az: 2, light: 0 }); g.asks = false; g.update = () => {};
});
for (const n in ALL) { if (want.length && !want.includes(n)) continue; const [level, hot, zoom, where, season, gaze] = ALL[n];
  await page.evaluate(([level, hot, zoom, where, season, gaze]) => { g.t = 75 * 1440 + 23 * 60; v.lights = { level, hot }; v.gaze = null; v.zoom = v.zoomTo = zoom; Object.assign(g.season, { frost: 0 }, season); const [x, z, dir] = spots[where]; g.p.x = x; g.p.z = z; g.p.dir = gaze ? gaze.yaw : dir; g._cover = null; g.updateEnv(0); v.focus.y = -99; v.look = null; v.year = null; v.lookAt = -1e9; v.sunAim = null; v.snowShown = undefined; if (gaze) { step(5, .2); v.gaze = gaze; step(1, .2); } else step(6, .2); }, [level, hot, zoom, where, season, gaze]);
  await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); }
await done();
