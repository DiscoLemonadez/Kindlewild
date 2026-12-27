// The Make menu: first what can be finished right now, then everything there is, a click away by kind, and a box to search it all.
import { GROUPS, find, shortWords, standing } from './recipes.js';

const MOST = 7;          // so that the kinds below are always on the screen too
// One recipe as a menu line. What cannot be started opens its page on the crafting screen, which says where to look for what is missing.
function line(g, { r, why, first, short, step, begun }) {
  if (why) return { label: r.name, lack: why, note: 'Click to see what it takes and where to find it', recipe: r };
  const still = first || (short.length ? `To finish it: ${shortWords(short)}` : '');
  if (r.make) return { ...step, in: undefined, label: begun ? step.label : r.name, still, job: step, recipe: r };
  return { label: r.name, still, note: r.text, time: 0, instant: true, done: () => g.emit('build', r), recipe: r };
}
const rank = q => (q.begun ? 0 : q.ready ? 1 : q.why ? 3 : 2);
export function makeMenu(g) {
  const all = standing(g), of = list => list.map(q => line(g, q)), takes = q => (q.begun ? 0 : Object.keys(q.r.needs).length ? 1 : 2);
  const ready = all.filter(q => q.ready).sort((a, b) => takes(a) - takes(b)), over = ready.length > MOST + 1;
  const rows = [...(ready.length ? [{ text: 'What I can finish now' }] : []), ...of(over ? ready.slice(0, MOST) : ready), ...(over ? [{ label: 'More I can finish now', sub: of(ready.slice(MOST)) }] : []),
    ...GROUPS.map((name, i) => ({ label: name, rule: !i, sub: of(all.filter(q => q.r.group === name).sort((a, b) => rank(a) - rank(b))) }))];
  return { title: 'Make', rows, search: text => { const hits = find(text); return of(hits.map(r => all.find(q => q.r === r))); } };
}
