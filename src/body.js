// The body, in real units: kilocalories, litres, watts and degrees.
import { clamp, lerp, smooth } from './rng.js';
import { furClo, furWind, furWords } from './furs.js';
import { ifHurts } from './injuries.js';

export const BUILDER = {
  id: 'builder', name: 'The Builder', height: '6 ft 2 in', weightLb: 205, fat: 0.22,
  back: 'Years of timber and cabin work', why: 'Came to build one thing that is entirely their own',
  workLb: 60, heavyLb: 90, maxLb: 145,
  skills: { fire: 2, axe: 5, shelter: 5, carving: 4, plants: 2, weather: 2, knots: 2, hunt: 1, fish: 1, music: 0.5 },
};

export const CLOTHES = {
  shirt:   { name: 'Wool shirt and trousers', clo: 0.85, hold: 0.7, shed: 0 },
  sweater: { name: 'Wool sweater', clo: 0.5, hold: 0.5, shed: 0 },
  jacket:  { name: 'Canvas jacket', clo: 0.35, hold: 0.6, shed: 0.75, wind: 0.6 },
};

// Long wool underwear, which stays on. It counts as part of the shirt and trousers until they come off. b.under is how wet it is, 0 to 1.
const UNDER = { clo: 0.3, hold: 0.3 };

const F = c => c * 9 / 5 + 32;
const C = f => (f - 32) * 5 / 9;

export function newBody(who) {
  const kg = who.weightLb / 2.2046;
  return {
    startKg: kg, fatKg: kg * who.fat, leanKg: kg * (1 - who.fat),
    quick: 1500, thirst: 0.25, core: 37, feet: 0,
    worn: { shirt: 0, sweater: 0, jacket: 0 },       // litres of water held in each layer
    off: {},                                         // layers taken off and carried
    breath: 100, tired: 18, fear: 0, mood: 65, hand: 0, bound: false, sick: 0, germs: 0, fever: 0, hurts: [], bugs: [],
    burned: 0, eaten: 0, gut: 0, shiver: 0, numb: 0, dead: null,
    skills: { ...who.skills },
  };
}

// A load on the back, in the four steps he would tell it in. The first he can run with, and past the second he can only walk.
export const LOADS = [['Light', 'I can still run with this.'], ['Medium load', 'I can walk with this all day. Running is out.'], ['Heavy load', 'My shoulders know about it. No going fast.'], ['CRUSHING WEIGHT', 'I’m bent double. Something has to come out.']];
export const loadStep = (who, lb) => (lb <= RUNS ? 0 : lb <= who.workLb ? 1 : lb <= who.heavyLb ? 2 : 3);
export const RUNS = 40;
export const weightKg = b => b.fatKg + b.leanKg + 1.6 * b.quick / 1600;
export const lostShare = b => Math.max(0, 1 - (weightKg(b) + 0) / (b.startKg + 1.5));
export const coreF = b => F(b.core);
export const wetness = b => {
  let w = 0, h = 0;
  for (const k in CLOTHES) if (!b.off[k]) { w += b.worn[k]; h += CLOTHES[k].hold; }
  if (b.off.shirt) { w += UNDER.hold * (b.under || 0); h += UNDER.hold; }
  return h ? w / h : 0;
};
export const waterShare = b => b.thirst / b.startKg;
// How short of water he is, as a share of his weight: when the headache comes, when it keeps him from sleeping, when he is in real trouble, and the end.
export const DRY = { ache: 0.055, sleepless: 0.075, bad: 0.08, dead: 0.115 };

/*
  Advance the body by dt game minutes.
  env: { temp F, wind mph (at the skin, after shelter), rain 0..2 reaching the skin, fire watts, bed clo under the body,
         cover clo over the body, lying, sun 0..1, load lb, dark, lit, sheltered }
  met: effort of the current activity (1 = lying still).
*/
export function stepBody(b, env, met, dt, asleep) {
  if (b.dead) return {};
  const h = dt / 60, lost = lostShare(b);
  const resting = (500 + 19.8 * b.leanKg) * Math.max(0.72, 1 - 1.3 * lost) / 24;       // kcal per hour
  const work = resting * met;
  const workW = work * 1.163;

  // ---- heat ----
  let clo = 0, windproof = 0;
  for (const k in CLOTHES) if (!b.off[k]) {
    const c = CLOTHES[k], soak = clamp(b.worn[k] / c.hold, 0, 1);
    const torn = (b.torn && b.torn[k]) || 0;
    clo += c.clo * (1 - 0.6 * soak) * (1 - 0.4 * torn);
    windproof = Math.max(windproof, (c.wind || 0) * (1 - soak * 0.4) * (1 - 0.6 * torn));
  }
  if (b.off.shirt) clo += UNDER.clo * (1 - 0.6 * (b.under || 0));
  if (b.stuff && !b.off.jacket) {                                                      // grass or moss in the jacket, until it is damp or flat
    b.stuff.wet = clamp(b.stuff.wet + ((b.worn.jacket / CLOTHES.jacket.hold) * 1.2 - b.stuff.wet) * (1 - Math.exp(-h / 1.5)), 0, 1);
    b.stuff.k -= h * (met > 2.6 ? 0.07 : 0.025);
    clo += 0.7 * b.stuff.k * (1 - 0.8 * b.stuff.wet);
    if (b.stuff.k < 0.1) b.stuff = null;
  } else if (b.stuff) b.stuff = null;
  windproof = Math.max(windproof, furWind(b));
  clo += furClo(b);                                                                    // a lot of heat leaves by the head
  const ms = env.wind * 0.447 * (1 - windproof * 0.6) + (met > 2 ? 0.6 : 0.1);
  const air = 1 / (0.61 + 1.9 * Math.pow(ms * 10, 0.5) / 3.16);                        // still air layer, in clo
  const cover = env.cover * (env.lying ? 1 : 0.45);
  const area = env.lying ? 1.65 : 2.1;                                                 // curled up shows less skin
  const airC = C(env.temp) + env.sun * 6 * (1 - env.cover * 0.1);
  const skin = b.core < 37.2 ? 29.5 : 34;                                              // blood pulls in from the skin
  let loss = area * Math.max(-40, skin - airC) / ((clo + air + cover) * 0.155);
  if (env.lying) loss += 0.45 * (skin - Math.max(4, airC)) / ((0.35 + env.bed) * 0.155 * 3.2);   // into the ground
  loss += workW * 0.08 + 8;                                                            // breath
  loss += (b.dryRate || 0) * 674 * 0.55;                                               // drying clothes takes body heat
  loss += b.off.boots ? 14 : b.feet * 10;

  const gain = workW * (met > 2 ? 0.8 : 1) + env.fire;
  let balance = gain - loss, sweatL = 0;
  b.spare = (b.spare ?? 40) + (balance - (b.spare ?? 40)) * (1 - Math.exp(-dt / 2.5));       // heat to spare, in watts, eased the way skin feels it
  b.shiver = 0;
  if (balance < 0 || b.core < 36.7) {
    // Shivering burns quick energy, weakens with exhaustion, and stops when the body gets too cold.
    const max = 210 * clamp(b.quick / 350, 0.25, 1) * smooth(31.2, 33.2, b.core) * (asleep ? 0.75 : 1);
    b.shiver = clamp(-balance + (36.9 - b.core) * 90, 0, max);
    balance += b.shiver;
  }
  if (balance > 0 && b.core >= 37) {
    sweatL = Math.min(1.4, balance / 674);                                             // litres an hour
    balance = Math.max(0, balance - sweatL * 674);
  }
  b.core += balance * dt * 60 / (b.startKg * 3480);
  if (b.core > 37 && balance <= 0) b.core += (37 - b.core) * Math.min(1, h * 1.5);
  b.core = Math.min(b.core, 39.5);

  // ---- wet and dry clothes ----
  const dryAir = clamp(1 - env.rain * 1.5, 0, 1);
  let dried = 0;
  for (const k in CLOTHES) {
    const c = CLOTHES[k];
    if (b.off[k]) continue;
    const outer = !b.off.jacket ? k === 'jacket' : !b.off.sweater ? k === 'sweater' : k === 'shirt';
    const shed = !b.off.jacket ? (k === 'jacket' ? 0.35 : 0.8) * (1 - 0.6 * ((b.torn && b.torn.jacket) || 0)) : 0;
    b.worn[k] += env.rain * (outer ? 0.5 : 0.28) * (1 - shed) * h;
    b.worn[k] += sweatL * (k === 'shirt' ? 0.3 : k === 'sweater' ? 0.12 : 0.05) * h;
    const drying = (0.012 + (outer ? 0.02 : 0.006) * dryAir + env.fire / 130 * 0.16 + env.sun * 0.05 + Math.min(env.wind, 10) * 0.004 * dryAir + (met > 2 ? 0.015 : 0)) * h;
    dried += Math.min(b.worn[k], drying);
    b.worn[k] = clamp(b.worn[k] - drying, 0, c.hold);
  }
  if (b.off.shirt) {
    const open = b.off.jacket && b.off.sweater, drying = (0.02 + (open ? 0.03 : 0.01) * dryAir + env.fire / 130 * 0.16 + env.sun * 0.05) * h, was = (b.under || 0) * UNDER.hold;
    dried += Math.min(was, drying); b.under = clamp((was + (env.rain * (open ? 0.4 : 0.1) + sweatL * 0.2) * h - drying) / UNDER.hold, 0, 1);
  }
  b.dryRate = env.fire > 40 || env.sun > 0.5 ? dried / h * 0.3 : dried / h;              // a fire or the sun pays for the drying
  b.feet = clamp(b.feet - (0.06 + env.fire / 130 * 0.5) * h, 0, 1);

  // ---- energy ----
  const burn = (work * (1 + 0.22 * (b.fever || 0)) + b.shiver * 0.86) * h;
  b.burned += burn;
  const digest = Math.min(b.gut, 260 * h);
  b.gut -= digest;
  let need = burn - digest * (1 - 0.45 * b.sick);                                      // a sick gut lets much of it go to waste
  if (need < 0) { const q = Math.min(-need, 1700 - b.quick); b.quick += q; b.fatKg += (-need - q) * 0.85 / 9400; need = 0; }      // what he can't use now is laid down as fat
  b.fed = (b.fed ?? 1) + (Math.min(1, digest / Math.max(0.001, burn)) - (b.fed ?? 1)) * (1 - Math.exp(-h / 48));          // how well fed he has been, over about two days
  const hard = clamp((met - 1.2) / 5, 0.25, 0.6);
  const fromQuick = Math.min(b.quick, need * hard + b.shiver * 0.3 * h);
  b.quick -= Math.min(fromQuick, need);
  const rest = Math.max(0, need - fromQuick);
  const least = 10.4 / (10.4 + b.fatKg), leanShare = least + (1 - least) * 0.5 * Math.max(0, 1 - 2.5 * b.fed);      // with next to nothing coming in, the body burns its own muscle. Even some food spares it
  const perKg = 9400 * (1 - leanShare) + 1000 * leanShare;
  b.fatKg = Math.max(0, b.fatKg - rest / perKg * (1 - leanShare));
  b.leanKg -= rest / perKg * leanShare;

  // ---- water ----
  // He opens his collar and rolls his sleeves as he warms, so part of the heat leaves without costing him sweat.
  b.thirst += (1.0 / 24 + (met - 1) * 0.015 + sweatL * 0.7) * h;
  b.thirst = Math.max(0, b.thirst);

  // ---- illness and fever cost water. hurts.js says when they come and go ----
  b.thirst += (0.08 * b.sick + 0.04 * (b.fever || 0)) * h;

  // ---- breath, tiredness, hands ----
  const spent = met > 7 ? (met - 6) * 1.35 : 0;
  const weak = 1 + smooth(0.05, 0.25, lost) * 2 + (b.quick < 200 ? 0.8 : 0) + b.tired / 120 + b.sick * 0.8 + (b.fever || 0) * 0.8;
  b.breath = clamp(b.breath + (spent ? -spent * weak * dt * 0.75 : (4.2 / weak) * (3.6 - Math.min(met, 3.3)) * dt * 0.55), 0, 100);
  if (asleep) {
    const mind = 1 - 0.45 * smooth(25, 90, b.fear) - 0.25 * smooth(35, 5, b.mood), ache = 1 - 0.35 * b.sick - 0.3 * (b.fever || 0) - 0.15 * Math.min(1, pain(b));
    const comfort = Math.max(0.06, clamp(1 - Math.max(0, 36.6 - b.core) * 1.2 - b.shiver / 150, 0.05, 1) * (env.bed > 0.8 ? 1 : 0.6) * mind * ache);
    b.tired = Math.max(0, b.tired - 9.5 * comfort * h);
  } else b.tired = clamp(b.tired + (3.6 + Math.max(0, met - 1.5) * 0.9 + b.shiver / 110 + b.sick * 2 + (b.fever || 0) * 2) * (b.tired > 85 ? 0.7 : 1) * h, 0, 100);
  const chill = smooth(36.5, 34.5, b.core) || 0;
  const coldHands = clamp((46 - env.temp + env.wind * 0.8 - env.fire * 0.35 - (met > 3 ? 10 : 0)) / 45, 0, 0.7) * (1 - 0.7 * (env.mitts || 0));
  b.numb = clamp(Math.max(clamp((36.4 - b.core) / 2.2, 0, 1), coldHands * (0.6 + wetness(b) * 0.7 + smooth(25, -5, env.temp) * 0.5 * (1 - 0.7 * (env.mitts || 0)))), 0, 1);
  if (b.thawed > 0) { b.numb *= 1 - 0.75 * smooth(0, 0.4, b.thawed); b.thawed = Math.max(0, b.thawed - h); }          // he has just warmed them against his skin (hours left)

  // ---- mind ----
  const alone = env.dark ? (env.lit ? -4 : 9) : -7;
  b.fear = clamp(b.fear + (alone + (env.sheltered ? -4 : 0)) * h, 0, 100);
  // Spirits drift, over most of a day, towards where the way he lives would leave them. One bad thing makes him low; several together take him to the bottom.
  const down = (b.core < 36.2 ? 22 : 0) + clamp(b.shiver / 5, 0, 14) + wetness(b) * 22 + (b.quick < 250 ? 15 : b.quick < 600 ? 7 : 0) + smooth(0.05, 0.25, lost) * 20
    + smooth(0.03, DRY.bad, waterShare(b)) * 16 + b.fear * 0.22 + b.sick * 26 + (b.fever || 0) * 14 + Math.min(1, pain(b)) * 10 + smooth(65, 100, b.tired) * 15 + (env.dark && !env.lit && !asleep ? 8 : 0);
  const up = (env.fire > 25 ? (env.dark ? 20 : 6) : 0) + env.sun * 7 + (b.quick > 1100 ? 6 : 0) + (env.sheltered && env.weather && env.weather.rain > 0.1 ? 6 : 0);
  b.mood = clamp(b.mood + (clamp(56 - down + up, -15, 100) - b.mood) * (1 - Math.exp(-h / 18)), 0, 100);

  // ---- the end ----
  if (b.core < 28) b.dead = 'cold';
  else if (waterShare(b) > DRY.dead) b.dead = 'thirst';
  else if (1 - weightKg(b) / b.startKg > 0.45 || b.leanKg < b.startKg * 0.5) b.dead = 'hunger';
  return { loss, gain, balance, burn, sweatL, clo };
}

// Hurts, as shares: how much all of them ache, how much they slow the hands, and how much they slow the feet.
const each = (b, f) => (b.hurts || []).reduce((s, q) => s + f(q, q.cover > 0 ? 0.55 : 1), 0);
export const pain = b => each(b, (q, c) => q.size * c + q.bug * 0.6);
const handSlow = b => Math.min(0.9, each(b, (q, c) => (/^(hand|arm)/.test(q.part) ? q.size * 0.5 * c + q.bug * 0.3 : q.part === 'head' || q.part === 'chest' ? q.size * 0.25 : 0)));
export const legSlow = b => Math.min(0.65, each(b, (q, c) => (/^(leg|foot)/.test(q.part) ? q.size * (q.kind === 'sprain' ? 0.9 : 0.5) * c + q.bug * 0.25 : 0)));
export const sprained = b => (b.hurts || []).some(q => q.kind === 'sprain' && q.size > 0.15);
// One hurt in words: how bad, and what to do about it.
export function hurtWords(q) {
  const c = q.cover > 0;
  if (q.kind === 'sprain') return [q.size > 0.45 ? 2 : 1, q.splint ? 'Splinted. I can hobble on it, but it needs rest.' : c ? 'Twisted, but wrapped. It needs rest.' : 'Twisted and swollen. It should be wrapped and rested.'];
  if (q.kind === 'bruise') return [q.size > 0.45 ? 2 : 1, q.size > 0.45 ? 'Badly bruised. It hurts to breathe on it.' : 'Bruised black and blue.'];
  if (q.kind === 'frost') return [q.size > 0.45 ? 3 : 2, q.size > 0.45 ? 'Hard, white and waxy. Frozen skin.' : 'White patches that sting. Frostnip.'];
  const what = { cut: 'Cut', burn: 'Burned', blister: 'Blistered' }[q.kind];
  if (q.bug > 0.5) return [3, `${what}, swollen and full of heat. ${q.dirt > 0.15 ? 'It has to be cleaned.' : 'Clean now. It needs rest and time.'}`];
  if (q.bug > 0.18) return [2, `${what}, and red around the edges. ${q.dirt > 0.15 ? 'It needs boiled water.' : 'It’s clean now, at least.'}`];
  return [c ? 1 : 2, c ? `${what}, ${q.dirt > 0.25 ? 'bound, but not washed.' : 'but clean and bound.'}` : `${what}. ${q.dirt > 0.15 ? 'It should be washed and covered.' : 'Clean. It should be covered.'}`];
}

// How much slower (above 1) or clumsier the hands and body are now.
export function hindrance(b) {
  let k = 1;
  k += b.numb * 0.7 + smooth(60, 85, b.tired) * 0.3 + smooth(82, 100, b.tired) * 0.7 + (b.quick < 250 ? 0.25 : 0);
  k += smooth(0.05, 0.25, lostShare(b)) * 1.2 + handSlow(b) + b.sick * 0.6 + (b.fever || 0) * 0.4 + smooth(38, 5, b.mood) * 0.35;
  k += smooth(DRY.ache, 0.1, waterShare(b)) * 0.8 + (b.breath < 15 ? 0.5 : 0);
  return k;
}

// How warm the body feels, from freezing to overheating. Nobody out here has a thermometer.
export const WARMTH = ['Freezing', 'Numb with cold', 'Very cold', 'Shivering', 'Slight chill', 'Brisk', 'Comfortable', 'Warm', 'Sweating', 'Overheating'];
export function warmth(b) {
  const f = coreF(b), s = b.spare ?? 40, at = (step, level, note) => ({ step, level, word: WARMTH[step], note });
  if (f < 87) return at(0, 3, 'The shivering has stopped. Nothing makes sense. Get heat now.');
  if (f < 92) return at(1, 3, 'Hands won’t do what they are told. Fire, shelter, dry clothes, right now.');
  if (f < 95.5) return at(2, 2, 'Cold right through. Fine work is nearly impossible.');
  if (b.shiver > 45) return at(3, 2, 'The body is burning food to stay warm.');
  if (f > 100.8) return at(9, 2, 'Slow down, or take off a layer before it soaks through.');
  if (b.shiver > 8 || s < -12) return at(4, 1, 'Moving, a fire, or another layer would fix it.');
  if (s < 18) return at(5, 0, 'Cool on the skin. Fine while I keep busy.');
  if (s < 75) return at(6, 0, 'Neither warm nor cold.');
  if (s < 190) return at(7, 0, 'Warm, and starting to work up some heat.');
  return at(8, 1, 'Sweat soaks into the wool, and it’ll feel cold later.');
}

// Plain words for how the body feels. How warm it is always shows. The rest only when it is out of the ordinary.
export function feelings(b) {
  const out = [], add = (level, word, note) => out.push({ level, word, note });
  const wet = wetness(b), w = waterShare(b);
  { const q = warmth(b); add(q.level, q.word, q.note); }
  if (wet > 0.65) add(2, 'Soaked', 'Wet clothes have lost most of their warmth.');
  else if (wet > 0.3) add(1, 'Wet clothes', 'They will steal heat once the work stops.');
  else if (wet > 0.12) add(0, 'Damp clothes', 'A little damp. A fire or a breeze will dry them.');
  if (b.off.boots) add(1, 'No boots on', ifHurts('Cold, slow, and one sharp stone from trouble.', 'Cold, and slow going.')); else if (b.feet > 0.45) add(1, 'Wet boots', ifHurts('Cold feet, and blisters later.', 'Cold feet. They need a fire.'));
  if (w > DRY.bad) add(3, 'Badly dried out', 'Dizzy. The head pounds with every step.');
  else if (w > DRY.ache) add(2, 'Very thirsty', 'A headache is starting.');
  else if (w > 0.014) add(w > 0.025 ? 1 : 0, 'Thirsty', 'Water soon.');
  if (b.quick < 150) add(2, 'Running on empty', 'Quick energy is gone. Cold, slow and clumsy.');
  else if (b.quick < 600) add(1, 'Hungry', 'The stomach has given up growling.');
  else if (b.quick < 1000) add(0, 'Peckish', 'Food keeps coming to mind.');
  if (b.tired > 85) add(2, 'Exhausted', 'Asleep on both feet.');
  else if (b.tired > 62) add(1, 'Tired', 'Everything takes longer.');
  if (b.breath < 25) add(1, 'Out of breath', 'Rest a moment.');
  for (const q of [...(b.hurts || [])].sort((a, c) => hurtWords(c)[0] - hurtWords(a)[0]).slice(0, 2)) {
    const [level, note] = hurtWords(q), where = q.part[0] === 'h' && q.part !== 'head' ? 'hand' : { a: 'arm', l: 'leg', f: 'foot', c: 'ribs', h: 'head' }[q.part[0]];
    add(level > 1 ? 2 : 0, q.bug > 0.18 ? `Festering ${where}` : q.kind === 'sprain' ? 'Twisted ankle' : q.kind === 'blister' ? 'Blister' : q.kind === 'frost' ? 'Frostnip' : q.kind === 'burn' ? `Burned ${where}` : q.kind === 'bruise' ? `Bruised ${where}` : q.cover > 0 ? `Bound ${where}` : `Cut ${where}`, note);
  }
  if (b.fever > 0.35 && !(b.sick > 0.2)) add(2, 'Fever', 'Hot and shivering at the same time.');
  if (b.numb > 0.4) add(1, 'Numb fingers', 'Small things keep slipping.');
  if (b.fear > 60) add(1, 'Afraid', 'Every sound out there is something.');
  else if (b.fear > 30) add(0, 'Uneasy', 'A light would help.');
  if (b.sick > 0) add(b.sick > 0.2 ? 2 : 1, 'Sick stomach', b.sick > 0.2 ? 'Rest, boiled water, and small bites of food.' : 'Weak, but it’s letting go.');
  if (b.mood < 25) add(b.mood < 8 ? 2 : 1, b.mood < 8 ? 'At the bottom' : 'Low', b.mood < 8 ? 'Everything is heavy. Fire, food, something small.' : 'What was the point of coming here?');
  return out;
}

// Everything about the body in words. Each is a place on a short scale, the bad end first, with what it means.
export function vitals(b, env) {
  const w = waterShare(b), wet = wetness(b), lost = lostShare(b), pick = (v, ...steps) => { const i = steps.findIndex(s => v < s); return i < 0 ? steps.length : i; };
  const row = (name, words, at, notes, bad) => ({ name, words, at, note: notes[at], level: at <= bad[0] ? 2 : at <= bad[1] ? 1 : 0 }), q = warmth(b);
  return [
    { name: 'Warmth', words: WARMTH, at: q.step, note: q.note, level: q.level },
    row('Clothes', ['Soaked', 'Wet', 'Damp', 'Dry'], 3 - pick(wet, 0.12, 0.3, 0.65), ['Wet clothes have lost most of their warmth. They should hang by a fire.', 'They steal heat once the work stops.', 'A fire or a breeze will dry them.', 'Holding their warmth.'], [0, 1]),
    row('Food', ['Empty', 'Hungry', 'Peckish', 'Not hungry', 'Well fed'], pick(b.quick, 150, 600, 1000, 1350), ['Quick energy is gone. Cold, slow and clumsy.', 'The stomach has given up growling.', 'Food keeps coming to mind.', 'Running on what I ate before.', 'Plenty to work on.'], [0, 1]),
    row('Water', ['Badly dried out', 'Very thirsty', 'Thirsty', 'Dry mouth', 'Not thirsty'], 4 - pick(w, 0.006, 0.014, DRY.ache, DRY.bad), ['Dizzy. The head pounds with every step.', 'A headache is starting.', 'I need to drink soon.', 'A drink would be good.', 'Fine for now.'], [1, 2]),
    row('Energy', ['Exhausted', 'Tired', 'Slowing down', 'Fresh'], 3 - pick(b.tired, 30, 62, 85), ['Asleep on both feet.', 'Everything takes longer.', 'Still going, with less in it.', 'Ready for work.'], [0, 1]),
    row('Breath', ['Gasping', 'Breathing hard', 'Easy'], pick(b.breath, 25, 65), ['Rest a moment.', 'Hard work. It comes back when I slow down.', 'Slow and even.'], [-1, 0]),
    row('Hands', ['Numb', 'Stiff', 'Nimble'], 2 - pick(b.numb, 0.15, 0.4), ['Small things keep slipping. Fire making is a gamble.', 'Cold fingers. Fine work is slower.', 'They do what I tell them.'], [0, -1]),
    row('Feet', ['Soaked', 'Damp', 'Dry'], 2 - pick(b.feet, 0.15, 0.45), [ifHurts('Cold, and blisters later.', 'Cold. They need a fire.'), 'Damp socks. Not bad yet.', 'Dry and warm enough.'], [-1, 0]),
    row('Nerves', ['Afraid', 'Uneasy', 'Calm'], 2 - pick(b.fear, 30, 60), ['Every sound out there is something.', 'A light would help.', 'Only trees and weather.'], [-1, 0]),
    row('Spirits', ['Very low', 'Low', 'Steady', 'Good'], pick(b.mood, 25, 45, 70), ['What was the point of coming here?', 'A warm meal, or something made by hand, would help.', 'One thing at a time.', 'It’s beautiful out here.'], [0, 1]),
    ...(b.sick > 0 || b.fever > 0.1 ? [row('Health', ['Very ill', 'Ill', 'Shaky'], 2 - pick(Math.max(b.sick, b.fever), 0.2, 0.6), ['Too weak to do much but lie still and drink.', 'Rest, boiled water and warmth. It takes days.', 'Not right yet. Go easy.'], [1, 2])] : []),
    ...(lost > 0.01 ? [row('Weight', ['Skin and bone', 'Very thin', 'Thinner', 'Belt one hole in'], 3 - pick(lost, 0.05, 0.12, 0.25), ['Barely the strength to stand.', 'Ribs showing. Strength is going.', 'Clothes hang loose.', 'The body has started to live on itself.'], [1, 2])] : []),
  ];
}
// What is warming and cooling the body now: [words, good for warmth, bad, or neither].
export function heatWords(b, env, moving) {
  const t = env.temp, out = [[t < 15 ? 'Bitter cold air' : t < 32 ? 'Freezing air' : t < 45 ? 'Cold air' : t < 58 ? 'Cool air' : t < 72 ? 'Mild air' : 'Warm air', t < 45 ? -1 : t > 66 ? 1 : 0]];
  if (env.wind > 2) out.push([env.wind > 10 ? 'Hard wind' : env.wind > 5 ? 'Steady wind' : 'Light breeze', -1]);
  if (env.rain > 0.05) out.push([env.rain > 0.6 ? 'Heavy rain on me' : 'Rain on me', -1]);
  if (wetness(b) > 0.12) out.push([wetness(b) > 0.3 ? 'Wet clothes' : 'Damp clothes', -1]);
  if (b.off.shirt) out.push([b.off.jacket && b.off.sweater ? 'Only my long underwear on' : 'No shirt or trousers', -1]); else if (b.off.jacket || b.off.sweater) out.push(['Layers taken off', -1]);
  if (b.stuff) out.push(b.stuff.wet > 0.4 ? ['Wet stuffing in the jacket', -1] : ['Stuffing in the jacket', 1]);
  if (b.wear && b.wear.mitts) out.push(['Hat and mitts', 1]);
  out.push(...furWords(b));
  if (b.fever > 0.35) out.push(['Fever', 0]);
  const rock = env.rock ? env.rock.watts : 0; if (env.fire - rock > 12) out.push([env.fire > 60 ? 'Heat of the fire' : 'Some heat from the fire', 1]);
  if (rock > 8) out.push(['Heat from the rock', 1]);
  if (env.sun > 0.15) out.push(['Sun on my back', 1]);
  if (moving > 4) out.push(['Hard work', 1]); else if (moving > 2) out.push(['Moving about', 1]);
  if (env.lying) out.push(env.bed > 0.8 ? ['A thick bed under me', 1] : ['Cold ground under me', -1]);
  if (env.lying && env.cover > 1) out.push(['Well covered', 1]);
  return out;
}

// How each part of the body is doing: level 0 is sound, 3 is in danger.
export function bodyParts(b, env) {
  const f = coreF(b), w = waterShare(b), soak = k => (b.off[k] ? 0 : b.worn[k] / CLOTHES[k].hold), out = {};
  const part = (id, name, ...signs) => { const s = signs.filter(x => x[0]).sort((a, c) => c[0] - a[0]); out[id] = { name, level: s.length ? s[0][0] : 0, text: s.length ? s.slice(0, 2).map(x => x[1]).join(' ') : 'Sound.' }; };
  const own = id => (b.hurts || []).filter(q => q.part === id).map(hurtWords);
  const wet = Math.max(soak('jacket'), soak('sweater'), b.off.shirt ? b.under || 0 : soak('shirt'));
  part('head', 'Head', ...own('head'), [b.fever > 0.35 ? 2 : 0, 'Burning up.'], [w > DRY.bad ? 3 : w > DRY.ache ? 2 : 0, w > DRY.bad ? 'Dizzy from lack of water.' : 'A headache. I need water.'], [f < 92 ? 3 : 0, 'Thoughts come slowly.'], [b.tired > 85 ? 2 : b.tired > 62 ? 1 : 0, 'Heavy eyes.']);
  part('chest', 'Chest', ...own('chest'), [f < 92 ? 3 : f < 95.5 ? 2 : b.shiver > 8 ? 1 : 0, f < 95.5 ? 'Cold right through.' : 'Shivering.'], [wet > 0.65 ? 2 : wet > 0.3 ? 1 : 0, 'Wet cloth against the skin.'], [b.breath < 25 ? 1 : 0, 'Out of breath.'], [f > 100.8 ? 1 : 0, 'Overheated.']);
  part('belly', 'Stomach', [b.sick > 0.2 ? 2 : b.sick > 0 ? 1 : 0, b.sick > 0.2 ? 'Cramps. Nothing stays in me.' : 'Still tender.'], [b.quick < 150 ? 2 : b.quick < 600 ? 1 : 0, b.quick < 150 ? 'Empty, and past growling.' : 'Hungry.']);
  const load = env.load > 90 ? 2 : env.load > 60 ? 1 : 0, arms = [b.tired > 85 ? 1 : 0, 'Weak and slow.'];
  part('armL', 'Left arm', ...own('armL'), arms); part('armR', 'Right arm', ...own('armR'), arms);
  const numb = [b.numb > 0.7 ? 2 : b.numb > 0.4 ? 1 : 0, 'Numb fingers.'];
  part('handL', 'Left hand', ...own('handL'), numb); part('handR', 'Right hand', ...own('handR'), numb);
  const legs = [[load, 'Aching under the load.'], [b.tired > 85 ? 1 : 0, 'Weak and slow.']];
  part('legL', 'Left leg', ...own('legL'), ...legs); part('legR', 'Right leg', ...own('legR'), ...legs);
  const feet = b.off.boots ? [1, 'Bare.'] : [b.feet > 0.45 ? 2 : b.feet > 0.15 ? 1 : 0, b.feet > 0.45 ? 'Soaked and cold.' : 'Damp boots.'];
  part('footL', 'Left foot', ...own('footL'), feet); part('footR', 'Right foot', ...own('footR'), feet);
  return out;
}
