// The body, in real units: kilocalories, litres, watts and degrees.
import { clamp, lerp, smooth } from './rng.js';

export const BUILDER = {
  id: 'builder', name: 'The Builder', height: '6 ft 2 in', weightLb: 205, fat: 0.22,
  back: 'Years of timber and cabin work', why: 'Came to build one thing that is entirely their own',
  workLb: 60, heavyLb: 90, maxLb: 145,
  skills: { fire: 2, axe: 5, shelter: 5, carving: 4, plants: 2, weather: 2, knots: 2, hunt: 1 },
};

export const CLOTHES = {
  shirt:   { name: 'Wool shirt and trousers', clo: 0.85, hold: 0.7, shed: 0 },
  sweater: { name: 'Wool sweater', clo: 0.5, hold: 0.5, shed: 0 },
  jacket:  { name: 'Canvas jacket', clo: 0.35, hold: 0.6, shed: 0.75, wind: 0.6 },
};

const F = c => c * 9 / 5 + 32;
const C = f => (f - 32) * 5 / 9;

export function newBody(who) {
  const kg = who.weightLb / 2.2046;
  return {
    startKg: kg, fatKg: kg * who.fat, leanKg: kg * (1 - who.fat),
    quick: 1500, thirst: 0.25, core: 37, feet: 0,
    worn: { shirt: 0, sweater: 0, jacket: 0 },       // litres of water held in each layer
    off: {},                                         // layers taken off and carried
    breath: 100, tired: 18, fear: 0, mood: 65, hand: 0, bound: false, sick: 0, germs: 0,
    burned: 0, eaten: 0, gut: 0, shiver: 0, numb: 0, dead: null,
    skills: { ...who.skills },
  };
}

export const weightKg = b => b.fatKg + b.leanKg + 1.6 * b.quick / 1600;
export const lostShare = b => Math.max(0, 1 - (weightKg(b) + 0) / (b.startKg + 1.5));
export const coreF = b => F(b.core);
export const wetness = b => {
  let w = 0, h = 0;
  for (const k in CLOTHES) if (!b.off[k]) { w += b.worn[k]; h += CLOTHES[k].hold; }
  return h ? w / h : 0;
};
export const waterShare = b => b.thirst / b.startKg;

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
    clo += c.clo * (1 - 0.6 * soak);
    windproof = Math.max(windproof, (c.wind || 0) * (1 - soak * 0.4));
  }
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
  loss += b.feet * 10;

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
    const shed = !b.off.jacket ? (k === 'jacket' ? 0.35 : 0.8) : 0;
    b.worn[k] += env.rain * (outer ? 0.5 : 0.28) * (1 - shed) * h;
    b.worn[k] += sweatL * (k === 'shirt' ? 0.3 : k === 'sweater' ? 0.12 : 0.05) * h;
    const drying = (0.012 + (outer ? 0.02 : 0.006) * dryAir + env.fire / 130 * 0.16 + env.sun * 0.05 + Math.min(env.wind, 10) * 0.004 * dryAir + (met > 2 ? 0.015 : 0)) * h;
    dried += Math.min(b.worn[k], drying);
    b.worn[k] = clamp(b.worn[k] - drying, 0, c.hold);
  }
  b.dryRate = env.fire > 40 || env.sun > 0.5 ? dried / h * 0.3 : dried / h;              // a fire or the sun pays for the drying
  b.feet = clamp(b.feet - (0.06 + env.fire / 130 * 0.5) * h, 0, 1);

  // ---- energy ----
  const burn = (work + b.shiver * 0.86) * h;
  b.burned += burn;
  const digest = Math.min(b.gut, 260 * h);
  b.gut -= digest;
  let need = burn - digest;
  if (need < 0) { b.quick = Math.min(1700, b.quick - need); need = 0; }
  const hard = clamp((met - 1.2) / 5, 0.25, 0.6);
  const fromQuick = Math.min(b.quick, need * hard + b.shiver * 0.3 * h);
  b.quick -= Math.min(fromQuick, need);
  const rest = Math.max(0, need - fromQuick);
  const leanShare = 10.4 / (10.4 + b.fatKg);
  const perKg = 9400 * (1 - leanShare) + 1000 * leanShare;
  b.fatKg = Math.max(0, b.fatKg - rest / perKg * (1 - leanShare));
  b.leanKg -= rest / perKg * leanShare;

  // ---- water ----
  b.thirst += (1.0 / 24 + (met - 1) * 0.022 + sweatL) * h;
  b.thirst = Math.max(0, b.thirst);

  // ---- illness from bad water: hours later ----
  if (b.germs > 0) {
    b.germs = Math.max(0, b.germs - h * 0.04);
    if (b.sickAt === undefined) b.sickAt = 26;
    b.sickAt -= h;
    if (b.sickAt <= 0) { b.sick = Math.max(b.sick, b.germs); b.germs = 0; b.sickAt = undefined; }
  }
  if (b.sick > 0) { b.sick = Math.max(0, b.sick - h / 40); b.thirst += 0.07 * h * b.sick; }

  // ---- breath, tiredness, hands ----
  const spent = met > 7 ? (met - 6) * 1.35 : 0;
  const weak = 1 + smooth(0.05, 0.25, lost) * 2 + (b.quick < 200 ? 0.8 : 0) + b.tired / 120;
  b.breath = clamp(b.breath + (spent ? -spent * weak * dt * 0.75 : (4.2 / weak) * (3.6 - Math.min(met, 3.3)) * dt * 0.55), 0, 100);
  if (asleep) {
    const comfort = clamp(1 - Math.max(0, 36.6 - b.core) * 1.2 - b.shiver / 150, 0.05, 1) * (env.bed > 0.8 ? 1 : 0.6);
    b.tired = Math.max(0, b.tired - 9.5 * comfort * h);
  } else b.tired = clamp(b.tired + (3.6 + Math.max(0, met - 1.5) * 0.9) * h, 0, 100);
  const chill = smooth(36.5, 34.5, b.core) || 0;
  const coldHands = clamp((46 - env.temp + env.wind * 0.8 - env.fire * 0.35 - (met > 3 ? 10 : 0)) / 45, 0, 0.7);
  b.numb = clamp(Math.max(clamp((36.4 - b.core) / 2.2, 0, 1), coldHands * (0.6 + wetness(b) * 0.7)), 0, 1);
  if (b.hand > 0) b.hand = Math.max(0, b.hand - h * (b.bound ? 0.012 : 0.004));

  // ---- mind ----
  const alone = env.dark ? (env.lit ? -4 : 9) : -7;
  b.fear = clamp(b.fear + (alone + (env.sheltered ? -4 : 0)) * h, 0, 100);
  const misery = (b.core < 36.2 ? 3 : 0) + wetness(b) * 3 + (b.quick < 250 ? 1.5 : 0) + b.fear / 30 + b.sick * 4 - (env.fire > 25 ? 3.5 : 0) - env.sun * 1.2;
  b.mood = clamp(b.mood - misery * h + (b.mood < 60 ? 0.5 * h : 0), 0, 100);

  // ---- the end ----
  if (b.core < 28) b.dead = 'cold';
  else if (waterShare(b) > 0.115) b.dead = 'thirst';
  else if (1 - weightKg(b) / b.startKg > 0.45 || b.leanKg < b.startKg * 0.5) b.dead = 'hunger';
  return { loss, gain, balance, burn, sweatL, clo };
}

// How much slower (above 1) or clumsier the hands and body are now.
export function hindrance(b) {
  let k = 1;
  k += b.numb * 0.7 + smooth(60, 100, b.tired) * 0.5 + (b.quick < 250 ? 0.25 : 0);
  k += smooth(0.05, 0.25, lostShare(b)) * 1.2 + b.hand * (b.bound ? 0.25 : 0.5) + b.sick * 0.4;
  k += (b.bruise || 0) * 0.35;                              // a cracked rib, from a moose
  k += smooth(0.045, 0.09, waterShare(b)) * 0.8 + (b.breath < 15 ? 0.5 : 0);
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
  if (b.feet > 0.45) add(1, 'Wet boots', 'Cold feet, and blisters later.');
  if (w > 0.075) add(3, 'Badly dried out', 'Dizzy. The head pounds with every step.');
  else if (w > 0.045) add(2, 'Very thirsty', 'A headache is starting.');
  else if (w > 0.014) add(w > 0.025 ? 1 : 0, 'Thirsty', 'Water soon.');
  if (b.quick < 150) add(2, 'Running on empty', 'Quick energy is gone. Cold, slow and clumsy.');
  else if (b.quick < 600) add(1, 'Hungry', 'The stomach has given up growling.');
  else if (b.quick < 1000) add(0, 'Peckish', 'Food keeps coming to mind.');
  if (b.tired > 85) add(2, 'Exhausted', 'Asleep on both feet.');
  else if (b.tired > 62) add(1, 'Tired', 'Everything takes longer.');
  if (b.breath < 25) add(1, 'Out of breath', 'Rest a moment.');
  if (b.hand > 0) add(b.bound ? 0 : 2, b.bound ? 'Bound hand' : 'Cut hand', b.bound ? 'It throbs, but it’s clean and covered.' : 'It should be covered.');
  if (b.bruise > 0.05) add(b.bruise > 0.5 ? 2 : 1, b.bruise > 0.5 ? 'Cracked rib' : 'Bad bruise', 'Every deep breath finds it.');
  if (b.numb > 0.4) add(1, 'Numb fingers', 'Small things keep slipping.');
  if (b.fear > 60) add(1, 'Afraid', 'Every sound out there is something.');
  else if (b.fear > 30) add(0, 'Uneasy', 'A light would help.');
  if (b.sick > 0) add(2, 'Sick stomach', 'That water was a mistake.');
  if (b.mood < 25) add(1, 'Low', 'What was the point of coming here?');
  return out;
}

// Everything about the body in words. Each is a place on a short scale, the bad end first, with what it means.
export function vitals(b, env) {
  const w = waterShare(b), wet = wetness(b), lost = lostShare(b), pick = (v, ...steps) => { const i = steps.findIndex(s => v < s); return i < 0 ? steps.length : i; };
  const row = (name, words, at, notes, bad) => ({ name, words, at, note: notes[at], level: at <= bad[0] ? 2 : at <= bad[1] ? 1 : 0 }), q = warmth(b);
  return [
    { name: 'Warmth', words: WARMTH, at: q.step, note: q.note, level: q.level },
    row('Clothes', ['Soaked', 'Wet', 'Damp', 'Dry'], 3 - pick(wet, 0.12, 0.3, 0.65), ['Wet clothes have lost most of their warmth. Hang on to a fire.', 'They steal heat once the work stops.', 'A fire or a breeze will dry them.', 'Holding their warmth.'], [0, 1]),
    row('Food', ['Empty', 'Hungry', 'Peckish', 'Not hungry', 'Well fed'], pick(b.quick, 150, 600, 1000, 1350), ['Quick energy is gone. Cold, slow and clumsy.', 'The stomach has given up growling.', 'Food keeps coming to mind.', 'Running on what I ate before.', 'Plenty to work on.'], [0, 1]),
    row('Water', ['Badly dried out', 'Very thirsty', 'Thirsty', 'Dry mouth', 'Not thirsty'], 4 - pick(w, 0.006, 0.014, 0.045, 0.075), ['Dizzy. The head pounds with every step.', 'A headache is starting.', 'I need to drink soon.', 'A drink would be good.', 'Fine for now.'], [1, 2]),
    row('Energy', ['Exhausted', 'Tired', 'Slowing down', 'Fresh'], 3 - pick(b.tired, 30, 62, 85), ['Asleep on both feet.', 'Everything takes longer.', 'Still going, with less in it.', 'Ready for work.'], [0, 1]),
    row('Breath', ['Gasping', 'Breathing hard', 'Easy'], pick(b.breath, 25, 65), ['Rest a moment.', 'Hard work. It comes back when I slow down.', 'Slow and even.'], [-1, 0]),
    row('Hands', ['Numb', 'Stiff', 'Nimble'], 2 - pick(b.numb, 0.15, 0.4), ['Small things keep slipping. Fire making is a gamble.', 'Cold fingers. Fine work is slower.', 'They do what I tell them.'], [0, -1]),
    row('Feet', ['Soaked', 'Damp', 'Dry'], 2 - pick(b.feet, 0.15, 0.45), ['Cold, and blisters later.', 'Damp socks. Not bad yet.', 'Dry and warm enough.'], [-1, 0]),
    row('Nerves', ['Afraid', 'Uneasy', 'Calm'], 2 - pick(b.fear, 30, 60), ['Every sound out there is something.', 'A light would help.', 'Only trees and weather.'], [-1, 0]),
    row('Spirits', ['Very low', 'Low', 'Steady', 'Good'], pick(b.mood, 25, 45, 70), ['What was the point of coming here?', 'A warm meal, or something made by hand, would help.', 'One thing at a time.', 'It’s beautiful out here.'], [0, 1]),
    ...(lost > 0.01 ? [row('Weight', ['Skin and bone', 'Very thin', 'Thinner', 'Belt one hole in'], 3 - pick(lost, 0.05, 0.12, 0.25), ['Barely the strength to stand.', 'Ribs showing. Strength is going.', 'Clothes hang loose.', 'The body has started to live on itself.'], [1, 2])] : []),
  ];
}
// What is warming and cooling the body now: [words, good for warmth, bad, or neither].
export function heatWords(b, env, moving) {
  const t = env.temp, out = [[t < 15 ? 'Bitter cold air' : t < 32 ? 'Freezing air' : t < 45 ? 'Cold air' : t < 58 ? 'Cool air' : t < 72 ? 'Mild air' : 'Warm air', t < 45 ? -1 : t > 66 ? 1 : 0]];
  if (env.wind > 2) out.push([env.wind > 10 ? 'Hard wind' : env.wind > 5 ? 'Steady wind' : 'Light breeze', -1]);
  if (env.rain > 0.05) out.push([env.rain > 0.6 ? 'Heavy rain on me' : 'Rain on me', -1]);
  if (wetness(b) > 0.12) out.push([wetness(b) > 0.3 ? 'Wet clothes' : 'Damp clothes', -1]);
  if (b.off.jacket || b.off.sweater) out.push(['Layers taken off', -1]);
  if (env.fire > 12) out.push([env.fire > 60 ? 'Heat of the fire' : 'Some heat from the fire', 1]);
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
  const wet = Math.max(soak('jacket'), soak('sweater'), soak('shirt'));
  part('head', 'Head', [w > 0.075 ? 3 : w > 0.045 ? 2 : 0, w > 0.075 ? 'Dizzy from lack of water.' : 'A headache. I need water.'], [f < 92 ? 3 : 0, 'Thoughts come slowly.'], [b.tired > 85 ? 2 : b.tired > 62 ? 1 : 0, 'Heavy eyes.']);
  part('chest', 'Chest', [f < 92 ? 3 : f < 95.5 ? 2 : b.shiver > 8 ? 1 : 0, f < 95.5 ? 'Cold right through.' : 'Shivering.'], [wet > 0.65 ? 2 : wet > 0.3 ? 1 : 0, 'Wet cloth against the skin.'], [b.breath < 25 ? 1 : 0, 'Out of breath.'], [f > 100.8 ? 1 : 0, 'Overheated.']);
  part('belly', 'Stomach', [b.sick > 0 ? 2 : 0, 'Cramps. That water was a mistake.'], [b.quick < 150 ? 2 : b.quick < 600 ? 1 : 0, b.quick < 150 ? 'Empty, and past growling.' : 'Hungry.']);
  const load = env.load > 90 ? 2 : env.load > 60 ? 1 : 0, arms = [b.tired > 85 ? 1 : 0, 'Weak and slow.'];
  part('armL', 'Left arm', arms); part('armR', 'Right arm', arms);
  const numb = [b.numb > 0.7 ? 2 : b.numb > 0.4 ? 1 : 0, 'Numb fingers.'];
  part('handL', 'Left hand', [b.hand > 0 ? (b.bound ? 1 : 2) : 0, b.bound ? 'Cut, but clean and bound.' : 'Cut open. It should be covered.'], numb); part('handR', 'Right hand', numb);
  const legs = [[load, 'Aching under the load.'], [b.tired > 85 ? 1 : 0, 'Weak and slow.']];
  part('legL', 'Left leg', ...legs); part('legR', 'Right leg', ...legs);
  const feet = [b.feet > 0.45 ? 2 : b.feet > 0.15 ? 1 : 0, b.feet > 0.45 ? 'Soaked and cold.' : 'Damp boots.'];
  part('footL', 'Left foot', feet); part('footR', 'Right foot', feet);
  return out;
}
