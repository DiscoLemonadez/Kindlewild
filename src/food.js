// Food that keeps and food that does not: spoiling, drying, smoking, and places to store it out of reach.

// One step of dt game minutes for everything edible, wherever it lies.
export function stepFood(g, dt) {}
// How safe food in this pile, pack, rack or cache is from animals, 0 (help yourself) to 1 (out of reach).
export const foodSafe = (g, t) => (t.type === 'pack' ? 0.15 : 0);
// Lines for the ground menu, and the menus of the things made here (racks and caches). null for things that are not food's.
export function foodEntries(g, put, at, inWater) {}
export function foodMenu(g, t, at, e, job) { return null; }
