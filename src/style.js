// Which look the world is drawn in. ?look=now shows the earlier one, for comparing them side by side.
const LOOKS = {
  // As it was before 2026-12-25.
  now: { line: 1, body: 1, sheet: 'foliage_early.png', smooth: 0, detail: 0, calm: false },
  // The same painted world, grown up: no lines round things, small leaves and needles, earth colours, softer steps between tones.
  grounded: { line: 0.55, body: 0.7, sheet: 'foliage_grounded.png', smooth: 0.25, detail: 0.12, calm: true, sat: 0.98, purple: 0.8, fire: 0.9, contrast: -0.03, tint: [1, 1, 1], light: 1.08 },
};
const name = typeof location === 'undefined' ? 'grounded' : new URLSearchParams(location.search).get('look') || 'grounded';
const man = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('man');          // ?man=simple|real shows one of the reshaped men
const ink = typeof location === 'undefined' ? 1 : +(new URLSearchParams(location.search).get('ink') ?? 1);          // ?ink=0 draws him without a line, 1.8 with a bolder one
export const STYLE = { name, man, ink, ...LOOKS[name] || LOOKS.grounded };
