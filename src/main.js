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
import { sheltered, isRoof } from './shelter.js';
import { Panels } from './panels.js';
import { Tying } from './tying.js';
import { Placing } from './placing.js';
import { setCursor } from './cursor.js';

const $ = id => document.getElementById(id), SAVE = 'boreal-run-v1', PREFS = 'boreal-prefs-v1';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  drop(k) { try { localStorage.removeItem(k); } catch { /* nothing kept */ } },
};
const canSave = store.set('boreal-check', 1);
const prefs = { sound: 0.8, music: true, quality: 'auto', ...store.get(PREFS) };

let view, game, playing = false, panel = null, lastPick = null, tying = null;
const sound = new Sound(); sound.level = prefs.sound; sound.music = prefs.music;

// ---------- run ----------
function begin(opts) {
  untie();
  game = new Game(opts);
  view.setGame(game);
  if (window.__test) window.game = game;
  game.on((type, d) => {
    if (type === 'say') { showSay(d); if (d.tone === 'bad' && speed) setSpeed(1); }           // trouble brings time back to normal
    if (type === 'sleep') { setSpeed(1); $('night').hidden = !d; $('night').firstElementChild.textContent = 'Sleeping…'; }
    if (type === 'pack' || type === 'queue') { if (panel === 'pack' || panel === 'craft') drawPanel(); }
    if (type === 'thing' || type === 'unthing') stale = true;
    if (type === 'open') { panel = 'pack'; drawPanel(); }
    if (type === 'move') { moving = [moveMenu(game, d), lastMenu.x, lastMenu.y]; }
    if (type === 'build') panels.ui.build(d);
    if (type === 'tie') { untie(); closePanel(); tying = new Tying(view, game, d, $('tie')); if (lastPick) tying.pointer = { x: lastPick.x, y: lastPick.y }; }
    if (type === 'sleep' && d && tying) tying.close();
    if (type === 'noise') sound.snap();
    if (type === 'beast') sound.beast(d, view.right);
    if (type === 'shot') { sound.shot(d); view.beasts.shot(d); }
    if (type === 'shout') sound.shout();
    if (type === 'dawn') dawn(d);
    if (type === 'save') save();
    if (type === 'over') over(d);
  });
  $('says').replaceChildren(); setSpeed(1);
  playing = true; $('front').hidden = true; $('hud').hidden = false; closePanel(); closeMenu();
  sound.start();
}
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
function front(wide, ...kids) { const f = $('front'); f.className = wide ? 'wide' : ''; f.hidden = false; f.replaceChildren(el('section', {}, ...kids)); f.scrollTop = 0; $('tag').hidden = true; view.mark(null); }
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
  const kit = new Set(store.get('boreal-kit') || DEFAULT_KIT), left = () => BUDGET - [...kit].reduce((s, k) => s + ITEMS[k].gear, 0);
  const box = el('div', { className: 'gear' }), pts = el('h2'), seed = el('input', { id: 'seed', placeholder: 'Random', maxLength: 24, autocomplete: 'off' });
  const draw = () => {
    pts.textContent = `${left()} ${left() === 1 ? 'point' : 'points'} left`;
    box.replaceChildren(...Object.keys(ITEMS).filter(k => ITEMS[k].gear).map(k => {
      const it = ITEMS[k], on = kit.has(k), no = !on && it.gear > left();
      const b = el('button', { className: no ? 'no' : '', onclick: () => { if (on) kit.delete(k); else if (!no) kit.add(k); draw(); box.querySelector(`[data-k=${k}]`).focus(); } }, el('span', { textContent: it.name }), el('b', { textContent: it.gear }), el('small', { textContent: it.info }));
      b.dataset.k = k; b.setAttribute('aria-pressed', on); return b;
    }));
  };
  draw();
  const w = BUILDER;
  front(true, el('div', { className: 'cols' },
    el('div', {}, el('h2', { textContent: w.name }), el('p', { textContent: `${w.back}. ${w.why}.` }),
      html(`<dl><dt>Height</dt><dd>${w.height}</dd><dt>Weight</dt><dd>${w.weightLb} lb</dd><dt>Carries well</dt><dd>${w.workLb} lb</dd><dt>Carries slowly</dt><dd>up to ${w.heavyLb} lb</dd><dt>Best at</dt><dd>Axe work, shelter</dd><dt>Weak at</dt><dd>Tracking, fishing</dd></dl>`),
      el('p', { className: 'soft', textContent: 'Warm layers and boots come free: wool shirt, sweater, canvas jacket.' })),
    el('div', {}, pts, el('p', { className: 'soft', textContent: 'Everything you leave behind has to be made, found or done without.' }), box,
      el('div', { className: 'acts' }, el('label', {}, 'Forest name or number', seed),
        go('Walk in', () => { store.set('boreal-kit', [...kit]); store.drop(SAVE); const s = seed.value.trim(); begin({ seed: s ? seedFromText(s) : Math.floor(Math.random() * 1e6), kit: [...kit] }); save(); game.say('The sound of the plane fades. Then there is only wind in the spruce.'); }, true),
        go('Back', title)))));
}

function help(back) {
  front(true, el('h2', { textContent: 'How to play' }), html(`
    <ol class="steps">
      <li><b>Moving.</b> <kbd>W A S D</kbd> or left-click the ground. <kbd>X</kbd> changes your pace. Faster burns more and soaks you in sweat. The mouse wheel zooms, and <kbd>Q</kbd> <kbd>E</kbd> turn the view.</li>
      <li><b>Doing things.</b> Right-click any spot. The menu lists what is there, such as the tree, the ground and yourself, and each one opens its own list of actions. Most work carries on until it is done or your pack is full, and <kbd>Esc</kbd> stops it. Hold <kbd>Shift</kbd> while choosing to line up several jobs. Wood and stones lying beside you can be used without picking them up.</li>
      <li><b>Making things.</b> <kbd>C</kbd> opens crafting, with everything you can make or build and what it takes, from beds and shelters to snares and fish traps. Pick one, then click where it should go. Without a blade, look through the stones by the stream for chert and slate, and strip willow bark for cord.</li>
      <li><b>Your things.</b> <kbd>Tab</kbd> opens your pack and your body. Each pocket has its own tab. Drag things between pockets, press <kbd>R</kbd> to turn one while dragging, and click one to use, inspect or put it down. The main compartment is driest, the hip belt quickest to reach. You can set the whole pack down to move lighter, but what is in it stays there. <kbd>B</kbd> goes straight to your body: how warm, hungry and tired you are, and your clothes.</li>
      <li><b>Lighting a fire.</b> Peel loose bark from a white birch for tinder, and snap dead twigs off a spruce. Right-click open ground to clear a place, then right-click that place to lay the tinder, then the twigs, and light it. Feed it sticks, and only then split wood. Damp wood smokes and sulks. Rain ruins everything left on the ground.</li>
      <li><b>Water.</b> Right-click the stream to drink or to fill something. Raw water can make you sick, so boil it. A cooking pot or steel bottle goes right on the fire. Without one, fold a bark container from birch bark, heat four dry stones in a good fire, then right-click the fire to drop them in.</li>
      <li><b>Shelter.</b> Right-click a tree and tie one end of the tarp there, then click the tree or post for the other end. With a long pole and cord you can build a bough lean-to the same way, or prop up a debris hut. Rest the pointer on <b>Sheltered</b>, top right, to see how much rain, wind and cold your roof keeps off.</li>
      <li><b>Telling time.</b> There is no clock. Watch which way the shadows fall and how long they are, or right-click the ground and choose <b>Check the sky</b>.</li>
      <li><b>The night.</b> Stay dry, keep wind off, and put something thick between you and the ground. Dark comes about half an hour after you arrive. <kbd>1</kbd> pauses, <kbd>2</kbd> is normal time, <kbd>3</kbd> and <kbd>4</kbd> run it at 2x and 5x. You get hungry, cold and tired faster too, and time slows back down when something goes wrong.</li>
    </ol>
    <p class="soft">Turn the music or all other sound off under <b>Menu</b>. Recordings: birds by kvgarlic, stream by gluckose, wind by Felix Blume, fire by ezwa, and rain by alex36917 (<a style="color:inherit" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, trimmed and filtered).</p>`), go('Back', back, true));
}

function pause() {
  if (!game || game.over) return;
  save(); playing = false; closeMenu();
  const q = el('button', { className: 'go' }), s = el('button', { className: 'go' }), m = el('button', { className: 'go' });
  const draw = () => { q.textContent = `Graphics: ${prefs.quality}`; s.textContent = prefs.sound ? 'Sound: on' : 'Sound: off'; m.textContent = prefs.music ? 'Music: on' : 'Music: off'; };
  q.onclick = () => { const l = ['auto', 'high', 'medium', 'low']; prefs.quality = l[(l.indexOf(prefs.quality) + 1) % 4]; setQuality(); store.set(PREFS, prefs); draw(); };
  s.onclick = () => { prefs.sound = prefs.sound ? 0 : 0.8; if (sound.out) sound.out.gain.value = prefs.sound; sound.level = prefs.sound; store.set(PREFS, prefs); draw(); };
  m.onclick = () => { prefs.music = !prefs.music; sound.setMusic(prefs.music); store.set(PREFS, prefs); draw(); };
  draw();
  const resume = () => { playing = true; $('front').hidden = true; };
  front(false, el('h2', { textContent: 'Paused' }), el('p', { className: 'soft', textContent: canSave ? `Saved. This forest is number ${game.seed}.` : `This browser is not letting the game keep saves. This forest is number ${game.seed}.` }),
    go('Keep going', resume, true), go('How to play', () => help(() => { playing = true; pause(); })), q, s, m, go('Save and leave', leave));
}

const facts = g => html(`<div class="facts"><div><b>${Math.round(g.body.burned).toLocaleString()}</b><span>kcal burned</span></div><div><b>${Math.round(g.body.eaten).toLocaleString()}</b><span>kcal eaten</span></div><div><b>${((g.who.weightLb / 2.2046 + 1.5 - weightKg(g.body)) * 2.2046).toFixed(1)} lb</b><span>body weight lost</span></div><div><b>${(g.stats.walked / 160.9).toFixed(1)} mi</b><span>of country walked</span></div></div>`);

function dawn(day) {
  if (day !== 2) { game.say(`Day ${day}. Still here.`, 'good'); return; }
  playing = false;
  const b = game.body, how = coreF(b) < 95 ? 'Barely. Every part of you is shaking.' : game.stats.firsts.fire && game.stats.firsts.hut ? 'A fire, a roof, and light coming through the trees.' : game.stats.firsts.fire ? 'The fire got you here.' : 'No fire, and a long, cold dark. But it is over.';
  front(false, el('h1', { textContent: 'Day 2' }), el('p', { textContent: `You made it through the first night. ${how}` }), facts(game),
    go('Keep going', () => { playing = true; $('front').hidden = true; save(); }, true), go('Save and leave', () => { playing = true; leave(); }));
}
function over({ cause, day }) {
  untie(); store.drop(SAVE); playing = false; closeMenu(); closePanel(); $('hud').hidden = true; $('night').hidden = true;
  const why = { cold: 'The cold took you. Near the end it did not even feel cold.', thirst: 'Your body ran out of water.', hunger: 'There was nothing left to burn.', tapout: 'You dug out the radio, sat with it a long time, and asked them to come. By evening there was an engine overhead, a blanket, and someone else’s voice. You lived. That counts.' }[cause];
  front(false, el('h1', { textContent: day === 1 ? 'Day 1' : `Day ${day}` }), el('p', { textContent: why }), facts(game), go('New run', gear, true), go('Main menu', () => { backdrop(); title(); }));
}

// ---------- right-click menu ----------
let menu = null, moving = null, stale = false, lastMenu = { x: 0, y: 0 };
function closeMenu() { menu = null; clearTimeout(hoverWait); $('ctx').hidden = true; $('ctx').replaceChildren(); view && view.mark(null); }
// The menu opens in columns: first what is there, then what can be done with it, then more of the same kind.
let hoverWait = 0;
function openMenu(groups, x, y, at) {
  closeMenu(); menu = { at }; lastMenu = { x, y };
  // Lines of one kind share a row that opens its own column. What cannot be done now goes last.
  const nest = list => {
    const out = [], by = {};
    for (const e of list) if (!e.in) out.push(e); else (by[e.in] || (out.push(by[e.in] = { label: e.in, sub: [] }), by[e.in])).sub.push(e);
    for (const k in by) by[k].sub.sort((a, b) => !!a.why - !!b.why);
    return out.sort((a, b) => !!a.why - !!b.why);
  };
  groups = groups.filter(g => g.entries.length);
  const box = $('ctx'); box.hidden = false; $('tag').hidden = true;
  // Columns always open to the right, so the first one starts far enough left for the rest to fit.
  const plain = groups.length === 1 && !groups[0].entries.some(e => e.in && e.in !== 'Make'), nested = groups.some(g => g.entries.some(e => e.in));
  const wide = groups.length > 1 ? 189 + 289 * (nested ? 2 : 1) : plain ? 286 : 578, left = Math.max(8, Math.min(x + 4, innerWidth - 8 - wide));
  if (groups.length === 1) column(0, { ...groups[0], rows: plain ? groups[0].entries : nest(groups[0].entries) }, left, y + 4);
  else {
    const first = column(0, { rows: groups.map(g => ({ label: g.title, note: g.note, sub: nest(g.entries) })) }, left, y + 4);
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
    const b = el('button', { className: (e.minor ? 'minor' : '') + (e.sub ? ' sub' : '') }, e.label);
    b.setAttribute('role', 'menuitem');
    if (e.why) { b.setAttribute('aria-disabled', 'true'); b.append(el('small', { textContent: e.why + (/[.?!]$/.test(e.why) ? '' : '.') })); }
    const tell = () => { const t = e.sub ? e.note || '' : e.why ? '' : [price(game, e), e.note].filter(Boolean).join('. '); info.textContent = t && t + (/[.?!]$/.test(t) ? '' : '.'); };
    const mark = () => { for (const q of list.children) q.classList.toggle('on', q === b); };
    if (e.sub) {
      b.setAttribute('aria-haspopup', 'menu');
      b.open = () => { clearTimeout(hoverWait); if (b.classList.contains('on') && box.children.length > level + 1) return; mark(); const r = b.getBoundingClientRect(), c = col.getBoundingClientRect(); return column(level + 1, { rows: e.sub, note: e.note }, c.right + 3, r.top - 5); };
      b.onclick = b.open;
    } else b.onclick = ev => { if (e.why) return; closeMenu(); if (e.instant) { e.done(); if (moving) { openMenu([moving[0]], moving[1], moving[2]); moving = null; } refresh(); } else game.order({ ...e }, !ev.shiftKey); };
    b.onfocus = tell;
    b.onpointerenter = ev => { tell(); if (ev.pointerType === 'touch') return; clearTimeout(hoverWait); hoverWait = setTimeout(() => { if (e.sub) b.open(); else { mark(); while (box.children.length > level + 1) box.lastChild.remove(); } }, e.sub ? 70 : 220); };
    list.append(b);
  }
  if (rows.some(e => !e.sub)) col.append(info);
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
    tying = new Placing(view, game, r, $('tie')); if (lastPick) tying.pointer = { x: lastPick.x, y: lastPick.y };
  },
});
function closePanel() { if (panels.stop) panels.stop(); panel = null; $('panel').dataset.shows = ''; $('panel').hidden = true; }
function toggle(name) { if (panel === name) closePanel(); else { panel = name; drawPanel(); $('panel').scrollTop = 0; } }
function refresh() { if (panel) drawPanel(); }
function drawPanel() {
  const p = $('panel'), g = game; p.hidden = false;
  if (panel === 'pack' || panel === 'body') lastScreen = panel;
  if (panel === 'pack') panels.pack(p, g);
  else if (panel === 'craft') panels.craft(p, g);
  else if (panel === 'body') panels.body(p, g);
  else if (panel === 'log') {
    p.className = ''; p.dataset.shows = 'log';
    const part = t => { const h = (t % 1440) / 60; return h < 4 ? 'Night' : h < 7 ? 'Dawn' : h < 11 ? 'Morning' : h < 14 ? 'Midday' : h < 18 ? 'Afternoon' : h < 21 ? 'Evening' : h < 23 ? 'Dusk' : 'Night'; };
    p.replaceChildren(el('h2', { textContent: `Day ${g.day}` }), el('ol', {}, ...g.log.slice().reverse().slice(0, 30).map(l => el('li', {}, el('b', { textContent: part(l.t) + '. ' }), l.text))));
  }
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
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    if (panels.drag) panels.stop(); else if (menu) closeMenu(); else if (tying && tying.open) tying.close(); else if (panel) closePanel(); else if (!playing && game && !game.over && $('front').querySelector('h2')?.textContent === 'Paused') { playing = true; $('front').hidden = true; } else if (playing && (game.current || game.sitting || game.lying)) { if (game.asleep) game.wake('I sit up in the dark.'); else game.stop(); } else if (playing) pause();
    return;
  }
  if (!playing) return;
  if (menu && menuKey(e)) return;
  if (k === 'r' && panels.turn()) return;
  if (['tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && !menu) e.preventDefault();
  if (/^[wasd]$|^arrow/.test(k) && !e.ctrlKey && !e.metaKey && !(menu && k.startsWith('arrow'))) { keys.add(k); closeMenu(); }
  if ((k === 'q' || k === 'e') && !e.ctrlKey && !e.metaKey && !e.altKey) turn(k === 'e' ? 1 : -1, e.repeat);
  if (/^[1-4]$/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey && (!game.asleep || k < '3')) setSpeed([0, 1, 2, 5][k - 1]);
  if (k === 'x' && !e.repeat && !e.ctrlKey && !e.metaKey) { const all = Object.keys(PACES); setPace(all[(all.indexOf(game.p.pace) + 1) % all.length]); }
  if (k === 't' && !e.repeat && !e.ctrlKey && !e.metaKey && !game.asleep) setSpeed(speed === 1 ? 2 : speed === 2 ? 5 : 1);
  if (k === 'tab') { if (panel === 'pack' || panel === 'body' || panel === 'craft') closePanel(); else toggle(lastScreen); }
  if (k === 'i') toggle('pack'); if (k === 'b') toggle('body'); if (k === 'c' && !e.ctrlKey && !e.metaKey) toggle('craft'); if (k === 'j') toggle('log');
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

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
    if (tying && tying.open) { if (e.button === 0) tying.click(e.clientX, e.clientY); else if (e.button === 2) tying.close(); return; }
    if (e.button === 2) { if (game.asleep && !(game.sleepMode.out > game.t)) game.wake('I sit up and listen.'); return menuAt(e.clientX, e.clientY); }
    if (menu) return closeMenu();
    if (e.button !== 0 || game.asleep) return;
    if (e.pointerType === 'touch') return menuAt(e.clientX, e.clientY);
    const at = view.ground(e.clientX, e.clientY);
    game.order({ label: 'Walking', time: 0, at, reach: 0.25, done() {} }, !e.shiftKey);
  });
  c.addEventListener('pointermove', e => { lastPick = { x: e.clientX, y: e.clientY, fresh: true }; if (tying) tying.pointer = { x: e.clientX, y: e.clientY }; });
  c.addEventListener('pointerleave', () => { lastPick = null; view.cursor = view.hover = null; if (tying) tying.pointer = null; $('tag').hidden = true; });
  c.addEventListener('wheel', e => { e.preventDefault(); view.zoomTo = Math.max(ZOOM.near, Math.min(ZOOM.far, view.zoomTo * Math.exp(Math.sign(e.deltaY) * Math.min(0.14, Math.abs(e.deltaY) * 0.0014)))); }, { passive: false });
}
$('day').onclick = () => toggle('log'); $('bPack').onclick = () => toggle('pack'); $('bBody').onclick = () => toggle('body'); $('bCraft').onclick = () => toggle('craft'); $('bMenu').onclick = pause;
$('jobstop').onclick = () => game && game.stop();
$('pace').onclick = e => e.target.dataset.p && setPace(e.target.dataset.p);
$('speed').onclick = e => { if (e.target.dataset.x && game && !game.asleep) setSpeed(+e.target.dataset.x); if (e.detail) e.target.blur(); };
addEventListener('visibilitychange', () => { sound.hush(document.hidden); if (document.hidden) { save(); keys.clear(); if (playing) pause(); } });
addEventListener('pagehide', save);
addEventListener('resize', () => view && view.size());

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
function hud(now) {
  const g = game;
  $('day').textContent = `Day ${g.day}`;
  const f = feelings(g.body).sort((a, b) => b.level - a.level).slice(0, 7), roof = sheltered(g.env); if (roof) f.unshift(roof);
  const sig = f.map(x => x.word + x.level + (x === roof ? x.note : '')).join();
  if ($('feel').dataset.sig !== sig) { $('feel').dataset.sig = sig; $('feel').replaceChildren(...f.map(x => el('li', { className: x.level < 0 ? 'calm' : 'l' + x.level }, x.word, el('small', { textContent: x.note })))); }
  for (const b of $('pace').children) b.classList.toggle('on', b.dataset.p === g.p.pace);
  const a = g.current, show = a && (a.time > 0 || g.queue.length);
  $('job').hidden = !show;
  if (show) { $('jobname').textContent = a.phase === 'walk' && a.time ? `Going to: ${a.label.toLowerCase()}` : a.label; $('jobnext').textContent = g.queue.length ? `Then: ${g.queue.map(q => q.label.toLowerCase()).join(', ')}` : ''; $('jobbar').style.width = (a.phase === 'work' ? a.spent * 100 : 0) + '%'; }
  // Keep an open screen current without pulling it out from under the pointer.
  const at = `${Math.round(g.p.x)},${Math.round(g.p.z)}`;
  if (panel === 'body' && now - drawnAt > 700 && !$('panel').matches(':active')) { drawnAt = now; drawPanel(); }
  if (panel === 'pack' && (stale || at !== drawnFrom || now - drawnAt > 3000) && !$('panel').matches(':active')) { drawnAt = now; drawnFrom = at; stale = false; drawPanel(); }
}
const hoverSize = o => o.type ? ({ fire: 1.6, hut: 2.6, tarp: 1.5, leanto: 1.5, bed: 2, trunk: 1.4, pack: 1 }[o.type] || 1.2) : KINDS[o.kind].tree ? 1.2 : Math.max(1, Math.min(2.4, wide(o) * 1.6));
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
      $('tag').hidden = true; view.hover = null;
      if (lastPick) { view.cursor = view.ground(lastPick.x, lastPick.y); lastPick.fresh = true; }
      setCursor($('view'), tying.why ? 'no' : 'tie');
    } else if (lastPick && !menu && !game.asleep) {
      if (lastPick.fresh || lastPick.way !== view.right.x || game.moving || now - (lastPick.at || 0) > 250) {
        lastPick.fresh = false; lastPick.at = now; lastPick.way = view.right.x;
        const p = view.pick(lastPick.x, lastPick.y), t = p.things[0], o = p.objects[0], q = p.beasts[0]; view.cursor = p.at;
        const name = q ? (Array.isArray(q) ? (q[7] ? 'Blood' : 'Tracks') : BEASTS[q.kind].name) : t ? { fire: 'Fire', hut: 'Debris hut', bed: t.logs ? 'Raised bed' : 'Bough bed', tarp: 'Tarp shelter', leanto: 'Bough lean-to', post: 'Post', pit: 'Hole', trap: 'Trap', pile: 'On the ground', pack: 'My pack', trunk: 'Felled tree', carcass: 'Dead moose', stump: 'Stump', rack: 'Drying rack', store: t.kind === 'hoist' ? 'Hung food' : 'Food cache' }[t.type] : o ? KINDS[o.kind].name : game.world.bank(p.at.x, p.at.z) < 0.2 ? 'Stream' : '';
        const on = t || o;
        view.hover = q ? { x: q.x ?? q[1], z: q.z ?? q[2], size: q.kind === 'moose' ? 2.6 : 0.9 } : on ? { x: on.x, z: on.z, size: hoverSize(on) } : null;
        setCursor($('view'), name ? 'act' : 'arrow');
        $('tag').hidden = !name; $('tag').textContent = name; $('tag').style.left = lastPick.x + 'px'; $('tag').style.top = lastPick.y + 'px';
      }
    } else { $('tag').hidden = true; if (!menu) { view.hover = null; setCursor($('view'), 'arrow'); } }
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
  if (window.__test) window.view = view;
  requestAnimationFrame(tick);
} catch (err) {
  console.error(err);
  $('front').replaceChildren(el('p', { className: 'wait', textContent: /did not load/.test(err.message) ? 'Part of the forest did not load. Check your connection and reload the page.' : 'The forest could not be drawn. This game needs a browser with WebGL 2 turned on.' }));
}
