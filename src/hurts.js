// What can go wrong with a body out here, over hours and days: cuts, burns, blisters, sprains, frostnip, and bad water or food.
// None of it kills quickly. It costs sleep, water, warmth and strength, and it goes better when it is looked after.
// Every rate here is per hour in the game, so it comes out the same at any step size.
import { THINK } from './voice.js';
import { aging } from './items.js';
import { clamp, smooth } from './rng.js';
import { hindrance, waterShare, DRY } from './body.js';
import { GARMENTS, feetCovered } from './furs.js';
import { INJURY } from './injuries.js';
import { FATAL } from './ford.js';
import { afoot, asking, dared, gamble, marks, pledged } from './risk.js';

const rnd = () => Math.random();
const PART = { head: 'head', chest: 'ribs', armL: 'left arm', armR: 'right arm', handL: 'left hand', handR: 'right hand', legL: 'left shin', legR: 'right shin', footL: 'left heel', footR: 'right heel' };
const OPEN = { cut: 1, burn: 1, blister: 1 };                        // broken skin, so it can turn bad
export const hurtName = q => (q.kind === 'sprain' ? 'ankle' : q.kind === 'frost' ? (q.part[0] === 'h' ? 'frostnipped fingers' : 'frostnipped toes') : `${q.kind} on my ${PART[q.part]}`);

/* One hurt: { kind, part, size 0..1, dirt 0..1, bug 0..1 (how far it has gone bad), cover (hours left in the dressing), aid, age in hours } */
// In a run that is being played it only counts when he was asked first and went on anyway.
export function hurt(g, kind, part, size, how) {
  if (!marks(g)) return;
  const b = g.body, all = b.hurts || (b.hurts = []), old = all.find(q => q.kind === kind && q.part === part);
  if (old) { old.size = clamp(Math.max(old.size, size) + 0.1, 0, 1); old.dirt = Math.max(old.dirt, 0.3); old.cover = 0; }
  else all.push({ kind, part, size: clamp(size, 0.05, 1), dirt: OPEN[kind] ? (kind === 'cut' ? 0.25 + rnd() * 0.35 : 0.2 + rnd() * 0.15) : 0, bug: 0, cover: 0, age: 0 });
  mirror(b);
  if (how) g.say(how, 'bad');
  g.emit('hurt');
}
// b.hand and b.bound are what the rest of the game reads for a hurt hand.
function mirror(b) {
  const q = (b.hurts || []).filter(q => OPEN[q.kind] && q.part[0] === 'h' && q.part !== 'head').sort((a, c) => c.size - a.size)[0];
  b.hand = b.handSeen = q ? q.size : 0; b.bound = !!q && q.cover > 0;
}

// With injuries off, nothing is left on him, not even from a run saved before.
export function soothe(b) { b.hurts = []; b.hand = b.handSeen = b.nipH = b.nipF = b.rub = 0; b.bound = false; }

export function stepHurts(g, dt) {
  if (!INJURY.on) soothe(g.body);
  const b = g.body, env = g.env, h = dt / 60, all = b.hurts || (b.hurts = []);
  if (b.hand > (b.handSeen || 0) + 0.01) { all.push({ kind: 'cut', part: 'handL', size: b.hand, dirt: b.bound ? 0.08 : 0.4, bug: 0, cover: b.bound ? 24 : 0, age: 0 }); mirror(b); }      // from a run saved before hurts were kept one by one
  const rest = g.asleep || g.lying || g.sitting, fed = b.quick > 400, work = g.met > 2.6;
  let worst = 0;
  for (const q of all) {
    const was = q.bug; q.age += h;
    if (q.cover > 0) { q.cover = Math.max(0, q.cover - h * (work || env.rain > 0.2 ? 1.5 : 1)); if (!q.cover) q.sealed = q.splint = false; if (!q.cover && !g.asleep && OPEN[q.kind]) g.mull('dressing', 8, THINK.oldDressing); }
    if (OPEN[q.kind]) {
      if (q.kind === 'blister' && b.feet > 0.3) q.dirt = Math.min(0.6, q.dirt + h * 0.012);
      q.dirt = clamp(q.dirt + h * (q.cover > 0 ? (work ? 0.0015 : -0.002) : (work ? 0.006 : 0) - 0.003), 0, 0.9);
      if (q.age > 14 && q.dirt > 0.15) q.bug = Math.min(1, q.bug + h * 0.016 * (q.dirt - 0.15) / 0.4 * (0.45 + q.size) * (fed ? 1 : 1.25));
      else q.bug = Math.max(0, q.bug - h * 0.009 * (rest ? 1.6 : 1) * (q.aid ? 1.4 : 1));
      if (q.bug > 0.18 && q.bug < 0.5 && q.dirt > 0.15) g.mull('festers', 14, THINK.festers, 'bad');
      if (q.bug >= 0.5) g.mull('fever', 14, THINK.fever, 'bad');
      if (was >= 0.45 && q.bug < 0.45) g.mull('fevergone', 10, THINK.feverGone, 'good');
      worst = Math.max(worst, q.bug);
    }
    const heal = { cut: q.cover > 0 ? 0.006 : 0.003, burn: q.cover > 0 ? 0.0045 : 0.0025, blister: b.feet > 0.3 ? 0 : 0.01, sprain: rest ? 0.006 : g.moving ? (q.splint ? 0.0015 : 0) : 0.003, bruise: 0.006, frost: b.numb < 0.4 ? 0.007 : 0 }[q.kind] || 0.004;
    if (q.bug < 0.3) q.size -= h * heal * (fed ? 1 : 0.6) * (q.kind === 'sprain' && q.cover > 0 ? 1.2 : 1);
  }
  if (all.some(q => q.size <= 0.04)) { b.hurts = all.filter(q => q.size > 0.04); g.mull('healed', 12, THINK.healed); }
  mirror(b);
  b.fever = Math.max(smooth(0.4, 0.95, worst), (b.sick || 0) * 0.3);
  // Left alone for days, blood poisoning can end it. He has been told, more than once, and it is still a small chance.
  if (worst > 0.92) { b.rot = (b.rot || 0) + h; if (b.rot > 36 && rnd() < FATAL.fester * h / 24) { g.end('fester'); return; } } else b.rot = Math.max(0, (b.rot || 0) - h * 2);

  // Skin freezes when the hands or feet have been numb in deep cold for an hour or so.
  const nip = (key, on, part) => {
    b[key] = clamp((b[key] || 0) + h * (on > 0 ? on : -1.5), 0, 1);
    if (b[key] >= 1 && asking(g)) { b[key] = 0.55; gamble(g, 'frost', 1.4, () => hurt(g, 'frost', part, 0.25 + rnd() * 0.2, part[0] === 'h' ? THINK.nipHands : THINK.nipFeet)); }
    else if (b[key] >= 1) { b[key] = 0.4; const q = b.hurts.find(q => q.kind === 'frost' && q.part === part); if (q) q.size = Math.min(0.9, q.size + 0.07); else hurt(g, 'frost', part, 0.25); g.mull('nip' + part, 3, part[0] === 'h' ? THINK.nipHands : THINK.nipFeet, 'bad'); }
  };
  if (INJURY.on) nip('nipH', env.temp < 22 && b.numb > 0.5 && env.fire < 30 ? 0.5 + (22 - env.temp) / 30 : 0, 'handR');
  const boots = b.off.boots ? 31 : (b.feet > 0.3 ? 26 : -4) - feetCovered(b); if (INJURY.on) nip('nipF', env.temp < boots && env.fire < 30 && !(g.inside && g.inside.type === 'hut') && !(env.lying && env.cover > 3) ? 0.35 + (boots - env.temp) / 45 : 0, 'footL');

  // Strong wind breaks the tops out of dead trees. The first one misses.
  const wind = env.weather.wind;
  if (wind > 10 && rnd() < h * (asking(g) && dared(g, 'wind') ? 0.35 : 0.08) * smooth(10, 24, wind) && (rest || !g.moving)) for (const o of g.world.near(g.p.x, g.p.z, 8.5)) if ((o.kind === 'snag' || o.kind === 'char') && !o.gone) { limb(g, o); break; }
  // Work and brush wear holes in cloth, the outer layer first.
  const busy = g.current && g.current.phase === 'work' && /chop|saw|reach/.test(g.current.pose || ''), brush = g.moving > 1 && (g.brushy = (g.brushy || 0) - dt) < 0 ? (g.brushy = 3, g._thick = [...g.world.near(g.p.x, g.p.z, 1.6)].some(o => !o.gone && /dwarf|willow|snag/.test(o.kind))) : g.moving > 1 && g._thick;
  if (busy || brush) tear(g, h * (busy ? 0.012 : 0.02));
  stepIll(g, h);
}
export function tear(g, k) {
  const b = g.body, piece = !b.off.jacket ? 'jacket' : !b.off.sweater ? 'sweater' : 'shirt', t = b.torn || (b.torn = { shirt: 0, sweater: 0, jacket: 0 }), was = t[piece];
  if (b.off[piece]) return;                                                                    // only long underwear on
  t[piece] = Math.min(1, was + k); if (!b.off.shirt) t.shirt = Math.min(1, t.shirt + k * 0.35);                   // knees and cuffs go with the rest
  if (was < 0.3 && t[piece] >= 0.3 || was < 0.65 && t[piece] >= 0.65) g.say(THINK.torn, 'bad');
}
export function limb(g) {
  const b = g.body, roof = g.inside && g.inside.type === 'hut' ? g.inside : g.env.roof.thing, first = !b.limbs, a = rnd() * 6.28;
  b.limbs = (b.limbs || 0) + 1; g.emit('noise');
  const sure = asking(g) ? dared(g, 'wind') : 'push';
  if (first || !INJURY.on || !sure || rnd() < (sure === 'slow' ? 0.85 : 0.5)) { g.drop('sticks', 2, 0.15, undefined, g.p.x + Math.sin(a) * 1.8, g.p.z + Math.cos(a) * 1.8); if (g.asleep) g.wake(''); b.fear = Math.min(100, b.fear + 12); g.say(THINK.limbMiss, 'bad'); return; }
  let soft = 1;
  if (roof && roof.type === 'hut' && roof.debris > 3) { roof.debris--; soft = 0.35; g.touch(roof); }
  else if (roof && roof.type === 'leanto' && roof.thatch > 1) { roof.thatch--; soft = 0.6; g.touch(roof); }
  if (g.asleep) g.wake('');
  pledged(g, () => hurt(g, 'bruise', ['armR', 'legL', 'chest', 'armL', 'head'][Math.floor(rnd() * 5)], (0.3 + rnd() * 0.4) * soft, THINK.limbHit)); tear(g, 0.15 * soft);
}

// Called while he walks, for so many game minutes at this pace: ankles and heels.
export function onFoot(g, min, pace) {
  if (!INJURY.on) return;
  const b = g.body, played = asking(g); if (played) afoot(g, min);
  const dark = g.env.dark && !g.lampOn && !(g.env.lit && g.env.fire > 9), slope = pace === 'walk' ? 0 : g.world.slope(g.p.x, g.p.z);
  const risk = (pace === 'run' ? (dark ? 0.03 : 0.0008) + 0.014 * smooth(0.15, 0.5, slope) : pace === 'hike' ? (dark ? 0.004 : 0) + 0.002 * smooth(0.2, 0.6, slope) : dark ? 0.0005 : 0) * (1 + smooth(70, 100, b.tired)) * (1 + g.load() / 120);
  if (!played && risk && rnd() < risk * min) { hurt(g, 'sprain', rnd() < 0.5 ? 'footL' : 'footR', 0.3 + rnd() * 0.4, THINK.sprain); g.stop(true); }
  if (!played && b.off.boots && g._cover && g._cover.bank > 0.5 && rnd() < min * 0.02) hurt(g, 'cut', rnd() < 0.5 ? 'footL' : 'footR', 0.15 + rnd() * 0.25, THINK.bareCut);
  // An hour and a half on soaked boots raises a blister. Dry ones take days of walking, and skin that has blistered once comes back harder.
  const bad = (b.hurts || []).find(q => q.kind === 'blister');
  b.rub = Math.max(0, (b.rub || 0) + min / 60 * (b.off.boots ? 0 : 0.03 + 0.7 * b.feet) * (pace === 'walk' ? 1 : 1.5) * (1 + g.load() / 200) * (bad && bad.cover > 0 ? 0.4 : 1));
  if (b.rub > 1 + 1.5 * (b.tough || 0)) { b.rub = 0; b.tough = Math.min(4, (b.tough || 0) + 1); if (played) gamble(g, 'blister', dared(g, 'blister') === 'slow' ? 2 : 2.4, () => hurt(g, 'blister', rnd() < 0.5 ? 'footL' : 'footR', 0.3, THINK.blister)); else if (bad) bad.size = Math.min(0.8, bad.size + 0.12); else hurt(g, 'blister', rnd() < 0.5 ? 'footL' : 'footR', 0.3, THINK.blister); }
}
// Hands close to a lit fire. Rare, and likelier when they are numb or he is half asleep.
export function nearFire(g, a) {
  if (!INJURY.on || asking(g) || !a.at || !(a.time > 0) || a.pose !== 'kneel') return;
  const f = g.nearestFire(a.at.x, a.at.z, 0.6);
  if (f && f.fire.heat > 3 && rnd() < 0.001 * hindrance(g.body) * (1 + g.body.numb)) hurt(g, 'burn', rnd() < 0.5 ? 'handL' : 'handR', 0.2 + rnd() * 0.3, THINK.burn);
}

// ---------- bad water and bad food ----------
// It sits in him for a day or more before anything shows. More of the same only makes it worse.
export function takeIn(b, amount, kind = 'water') {
  const bugs = b.bugs || (b.bugs = []), same = bugs.find(q => q.kind === kind);
  if (!(amount > 0)) return;
  if (same) same.dose = Math.min(1, Math.max(same.dose, amount));
  else bugs.push({ kind, dose: clamp(amount, 0.15, 1), left: kind === 'food' ? 12 + rnd() * 36 : 24 + rnd() * 48, back: 0 });
}
function stepIll(g, h) {
  const b = g.body, bugs = b.bugs || (b.bugs = []);
  if (b.germs > 0) { takeIn(b, b.germs); b.germs = 0; delete b.sickAt; }                 // from an older save, or set by hand
  if (b.sick > 0 && !b.ill) b.ill = { kind: 'water', peak: b.sick, age: 12, care: 12, back: 0 };
  for (const q of bugs) if ((q.left -= h) <= 0) {
    q.done = true; b.ill = { kind: q.kind, peak: Math.max(q.dose, b.ill ? b.ill.peak : 0), age: 0, care: 0, back: q.back || 0 };
    if (g.asleep) g.wake(''); g.say(q.back ? THINK.sickAgain : q.kind === 'food' ? THINK.sickFood : THINK.sickWater, 'bad');
  }
  if (bugs.some(q => q.done)) b.bugs = bugs.filter(q => !q.done);
  const i = b.ill; if (!i) return;
  // Rest, boiled water, something in the stomach and staying warm. Without them it drags on, and it can come back worse.
  const dry = waterShare(b), rest = g.asleep || g.lying || g.sitting;
  const care = clamp(0.15 + (rest ? 0.45 : g.met > 4.5 ? -0.1 : 0) + (dry < 0.018 ? 0.35 : dry < DRY.ache ? 0.12 : -0.1) + (b.quick > 350 ? 0.25 : 0) + (b.core > 36.3 ? 0.1 : -0.2), 0, 1.2);
  i.age += h; i.care += care * h;
  if (i.age < 10) b.sick = Math.min(i.peak, b.sick + i.peak * h / 8);
  else b.sick = Math.max(0, b.sick - h * Math.max(0.35, care) / (i.kind === 'food' ? 42 : 85));
  if (i.age >= 10 && b.sick < 0.04) {
    b.sick = 0; b.ill = null;
    if (i.care / i.age < 0.62 && i.back < 2) b.bugs.push({ kind: i.kind, dose: Math.min(1, i.peak * 1.25), left: 18 + rnd() * 24, back: i.back + 1 });
    g.say(THINK.sickOver, 'good');
  } else if (b.sick > 0.3) g.mull('ill', 9, THINK.sickOn, 'bad');
}

// ---------- looking after himself ----------
const cleanWater = g => g.goods().find(s => s.clean && !s.brew && s.water >= 0.2), rawWater = g => g.goods().find(s => !s.clean && s.water >= 0.2);
export const AID_USES = 8;
function useAid(g) {
  const s = g.stack('aid'); if (!s) return false;
  s.left = (s.left ?? AID_USES) - 1;
  if (s.left <= 0) { g.take('aid', 1, s); g.say(THINK.aidGone); }
  return true;
}
export function careEntries(g) {
  const b = g.body, e = [], put = (label, time, done, more = {}) => e.push({ label, time, met: 1.4, at: null, pose: 'kneel', care: true, done, ...more });
  const urgent = q => q.bug * 2 + q.size * (q.cover > 0 ? 0.3 : 1), all = [...(b.hurts || [])].sort((a, c) => urgent(c) - urgent(a)), aid = g.stack('aid'), kitNote = aid ? `Enough left for ${aid.left ?? AID_USES} more` : '';
  for (const q of all.slice(0, 3)) {
    const name = hurtName(q);
    if (OPEN[q.kind]) {
      const water = cleanWater(g), stream = g.world.bank(g.p.x, g.p.z) < 2.5, raw = rawWater(g);
      if (q.dirt > 0.08) {
        put(`Wash the ${name} with boiled water`, 4, () => { const s = cleanWater(g); if (!s) return; s.water -= 0.2; if (s.water < 0.01) s.water = 0; q.dirt = 0.04; g.emit('pack'); g.say(THINK.washWound); }, { why: water ? null : 'Needs boiled water', can: () => (cleanWater(g) ? null : 'I need boiled water for that.'), sound: 'water', note: q.bug > 0.18 ? 'It’s red and hot. This matters now' : 'Out here a dirty cut turns bad in a day or two' });
        if (!water && q.dirt > 0.25 && (stream || raw)) put(`Rinse the ${name} in ${stream ? 'the stream' : 'raw water'}`, 3, () => { const s = rawWater(g); if (!stream && s) s.water -= 0.2; q.dirt = 0.22; g.emit('pack'); g.say(THINK.rinseWound); }, { sound: 'water', note: 'Gets the dirt out. Boiled water would be better' });
      }
      if (aid) put(`Treat the ${name} from the first-aid kit`, 4, () => { if (!useAid(g)) return; q.dirt = Math.min(q.dirt, 0.03); q.cover = 60; q.aid = true; mirror(b); g.say(THINK.aidWound); }, { uses: ['aid'], note: kitNote });
      if (g.has('resin') && !q.sealed && q.kind !== 'burn') put(`Seal the ${name} with spruce resin`, 5, () => { if (!g.take('resin').n) return; if (q.dirt > 0.2) q.dirt = Math.min(0.9, q.dirt + 0.05); else { q.dirt *= 0.4; q.aid = true; } q.sealed = true; q.cover = Math.max(q.cover, 72); mirror(b); g.say(q.dirt > 0.2 ? THINK.sealedDirty : THINK.sealed); }, { uses: ['resin'], note: q.dirt > 0.2 ? 'It would seal the dirt in. Wash it first' : 'Warmed soft and spread on. Holds for days, even wet' });
      if (q.cover < 6 && g.has('peat')) put(`Pack the ${name} with peat moss`, 3, () => { if (!g.take('peat').n) return; q.dirt *= 0.55; q.cover = 46; q.old = 1; mirror(b); g.say(THINK.peatWound); }, { uses: ['peat'], note: 'Drinks up the wet, and little grows in it. Good for two days' });
      else if (q.cover < 6) put(`Bind the ${name}`, 3, () => { q.dirt *= 0.9; q.cover = 30; q.old = 1; mirror(b); g.say(q.dirt > 0.25 ? THINK.boundDirty : THINK.boundClean); }, { note: q.dirt > 0.25 ? 'Clean moss and a strip of shirt. Wash it first, if I can' : 'Clean moss and a strip of shirt. Good for a day or so' });
    } else if (q.kind === 'sprain' && !q.splint && q.size > 0.45 && g.has('sticks')) {
      put(`Splint the ${name}`, 9, () => { const tie = g.has('cord') ? 'cord' : null; if (!tie && !useAid(g)) return; if (tie) g.take(tie); g.take('sticks', 1); q.cover = 400; q.splint = true; g.say(THINK.splinted); }, { uses: ['sticks', 'cord'], why: g.has('cord') || aid ? null : 'Needs cord, or a bandage', note: 'Two straight sticks and moss for padding. I can hobble on it, and it heals straighter' });
    } else if (q.kind === 'sprain' && !(q.cover > 0)) {
      put(`Wrap the ${name}`, 4, () => { if (g.has('cord')) g.take('cord'); else if (!useAid(g)) return; q.cover = 200; g.say(THINK.wrapped); }, { why: g.has('cord') || aid ? null : 'Needs cord, or a bandage', note: 'It takes some of the weight. Staying off it does the rest' });
    } else if (q.kind === 'frost' && q.part[0] === 'h') put('Warm my fingers against my belly', 8, () => { b.nipH = 0; b.numb *= 0.5; b.thawed = 0.7; q.size = Math.max(0.05, q.size - 0.06); g.say(THINK.warmHands); }, { note: 'Skin on skin. Never rub them' });
  }
  return e;
}

// ---------- things to wear and to stuff ----------
export const WEAR = { ...GARMENTS, poncho: { name: 'rain poncho' } };
export function wearEntries(g, only) {
  const b = g.body, e = [], put = (label, note, done) => e.push({ label, note, time: 0.4, met: 1.5, at: null, pose: 'reach', done: () => { done(); g.updateEnv(0); g.emit('pose'); g.emit('pack'); } });
  for (const k in WEAR) if (!only || only === k) {
    if (b.wear && b.wear[k]) put(`Take off the ${WEAR[k].name}`, '', () => { const s = b.wear[k]; if (!s) return; delete b.wear[k]; const more = aging(s); if (!g.put(k, s.wet || 0, more)) g.drop(k, 1, s.wet || 0, more || {}); });
    else if (g.has(k)) put(`Put on the ${WEAR[k].name}`, k === 'poncho' ? 'Keeps the rain off me and the pack' : '', () => { const s = g.take(k); if (s.n) (b.wear || (b.wear = {}))[k] = { ...s, n: undefined, wet: s.wet || 0 }; });
  }
  const id = g.has('grass') ? 'grass' : 'debris';
  if (!only) {
    if (b.stuff) put('Pull the stuffing out of my jacket', b.stuff.wet > 0.4 ? 'It’s wet, and only makes me colder' : '', () => { b.stuff = null; });
    if (!b.off.jacket && (!b.stuff || b.stuff.k < 0.6) && g.has(id)) e.push({ label: `Stuff ${id === 'grass' ? 'dry grass' : 'moss and leaves'} into my jacket`, note: 'Itchy, and warm until it is wet or crushed flat', time: 3, met: 1.8, at: null, pose: 'kneel', sound: 'rustle', done: () => { const x = g.take(id, id === 'grass' ? Math.min(3, g.count(id)) : 1); if (!x.n) return; b.stuff = { k: id === 'grass' ? 0.4 + 0.2 * x.n : 0.9, wet: x.wet }; g.say(THINK.stuffed); } });
  }
  return e;
}
