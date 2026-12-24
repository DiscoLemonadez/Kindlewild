// The one switch for getting cut and hurt: cuts, burns, bruises, sprains, blisters, broken-open skin and frostnip.
// Off until healing is worked out properly. Set it to true and everything comes back: the hurts, the care for them, the first-aid kit and the warnings.
// Cold, hunger, thirst, illness from bad water or food, torn clothes and the rare accident that ends a run do not depend on it.
export const INJURY = { on: false };
export const ifHurts = (text, instead = '') => (INJURY.on ? text : instead);

// What he says instead when the same accident leaves no mark on him.
const UNHURT = {
  trampled: ['Flat on my back, and all the air gone. It went right over me.', 'It put me down and kept going. I’m in one piece. How am I in one piece?'],
  treeHit: ['It came down right on top of me, and missed. I felt the wind of it.', 'Bark in my hair. That dead tree nearly had me.'],
  fell: ['Down I went. Up again. Shake it off.', 'All the way to the bottom on my back. Still in one piece.'],
  fellHard: ['That knocked the breath out of me.', 'Two arms, two legs, all there. That was a long way down.'],
  fellBad: ['I should not be getting up from that. But I am.', 'Lie still a second. Breathe. Everything moves. Never again.'],
  burnedOut: ['Out, out! It’s all sparks in here!', 'Rolled out through the smoke. That was close.'],
};
// Lines that warn of what cannot happen now.
const WARNINGS = new Set([
  'This needs a stone on it before I hurt myself.', 'A dull edge is the one that gets you. Sharpen it.', 'White fingertips. That’s a warning.', 'Small steps. A twisted ankle out here is no joke.',
  'My cuts are finding the salt too.', 'Wet moss on a slope. That’s how ankles go.', 'That’s nearly straight down. I could break something here.', 'Feet apart. Watch the toes.', 'Blisters by tonight.',
  'Away from the thumb. Always away from the thumb.', 'This is a good way to break an ankle.',
]);
const INSTEAD = { salted: 'Rub it in, turn it over, rub it in again.', running: 'Everything on my back is bouncing.' };
/** Swaps the lines when the thoughts are loaded. think and muse are the lists in voice.js. */
export function soften(think, muse) {
  if (INJURY.on) return;
  Object.assign(think, UNHURT);
  const calm = (all, key, lines) => { const left = lines.filter(l => !WARNINGS.has(l)); return left.length === lines.length ? lines : INSTEAD[key] ? [...left, INSTEAD[key]] : left; };
  for (const k in think) if (Array.isArray(think[k])) think[k] = calm(think, k, think[k]);
  for (const k in muse) muse[k].lines = calm(muse, k, muse[k].lines);
}
