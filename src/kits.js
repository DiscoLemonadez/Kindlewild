// Choosing what to walk in with: everything on one screen, by what it is for, with a few whole kits to start from.
import { ITEMS, BUDGET } from './items.js';
import { sizeOf } from './carry.js';
import { icon } from './icons.js';

const GROUPS = [
  ['Cutting and digging', 5, ['axe', 'saw', 'knife', 'whetstone', 'spade']],
  ['Fire', 1, ['ferro']],
  ['Shelter and sleep', 6, ['tarp', 'bag', 'blanket', 'rope']],
  ['Water and food', 6, ['pot', 'steel', 'bottle', 'pemmican', 'trailmix', 'salt']],
  ['Fishing and hunting', 6, ['gillnet', 'netting', 'hooks', 'wire', 'slingshot', 'bow']],
  ['Clothes and repair', 4, ['mitts', 'poncho', 'sewing', 'aid']],
  ['Light', 2, ['lamp', 'candle']],
];
export const KITS = [
  ['Woodcutter', ['axe', 'ferro', 'tarp'], 'Wood without end, and a dry place to burn it. Food has to come later.'],
  ['Fisher', ['gillnet', 'knife', 'ferro'], 'The net works while I do other things. The roof I have to build.'],
  ['Trapper', ['wire', 'knife', 'ferro', 'steel'], 'Light on the back. Snares at night, and water boiled right in the bottle.'],
  ['Warm nights', ['bag', 'ferro', 'tarp'], 'Sleep first, everything else after. No blade, so look for stone.'],
];
const cost = ids => ids.reduce((s, k) => s + ITEMS[k].gear, 0), list = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} or ${a.at(-1)}`);
const the = k => `the ${ITEMS[k].name.toLowerCase()}`;
const pic = k => { const t = document.createElement('template'); t.innerHTML = icon(k, sizeOf(k).h > sizeOf(k).w); return t.content.firstElementChild; };

// A saved choice may be from another version: keep what still exists and still fits.
export function cleanKit(ids) { const out = []; for (const k of ids || []) if (ITEMS[k] && ITEMS[k].gear && !out.includes(k) && cost([...out, k]) <= BUDGET) out.push(k); return out; }
// What has to come out to make room for this one: any single thing that is enough, or else the fewest things that are.
export function mustGo(kit, k) {
  const short = ITEMS[k].gear - (BUDGET - cost(kit)), alone = kit.filter(q => ITEMS[q].gear >= short).sort((a, b) => ITEMS[a].gear - ITEMS[b].gear);
  if (alone.length) return list(alone.slice(0, 3).map(the));
  const out = []; let got = 0; for (const q of [...kit].sort((a, b) => ITEMS[b].gear - ITEMS[a].gear)) if (got < short) { out.push(q); got += ITEMS[q].gear; }
  return `${out.slice(0, -1).map(the).join(', ')} and ${the(out.at(-1))}`;
}

// el builds an element. Returns the parts of the screen and the living list of what is chosen.
export function chooser(el, start) {
  let kit = cleanKit(start);
  const points = el('div', { className: 'points' }), kits = el('div', { className: 'kits' }), box = el('div', { className: 'gear' }), tell = el('div', { className: 'tell' });
  tell.setAttribute('aria-live', 'polite');
  const say = (name, text, warn) => tell.replaceChildren(el('h3', { textContent: name }), el('p', { textContent: text }), ...(warn ? [el('p', { className: 'warn', textContent: warn })] : []));
  const rest = () => say(kit.length ? 'What I carry in' : 'Empty hands', kit.length ? `${kit.map(k => ITEMS[k].name).join(', ')}. Everything left behind has to be made, found or done without.` : 'Nothing but the clothes on my back. It has been done.');
  const about = k => { const it = ITEMS[k]; say(it.name, it.info + (it.pack ? ` ${it.pack} of them.` : ''), ''); };
  const press = k => {
    const left = BUDGET - cost(kit);
    if (kit.includes(k)) kit = kit.filter(q => q !== k);
    else if (ITEMS[k].gear > left) { const n = ITEMS[k].gear; return say(ITEMS[k].name, ITEMS[k].info, `It takes ${n} ${n > 1 ? 'points' : 'point'} and ${left || 'none'} ${left === 1 ? 'is' : 'are'} left. Take out ${mustGo(kit, k)}.`); }
    else kit.push(k);
    draw(); about(k);
  };
  const cards = {};
  for (const [name, span, ids] of GROUPS) {
    const row = el('div', { className: 'set' }), g = el('section', {}, el('h3', { textContent: name }), row); g.style.setProperty('--n', span);
    for (const k of ids) {
      const b = cards[k] = el('button', { onclick: () => press(k), onpointerenter: () => about(k), onpointerleave: rest, onfocus: () => b.matches(':focus-visible') && about(k) }, pic(k), el('span', { textContent: ITEMS[k].name }), el('b', { textContent: ITEMS[k].gear }));
      b.dataset.k = k; row.append(b);
    }
    box.append(g);
  }
  // Something priced but not in any group would be impossible to choose, so it gets a group of its own.
  const rests = Object.keys(ITEMS).filter(k => ITEMS[k].gear && !cards[k]); if (rests.length) console.warn('No gear group for', rests.join());
  for (const [name, ids, why] of KITS) kits.append(cards['kit ' + name] = el('button', { onclick: () => { kit = [...ids]; draw(); say(name, why); }, onpointerenter: () => say(name, `${why} ${ids.map(k => ITEMS[k].name).join(', ')}.`), onpointerleave: rest }, el('span', { textContent: name }), el('i', {}, ...ids.map(pic))));
  kits.append(el('button', { className: 'none', textContent: 'Clear', onclick: () => { kit = []; draw(); rest(); } }));
  function draw() {
    const used = cost(kit), left = BUDGET - used;
    points.replaceChildren(el('b', { textContent: left ? `${left} of ${BUDGET} points left` : 'Nothing left to spend' }), el('span', {}, ...Array.from({ length: BUDGET }, (_, i) => el('i', { className: i < used ? 'on' : '' }))));
    for (const [, , ids] of GROUPS) for (const k of ids) { const on = kit.includes(k); cards[k].setAttribute('aria-pressed', on); cards[k].className = !on && ITEMS[k].gear > left ? 'no' : ''; }
    for (const [name, ids] of KITS) cards['kit ' + name].setAttribute('aria-pressed', ids.length === kit.length && ids.every(k => kit.includes(k)));
  }
  draw(); rest();
  return { points, kits, box, tell, get kit() { return [...kit]; } };
}
