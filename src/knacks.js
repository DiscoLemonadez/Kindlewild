// What each of the five notices without being told to look. The rest of their strengths are where the rule itself is: search for is(g, '…').
import { is } from './people.js';
import { SORTS, clear, glance, sees, shown } from './animals.js';
import { readTrack } from './hunt.js';
import { berriesOn } from './food.js';
import { compass } from './shelter.js';
import { iceAt } from './season.js';
import { tryIce } from './icefall.js';
import { good, water } from './traps.js';
import { THINK, pick } from './voice.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (g, q) => compass(q.x - g.p.x, q.z - g.p.z);
// Places already noticed. Only the last few are kept, so an old run's save stays small.
function fresh(g, key) { const l = g.stats.noticed ||= []; if (l.includes(key)) return false; l.push(key); if (l.length > 60) l.shift(); return true; }
const ready = (g, k, hours) => !(g.said || {})[k] || g.t - g.said[k] >= hours * 60;
// One of several ways to say it, with the way to it put in.
const at = (g, k, q) => pick(THINK[k], g.heard).replace('{way}', toward(g, q));
const plain = (g, x, z) => shown(g, x, z) && sees(g, x, z) > 0.35;

const EYES = {
  // Whose tracks, how old and which way, on the move. Each trail once.
  hunter(g) {
    const b = g.beasts, p = g.p; if (b.hunt || g.env.light < 0.12) return;
    const q = b.tracks.find(q => q[7] !== 2 && Math.hypot(q[1] - p.x, q[2] - p.z) < 3.5 && clear(g, q) > 0.3 && !(g.stats.noticed || []).includes('t' + q[6]));
    if (!q || !ready(g, 'k_track', SORTS[q[0]] === 'moose' ? 0 : 1.2)) return;
    fresh(g, 't' + q[6]); glance(g, { x: q[1], z: q[2] }); g.mull('k_track', 0, readTrack(g, q)); (g.said.tracks2 ||= g.t);
  },
  // Berries and wet moss, from as far off as they can be seen.
  forager(g) {
    const p = g.p, w = g.world, s = g.season; if (g.env.light < 0.2) return;
    let best = null; if (!g.glance) for (const o of w.near(p.x, p.z, 26)) {
      if (o.gone || (o.kind !== 'blueberry' && o.kind !== 'cranberry')) continue; const d = far(o, p); if (d < 3 || (best && d > best.d)) continue;
      const n = o.kind === 'blueberry' ? (s.berries > 0.12 ? berriesOn(g, o) : 0) : berriesOn(g, o); if (n < 1 || ((o.left && o.left.berries) || 0) >= n) continue;
      const key = `${o.kind[0]}${Math.round(o.x / 18)},${Math.round(o.z / 18)}`; if ((g.stats.noticed || []).includes(key) || !plain(g, o.x, o.z)) continue; best = { o, d, key };
    }
    if (best && ready(g, 'k_berries', 0.15)) { fresh(g, best.key); glance(g, best.o); g.said.k_berries = g.t; g.mull('k_berrytalk', 3, at(g, best.o.kind === 'blueberry' ? 'seesBerries' : 'seesCranberries', best.o)); return; }
    if (s.ground >= 0 && !(s.snow > 0.03) && w.bank(p.x, p.z) > 30 && ready(g, 'k_moss', 4)) for (let i = 0; i < 6; i++) {
      const a = Math.random() * 6.28, r = 8 + Math.random() * 18, q = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r };
      if (w.bogmoss(q.x, q.z) > 0.5 && plain(g, q.x, q.z)) { if (!fresh(g, `m${Math.round(q.x / 24)},${Math.round(q.z / 24)}`)) return; if (!g.glance) glance(g, q); g.mull('k_moss', 4, at(g, 'seesMoss', q)); return; }
    }
    // Weather while it is still hours away.
    if (ready(g, 'k_sky', 8)) { const now = g.env.weather; if (now.rain + now.snow < 0.05) for (let m = 150; m <= 330; m += 30) { const q = g.weather.at(g.t + m); if (q.rain + q.snow > 0.12) { g.mull('k_sky', 8, THINK[q.snow > q.rain ? 'farSnow' : 'farRain']); break; } } }
  },
  // Where fish are holding, seen from the bank in passing.
  fisher(g) {
    const p = g.p, w = g.world, bank = w.bank(p.x, p.z); if (bank > 9 || bank < -0.3 || g.env.light < 0.12 || (g.season.ice || 0) > 0.02 || !ready(g, 'k_pool', 1.5)) return;
    const a = Math.random() * 6.28; for (let r = 1; r < 13; r += 1) { const q = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; if (w.bank(q.x, q.z) > -0.5) continue;
      const s = water(g, q.x, q.z); if (good(g, s) && plain(g, q.x, q.z) && fresh(g, 'w' + s.key)) { glance(g, q); g.mull('k_pool', 1.5, at(g, s.still ? 'seesRises' : 'seesPool', q)); } return; }
  },
};
// Bad ice is seen a step or two before it is stood on. An order to walk stops there, and going on is his own choice.
function readIce(g) {
  const p = g.p, w = g.world; if (!g.moving || !(g.season.ice > 0.005) || w.bank(p.x, p.z) > 4) return;
  let x, z, there = false; for (let d = 0.6; d < 2.7 && !there; d += 0.5) { x = p.x + Math.sin(p.dir) * d; z = p.z + Math.cos(p.dir) * d; there = w.bank(x, z) < -0.15 && iceAt(g, x, z) >= 0.015; }
  if (!there) return;
  const how = tryIce(g, { x, z }); if (how === 'sound') { g.mull('k_icegood', 14, THINK.readsGoodIce); return; }
  if (how === 'holds' || !ready(g, 'k_ice', 0.3)) return; g.mull('k_ice', 0.3, THINK.readsBadIce, 'bad'); if (g.current && g.current.phase === 'walk') g.stop(true);
}
export function notice(g, real) {
  if (g.asleep || g.moment || g.plight) return; g.said ||= {}; g.heard ||= {};
  if (is(g, 'fisher') && (g._ice = (g._ice || 0) - real) < 0) { g._ice = 0.15; readIce(g); }
  const eyes = EYES[g.who.id]; if (!eyes || (g._eyes = (g._eyes || 0) - real) > 0) return; g._eyes = 0.9; eyes(g);
}
