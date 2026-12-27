// The map on birch bark: charcoal lines he drew himself. It shows what is in his chart (see nav.js) and nothing else, never where he is.
import { PLACES } from './places.js';
import { rng, clamp } from './rng.js';

const COAL = '#2b2420', FAINT = '#5a4a3e', SOFT = 'italic 600 15px "Alegreya", Georgia, serif';
export const MAP_W = 560, MAP_H = 440;

// ---------- the sheet ----------
function sheet(c, r) {
  const W = MAP_W, H = MAP_H, edge = [];          // torn a little, never quite straight
  const side = (x0, y0, x1, y1, n, nx, ny) => { for (let i = 0; i < n; i++) { const k = i / n, d = r() * 5 + Math.sin(k * 9 + x0) * 2.5; edge.push([x0 + (x1 - x0) * k + nx * d, y0 + (y1 - y0) * k + ny * d]); } };
  side(5, 5, W - 5, 5, 26, 0, 1); side(W - 5, 5, W - 5, H - 5, 20, -1, 0); side(W - 5, H - 5, 5, H - 5, 26, 0, -1); side(5, H - 5, 5, 5, 20, 1, 0);
  const path = () => { c.beginPath(); edge.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  c.save(); c.shadowColor = '#000a'; c.shadowBlur = 14; c.shadowOffsetY = 5; c.fillStyle = '#8a5f3c'; path(); c.fill(); c.restore();
  c.save(); path(); c.clip();
  c.fillStyle = '#d9b98c'; c.fillRect(0, 0, W, H);          // the smooth inner side, which takes charcoal best
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H, w = 60 + r() * 220, h = 5 + r() * 24; c.fillStyle = ['#e4c99c', '#cfa977', '#dcbd8f', '#c99e6c', '#ead3aa'][Math.floor(r() * 5)]; c.globalAlpha = 0.1 + r() * 0.16; c.beginPath(); c.ellipse(x, y, w, h, (r() - 0.5) * 0.05, 0, 7); c.fill(); }
  for (let i = 0; i < 130; i++) { const x = r() * W, y = r() * H, w = 5 + r() * r() * 42; c.globalAlpha = 0.16 + r() * 0.3; c.fillStyle = r() < 0.75 ? '#8d5d38' : '#6f4629'; c.beginPath(); c.ellipse(x, y, w, 0.6 + r() * 1.2, (r() - 0.5) * 0.04, 0, 7); c.fill(); }          // the dashes birch bark has
  c.globalAlpha = 0.5; c.lineWidth = 11; c.strokeStyle = '#a87446'; path(); c.stroke(); c.globalAlpha = 0.6; c.lineWidth = 3.5; c.strokeStyle = '#efe3c8'; path(); c.stroke();
  c.restore(); c.globalAlpha = 1;
}

// ---------- charcoal ----------
// A line laid down as many small smudges, so it has grain and pressure. Points are in pixels.
function stroke(c, pts, r, { w = 2.2, dark = 0.8, dash = 0, wild = 0.9, color = COAL } = {}) {
  let run = 0; c.fillStyle = color; w *= 1.3; dark = Math.min(1, dark * 1.15);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / 0.55));
    for (let k = 0; k < n; k++) {
      run += L / n; if (dash && (run % (dash * 1.75)) > dash) continue;
      const t = k / n, push = 0.72 + 0.28 * Math.sin(run * 0.05 + i), bx = Math.sin(run * 0.11) * wild, by = Math.cos(run * 0.083) * wild;
      c.globalAlpha = dark * (0.35 + r() * 0.55) * push; const s = w * (0.45 + r() * 0.5) * push;
      c.fillRect(x0 + (x1 - x0) * t + bx + (r() - 0.5) * w * 0.7 - s / 2, y0 + (y1 - y0) * t + by + (r() - 0.5) * w * 0.7 - s / 2, s, s * (0.7 + r() * 0.6));
    }
  }
  c.globalAlpha = 1;
}
const ring = (x, y, a, b, n = 14, from = 0, to = 6.283) => Array.from({ length: n + 1 }, (_, i) => { const q = from + (to - from) * i / n; return [x + Math.cos(q) * a, y + Math.sin(q) * b]; });
// Corners rounded off, as a hand would.
const round = pts => { for (let k = 0; k < 2 && pts.length > 2; k++) { const o = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(pts.at(-1)); pts = o; } return pts; };

const SIGN = {
  camp(c, x, y, r) { const s = (p, w = 2.6) => stroke(c, p, r, { w, wild: 0.3, dark: 1 }); s([[x - 11, y + 8], [x + 1, y - 11]]); s([[x - 1, y - 11], [x + 12, y + 8]]); s([[x - 12, y + 8], [x + 13, y + 8]], 2); s([[x - 2, y + 7], [x + 1, y - 2], [x + 4, y + 7]], 1.6); },
  start(c, x, y, r) { stroke(c, [[x - 7, y - 7], [x + 7, y + 7]], r, { w: 2.6, wild: 0.3 }); stroke(c, [[x + 7, y - 6], [x - 7, y + 7]], r, { w: 2.6, wild: 0.3 }); },
  cairn(c, x, y, r) { for (const [d, a] of [[4, 6.5], [-1, 4.8], [-5.5, 3]]) stroke(c, ring(x, y + d, a, 2.4, 10), r, { w: 1.7, wild: 0.2, dark: 0.95 }); },
  blaze(c, x, y, r) { stroke(c, [[x, y + 7], [x + 0.6, y - 7]], r, { w: 2.2, wild: 0.2 }); stroke(c, [[x - 3.5, y + 1], [x + 4, y - 3]], r, { w: 1.7, wild: 0.2 }); },
  trap(c, x, y, r) { stroke(c, ring(x, y, 4.2, 4.2, 12, 0.6, 6.4), r, { w: 1.5, wild: 0.2 }); stroke(c, [[x + 3.6, y + 2.6], [x + 8, y + 7]], r, { w: 1.5, wild: 0.2 }); },
  store(c, x, y, r) { stroke(c, [[x - 5, y - 4], [x + 5, y - 4], [x + 5, y + 5], [x - 5, y + 5], [x - 5, y - 4]], r, { w: 1.6, wild: 0.2 }); stroke(c, [[x - 5, y - 4], [x + 5, y + 5]], r, { w: 1.2, wild: 0.2 }); },
};
// Each place gets a sketch of what it is. k: how big, in pixels.
const SKETCH = {
  pond(c, x, y, k, r) { stroke(c, ring(x, y, k, k * 0.8, 18).map(([a, b]) => [a + (r() - 0.5) * k * 0.16, b + (r() - 0.5) * k * 0.16]).map((q, i, l) => (i === l.length - 1 ? l[0] : q)), r, { w: 2.2 }); for (const d of [-0.35, 0.05, 0.42]) stroke(c, [[x - k * 0.45, y + k * d], [x - k * 0.1, y + k * (d - 0.07)], [x + k * 0.4, y + k * d]], r, { w: 1.3, color: FAINT }); stroke(c, [[x - k * 0.5, y + k * 0.86], [x + k * 0.5, y + k * 0.86]], r, { w: 4.6 }); },
  tarn(c, x, y, k, r) { stroke(c, ring(x, y, k, k * 0.72, 16).map(([a, b]) => [a + (r() - 0.5) * k * 0.22, b + (r() - 0.5) * k * 0.2]).map((q, i, l) => (i === l.length - 1 ? l[0] : q)), r, { w: 2 }); for (const d of k > 14 ? [-0.2, 0.25] : [0.05]) stroke(c, [[x - k * 0.4, y + k * d], [x, y + k * (d - 0.06)], [x + k * 0.4, y + k * d]], r, { w: 1.2, color: FAINT }); },
  lake(c, x, y, k, r, p, m) {
    const rim = p.rim || Array(24).fill(p.r), at = (i, f = 1) => { const a = i / rim.length * 6.283, d = rim[i % rim.length] * m * f; return [x + Math.sin(a) * d, y + Math.cos(a) * d]; };
    stroke(c, rim.concat(rim[0]).map((_, i) => at(i)), r, { w: 2.6 }); for (const f of [0.82, 0.6]) for (let i = 0; i < rim.length; i += 6) stroke(c, [at(i + (f < 0.7 ? 3 : 0), f), at(i + (f < 0.7 ? 4 : 1), f), at(i + (f < 0.7 ? 5 : 2), f)], r, { w: 1.2, color: FAINT });
  },
  bog(c, x, y, k, r) { for (let i = 0; i < 9; i++) { const a = i * 2.4, d = k * Math.sqrt(i / 9), u = x + Math.cos(a) * d, v = y + Math.sin(a) * d * 0.75; for (const q of [-3.4, 0, 3.4]) stroke(c, [[u + q * 0.4, v + 2], [u + q, v - 5]], r, { w: 1.2, wild: 0.1 }); stroke(c, [[u - 6, v + 3], [u + 6, v + 3]], r, { w: 1.1, wild: 0.2, color: FAINT }); } },
  burn(c, x, y, k, r) { for (let i = 0; i < 9; i++) { const a = i * 2.4 + 1, d = k * Math.sqrt(i / 9), u = x + Math.cos(a) * d, v = y + Math.sin(a) * d * 0.75; stroke(c, [[u, v + 6], [u + (r() - 0.5) * 3, v - 8]], r, { w: 2.5, wild: 0.2, dark: 1 }); stroke(c, [[u, v - 1], [u + 4, v - 4]], r, { w: 1.2, wild: 0.1 }); } },
  ruin(c, x, y, k, r) { const s = clamp(k, 9, 14); stroke(c, [[x - s, y - s * 0.1], [x - s, y + s * 0.8], [x + s, y + s * 0.8], [x + s, y + s * 0.15]], r, { w: 2.2, wild: 0.3 }); stroke(c, [[x - s * 1.25, y], [x - s * 0.1, y - s * 0.95], [x + s * 0.5, y + s * 0.1]], r, { w: 2.2, wild: 0.3 }); stroke(c, [[x + s * 0.2, y + s * 0.4], [x + s * 1.3, y - s * 0.2]], r, { w: 1.6, wild: 0.3 }); },
  spire(c, x, y, k, r) { const s = clamp(k, 11, 16); stroke(c, [[x - s * 0.5, y + s], [x - s * 0.22, y - s * 0.4], [x + s * 0.05, y - s * 1.2], [x + s * 0.26, y - s * 0.3], [x + s * 0.5, y + s]], r, { w: 2.4, wild: 0.3 }); stroke(c, [[x + s * 0.08, y - s * 0.7], [x - s * 0.02, y + s * 0.1], [x + s * 0.12, y + s * 0.7]], r, { w: 1.3, wild: 0.2 }); },
  falls(c, x, y, k, r) { const s = clamp(k, 10, 14); stroke(c, [[x - s * 1.4, y - s * 0.7], [x - s * 0.4, y - s * 0.8]], r, { w: 2.6 }); stroke(c, [[x + s * 0.4, y - s * 0.8], [x + s * 1.4, y - s * 0.7]], r, { w: 2.6 }); for (const d of [-0.3, 0, 0.3]) stroke(c, [[x + d * s, y - s * 0.8], [x + d * s * 1.1, y], [x + d * s * 1.3, y + s * 0.7]], r, { w: 1.5, wild: 0.2 }); },
  peaks(c, x, y, k, r) { for (const [u, h] of [[-2.0, 0.62], [-1.1, 0.95], [0, 1.3], [1.05, 0.85], [1.9, 0.6]]) { const X = x + u * k * 0.72, H = h * k * 0.8, B = y + k * 0.35; stroke(c, [[X - H * 0.72, B], [X - H * 0.3, B - H * 0.55], [X, B - H], [X + H * 0.34, B - H * 0.5], [X + H * 0.75, B]], r, { w: 2.4, wild: 0.4 }); for (const f of [0.18, 0.38, 0.6]) stroke(c, [[X + H * f * 0.6, B - H * (1 - f)], [X + H * f * 0.25, B - H * (1 - f) + H * 0.3]], r, { w: 1.2, wild: 0.2 }); } },
  cliff(c, x, y, k, r) { const p = Array.from({ length: 9 }, (_, i) => [x - k + i * k / 4, y + Math.sin(i * 1.3) * k * 0.12]); stroke(c, p, r, { w: 2.8 }); for (const [u, v] of p) stroke(c, [[u, v + 1], [u - 1.5, v + 8 + r() * 4]], r, { w: 1.5, wild: 0.1 }); },
};

const reach = p => p.r || (PLACES[p.kind] || { r: 20 }).r, sized = (p, k) => clamp(reach(p) * k * 0.9, p.kind === 'tarn' ? 8 + reach(p) * 0.2 : 19, 64);          // a small pond is drawn small

/** Draws a chart on a canvas. dpr: how many dots to a pixel. */
export function drawMap(canvas, chart, seed = 1, dpr = 2) {
  canvas.width = MAP_W * dpr; canvas.height = MAP_H * dpr; const c = canvas.getContext('2d'); c.scale(dpr, dpr);
  const r = rng(seed * 131 + 7); sheet(c, r);
  // Everything that has to fit, with the whole sheet standing for at least a few minutes' walk.
  const pts = [...chart.lines.flatMap(l => l.reduce((o, v, i) => (i % 2 ? o : [...o, [v, l[i + 1]]]), [])), ...Object.values(chart.places).flatMap(p => { const R = reach(p); return [[p.x - R, p.z - R], [p.x + R, p.z + R]]; }), ...chart.marks.map(m => [m[1], m[2]]), ...(chart.camp ? [chart.camp] : [])];
  if (!pts.length) return;
  let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9]; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const k = Math.min((MAP_W - 104) / Math.max(230, x1 - x0), (MAP_H - 104) / Math.max(180, z1 - z0)), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, X = x => MAP_W / 2 + (x - mx) * k, Y = z => MAP_H / 2 + 4 + (z - mz) * k;
  const inside = ([x, y]) => x > 14 && x < MAP_W - 14 && y > 14 && y < MAP_H - 14;
  // Water: two lines side by side, broken where he has not seen it.
  const rows = {}; for (const [id, p] of Object.entries(chart.water)) { const [a, b] = id.split(',').map(Number); (rows[a] ||= []).push([b, p]); }
  for (const a in rows) { let run = [], last = null, wide = 0; const flush = () => { if (run.length > 1) { const l = round(run), side = Math.max(3.2, (wide || 4.5) * k); for (const s of [-1, 1]) stroke(c, l.map(([x, y]) => [x + s * side, y]).filter(inside), r, { w: 1.8, dark: 0.75, color: '#3a3431' }); } run = []; wide = 0; }; for (const [b, [x, z, w]] of rows[a].sort((p, q) => p[0] - q[0])) { if (last !== null && b - last > 2) flush(); run.push([X(x), Y(z)]); wide = Math.max(wide, w || 0); last = b; } flush(); }
  for (const p of Object.values(chart.places)) if (SKETCH[p.kind]) SKETCH[p.kind](c, X(p.x), Y(p.z), sized(p, k), r, p, k);
  // Where he walked, as a row of short dashes.
  for (const l of chart.lines) { const q = []; for (let i = 0; i < l.length; i += 2) q.push([X(l[i]), Y(l[i + 1])]); if (q.length === 1) continue; stroke(c, round(q), r, { w: 1.9, dark: 0.85, dash: 6, wild: 0.6, color: FAINT }); }
  const used = {}; for (const [kind, x, z] of chart.marks) { const at = `${kind}${Math.round(X(x) / 11)},${Math.round(Y(z) / 11)}`; if (used[at]) continue; used[at] = 1; if (SIGN[kind]) SIGN[kind](c, X(x), Y(z), r); }          // marks drawn over each other would only be a smudge
  if (chart.camp) SIGN[chart.camp[2] ? 'camp' : 'start'](c, X(chart.camp[0]), Y(chart.camp[1]), r);
  // His own words beside things, wherever there is room.
  const boxes = [], write = (t, x, y, off) => {
    c.font = SOFT; const w = c.measureText(t).width; const tries = [[-w / 2, off + 14], [-w / 2, -off - 6], [off + 6, 5], [-off - 8 - w, 5]].map(([a, b]) => [clamp(x + a, 20, MAP_W - 20 - w), clamp(y + b, 30, MAP_H - 20)]);
    const [u, v] = tries.find(([a, b]) => !boxes.some(q => a < q[0] + q[2] + 4 && q[0] < a + w + 4 && b - 13 < q[1] + 4 && q[1] - 13 < b + 4)) || tries[0]; boxes.push([u, v, w]);
    c.save(); c.translate(u, v); c.rotate((r() - 0.5) * 0.05); let at = 0; for (const ch of t) { c.globalAlpha = 0.72 + r() * 0.28; c.fillStyle = COAL; c.fillText(ch, at, (r() - 0.5) * 1.3); at += c.measureText(ch).width; } c.restore(); c.globalAlpha = 1;
  };
  if (chart.camp) write(chart.camp[2] ? 'camp' : 'came in here', X(chart.camp[0]), Y(chart.camp[1]), 12);
  for (const p of Object.values(chart.places)) { const s = sized(p, k); write((PLACES[p.kind] || { name: p.kind }).name.toLowerCase(), X(p.x), Y(p.z), s * 0.85); }
  // North, in the corner.
  const nx = MAP_W - 40, ny = 56; stroke(c, [[nx, ny + 14], [nx + 1, ny - 14]], r, { w: 2, wild: 0.2 }); stroke(c, [[nx - 5, ny - 6], [nx + 1, ny - 15], [nx + 6, ny - 6]], r, { w: 1.9, wild: 0.2 }); c.font = SOFT; c.fillStyle = COAL; c.globalAlpha = 0.85; c.fillText('N', nx - 4, ny - 19); c.globalAlpha = 1;
}
