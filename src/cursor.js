// Mouse pointers drawn for this game: big, cream, with a dark edge, so they read over dark forest, snow and firelight.
const INK = '#17140f', CREAM = '#fbf1d8', ACCENT = '#f2b54a', RED = '#e0563a';

const SHAPES = {
  arrow: { at: [3, 3], draw: c => arrow(c, CREAM) },
  act: { at: [3, 3], draw: c => { arrow(c, CREAM); c.beginPath(); c.arc(24, 23, 5.2, 0, 7); edged(c, ACCENT, 2.5); } },
  tie: { at: [16, 16], draw: loop },
  no: { at: [16, 16], draw: c => { c.globalAlpha = 0.75; loop(c); c.globalAlpha = 1; line(c, [[6, 26], [26, 6]], RED); } },
};
function edged(c, fill, w) { c.lineJoin = 'round'; c.lineWidth = w; c.strokeStyle = INK; c.stroke(); c.fillStyle = fill; c.fill(); }
function arrow(c, fill) {
  c.beginPath(); [[3, 3], [3, 25], [8.6, 20], [12.4, 28.6], [16.6, 26.8], [12.9, 18.4], [20.4, 18]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
  edged(c, fill, 3.6);
}
function line(c, pts, colour) {
  for (const [w, s] of [[6, INK], [2.8, colour]]) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = s; c.stroke(); }
}
// A loop of cord with four short ticks around the exact spot.
function loop(c) {
  for (const [w, s] of [[5.4, INK], [2.6, CREAM]]) { c.beginPath(); c.arc(16, 16, 8, 0, 7); c.lineWidth = w; c.strokeStyle = s; c.stroke(); }
  for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) line(c, [[16 + x * 10.5, 16 + y * 10.5], [16 + x * 13.2, 16 + y * 13.2]], CREAM);
  c.beginPath(); c.arc(16, 16, 1.9, 0, 7); edged(c, ACCENT, 2);
}

let made = null;
const picture = (draw, k) => { const v = document.createElement('canvas'); v.width = v.height = 32 * k; const c = v.getContext('2d'); c.scale(k, k); draw(c); return v.toDataURL('image/png'); };
// Each pointer as a list of CSS values, the sharpest first. The last one works everywhere.
export function cursors() {
  if (made) return made;
  made = {};
  for (const k in SHAPES) {
    const { at, draw } = SHAPES[k], one = picture(draw, 1), two = picture(draw, 2), spot = `${at[0]} ${at[1]}`, end = k === 'tie' || k === 'no' ? 'crosshair' : 'default';
    const plain = `url("${one}") ${spot}, ${end}`, sharp = [`image-set(url("${one}") 1x, url("${two}") 2x) ${spot}, ${end}`, `-webkit-image-set(url("${one}") 1x, url("${two}") 2x) ${spot}, ${end}`];
    made[k] = sharp.find(s => window.CSS && CSS.supports('cursor', s)) || plain;
  }
  return made;
}
const shown = new WeakMap();
export function setCursor(el, kind) {
  if (shown.get(el) === kind) return;
  shown.set(el, kind); el.style.cursor = cursors()[kind];
}
