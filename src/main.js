// Puts the game, the picture, the sound and the controls together.
import { Game, PACES } from './game.js';
import { View, ZOOM } from './view.js';
import { loadArt } from './art.js';
import { Sound } from './audio.js';
import { menuFor, moveMenu, selfMenu, price } from './actions.js';
import { ITEMS, BUDGET, DEFAULT_KIT } from './items.js';
import { BUILDER, coreF, feelings, weightKg } from './body.js';
import { KINDS, wide, LAND } from './world.js';
import { seedFromText } from './rng.js';
import { BEASTS } from './animals.js';
import { sheltered, isRoof, compass } from './shelter.js';
import { Panels } from './panels.js';
import { Tying } from './tying.js';
import { Placing } from './placing.js';
import { Laying } from './laying.js';
import { LODGES } from './lodges.js';
import { STYLES } from './rooms.js';
import { Walling } from './walling.js';
import { RECIPES } from './recipes.js';
import { statueName } from './evening.js';
import { chooser } from './kits.js';
import { nightWords, coldest, pages, story } from './journal.js';
import { setCursor } from './cursor.js';
import { word, chartOf, addToMap, whereWords } from './nav.js';
import { drawMap } from './mapview.js';
import { THINK } from './voice.js';

const $ = id => document.getElementById(id), SAVE = 'boreal-run-v1', PREFS = 'boreal-prefs-v1';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  drop(k) { try { localStorage.removeItem(k); } catch { /* nothing kept */ } },
};
const canSave = store.set('boreal-check', 1);
const prefs = { sound: 0.8, music: true, quality: 'auto', ...store.get(PREFS) }; prefs.mix = { river: 0.7, nature: 0.7, music: prefs.music ? 0.7 : 0, ...prefs.mix };

let view, game, playing = false, panel = null, lastPick = null, tying = null;
const sound = new Sound(); sound.level = prefs.sound; sound.music = prefs.mix.music > 0; Object.assign(sound.mix, prefs.mix);

// ---------- run ----------
function begin(opts) {
  untie();
  game = new Game(opts);
  view.setGame(game);
  if (window.__test) window.game = game;
  game.on((type, d) => {
    if (type === 'say') { showSay(d); if (d.tone === 'bad' && speed) setSpeed(1); }           // trouble brings time back to normal
    if (type === 'sleep') { setSpeed(1); if (d) { closePanel(); closeMenu(); } $('night').hidden = !d; $('night').firstElementChild.textContent = 'Sleeping…'; }
    if (type === 'pack' || type === 'queue') { if (panel === 'pack' || panel === 'craft') drawPanel(); }
    if (type === 'thing' || type === 'unthing') stale = true;
    if (type === 'showmap') openMap(d); if (type === 'map' && panel === 'map') { $('panel').dataset.sig = ''; drawPanel(); }
    if (type === 'open') { panel = 'pack'; drawPanel(); }
    if (type === 'move') { moving = [moveMenu(game, d), lastMenu.x, lastMenu.y]; }
    if (type === 'build') panels.ui.build(d);
    if (type === 'tie') { untie(); closePanel(); tying = new Tying(view, game, d, $('tie')); if (lastPick) tying.pointer = { x: lastPick.x, y: lastPick.y }; }
    if (type === 'sleep' && d && tying) tying.close();
    if (type === 'plan') { closePanel(); untie(); tying = new Laying(view, game, d, $('tie'), d.at); if (lastPick && !d.at) tying.pointer = { x: lastPick.x, y: lastPick.y }; tying.look(); }
    if (type === 'piece') { closePanel(); untie(); tying = new Walling(view, game, d, $('tie'), d.at); if (lastPick && !d.at) tying.pointer = { x: lastPick.x, y: lastPick.y }; tying.look(); }
    if (type === 'noise') sound.snap();
    if (type === 'beast') sound.beast(d, view.right);
    if (type === 'shot') { sound.shot(d); view.beasts.shot(d); }
    if (type === 'shout') sound.shout();
    if (type === 'dawn') dawn(d);
    if (type === 'save') save();
    if (type === 'over') over(d);
  });
  $('says').replaceChildren(); setSpeed(1);
  $('night').hidden = true; resume(); $('hud').hidden = false; closePanel(); closeMenu();
  sound.start();
}
// Point out where something goes. at: where the menu was opened, which is where it starts.
function placeIt(r, at) { closePanel(); untie(); tying = new Placing(view, game, r, $('tie'), at); if (lastPick && !at) tying.pointer = { x: lastPick.x, y: lastPick.y }; tying.look(); }
const thingName = e => (RECIPES.find(r => r.key === e.key) || { name: { firebase: 'fire', firesnow: 'fire' }[e.key] || 'this' }).name;
function untie() { if (tying) { tying.remove(); tying = null; } }
function save() { if (game && !game.over && playing) store.set(SAVE, game.serialize()); }
function leave() { save(); untie(); playing = false; game = null; $('hud').hidden = true; $('night').hidden = true; closeMenu(); closePanel(); backdrop(); title(); }

function showSay({ text, tone }) {
  const p = el('p', { textContent: text, className: tone });
  $('says').append(p);
  while ($('says').children.length > 3) $('says').firstChild.remove();
  setTimeout(() => (p.style.opacity = 0), 5500 + text.length * 45); setTimeout(() => p.remove(), 7200 + text.length * 45);
}

// ---------- screens ----------
// While a card is up, everything else on the screen is out of the way. back is what Esc does there.
let back = null;
function resume() { back = null; playing = true; $('front').hidden = true; document.body.classList.remove('card'); }
function front(wide, ...kids) { const f = $('front'); back = null; keys.clear(); document.body.classList.add('card'); f.className = wide ? 'wide' : ''; f.hidden = false; f.replaceChildren(el('section', {}, ...kids)); f.scrollTop = 0; $('tag').hidden = true; view.mark(null); }
const go = (text, fn, main) => el('button', { className: 'go' + (main ? ' main' : ''), textContent: text, onclick: fn });
const html = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content; };

function title() {
  const kept = store.get(SAVE), saved = kept && (kept.land || 1) <= LAND ? kept : null;     // a run on land this version cannot grow is not offered
  front(false,
    el('h1', { textContent: 'Alone' }),
    el('p', { textContent: 'It is August 15 in the northern forest. Nobody is coming. Find what you need, and see the morning.' }),
    ...(saved ? [go(`Continue, day ${Math.floor((saved.state.t - 345) / 1440) + 1}`, () => begin({ save: saved }), true)] : []),
    go('New run', () => gear(), !saved),
    go('How to play', () => help(title)),
    el('p', { className: 'soft', textContent: 'First playable test. The name and all the numbers can still change.' + (kept && !saved ? ' Your last run was on the wilder forest, which has been taken out, so it cannot be continued.' : '') + (canSave ? '' : ' This browser is not letting the game keep saves.') }));
}

function gear() {
  const pick = chooser(el, store.get('boreal-kit') || DEFAULT_KIT, store.get('boreal-points')), seed = el('input', { id: 'seed', placeholder: 'Random', maxLength: 24, autocomplete: 'off' }), w = BUILDER;
  // Walking in ends the run that is kept. That is said from the start, and takes a second press.
  const kept = store.get(SAVE), day = kept && kept.state && (kept.land || 1) <= LAND ? Math.floor((kept.state.t - 345) / 1440) + 1 : 0;
  const line = el('p', { className: 'ends', hidden: !day, textContent: `Your day ${day} run ends when you walk in.` });
  let sure = !day;
  const enter = go('Walk in', () => {
    if (!sure) { sure = true; enter.textContent = `End day ${day} and walk in`; line.textContent = `Your day ${day} run ends when you walk in. Press again if that is all right, or go back and continue it.`; return; }
    store.set('boreal-kit', pick.kit); store.set('boreal-points', pick.most); store.drop(SAVE); const s = seed.value.trim(); begin({ seed: s ? seedFromText(s) : Math.floor(Math.random() * 1e6), kit: pick.kit }); save(); game.say('The sound of the plane fades. Then there is only wind in the spruce.');
  }, true);
  front(true, el('div', { className: 'choose' },
    el('header', {}, el('h2', { textContent: 'What to carry in' }), pick.many, pick.points), pick.kits, pick.box,
    el('aside', {}, pick.tell, el('div', { className: 'who' }, el('h3', { textContent: w.name }), el('p', { textContent: `${w.back}. Good with an axe and with shelter, slow at tracking and fishing. ${w.workLb} lb on the back is comfortable, ${w.heavyLb} lb is a crawl.` }), el('p', { className: 'soft', textContent: 'Wool shirt, sweater, canvas jacket and boots come free.' })),
      el('label', {}, 'Forest name or number', seed), line, el('div', { className: 'acts' }, enter, go('Back', title)))));
  $('front').className = 'wide pickgear'; back = title;
}

function help(to) {
  const card = (name, text) => `<section><h3>${name}</h3><p>${text}</p></section>`;
  front(true, el('h2', { textContent: 'How to play' }), html(`<div class="tips">
    ${card('Moving', '<kbd>W A S D</kbd>, or click the ground. <kbd>X</kbd> changes pace. <kbd>Q</kbd> <kbd>E</kbd> turn the view, and the wheel zooms.')}
    ${card('Doing things', '<kbd>Right-click</kbd> anything: a tree, the ground, water, yourself. Work goes on until it is done. <kbd>Esc</kbd> stops it, and <kbd>Shift</kbd> lines up the next job.')}
    ${card('Pack and body', '<kbd>Tab</kbd> opens both. Drag things between pockets, <kbd>R</kbd> turns one, and a click shows what it is good for.')}
    ${card('Crafting', '<kbd>C</kbd> shows everything that can be made or built, and where to find what is missing.')}
    ${card('Finding the way', 'Cut blazes on trees and stack stones, or draw a map on birch bark with charcoal. <kbd>M</kbd> opens it. In the dark or in fog he can lose his way.')}
    ${card('Time', '<kbd>1</kbd> pauses, <kbd>2</kbd> is normal, <kbd>3</kbd> and <kbd>4</kbd> run faster. The body burns faster too.')}
    ${card('Saving', 'The game saves by itself, and when you leave. One run at a time, and death ends it.')}</div>
    <p>There are no meters. Watch the light, and listen to what he thinks.</p>
    <p class="soft small">Recordings: birds by kvgarlic, stream by gluckose, wind by Felix Blume, fire by ezwa, and rain by alex36917 (<a style="color:inherit" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, trimmed and filtered).</p>`), go('Back', to, true)); back = to;
}

// Volume sliders. They can be heard while they are moved, since the forest keeps sounding behind the menu.
function volumes() {
  const row = (k, name) => {
    const at = () => Math.round((k === 'all' ? prefs.sound : prefs.mix[k]) * 100), i = el('input', { type: 'range', min: 0, max: 100, step: 5, value: at() }), o = el('output', {}), show = () => { o.textContent = at() ? `${at()}%` : 'Off'; i.style.setProperty('--at', at() + '%'); };
    i.oninput = () => { const v = +i.value / 100; if (k === 'all') prefs.sound = v; else prefs.mix[k] = v; if (k === 'music') { prefs.music = v > 0; if (sound.music !== prefs.music) sound.setMusic(prefs.music); } sound.volume(k, v); store.set(PREFS, prefs); show(); };
    show(); return el('label', {}, el('span', { textContent: name }), i, o);
  };
  return el('div', { className: 'volumes' }, row('all', 'All sound'), row('river', 'River'), row('nature', 'Wind, rain and birds'), row('music', 'Music'));
}

function pause() {
  if (!game || game.over) return;
  save(); playing = false; closeMenu();
  const q = el('button', { className: 'go' });
  const draw = () => { q.textContent = `Graphics: ${prefs.quality}`; };
  q.onclick = () => { const l = ['auto', 'high', 'medium', 'low']; prefs.quality = l[(l.indexOf(prefs.quality) + 1) % 4]; setQuality(); store.set(PREFS, prefs); draw(); };
  draw();
  front(false, el('h2', { textContent: 'Paused' }), el('p', { className: 'soft', textContent: canSave ? `Saved. This forest is number ${game.seed}.` : `This browser is not letting the game keep saves. This forest is number ${game.seed}.` }),
    go('Keep going', resume, true), go('How to play', () => help(() => { playing = true; pause(); })), q, volumes(), go('Save and leave', leave)); back = resume;
}

const facts = g => html(`<div class="facts"><div><b>${Math.round(g.body.burned).toLocaleString()}</b><span>kcal burned</span></div><div><b>${Math.round(g.body.eaten).toLocaleString()}</b><span>kcal eaten</span></div><div><b>${((g.who.weightLb / 2.2046 + 1.5 - weightKg(g.body)) * 2.2046).toFixed(1)} lb</b><span>body weight lost</span></div><div><b>${(g.stats.walked / 160.9).toFixed(1)} mi</b><span>of country walked</span></div></div>`);

function dawn(day) {
  if (day !== 2) { game.say(`Day ${day}. Still here.`, 'good'); return; }
  playing = false; closeMenu(); closePanel(); $('day').textContent = `Day ${day}`;
  const last = game.journal[day - 1], n = nightWords(last), on = () => { resume(); save(); };
  front(false, el('h1', { textContent: `Day ${day}` }), el('p', { textContent: `You made it through the first night.${n.length && coldest(last) < 3 ? ' Barely.' : ''}` }), ...(n.length ? [el('ul', { className: 'night' }, ...n.map(t => el('li', { textContent: t })))] : []), facts(game),
    go('Keep going', on, true), go('Save and leave', () => { playing = true; leave(); })); back = on;
}
function over({ cause, day }) {
  untie(); store.drop(SAVE); playing = false; closeMenu(); closePanel(); $('hud').hidden = true; $('night').hidden = true;
  const why = { cold: 'The cold took you. Near the end it did not even feel cold.', thirst: 'Your body ran out of water.', hunger: 'There was nothing left to burn.', fall: 'It was one bad step, and a long way down.', river: 'The river took your feet, and then it held you under.', ice: 'The ice kept breaking under your hands. In the end you could not pull yourself out.', tapout: 'You dug out the radio, sat with it a long time, and asked them to come. By evening there was an engine overhead, a blanket, and someone else’s voice. You lived. That counts.' }[cause];
  front(false, el('h1', { textContent: `Day ${day}` }), el('p', { textContent: why || 'It ended here.' }),
    el('dl', { className: 'story' }, ...story(game).flatMap(([k, t]) => [el('dt', { textContent: `Day ${k}` }), el('dd', { textContent: t })])), facts(game), go('New run', gear, true), go('Main menu', () => { backdrop(); title(); }));
}

// ---------- right-click menu ----------
let menu = null, moving = null, stale = false, lastMenu = { x: 0, y: 0 };
function closeMenu() { menu = null; clearTimeout(hoverWait); $('ctx').hidden = true; $('ctx').replaceChildren(); view && view.mark(null); }
// The menu opens in columns: first what is there, then what can be done with it, then more of the same kind.
let hoverWait = 0;
function openMenu(groups, x, y, at) {
  closeMenu(); menu = { at }; lastMenu = { x, y };
  // Lines of one kind share a row that opens its own column. What cannot be done now waits behind one line at the end.
  const fold = list => { const no = list.filter(e => e.why), yes = list.filter(e => !e.why); return yes.length && no.length > 1 ? [...yes, { label: 'Not yet', later: true, sub: no }] : [...yes, ...no]; };
  const nest = list => {
    const out = [], by = {};
    for (const e of list) if (!e.in) out.push(e); else (by[e.in] || (out.push(by[e.in] = { label: e.in, sub: [] }), by[e.in])).sub.push(e);
    for (const k in by) by[k].sub.sort((a, b) => !!a.why - !!b.why);
    return fold(out);
  };
  groups = groups.filter(g => g.entries.length).map(g => ({ ...g, entries: g.entries.map(e => (e.lay ? { ...e, why: e.lacks } : e)) }));          // where it fits is found with the pointer
  const box = $('ctx'); box.hidden = false; $('tag').hidden = true;
  // Columns always open to the right, so the first one starts far enough left for the rest to fit.
  const plain = groups.length === 1 && !groups[0].entries.some(e => e.in && e.in !== 'Make');
  const rows = groups.map(g => (plain ? fold(g.entries) : nest(g.entries))), deep = rows.some(r => r.some(e => e.sub));
  const wide = (groups.length > 1 ? 189 : 0) + 289 * (deep ? 2 : 1), left = Math.max(8, Math.min(x + 4, innerWidth - 8 - wide));
  if (groups.length === 1) column(0, { ...groups[0], rows: rows[0] }, left, y + 4);
  else {
    const first = column(0, { rows: groups.map((g, i) => ({ label: g.title, note: g.note, sub: rows[i] })) }, left, y + 4);
    first.querySelector('button').open();                                      // the nearest thing is open from the start
  }
  if (at) view.mark(at, 1);
}
function column(level, { title, note, rows }, x, y) {
  const box = $('ctx'); while (box.children.length > level) box.lastChild.remove();
  const info = el('p', { className: 'info' }), col = el('div', { className: 'col' + (level || title ? '' : ' first') });
  col.setAttribute('role', 'menu');
  if (title) col.append(el('h3', { textContent: title })); if (note) col.append(el('p', { textContent: note }));
  const list = el('div', { className: 'rows' }); col.append(list);
  for (const e of rows) {
    const b = el('button', { className: (e.minor ? 'minor' : '') + (e.sub ? ' sub' : '') + (e.later ? ' later' : '') }, e.label);
    b.setAttribute('role', 'menuitem');
    if (e.why) { b.setAttribute('aria-disabled', 'true'); b.append(el('small', { textContent: e.why + (/[.?!]$/.test(e.why) ? '' : '.') })); }
    const tell = () => { const t = e.sub ? e.note || '' : e.why ? '' : [price(game, e), e.note].filter(Boolean).join('. '); info.textContent = t && t + (/[.?!]$/.test(t) ? '' : '.'); };
    const mark = () => { for (const q of list.children) q.classList.toggle('on', q === b); };
    if (e.sub) {
      b.setAttribute('aria-haspopup', 'menu');
      b.open = () => { clearTimeout(hoverWait); if (b.classList.contains('on') && box.children.length > level + 1) return; mark(); const r = b.getBoundingClientRect(), c = col.getBoundingClientRect(); return column(level + 1, { rows: e.sub, note: e.note }, c.right + 3, r.top - 5); };
      b.onclick = b.open;
    } else b.onclick = ev => { if (e.why) return; closeMenu(); if (e.lay) return placeIt({ key: e.key, name: thingName(e) }, e.at); if (e.instant) { e.done(); if (moving) { openMenu([moving[0]], moving[1], moving[2]); moving = null; } refresh(); } else game.order({ ...e }, !ev.shiftKey); };
    b.onfocus = tell;
    b.onpointerenter = ev => { tell(); if (ev.pointerType === 'touch') return; clearTimeout(hoverWait); hoverWait = setTimeout(() => { if (e.sub) b.open(); else { mark(); while (box.children.length > level + 1) box.lastChild.remove(); } }, e.sub ? 70 : 220); };
    list.append(b);
  }
  if (rows.some(e => !e.sub && !e.why)) col.append(info);
  box.append(col);
  const r = col.getBoundingClientRect();
  col.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
  col.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
  return col;
}
// Arrow keys move through the columns, and Enter chooses.
function menuKey(e) {
  const k = e.key; if (!/^Arrow/.test(k)) return false;
  const cols = [...$('ctx').children], at = document.activeElement, c = Math.max(0, cols.findIndex(q => q.contains(at))), rows = [...cols[c].querySelectorAll('button')], i = rows.indexOf(at);
  if (k === 'ArrowDown') rows[(i + 1) % rows.length].focus();
  if (k === 'ArrowUp') rows[(i - 1 + rows.length) % rows.length].focus();
  if (k === 'ArrowRight' && at.open) { at.open(); $('ctx').children[c + 1]?.querySelector('button').focus(); }
  if (k === 'ArrowLeft' && c) (cols[c - 1].querySelector('.on') || cols[c - 1].querySelector('button')).focus();
  e.preventDefault(); return true;
}

// ---------- side panels ----------
let lastScreen = 'pack';
const panels = new Panels({
  menu: (groups, x, y) => openMenu(groups, x, y), close: () => closePanel(), open: name => { if (panel !== name) toggle(name); },
  build(r) {
    closePanel(); untie();
    if (r.tie) return game.emit('tie', { type: r.tie, first: null });
    if (r.piece) return game.emit('piece', { style: r.piece });
    if (r.plan) return game.emit('plan', { style: r.plan });
    placeIt(r);
  },
});
function closePanel() { if (panels.stop) panels.stop(); panel = null; $('panel').dataset.shows = ''; $('panel').hidden = true; arrange(); }
// Thoughts, the job line and the man himself keep to the part of the screen that is free.
function arrange() {
  const free = $('panel').hidden ? innerWidth : $('panel').getBoundingClientRect().left, tight = free < 300, hud = $('hud');
  hud.style.setProperty('--mid', (tight ? innerWidth : free) / 2 + 'px'); hud.style.setProperty('--room', (tight ? innerWidth : free) - 28 + 'px'); hud.style.setProperty('--edge', innerWidth - free + 'px'); hud.classList.toggle('tight', tight);
  if (view) view.slideTo = tight ? 0 : 0.5 - free / 2 / innerWidth;
}
function toggle(name) { if (panel === name) closePanel(); else { panel = name; drawPanel(); $('panel').scrollTop = 0; } }
function refresh() { if (panel) drawPanel(); }
function drawPanel() {
  const p = $('panel'), g = game; p.hidden = false;
  if (panel === 'pack' || panel === 'body') lastScreen = panel;
  if (panel === 'pack') panels.pack(p, g);
  else if (panel === 'craft') panels.craft(p, g);
  else if (panel === 'body') panels.body(p, g);
  else if (panel === 'map') mapPanel(p, g);
  else if (panel === 'log') {
    const all = pages(g), sig = 'log' + JSON.stringify(all) + g.log.length; if (p.dataset.sig === sig && p.dataset.shows === 'log') return;
    p.className = 'log'; p.dataset.shows = 'log'; p.dataset.sig = sig;
    p.replaceChildren(el('header', {}, el('h2', { textContent: 'Journal' }), panels.x()), ...all.flatMap(d => [el('h3', { textContent: `Day ${d.day}` }), ...(d.sky ? [el('p', { textContent: d.sky })] : []),
      el('dl', {}, ...(d.parts.length ? d.parts : [['', 'Nothing done yet worth writing down.']]).concat(d.night ? [['The night', d.night]] : []).flatMap(([a, t]) => [el('dt', { textContent: a }), el('dd', { textContent: t })]))]),
      ...(g.log.length ? [el('h3', { textContent: 'Lately on my mind' }), el('ol', {}, ...g.log.slice(-6).reverse().map(l => el('li', { textContent: l.text })))] : []));
  }
  arrange();
}

// The bark map. It only says where he thinks he is.
let mapShown = null;
function openMap(s) { const had = game.stack('map'); if (!s && !had) return game.mull('noMap', 0.05, THINK.noMap); mapShown = s || (mapShown && game.goods().includes(mapShown) ? mapShown : had); if (panel !== 'map') toggle('map'); else drawPanel(); }
function mapPanel(p, g) {
  if (!g.atHand().includes(mapShown)) mapShown = g.stack('map'); if (!mapShown) return closePanel();
  const c = chartOf(g, mapShown), e = addToMap(g, mapShown), sig = ['map', mapShown.chart, c.upTo, c.marks.length, Object.keys(c.places).length, whereWords(g, c), e.why].join(); if (p.dataset.sig === sig && p.dataset.shows === 'map') return;
  const canvas = el('canvas'); p.className = 'map'; p.dataset.shows = 'map'; p.dataset.sig = sig; drawMap(canvas, c, g.seed + (mapShown.chart || 0), Math.min(2, devicePixelRatio || 1) > 1 ? 2 : 1.5);
  const add = el('button', { className: 'act', textContent: 'Add to the map', onclick: () => { if (!e.why) game.order(e); } }); if (e.why) add.setAttribute('aria-disabled', 'true');
  p.replaceChildren(el('header', {}, el('h2', { textContent: 'My map' }), panels.x()), canvas, el('p', { className: 'here', textContent: whereWords(g, c) }), el('footer', {}, add, el('small', { textContent: e.why ? e.why + '.' : 'I’ve been places that aren’t on it yet.' })));
}

// ---------- controls ----------
const keys = new Set();
function steer() {
  const u = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0), v = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
  if (!u && !v) return { x: 0, z: 0 };
  const r = view.right, k = Math.hypot(view.back.x, view.back.z), x = r.x * u - view.back.x / k * v, z = r.z * u - view.back.z / k * v, l = Math.hypot(x, z);
  return { x: x / l, z: z / l };
}
// E turns the view clockwise, Q the other way. Holding the key keeps it turning, one step ahead at most.
function turn(way, held) {
  const left = Math.abs(view.yawTo - view.yaw);
  if (left > (held ? 0.25 : Math.PI / 2 + 0.1)) return;
  closeMenu(); view.turn(way);
}
function setPace(p) { if (game) game.p.pace = p; }
// The whole world runs faster together: work, walking, weather, fire, hunger and cold.
let speed = 1;
function setSpeed(x) { speed = x; view.speed = sound.speed = x; if (game) game.speed = x; for (const b of $('speed').children) { b.classList.toggle('on', +b.dataset.x === x); b.setAttribute('aria-pressed', +b.dataset.x === x); } }
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.key !== 'Escape') return;
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    if (panels.drag) panels.stop(); else if (menu) closeMenu(); else if (tying && tying.open) tying.close(); else if (panel) closePanel(); else if (!$('front').hidden) { if (back) back(); } else if (playing && (game.current || game.sitting || game.lying)) { if (game.asleep) game.wake('I sit up in the dark.'); else game.stop(); } else if (playing) pause();
    return;
  }
  if (!playing) return;
  if (menu && menuKey(e)) return;
  if (k === 'r' && (panels.turn() || (tying && tying.turn && tying.turn()))) return;
  if (k === 'alt' && tying && tying.loose && tying.open) { e.preventDefault(); return tying.loose(true); }
  if (['tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && !menu) e.preventDefault();
  if (/^[wasd]$|^arrow/.test(k) && !e.ctrlKey && !e.metaKey && !(menu && k.startsWith('arrow'))) { keys.add(k); closeMenu(); }
  if ((k === 'q' || k === 'e') && !e.ctrlKey && !e.metaKey && !e.altKey) turn(k === 'e' ? 1 : -1, e.repeat);
  if (/^[1-4]$/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey && (!game.asleep || k < '3')) setSpeed([0, 1, 2, 5][k - 1]);
  if (k === 'x' && !e.repeat && !e.ctrlKey && !e.metaKey) { const all = Object.keys(PACES); setPace(all[(all.indexOf(game.p.pace) + 1) % all.length]); }
  if (k === 't' && !e.repeat && !e.ctrlKey && !e.metaKey && !game.asleep) setSpeed(speed === 1 ? 2 : speed === 2 ? 5 : 1);
  if (k === 'tab') { if (panel === 'pack' || panel === 'body' || panel === 'craft') closePanel(); else toggle(lastScreen); }
  if (k === 'i') toggle('pack'); if (k === 'b') toggle('body'); if (k === 'c' && !e.ctrlKey && !e.metaKey) toggle('craft'); if (k === 'j') toggle('log'); if (k === 'm' && !e.repeat && !e.ctrlKey && !e.metaKey) { if (panel === 'map') closePanel(); else openMap(); }
});
addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); if (e.key === 'Alt' && tying && tying.loose) { e.preventDefault(); tying.loose(false); } });
addEventListener('blur', () => { keys.clear(); if (tying && tying.loose) tying.loose(false); });

function bindView(c) {
  c.addEventListener('contextmenu', e => e.preventDefault());
  $('ctx').addEventListener('contextmenu', e => e.preventDefault());
  const menuAt = (x, y) => {
    const p = view.pick(x, y), self = Math.hypot(p.at.x - game.p.x, p.at.z - game.p.z) < 0.55;
    // A roof overhead counts as being here, wherever under it the pointer is.
    for (const t of game.thingsNear(p.at.x, p.at.z, 3)) if ((isRoof(t) || t.type === 'hut') && !p.things.includes(t)) p.things.push(t);
    const groups = menuFor(game, p.at, p.objects, p.things, true, p.beasts), me = selfMenu(game);
    if (self || game.lying) groups.unshift(me); else groups.push(me);
    const t = p.things[0] || p.objects[0];
    const a = p.beasts && p.beasts[0]; openMenu(groups, x, y, a && !Array.isArray(a) ? a : t || p.at);
  };
  c.addEventListener('pointerdown', e => {
    if (!playing || !game) return;
    sound.start();
    if (tying && tying.open) { if (e.button === 0) tying.press ? tying.press(e.clientX, e.clientY) : tying.click(e.clientX, e.clientY); else if (e.button === 2) tying.close(); return; }
    if (e.button === 2) { if (game.asleep && !(game.sleepMode.out > game.t)) game.wake('I sit up and listen.'); return menuAt(e.clientX, e.clientY); }
    if (menu) return closeMenu();
    if (e.button !== 0 || game.asleep) return;
    if (e.pointerType === 'touch') return menuAt(e.clientX, e.clientY);
    const at = view.ground(e.clientX, e.clientY);
    game.order({ label: 'Walking', time: 0, at, reach: 0.25, done() {} }, !e.shiftKey);
  });
  addEventListener('pointerup', e => { if (e.button === 0 && tying && tying.open && tying.release) tying.release(e.clientX, e.clientY); });
  c.addEventListener('pointermove', e => { lastPick = { x: e.clientX, y: e.clientY, fresh: true }; if (tying) tying.pointer = { x: e.clientX, y: e.clientY }; });
  c.addEventListener('pointerleave', () => { lastPick = null; view.cursor = null; view.point(null); if (tying) tying.pointer = null; $('tag').hidden = true; });
  c.addEventListener('wheel', e => { e.preventDefault(); view.zoomTo = Math.max(ZOOM.near, Math.min(ZOOM.far, view.zoomTo * Math.exp(Math.sign(e.deltaY) * Math.min(0.14, Math.abs(e.deltaY) * 0.0014)))); }, { passive: false });
}
$('day').onclick = () => toggle('log'); $('bPack').onclick = () => toggle('pack'); $('bBody').onclick = () => toggle('body'); $('bCraft').onclick = () => toggle('craft'); $('bMenu').onclick = pause;
$('jobstop').onclick = () => game && game.stop();
$('pace').onclick = e => e.target.dataset.p && setPace(e.target.dataset.p);
$('speed').onclick = e => { if (e.target.dataset.x && game && !game.asleep) setSpeed(+e.target.dataset.x); if (e.detail) e.target.blur(); };
addEventListener('visibilitychange', () => { sound.hush(document.hidden); if (document.hidden) { save(); keys.clear(); if (playing) pause(); } });
addEventListener('pagehide', save);
addEventListener('resize', () => { if (view) { view.size(); arrange(); } });

// ---------- picture quality ----------
let auto = 1, slow = 0, shownFor = 0;
function setQuality() {
  view.quality = prefs.quality === 'auto' ? auto : { high: 1, medium: 0.75, low: 0.5 }[prefs.quality];
  const s = view.quality > 0.7 ? 2048 : 1024;
  if (view.sun.shadow.mapSize.x !== s) { view.sun.shadow.mapSize.set(s, s); if (view.sun.shadow.map) { view.sun.shadow.map.dispose(); view.sun.shadow.map = null; } }
  view.size(); view.lastFill = null;
}
function watchSpeed(ms) {
  shownFor += ms;
  if (prefs.quality !== 'auto' || shownFor < 4000 || auto <= 0.5) return;
  slow = slow * 0.97 + ms * 0.03;
  if (slow > 30) { auto = auto > 0.8 ? 0.75 : 0.5; slow = 0; shownFor = 0; setQuality(); }
}

// ---------- every frame ----------
let drawnAt = 0, drawnFrom = '', last = 0, hudAt = 0, saveAt = 0, drift = 0;
function backdrop() {
  const g = new Game({ seed: 7, kit: DEFAULT_KIT }); g.t = 19.6 * 60; g.weather.day(0).spells = []; g.weather.day(0).cloudy = 0.1; g.updateEnv(0);
  view.setGame(g); view.zoomTo = view.zoom = 30; view.backdrop = g;
}
// Which way the wind goes across the screen, and how hard. Longer and fuller as it gets up.
function showWind(g) {
  const w = g.weather.at(g.t), box = $('wind'), svg = box.firstElementChild, k = Math.min(1, w.wind / 12), a = view.toScreen(g.p.x, 0, g.p.z), b = view.toScreen(g.p.x + Math.sin(w.from), 0, g.p.z + Math.cos(w.from)), turn = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  const was = box.turn ?? turn; box.turn = was + ((turn - was + 540) % 360 - 180) * 0.35;          // it swings round, the short way
  svg.style.transform = `rotate(${box.turn.toFixed(1)}deg) scale(${(0.62 + 0.45 * k).toFixed(2)}, ${(0.75 + 0.25 * k).toFixed(2)})`; box.style.opacity = w.wind < 1.2 ? 0 : 0.5 + 0.4 * k;
  svg.querySelector('.s2').style.opacity = w.wind > 3.5 ? 1 : 0; svg.querySelector('.s3').style.opacity = w.wind > 7 ? 1 : 0;
  const text = `${w.wind < 4 ? 'Light air' : w.wind < 9 ? 'A steady wind' : 'A hard wind'} from the ${compass(-Math.sin(w.from), -Math.cos(w.from))}${g.lull * (1 - g.env.roof.wind) < 0.4 ? '. Little of it reaches me here' : ''}`; if (box.lastElementChild.textContent !== text) box.lastElementChild.textContent = text;
}
function hud(now) {
  const g = game;
  $('day').textContent = `Day ${g.day}`;
  showWind(g);
  const f = feelings(g.body).sort((a, b) => b.level - a.level).slice(0, 7), roof = sheltered(g.env); if (roof) f.unshift(roof); const way = word(g); if (way) f.unshift(way);
  const sig = f.map(x => x.word + x.level + (x === roof ? x.note : '')).join();
  if ($('feel').dataset.sig !== sig) { $('feel').dataset.sig = sig; $('feel').replaceChildren(...f.map(x => el('li', { className: x.level < 0 ? 'calm' : 'l' + x.level }, x.word, el('small', { textContent: x.note })))); }
  for (const b of $('pace').children) b.classList.toggle('on', b.dataset.p === g.p.pace);
  const a = g.current, show = a && (a.time > 0 || g.queue.length);
  $('job').hidden = !show;
  if (show) { $('jobname').textContent = a.phase === 'walk' && a.time && a.at ? `Going to: ${a.label.toLowerCase()}` : a.label; $('jobnext').textContent = g.queue.length ? `Then: ${g.queue.map(q => q.label.toLowerCase()).join(', ')}` : ''; $('jobbar').style.width = (a.phase === 'work' ? a.spent * 100 : 0) + '%'; }
  // Keep an open screen current without pulling it out from under the pointer.
  const at = `${Math.round(g.p.x)},${Math.round(g.p.z)}`;
  if (panel === 'log' && now - drawnAt > 1500) { drawnAt = now; drawPanel(); }
  if (panel === 'map' && now - drawnAt > 1500 && !$('panel').matches(':active')) { drawnAt = now; drawPanel(); }
  if (panel === 'body' && now - drawnAt > 700 && !$('panel').matches(':active')) { drawnAt = now; drawPanel(); }
  if (panel === 'pack' && (stale || at !== drawnFrom || now - drawnAt > 3000) && !$('panel').matches(':active')) { drawnAt = now; drawnFrom = at; stale = false; drawPanel(); }
}
function tick(now) {
  requestAnimationFrame(tick);
  const ms = Math.min(250, now - last || 16), dt = ms / 1000; last = now;
  if (playing && game) {
    game.input = steer();
    for (let i = speed; i > 0 && playing && game; i--) game.update(dt);
  }
  if (!playing && !game) { drift += dt; const g = view.backdrop; g.p.x += dt * 0.22; g.p.z -= dt * 0.1; g.moving = 0.4; }
  if (tying && !tying.frame(dt)) untie();
  if (game && playing) {
    if (tying && tying.open) {
      $('tag').hidden = true; view.point(null);
      if (lastPick) { view.cursor = tying.grid ? null : view.ground(lastPick.x, lastPick.y); lastPick.fresh = true; }
      setCursor($('view'), tying.why ? 'no' : 'tie');
    } else if (lastPick && !menu && !game.asleep) {
      if (lastPick.fresh || lastPick.way !== view.right.x || game.moving || now - (lastPick.at || 0) > 250) {
        lastPick.fresh = false; lastPick.at = now; lastPick.way = view.right.x;
        const p = view.pick(lastPick.x, lastPick.y), t = p.things[0], o = p.objects[0], q = p.beasts[0]; view.cursor = p.at;
        const name = q ? (Array.isArray(q) ? (q[7] ? 'Blood' : 'Tracks') : BEASTS[q.kind].name) : t ? { wall: t.style && STYLES[t.style].name, roof: t.style && STYLES[t.style].name, fire: 'Fire', hut: 'Debris hut', bed: t.logs ? 'Raised bed' : 'Bough bed', tarp: 'Tarp shelter', leanto: 'Bough lean-to', post: 'Post', pit: 'Hole', trap: 'Trap', pile: t.items && t.items.length === 1 && ITEMS[t.items[0].id] ? (t.items[0].id === 'round' && t.items[0].n > 1 ? 'Log lengths' : ITEMS[t.items[0].id].name) : 'Pile of things', pack: 'My pack', trunk: 'Felled tree', carcass: 'Dead moose', blaze: 'Blazed tree', cairn: 'Cairn', stump: 'Stump', rack: t.loft ? 'Drying poles' : 'Drying rack', wicker: 'Basket', carving: t.type === 'carving' ? statueName(t) : '', lodge: LODGES[t.kind] && LODGES[t.kind].name, store: t.kind === 'cache' ? 'Raised cache' : t.kind === 'hoist' ? 'Hung food' : 'Food cache' }[t.type] : o ? KINDS[o.kind].name : game.world.bank(p.at.x, p.at.z) < 0.2 ? 'Stream' : '';
        const on = t || o;
        setCursor($('view'), name ? 'act' : 'arrow');
        view.point(q || on);
        const id = name + (on ? on.x + ',' + on.z : ''); if (id !== lastPick.id) { lastPick.id = id; lastPick.since = now; }
        $('tag').textContent = name; $('tag').style.left = lastPick.x + 'px'; $('tag').style.top = lastPick.y + 'px';
      }
      $('tag').hidden = !$('tag').textContent || now - (lastPick.since || now) < 350;                 // the name waits until he rests on a thing
    } else { $('tag').hidden = true; if (!menu) { view.point(null); setCursor($('view'), 'arrow'); } }
    if (now - hudAt > 120) { hudAt = now; hud(now); }
    if (now - saveAt > 30000) { saveAt = now; save(); }
    if (speed) sound.update(game, view.zoom, view.person, dt);
  }
  view.frame(playing || !game ? dt : 0, !!menu);
  watchSpeed(ms);
}

try {
  const wait = $('front').firstElementChild;
  view = new View($('view'), await loadArt('assets/', k => { wait.textContent = `Growing the forest… ${Math.round(k * 100)}%`; }));
  view.onThud = () => sound.thud();
  view.onBirds = () => sound.flutter();
  bindView($('view'));
  setQuality();
  backdrop();
  title();
  if (window.__test) Object.assign(window, { view, tyingNow: () => tying });
  requestAnimationFrame(tick);
} catch (err) {
  console.error(err);
  $('front').replaceChildren(el('p', { className: 'wait', textContent: /did not load/.test(err.message) ? 'Part of the forest did not load. Check your connection and reload the page.' : 'The forest could not be drawn. This game needs a browser with WebGL 2 turned on.' }));
}
