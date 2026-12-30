// The bag with the character beside it, and the crafting screen. Everything is told in words: nobody out here has a scale or a gauge.
import { ITEMS, waterWord, wetWord, foodWord, describe } from './items.js';
import { POCKETS, spanOf, sizeOf, allowed, fits, inPack, lashed } from './carry.js';
import { WEAR, wearEntries } from './hurts.js';
import { CLOTHES, LOADS, WARMTH, bodyParts, heatWords, loadStep, vitals } from './body.js';
import { RECIPES, GROUPS, find, standing, where } from './recipes.js';
import { selfMenu, itemMenu, thingMenu, emptyArms, packDown } from './actions.js';
import { boxes, keyOf, layOut, moveJob, refuses, roomAtSquare, seat } from './loot.js';
import { dressEntry } from './drying.js';
import { describeCraft } from './evening.js';
import { sheltered } from './shelter.js';
import { bootEntry } from './ford.js';
import { icon } from './icons.js';
import { pieces, pieceWords, condWord, dampWord, heatOf, HEAT } from './clothes.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const svg = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild; };
const button = (text, onclick, why) => { const b = el('button', { className: 'act', textContent: text, onclick: why ? null : onclick, title: why || '' }); if (why) b.setAttribute('aria-disabled', 'true'); return b; };
// Change only what differs, so a button being pressed stays where it is.
function patch(a, b) {
  if (a.isEqualNode(b)) return;
  if (a.nodeType !== 1 || b.nodeType !== 1 || a.tagName !== b.tagName || a.tagName === 'BUTTON' || a.childNodes.length !== b.childNodes.length) return a.replaceWith(b);
  for (const { name, value } of [...b.attributes]) a.setAttribute(name, value);
  const from = [...b.childNodes]; [...a.childNodes].forEach((c, k) => patch(c, from[k]));
}
// What a thing is and how it is doing, in one line.
export function words(s) {
  const it = ITEMS[s.id], w = [`${it.name}${s.n > 1 ? ` × ${s.n}` : ''}`];
  if (it.holds) w.push(waterWord(s));
  if (it.fuel || s.wet > 0.18) w.push(wetWord(s.wet || 0));
  return w.join(', ');
}
const WIDE = 7;          // squares across in whatever stands open beside him
// How a thing feels in the hand. Never a number.
const weightWord = lb => (lb <= 2 ? 'Light' : lb <= 10 ? 'Medium' : lb <= 40 ? 'Heavy' : 'CRUSHING');
// What a tooltip holds: a name, a few plain words, what he thinks of it, and what a click does.
const telling = (name, tags, text, hint) => [el('b', { textContent: name }), ...(tags.length ? [el('div', { className: 'tags' }, ...tags.map(([w, k]) => el('span', { className: k || '', textContent: w })))] : []), ...(text ? [el('p', { textContent: text })] : []), ...(hint ? [el('small', { textContent: hint })] : [])];
const wearTags = q => [[condWord(q.torn), q.torn >= 0.3 ? 'poor' : ''], ...(q.stiff > 0.3 ? [['stiff', 'poor']] : []), [dampWord(q.wet), q.wet >= 0.38 ? 'wet' : '']];
// Clothes, the way he would put it.
const TEAR = { jacket: 'Sleeve’s torn.', sweater: 'There’s a hole at the elbow.', shirt: 'The knee’s gone through.', boots: 'The seam’s split.' }, RAG = { jacket: 'More holes than canvas.', sweater: 'It’s coming apart in my hands.', shirt: 'I’m wearing rags.', boots: 'My toes are showing.' };
const wornSays = q => {
  const damp = q.wet >= 0.68 ? 'Soaked through. It’s doing nothing for me.' : q.wet >= 0.38 ? 'Wet, and it’s stealing my heat.' : q.wet >= 0.15 ? 'Still damp.' : '', torn = q.torn >= 0.65 ? RAG[q.id] || 'It’s in rags.' : q.torn >= 0.3 ? TEAR[q.id] || 'It’s torn.' : q.torn >= 0.06 ? 'A few snags. Nothing yet.' : '';
  return [damp, torn].filter(Boolean).join(' ') || ({ jacket: 'Keeps the wind out.', sweater: 'Good thick wool.', shirt: 'Holding up fine.', boots: 'Dry feet. That’s worth a lot out here.' }[q.id] || 'Warm, and it’s holding together.');
};
// How good he is at something, the way he would put it himself.
const SKILLS = { fire: 'fire', axe: 'axe work', shelter: 'building shelter', carving: 'carving', plants: 'plants', weather: 'reading weather', knots: 'knots', hunt: 'hunting', fish: 'fishing', music: 'music' };
const HANDY = [[7, 'Second nature'], [4, 'Good at'], [2.5, 'Getting the hang of'], [1.5, 'Still learning'], [-1, 'New to']];
const andList = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

/* ui: { menu(groups, x, y) opens a right-click menu, close(), open(name) shows another screen, build(recipe) picks a spot for it } */
export class Panels {
  constructor(ui) { this.ui = ui; this.drag = null; this.open = null; this.recipe = null; this.used = null; this.ask = null; }
  // The two screens, one click apart.
  screens(now) {
    return el('div', { className: 'screens', role: 'tablist' }, ...[['pack', 'Me and my bag'], ['craft', 'Crafting']].map(([id, text]) => { const b = el('button', { textContent: text, onclick: () => this.ui.open(id) }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', id === now); return b; }), this.x());
  }

  // ---------- the character, the bag, and what stands open beside him ----------
  pack(p, g) {
    if (this.drag) { this.late = true; return; }
    this.g = g; this.p = p;
    const bag = g.bag, near = g.bagNear(), here = !bag || !!near, items = bag ? (near ? bag.items : []) : g.pack, load = loadStep(g.who, g.load());
    const all = boxes(g), box = this.box = this.chosen(all), going = [g.current, ...g.queue].filter(a => a && a.loot).map(a => a.loot);
    // Nothing new in the bag: leave it alone, so it never moves under the pointer. How he feels changes on its own.
    const show = s => [s.in, s.x, s.y, s.turn, words(s), s.wet > 0.38, going.includes(s)], sig = JSON.stringify([load, !!near, g.lying, g.pack.map(show), bag && (near ? bag.items.map(show) : this.whereabouts(g, bag)), all.map(q => [q.key, q.items.length]), box.key, layOut(box.items, WIDE).map(q => [q.x, q.y, q.turn, words(q.s), going.includes(q.s)])]);
    const me = this.me(g);
    if (sig === this.sig && p.dataset.shows === 'pack') { const next = [...me.children]; [...p.querySelector('.me').children].forEach((c, k) => patch(c, next[k])); this.retell(); return; }
    this.sig = sig;
    const again = p.dataset.shows === 'pack', at = again && document.activeElement && p.contains(document.activeElement) ? document.activeElement.dataset.key : null, top = again ? [p.querySelector('.me').scrollTop, p.querySelector('.well').scrollTop] : [0, 0]; p.dataset.shows = 'pack';
    const side = el('section', { className: 'inpack' }), L = LOADS[load];
    if (here) {
      const word = el('p', { className: `load k${load}`, textContent: bag ? 'Nothing on my back' : L[0] }); if (!bag) word.tip = () => telling(L[0], [], L[1]);
      side.append(el('header', {}, el('div', {}, el('h2', { textContent: bag ? 'My bag, beside me' : 'My bag' }), word),
          bag ? button('Put it on', () => { if (near) g.order({ label: 'Put the pack on', time: 0.5, met: 3, at: { x: bag.x, z: bag.z }, reach: 1, pose: 'kneel', sound: 'rustle', done: () => g.wearPack() }); }) : button('Set it down', () => g.order({ label: 'Set my pack down', time: 0.4, met: 2.4, at: null, pose: 'kneel', sound: 'rustle', done: () => packDown(g) }), g.lying ? 'Not while lying down' : null)),
        this.space(items, going));
    } else side.append(el('header', {}, el('div', {}, el('h2', { textContent: 'My bag is not here' }))), el('p', { className: 'away', textContent: `I set it down ${this.whereabouts(g, bag)}. What is in it stays there until I go back.` }));
    side.append(this.onMe(g));
    p.className = 'wide kit'; p.replaceChildren(this.screens('pack'), el('div', { className: 'three' }, me, side, this.beside(g, all, box, going)));
    p.querySelector('.me').scrollTop = top[0]; p.querySelector('.well').scrollTop = top[1]; if (at) p.querySelector(`[data-key="${at}"]`)?.focus({ preventScroll: true });
    p.onpointermove = e => this.point(e); p.onpointerleave = () => this.hide(); p.onfocusin = e => { if (e.target.matches(':focus-visible')) this.tell(e.target.closest('*'), null); }; p.onfocusout = () => this.hide();
    this.retell();
  }
  // The open place shown: the one just opened or picked, or else the ground, or the first thing with something in it.
  chosen(all) { return all.find(q => q.key === this.open) || (all[0].items.length ? all[0] : all.find(q => q.items.length && !q.held)) || all[0]; }
  /** Show a basket, cache or rack, or the ground when nothing is named. */
  look(q) { this.open = q && q.type !== 'pack' ? keyOf(q) : null; }
  whereabouts(g, bag) {
    const dx = bag.x - g.p.x, dz = bag.z - g.p.z, yd = Math.hypot(dx, dz) * 1.094, way = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(Math.atan2(dx, -dz) / Math.PI * 4 + 8) % 8];
    return `${yd < 60 ? 'not far off' : yd < 200 ? 'a short walk away' : 'a long way back'}, to the ${way}`;
  }
  x() { const b = el('button', { className: 'x', textContent: 'Close', onclick: () => this.ui.close() }); return b; }

  // The inside of the bag, all of it at once.
  space(list, going) {
    const grid = el('div', { className: 'grid' }); grid.dataset.grid = 'bag'; grid.style.cssText = `--w:${POCKETS.bag.w};--h:${POCKETS.bag.h}`;
    for (const s of list) if (s.in === 'bag' && s.n > 0) { const [w, h] = spanOf(s); grid.append(this.tile(s, { x: s.x, y: s.y, w, h, turn: s.turn }, null, going)); }
    return grid;
  }
  // What is on the body itself: belt, pockets, and the arms while the bag is somewhere else.
  onMe(g) {
    const have = ['arms', 'belt', 'pockets'].flatMap(k => g.pack.filter(s => s.in === k && s.n > 0)), arms = g.pack.some(s => s.in === 'arms'), f = el('div', { className: 'belt' }); f.dataset.onme = '1';
    const row = el('div', { className: 'cells' });
    for (const s of have) { const b = el('button', { className: 'slot' }, svg(icon(s.id))); if (s.n > 1) b.append(el('span', { textContent: s.n })); b.dataset.key = `${s.in}-${s.x}-${s.y}`; this.hold(b, s, null); row.append(b); }
    for (let i = have.length; i < 6; i++) { const e = el('div', { className: 'slot none' }); e.tip = () => telling('Room on my belt', [], 'A blade, a bottle or something small. It stays on me when the bag comes off.'); row.append(e); }
    f.append(el('h3', { textContent: arms ? 'In my arms and on my belt' : 'On my belt and in my pockets' }), row); if (arms) f.append(button('Empty my arms', () => emptyArms(g)));
    return f;
  }
  // One open place, on the same kind of grid. Others in reach wait behind their names.
  beside(g, all, box, going) {
    const seats = layOut(box.items, WIDE), rows = Math.max(POCKETS.bag.h, ...seats.map(q => q.y + q.h)), grid = el('div', { className: 'grid' }); grid.dataset.grid = 'box'; grid.style.cssText = `--w:${WIDE};--h:${rows}`;
    for (const q of seats) grid.append(this.tile(q.s, q, box, going));
    const names = el('div', { className: 'places' }, ...all.map(q => { const b = el('button', { textContent: q.name, onclick: () => { this.open = q.key; this.pack(this.p, g); } }); b.dataset.box = q.key; b.setAttribute('aria-pressed', q === box); return b; }));
    if (!seats.length) grid.append(el('p', { className: 'bare', textContent: box.kind === 'ground' ? 'Nothing on the ground here.' : 'Nothing in it.' }));
    const f = el('section', { className: 'beside' }, names, el('div', { className: 'well' + (rows > POCKETS.bag.h ? ' deep' : '') }, grid)); f.dataset.ground = '1';
    if (seats.length) f.append(button(box.kind === 'ground' || box.kind === 'wood' ? 'Pick everything up' : 'Take everything', () => { for (const q of layOut(box.items, WIDE)) this.go(moveJob(g, q.s, box, null)); }));
    return f;
  }
  // Reaching for one thing after another lines up instead of dropping the last.
  go(job) { const g = this.g; g.order(job, !(g.current && g.current.loot)); }
  tile(s, q, box, going) {
    const b = el('button', { className: 'tile' + (s.wet > 0.38 && !ITEMS[s.id].holds ? ' wet' : '') + (going.includes(s) ? ' going' : '') });
    b.style.cssText = `--x:${q.x};--y:${q.y};--a:${q.w};--b:${q.h}`; b.dataset.key = `${box ? 'box' : s.in}-${q.x}-${q.y}`;
    b.append(svg(icon(s.id, q.turn))); if (s.n > 1) b.append(el('span', { textContent: s.n }));
    if (ITEMS[s.id].holds && s.water > 0) { const l = el('em'); l.style.height = Math.round(s.water / ITEMS[s.id].holds * 100) + '%'; b.append(l); }
    this.hold(b, s, box); return b;
  }
  // A thing that can be picked up with the mouse, or clicked: what he carries opens its menu, what lies beside him goes in the bag.
  hold(b, s, box) {
    b.setAttribute('aria-label', words(s)); b.tip = () => this.about(s, box);
    b.onpointerdown = e => { if (e.button === 0) this.grab(e, s, b, box); };
    b.onclick = e => { if (e.detail === 0) { const r = b.getBoundingClientRect(); this.press(s, box, r.right, r.top, e.shiftKey); } };       // from the keyboard
    b.oncontextmenu = e => { e.preventDefault(); this.menu(s, box, e.clientX, e.clientY); };
  }
  press(s, box, x, y, shift) {
    if (box) return this.go(moveJob(this.g, s, box, null));
    if (shift) return this.send(s, null, this.box);
    this.menu(s, null, x, y);
  }
  menu(s, box, x, y) {
    const g = this.g; this.hide();
    if (!box) { if (g.goods().includes(s)) this.ui.menu([itemMenu(g, s)], x, y); return; }
    const e = [moveJob(g, s, box, null)]; if (s.n > 1) { e[0].label += ` (all ${s.n})`; e.push({ ...moveJob(g, s, box, null, { n: 1 }), label: 'Take one', minor: true }); }
    const wear = this.wearing(s.id); if (wear) e.unshift(wear);
    this.ui.menu([{ title: ITEMS[s.id].name, entries: e }], x, y);
  }
  // From one place into another. landed, if given, puts it on a square.
  send(s, from, to, landed) {
    const g = this.g, no = to && refuses(g, to, s); if (no) return g.say(`${no}.`);
    if (to && to.kind === 'rack') {                                             // meat has to be cut thin first, and clothes wrung out
      const m = thingMenu(g, to.thing), e = m && m.entries.find(q => (q.uses || []).includes(s.id) && /hang/i.test(q.label));
      return !e ? null : e.why ? g.say(`${e.why}.`) : this.go({ ...e, loot: s });
    }
    if (to && !from && to.kind === 'ground' && !landed) { const e = itemMenu(g, s).entries.find(q => /^Put (it down$|down all)/.test(q.label)); if (e) e.done(); return; }
    const job = moveJob(g, s, from, to, { landed }); if (to && !from && to.kind === 'ground') job.done(); else this.go(job);
  }

  // ---------- dragging ----------
  grab(e, s, tile, box = null, piece = null) {
    const r = tile.getBoundingClientRect(), slot = tile.classList.contains('slot'), grid = this.p.querySelector('[data-grid]'), cell = grid ? grid.getBoundingClientRect().width / +grid.style.getPropertyValue('--w') : 38, turn = slot ? !!s.turn : box ? layOut(box.items, WIDE).find(q => q.s === s).turn : !!s.turn;
    const d = { s, tile, cell, box, piece, turn, gx: slot ? 0.5 : (e.clientX - r.left) / r.width, gy: slot ? 0.5 : (e.clientY - r.top) / r.height, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, ghost: null, shift: e.shiftKey };
    const move = ev => { d.x = ev.clientX; d.y = ev.clientY; if (!d.ghost && Math.hypot(d.x - d.sx, d.y - d.sy) > 5) this.lift(d); if (d.ghost) this.hover(d); };
    const end = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      this.stop = null;
      if (!d.ghost) { if (ev.type === 'pointerup') { if (piece) this.wardrobe(piece, ev.clientX, ev.clientY); else this.press(s, box, ev.clientX, ev.clientY, d.shift); } return; }
      d.ghost.remove(); d.mark.remove(); this.drag = null; this.sig = null; this.p.classList.remove('moving'); for (const q of this.p.querySelectorAll('.taking')) q.classList.remove('taking');
      if (ev.type === 'pointerup') this.dropAt(d);
      if (this.p.isConnected && !this.p.hidden) this.pack(this.p, this.g);
    };
    this.stop = () => end({ type: 'cancel' });
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  lift(d) { this.hide(); this.drag = d; this.p.classList.add('moving'); d.tile.classList.add('lifted'); d.mark = el('div', { className: 'mark' }); d.ghost = el('div', { className: 'ghost' }); document.body.append(d.ghost); this.dress(d); }
  dress(d) { const [w, h] = spanOf({ ...d.s, turn: d.turn }); d.ghost.replaceChildren(svg(icon(d.s.id, d.turn))); d.ghost.style.width = w * d.cell + 'px'; d.ghost.style.height = h * d.cell + 'px'; d.w = w; d.h = h; }
  turn() { const d = this.drag; if (!d) return false; d.turn = !d.turn; [d.gx, d.gy] = [d.gy, d.gx]; this.dress(d); this.hover(d); return true; }
  hover(d) {
    const left = d.x - d.gx * d.w * d.cell, top = d.y - d.gy * d.h * d.cell, g = this.g;
    d.ghost.style.transform = `translate(${left}px, ${top}px)`;
    const under = document.elementFromPoint(d.x, d.y), grid = under && under.closest('[data-grid]'), name = under && under.closest('[data-box]'), me = under && under.closest('.me, [data-onme]');
    const wear = !d.piece && me && under.closest('.me') && this.wearing(d.s.id), mine = me && !wear && !d.piece && ['belt', 'pockets'].find(k => k !== d.s.in && allowed(k, d.s.id));
    d.mark.remove(); d.to = null; this.p.querySelector('[data-onme]')?.classList.toggle('taking', !!mine); this.p.querySelector('.doll')?.classList.toggle('taking', !!wear);
    if (grid) {
      const k = grid.dataset.grid, r = grid.getBoundingClientRect(), W = +grid.style.getPropertyValue('--w'), H = +grid.style.getPropertyValue('--h');
      const x = Math.max(0, Math.min(W - d.w, Math.round((left - r.left) / d.cell))), y = Math.max(0, Math.min(H - d.h, Math.round((top - r.top) / d.cell)));
      let ok;
      if (k === 'box') ok = !d.piece && (d.box === this.box ? roomAtSquare(this.box.items, WIDE, d.s, d.w, d.h, x, y) : !refuses(g, this.box, d.s));
      else {
        const list = this.listOf(k), on = !d.piece && list.find(o => { const [a, b] = spanOf(o); return o !== d.s && o.id === d.s.id && o.in === k && o.n < sizeOf(o.id).cap && x < o.x + a && o.x < x + d.w && y < o.y + b && o.y < y + d.h; });
        ok = d.piece || (allowed(k, d.s.id) && (on || fits(list, k, d.w, d.h, x, y, d.s)));
      }
      d.mark.className = 'mark' + (ok ? '' : ' no'); d.mark.style.cssText = `--x:${x};--y:${y};--a:${Math.min(d.w, W)};--b:${Math.min(d.h, H)}`; grid.append(d.mark);
      d.to = { k, x, y };
    } else if (name) d.to = { box: name.dataset.box };
    else if (wear) d.to = { wear };
    else if (me && !d.piece) d.to = d.box ? { k: mine || 'bag' } : d.s.in === 'bag' ? { k: mine || 'belt' } : mine ? { k: mine } : null;
    else if (under && !d.piece && (under.closest('[data-ground]') || !this.p.contains(under))) d.to = { ground: true };
    d.ghost.classList.toggle('out', !!(d.to && d.to.ground));
  }
  listOf(k) { return inPack(k) && this.g.bag ? (this.g.bagNear() || { items: [] }).items : this.g.pack; }
  dropAt(d) {
    const g = this.g, to = d.to, s = d.s, box = this.box, from = d.box;
    if (!to) return;
    if (d.piece) { if (to.k === 'bag') { const e = this.changing(d.piece); if (e && !e.why) g.order(e); else if (e) g.say(`${e.why}.`); } return; }
    if (to.wear) { if (to.wear.why) g.say(`${to.wear.why}.`); else g.order(to.wear); return; }
    if (!from && !g.goods().includes(s)) return;
    const other = to.box && boxes(g).find(q => q.key === to.box), into = other || (to.k === 'box' ? box : to.ground ? (to.ground && this.p.contains(document.elementFromPoint(d.x, d.y)) ? box : boxes(g)[0]) : null);
    if (into) {
      if (into === from || (from && into.key === from.key)) { if (to.x !== undefined) seat(from.items, WIDE, s, to.x, to.y, d.turn); return; }
      return this.send(s, from, into, to.x === undefined ? null : q => { const now = boxes(g).find(b => b.key === into.key); if (now) seat(now.items, WIDE, q, to.x, to.y, d.turn); });
    }
    if (from) return this.go(moveJob(g, s, from, null, { landed: q => { if (to.x === undefined) { if (to.k !== 'bag') g.move(q, to.k); } else if (allowed(to.k, q.id)) g.move(q, to.k, to.x, to.y, d.turn); } }));
    const no = to.x === undefined ? g.move(s, to.k) : g.move(s, to.k, to.x, to.y, d.turn);
    if (no) g.say(`${no}.`);
  }

  // ---------- what he says about whatever the pointer rests on ----------
  point(e) { if (this.drag) return; let q = e.target; while (q && q !== this.p && !q.tip) q = q.parentNode; if (q && q.tip) this.tell(q, e); else this.hide(); }
  tell(q, at) { if (!q || !q.tip) return this.hide(); this.over = { q, at: at ? { x: at.clientX, y: at.clientY } : null }; this.write(q); }
  write(q) {
    const tip = this.tipBox ||= document.body.appendChild(el('div', { id: 'tip', role: 'tooltip', hidden: true })), said = q.tip(); if (!said) return this.hide();
    const box = el('div', { id: 'tip' }, ...said); if (tip.hidden || tip.innerHTML !== box.innerHTML) tip.replaceChildren(...said); tip.hidden = false;
    // Beside the thing, never over it.
    const r = q.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, x = r.right + 10 + w < innerWidth - 8 ? r.right + 10 : r.left - 10 - w > 8 ? r.left - 10 - w : Math.max(8, innerWidth - w - 8);
    tip.style.left = x + 'px'; tip.style.top = Math.max(8, Math.min(r.top, innerHeight - h - 8)) + 'px';
  }
  hide() { this.over = null; if (this.tipBox) this.tipBox.hidden = true; }
  // The screen was drawn again under a pointer at rest.
  retell() {
    const o = this.over; if (!o) return; let q = o.at ? document.elementFromPoint(o.at.x, o.at.y) : document.activeElement;
    while (q && !q.tip) q = q.parentNode; if (q && this.p.contains(q)) { o.q = q; this.write(q); } else this.hide();
  }
  about(s, box) {
    const g = this.g, it = ITEMS[s.id], lb = g.weigh([s]), text = [describe(s, g.body.skills.fire), describeCraft(s)].filter(Boolean).join(' '), tags = [[weightWord(lb), lb > 40 ? 'bad' : lb > 10 ? 'poor' : '']];
    if (s.wet > 0.18 && !it.holds) tags.push([wetWord(s.wet), s.wet > 0.38 ? 'wet' : '']);
    if (s.torn >= 0.06) tags.push([condWord(s.torn), s.torn >= 0.3 ? 'poor' : '']);
    if (foodWord(s)) tags.push([foodWord(s), 'poor']);
    return telling(it.name + (s.n > 1 ? ` × ${s.n}` : ''), tags, text, box ? 'Click to take it. Right-click for more.' : this.box && !refuses(g, this.box, s) ? `Click for what I can do with it. Shift-click: ${this.box.kind === 'ground' ? 'put it down' : this.box.name.toLowerCase()}.` : 'Click for what I can do with it.');
  }

  // ---------- him ----------
  // Putting a piece on or taking it off, whichever is next.
  changing(id) { const g = this.g; return id === 'boots' ? bootEntry(g) : CLOTHES[id] ? dressEntry(g, id) : WEAR[id] ? wearEntries(g, id)[0] : null; }
  wearing(id) { const b = this.g.body, e = (id === 'boots' || CLOTHES[id] ? b.off[id] : WEAR[id] && !(b.wear && b.wear[id])) && this.changing(id); return e || null; }
  wardrobe(id, x, y) {
    const g = this.g, e = [this.changing(id)].filter(Boolean), own = selfMenu(g).entries, more = { jacket: /stuff.*jacket/i, shirt: /^Wring/, boots: /boots and wring/ }[id]; this.hide();
    if (more) e.push(...own.filter(q => more.test(q.label))); if (e.length) this.ui.menu([{ title: id === 'boots' ? 'Boots' : ITEMS[id].name, entries: e }], x, y);
  }
  slot(id, piece) {
    const g = this.g, spare = !piece && g.has(id), worn = piece && piece.on, b = el('button', { className: 'slot' + (worn ? '' : piece || spare ? ' off' : ' none') + (worn && piece.wet >= 0.38 ? ' wet' : '') + (worn && piece.torn >= 0.3 ? ' torn' : '') }, svg(icon(id)));
    const name = id === 'boots' ? 'Boots' : ITEMS[id].name, state = worn ? pieceWords(piece) : piece ? `${piece.where}, ${dampWord(piece.wet)}` : spare ? 'not on me' : 'none';
    b.dataset.key = `wear-${id}`; b.dataset.wear = id; b.setAttribute('aria-label', `${name}: ${state}`);
    b.tip = () => worn ? telling(name, wearTags(piece), wornSays(piece), 'Click to take it off.') : piece ? telling(name, [['off me', 'poor'], [dampWord(piece.wet), piece.wet >= 0.38 ? 'wet' : ''], [condWord(piece.torn), piece.torn >= 0.3 ? 'poor' : '']], `${piece.where[0].toUpperCase()}${piece.where.slice(1)}.`, 'Click to put it on.') : spare ? telling(name, [], 'I have it with me. I could put it on.', 'Click to put it on.') : telling(name, [], 'I don’t have one.');
    b.onpointerdown = e => { if (e.button === 0) { if (worn) this.grab(e, { id, n: 1 }, b, null, id); } };
    b.onclick = e => { if (!worn || e.detail === 0) { const r = b.getBoundingClientRect(); this.wardrobe(id, r.right, r.top); } };
    b.oncontextmenu = e => { e.preventDefault(); this.wardrobe(id, e.clientX, e.clientY); };
    return b;
  }
  me(g) {
    const b = g.body, parts = bodyParts(b, g.env), all = vitals(b, g.env), roof = sheltered(g.env), on = pieces(b, g), by = id => on.find(q => q.id === id);
    const told = [...all.map(v => ({ key: v.name, name: v.words[v.at], text: v.note, level: v.level })), ...Object.keys(parts).map(k => ({ key: k, name: parts[k].name, text: parts[k].text, level: parts[k].level }))], now = told.filter(q => q.level).sort((a, c) => c.level - a.level)[0];
    const fig = figure(g, parts, null), heat = heatOf(b, g.env);
    for (const q of fig.querySelectorAll('[data-part]')) {
      const k = q.dataset.part, part = parts[k];
      q.tip = () => { const worn = pieces(this.g.body).filter(c => c.on && c.covers.includes(k)); return [el('b', { textContent: part.name }), ...(worn.length ? worn.map(c => el('div', {}, el('span', { textContent: c.name }), el('i', { className: c.torn >= 0.3 || c.wet >= 0.38 ? 'poor' : '', textContent: pieceWords(c) }))) : [el('p', { textContent: k === 'head' ? 'Only my cap.' : 'Bare.' })]), el('p', { className: `l${part.level}`, textContent: `${WARMTH[heat[k]]}.${part.level ? ' ' + part.text : ''}` })]; };
      q.onclick = e => { this.hide(); this.ui.menu([selfMenu(g)], e.clientX, e.clientY); };
    }
    // Six things always show. The rest only when something is off.
    const always = new Set(['Warmth', 'Clothes', 'Food', 'Water', 'Energy', 'Spirits']), state = (name, word, level, tip) => { const q = el('div', { className: `state l${level}`, tabIndex: 0 }, el('span', { textContent: name }), el('b', { textContent: word })); q.tip = tip; return q; };
    const states = all.filter(v => always.has(v.name) || v.level).map(v => { const word = v.words[v.at], q = state(v.name, word, v.level, () => telling(word, v.name === 'Warmth' ? heatWords(b, g.env, g.met || 0).map(([t, k]) => [t, k > 0 ? 'up' : k < 0 ? 'down' : '']) : [], v.note)); if (v.name === 'Warmth') q.lastChild.style.color = HEAT[v.at]; return q; });
    states.push(state('Shelter', roof ? roof.word : 'In the open', 0, () => telling(roof ? roof.word : 'In the open', [], roof ? roof.note : 'Nothing over my head.')));
    const care = selfMenu(g).entries.filter(e => e.care), thought = g.log[g.log.length - 1];
    const doll = el('div', { className: 'doll' }, el('div', { className: 'cells' }, ...['hood', 'poncho', 'parka', 'vest', 'jacket', 'sweater'].map(k => this.slot(k, by(k)))), fig, el('div', { className: 'cells' }, ...['mitts', 'furmitts', 'shirt', 'liners', 'boots'].map(k => this.slot(k, by(k)))));
    return el('section', { className: 'me' },
      el('header', {}, el('div', {}, el('h2', { textContent: g.who.name }), el('p', { className: 'thought', textContent: thought ? thought.text : 'Quiet out here.' }))),
      doll, el('div', { className: 'states' }, ...states),
      el('div', { className: `spot l${now ? now.level : 0}`, hidden: !now }, ...(now ? [el('b', { textContent: now.name }), el('span', { textContent: now.text })] : [])),
      el('div', { className: 'acts' }, ...care.slice(0, 3).map(e => button(e.label, () => g.order(e)))));
  }
  /** What he has got good at, for the journal. */
  skills(g) {
    const b = g.body, good = HANDY.map(([v, word], i) => [word, Object.keys(SKILLS).filter(k => { const n = b.skills[k] ?? 1; return n >= v && (!i || n < HANDY[i - 1][0]); }).map(k => SKILLS[k])]).filter(q => q[1].length);
    return [el('h3', { textContent: 'What I know' }), ...good.map(([word, a]) => el('p', { textContent: `${word}${word === 'Second nature' ? ': ' : ' '}${andList(a)}.` }))];
  }

  // ---------- crafting ----------
  craft(p, g) {
    const all = standing(g), by = new Map(all.map(q => [q.r, q])), can = q => !by.get(q).why, ready = q => by.get(q).ready;
    // It opens on what was asked for, or the last thing made, if that can be made again, or else on something that can be finished now.
    if (p.dataset.shows !== 'craft') { this.recipe = (this.used && can(this.used) && this.used) || RECIPES.find(q => ready(q) && Object.keys(q.needs).length) || RECIPES.find(ready) || RECIPES.find(can) || this.used || RECIPES[0]; this.ask = null; this.sought = ''; }
    if (this.want) { this.recipe = this.want; this.want = null; this.ask = null; this.sought = ''; this.reveal = true; }
    const r = this.recipe, { why, short, step, begun } = by.get(r);
    const sig = JSON.stringify(['craft', r.name, begun && step.label, this.ask, this.sought, all.map(q => [q.why, q.ready]), Object.keys({ ...r.needs, ...r.later }).map(k => g.count(k)), g.edge()]);
    if (sig === this.sig && p.dataset.shows === 'craft') return;
    const was = p.dataset.shows === 'craft' && p.querySelector('.recipes'), top = was ? was.scrollTop : 0, focus = was && document.activeElement && document.activeElement.dataset.recipe, typing = was && document.activeElement === p.querySelector('.seek') ? document.activeElement.selectionStart : null, same = was && p.dataset.sought === this.sought;
    this.sig = sig; p.dataset.shows = 'craft'; p.className = 'wide craft'; p.dataset.sought = this.sought;
    const list = el('div', { className: 'recipes' }), seek = el('input', { type: 'search', className: 'seek', placeholder: 'Search everything I can make', ariaLabel: 'Search everything I can make', autocomplete: 'off', spellcheck: false, value: this.sought });
    seek.oninput = () => { this.sought = seek.value; this.craft(p, g); };
    const now = RECIPES.filter(ready), groups = this.sought.trim() ? [['What I found', find(this.sought)]] : [['What I can finish now', now], ...GROUPS.map(k => [k, RECIPES.filter(q => q.group === k && !ready(q))])];
    if (!groups.some(q => q[1].length)) list.append(el('p', { textContent: 'Nothing I know how to make.' }));
    for (const [name, some] of groups) if (some.length) list.append(el('h3', { textContent: name }), el('div', { className: 'cards' }, ...some.map(q => {
      const b = el('button', { className: can(q) ? '' : 'no', onclick: () => { this.recipe = q; this.ask = null; this.craft(p, g); } }, svg(icon(q.icon, sizeOf(q.icon).h > sizeOf(q.icon).w)), el('span', { textContent: q.name }));
      b.setAttribute('aria-pressed', q === r); b.dataset.recipe = q.name; return b;
    })));
    // What is missing can be clicked, and says where to look.
    const need = (id, pic, name, ok, word) => {
      const inside = [svg(icon(pic, sizeOf(pic).h > sizeOf(pic).w)), el('span', { textContent: name }), el('b', { textContent: word })]; if (ok) return el('div', { className: 'need ok' }, ...inside);
      const open = this.ask === id, b = el('button', { className: 'need short', title: 'Where to find it', onclick: () => { this.ask = open ? null : id; this.craft(p, g); } }, ...inside); b.dataset.need = id; b.setAttribute('aria-expanded', open);
      return el('div', {}, b, ...(open ? [el('p', { className: 'where', textContent: where(id) })] : []));
    };
    const have = (id, n) => { const got = g.count(id), alt = got < n && (r.or || []).some(k => g.count(k) >= n); return need(id, id, ITEMS[id].name + (alt ? ', or sticks' : ''), got >= n || alt, alt ? 'have it' : `${Math.min(got, 99)} of ${n}`); };
    const go = button(begun ? step.label : r.make ? 'Make it' : r.tie ? 'Choose the two ends' : 'Choose a place', () => { this.used = r; if (r.make) g.order({ ...step }); else this.ui.build(r); }, why);
    go.classList.add('main');
    p.replaceChildren(this.screens('craft'), el('div', { className: 'two' }, el('div', {}, seek, list), el('section', { className: 'recipe' },
      el('h2', { textContent: r.name }), el('p', { textContent: r.text }),
      ...(begun ? [el('h3', { textContent: 'Already begun' }), el('p', { textContent: step.note })] : Object.keys(r.needs).length || r.edge ? [el('h3', { textContent: 'To start' }), ...Object.keys(r.needs).map(k => have(k, r.needs[k])), ...(r.edge ? [need('edge', 'knife', 'Something sharp', g.edge(), g.edge() ? 'have it' : 'missing')] : [])] : [el('h3', { textContent: 'Needs nothing but time' })]),
      ...(r.later ? [el('h3', { textContent: 'To finish it' }), ...Object.keys(r.later).map(k => have(k, r.later[k]))] : []),
      el('div', { className: 'acts' }, go), ...(short.length ? [el('p', { className: 'soft', textContent: 'I can start it now, but there isn’t enough here to finish it.' })] : []), ...(why ? [el('p', { className: 'soft', textContent: /^Needs /.test(why) ? 'Click what is missing to see where it is found.' : why + '.' })] : []),
      el('p', { className: 'soft', textContent: 'What lies on the ground beside me counts too.' }))));
    list.scrollTop = same || !was ? top : 0; if (typing !== null) { seek.focus({ preventScroll: true }); seek.setSelectionRange(typing, typing); }
    if (this.reveal) { this.reveal = false; list.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' }); }
    if (focus) p.querySelector(`[data-recipe="${focus}"]`)?.focus({ preventScroll: true });
  }
}

// How each of the five looks on the body screen: skin, the jacket and sweater light and dark, the hat, the hair and what of it shows.
const LOOK = {
  builder: { skin: '#c99775', jacket: ['#9d3b2c', '#7f2d22'], sweater: ['#8b8063', '#716850'], hat: ['#6b7a4b', '#59663d'], hair: '#4f3322', beard: true },
  hunter: { skin: '#c99775', jacket: ['#8a6538', '#6f502b'], sweater: ['#5c6848', '#4a5439'], hat: ['#6b4a2f', '#563a24'], hair: '#3c2a1e', brim: true },
  forager: { skin: '#dcae92', jacket: ['#6e3d4c', '#58303d'], sweater: ['#8b8063', '#716850'], hat: ['#9a8a5c', '#80724a'], hair: '#6e2f1c', braid: true },
  fisher: { skin: '#cf9d80', jacket: ['#b08a3c', '#91702e'], sweater: ['#8b8063', '#716850'], hat: ['#3a4a66', '#2e3b53'], hair: '#c4c5c2', beard: true },
  crafter: { skin: '#a9744f', jacket: ['#3c567a', '#304664'], sweater: ['#8b8063', '#716850'], hat: ['#a34d3b', '#8a3f30'], hair: '#b9b8b4' },
};
// The character, drawn front on: clothes as worn, coloured by how warm each part is, blue for cold and red for hot. A dot marks a part with something wrong.
const DOTS = { head: [100, 14], chest: [100, 108], belly: [100, 170], armL: [153, 130], armR: [47, 130], handL: [157, 212], handR: [43, 212], legL: [118, 262], legR: [82, 262], footL: [118, 356], footR: [82, 356] };
function figure(g, parts, pick) {
  const b = g.body, on = Object.fromEntries(pieces(b, g).map(q => [q.id, q.on && q])), look = LOOK[g.who.id] || LOOK.builder, skin = look.skin, pants = on.shirt ? '#5b5340' : '#b3a78c';
  const top = on.poncho ? ['#7d8a5a', '#6a764b'] : on.parka ? ['#5b6361', '#434a4a'] : on.jacket ? look.jacket : on.sweater ? look.sweater : on.shirt ? ['#6d7c86', '#57656e'] : ['#b3a78c', '#9c9178'], torso = on.vest && !on.poncho && !on.parka ? '#80613f' : top[0];
  const boot = on.boots ? '#4a3324' : '#8d897d', hand = on.furmitts ? '#80613f' : on.mitts ? '#77808a' : skin, hat = on.hood ? ['#80613f', '#6a4f33'] : look.hat;
  const packed = !g.bag, roll = g.pack.filter(lashed).find(s => s.id === 'bag' || s.id === 'blanket' || s.id === 'tarp'), heat = heatOf(b, g.env);
  // The further from comfortable, the stronger the colour.
  const wash = k => `fill="${HEAT[heat[k]]}" fill-opacity="${[0.72, 0.66, 0.6, 0.5, 0.36, 0.18, 0.05, 0.22, 0.45, 0.66][heat[k]]}"`;
  const part = (id, d, fill) => `<g data-part="${id}" class="${pick === id ? 'on' : ''}"><path d="${d}" fill="${fill}"/><path class="heat" d="${d}" ${wash(id)}/><path class="edge" d="${d}"/></g>`;
  const outer = on.poncho || on.parka || on.jacket || on.sweater || on.shirt, rips = (q, d) => (q && q.torn >= 0.3 ? `<path class="rip" d="${d}${q.torn >= 0.65 ? RAGS[d] : ''}"/>` : '');
  const axe = g.pack.some(s => s.in === 'belt' && (s.id === 'axe' || s.id === 'hatchet')), knife = g.pack.some(s => s.in === 'belt' && /knife$/.test(s.id));
  const load = [...new Set(g.pack.filter(s => s.in === 'arms').map(s => s.id))].slice(0, 3);
  return svg(`<svg class="figure" viewBox="0 0 200 392" role="img" aria-label="${g.who.name}">
    <defs><radialGradient id="glow"><stop offset=".25" stop-color="${HEAT[heat.chest]}" stop-opacity=".5"/><stop offset="1" stop-color="${HEAT[heat.chest]}" stop-opacity="0"/></radialGradient></defs><ellipse class="gear" cx="100" cy="190" rx="100" ry="200" fill="url(#glow)"/>
    ${packed ? `<g class="gear"><path d="M58 62 Q100 44 142 62 L148 176 Q100 188 52 176 Z" fill="#5a6a44"/><path d="M60 50 Q100 34 140 50 L142 68 H58 Z" fill="#6c7d51"/></g>` : ''}
    ${roll && packed ? `<rect x="40" y="26" width="120" height="22" rx="11" fill="${{ bag: '#3f6474', blanket: '#8b3a2d', tarp: '#7d7350' }[roll.id]}"/><path d="M66 26 V48 M134 26 V48" stroke="#d3b16b" stroke-width="3"/>` : ''}
    ${part('legL', 'M101 196 L133 196 Q136 270 128 340 L106 340 Z', pants)}${part('legR', 'M99 196 L67 196 Q64 270 72 340 L94 340 Z', on.shirt ? '#544c3a' : '#a59a80')}
    ${part('footL', 'M106 338 H129 L134 362 Q135 371 126 371 H109 Q104 371 105 362 Z', boot)}${part('footR', 'M94 338 H71 L66 362 Q65 371 74 371 H91 Q96 371 95 362 Z', boot)}
    ${part('armL', 'M137 82 Q155 86 158 116 L164 196 L146 199 L136 128 Z', top[1])}${part('armR', 'M63 82 Q45 86 42 116 L36 196 L54 199 L64 128 Z', top[1])}
    ${part('handL', 'M146 199 L164 196 Q170 210 165 221 Q157 228 149 221 Q144 211 146 199 Z', hand)}${part('handR', 'M54 199 L36 196 Q30 210 35 221 Q43 228 51 221 Q56 211 54 199 Z', hand)}
    ${part('chest', 'M84 74 Q100 82 116 74 L138 82 Q142 112 136 142 H64 Q58 112 62 82 Z', torso)}${part('belly', 'M64 142 H136 Q134 172 135 200 H65 Q66 172 64 142 Z', torso)}
    <path class="gear" d="M100 80 V190" stroke="#0004" stroke-width="2"/><path class="gear" d="M65 190 H135 V199 H65 Z" fill="#3b2a1d"/><rect class="gear" x="94" y="189" width="12" height="11" rx="2" fill="#a98b52"/>
    ${rips(outer, 'M84 116 l7 3 l-3 5 l9 4')}${rips(on.shirt, 'M112 286 l8 2 l-3 5 l7 3')}
    ${packed ? '<path class="gear" d="M76 78 Q70 112 72 146 M124 78 Q130 112 128 146" stroke="#46542f" stroke-width="7" fill="none"/>' : ''}
    ${axe ? '<g class="gear"><path d="M129 190 L134 262" stroke="#a97b4c" stroke-width="5"/><path d="M124 184 h16 v13 q-10 0 -19 6 q2 -10 3 -19Z" fill="#87918f"/></g>' : ''}${knife ? '<g class="gear"><path d="M76 192 h7 v16 h-7z" fill="#74492c"/><path d="M75 208 h9 l-2 24 h-4z" fill="#4a3324"/></g>' : ''}
    ${part('head', 'M88 62 L86 74 Q100 84 114 74 L112 62 Q122 52 121 34 Q120 13 100 13 Q80 13 79 34 Q78 52 88 62 Z', skin)}
    <g class="gear">${look.beard ? `<path d="M80 38 Q80 60 92 66 Q100 70 108 66 Q120 60 120 38 Q116 48 109 49 Q100 46 91 49 Q84 48 80 38Z" fill="${look.hair}"/>` : `<path d="M79 30 Q77 42 81 50 Q85 42 84 30Z M121 30 Q123 42 119 50 Q115 42 116 30Z" fill="${look.hair}"/>`}${look.braid ? `<path d="M80 40 Q74 58 78 74 Q72 90 76 106 L80 114 L84 105 Q87 90 83 74 Q86 58 84 44Z" fill="${look.hair}"/><path d="M76 72 l8 4 M75 84 l9 4 M76 96 l8 4" stroke="#0004" stroke-width="1.5"/>` : ''}<path d="M76 30 Q76 6 100 6 Q124 6 124 30 Q100 24 76 30Z" fill="${hat[0]}"/><path d="M75 25 Q100 18 125 25 V33 Q100 26 75 33Z" fill="${hat[1]}"/>${look.brim && !on.hood ? `<path d="M58 30 Q100 16 142 30 Q136 38 122 34 Q100 28 78 34 Q64 38 58 30Z" fill="${hat[1]}"/>` : ''}
    <path d="M90 39 h5 M105 39 h5" stroke="#2c1d14" stroke-width="2.4" stroke-linecap="round"/><path d="M95 56 Q100 58 105 56" stroke="#2c1d14" stroke-width="1.6" fill="none"/></g>
    ${b.hand > 0 && b.bound ? '<path class="gear" d="M147 204 L167 201 M147 210 L168 207" stroke="#e6dfcd" stroke-width="4"/>' : ''}
    ${load.map((id, i) => `<g transform="translate(${66 + i * 12} ${124 - i * 4})" class="gear">${icon(id, sizeOf(id).h > sizeOf(id).w).replace('<svg', `<svg width="74" height="46"`)}</g>`).join('')}
    ${Object.keys(DOTS).filter(k => parts[k].level).map(k => `<circle class="dot l${parts[k].level}" cx="${DOTS[k][0]}" cy="${DOTS[k][1]}" r="6"/>`).join('')}
  </svg>`);
}
// In rags, the same rips run on.
const RAGS = { 'M84 116 l7 3 l-3 5 l9 4': ' M112 150 l8 4 l-4 6 l8 5 M70 172 l9 2 l-4 6 M118 98 l8 5', 'M112 286 l8 2 l-3 5 l7 3': ' M74 304 l8 3 l-4 5 l8 4 M110 326 l7 3' };
