// The bag with the character beside it, and the crafting screen. Everything is told in words: nobody out here has a scale or a gauge.
import { ITEMS, waterWord, wetWord } from './items.js';
import { POCKETS, spanOf, sizeOf, allowed, fits, fill, inPack, lashed } from './carry.js';
import { WEAR, wearEntries } from './hurts.js';
import { CLOTHES, bodyParts, heatWords, vitals } from './body.js';
import { RECIPES, missing, where, stepOf } from './recipes.js';
import { selfMenu, itemMenu, emptyArms, packDown, pickUpJob, heft } from './actions.js';
import { sheltered } from './shelter.js';
import { bootEntry } from './ford.js';
import { icon } from './icons.js';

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
const roomWord = k => (k < 0.02 ? 'Empty' : k < 0.35 ? 'Plenty of room' : k < 0.65 ? 'About half full' : k < 0.9 ? 'Getting full' : 'Stuffed full');
// How good he is at something, the way he would put it himself.
const SKILLS = { fire: 'fire', axe: 'axe work', shelter: 'building shelter', carving: 'carving', plants: 'plants', weather: 'reading weather', knots: 'knots', hunt: 'hunting', music: 'music' };
const HANDY = [[7, 'Second nature'], [4, 'Good at'], [2.5, 'Getting the hang of'], [1.5, 'Still learning'], [-1, 'New to']];
const andList = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

/* ui: { menu(groups, x, y) opens a right-click menu, close(), open(name) shows another screen, build(recipe) picks a spot for it } */
export class Panels {
  constructor(ui) { this.ui = ui; this.drag = null; this.pick = null; this.recipe = null; this.used = null; this.ask = null; }
  // The two screens, one click apart.
  screens(now) {
    return el('div', { className: 'screens', role: 'tablist' }, ...[['pack', 'Me and my bag'], ['craft', 'Crafting']].map(([id, text]) => { const b = el('button', { textContent: text, onclick: () => this.ui.open(id) }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', id === now); return b; }), this.x());
  }

  // ---------- the bag, and me ----------
  pack(p, g) {
    if (this.drag) { this.late = true; return; }
    this.g = g; this.p = p;
    const bag = g.bag, near = g.bagNear(), here = !bag || !!near, items = bag ? (near ? bag.items : []) : g.pack, load = heft(g);
    // Nothing new in the bag: leave it alone, so it never moves under the pointer. How he feels changes on its own.
    const show = s => [s.in, s.x, s.y, s.turn, words(s), s.wet > 0.38], sig = JSON.stringify([load, !!near, g.lying, g.pack.map(show), bag && (near ? bag.items.map(show) : this.whereabouts(g, bag)), g.thingsNear(g.p.x, g.p.z, 1.8, 'pile').map(q => [q.id, q.items.map(words)])]);
    const me = this.me(g);
    if (sig === this.sig && p.dataset.shows === 'pack') { const next = [...me.children]; [...p.querySelector('.me').children].forEach((c, k) => patch(c, next[k])); return; }
    this.sig = sig;
    const again = p.dataset.shows === 'pack', at = again && document.activeElement && p.contains(document.activeElement) ? document.activeElement.dataset.key : null, top = again ? p.querySelector('.me').scrollTop : 0; p.dataset.shows = 'pack';
    const side = el('section', { className: 'inpack' });
    if (here) {
      side.append(el('header', {}, el('div', {}, el('h2', { textContent: bag ? 'My bag, beside me' : 'My bag' }), el('p', { textContent: `${roomWord(fill(items, 'bag'))}. ${bag ? 'Nothing on my back' : load}.` })),
          bag ? button('Put it on', () => { if (near) g.order({ label: 'Put the pack on', time: 0.5, met: 3, at: { x: bag.x, z: bag.z }, reach: 1, pose: 'kneel', sound: 'rustle', done: () => g.wearPack() }); }) : button('Set it down', () => g.order({ label: 'Set my pack down', time: 0.4, met: 2.4, at: null, pose: 'kneel', sound: 'rustle', done: () => packDown(g) }), g.lying ? 'Not while lying down' : null)),
        this.space(items));
    } else side.append(el('header', {}, el('h2', { textContent: 'My bag is not here' })), el('p', { textContent: `I set it down ${this.whereabouts(g, bag)}. What is in it stays there until I go back.` }));
    side.append(this.onMe(g));
    p.className = 'wide kit'; p.replaceChildren(this.screens('pack'), el('div', { className: 'two' }, me, side), this.ground(g));
    p.querySelector('.me').scrollTop = top; if (at) p.querySelector(`[data-key="${at}"]`)?.focus({ preventScroll: true });
  }
  whereabouts(g, bag) {
    const dx = bag.x - g.p.x, dz = bag.z - g.p.z, yd = Math.hypot(dx, dz) * 1.094, way = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(Math.atan2(dx, -dz) / Math.PI * 4 + 8) % 8];
    return `${yd < 60 ? 'not far off' : yd < 200 ? 'a short walk away' : 'a long way back'}, to the ${way}`;
  }
  x() { const b = el('button', { className: 'x', textContent: 'Close', onclick: () => this.ui.close() }); return b; }

  // The inside of the bag, all of it at once.
  space(list) {
    const grid = el('div', { className: 'grid' }); grid.dataset.grid = 'bag'; grid.style.cssText = `--w:${POCKETS.bag.w};--h:${POCKETS.bag.h}`;
    for (const s of list) if (s.in === 'bag' && s.n > 0) grid.append(this.tile(s));
    return grid;
  }
  // What is on the body itself: belt, pockets, and the arms while the bag is somewhere else.
  onMe(g) {
    const f = el('div', { className: 'chips' }), have = ['arms', 'belt', 'pockets'].flatMap(k => g.pack.filter(s => s.in === k && s.n > 0)), arms = g.pack.some(s => s.in === 'arms'); f.dataset.onme = '1';
    for (const s of have) {
      const b = el('button', { className: 'chip' }, svg(icon(s.id, sizeOf(s.id).h > sizeOf(s.id).w)), words(s)); b.title = POCKETS[s.in].name; b.dataset.key = `${s.in}-${s.x}-${s.y}`; this.hold(b, s); f.append(b);
    }
    f.prepend(el('h3', { textContent: 'On me' })); if (!have.length) f.append(el('small', { textContent: 'Empty belt, empty pockets.' }));
    if (arms) f.append(button('Empty my arms', () => emptyArms(g)));
    return f;
  }
  tile(s) {
    const [w, h] = spanOf(s), b = el('button', { className: 'tile' + (s.wet > 0.38 && !ITEMS[s.id].holds ? ' wet' : '') });
    b.style.cssText = `--x:${s.x};--y:${s.y};--a:${w};--b:${h}`; b.dataset.key = `${s.in}-${s.x}-${s.y}`;
    b.append(svg(icon(s.id, s.turn))); if (s.n > 1) b.append(el('span', { textContent: s.n }));
    if (ITEMS[s.id].holds) { const l = el('em'); l.style.height = Math.round(s.water / ITEMS[s.id].holds * 100) + '%'; b.append(l); }
    b.title = words(s); b.setAttribute('aria-label', words(s)); this.hold(b, s); return b;
  }
  // A thing that can be picked up with the mouse, or clicked for its menu.
  hold(b, s) {
    b.onpointerdown = e => { if (e.button === 0) this.grab(e, s, b); };
    b.onclick = e => { if (e.detail === 0) { const r = b.getBoundingClientRect(); this.menu(s, r.right, r.top); } };       // from the keyboard
    b.oncontextmenu = e => { e.preventDefault(); this.menu(s, e.clientX, e.clientY); };
  }
  menu(s, x, y) { if (this.g.goods().includes(s)) this.ui.menu([itemMenu(this.g, s)], x, y); }

  ground(g) {
    const f = el('footer', {}, el('h3', { textContent: 'On the ground here' })), piles = g.thingsNear(g.p.x, g.p.z, 1.8, 'pile');
    f.dataset.ground = '1';
    for (const t of piles) for (const s of t.items) {
      const b = el('button', { className: 'chip', title: 'Pick up' }, svg(icon(s.id, sizeOf(s.id).h > sizeOf(s.id).w)), words(s));
      b.onclick = () => g.order(pickUpJob(g, t, s));
      f.append(b);
    }
    f.append(el('small', { textContent: piles.length ? 'Click to pick up. Drag something here to put it down.' : 'Drag something here to put it down.' }));
    return f;
  }

  // ---------- dragging ----------
  grab(e, s, tile) {
    const r = tile.getBoundingClientRect(), [w] = spanOf(s), chip = tile.classList.contains('chip'), grid = this.p.querySelector('[data-grid]'), cell = !chip ? r.width / w : grid ? grid.getBoundingClientRect().width / POCKETS.bag.w : 38;
    const d = { s, tile, cell, turn: !!s.turn, gx: chip ? 0.5 : (e.clientX - r.left) / r.width, gy: chip ? 0.5 : (e.clientY - r.top) / r.height, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, ghost: null };
    const move = ev => { d.x = ev.clientX; d.y = ev.clientY; if (!d.ghost && Math.hypot(d.x - d.sx, d.y - d.sy) > 5) this.lift(d); if (d.ghost) this.hover(d); };
    const end = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      this.stop = null;
      if (!d.ghost) { if (ev.type === 'pointerup') this.menu(s, ev.clientX, ev.clientY); return; }
      d.ghost.remove(); d.mark.remove(); this.drag = null; this.sig = null; this.p.classList.remove('moving'); this.p.querySelector('.taking')?.classList.remove('taking');
      if (ev.type === 'pointerup') this.dropAt(d);
      if (this.p.isConnected && !this.p.hidden) this.pack(this.p, this.g);
    };
    this.stop = () => end({ type: 'cancel' });
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  lift(d) { this.drag = d; this.p.classList.add('moving'); d.tile.classList.add('lifted'); d.mark = el('div', { className: 'mark' }); d.ghost = el('div', { className: 'ghost' }); document.body.append(d.ghost); this.dress(d); }
  dress(d) { const [w, h] = spanOf({ ...d.s, turn: d.turn }); d.ghost.replaceChildren(svg(icon(d.s.id, d.turn))); d.ghost.style.width = w * d.cell + 'px'; d.ghost.style.height = h * d.cell + 'px'; d.w = w; d.h = h; }
  turn() { const d = this.drag; if (!d) return false; d.turn = !d.turn; [d.gx, d.gy] = [d.gy, d.gx]; this.dress(d); this.hover(d); return true; }
  hover(d) {
    const left = d.x - d.gx * d.w * d.cell, top = d.y - d.gy * d.h * d.cell;
    d.ghost.style.transform = `translate(${left}px, ${top}px)`;
    const under = document.elementFromPoint(d.x, d.y), grid = under && under.closest('[data-grid]'), me = under && under.closest('.me, [data-onme]'), mine = me && ['belt', 'pockets'].find(k => k !== d.s.in && allowed(k, d.s.id));
    d.mark.remove(); d.to = null; this.p.querySelector('[data-onme]')?.classList.toggle('taking', !!mine);
    if (grid) {
      const k = grid.dataset.grid, r = grid.getBoundingClientRect(), list = this.listOf(k), P = POCKETS[k];
      const x = Math.max(0, Math.min(P.w - d.w, Math.round((left - r.left) / d.cell))), y = Math.max(0, Math.min(P.h - d.h, Math.round((top - r.top) / d.cell)));
      const on = list.find(o => { const [a, b] = spanOf(o); return o !== d.s && o.id === d.s.id && o.in === k && o.n < sizeOf(o.id).cap && x < o.x + a && o.x < x + d.w && y < o.y + b && o.y < y + d.h; });
      const ok = allowed(k, d.s.id) && (on || fits(list, k, d.w, d.h, x, y, d.s));
      d.mark.className = 'mark' + (ok ? '' : ' no'); d.mark.style.cssText = `--x:${x};--y:${y};--a:${Math.min(d.w, P.w)};--b:${Math.min(d.h, P.h)}`; grid.append(d.mark);
      d.to = { k, x, y };
    } else if (me) d.to = d.s.in === 'bag' ? { k: mine || 'belt' } : mine ? { k: mine } : null;
    else if (under && (under.closest('[data-ground]') || !this.p.contains(under))) d.to = { ground: true };
    d.ghost.classList.toggle('out', !!(d.to && d.to.ground));
  }
  listOf(k) { return inPack(k) && this.g.bag ? (this.g.bagNear() || { items: [] }).items : this.g.pack; }
  dropAt(d) {
    const g = this.g, to = d.to;
    if (!to || !g.goods().includes(d.s)) return;
    if (to.ground) { const e = itemMenu(g, d.s).entries.find(e => /^Put (it down$|down all)/.test(e.label)); if (e) e.done(); return; }
    const no = to.x === undefined ? g.move(d.s, to.k) : g.move(d.s, to.k, to.x, to.y, d.turn);
    if (no) g.say(`${no}.`);
  }

  // How he is, at a glance: a drawing, a few words, and one line about whatever is worst or was clicked.
  me(g) {
    const b = g.body, parts = bodyParts(b, g.env), all = vitals(b, g.env), roof = sheltered(g.env), again = () => this.pack(this.p, g);
    const told = [...all.map(v => ({ key: v.name, name: v.words[v.at], text: v.note, level: v.level })), ...Object.keys(parts).map(k => ({ key: k, name: parts[k].name, text: parts[k].text, level: parts[k].level }))];
    const now = told.find(q => q.key === this.pick) || told.filter(q => q.level).sort((a, c) => c.level - a.level)[0], choose = k => () => { this.pick = this.pick === k ? null : k; again(); };
    const fig = figure(g, parts, now ? now.key : null);
    for (const q of fig.querySelectorAll('[data-part]')) { q.onclick = choose(q.dataset.part); q.append(document.createElementNS('http://www.w3.org/2000/svg', 'title')); q.lastChild.textContent = `${parts[q.dataset.part].name}. ${parts[q.dataset.part].text}`; }
    // Six things always show. The rest only when something is off.
    const always = new Set(['Warmth', 'Clothes', 'Food', 'Water', 'Energy', 'Spirits']);
    const states = all.filter(v => always.has(v.name) || v.level).map(v => { const q = el('button', { className: `state l${v.level}`, title: v.note, onclick: choose(v.name) }, el('span', { textContent: v.name }), el('b', { textContent: v.words[v.at] })); q.setAttribute('aria-pressed', !!now && now.key === v.name); return q; });
    const spot = el('div', { className: `spot l${now ? now.level : 0}` }, el('p', {}, el('b', { textContent: now ? now.name : 'All in working order' }), el('span', { textContent: now ? now.text : 'Nothing hurts, and nothing is urgent.' })),
      ...(now && now.key === 'Warmth' ? [el('div', { className: 'tags' }, ...heatWords(b, g.env, g.met || 0).map(([t, k]) => el('span', { className: k > 0 ? 'up' : k < 0 ? 'down' : '', textContent: t })))] : []));
    const self = selfMenu(g), dress = k => self.entries.find(e => e.label.endsWith(CLOTHES[k].name.toLowerCase())), care = self.entries.filter(e => e.care || /Wring|Empty my boots/.test(e.label));
    const boots = bootEntry(g), row = (name, off, word, e) => { const r = el('div', { className: 'row wear' }, el('span', { className: off ? 'off' : '', textContent: name }), el('span', { textContent: word })); if (e) r.append(button(off ? 'Put on' : 'Take off', () => g.order(e))); return r; };
    const torn = k => ((b.torn || {})[k] || 0), good = HANDY.map(([v, word], i) => [word, Object.keys(SKILLS).filter(k => { const n = b.skills[k] ?? 1; return n >= v && (!i || n < HANDY[i - 1][0]); }).map(k => SKILLS[k])]).filter(q => q[1].length);
    return el('section', { className: 'me' },
      el('div', { className: 'glance' }, fig, el('div', {}, el('h2', { textContent: g.who.name }), el('div', { className: 'states' }, ...states))),
      spot,
      el('div', {}, ...(care.length ? [el('div', { className: 'acts' }, ...care.map(e => button(e.label, () => g.order(e))))] : [])),
      el('div', {}, el('h3', { textContent: 'Wearing' }),
        ...['jacket', 'sweater', 'shirt'].map(k => row(CLOTHES[k].name, b.off[k], b.off[k] ? 'taken off' : [torn(k) > 0.6 ? 'in rags' : torn(k) > 0.25 ? 'torn' : '', wetWord(b.worn[k] / CLOTHES[k].hold)].filter(Boolean).join(', '), dress(k))),
        row('Boots', b.off.boots, b.off.boots ? 'taken off' : b.feet > 0.45 ? 'soaked' : b.feet > 0.15 ? 'damp' : 'dry', boots.why ? null : boots),
        ...Object.keys(WEAR).filter(k => (b.wear && b.wear[k]) || g.has(k)).map(k => { const on = b.wear && b.wear[k]; return row(ITEMS[k].name, !on, on ? (on.stiff > 0.3 ? 'stiff, ' : '') + wetWord(on.wet || 0) : 'not on', wearEntries(g, k)[0]); }),
        ...(b.stuff ? [row('In the jacket', false, b.stuff.wet > 0.4 ? 'wet stuffing' : b.stuff.k > 0.5 ? 'stuffed thick' : 'stuffing gone flat')] : [])),
      el('div', {}, el('h3', { textContent: 'On my mind' }), ...(g.log.length ? g.log.slice(-2).reverse().map(l => el('p', { className: 'thought ' + (l.tone || ''), textContent: l.text })) : [el('p', { textContent: 'Nothing much.' })])),
      el('div', {}, el('h3', { textContent: 'Shelter' }), el('p', { textContent: roof ? `${roof.word}. ${roof.note}` : 'In the open.' })),
      el('div', {}, el('h3', { textContent: 'What I know' }), ...good.map(([word, a]) => el('p', { textContent: `${word}${word === 'Second nature' ? ': ' : ' '}${andList(a)}.` }))));
  }

  // ---------- crafting ----------
  craft(p, g) {
    const why_ = new Map(RECIPES.map(q => [q, missing(g, q)])), can = q => !why_.get(q);
    // It opens on the last thing made, if that can be made again, or else on something that can be made now.
    if (p.dataset.shows !== 'craft') { this.recipe = (this.used && can(this.used) && this.used) || RECIPES.find(q => can(q) && Object.keys(q.needs).length) || RECIPES.find(can) || this.used || RECIPES[0]; this.ask = null; }
    const r = this.recipe, step = r.then && stepOf(g, r), begun = step && r.then.includes(step.label);
    const sig = JSON.stringify(['craft', r.name, begun && step.label, this.ask, [...why_.values()], Object.keys({ ...r.needs, ...r.later }).map(k => g.count(k)), g.edge()]);
    if (sig === this.sig && p.dataset.shows === 'craft') return;
    const was = p.dataset.shows === 'craft' && p.querySelector('.recipes'), top = was ? was.scrollTop : 0, focus = was && document.activeElement && document.activeElement.dataset.recipe;
    this.sig = sig; p.dataset.shows = 'craft'; p.className = 'wide craft';
    const list = el('div', { className: 'recipes' });
    const now = RECIPES.filter(can), groups = [...(now.length ? [['With what I have', now]] : []), ...[...new Set(RECIPES.map(q => q.group))].map(k => [k, RECIPES.filter(q => q.group === k && !can(q))])];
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
    const why = why_.get(r), have = (id, n) => { const got = g.count(id), alt = got < n && (r.or || []).some(k => g.count(k) >= n); return need(id, id, ITEMS[id].name + (alt ? ', or sticks' : ''), got >= n || alt, alt ? 'have it' : `${Math.min(got, 99)} of ${n}`); };
    const go = button(begun ? step.label : r.make ? 'Make it' : r.tie ? 'Choose the two ends' : 'Choose a place', () => { this.used = r; if (r.make) g.order(stepOf(g, r)); else this.ui.build(r); }, why);
    go.classList.add('main');
    p.replaceChildren(this.screens('craft'), el('div', { className: 'two' }, list, el('section', { className: 'recipe' },
      el('h2', { textContent: r.name }), el('p', { textContent: r.text }),
      ...(begun ? [el('h3', { textContent: 'Already begun' }), el('p', { textContent: step.note })] : Object.keys(r.needs).length || r.edge ? [el('h3', { textContent: 'To start' }), ...Object.keys(r.needs).map(k => have(k, r.needs[k])), ...(r.edge ? [need('edge', 'knife', 'Something sharp', g.edge(), g.edge() ? 'have it' : 'missing')] : [])] : [el('h3', { textContent: 'Needs nothing but time' })]),
      ...(r.later ? [el('h3', { textContent: 'To finish it' }), ...Object.keys(r.later).map(k => have(k, r.later[k]))] : []),
      el('div', { className: 'acts' }, go), ...(why ? [el('p', { className: 'soft', textContent: /^Needs /.test(why) ? 'Click what is missing to see where it is found.' : why + '.' })] : []),
      el('p', { className: 'soft', textContent: 'What lies on the ground beside me counts too.' }))));
    p.querySelector('.recipes').scrollTop = top; if (focus) p.querySelector(`[data-recipe="${focus}"]`)?.focus({ preventScroll: true });
  }
}

// The character, drawn front on: clothes as worn, and each part tinted by how it is doing.
function figure(g, parts, pick) {
  const b = g.body, top = !b.off.jacket ? ['#9d3b2c', '#7f2d22'] : !b.off.sweater ? ['#8b8063', '#716850'] : ['#6d7c86', '#57656e'], skin = '#c99775', pants = '#5b5340', boot = '#4a3324';
  const packed = !g.bag, roll = g.pack.filter(lashed).find(s => s.id === 'bag' || s.id === 'blanket' || s.id === 'tarp');
  const part = (id, d, fill) => `<g data-part="${id}" class="l${parts[id].level}${pick === id ? ' on' : ''}"><path d="${d}" fill="${fill}"/><path class="tint" d="${d}"/></g>`;
  const axe = g.pack.some(s => s.in === 'belt' && (s.id === 'axe' || s.id === 'hatchet')), knife = g.pack.some(s => s.in === 'belt' && /knife$/.test(s.id));
  const load = [...new Set(g.pack.filter(s => s.in === 'arms').map(s => s.id))].slice(0, 3);
  return svg(`<svg class="figure" viewBox="0 0 200 392" aria-label="The Builder">
    ${packed ? `<g class="gear"><path d="M58 62 Q100 44 142 62 L148 176 Q100 188 52 176 Z" fill="#5a6a44"/><path d="M60 50 Q100 34 140 50 L142 68 H58 Z" fill="#6c7d51"/></g>` : ''}
    ${roll && packed ? `<rect x="40" y="26" width="120" height="22" rx="11" fill="${{ bag: '#3f6474', blanket: '#8b3a2d', tarp: '#7d7350' }[roll.id]}"/><path d="M66 26 V48 M134 26 V48" stroke="#d3b16b" stroke-width="3"/>` : ''}
    ${part('legL', 'M101 196 L133 196 Q136 270 128 340 L106 340 Z', pants)}${part('legR', 'M99 196 L67 196 Q64 270 72 340 L94 340 Z', '#544c3a')}
    ${part('footL', 'M106 338 H129 L134 362 Q135 371 126 371 H109 Q104 371 105 362 Z', boot)}${part('footR', 'M94 338 H71 L66 362 Q65 371 74 371 H91 Q96 371 95 362 Z', boot)}
    ${part('armL', 'M137 82 Q155 86 158 116 L164 196 L146 199 L136 128 Z', top[1])}${part('armR', 'M63 82 Q45 86 42 116 L36 196 L54 199 L64 128 Z', top[1])}
    ${part('handL', 'M146 199 L164 196 Q170 210 165 221 Q157 228 149 221 Q144 211 146 199 Z', skin)}${part('handR', 'M54 199 L36 196 Q30 210 35 221 Q43 228 51 221 Q56 211 54 199 Z', skin)}
    ${part('chest', 'M84 74 Q100 82 116 74 L138 82 Q142 112 136 142 H64 Q58 112 62 82 Z', top[0])}${part('belly', 'M64 142 H136 Q134 172 135 200 H65 Q66 172 64 142 Z', top[0])}
    <path d="M100 80 V200" stroke="#0004" stroke-width="2"/><path d="M65 190 H135 V199 H65 Z" fill="#3b2a1d"/><rect x="94" y="189" width="12" height="11" rx="2" fill="#a98b52"/>
    ${packed ? '<path d="M76 78 Q70 112 72 146 M124 78 Q130 112 128 146" stroke="#46542f" stroke-width="7" fill="none"/>' : ''}
    ${axe ? '<path d="M129 190 L134 262" stroke="#a97b4c" stroke-width="5"/><path d="M124 184 h16 v13 q-10 0 -19 6 q2 -10 3 -19Z" fill="#87918f"/>' : ''}${knife ? '<path d="M76 192 h7 v16 h-7z" fill="#74492c"/><path d="M75 208 h9 l-2 24 h-4z" fill="#4a3324"/>' : ''}
    ${part('head', 'M88 62 L86 74 Q100 84 114 74 L112 62 Q122 52 121 34 Q120 13 100 13 Q80 13 79 34 Q78 52 88 62 Z', skin)}
    <path d="M80 38 Q80 60 92 66 Q100 70 108 66 Q120 60 120 38 Q116 48 109 49 Q100 46 91 49 Q84 48 80 38Z" fill="#4f3322" pointer-events="none"/><path d="M76 30 Q76 6 100 6 Q124 6 124 30 Q100 24 76 30Z" fill="#6b7a4b" pointer-events="none"/><path d="M75 25 Q100 18 125 25 V33 Q100 26 75 33Z" fill="#59663d" pointer-events="none"/>
    <path d="M90 39 h5 M105 39 h5" stroke="#2c1d14" stroke-width="2.4" stroke-linecap="round" pointer-events="none"/><path d="M95 56 Q100 58 105 56" stroke="#2c1d14" stroke-width="1.6" fill="none" pointer-events="none"/>
    ${b.hand > 0 && b.bound ? '<path d="M147 204 L167 201 M147 210 L168 207" stroke="#e6dfcd" stroke-width="4"/>' : ''}
    ${load.map((id, i) => `<g transform="translate(${66 + i * 12} ${124 - i * 4})" class="gear">${icon(id, sizeOf(id).h > sizeOf(id).w).replace('<svg', `<svg width="74" height="46"`)}</g>`).join('')}
  </svg>`);
}
