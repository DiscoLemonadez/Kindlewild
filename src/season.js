// The year closing in: frost, falling leaves, ice on the stream and snow on the ground. All of it follows from the weather.
// frost: white on open ground now, 0 to 1. snow: depth on open ground in metres. ice: thickness on the stream in metres.
// leaves: share still on the birches and bushes, 1 to 0. bloom: flowers and green plants, 1 to 0. berries: share of fruit still good, 1 to 0.
export const newSeason = () => ({ frost: 0, snow: 0, ice: 0, leaves: 1, bloom: 1, berries: 1 });

// One step of dt game minutes.
export function stepSeason(g, dt) {}
// Lines for the ground menu that only the season offers. put(group, label, time, met, why, done, more) as in groundMenu.
export function seasonEntries(g, put, at, inWater) {}
