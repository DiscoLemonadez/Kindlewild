// Keeps his thoughts readable while a menu is open: they move to the nearest place that nothing covers, and go back when it closes.
const GAP = 10, WIDTHS = [620, 460, 340, 250];
const hits = (a, b) => a.left < b.right + GAP && a.right > b.left - GAP && a.top < b.bottom + GAP && a.bottom > b.top - GAP;

/** box: the element with the thoughts. covers: whatever they must stay clear of. mind: what they would rather not hide, such as the man himself. */
export function clearOf(box, covers, mind = []) {
  if (!box.children.length) return;
  const seen = es => es.map(e => (e.getBoundingClientRect ? e.getBoundingClientRect() : e)).filter(r => r.right > r.left && r.bottom > r.top), hard = seen(covers), soft = seen(mind);
  const at = (x, y, w, h) => ({ left: x - w / 2, right: x + w / 2, top: y - h, bottom: y }), put = (x, y, w) => { box.style.left = x + 'px'; box.style.bottom = innerHeight - y + 'px'; box.style.top = 'auto'; box.style.width = w + 'px'; box.spot = { x, y, w }; };
  box.style.transition = 'none';                                              // measured where it is, not on the way there
  if (!box.spot) { const r = box.getBoundingClientRect(); box.home = { x: r.left + r.width / 2, y: r.bottom }; }
  const home = box.home, now = box.spot, free = r => !hard.some(q => hits(r, q));
  if (now ? free(at(now.x, now.y, now.w, box.offsetHeight)) : free(box.getBoundingClientRect())) return;          // it is fine where it is, so it does not jump about
  let best = null, least = Infinity;
  WIDTHS.forEach((wide, i) => {
    const w = Math.min(wide, innerWidth - 2 * GAP); box.style.width = w + 'px'; const h = box.offsetHeight;
    for (let y = innerHeight - GAP; y - h >= GAP; y -= 20) for (let x = w / 2 + GAP; x <= innerWidth - w / 2 - GAP; x += 20) {
      const r = at(x, y, w, h); if (!free(r)) continue;
      const far = Math.hypot(x - home.x, y - home.y) + i * 40 + (soft.some(q => hits(r, q)) ? 400 : 0);
      if (far < least) { least = far; best = [x, y, w]; }
    }
  });
  if (best) put(...best); else release(box);
}
export function release(box) { if (!box.style.transition) return; box.spot = null; for (const k of ['left', 'bottom', 'top', 'width']) box.style[k] = ''; box.offsetWidth; box.style.transition = ''; }
