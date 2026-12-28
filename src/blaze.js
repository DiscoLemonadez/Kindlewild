// Sparks: a fire too big, too close or upwind of a dry roof can set it smoldering, and then burning.
import { THINK } from './voice.js';
import { ITEMS } from './items.js';
import { isCloth } from './canvas.js';
import { flames } from './fire.js';
import { isRoof, footprint, local } from './shelter.js';
import { snowOn, snowAt } from './season.js';
import { hurt } from './hurts.js';
import { ifHurts } from './injuries.js';
import { asking, told } from './risk.js';
import { remember } from './journal.js';
import { into } from './roofing.js';
import { covers, ofBuilding } from './rooms.js';
import { LODGES } from './lodges.js';
import { clamp, smooth } from './rng.js';

const rnd = () => Math.random();
/* What can burn. unit: how many layers go at a time, so that any size takes about ten minutes. holds: is this spot inside it. layers: the property that burns away. wet: the property that says how damp it is. near: metres from a spot to its edge.
   A new kind of building joins in with a line here. */
export const BURNS = {
  hut: { layers: 'debris', wet: 'debrisWet', ready: t => t.debris > 0, near: (t, x, z) => { const dx = x - t.x, dz = z - t.z, v = Math.abs(dx * Math.cos(t.rot) - dz * Math.sin(t.rot)), u = Math.abs(dx * Math.sin(t.rot) + dz * Math.cos(t.rot)); return Math.hypot(Math.max(0, v - 0.85), Math.max(0, u - 1.2)); } },
  leanto: { layers: 'thatch', wet: 'thatchWet', ready: t => t.ribs > 0 && t.thatch > 0, near: roofGap },
  // The roof of a building. A fire indoors sits a man's height below it, and brush walls catch as easily as the roof does.
  roof: { layers: 'cover', wet: 'coverWet', ready: t => t.cover > 0 && !t.skin, unit: t => Math.max(1, Math.ceil(covers(t) / 8)), holds: (t, x, z) => beside(t, x, z) <= 0, near: (t, x, z) => { const d = beside(t, x, z); return t.style === 'brush' ? Math.min(Math.abs(d), Math.hypot(Math.max(0, d), 1.4)) : Math.hypot(Math.max(0, d), 1.5); } },
  // One square of a roof. A roof is many of these, so each carries only a part of the risk.
  slab: { layers: 'cover', wet: 'coverWet', part: 0.25, ready: t => t.cover > 0, near: (t, x, z) => { const [u, v] = into(t, x, z); return Math.hypot(Math.max(0, Math.abs(u) - 0.5), Math.max(0, Math.abs(v) - 0.5), 1.5); } },
  // Wigwams, A-frames and pit houses burn by their skin, which is the last thing laid on them. Snow does not burn, and earth keeps most sparks off.
  lodge: { layers: 'done', wet: 'skinWet', ready: t => skinOn(t) > 0, left: skinOn, unit: t => Math.max(1, Math.ceil(LODGES[t.kind].stages[LODGES[t.kind].cover].n / 8)), holds: (t, x, z) => shellGap(t, x, z) <= 0, near: (t, x, z) => { const d = shellGap(t, x, z), K = LODGES[t.kind], mouth = K.open && (x - t.x) * Math.sin(t.rot) + (z - t.z) * Math.cos(t.rot) > K.size[1] / 4 - 0.1; return Math.hypot(d, d < 0 ? 0.8 : 0) + (K.half ? 1.2 : mouth ? 0.9 : 0); } },
};
function skinOn(t) { const K = LODGES[t.kind]; if (t.kind === 'snowhut' || K.cover === undefined) return 0; let under = 0; for (let i = 0; i < K.cover; i++) under += K.stages[i].n; return Math.max(0, t.done - under); }
// How far outside the shell a spot is. Below zero is indoors.
function shellGap(t, x, z) { const K = LODGES[t.kind], dx = x - t.x, dz = z - t.z; if (K.round) return Math.hypot(dx, dz) - K.round; const c = Math.cos(t.rot), s = Math.sin(t.rot), h = K.half || 1.35, u = Math.abs(dx * c - dz * s) - h, v = Math.abs(dx * s + dz * c) - h; return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v); }
const left = (t, B) => (B.left ? B.left(t) : t[B.layers]);
function strip(g, t, B, n) { n = Math.min(n, left(t, B)); t[B.layers] -= n; if (t.laid) t.laid.splice(t.laid.length - n, n); else if (t.skin) t.skin.splice(t.skin.length - n, n); if (t.moss) { t.moss = Math.min(t.moss, t.thatch >> 1); t.mud = Math.min(t.mud || 0, t.moss); } g.touch(t); }
// How far outside the walls a spot is. Below zero is indoors.
function beside(t, x, z) { const u = Math.abs(x - t.x) - t.w / 2, v = Math.abs(z - t.z) - t.d / 2; return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v); }
const unit = (t, B) => (B.unit ? B.unit(t) : 1), white = (g, t) => (t.type === 'roof' || t.type === 'slab' || t.type === 'lodge' ? g.season.snow || 0 : snowOn(g, t));
// To the wall and roof, not to the open side: that is where a fire belongs.
function roofGap(t, x, z) { const f = footprint(t), p = local(t, x, z); return Math.hypot(Math.max(0, Math.abs(p.u) - f.half), p.v < 0 ? -p.v : Math.max(0, p.v - f.to)); }
export const alight = t => !!(t.smolder > 0);
const dryness = (g, t, B) => (1 - 0.2 * (t.mud || 0)) * clamp((1 - (t[B.wet] || 0) * 1.5) * (1 - 0.7 * smooth(0.3, 0.9, g.fuel.fine)), 0, 1) * (1 - smooth(0.02, 0.12, white(g, t))) * (1 - smooth(0.05, 0.5, g.env.weather.rain + g.env.weather.snow * 0.5));
// The chance per hour that a spark from this fire takes hold. A tarp gets its holes easily. A shelter is hours of work, so it hardly ever catches: about one night in thirty beside a careless fire, and never worse than one in twenty-five.
const RARE = 0.04, MOST = 0.005;
export function sparkRisk(g, f, t, B = isCloth(t) ? undefined : BURNS[t.type]) {
  if (!flames(f.fire)) return 0;
  const gap = B ? B.near(t, f.x, f.z) : t.type === 'roof' ? BURNS.roof.near(t, f.x, f.z) : roofGap(t, f.x, f.z); if (gap > 4.5) return 0;
  const w = g.env.weather, dx = t.x - f.x, dz = t.z - f.z, d = Math.hypot(dx, dz) || 1, still = 1 - (f.still ?? 0.5), blow = (dx * Math.sin(w.from) + dz * Math.cos(w.from)) / d * w.wind * still;
  const guard = (f.fire.ring ? 0.35 : 1) * (1 - 0.18 * Math.min(3, f.fire.wind)) * (f.pit ? 0.5 : 1), heat = f.fire.heat;
  const sparks = 0.6 * smooth(11, 19, heat) * Math.exp(-gap / (0.8 + Math.max(0, blow) * 0.12)) * clamp(1 + blow * 0.18, 0.3, 3), touch = gap < 0.45 ? 0.9 * smooth(3, 8, heat) * (1 - gap / 0.45) : 0;
  return B ? (B.part || 1) * Math.min(MOST, (sparks + touch) * guard * dryness(g, t, B) * RARE) : (sparks + touch) * guard * (g.env.weather.rain > 0.1 ? 0 : 0.8);
}
export function stepBlaze(g, dt) {
  const fires = g.things.filter(t => t.type === 'fire' && t.fire.heat > 3);
  for (const t of [...g.things]) {
    const cloth = isCloth(t), B = cloth ? undefined : BURNS[t.type]; if (!B && !cloth) continue; if (cloth) t.smolder = 0;          // cloth gets holes, it does not burn down
    for (const k of ['coverWet', 'skinWet']) if (t[k] > 0) t[k] = Math.max(0, t[k] - dt * 0.0006);
    if (t.smolder > 0) { burn(g, t, B, dt); continue; }
    if (cloth || B.ready(t)) for (const f of fires) {
      const risk = sparkRisk(g, f, t, B); if (!risk || rnd() >= risk * dt / 60) continue;
      if (cloth) { t.holes = Math.min(0.7, (t.holes || 0) + 0.07 + rnd() * 0.05); g.touch(t); if (near(g, t, 9) && !g.asleep) g.mull('tarphole', 1, THINK.tarpHole, 'bad'); }
      else { t.smolder = 0.02; t.weak = rnd() < 0.3; t.from = { x: f.x, z: f.z }; g.touch(t); }
      break;
    }
  }
}
const near = (g, t, r) => Math.hypot(t.x - g.p.x, t.z - g.p.z) < r;
function burn(g, t, B, dt) {
  const w = g.env.weather, dry = dryness(g, t, B), inside = g.inside === t || g.env.roof.thing === t;
  if (!t.told && (g.asleep ? near(g, t, 7) && t.smolder > 0.3 && rnd() < dt * 0.35 : near(g, t, 16) && t.smolder > 0.06)) {
    t.told = true; if (g.asleep) g.wake(THINK.smokeWake, 'bad'); else g.say(t.blaze ? THINK.ablaze : THINK.smolder, 'bad');
    if (g.current && g.current.phase === 'work') g.stop(true);                    // whatever it was, it can wait
  }
  if (!t.blaze) {
    if (t.weak && t.smolder > 0.22) return quench(g, t, true);
    t.smolder += dt * (dry > 0.15 ? 0.07 * dry * (1 + w.wind * 0.04) : -0.05);
    if (t.smolder <= 0) return quench(g, t, true);
    if (t.smolder >= 1) { t.blaze = true; t.ate = 0; g.touch(t); g.emit('noise'); if (near(g, t, 25)) { if (g.asleep && near(g, t, 9)) g.wake(THINK.ablaze, 'bad'); else if (!g.asleep) g.say(THINK.ablaze, 'bad'); if (g.current && g.current.phase === 'work' && !g.current.douse) g.stop(true); } }
    return;
  }
  if (inside) { if (g.lying) g.getUp(); if (!t.burned) { t.burned = true; hurt(g, 'burn', rnd() < 0.5 ? 'armL' : 'armR', 0.35 + rnd() * 0.3); g.say(told(g, 'burnedOut'), 'bad'); } }
  t.ate += dt * (0.4 + 0.6 * dry) / 1.3; if (w.rain > 0.6 && rnd() < dt * 0.05 * w.rain) return quench(g, t, true);
  if (t.ate >= 1) { t.ate = 0; strip(g, t, B, unit(t, B)); if (!(left(t, B) > 0)) ruin(g, t, B); }
}
function quench(g, t, alone) {
  t.smolder = 0; t.blaze = t.told = t.weak = t.burned = false; g.touch(t); if (near(g, t, 16) && !g.asleep) g.say(alone ? THINK.wentOut : THINK.putOut, 'good');
}
const SAFE = new Set(['stone', 'chert', 'slate', 'sandstone', 'flake', 'pebble', 'pot', 'steel', 'axe', 'knife', 'saw', 'ferro', 'wire', 'spade', 'whetstone', 'salt', 'hooks', 'stoneknife', 'slateknife', 'fatlamp']);
// What comes through a fire. Stone and iron do. Most of the rest does not.
export function charred(items) {
  const lost = []; for (const s of items) { if (SAFE.has(s.id) || (ITEMS[s.id].holds && ITEMS[s.id].metal)) continue; const n = Math.min(s.n, Math.round(s.n * (0.6 + rnd() * 0.6))); if (n) { s.n -= n; lost.push(ITEMS[s.id].name.toLowerCase()); } }
  return lost;
}
function ruin(g, t, B) {
  const lost = [];
  for (const q of [...g.things]) if (q !== t && q.items && !(q.type === 'store' && q.kind === 'pit') && (B.holds ? B.holds(t, q.x, q.z) : B.near(t, q.x, q.z) < 0.35)) {
    lost.push(...charred(q.items)); q.items = q.items.filter(s => s.n > 0); if (q.loft || (!q.items.length && q.type === 'pile' && !q.stack)) { for (const s of q.items) g.drop(s.id, s.n, 0, s, q.x, q.z); g.removeThing(q); } else g.touch(q);
  }
  if (g.inside === t) g.getUp();
  // Brush walls go with their roof. Poles are half eaten, and logs only char.
  if (t.type === 'roof') for (const q of g.things.filter(q => q.type === 'wall' && q.b === ofBuilding(t))) { if (q.style === 'brush') g.removeThing(q); else if (q.style === 'pole') { q.done = Math.max(0, q.done - 1 - Math.round(rnd())); g.touch(q); } else if (q.chink) { q.chink = 0; g.touch(q); } }
  if (t.type === 'slab') { t.poles = 0; for (const q of g.things) if (q.type === 'slab' && q !== t && q.cover && !(q.smolder > 0) && Math.hypot(q.x - t.x, q.z - t.z) < 1.2 && dryness(g, q, B) > 0.2 && rnd() < 0.5) { q.smolder = 0.3; q.from = { x: t.x, z: t.z }; g.touch(q); } }          // it creeps from square to square
  if (t.kind === 'pithouse') { t.done = LODGES.pithouse.stages[0].n; t.smolder = 0; t.blaze = t.told = t.burned = false; g.touch(t); }      // the hole is still there
  else g.removeThing(t);
  for (let i = 0; i < 5; i++) g.marks.ash(t.x + (rnd() - 0.5) * 1.6, t.z + (rnd() - 0.5) * 1.6, 0.5);
  g.drop('stone', t.hot > 0 ? 4 : 0, 0, undefined, t.x, t.z); g.emit('pack'); remember(g, 'close', 'blaze');
  const b = g.body; b.mood = Math.max(0, b.mood - 15);
  if (near(g, t, 40)) g.say(lost.length ? `${THINK.ruined[Math.floor(rnd() * THINK.ruined.length)]} The ${[...new Set(lost)].slice(0, 3).join(', the ')} went with it.` : THINK.ruined, 'bad'); else (g.lostCamp ||= []).push({ x: t.x, z: t.z });
}
// Coming home to ashes.
export function homecoming(g) { for (const q of g.lostCamp || []) if (Math.hypot(q.x - g.p.x, q.z - g.p.z) < 14 && !g.asleep) { g.lostCamp = g.lostCamp.filter(o => o !== q); g.say(THINK.ashes, 'bad'); return; } }

// ---------- putting it out ----------
export function douseEntries(g, t, at) {
  if (t.type === 'wall') t = g.things.find(q => q.type === 'roof' && ofBuilding(q) === t.b && q.smolder > 0) || t;
  const B = BURNS[t.type]; if (!B || !(t.smolder > 0)) return [];
  const big = t.type === 'roof' || t.type === 'slab' || t.type === 'lodge', across = t.type === 'lodge' ? LODGES[t.kind].size[0] / 2 : Math.max(t.w, t.d); if (big) at = { x: t.x, z: t.z };
  const e = [], dull = (k, wet) => () => {
    const was = t.blaze; if (was) { t.fought = (t.fought || 0) + k; if (t.fought >= 1) { t.blaze = false; t.fought = 0; t.smolder = 0.4; g.touch(t); } } else t.smolder -= k;
    if (wet) t[B.wet] = Math.min(1, (t[B.wet] || 0) + wet);
    if (was && !asking(g) && rnd() < 0.22) hurt(g, 'burn', rnd() < 0.5 ? 'handL' : 'handR', 0.2 + rnd() * 0.25, THINK.burn);
    if (!t.blaze && t.smolder <= 0) { quench(g, t); }
  };
  const put = (label, time, met, done, more) => e.push({ label, time, met, at, reach: big ? across / 2 + 1.2 : 1.9, pose: 'kneel', douse: true, sound: 'rustle', done, can: () => (t.gone || !(t.smolder > 0) ? 'It’s out.' : null), ...more });
  const wet = g.goods().filter(s => s.water >= 0.2 && !s.brew).sort((a, b) => b.water - a.water)[0];
  if (wet) put(`Throw the water from the ${ITEMS[wet.id].name.toLowerCase()} on it`, 0.3, 4, () => { const k = wet.water; wet.water = 0; g.emit('pack'); dull(k * 0.9, k * 0.12)(); }, { sound: 'water', note: 'Puts out more than anything else will' });
  if (snowAt(g, at.x, at.z) > 0.06) put('Throw snow on it', 0.6, 5, dull(0.4, 0.06), { rep: 'douse', sound: 'dig' });
  put(t.blaze ? 'Beat at the flames' : 'Beat it out with my hands and a bough', 0.8, 6, dull(t.blaze ? 0.24 : 0.34), { rep: 'beat', scorch: t.blaze, risk: t.blaze ? ifHurts('I could burn my hands') : '' });
  put('Tear out what is burning', 1, 6, () => { strip(g, t, B, 2 * unit(t, B)); if (!(left(t, B) > 0)) { quench(g, t); return; } dull(t.blaze ? 0.6 : 1)(); }, { note: 'Saves the rest, and costs me two layers of it', scorch: t.blaze, risk: t.blaze ? ifHurts('I could burn my hands') : '' });
  return e;
}
export const patchEntry = (g, t, at) => (t.holes > 0 ? { label: 'Patch the burn holes in the tarp', time: 5, met: 1.8, at, reach: 1.3, pose: 'reach', why: g.has('sewing') || (g.has('bark') && g.has('cord')) ? null : 'Needs a sewing kit, or birch bark and cord', done: () => { if (!g.has('sewing')) { g.take('bark'); g.take('cord'); } t.holes = 0; g.touch(t); g.say(THINK.patchedTarp); } } : null);
// Said when he looks over a spot or a fire: is anything too close?
export function tooClose(g, f) { for (const t of g.things) { const B = BURNS[t.type]; if (B && B.ready(t) && B.near(t, f.x, f.z) < 0.6) return 'That’s awfully close to the roof.'; } return ''; }
