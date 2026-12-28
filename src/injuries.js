// Whether he can get cut and hurt: cuts, burns, bruises, sprains, blisters, frostnip and bites. It follows the difficulty of the run: off in Casual, on in Hardcore.
// Cold, hunger, thirst, illness from bad water or food and torn clothes do not depend on it.
// In a run that is being played nothing hurts him unless a prompt came first: see risk.js. hurt() in hurts.js holds to that.
export const INJURY = { on: false };
export const ifHurts = (text, instead = '') => (INJURY.on ? text : instead);

// What he says instead when the same accident leaves no mark on him.
export const UNHURT = {
  trampled: ['Flat on my back, and all the air gone. It went right over me.', 'It put me down and kept going. I’m in one piece. How am I in one piece?'],
  treeHit: ['It came down right on top of me, and missed. I felt the wind of it.', 'Bark in my hair. That dead tree nearly had me.'],
  fell: ['Down I went. Up again. Shake it off.', 'All the way to the bottom on my back. Still in one piece.'],
  fellHard: ['That knocked the breath out of me.', 'Two arms, two legs, all there. That was a long way down.'],
  fellBad: ['I should not be getting up from that. But I am.', 'Lie still a second. Breathe. Everything moves. Never again.'],
  burnedOut: ['Out, out! It’s all sparks in here!', 'Rolled out through the smoke. That was close.'],
};
// Lines that warn of what cannot happen in Casual.
const WARNINGS = new Set([
  'This needs a stone on it before I hurt myself.', 'A dull edge is the one that gets you. Sharpen it.', 'White fingertips. That’s a warning.', 'Small steps. A twisted ankle out here is no joke.',
  'My cuts are finding the salt too.', 'Wet moss on a slope. That’s how ankles go.', 'That’s nearly straight down. I could break something here.', 'Feet apart. Watch the toes.', 'Blisters by tonight.',
  'Away from the thumb. Always away from the thumb.', 'This is a good way to break an ankle.',
]);
const INSTEAD = { salted: 'Rub it in, turn it over, rub it in again.', running: 'Everything on my back is bouncing.' };
let swap = () => {};
/** Learns the lines when the thoughts are loaded. think and muse are the lists in voice.js. */
export function soften(think, muse) {
  const said = { ...think }, mused = Object.fromEntries(Object.entries(muse).map(([k, m]) => [k, m.lines]));
  const calm = (key, lines) => { const left = lines.filter(l => !WARNINGS.has(l)); return left.length === lines.length ? lines : INSTEAD[key] ? [...left, INSTEAD[key]] : left; };
  swap = () => {
    Object.assign(think, said); if (!INJURY.on) Object.assign(think, UNHURT);
    if (!INJURY.on) for (const k in think) if (Array.isArray(think[k])) think[k] = calm(k, think[k]);
    for (const k in mused) muse[k].lines = INJURY.on ? mused[k] : calm(k, mused[k]);
  };
  swap();
}
/** Turns it on or off, with everything he says about it. */
export function injuries(on) { INJURY.on = !!on; swap(); }
