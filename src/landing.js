// Where the plane can put down: a beach on the big lake, or in the thaw a gravel bar by the river. No drawing happens here.
import { depthAt } from './ford.js';
import { KINDS } from './world.js';

export const TREES = /spruce|birch|sapling|snag|willow/;
const HEEL = { floats: 3.9, skis: 6.6, tyres: 0 };          // from the edge of the water to the middle of the plane, when it is parked

// Every place is { at, out, edge }: where the plane stands, the way it leaves, and the edge of the water or the bar behind it. It comes in the same way it goes out.
const turned = (d, a) => ({ x: d.x * Math.cos(a) + d.z * Math.sin(a), z: d.z * Math.cos(a) - d.x * Math.sin(a) });
export const along = (p, d, s, k = 0) => ({ x: p.x + d.x * s + d.z * k, z: p.z + d.z * s - d.x * k });
function beach(g, feet) {
  const w = g.world, L = w.lake, bank = (x, z) => Math.sign(x - w.riverCentre(L.k, z)), his = bank(...g.nav.start); let best = null;
  for (let a = 0; a < 6.28; a += 0.04) {
    const d = { x: Math.sin(a), z: Math.cos(a) }; let r = 340; while (r > 20 && w.places.edge(L, L.x + d.x * r, L.z + d.z * r) >= 1.2) r -= 0.5;
    const edge = { x: L.x + d.x * r, z: L.z + d.z * r }; if (r <= 20 || w.places.reedy(edge.x, edge.z) || Math.abs(edge.x - w.riverCentre(L.k, edge.z)) < 45) continue;
    let bad = (bank(edge.x, edge.z) === his ? 0 : 60) + 0.02 * Math.hypot(edge.x - g.nav.start[0], edge.z - g.nav.start[1]);          // on his side of the river, which can seldom be waded, and not round the far end of the lake
    for (const o of w.near(edge.x, edge.z, 24)) { if (!TREES.test(o.kind)) continue; const e = { x: o.x - edge.x, z: o.z - edge.z }, off = e.x * d.x + e.z * d.z, side = Math.abs(e.x * d.z - e.z * d.x); bad += off < 5 && side < 10 ? 3 : off < 10 && side < 6 ? 1.5 : off < 5 ? 0.6 : 0; }
    const high = [...w.near(edge.x, edge.z, 24)].filter(o => Math.max(...[KINDS[o.kind].tall || 0].flat()) * (o.scale || 1) > 0.3);
    for (const s of [-1, 1]) {
      const out = turned({ x: -d.x, z: -d.z }, 0.3 * s), at = along(edge, out, HEEL[feet]); let shoal = depthAt(g, ...Object.values(along(edge, out, 7))) < 0.7 ? 6 : 0;
      for (let q = 12; q <= 120; q += 6) if (depthAt(g, ...Object.values(along(edge, out, q))) < 0.6) shoal += 8;          // an island, or the far side
      for (const o of high) { const e = { x: o.x - at.x, z: o.z - at.z }, u = e.x * out.x + e.z * out.z, k = Math.abs(e.x * out.z - e.z * out.x); if (u > -5.2 && k < (u > -1.6 ? 6 : 1.7)) shoal += 12; }          // a boulder or a trunk where it would lie or run
      if (!best || bad + shoal < best.bad) best = { at, out, edge, side: s, bad: bad + shoal };
    }
  }
  return best;
}
// A straight reach of the river with room beside it. Floods have left it bare.
function bar(g) {
  const w = g.world, L = w.lake; let best = null;
  for (let z = L.z - 900; z < L.z + 1100; z += 7) {
    if (Math.abs(z - L.z) < L.b * 1.35 || !w.runs(L.k, z)) continue;
    const c = w.riverCentre(L.k, z), run = (w.riverCentre(L.k, z + 30) - w.riverCentre(L.k, z - 30)) / 60, l = Math.hypot(run, 1), t = { x: run / l, z: 1 / l };
    for (const s of [-1, 1]) {
      const side = { x: t.z * s, z: -t.x * s }; let d = 0; while (d < 40 && w.bank(c + side.x * d, z + side.z * d) < 0.4) d += 0.5;
      const mid = { x: c + side.x * (d + 5), z: z + side.z * (d + 5) }; let bad = 0, low = 1e9, high = -1e9;
      for (let q = -32; q <= 36; q += 4) { const p = along(mid, t, q), b = w.bank(p.x, p.z), h = w.height(p.x, p.z); bad += b < 1.6 ? 4 : b > 7 ? (b - 7) * 0.8 : 0; low = Math.min(low, h); high = Math.max(high, h); }
      if (w.places.near(mid.x, mid.z).length) bad += 6;
      bad += (high - low) * 5; for (const o of w.near(mid.x, mid.z, 32)) if (TREES.test(o.kind) && Math.abs((o.x - mid.x) * side.x + (o.z - mid.z) * side.z) < 6) bad += 0.25;
      if (!best || bad < best.bad) best = { mid, t, side, bad };
    }
  }
  const { mid, t, side } = best, out = { x: -t.x, z: -t.z }, at = along(mid, t, 26);          // it stops at one end, and leaves the way it came
  return { at, out, edge: along(at, out, -4), side: Math.sign(side.x * out.z - side.z * out.x) || 1, land: side, bar: true, bad: best.bad };
}
/** feet: floats, skis or tyres. The same land and feet always give the same place. */
export const landingFor = (g, feet) => (feet !== 'tyres' && beach(g, feet)) || bar(g);
