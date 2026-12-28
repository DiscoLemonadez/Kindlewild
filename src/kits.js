// Choosing what to walk in with: everything on one screen, by what it is for, with a few whole kits to start from.
import { ITEMS, BUDGET, POINTS } from './items.js';
import { sizeOf } from './carry.js';
import { icon } from './icons.js';
import { INJURY } from './injuries.js';

const GROUPS = [
  ['Cutting and digging', 5, ['axe', 'saw', 'knife', 'whetstone', 'spade']],
  ['Fire', 1, ['ferro']],
  ['Shelter and sleep', 6, ['tarp', 'bag', 'blanket', 'rope']],
  ['Water and food', 6, ['pot', 'steel', 'bottle', 'pemmican', 'trailmix', 'salt']],
  ['Fishing and hunting', 6, ['gillnet', 'netting', 'hooks', 'wire', 'slingshot', 'bow']],
  ['Clothes and repair', 5, ['parka', 'mitts', 'poncho', 'sewing', 'aid']],
  ['Light', 2, ['lamp', 'candle']],
];
// The first three make the kit. The rest come along, in this order, as far as the points reach.
export const KITS = [
  ['Woodcutter', ['axe', 'ferro', 'tarp', 'knife', 'pot', 'whetstone', 'rope', 'blanket', 'hooks', 'mitts', 'aid'], 'Wood without end, and a dry place to burn it. Food has to come later.'],
  ['Fisher', ['gillnet', 'knife', 'ferro', 'hooks', 'steel', 'candle', 'tarp', 'salt', 'blanket', 'mitts', 'aid', 'sewing', 'rope'], 'The net works while I do other things. A roof comes second.'],
  ['Trapper', ['wire', 'knife', 'ferro', 'steel', 'slingshot', 'blanket', 'sewing', 'tarp', 'salt', 'mitts', 'whetstone', 'netting'], 'Light on the back. Snares at night, and water boiled right in the bottle.'],
  ['Warm nights', ['bag', 'ferro', 'tarp', 'mitts', 'pot', 'blanket', 'saw', 'candle', 'poncho', 'pemmican', 'lamp', 'sewing'], 'Sleep first, everything else after. Blades come last.'],
];
const cost = ids => ids.reduce((s, k) => s + ITEMS[k].gear, 0), list = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} or ${a.at(-1)}`);
const names = ids => ids.map(k => ITEMS[k].name).join(', ');
const the = k => `the ${ITEMS[k].name.toLowerCase()}`;
const pic = k => { const t = document.createElement('template'); t.innerHTML = icon(k, sizeOf(k).h > sizeOf(k).w); return t.content.firstElementChild; };

// A saved choice may be from another version: keep what still exists and still fits.
const idle = k => k === 'aid' && !INJURY.on;                 // nothing to treat, so it is not offered
export function cleanKit(ids, most = BUDGET, free = []) { const out = []; for (const k of ids || []) if (ITEMS[k] && ITEMS[k].gear && !idle(k) && !free.includes(k) && !out.includes(k) && cost([...out, k]) <= most) out.push(k); return out; }
// What has to come out to make room for this one: any single thing that is enough, or else the fewest things that are.
export function mustGo(kit, k, most = BUDGET) {
  const short = ITEMS[k].gear - (most - cost(kit)), alone = kit.filter(q => ITEMS[q].gear >= short).sort((a, b) => ITEMS[a].gear - ITEMS[b].gear);
  if (alone.length) return list(alone.slice(0, 3).map(the));
  const out = []; let got = 0; for (const q of [...kit].sort((a, b) => ITEMS[b].gear - ITEMS[a].gear)) if (got < short) { out.push(q); got += ITEMS[q].gear; }
  return `${out.slice(0, -1).map(the).join(', ')} and ${the(out.at(-1))}`;
}

// el builds an element. free: what he already has on him, so it is not for sale. Returns the parts of the screen and the living list of what is chosen.
export function chooser(el, start, most, free = [], changed = () => {}) {
  if (!POINTS.includes(most)) most = BUDGET;
  let kit = cleanKit(start, most, free);
  const points = el('div', { className: 'points' }), kits = el('div', { className: 'kits' }), box = el('div', { className: 'gear' }), tell = el('div', { className: 'tell' });
  tell.setAttribute('aria-live', 'polite');
  const say = (name, text, warn) => tell.replaceChildren(el('h3', { textContent: name }), el('p', { textContent: text }), ...(warn ? [el('p', { className: 'warn', textContent: warn })] : []));
  const rest = () => say(kit.length ? 'What I carry in' : 'Empty hands', kit.length ? `${names(kit)}. Everything left behind has to be made, found or done without.` : 'Nothing but the clothes on my back. It has been done.');
  const about = k => { const it = ITEMS[k]; say(it.name, it.info + (it.pack ? ` ${it.pack} of them.` : ''), ''); };
  // How many points to spend. Going down leaves behind whatever no longer fits, the last things chosen first.
  const LEVEL = { 12: 'Lean. Three or four things, and the rest is up to me.', 18: 'The usual load. The main tools and a little comfort.', 24: 'Well equipped. Fewer hard choices.', 30: 'Heavy on the back, and easier for it.' };
  const many = el('div', { className: 'many' }, el('span', { textContent: 'Start with' }), ...POINTS.map(n => el('button', { textContent: n, title: LEVEL[n], onclick: () => { most = n; kit = cleanKit(kit, most, free); draw(); say(`${n} points`, LEVEL[n]); }, onpointerenter: () => say(`${n} points`, LEVEL[n]), onpointerleave: rest })));
  many.setAttribute('role', 'group'); many.setAttribute('aria-label', 'Starting points');
  const press = k => {
    const left = most - cost(kit);
    if (kit.includes(k)) kit = kit.filter(q => q !== k);
    else if (ITEMS[k].gear > left) { const n = ITEMS[k].gear; return say(ITEMS[k].name, ITEMS[k].info, `It takes ${n} ${n > 1 ? 'points' : 'point'} and ${left || 'none'} ${left === 1 ? 'is' : 'are'} left. Take out ${mustGo(kit, k, most)}, or start with more points.`); }
    else kit.push(k);
    draw(); about(k);
  };
  const cards = {};
  for (const [name, span, all] of GROUPS) {
    const ids = all.filter(k => !idle(k) && !free.includes(k));
    const row = el('div', { className: 'set' }), g = el('section', {}, el('h3', { textContent: name }), row); g.style.setProperty('--n', span - all.length + ids.length);
    for (const k of ids) {
      const b = cards[k] = el('button', { onclick: () => press(k), onpointerenter: () => about(k), onpointerleave: rest, onfocus: () => b.matches(':focus-visible') && about(k) }, pic(k), el('span', { textContent: ITEMS[k].name }), el('b', { textContent: ITEMS[k].gear }));
      b.dataset.k = k; row.append(b);
    }
    box.append(g);
  }
  // Something priced but not in any group would be impossible to choose, so it gets a group of its own.
  const rests = Object.keys(ITEMS).filter(k => ITEMS[k].gear && !cards[k] && !idle(k) && !free.includes(k)); if (rests.length) console.warn('No gear group for', rests.join());
  for (const [name, ids, why] of KITS) kits.append(cards['kit ' + name] = el('button', { onclick: () => { kit = cleanKit(ids, most, free); draw(); say(name, `${why} ${names(kit)}.`); }, onpointerenter: () => say(name, `${why} ${names(cleanKit(ids, most, free))}.`), onpointerleave: rest }, el('span', { textContent: name }), el('i', {}, ...cleanKit(ids, POINTS[0], free).map(pic))));
  kits.append(el('button', { className: 'none', textContent: 'Clear', onclick: () => { kit = []; draw(); rest(); } }));
  // Points that could still buy something. Whatever is left when nothing more is affordable is not worth a word.
  const spare = () => { const left = most - cost(kit); return Object.keys(cards).some(k => ITEMS[k] && !kit.includes(k) && ITEMS[k].gear <= left) ? left : 0; };
  function draw() {
    changed(); const used = cost(kit), left = most - used;
    points.replaceChildren(el('b', { textContent: left ? `${left} of ${most} points left` : 'Nothing left to spend' }), el('span', {}, ...Array.from({ length: most }, (_, i) => el('i', { className: i < used ? 'on' : '' }))));
    for (const [, , ids] of GROUPS) for (const k of ids) if (cards[k]) { const on = kit.includes(k); cards[k].setAttribute('aria-pressed', on); cards[k].className = !on && ITEMS[k].gear > left ? 'no' : ''; }
    for (const [name, ids] of KITS) { const all = cleanKit(ids, most, free); cards['kit ' + name].setAttribute('aria-pressed', all.length === kit.length && all.every(k => kit.includes(k))); }
    for (const b of many.querySelectorAll('button')) b.setAttribute('aria-pressed', +b.textContent === most);
  }
  draw(); rest();
  return { points, many, free, get most() { return most; }, kits, box, tell, get kit() { return [...kit]; }, get spare() { return spare(); } };
}
