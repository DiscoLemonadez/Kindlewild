// What else lives here: tracks, small game, scavengers, and once in a long while something large.
// g.beasts is the saved state. Everything that is alive now is in g.beasts.list, each { id, kind, x, z, dir, state }.
export const newBeasts = () => ({ list: [], tracks: [], next: 1 });

// Slow things, by game minutes: who comes by, what they leave, what they take.
export function stepBeasts(g, dt) {}
// Movement, by real seconds, so that a hare runs at a hare's speed whatever the clock is doing.
export function moveBeasts(g, real) {}
export function beastEntries(g, put, at) {}
// The menu of one animal, or of one set of tracks: { title, entries, target }. null if there is nothing to do with it.
export function beastMenu(g, a) { return null; }
