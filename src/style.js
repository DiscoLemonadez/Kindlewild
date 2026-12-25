// Which look the world is drawn in. ?look=now|grounded|natural|worn picks one, for comparing them side by side.
const LOOKS = {
  // As it is live.
  now: { line: 1, body: 1, sheet: 'foliage_early.png', smooth: 0, detail: 0, calm: false },
  // The same painted world, grown up: no lines round things, small leaves and needles, earth colours, softer steps between tones.
  grounded: { line: 0.55, body: 0.7, sheet: 'foliage_grounded.png', smooth: 0.25, detail: 0.12, calm: true, sat: 0.98, purple: 0.8, fire: 0.9, grain: 0, contrast: -0.03, tint: [1, 1, 1], light: 1.08 },
  // Close to real: light rolls over things, bark, wood, stone and cloth have a surface, and nothing has a line.
  natural: { line: 0, body: 0, sheet: 'foliage_natural.png', smooth: 1, detail: 1, calm: true, sat: 0.92, purple: 1, fire: 0.8, grain: 0.006, contrast: 0.04, tint: [1, 1, 1], light: 1.08, real: true },
  // Cold and weathered: faded colour, gritty surfaces, flatter grey light, a fire that is the only warm thing.
  worn: { line: 0, body: 0, sheet: 'foliage_worn.png', smooth: 1, detail: 1.25, calm: true, sat: 0.76, flat: true, purple: 1, fire: 0.85, grain: 0.022, contrast: 0.10, tint: [0.975, 1.0, 1.01], light: 1.12, real: true },
};
const name = typeof location === 'undefined' ? 'now' : new URLSearchParams(location.search).get('look') || 'now';
export const STYLE = { name, ...LOOKS[name] || LOOKS.now };
