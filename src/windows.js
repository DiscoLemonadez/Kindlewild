// Windows and low walls. A window is a gap in one piece of wall, framed so the ends of the logs or poles stay put. Open, it lets in light and draft,
// lets out some smoke, warmth and view, and is a way in for animals. Something hung over it stops most of that again.
import { ITEMS } from './items.js';
import { THINK } from './voice.js';
import { STYLES, TALL, stepsOf, isUp, onSite, fetch, many, kinds, WORD } from './rooms.js';

export const SILL = 1.07, LINTEL = 1.53, HALF = 0.3;          // the opening, in metres above the foot of the wall and to each side of its middle
export const LOW = 0.9;          // a low wall: over the waist of someone sitting, well under the eyes of someone standing
// What can hang over a window, and how much of the draft it stops.
export const COVERS = { hide: 0.93, scraped: 0.93, leather: 0.95, tarp: 0.96, bark: 0.88, boughs: 0.7 };
const lower = id => ITEMS[id].name.toLowerCase();

/** true where a finished wall has a window with nothing over it. */
export const isOpen = t => !!t.gap && !t.shut && isUp(t);
/** How much of what the wall stops it still stops, with its window as it is now. */
export const windowStop = t => (!t.gap || !isUp(t) ? 1 : t.shut ? 1 - 0.3 * (1 - COVERS[t.shut.id]) : 0.7);
/** The share of the wind that comes into a room by its windows. The ones facing it count most, and a second one opposite gives it a way through. */
export function draft(room, from) {
  let front = 0, rest = 0;
  for (const t of room.walls) if (t.gap && isUp(t)) {
    const k = t.shut ? 1 - COVERS[t.shut.id] : 1; let nx = Math.sin(t.rot), nz = Math.cos(t.rot); if ((t.x - room.x) * nx + (t.z - room.z) * nz < 0) { nx = -nx; nz = -nz; }
    const face = -nx * Math.sin(from) - nz * Math.cos(from); if (face > 0.3) front += k; else rest += k;
  }
  return Math.min(0.35, front * 0.09 + rest * 0.03 + Math.min(front, rest) * 0.05);
}
/** Open windows in a room, a covered one counting for the little it leaks. */
export const openings = room => (room && room.walls ? room.walls.reduce((n, t) => n + (t.gap && isUp(t) ? (t.shut ? 1 - COVERS[t.shut.id] : 1) : 0), 0) : 0);

/** Whatever hangs over the window comes off and lies on the ground. */
export function takeCover(g, t, x = g.p.x, z = g.p.z) { if (!t.shut) return; const { id, wet, keep } = t.shut; t.shut = null; g.drop(id, 1, wet || 0, keep || {}, x, z); }
/** Before a wall changes into something else: no window, no cover, and the frame is firewood again. */
export function noWindow(g, t) { takeCover(g, t); if (t.gap && t.style !== 'brush' && isUp(t)) { t.done--; g.drop('sticks', 1, 0.2, undefined, g.p.x, g.p.z); } t.gap = 0; }

// How long it takes to cut one, in minutes, and what does it.
const CUT = { log: 16, stack: 13, pole: 7, brush: 2.5 };
const chops = g => ['axe', 'saw', 'hatchet'].find(id => g.has(id));
export function windowEntries(g, t, at, job) {
  if (t.type !== 'wall' || t.door || !t.done) return; const by = { reach: 1.2 };
  if (t.low) {
    if (isUp(t)) job('Build it up to full height', 1, 3, () => {
      const had = stepsOf(t).length, spare = t.style === 'pole' ? 'sticks' : t.style === 'brush' ? 'boughs' : null; t.low = false; if (t.full) t.tall = t.full; else delete t.tall; delete t.full;
      if (spare) { t.done = 1; g.drop(spare, 1, 0.2, undefined, g.p.x, g.p.z); } else t.done = had; g.touch(t);
    }, { ...by, note: 'Then it needs more material' });
    return;
  }
  if (!isUp(t)) return;
  if (!t.gap) {
    if (t.tops || (t.len || 1) < 0.96 || (t.tall ?? TALL) < LINTEL + 0.06) return;
    const brush = t.style === 'brush', tool = chops(g), fast = tool === 'saw' ? 0.8 : tool === 'hatchet' ? 1.6 : 1;
    job('Cut a window here', CUT[t.style] * (brush ? 1 : fast), brush ? 3 : 4.8, () => { if (!brush) { if (!fetch(g, t, 'sticks')) return; } t.gap = 1; if (t.style === 'log' || t.style === 'stack') g.drop('split', 2, 0.25, undefined, g.p.x, g.p.z); if (!brush) t.done = stepsOf(t).length; g.gain('shelter', 0.05); g.touch(t); g.say(THINK.windowCut, 'good'); },
      { ...by, pose: tool === 'saw' ? 'saw' : 'chop', sound: brush ? 'rustle' : tool === 'saw' ? 'saw' : 'chop', why: brush ? (g.edge() ? null : 'Needs something with an edge') : !tool ? 'Needs an axe, a saw or a stone hatchet' : onSite(g, t, 'sticks') ? null : 'Needs a bundle of sticks for the frame', note: brush ? 'Light and a view. It lets in the wind too' : 'Light and a view, and wind too. Sticks frame it, so the cut ends stay put', can: () => (brush || onSite(g, t, 'sticks') ? null : 'I need sticks to frame it.') });
    return;
  }
  if (t.shut) { job(`Take the ${lower(t.shut.id)} off the window`, 0.5, 2.2, () => { takeCover(g, t); g.touch(t); g.say(THINK.windowOpen); }, { ...by, pose: 'reach', sound: 'rustle', note: 'Light and air' }); }
  else {
    const have = Object.keys(COVERS).filter(id => onSite(g, t, id));
    for (const id of have) job(have.length > 1 ? `With the ${lower(id)}` : `Cover the window with the ${lower(id)}`, 1.2, 2.4, () => { const s = g.has(id) ? g.stack(id) : null, keep = s ? kept(s) : {}, got = s ? g.take(id, 1, s) : fetch(g, t, id); if (!got) return; t.shut = { id, wet: got.wet || 0, keep }; g.touch(t); g.say(THINK.windowShut, 'good'); },
      { ...by, ...(have.length > 1 ? { in: 'Cover the window' } : {}), pose: 'reach', sound: 'rustle', note: id === 'boughs' ? 'Stops some of the draft' : 'Stops most of the draft, and the view' });
    if (!have.length) job('Cover the window', 1, 2.4, () => {}, { ...by, why: 'Needs a hide, bark, boughs or a tarp' });
  }
  const fill = { log: 'round', stack: 'round', pole: 'pole', brush: 'sticks' }[t.style], there = () => kinds(fill).find(k => onSite(g, t, k) > 0);
  job('Close up this window', 4, 4, () => { if (!fetch(g, t, there() || fill)) return; noWindow(g, t); g.touch(t); }, { ...by, sound: 'wood', why: there() ? null : `Needs ${many(fill, 1).replace(/^1/, 'one')} beside it`, note: 'Solid wall again', can: () => (there() ? null : `I’m out of ${WORD[fill][1]}.`) });
}
const kept = s => { const { id, n, wet, x, y, at, ...rest } = s; return rest; };
