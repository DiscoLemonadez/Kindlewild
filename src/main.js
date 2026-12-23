// Puts the game, the picture, the sound and the controls together.
import { Game, PACES } from './game.js';
import { View, ZOOM } from './view.js';
import { loadArt } from './art.js';
import { Sound } from './audio.js';
import { menuFor, itemMenu, selfMenu, price } from './actions.js';
import { ITEMS, BUDGET, DEFAULT_KIT, wetWord } from './items.js';
import { BUILDER, CLOTHES, coreF, feelings, weightKg, waterShare } from './body.js';
import { KINDS, wide, LAND } from './world.js';
import { seedFromText } from './rng.js';
import { sheltered } from './shelter.js';
import { Tying } from './tying.js';
import { setCursor } from './cursor.js';

const $ = id => document.getElementById(id), SAVE = 'boreal-run-v1', PREFS = 'boreal-prefs-v1';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  drop(k) { try { localStorage.removeItem(k); } catch { /* nothing kept */ } },
};
const canSave = store.set('boreal-check', 1);
const prefs = { sound: 0.8, quality: 'auto', ...store.get(PREFS) };

let view, game, playing = false, panel = null, lastPick = null, tying = null;
const sound = new Sound(); sound.level = prefs.sound;

// ---------- run ----------
function begin(opts) {
  untie();
  game = new Game(opts);
  view.setGame(game);
  if (window.__test) window.game = game;
  game.on((type, d) => {
    if (type === 'say') showSay(d);
    if (type === 'sleep') { $('night').hidden = !d; $('night').firstElementChild.textContent = 'Sleeping…'; }
    if (type === 'pack' || type === 'queue') { if (panel === 'pack') drawPanel(); }
    if (type === 'tie') { untie(); closePanel(); tying = new Tying(view, game, d, $('tie')); if (lastPick) tying.pointer = { x: lastPick.x, y: lastPick.y }; }
    if (type === 'sleep' && d && tying) tying.close();
    if (type === 'noise') sound.snap();
    if (type === 'dawn') dawn(d);
    if (type === 'save') save();
    if (type === 'over') over(d);
  });
  $('says').replaceChildren();
  playing = true; $('front').hidden = true; $('hud').hidden = false; closePanel(); closeMenu();
  sound.start();
}
function untie() { if (tying) { tying.remove(); tying = null; } }
function save() { if (game && !game.over && playing) store.set(SAVE, game.serialize()); }
function leave() { save(); untie(); playing = false; game = null; $('hud').hidden = true; $('night').hidden = true; closeMenu(); closePanel(); backdrop(); title(); }

function showSay({ text, tone }) {
  const p = el('p', { textContent: text, className: tone });
  $('says').append(p);
  while ($('says').children.length > 5) $('says').firstChild.remove();
  setTimeout(() => (p.style.opacity = 0), 9000 + text.length * 40); setTimeout(() => p.remove(), 12500 + text.length * 40);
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
      <li><b>Moving.</b> <kbd>W A S D</kbd> or left-click the ground. Pick a pace with <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>. Faster burns more and soaks you in sweat. The mouse wheel zooms, and <kbd>Q</kbd> <kbd>E</kbd> turn the view.</li>
      <li><b>Doing things.</b> Right-click a tree, a bush, the ground, the stream, or anything you made. Rest the pointer on a choice to see its time, effort and risk. Hold <kbd>Shift</kbd> while choosing to line up several jobs.</li>
      <li><b>Your things.</b> <kbd>I</kbd> opens your pack. Click an item to use, inspect or put it down. <kbd>B</kbd> shows how your body is doing, and has your clothes. <kbd>Esc</kbd> stops what you are doing.</li>
      <li><b>Lighting a fire.</b> Peel loose bark from a white birch for tinder, and snap dead twigs off a spruce. Right-click open ground to clear a place, then right-click that place to lay the tinder, then the twigs, and light it. Feed it sticks, and only then split wood. Damp wood smokes and sulks. Rain ruins everything left on the ground.</li>
      <li><b>Shelter.</b> Right-click a tree and tie one end of the tarp there, then click the tree or post for the other end. With a long pole and cord you can build a bough lean-to the same way, or prop up a debris hut. Rest the pointer on <b>Sheltered</b>, top right, to see how much rain, wind and cold your roof keeps off.</li>
      <li><b>Telling time.</b> There is no clock. Watch which way the shadows fall and how long they are, or right-click the ground and choose <b>Check the sky</b>.</li>
      <li><b>The night.</b> Stay dry, keep wind off, and put something thick between you and the ground. Dark comes about half an hour after you arrive. Only sleep makes time pass quickly.</li>
    </ol>`), go('Back', back, true));
}

function pause() {
  if (!game || game.over) return;
  save(); playing = false; closeMenu();
  const q = el('button', { className: 'go' }), s = el('button', { className: 'go' });
  const draw = () => { q.textContent = `Graphics: ${prefs.quality}`; s.textContent = prefs.sound ? 'Sound: on' : 'Sound: off'; };
  q.onclick = () => { const l = ['auto', 'high', 'medium', 'low']; prefs.quality = l[(l.indexOf(prefs.quality) + 1) % 4]; setQuality(); store.set(PREFS, prefs); draw(); };
  s.onclick = () => { prefs.sound = prefs.sound ? 0 : 0.8; if (sound.out) sound.out.gain.value = prefs.sound; sound.level = prefs.sound; store.set(PREFS, prefs); draw(); };
  draw();
  const resume = () => { playing = true; $('front').hidden = true; };
  front(false, el('h2', { textContent: 'Paused' }), el('p', { className: 'soft', textContent: canSave ? `Saved. This forest is number ${game.seed}.` : `This browser is not letting the game keep saves. This forest is number ${game.seed}.` }),
    go('Keep going', resume, true), go('How to play', () => help(() => { playing = true; pause(); })), q, s, go('Save and leave', leave));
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
  const why = { cold: 'The cold took you. Near the end it did not even feel cold.', thirst: 'Your body ran out of water.', hunger: 'There was nothing left to burn.' }[cause];
  front(false, el('h1', { textContent: day === 1 ? 'Day 1' : `Day ${day}` }), el('p', { textContent: why }), facts(game), go('New run', gear, true), go('Main menu', () => { backdrop(); title(); }));
}

// ---------- right-click menu ----------
let menu = null;
function closeMenu() { menu = null; $('ctx').hidden = true; view && view.mark(null); }
function openMenu(groups, x, y, at) {
  const box = $('ctx'); menu = { at };
  box.replaceChildren(...groups.filter(g => g.entries.length).flatMap(g => [
    el('h3', { textContent: g.title }), ...(g.note ? [el('p', { textContent: g.note })] : []),
    ...g.entries.map(e => {
      const b = el('button', { className: e.minor ? 'minor' : '' }, e.label), info = e.why || [price(game, e), e.note].filter(Boolean).join('. ');
      b.setAttribute('role', 'menuitem');
      if (info) b.append(el('small', { textContent: info + (/[.?!]$/.test(info) ? '' : '.') }));
      if (e.why) b.setAttribute('aria-disabled', 'true');
      b.onclick = ev => { if (e.why) return; closeMenu(); if (e.instant) { e.done(); refresh(); } else game.order({ ...e }, !ev.shiftKey); };
      return b;
    }),
  ]));
  box.hidden = false; box.scrollTop = 0;
  const r = box.getBoundingClientRect();
  box.style.left = Math.max(8, Math.min(x + 4, innerWidth - r.width - 8)) + 'px';
  box.style.top = Math.max(8, Math.min(y + 4, innerHeight - r.height - 8)) + 'px';
  $('tag').hidden = true;
  if (at) view.mark(at, 1);
}

// ---------- side panels ----------
function closePanel() { panel = null; $('panel').hidden = true; }
function toggle(name) { if (panel === name) closePanel(); else { panel = name; drawPanel(); $('panel').scrollTop = 0; } }
function refresh() { if (panel) drawPanel(); }
const meter = (v, over) => { const m = el('div', { className: 'meter' }), i = el('i', { className: over ? 'over' : '' }); i.style.width = Math.max(0, Math.min(100, v * 100)) + '%'; m.append(i); return m; };
const row = (a, b, onclick) => { const r = el(onclick ? 'button' : 'div', { className: 'row' }, a, el('span', { textContent: b })); if (onclick) r.onclick = onclick; return r; };
function drawPanel() {
  const p = $('panel'), g = game, b = g.body; p.hidden = false;
  if (panel === 'pack') {
    const lb = g.load(), w = g.who;
    p.replaceChildren(el('h2', { textContent: 'Pack' }), el('p', { textContent: `${lb.toFixed(0)} lb. ${lb <= w.workLb ? `Comfortable up to ${w.workLb}.` : lb <= w.heavyLb ? 'Heavy. Walking only.' : 'Staggering under it.'}` }), meter(lb / w.maxLb, lb > w.workLb),
      ...g.pack.map(s => row(ITEMS[s.id].name + (s.n > 1 ? ` × ${s.n}` : ''), ITEMS[s.id].holds ? (s.water > 0.02 ? `${s.water.toFixed(1)} L, ${s.clean ? 'boiled' : 'raw'}` : 'empty') : ITEMS[s.id].fuel || s.wet > 0.18 ? wetWord(s.wet) : '', ev => { if (game) openMenu([itemMenu(g, s)], ev.clientX, ev.clientY); })));
  } else if (panel === 'body') {
    const roof = sheltered(g.env), lost = (g.who.weightLb / 2.2046 + 1.5 - weightKg(b)) * 2.2046, S = { fire: 'Fire', axe: 'Axe work', shelter: 'Shelter', carving: 'Carving', plants: 'Plants', weather: 'Weather', knots: 'Cord' };
    p.replaceChildren(el('h2', { textContent: 'Body' }), el('p', { textContent: feelings(b).filter(f => f.level > 0).map(f => f.note).slice(0, 2).join(' ') || 'All in working order.' }),
      row('Core temperature', `${coreF(b).toFixed(1)}°F`), meter((coreF(b) - 86) / 13, coreF(b) < 95.5),
      row('Quick energy', `${Math.round(b.quick)} kcal`), meter(b.quick / 1700, b.quick < 400),
      row('Water missing', `${b.thirst.toFixed(1)} L`), meter(waterShare(b) / 0.115, waterShare(b) > 0.03),
      row('Tiredness', b.tired < 30 ? 'fresh' : b.tired < 62 ? 'wearing down' : b.tired < 85 ? 'tired' : 'exhausted'), meter(b.tired / 100, b.tired > 70),
      row('Breath', ''), meter(b.breath / 100, b.breath < 25),
      row('Burned and eaten', `${Math.round(b.burned)} and ${Math.round(b.eaten)} kcal`), row('Weight', `${lost > 0.1 ? `${lost.toFixed(1)} lb lost` : 'as you arrived'}`), row('Spirits', b.mood > 70 ? 'good' : b.mood > 45 ? 'steady' : b.mood > 25 ? 'low' : 'very low'),
      el('h3', { textContent: 'Clothes' }), ...Object.keys(CLOTHES).map(k => row(CLOTHES[k].name, (b.off[k] ? 'off, ' : '') + wetWord(b.worn[k] / CLOTHES[k].hold))),
      row('Shelter', roof ? roof.word.toLowerCase() : 'in the open'), ...(roof ? [el('p', { className: 'soft', textContent: roof.note })] : []),
      go('Clothes and care', ev => openMenu([selfMenu(g)], ev.clientX, ev.clientY)),
      el('h3', { textContent: 'Skills, out of 10' }), ...Object.keys(S).map(k => row(S[k], b.skills[k].toFixed(1))));
  } else if (panel === 'log') {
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
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    if (menu) closeMenu(); else if (tying && tying.open) tying.close(); else if (panel) closePanel(); else if (!playing && game && !game.over && $('front').querySelector('h2')?.textContent === 'Paused') { playing = true; $('front').hidden = true; } else if (playing && (game.current || game.sitting || game.lying)) { if (game.asleep) game.wake('I sit up in the dark.'); else game.stop(); } else if (playing) pause();
    return;
  }
  if (!playing) return;
  if (['tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && !menu) e.preventDefault();
  if (/^[wasd]$|^arrow/.test(k) && !e.ctrlKey && !e.metaKey && !(menu && k.startsWith('arrow'))) { keys.add(k); closeMenu(); }
  if ((k === 'q' || k === 'e') && !e.ctrlKey && !e.metaKey && !e.altKey) turn(k === 'e' ? 1 : -1, e.repeat);
  if (k === '1') setPace('walk'); if (k === '2') setPace('hike'); if (k === '3') setPace('run');
  if (k === 'i' || k === 'tab') toggle('pack'); if (k === 'b') toggle('body'); if (k === 'j') toggle('log');
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

function bindView(c) {
  c.addEventListener('contextmenu', e => e.preventDefault());
  $('ctx').addEventListener('contextmenu', e => e.preventDefault());
  const menuAt = (x, y) => {
    const p = view.pick(x, y), self = Math.hypot(p.at.x - game.p.x, p.at.z - game.p.z) < 0.55;
    const groups = menuFor(game, p.at, p.objects, p.things);
    if (self || game.lying) groups.unshift(selfMenu(game));
    const t = p.things[0] || p.objects[0];
    openMenu(groups, x, y, t || p.at);
  };
  c.addEventListener('pointerdown', e => {
    if (!playing || !game) return;
    sound.start();
    if (tying && tying.open) { if (e.button === 0) tying.click(e.clientX, e.clientY); else if (e.button === 2) tying.close(); return; }
    if (e.button === 2) { if (game.asleep) game.wake('I sit up and listen.'); return menuAt(e.clientX, e.clientY); }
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
$('day').onclick = () => toggle('log'); $('bPack').onclick = () => toggle('pack'); $('bBody').onclick = () => toggle('body'); $('bMenu').onclick = pause;
$('jobstop').onclick = () => game && game.stop();
$('pace').onclick = e => e.target.dataset.p && setPace(e.target.dataset.p);
addEventListener('visibilitychange', () => { if (document.hidden) { save(); keys.clear(); if (playing) pause(); } });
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
let last = 0, hudAt = 0, saveAt = 0, drift = 0;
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
  if (panel === 'body' || (panel === 'pack' && now - saveAt > 1)) { const p = $('panel'), y = p.scrollTop; if (!p.matches(':hover') || panel === 'body') { if (!p.contains(document.activeElement) || !p.matches(':hover')) { drawPanel(); p.scrollTop = y; } } }
}
const hoverSize = o => o.type ? ({ fire: 1.6, hut: 2.6, tarp: 1.5, leanto: 1.5, bed: 2, trunk: 1.4 }[o.type] || 1.2) : KINDS[o.kind].tree ? 1.2 : Math.max(1, Math.min(2.4, wide(o) * 1.6));
function tick(now) {
  requestAnimationFrame(tick);
  const ms = Math.min(250, now - last || 16), dt = ms / 1000; last = now;
  if (playing && game) {
    game.input = steer();
    game.update(dt);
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
        const p = view.pick(lastPick.x, lastPick.y), t = p.things[0], o = p.objects[0]; view.cursor = p.at;
        const name = t ? { fire: 'Fire', hut: 'Debris hut', bed: 'Bough bed', tarp: 'Tarp shelter', leanto: 'Bough lean-to', post: 'Post', pile: 'On the ground', trunk: 'Felled tree', stump: 'Stump' }[t.type] : o ? KINDS[o.kind].name : game.world.bank(p.at.x, p.at.z) < 0.2 ? 'Stream' : '';
        const on = t || o;
        view.hover = on ? { x: on.x, z: on.z, size: hoverSize(on) } : null;
        setCursor($('view'), name ? 'act' : 'arrow');
        $('tag').hidden = !name; $('tag').textContent = name; $('tag').style.left = lastPick.x + 'px'; $('tag').style.top = lastPick.y + 'px';
      }
    } else { $('tag').hidden = true; if (!menu) { view.hover = null; setCursor($('view'), 'arrow'); } }
    if (now - hudAt > 120) { hudAt = now; hud(now); }
    if (now - saveAt > 30000) { saveAt = now; save(); }
    sound.update(game, view.zoom, view.person, dt);
  }
  view.frame(playing || !game ? dt : 0, !!menu);
  watchSpeed(ms);
}

try {
  const wait = $('front').firstElementChild;
  view = new View($('view'), await loadArt('assets/', k => { wait.textContent = `Growing the forest… ${Math.round(k * 100)}%`; }));
  view.onThud = () => sound.thud();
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
