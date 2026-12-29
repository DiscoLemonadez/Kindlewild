// The screens before a run: the main menu, the five saves, and choosing who, when and what to carry.
import { BUILDER } from './body.js';
import { DEFAULT_KIT } from './items.js';
import { chooser } from './kits.js';
import { icon } from './icons.js';
import { seedFromText } from './rng.js';
import { STARTS, startOf } from './starts.js';
import { MODES, modeOf } from './modes.js';
import { DAYS } from './pickup.js';
import { spell } from './journal.js';
import { injuries } from './injuries.js';

// Only the Builder can be played so far. The others are named so that it is plain they are coming.
const PEOPLE = [
  { name: BUILDER.name, pic: 'axe', text: 'Good with an axe and with shelter. Slow at tracking and fishing.', ready: true },
  { name: 'The Hunter', pic: 'bow', text: 'Reads tracks and gets close.' },
  { name: 'The Forager', pic: 'berries', text: 'Knows what can be eaten.' },
  { name: 'The Fisher', pic: 'gillnet', text: 'At home beside the water.' },
  { name: 'The Craftsperson', pic: 'knife', text: 'Clever hands, patient work.' },
];
const when = at => (at ? new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

// The kit that was picked for everyone before the pot and blanket joined it. A saved choice that is just this was never a choice.
const OLD_KIT = 'axe,ferro,tarp';

// ui: what main.js lends: el, front, go, html, store, saves, canSave, begin(slot, opts), help(back, next), settings(back), back(fn).
export function home(ui) {
  const { el, front, go, html, store, saves } = ui;
  const beta = () => el('p', { className: 'beta', role: 'note' }, el('b', { textContent: 'BETA' }), el('span', { textContent: 'This game is still being made. Expect rough edges and changes.' }));
  const item = (text, fn, note) => el('button', { className: 'item', onclick: fn }, el('span', { textContent: text }), ...(note ? [el('small', { textContent: note })] : []));

  const headphones = () => el('p', { className: 'sound' }, html('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 15v-2.5a8 8 0 0 1 16 0V15"/><path d="M4 14.5h3v6H5.5A1.5 1.5 0 0 1 4 19zM20 14.5h-3v6h1.5A1.5 1.5 0 0 0 20 19z"/></svg>'), el('span', { textContent: 'For the best experience, play with headphones.' }));

  function title() {
    const last = saves.latest();
    front('home title', beta(), el('h1', { textContent: document.title }), el('p', { className: 'lead', textContent: `The plane comes back in ${spell(DAYS)} days. Find what you need, and be there to meet it.` }),
      el('nav', { className: 'menu', ariaLabel: 'Main menu' },
        ...(last ? [item('Resume', () => load(last), `Slot ${last.n}, day ${last.day}`)] : []),
        item('Start Game', start), item('Load Game', slots), item('How to Play', () => ui.help(title)), item('Settings', () => ui.settings(title))),
      ...(ui.canSave ? [] : [el('p', { className: 'soft', textContent: 'This browser is not letting the game keep saves.' })]), headphones());
  }
  const load = s => ui.begin(s.n, { save: s.save });
  const start = () => { const n = saves.empty(); if (n) setup(n); else slots(true); };

  // The five saves. full: he wants a new run and there is no room, so one has to be picked to give up.
  function slots(full) {
    full = full === true;
    const rows = saves.all().map(s => {
      const facts = s.save ? [`Day ${s.day}`, `${s.date}, ${BUILDER.name}, ${modeOf(s.save.state.mode).name}`] : ['Empty', 'Start a new run here'], bad = s.save && !s.ok;
      const main = el('button', { className: 'run', disabled: bad && !full, onclick: () => (full || !s.save ? setup(s.n) : load(s)) }, el('i', { textContent: s.n }), el('b', { textContent: facts[0] }), el('span', { textContent: bad ? 'From an early version, and can’t be continued' : facts[1] }), el('small', { textContent: s.save ? [`Forest ${s.seed}`, when(s.at) && `saved ${when(s.at)}`].filter(Boolean).join(', ') : '' }));
      const row = el('li', { className: s.save ? '' : 'none' }, main);
      if (s.save && !full) {
        let sure = false; const b = el('button', { className: 'drop', textContent: 'Delete', ariaLabel: `Delete slot ${s.n}`, onclick: () => { if (sure) { saves.drop(s.n); saves.adopt(); return slots(); } sure = true; b.textContent = 'Delete for good?'; b.ariaLabel = `Delete slot ${s.n} for good`; b.classList.add('sure'); }, onblur: () => { sure = false; b.textContent = 'Delete'; b.ariaLabel = `Delete slot ${s.n}`; b.classList.remove('sure'); } });
        row.append(b);
      }
      return row;
    });
    front('home saves', beta(), el('h2', { textContent: full ? 'All five slots are full' : 'Load Game' }), el('p', { className: 'soft', textContent: full ? 'Pick the run to give up. It is kept until the new one starts.' : 'Each run saves by itself. Death empties its slot.' }), el('ul', { className: 'slots' }, ...rows), go('Back', title));
    ui.back(title);
  }

  // Someone who has never played reads How to Play on the way in, once.
  const newHere = () => !store.get('boreal-read') && !store.get('boreal-kit') && !saves.latest();
  // Who and when first, then what to carry. Nothing is lost by going back and forth.
  function setup(n) {
    if (newHere()) return ui.help(title, () => setup(n));
    const kept = store.get('boreal-kit'); let pick = null, want = kept && kept.join() !== OLD_KIT ? kept : DEFAULT_KIT; const seed = el('input', { id: 'seed', placeholder: 'Random', maxLength: 24, autocomplete: 'off' });
    let at = startOf(store.get('boreal-start')), mode = modeOf(store.get('boreal-mode'));
    const old = saves.look(n), leave = () => (saves.empty() ? title() : slots(true));
    const steps = k => el('p', { className: 'steps', textContent: `Step ${k} of 2. This run saves in slot ${n}.` });

    function who() {
      const people = el('div', { className: 'people' }, ...PEOPLE.map(p => { const b = el('button', { disabled: !p.ready }, html(icon(p.pic)), el('b', { textContent: p.name }), el('span', { textContent: p.text }), ...(p.ready ? [] : [el('small', { textContent: 'Not playable yet' })])); if (p.ready) b.setAttribute('aria-pressed', true); return b; }));
      const times = el('div', { className: 'times' }, ...STARTS.map(s => { const b = el('button', { onclick: () => { at = s; store.set('boreal-start', s.id); mark(); } }, el('img', { src: `assets/start-${s.id}.jpg`, alt: '', width: 480, height: 270 }), el('b', { textContent: s.name }), el('em', { textContent: s.date }), el('span', { textContent: s.words })); b.dataset.s = s.id; return b; }));
      const modes = el('div', { className: 'modes' }, ...MODES.map(m => { const b = el('button', { onclick: () => { mode = m; store.set('boreal-mode', m.id); mark(); } }, el('b', { textContent: m.name }), el('span', { textContent: m.words })); b.dataset.m = m.id; return b; }));
      const mark = () => { for (const b of modes.children) b.setAttribute('aria-pressed', b.dataset.m === mode.id); for (const b of times.children) b.setAttribute('aria-pressed', b.dataset.s === at.id); }; mark();
      front('wide home setup', el('header', {}, el('h2', { textContent: 'New run' }), steps(1)), el('h3', { textContent: 'Who goes in' }), people, el('h3', { textContent: 'When' }), times, el('h3', { textContent: 'How hard' }), modes,
        el('div', { className: 'acts' }, go('Next: what to carry', kit, true), go('Back', leave)));
      ui.back(leave);
    }
    // What he wants to carry, with what this season already puts on him held back for the other seasons.
    const chosen = () => [...pick.kit, ...want.filter(k => pick.free.includes(k))];
    function kit() {
      injuries(mode.id === 'hard');          // the first-aid kit is only offered where there is something to treat
      const free = at.wears || []; if (pick) want = chosen();
      const line = el('p', { className: 'ends', role: 'status' }), ends = old.save ? `The day ${old.day} run in slot ${n} ends when you walk in.` : '';
      let sure = false;                                                                // giving up a run, or points, takes a second press
      const calm = () => { sure = false; enter.textContent = 'Walk in'; line.textContent = ends; line.hidden = !ends; };
      const enter = go('Walk in', () => {
        const left = pick.spare;
        if (!sure && (ends || left)) {
          sure = true; enter.textContent = ends ? `End day ${old.day} and walk in` : 'Walk in anyway'; line.hidden = false;
          line.textContent = [left && `${left} ${left > 1 ? 'points are' : 'point is'} still unspent, and can’t be used once you walk in.`, ends, 'Press again if that is all right.'].filter(Boolean).join(' '); return;
        }
        store.set('boreal-kit', chosen()); store.set('boreal-points', pick.most); const s = seed.value.trim();
        ui.begin(n, { seed: s ? seedFromText(s) : Math.floor(Math.random() * 1e6), kit: pick.kit, start: at.id, mode: mode.id });
      }, true);
      pick = chooser(el, want, pick ? pick.most : store.get('boreal-points'), free, calm);
      front('wide home pickgear', el('div', { className: 'choose' }, el('header', {}, el('h2', { textContent: 'What to carry in' }), pick.many, pick.points), pick.kits, pick.box,
        el('aside', {}, pick.tell, el('div', { className: 'who' }, el('h3', { textContent: `${BUILDER.name}, ${at.date}, ${mode.name}` }), el('p', { textContent: 'Strong back. A medium load all day is nothing new. A heavy one is a crawl.' }), el('p', { className: 'soft', textContent: free.length ? 'Wool shirt, sweater, canvas jacket and boots come free. So do a winter parka and a wool hat and mitts.' : 'Wool shirt, sweater, canvas jacket and boots come free.' }), steps(2)),
          el('label', {}, 'Forest name or number', seed), line, el('div', { className: 'acts' }, enter, go('Back', who)))));
      ui.back(who);
    }
    who();
  }
  return { title, start };
}
