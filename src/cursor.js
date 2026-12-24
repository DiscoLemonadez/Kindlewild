// Mouse pointers drawn for this game: a small dot on the exact spot. A dark edge keeps it clear over dark forest, snow and firelight.
const INK = '#17140f', CREAM = '#fbf1d8', ACCENT = '#f5b54c', RED = '#e8674a';

const SHAPES = {
  arrow: c => dot(c, 2.4, CREAM),
  act: c => dot(c, 3.2, ACCENT),
  tie: c => { dot(c, 2.4, CREAM); line(c, () => c.arc(16, 16, 8, 0, Math.PI * 2), CREAM, [4.6, 3.78]); },              // a loop of cord
  no: c => line(c, () => { c.moveTo(12, 12); c.lineTo(20, 20); c.moveTo(20, 12); c.lineTo(12, 20); }, RED),
};
function dot(c, r, colour) { for (const [w, s] of [[r + 1.1, INK], [r, colour]]) { c.beginPath(); c.arc(16, 16, w, 0, 7); c.fillStyle = s; c.fill(); } }
function line(c, path, colour, dash) {
  c.lineCap = dash ? 'butt' : 'round';
  for (const [w, s] of [[4, INK], [1.9, colour]]) { c.beginPath(); path(); c.setLineDash(dash && s !== INK ? dash : []); c.lineWidth = w; c.strokeStyle = s; c.stroke(); }
}

let made = null;
const picture = (draw, k) => { const v = document.createElement('canvas'); v.width = v.height = 32 * k; const c = v.getContext('2d'); c.scale(k, k); draw(c); return v.toDataURL('image/png'); };
// Each pointer as a list of CSS values, the sharpest first. The last one works everywhere.
export function cursors() {
  if (made) return made;
  made = {};
  for (const k in SHAPES) {
    const draw = SHAPES[k], one = picture(draw, 1), two = picture(draw, 2), spot = '16 16', end = k === 'tie' || k === 'no' ? 'crosshair' : 'default';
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
