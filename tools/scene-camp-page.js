// A camp by the fire at nightfall, in the game's own forest and drawn by the game's own view: no menus. scene-camp.mjs opens test.html and calls this.
import * as S from '/src/shelter.js'; import * as W from '/src/walling.js'; import * as Rm from '/src/rooms.js'; import { KINDS } from '/src/world.js';
const g = window.g, v = window.v, w = g.world, p = g.p;
export const spot = { x: 0, z: 0 };
let q;
export function make(hour = 22.3) {
  const real = g.weather.at.bind(g.weather); g.weather.at = t => ({ ...real(t), cloud: 0.1, rain: 0, snow: 0, coming: 0, fog: 0.03, wind: 2 });
  if (g.beasts) g.beasts.list.length = 0; g.t = hour * 60 + 1440 * 8; g._cover = null; g.updateEnv(0);
  // A level place with plenty of bushes round it, away from the water.
  let at, best = -1e9;
  for (let d = 0; d < 170; d += 3) for (let a = 0; a < 6.3; a += 0.25) { const x = Math.round(p.x + Math.sin(a) * d), z = Math.round(p.z + Math.cos(a) * d); if (w.bank(x, z) < 14) continue; const hs = [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].map(([i, j]) => w.height(x + i, z + j)), all = [...w.near(x, z, 12)].filter(o => !o.gone && Math.hypot(o.x - x, o.z - z) < 12), n = f => all.filter(f).length;
    const s = -n(o => o.kind === 'rock') + Math.min(8, n(o => o.kind === 'spruce')) * 2.2 - n(o => o.kind === 'boulder') * 3 - (Math.max(...hs) - Math.min(...hs)) * 30 - d * 0.03; if (s > best) { best = s; at = { x, z }; } }
  const { x: X, z: Z } = Object.assign(spot, at), b = v.back, k = Math.hypot(b.x, b.z);
  q = (a, c) => ({ x: X + b.z / k * a + b.x / k * c, z: Z - b.x / k * a + b.z / k * c });          // a to the right of the picture, c toward the eye
  const front = Math.atan2(b.x, b.z), toward = (a, c) => Math.atan2(c.x - a.x, c.z - a.z), add = o => g.addThing(o, true);
  const local = o => { const i = o.x - X, j = o.z - Z; return [i * b.z / k - j * b.x / k, i * b.x / k + j * b.z / k]; };
  // Room for the camp, and the woods standing close round it: nothing tall between the eye and the fire.
  const woods = [];
  for (const o of [...w.near(X, Z, 30)]) { if (o.gone) continue; const [a, c] = local(o), tall = KINDS[o.kind].solid || KINDS[o.kind].tree;
    if ((a / 5.4) ** 2 + ((c - 0.3) / 4.4) ** 2 < 1 || (tall && Math.abs(a) < 9 && c > 0 && c < 17)) { if (o.kind === 'spruce') woods.push(o); w.change(o, { gone: true }); } }
  const trees = [[-3.5, -2.6, 1.1], [3.7, -3.0, 1.15], [-8.2, 0.6, 1.05], [8.6, 1.6, 0.9], [0.4, -6.4, 1.2], [-6.5, 8.2, 0.7], [7.2, 9, 0.62]];
  const stock = [...w.near(X, Z, 60)].filter(o => o.kind === 'spruce' && !o.gone && Math.hypot(...local(o)) > 24);
  trees.forEach(([a, c, s], i) => { const from = stock[i * 3] || stock[i], at = q(a, c); if (!from) return; for (const o of [...w.near(at.x, at.z, 1.6)]) if (!o.gone && Math.hypot(o.x - at.x, o.z - at.z) < 1.5) w.change(o, { gone: true }); w.chunk ? 0 : 0; const o = { ...from, id: 'camp' + i, ...at, y: w.height(at.x, at.z), scale: s }; plant(o); });
  // Low bushes in drifts round the clearing, as they grow on open ground.
  let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; r(); r();
  const drifts = [[-5.6, 5.0, 2.0], [-2.2, 7.4, 2.2], [2.2, 7.0, 1.6], [6.4, 4.6, 2.2], [9.2, -1.5, 2.6], [6.6, -5.6, 2.2], [1.8, -7.4, 1.8], [-6.0, -4.6, 2.0], [-9.6, 4.2, 2.0], [-10.5, -3.6, 2.2], [11.5, 5.0, 2.4], [12.5, -5.5, 2.6], [-3.2, -8.2, 2.0], [5.4, 10.5, 2.2], [-7, 11.5, 2.4], [0.5, 12, 2.2]], had = [];
  for (const [A, Cc, R] of drifts) for (let i = 0; i < R * R * 6; i++) { const t = r() * 6.28, d = Math.sqrt(r()) * R, a = A + Math.cos(t) * d * 1.25, c = Cc + Math.sin(t) * d; if ((a / 5.2) ** 2 + ((c - 0.4) / 4.6) ** 2 < 1 || had.some(h => Math.hypot(h[0] - a, h[1] - c) < 0.62) || trees.some(h => Math.hypot(h[0] - a, h[1] - c) < 0.8)) continue; had.push([a, c]); const at = q(a, c); plant({ id: 'bush' + had.length, kind: r() < 0.62 ? 'blueberry' : 'dwarf', ...at, y: w.height(at.x, at.z), rot: r() * 6.28, scale: 0.85 + r() * 0.5, variant: Math.floor(r() * 3), tint: r(), left: {} }); }
  const turn = window.turn ?? -1.0;
  const posts = [-1.7, 1.7].map(i => S.anchorOf(add({ type: 'post', ...q(0.75 + i * Math.cos(turn), -0.85 + i * Math.sin(turn)), firm: true }))), lean = add({ ...S.between('leanto', ...posts), ribs: 2, thatch: 8, thatchWet: 0, side: 1, bed: 3, bedWet: 0 });
  const V = S.across(lean), open = q(-3, 4); if (V.x * (open.x - lean.x) + V.z * (open.z - lean.z) > 0) lean.side = -1; g.touch(lean);
  const L = (cls, left) => ({ cls, wet: 0.05, left, lit: true, warm: 0 }), fire = add({ type: 'fire', ...q(-0.75, 1.25), fire: { pieces: [L('twigs', 0.6), L('sticks', 0.7), L('split', 0.9), L('split', 0.8), L('split', 0.8)], coals: 3, heat: 11, smoke: 0.8, wind: 0, ring: true, banked: false, stones: 0, stoneHeat: 0, everLit: true } });
  add({ type: 'pile', stack: true, ...q(3.6, 1.5), rot: front + 1.9, items: [{ id: 'split', n: 22, wet: 0 }] }); add({ type: 'pile', ...q(-3.2, -0.2), items: [{ id: 'boughs', n: 6, wet: 0 }] });
  add({ type: 'stump', seat: true, kind: 'spruce', ...q(2.2, 2.2), scale: 0.62 }); add({ type: 'pile', ...q(3.1, 3.2), items: [{ id: 'round', n: 2, wet: 0.1 }] });
  for (const [a, c, n] of [[2.2, 2.3, 1], [2.7, 2.8, 1], [1.0, 3.2, 0.9], [-0.5, 1.6, 0.7]]) g.marks.chips(q(a, c).x, q(a, c).z, n, 1.1);
  const m = q(-1.75, 2.0); Object.assign(p, m); p.dir = toward(m, fire) + 0.25; g._cover = null; g.stop(true); g.input = { x: 0, z: 0 }; g.updateEnv(0);
  Object.assign(spot, q(0.1, 0.2)); return [X, Z, best];
}
function plant(o) { w.chunkAt(o.x, o.z).objects.push(o); }
// One picture, W by H. zoom is how much land is in view; (dx, dz) moves the picture.
export function shoot(W, H, zoom, a = 0, c = 0, frames = 50) {
  const R = v.r.render, C = v.r.clear, at = q(a, c), y = w.height(at.x, at.z) + 0.6; v.focus.lerp = function () { return this.set(at.x, y, at.z); }; v.focus.distanceTo = () => 0;
  for (const o of [v.ring, v.spot]) if (o) o.visible = false; v.zoom = v.zoomTo = zoom; v.quality = 1; v.look = null; v.lookAt = -1e9; v.year = null; v.sunAim = null; v.focus.set(at.x, y, at.z); for (const t of [...v.tiles.values()]) v.dropTile(t); v.tiles.clear(); v.lastFill = null;
  v.scene.traverse(o => { if (o.isDirectionalLight && o.shadow) { o.shadow.mapSize.set(4096, 4096); if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } } });
  const ratio = v.r.setPixelRatio.bind(v.r); v.r.setPixelRatio = () => ratio(W / innerWidth); v.size();
  v.r.render = v.r.clear = () => {}; for (let i = 0; i < frames; i++) v.frame(0.06); v.r.render = R; v.r.clear = C; v.frame(0.03); return v.r.domElement.toDataURL('image/png');
}
