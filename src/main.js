// Puts the game, the picture, the sound and the controls together.
import { Game, PACES } from './game.js';
import { View, ZOOM } from './view.js';
import { loadArt } from './art.js';
import { Sound } from './audio.js'; import { Far } from './farsound.js';
import { menuFor, selfMenu, price } from './actions.js';
import { ITEMS } from './items.js';
import { LOADS, coreF, feelings, loadStep } from './body.js';
import { KINDS, wide } from './world.js';
import { BEASTS } from './animals.js';
import { sheltered, isRoof, compass } from './shelter.js';
import { Panels } from './panels.js';
import { Tying } from './tying.js';
import { Placing } from './placing.js';
import { Laying } from './laying.js';
import { LODGES } from './lodges.js';
import { STYLES } from './rooms.js';
import { Walling } from './walling.js';
import { Roofing, COVERS } from './roofing.js';
import { RECIPES } from './recipes.js';
import { makeMenu } from './making.js';
import { best } from './top.js';
import { statueName } from './evening.js';
import { Saves } from './saves.js';
import { home } from './home.js';
import { coldest } from './journal.js';
import { diary } from './diary.js';
import { setCursor } from './cursor.js';
import { word, chartOf, addToMap, whereWords } from './nav.js';
import { drawMap } from './mapview.js';
import { THINK } from './voice.js';
import { Card } from './card.js';
import { Opening } from './opening.js';
import { FlyHome } from './visit.js';
import { DAYS, lying, morningWord, note, remindSelf, stayOn } from './pickup.js';
import { clearOf, release } from './saying.js';

const $ = id => document.getElementById(id), PREFS = 'boreal-prefs-v1';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  drop(k) { try { localStorage.removeItem(k); } catch { /* nothing kept */ } },
};
const canSave = store.set('boreal-check', 1), saves = new Saves(store);
const prefs = { sound: 0.8, music: true, quality: 'auto', ...store.get(PREFS) }; prefs.mix = { river: 0.7, nature: 0.7, music: prefs.music ? 0.7 : 0, ...prefs.mix };

let view, game, slot = 0, playing = false, panel = null, lastPick = null, tying = null; const card = new Card($('moment'), el);
const sound = new Sound(); sound.level = prefs.sound; sound.music = prefs.mix.music > 0; Object.assign(sound.mix, prefs.mix); const far = new Far();

// ---------- run ----------
// Into a run: a new one, or one from a slot. It saves in that slot from then on.
function begin(n, opts) {
  untie(); slot = n; unsaved = false;
  card.hide(); game = new Game(opts); game.asks = () => playing && !panel && !menu && !(tying && tying.open);          // nothing is asked while he is busy with a screen
  view.setGame(game);
  if (game.day === 1) game.stats.read = 1; leaf = 0; unread = game.stats.read && game.day > game.stats.read ? game.day : 0;          // a page not read before he left is still waiting
  if (window.__test) { window.game = game; if (!window.__asks) game.asks = null; }          // most checks play without random moments, which would stop their clock
  game.on((type, d) => {
    if (type === 'say') { showSay(d); if (d.tone === 'bad' && speed) setSpeed(1); }           // trouble brings time back to normal
    if (type === 'sleep') { setSpeed(1); if (d) { closePanel(); closeMenu(); } $('night').hidden = !d; $('nightword').textContent = 'Sleeping…'; $('heard').textContent = ''; }
    if (type === 'heard') { const p = $('heard'); p.textContent = d; p.style.animation = 'none'; p.offsetWidth; p.style.animation = ''; }      // a sound that reaches him without waking him
    if (type === 'moment') { if (d && d.scene) { keys.clear(); closeMenu(); } card.show(game, d); arrange(); }
    if (type === 'pack' || type === 'queue') { if (panel === 'pack' || panel === 'craft') drawPanel(); }
    if (type === 'thing' || type === 'unthing') stale = true;
    if (type === 'showmap') openMap(d); if (type === 'map' && panel === 'map') { $('panel').dataset.sig = ''; drawPanel(); }
    if (type === 'open') { panels.look(d); panel = 'pack'; drawPanel(); }
    if (type === 'build') panels.ui.build(d);
    if (type === 'tie') { untie(); closePanel(); tying = new Tying(view, game, d, $('tie')); if (lastPick) tying.pointer = { x: lastPick.x, y: lastPick.y }; }
    if (type === 'sleep' && d && tying) tying.close();
    if (type === 'plan') { closePanel(); untie(); tying = new Laying(view, game, d, $('tie'), d.at); if (lastPick && !d.at) tying.pointer = { x: lastPick.x, y: lastPick.y }; tying.look(); }
    if (type === 'piece') { closePanel(); untie(); tying = new Walling(view, game, d, $('tie'), d.at); if (lastPick && !d.at) tying.pointer = { x: lastPick.x, y: lastPick.y }; tying.look(); }
    if (type === 'roofing') { closePanel(); untie(); tying = new Roofing(view, game, d, $('tie'), d.at); if (lastPick && !d.at) tying.pointer = { x: lastPick.x, y: lastPick.y }; tying.look(); }
    if (type === 'haul') got = d && { text: d, until: performance.now() + 4500 };
    if (type === 'noise') sound.snap();
    if (type === 'beast') sound.beast(d, view.right);
    if (type === 'shot') { sound.shot(d); view.beasts.shot(d); }
    if (type === 'shout') sound.shout();
    if (type === 'far') sound.heardFar(d, view.right);
    if (type === 'dawn') dawn(d); if (type === 'flare') askFlare(); if (type === 'board') askBoard(); if (type === 'stay') askStay(); if (type === 'plane' && speed > 1) setSpeed(1);
    if (type === 'save') save();
    if (type === 'over') d.cause === 'plane' && !(window.__test && !window.__opening) ? flyHome(d) : over(d);
  });
  got = null; $('says').replaceChildren(); setSpeed(1);
  $('night').hidden = true; resume(); $('hud').hidden = false; closePanel(); closeMenu();
  sound.start();
}
// Point out where something goes. at: where the menu was opened, which is where it starts.
function placeIt(r, at) { closePanel(); untie(); tying = new Placing(view, game, r, $('tie'), at); if (lastPick && !at) tying.pointer = { x: lastPick.x, y: lastPick.y }; tying.look(); }
const thingName = e => (RECIPES.find(r => r.key === e.key) || { name: { firebase: 'fire', firesnow: 'fire' }[e.key] || 'this' }).name;
function untie() { if (tying) { tying.remove(); tying = null; } }
let unsaved = false;
function save() {
  if (!game || game.over || !playing) return;
  const kept = saves.keep(slot, game.serialize());
  if (!kept && !unsaved && canSave) showSay({ text: 'The game could not be saved. This browser has no room left for it.', tone: 'bad' });
  unsaved = !kept;
}
function leave() { save(); untie(); card.hide(); playing = false; game = null; $('hud').hidden = true; $('night').hidden = true; closeMenu(); closePanel(); mainMenu.title(); }

function showSay({ text, tone }) {
  const p = el('p', { textContent: text, className: tone });
  $('says').append(p); if (menu) queueMicrotask(uncover);
  while ($('says').children.length > 3) $('says').firstChild.remove();
  setTimeout(() => (p.style.opacity = 0), 5500 + text.length * 45); setTimeout(() => p.remove(), 7200 + text.length * 45);
}

// ---------- screens ----------
// While a card is up, everything else on the screen is out of the way. back is what Esc does there.
let back = null;
function resume() { back = null; playing = true; $('front').hidden = true; document.body.classList.remove('card'); }
// look: 'wide' for a broad card, 'home' for the screens before a run, which stand on the painted scene.
function front(look, ...kids) { const f = $('front'); back = null; keys.clear(); document.body.classList.add('card'); f.className = look; f.hidden = false; f.replaceChildren(el('section', {}, ...kids)); f.scrollTop = 0; $('tag').hidden = true; view.mark(null); }
const go = (text, fn, main) => el('button', { className: 'go' + (main ? ' main' : ''), textContent: text, onclick: fn });
const html = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content; };

const mainMenu = home({ el, front, go, html, store, saves, canSave, help, settings, back: fn => { back = fn; }, meet: id => { view.meet(id)?.catch(() => { /* asked for again when the run begins */ }); },
  async begin(n, opts) {
    const coming = view.meet(opts.save ? opts.save.state.who : opts.who); if (coming) { front('home', el('p', { className: 'lead', textContent: 'Getting ready to fly in…' })); try { await coming; } catch (e) { console.warn(e.message); } }
    if (opts.save) return begin(n, opts); const walkIn = () => { begin(n, opts); save(); game.say('The sound of the plane fades. Then there is only wind in the spruce.'); remindSelf(game); }; if (window.__test && !window.__opening) walkIn(); else flyIn(opts, walkIn);
  } });          // checks go straight to the run
// The plane sets him down first. There is no run yet while it plays, so leaving the page then leaves nothing behind.
let scene = null;
function flyIn(opts, then) {
  game = null; $('front').hidden = true; document.body.classList.remove('card'); setCursor($('view'), 'arrow'); sound.start();
  scene = new Opening(view, sound, opts, () => { scene = null; then(); }); if (window.__test) window.scene = scene;
}
// And it flies him home. The save goes when the last page comes up, so closing the window on the way loses nothing.
function flyHome(d) { $('front').hidden = true; document.body.classList.remove('card'); untie(); card.hide(); playing = false; closeMenu(); closePanel(); $('hud').hidden = true; $('night').hidden = true; setCursor($('view'), 'arrow'); scene = new FlyHome(view, sound, () => { scene = null; over(d); }); if (window.__test) window.scene = scene; }
const letGo = to => { game = null; to(); };                                    // the run on the screen is done with

// next: where a new player goes on to, when the game itself opened this on the way in.
function help(to, next) {
  store.set('boreal-read', 1);
  const tip = (name, text) => `<section><h3>${name}</h3><p>${text}</p></section>`;
  front(game ? 'wide' : 'wide home', el('h2', { textContent: 'How to play' }), html(`<div class="tips">
    <section class="first"><svg viewBox="0 0 40 56" aria-hidden="true"><path class="lit" d="M20 2 A18 18 0 0 1 38 20 V24 H20 Z"/><rect x="2" y="2" width="36" height="52" rx="18"/><path d="M2 24 H38 M20 2 V24"/></svg><div><h3><kbd>Right-click</kbd> to do anything</h3><p>Right-click a tree, the ground, water, a fire or yourself. The best choices come first, and More shows the rest. <kbd>F</kbd> does the first one straight away. <kbd>Esc</kbd> stops work, and <kbd>Shift</kbd> lines up the next job.</p></div></section>
    ${tip('Moving', '<kbd>W A S D</kbd>, or click the ground. <kbd>X</kbd> changes pace. <kbd>Q</kbd> <kbd>E</kbd> turn the view, and the wheel zooms.')}
    ${tip('Bag and crafting', '<kbd>Tab</kbd> opens my bag. Drag things to move them, <kbd>R</kbd> turns one, and a click shows its uses. <kbd>C</kbd> shows all that can be made, and where to find what is missing.')}
    ${tip('Finding the way', 'Cut blazes on trees and stack stones, or draw a map on birch bark with charcoal. <kbd>M</kbd> opens it. In the dark or in fog it is easy to lose the way.')}
    ${tip('Choices', 'Now and then something happens, and time waits while you decide. Click an answer or press its number. No answer is the right one.')}
    ${tip('Going home', `The plane comes back on day ${DAYS}, around midday. Meet it at the big lake and right-click it to climb aboard. Miss it, and life goes on.`)}
    ${tip('Time and saving', '<kbd>1</kbd> pauses, <kbd>2</kbd> is normal, <kbd>3</kbd> and <kbd>4</kbd> run faster, and so does the body. The game saves by itself. Death empties its slot.')}</div>
    <p>There are no meters. Watch the light, and listen to the thoughts.</p>
    <p class="soft small">Recordings: birds by kvgarlic, stream by gluckose, wind by Felix Blume, bruno.auzet, kyles and David Lagarde, fire by ezwa, wolves by Davyd Betchkal, the National Park Service (Denali), Paresh and Borgory, lake ice by Vrymaa and toban, and rain by alex36917 (<a style="color:inherit" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, trimmed and filtered).</p>`), ...(next ? [el('div', { className: 'acts' }, go('Got it, start my run', next, true), go('Back', to))] : [go('Back', to, true)])); back = to;
}

// Volume sliders. They can be heard while they are moved, since the forest keeps sounding behind the menu.
function volumes() {
  const row = (k, name) => {
    const at = () => Math.round((k === 'all' ? prefs.sound : prefs.mix[k]) * 100), i = el('input', { type: 'range', min: 0, max: 100, step: 5, value: at() }), o = el('output', {}), show = () => { o.textContent = at() ? `${at()}%` : 'Off'; i.style.setProperty('--at', at() + '%'); };
    i.oninput = () => { const v = +i.value / 100; if (k === 'all') prefs.sound = v; else prefs.mix[k] = v; if (k === 'music') { prefs.music = v > 0; if (sound.music !== prefs.music) sound.setMusic(prefs.music); } sound.volume(k, v); store.set(PREFS, prefs); show(); };
    show(); return el('label', {}, el('span', { textContent: name }), i, o);
  };
  return el('div', { className: 'volumes' }, row('all', 'All sound'), row('river', 'River'), row('nature', 'Wind, weather and animals'), row('music', 'Music'));
}

function quality() {
  const q = el('button', { className: 'go' }), draw = () => { q.textContent = `Graphics: ${prefs.quality}`; };
  q.onclick = () => { const l = ['auto', 'high', 'medium', 'low']; prefs.quality = l[(l.indexOf(prefs.quality) + 1) % 4]; setQuality(); store.set(PREFS, prefs); draw(); };
  draw(); return q;
}
function settings(to) { front('home', el('h2', { textContent: 'Settings' }), volumes(), quality(), go('Back', to, true)); back = to; }

function pause() {
  if (!game || game.over) return;
  save(); playing = false; closeMenu();
  front('', el('h2', { textContent: 'Paused' }), el('p', { className: 'soft', textContent: canSave ? `${unsaved ? 'Not saved: this browser has no room left.' : `Saved in slot ${slot}.`} This forest is number ${game.seed}.` : `This browser is not letting the game keep saves. This forest is number ${game.seed}.` }),
    go('Keep going', resume, true), go('How to play', () => help(() => { playing = true; pause(); })), quality(), volumes(), go('Save and leave', leave)); back = resume;
}

// ---------- his journal ----------
// One day on paper, in his hand.
const sheet = q => el('article', { className: 'sheet' }, el('header', {}, el('h3', { textContent: `Day ${q.day}` }), el('span', { textContent: q.date })), ...(q.text.length ? q.text : ['Nothing written yet.']).map(t => el('p', { textContent: t })));
let unread = 0, leaf = 0;                        // the day whose page is ready to be read, and the page the journal is open on (0 is the newest)
function dawn(day) { unread = day; if (day > 2 && !game.asleep) game.say(`Day ${day}. Still here.`, 'good'); if (!game.asleep) morning(); }
// The page he has just written. It waits until he is awake.
function morning() {
  const day = unread; unread = 0; game.stats.read = day; playing = false; closeMenu(); closePanel(); $('day').textContent = `Day ${day}`;
  const last = game.journal[day - 1], on = () => { resume(); save(); };
  front('', el('h1', { textContent: `Day ${day}` }), ...(day === 2 ? [el('p', { textContent: `You made it through the first night.${coldest(last) < 3 ? ' Barely.' : ''}` })] : []), ...(morningWord(game) ? [el('p', { textContent: morningWord(game) })] : []), sheet(diary(game).find(q => q.day === day - 1) || { day: day - 1, date: '', text: [] }),
    go('Keep going', on, true), go('Save and leave', () => { playing = true; leave(); })); back = on;
}
const RESCUE = 'By evening there was an engine overhead, a blanket, and someone else’s voice. You lived. That counts.';
function askFlare() {
  playing = false; closeMenu(); closePanel();
  front('', el('h2', { textContent: 'Fire the flare?' }), el('p', { textContent: 'You have one. They will see it and come for you, and this run ends here.' }), go('Not yet', resume, true), go('Fire it and go home', () => game.end('flare'))); back = resume;
}
// Beside the plane. Both ask first, since neither can be taken back.
function askBoard() {
  if (!lying(game)) return; playing = false; closeMenu(); closePanel();
  front('', el('h2', { textContent: 'Climb aboard?' }), el('p', { textContent: 'The plane takes you home, and this run ends here. You made it.' }), go('Not yet', resume, true), go('Climb aboard and go home', () => game.end('plane'))); back = resume;
}
function askStay() {
  if (!lying(game)) return; playing = false; closeMenu(); closePanel(); const stay = () => { resume(); stayOn(game); save(); };
  front('', el('h2', { textContent: 'Send the plane away?' }), el('p', { textContent: 'It won’t come back, and the run goes on for as long as you last. You still have your flare.' }), go('Not yet', resume, true), go('Stay out here', stay)); back = resume;
}
function over({ cause, day }) {
  untie(); card.hide(); saves.drop(slot); unread = 0; playing = false; closeMenu(); closePanel(); $('hud').hidden = true; $('night').hidden = true;
  const why = { cold: 'The cold took you. Near the end it did not even feel cold.', thirst: 'Your body ran out of water.', hunger: 'There was nothing left to burn.', fall: 'It was one bad step, and a long way down.', river: 'The river took your feet, and then it held you under.', ice: 'The ice kept breaking under your hands. In the end you could not pull yourself out.', moose: 'It went over you once, and then it turned round.', maul: 'You had seen where it was going, and you went on. The bear only did what bears do.', wolves: 'There were more of them than you had counted.', fester: 'It was only a cut. It went bad, and then the fever took the rest.', tapout: `You dug out the flare, sat with it a long time, and fired it. ${RESCUE}`, plane: `The ${{ floats: 'floats let go of the water', skis: 'skis let go of the snow', tyres: 'wheels let go of the gravel' }[game.pickup?.feet]}, and the place you had lived in got small enough to cover with a hand. You said you would last, and you did.`, flare: `The flare went up red over the trees and hung there. ${RESCUE}` }[cause];
  const home = cause === 'flare' || cause === 'tapout' || cause === 'plane', all = diary(game), last = all.at(-1);
  if (!home && all.length > 1 && !last.text.length) all.pop();
  if (home) last.text = [...last.text, cause === 'plane' ? 'The plane came, and I was there. I’m going home.' : 'I fired the flare. I’m going home.'];
  const book = el('div', { className: 'book', tabIndex: 0, role: 'region', ariaLabel: 'Your journal' }, ...all.map(sheet)); if (!home) book.append(el('p', { className: 'stops', textContent: 'The writing stops here.' }));
  front('end', el('h1', { textContent: cause === 'plane' ? 'You made it home' : `Day ${day}` }), el('p', { textContent: why || 'It ended here.' }), el('h2', { textContent: 'Your journal' }), book, el('div', { className: 'ways' }, go('New run', () => letGo(mainMenu.start), true), go('Main menu', () => letGo(mainMenu.title))));
}

// ---------- right-click menu ----------
let menu = null, stale = false;
// His thoughts step aside for an open menu, and stay off the buttons and the man.
function uncover() {
  if (!menu) return; const tight = $('hud').classList.contains('tight'), solid = tight ? [] : ['day', 'wind', 'feel', 'job', 'panel'].map($).concat($('hud').querySelector('nav')).filter(e => !e.hidden);
  const m = view.toScreen(game.p.x, game.world.height(game.p.x, game.p.z) + 0.9, game.p.z); clearOf($('says'), [...$('ctx').children, ...solid], [{ left: m.x - 40, right: m.x + 40, top: m.y - 50, bottom: m.y + 50 }]);
}
function closeMenu() { release($('says')); menu = null; clearTimeout(hoverWait); $('ctx').hidden = true; $('ctx').replaceChildren(); view && view.mark(null); }
// It opens short: the few things most worth doing with what was clicked, then "More". More opens the same column out to everything there is,
// and lines with an arrow open columns beside it.
let hoverWait = 0;
// Where a thing goes is found with the pointer, so only what is missing for it counts here.
const ready = groups => groups.filter(g => g.rows || g.entries.length).map(g => ({ ...g, entries: g.entries.map(e => (e.lay ? { ...e, why: e.lacks } : e)) }));
// What cannot be done now waits behind one line at the end.
const fold = (list, some) => { const no = list.filter(e => e.why), yes = list.filter(e => !e.why); return (some || yes.length) && no.length > 1 ? [...yes, { label: 'Not yet', later: true, sub: no }] : [...yes, ...no]; };
// Lines of one kind share a row that opens its own column.
function nest(list, some) {
  const out = [], by = {};
  for (const e of list) if (!e.in) out.push(e); else (by[e.in] || (out.push(by[e.in] = { label: e.in, sub: [] }), by[e.in])).sub.push(e);
  for (const k in by) by[k].sub.sort((a, b) => !!a.why - !!b.why);
  return fold(out, some);
}
function openMenu(groups, x, y, at) {
  closeMenu(); menu = { at };
  // What he can make has a place of its own, next to him.
  groups = ready(groups.flatMap((q, i) => { if (!q.self) return [q]; const me = { ...q, entries: q.entries.filter(e => e.in !== 'Make') }, make = { ...makeMenu(game), entries: [] }; return i ? [make, me] : [me, make]; }));
  const box = $('ctx'); box.hidden = false; $('tag').hidden = true;
  const [lead, ...others] = groups, top = best(game, lead), left = lead.entries.filter(e => e.in || !top.includes(e)), looks = left.filter(e => /^(Inspect|Look (at|it))/.test(e.label) && !e.in), all = [...top, ...nest([...left.filter(e => !looks.includes(e)), ...looks], top.length)];
  const beside = others.map((g, i) => ({ label: g.title, note: g.note, rule: !i, sub: g.rows || nest(g.entries), search: g.search })), alive = beside.filter((q, i) => game.beasts.list.includes(others[i].target) || q.label === 'The hunt').map(q => ({ ...q, rule: false }));          // an animal will not wait, so it is never tucked away
  all.push(...beside);
  const short = all.length > top.length + 1 ? [...top, ...alive, { label: 'More…', opens: () => open(all) }] : all;
  const deep = rows => Math.max(0, ...rows.map(e => (e.sub ? 1 + deep(e.sub) : 0)));
  const col = column(0, { title: lead.title, note: lead.note, rows: short, key: top[0] && !top[0].why }, Math.max(8, Math.min(x + 4, innerWidth - 8 - WIDE - (WIDE + 3) * deep(short))), y + 4);
  // Columns always open to the right, so when there are more to come the first one moves far enough left for them to fit.
  function open(rows) {
    const r = col.getBoundingClientRect(), left = Math.max(8, Math.min(r.left, innerWidth - 8 - WIDE - (WIDE + 3) * deep(rows)));
    col.classList.add('all'); col.fill(rows); col.put(left, r.top); const b = col.querySelectorAll('.rows button')[top.length]; if (b) b.focus({ preventScroll: true }); uncover();
  }
  if (short === all) open(all);
  if (at) view.mark(at, 1);
}
const WIDE = 262;          // of a column, as in style.css
// Doing a line, wherever it was chosen: in a menu or with F.
function choose(e, queue) {
  if (e.why) return; closeMenu();
  if (e.lack) return showRecipe(e.recipe); if (e.recipe) panels.used = e.recipe;
  if (e.job) return game.order({ ...e.job }, !queue); if (e.lay) return placeIt({ key: e.key, name: thingName(e) }, e.at);
  if (e.instant) { e.done(); refresh(); } else game.order({ ...e }, !queue);
}
function column(level, { title, note, rows, search, key }, x, y) {
  const box = $('ctx'); while (box.children.length > level) box.lastChild.remove();
  const info = el('p', { className: 'info' }), col = el('div', { className: 'col' + (key ? ' key' : '') });
  col.setAttribute('role', 'menu');
  if (title) col.append(el('h3', { textContent: title })); if (note) col.append(el('p', { textContent: note }));
  const list = el('div', { className: 'rows' });
  if (search) {                                                                // typing puts what was found in place of the list, which keeps its size
    const box_ = el('input', { type: 'search', placeholder: 'Search everything I can make', ariaLabel: 'Search everything I can make', autocomplete: 'off', spellcheck: false });
    box_.oninput = () => { while (box.children.length > level + 1) box.lastChild.remove(); list.style.height ||= list.offsetHeight + 'px'; const t = box_.value.trim(), hits = t && search(t); info.textContent = ''; list.scrollTop = 0; fill(hits || rows); if (hits && !hits.length) list.append(el('p', { textContent: 'Nothing I know how to make.' })); };
    box_.onkeydown = ev => { if (ev.key !== 'ArrowDown' && ev.key !== 'Enter') return; ev.preventDefault(); const b = list.querySelector('button'); if (b) { if (ev.key === 'Enter' && box_.value.trim()) b.click(); else b.focus(); } };
    col.append(box_);
  }
  col.append(list);
  const fill = rows => { list.replaceChildren(); for (const e of rows) {
    if (e.text) { list.append(el('p', { className: 'now', textContent: e.text })); continue; }
    const b = el('button', { className: (e.minor ? 'minor' : '') + (e.sub ? ' sub' : '') + (e.later || e.rule ? ' later' : '') + (e.rule ? ' kinds' : '') + (e.lack ? ' lack' : '') + (e.opens ? ' more' : '') }, e.label);
    b.setAttribute('role', 'menuitem');
    if (e.why) { b.setAttribute('aria-disabled', 'true'); b.append(el('small', { textContent: e.why + (/[.?!]$/.test(e.why) ? '' : '.') })); }
    else if (e.lack || e.still) b.append(el('small', { textContent: (e.lack || e.still) + (/[.?!]$/.test(e.lack || e.still) ? '' : '.') }));
    const tell = () => { const t = e.sub ? e.note || '' : e.why ? '' : [price(game, e), e.note].filter(Boolean).join('. '); info.textContent = t && t + (/[.?!]$/.test(t) ? '' : '.'); };
    const mark = () => { for (const q of list.children) q.classList.toggle('on', q === b); };
    if (e.sub) {
      b.setAttribute('aria-haspopup', 'menu');
      b.open = () => { clearTimeout(hoverWait); if (b.classList.contains('on') && box.children.length > level + 1) return; mark(); const r = b.getBoundingClientRect(), c = col.getBoundingClientRect(); return column(level + 1, { rows: e.sub, note: e.note, search: e.search }, c.right + 3, r.top - 5); };
      b.onclick = b.open;
    } else b.onclick = e.opens ? (b.open = e.opens) : ev => choose(e, ev.shiftKey);
    b.onfocus = tell; if (key && !list.children.length) tell();          // what the first one costs is told from the start
    b.onpointerenter = ev => { tell(); if (ev.pointerType === 'touch') return; clearTimeout(hoverWait); hoverWait = setTimeout(() => { if (!b.isConnected) return; if (e.sub) b.open(); else { mark(); while (box.children.length > level + 1) box.lastChild.remove(); } }, e.sub ? 70 : 220); };
    list.append(b);
  } };
  fill(rows); col.fill = fill;
  if (rows.some(e => !e.sub && !e.why && !e.text)) col.append(info);
  box.append(col);
  col.put = (x, y) => { const r = col.getBoundingClientRect(); col.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; col.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px'; };
  col.put(x, y); uncover(); return col;
}
// Arrow keys move through the columns, and Enter chooses.
function menuKey(e) {
  const k = e.key; if (!/^Arrow/.test(k)) return false;
  const cols = [...$('ctx').children], at = document.activeElement, c = Math.max(0, cols.findIndex(q => q.contains(at))), rows = [...cols[c].querySelectorAll('button')], i = rows.indexOf(at);
  if (k === 'ArrowDown') rows[(i + 1) % rows.length].focus();
  if (k === 'ArrowUp') rows[(i - 1 + rows.length) % rows.length].focus();
  if (k === 'ArrowRight' && at && at.open) { at.open(); $('ctx').children[c + 1]?.querySelector('button').focus(); }
  if (k === 'ArrowLeft' && c) (cols[c - 1].querySelector('.on') || cols[c - 1].querySelector('button')).focus();
  e.preventDefault(); return true;
}

// ---------- side panels ----------
const panels = new Panels({
  menu: (groups, x, y) => openMenu(groups, x, y), close: () => closePanel(), open: name => { if (panel !== name) toggle(name); },
  build(r) {
    closePanel(); untie();
    if (r.tie) return game.emit('tie', { type: r.tie, first: null });
    if (r.piece) return game.emit('piece', { style: r.piece });
    if (r.roofing) return game.emit('roofing', { skin: r.roofing });
    if (r.plan) return game.emit('plan', { style: r.plan });
    placeIt(r);
  },
});
function closePanel() { if (panels.stop) panels.stop(); panels.hide(); panels.look(null); panel = null; $('panel').dataset.shows = ''; $('panel').hidden = true; arrange(); }
// Thoughts, the job line and the man himself keep to the part of the screen that is free.
function arrange() {
  // The card stands beside him, so that he and the animal stay in the picture. On a narrow screen it goes under them.
  const beside = card.up && innerWidth > 900 ? $('moment') : $('panel'), free = beside.hidden ? innerWidth : beside.getBoundingClientRect().left, tight = free < 300, hud = $('hud');
  hud.style.setProperty('--mid', (tight ? innerWidth : free) / 2 + 'px'); hud.style.setProperty('--room', (tight ? innerWidth : free) - 28 + 'px'); hud.style.setProperty('--edge', innerWidth - free + 'px'); hud.classList.toggle('tight', tight);
  if (view) view.slideTo = tight ? 0 : 0.5 - free / 2 / innerWidth;
}
function showRecipe(r) { panels.want = r; if (panel === 'craft') drawPanel(); else toggle('craft'); }
function toggle(name) { if (panel === name) closePanel(); else { panel = name; drawPanel(); $('panel').scrollTop = 0; } }
function refresh() { if (panel) drawPanel(); }
function drawPanel() {
  const p = $('panel'), g = game; p.hidden = false;
  if (panel === 'pack') panels.pack(p, g);
  else if (panel === 'craft') panels.craft(p, g);
  else if (panel === 'map') mapPanel(p, g);
  else if (panel === 'log') {
    const all = diary(g), n = all.length, at = leaf ? Math.max(0, all.findIndex(q => q.day === leaf)) : n - 1, due = note(g), sig = 'log' + JSON.stringify(all[at]) + n + due + g.log.length; if (p.dataset.sig === sig && p.dataset.shows === 'log') return;
    const turn = by => { const q = all[at + by]; leaf = at + by === n - 1 ? 0 : q.day; p.dataset.sig = ''; drawPanel(); }, flip = (text, by) => { const b = el('button', { className: 'act', textContent: text, onclick: () => turn(by) }); b.disabled = !all[at + by]; return b; };
    p.className = 'log'; p.dataset.shows = 'log'; p.dataset.sig = sig;
    p.replaceChildren(el('header', {}, el('h2', { textContent: 'Journal' }), panels.x()), ...(due ? [el('article', { className: 'sheet due' }, el('p', { textContent: due }))] : []), sheet(all[at]), ...(n > 1 ? [el('div', { className: 'flip' }, flip('Day before', -1), flip('Day after', 1))] : []),
      ...(g.log.length ? [el('h3', { textContent: 'Lately on my mind' }), el('ol', {}, ...g.log.slice(-6).reverse().map(l => el('li', { textContent: l.text })))] : []), ...panels.skills(g));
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
const nextPace = () => { const all = Object.keys(PACES); if (game) setPace(all[(all.indexOf(game.p.pace) + 1) % all.length]); }, nextSpeed = () => setSpeed(speed === 1 ? 2 : speed === 2 ? 5 : 1);
// The whole world runs faster together: work, walking, weather, fire, hunger and cold.
let speed = 1;
function setSpeed(x) { speed = x; view.speed = sound.speed = x; if (game) game.speed = x; for (const b of $('speed').children) { b.classList.toggle('on', +b.dataset.x === x); b.setAttribute('aria-pressed', +b.dataset.x === x); if (+b.dataset.x === x) { $('speedNow').innerHTML = b.innerHTML; $('speedNow').setAttribute('aria-label', x ? `Time runs at ${x}x` : 'Paused'); } } }
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.key !== 'Escape') return;
  const k = e.key.toLowerCase();
  if (scene) { if (k === 'escape' || k === ' ' || k === 'enter') { e.preventDefault(); scene.skip(); } return; }
  if (k === 'escape') {
    if (panels.drag) panels.stop(); else if (menu) closeMenu(); else if (tying && tying.open) tying.close(); else if (card.up && playing) pause(); else if (panel) closePanel(); else if (!$('front').hidden) { if (back) back(); } else if (playing && (game.current || game.sitting || game.lying)) { if (game.asleep) game.wake('I sit up in the dark.'); else game.stop(); } else if (playing) pause();
    return;
  }
  if (!playing) {                                                              // up and down go through whatever a card offers
    if (k !== 'arrowdown' && k !== 'arrowup') return;
    const all = [...$('front').querySelectorAll('button:not(:disabled)')], i = all.indexOf(document.activeElement), n = all.length; if (!n) return;
    e.preventDefault(); return all[k === 'arrowdown' ? (i + 1) % n : (Math.max(i, 0) - 1 + n) % n].focus();
  }
  if (card.up) { if ((k === 'q' || k === 'e') && !e.ctrlKey && !e.metaKey && !e.altKey) turn(k === 'e' ? 1 : -1, e.repeat); return card.key(e); }          // the keys are his answers now
  if (menu && menuKey(e)) return;
  if (k === 'r' && (panels.turn() || (tying && tying.turn && tying.turn()))) return;
  if (k === 'alt' && tying && tying.loose && tying.open) { e.preventDefault(); return tying.loose(true); }
  if (['tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && !menu) e.preventDefault();
  if (/^[wasd]$|^arrow/.test(k) && !e.ctrlKey && !e.metaKey && !(menu && k.startsWith('arrow'))) { keys.add(k); closeMenu(); }
  if ((k === 'q' || k === 'e') && !e.ctrlKey && !e.metaKey && !e.altKey) turn(k === 'e' ? 1 : -1, e.repeat);
  if (/^[1-4]$/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey && (!game.asleep || k < '3')) setSpeed([0, 1, 2, 5][k - 1]);
  if (k === 'f' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) return doFirst(e.shiftKey);
  if (k === 'x' && !e.repeat && !e.ctrlKey && !e.metaKey) nextPace();
  if (k === 't' && !e.repeat && !e.ctrlKey && !e.metaKey && !game.asleep) nextSpeed();
  if (k === 'tab') { if (panel === 'pack' || panel === 'craft') closePanel(); else toggle('pack'); }
  if (k === 'i' || k === 'b') toggle('pack'); if (k === 'c' && !e.ctrlKey && !e.metaKey) toggle('craft'); if (k === 'j') toggle('log'); if (k === 'm' && !e.repeat && !e.ctrlKey && !e.metaKey) { if (panel === 'map') closePanel(); else openMap(); }
});
addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); if (e.key === 'Alt' && tying && tying.loose) { e.preventDefault(); tying.loose(false); } });
addEventListener('blur', () => { keys.clear(); if (tying && tying.loose) tying.loose(false); });

// Everything a right-click at this spot offers, nearest first.
function whatAt(x, y) {
  const p = view.pick(x, y), self = Math.hypot(p.at.x - game.p.x, p.at.z - game.p.z) < 0.55;
  // A roof overhead counts as being here, wherever under it the pointer is.
  for (const t of game.thingsNear(p.at.x, p.at.z, 3)) if ((isRoof(t) || t.type === 'hut') && !p.things.includes(t)) p.things.push(t);
  const groups = menuFor(game, p.at, p.objects, p.things, true, p.beasts), me = selfMenu(game);
  if (self || game.lying) groups.unshift(me); else groups.push(me);
  const a = p.beasts && p.beasts[0];
  const lead = groups[0], sure = lead === me || (lead.target ? p.things.includes(lead.target) || p.objects.includes(lead.target) : lead.title !== 'Ground' && lead.title !== 'The hunt');
  return { groups, mark: a && !Array.isArray(a) ? a : p.things[0] || p.objects[0] || p.at, sure };
}
// What F would do where the pointer is, or nothing when that is not plain: on bare ground, or with an animal there.
function first(x, y) { const q = whatAt(x, y); if (!q.sure) return null; const e = best(game, ready([q.groups[0]])[0] || { entries: [] })[0]; return e && !e.why ? e : null; }
// F does the first thing on the list. Where there is no plain first thing, it opens the menu instead.
function doFirst(queue) {
  if (menu) { const b = $('ctx').querySelector('.key .rows button'); if (b) b.dispatchEvent(new MouseEvent('click', { shiftKey: queue })); return; }
  if (!lastPick || game.asleep || (tying && tying.open)) return;
  const e = first(lastPick.x, lastPick.y); lastPick.since = performance.now(); if (e) choose(e, queue); else menuAt(lastPick.x, lastPick.y);
}
let menuAt = () => {};
function bindView(c) {
  c.addEventListener('contextmenu', e => e.preventDefault());
  $('ctx').addEventListener('contextmenu', e => e.preventDefault());
  menuAt = (x, y) => { const q = whatAt(x, y); openMenu(q.groups, x, y, q.mark); };
  c.addEventListener('pointerdown', e => {
    if (!playing || !game) return;
    sound.start(); if (card.up) return;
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
$('day').onclick = () => card.up || toggle('log'); $('bPack').onclick = () => card.up || toggle('pack'); $('bCraft').onclick = () => card.up || toggle('craft'); $('bMenu').onclick = pause;
$('jobstop').onclick = () => game && game.stop();
$('resleep').onclick = e => { if (game && game.lying && !game.asleep) game.sleep(game.night.mode); e.currentTarget.blur(); };
$('rise').onclick = e => { if (game && game.lying && !game.asleep) game.stop(); e.currentTarget.blur(); };
$('paceNow').onclick = e => { nextPace(); if (e.detail) e.currentTarget.blur(); };
$('speedNow').onclick = e => { if (game && !game.asleep) nextSpeed(); if (e.detail) e.currentTarget.blur(); };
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
let got = null;                                  // what the last job brought in, shown on the job line while the work goes on and a moment after
let drawnAt = 0, drawnFrom = '', last = 0, hudAt = 0, saveAt = 0;
// Which way the wind goes across the screen, and how hard. Longer and fuller as it gets up.
function showWind(g) {
  const w = g.weather.at(g.t), box = $('wind'), svg = box.firstElementChild, k = Math.min(1, w.wind / 12), a = view.toScreen(g.p.x, 0, g.p.z), b = view.toScreen(g.p.x + Math.sin(w.from), 0, g.p.z + Math.cos(w.from)), turn = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  const was = box.turn ?? turn; box.turn = was + ((turn - was + 540) % 360 - 180) * 0.35;          // it swings round, the short way
  svg.style.transform = `rotate(${box.turn.toFixed(1)}deg) scale(${(0.62 + 0.45 * k).toFixed(2)}, ${(0.75 + 0.25 * k).toFixed(2)})`; box.style.opacity = w.wind < 1.2 ? 0 : 0.5 + 0.4 * k;
  svg.querySelector('.s2').style.opacity = w.wind > 3.5 ? 1 : 0; svg.querySelector('.s3').style.opacity = w.wind > 7 ? 1 : 0;
  const text = `${w.wind < 4 ? 'Light air' : w.wind < 9 ? 'A steady wind' : 'A hard wind'} from the ${compass(-Math.sin(w.from), -Math.cos(w.from))}${g.lull * (1 - g.env.roof.wind) < 0.4 ? '. Little of it reaches me here' : ''}`; if (box.lastElementChild.textContent !== text) box.lastElementChild.textContent = text;
}
const FEW = 4;          // how many of his feelings show at once. Whatever is pressing always does
function hud(now) {
  const g = game;
  $('day').textContent = `Day ${g.day}`;
  uncover(); showWind(g);
  const f = feelings(g.body).sort((a, b) => b.level - a.level).slice(0, 7), roof = sheltered(g.env); if (roof) f.unshift(roof); const load = loadStep(g.who, g.load()); if (load > 1) f.unshift({ level: load - 1, word: LOADS[load][0], note: LOADS[load][1] }); const way = word(g); if (way) f.unshift(way);
  const sig = f.map(x => x.word + x.level + (x === roof ? x.note : '')).join();
  if ($('feel').dataset.sig !== sig) { $('feel').dataset.sig = sig; const over = f.length > FEW + 1 ? f.filter(x => !(x.level > 1)).slice(Math.max(0, FEW - f.filter(x => x.level > 1).length)) : [];
    $('feel').replaceChildren(...f.filter(x => !over.includes(x)).concat(over).map(x => el('li', { className: (x.level < 0 ? 'calm' : 'l' + x.level) + (over.includes(x) ? ' rest' : '') }, x.word, el('small', { textContent: x.note }))), ...(over.length ? [el('li', { className: 'l0 count', textContent: `${over.length} more` })] : [])); }
  for (const b of $('pace').children) { const on = b.dataset.p === g.p.pace; b.classList.toggle('on', on); if (on && $('paceNow').textContent !== b.textContent) $('paceNow').textContent = b.textContent; }
  const a = g.current, show = a && (a.time > 0 || g.queue.length);
  if (got && now > got.until) got = null;
  $('job').hidden = (!show && !got) || card.up; $('hud').classList.toggle('asked', card.up); $('job').classList.toggle('got', !show && !!got); if (!show && got) { $('jobname').textContent = `${got.text}.`; $('jobnext').textContent = ''; }
  if (show) { $('jobname').textContent = a.phase === 'walk' && a.time && a.at ? `Going to: ${a.label.toLowerCase()}` : a.label; $('jobnext').textContent = got ? `${got.text}${/left$/.test(got.text) ? '' : ' so far'}` : g.queue.length ? `Then: ${g.queue.map(q => q.label.toLowerCase()).join(', ')}` : ''; $('jobbar').style.width = (a.phase === 'work' ? a.spent * 100 : 0) + '%'; }
  $('rouse').hidden = !(g.lying && !g.asleep && g.night && g.night.broke && g.env.dark && !show);
  // Keep an open screen current without pulling it out from under the pointer.
  const at = `${Math.round(g.p.x)},${Math.round(g.p.z)}`;
  if (panel === 'log' && now - drawnAt > 1500) { drawnAt = now; drawPanel(); }
  if (panel === 'map' && now - drawnAt > 1500 && !$('panel').matches(':active')) { drawnAt = now; drawPanel(); }
  if (panel === 'pack' && (stale || at !== drawnFrom || now - drawnAt > 700) && !$('panel').matches(':active')) { drawnAt = now; drawnFrom = at; stale = false; drawPanel(); }
}
function tick(now) {
  requestAnimationFrame(tick);
  const ms = Math.min(250, now - last || 16), dt = ms / 1000; last = now;
  if (playing && game) {
    game.input = steer();
    for (let i = speed; i > 0 && playing && game; i--) game.update(dt);
    if (unread && playing && !card.up && !game.asleep && !game.over) morning();
  }
  if (scene) { scene.frame(dt); if (scene && !scene.wait) view.frame(dt, false); watchSpeed(ms); return; }
  if (tying && !tying.frame(dt)) untie();
  if (game && playing) {
    if (tying && tying.open) {
      $('tag').hidden = true; view.point(null);
      if (lastPick) { view.cursor = tying.grid ? null : view.ground(lastPick.x, lastPick.y); lastPick.fresh = true; }
      setCursor($('view'), tying.why ? 'no' : 'tie');
    } else if (lastPick && !menu && !game.asleep && !card.up) {
      if (lastPick.fresh || lastPick.way !== view.right.x || game.moving || now - (lastPick.at || 0) > 250) {
        lastPick.fresh = false; lastPick.at = now; lastPick.way = view.right.x;
        const p = view.pick(lastPick.x, lastPick.y), t = p.things[0], o = p.objects[0], q = p.beasts[0]; view.cursor = p.at;
        const name = t && t.type === 'plane' ? 'The plane' : q ? (Array.isArray(q) ? (q[7] ? 'Blood' : 'Tracks') : BEASTS[q.kind].name) : t ? { wall: t.style && STYLES[t.style].name, roof: t.style && STYLES[t.style].name, slab: t.skin && COVERS[t.skin] && COVERS[t.skin].name, fire: 'Fire', hut: 'Debris hut', bed: t.logs ? 'Raised bed' : 'Bough bed', tarp: 'Tarp shelter', leanto: 'Sloped wall', post: 'Post', pit: 'Hole', trap: 'Trap', pile: t.items && t.items.length === 1 && ITEMS[t.items[0].id] ? (t.items[0].id === 'round' && t.items[0].n > 1 ? 'Log lengths' : ITEMS[t.items[0].id].name) : 'Pile of things', pack: 'My pack', trunk: 'Felled tree', carcass: 'Dead moose', blaze: 'Blazed tree', cairn: 'Cairn', stump: 'Stump', line: 'Clothesline', limb: 'Clothes on a branch', boots: 'My boots', rack: t.loft ? 'Drying poles' : 'Drying rack', wicker: 'Basket', carving: t.type === 'carving' ? statueName(t) : '', lodge: LODGES[t.kind] && LODGES[t.kind].name, store: t.kind === 'cache' ? 'Raised cache' : t.kind === 'hoist' ? 'Hung food' : 'Food cache' }[t.type] : o ? KINDS[o.kind].name : game.world.bank(p.at.x, p.at.z) < 0.2 ? 'Stream' : '';
        const on = t || o;
        setCursor($('view'), name ? 'act' : 'arrow');
        view.point(q || on);
        const id = name + (on ? on.x + ',' + on.z : ''); if (id !== lastPick.id) { lastPick.id = id; lastPick.since = now; }
        if ($('tag').firstChild.textContent !== name) $('tag').firstChild.textContent = name; $('tag').style.left = lastPick.x + 'px'; $('tag').style.top = lastPick.y + 'px';
      }
      const rests = $('tag').firstChild.textContent && now - (lastPick.since || now) >= 350;                 // the name waits until he rests on a thing
      if (rests && (lastPick.told !== lastPick.id || now - lastPick.toldAt > 900)) { lastPick.told = lastPick.id; lastPick.toldAt = now; const e = first(lastPick.x, lastPick.y); $('tagdo').textContent = e ? e.label : ''; $('tagdo').hidden = !e; }
      $('tag').hidden = !rests;
    } else { $('tag').hidden = true; if (!menu) { view.point(null); setCursor($('view'), 'arrow'); } }
    if (now - hudAt > 120) { hudAt = now; hud(now); }
    if (now - saveAt > 30000) { saveAt = now; save(); }
    if (speed) { sound.update(game, view.zoom, view.person, dt); for (const e of far.listen(game)) sound.heardFar(e, view.right); }
  }
  if (!game) return;                                                           // the main menu is a still picture, so there is nothing to draw
  view.frame(playing ? dt : 0, !!menu);
  watchSpeed(ms);
}

try {
  const wait = $('front').firstElementChild;
  view = new View($('view'), await loadArt('assets/', k => { wait.textContent = `Growing the forest… ${Math.round(k * 100)}%`; }));
  view.onThud = () => sound.thud();
  view.onBirds = () => sound.flutter();
  bindView($('view'));
  setQuality(); view.visit.sound = sound;
  mainMenu.title();
  if (window.__test) Object.assign(window, { view, tyingNow: () => tying });
  if (window.__try) window.__try({ view, get game() { return playing ? game : null; }, load: save => begin(slot, { save }) });          // only the page for trying things out has this (tools/try-page.mjs)
  requestAnimationFrame(tick);
} catch (err) {
  console.error(err);
  $('front').replaceChildren(el('p', { className: 'wait', textContent: /did not load/.test(err.message) ? 'Part of the forest did not load. Check your connection and reload the page.' : 'The forest could not be drawn. This game needs a browser with WebGL 2 turned on.' }));
}
