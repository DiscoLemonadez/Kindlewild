// The four times of year a run can begin. first: how many days after August 15 he is set down. The land keeps counting from August 15 whatever the start,
// wears: what he comes dressed in besides the usual layers.
// so weather, light, snow and animals need nothing special. Only what counts his own days takes `first` off (kept in the run as g.came).
export const STARTS = [
  { id: 'spring', name: 'Spring', date: 'May 1', first: 259, words: 'The snow is gone and the ice is rotten. Nights still freeze, and no berry ripens before late July.' },
  { id: 'summer', name: 'Summer', date: 'June 15', first: 304, words: 'It hardly gets dark and nothing freezes, but the berries are still weeks away.' },
  { id: 'fall', name: 'Fall', date: 'August 15', first: 0, words: 'The blueberries are ripe, the first frost is weeks off, and the snow comes after that.' },
  { id: 'winter', name: 'Winter', date: 'November 15', first: 92, words: 'Six hours of sun, snow on the ground, the stream frozen shut, and cold that can kill the first night.', wears: ['parka', 'mitts'] },
];
export const startOf = id => STARTS.find(s => s.id === id) || STARTS[2];
/** Which of his days this is. They turn over at sunrise, and the first is 1. */
export const dayAt = (t, first = 0) => Math.floor((t - 345) / 1440) + 1 - (first || 0);
/** Days since the last August 15, 0 to 364. */
export const calendar = t => Math.floor(t / 1440) % 365;

const MONTHS = [['January', 31], ['February', 28], ['March', 31], ['April', 30], ['May', 31], ['June', 30], ['July', 31], ['August', 31], ['September', 30], ['October', 31], ['November', 30], ['December', 31]];
/** The date on the calendar at a game time, such as "November 17". */
export function dateOf(t) { let d = (226 + Math.floor(t / 1440)) % 365; for (const [name, n] of MONTHS) { if (d < n) return `${name} ${d + 1}`; d -= n; } }
