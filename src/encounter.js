// Meeting an animal that is really there: seen, stalked, startled, missed, wounded or killed, one choice after another.
// The rules and odds are those of hunt.js. This only asks what he wants to do, and says what came of it.
import { BEASTS, CARRY, PREY, cry, flee, sees, shown } from './animals.js';
import { bolt, charge, followJob, hunting, spook, trailFrom } from './hunt.js';
import { calm, fed, hear, note, open, room, today, MOST } from './moments.js';
import { ITEMS } from './items.js';
import { THINK } from './voice.js';
import { clamp } from './rng.js';

const rnd = Math.random, one = l => l[Math.floor(rnd() * l.length)], far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), way = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const NAME = { hare: 'hare', squirrel: 'squirrel', grouse: 'grouse', moose: 'moose', fox: 'fox', marten: 'marten', wolverine: 'wolverine', jay: 'jay', duck: 'duck' };
const here = (g, a) => g.beasts.list.includes(a), runs = a => ['flee', 'climb', 'hide'].includes(a.state);

// ---------- what he sees ----------
const SEEN = {
  hare: ['A hare, flat against the moss. It thinks it’s invisible. It nearly is.', 'Two long ears and one round eye. The hare’s decided not to move.', 'What I took for a stump has whiskers. A hare.', 'A hare, chewing sideways. It hasn’t looked up yet.', 'Something brown under the willows just breathed. Hare.'],
  grouse: ['A grouse, standing there as if I were a tree.', 'A spruce grouse. Red eyebrow, no worries at all.', 'That lump on the moss just blinked. Grouse.', 'A grouse, picking at needles, one step at a time.', 'Fat bird, not ten seconds of sense in its head. It’s looking right at me.'],
  squirrel: ['A red squirrel, busy with a cone. It hasn’t started yelling yet.', 'Squirrel on the ground, a long jump from its tree.', 'A red squirrel, burying something it’ll never find again.'],
  moose: ['A moose. It fills the whole gap between the trees.', 'A bull moose, up to the ankles in moss, chewing. That’s a winter’s food, and it could walk right over me.', 'I took it for a root ball. Then it turned its head.'],
  fox: ['A fox, half behind a trunk. It’s here for the food, and it knows I know.', 'Red coat, black socks. The fox keeps one paw up, ready to go.'],
  marten: ['A marten. It pours over the log like water, straight for my food.', 'Long, brown and quick. It’s smelled what I’ve got.'],
  wolverine: ['Low, wide, and not in any hurry. A wolverine. It wants what I have.', 'It looks like a small bear with a grudge. Wolverine.'],
  duck: ['Mallards, tipping up in the weeds with their tails in the air. Nobody’s keeping watch.', 'Ducks, close in to the bank. They talk the whole time, low and pleased with themselves.', 'A few ducks on the still water. If one goes up, they all go.'],
  jay: ['A gray jay lands an arm’s length off and looks from me to the food.', 'The camp robber’s back. It tips its head at my supper.'],
};
const TREE = ['It’s up on a branch, out of reach, telling everyone about me.', 'Halfway up the trunk, tail going, swearing at me.'];
const NEAR = {
  hare: ['This close I can see its nose going.', 'It’s all ears. One wrong breath and it’s gone.', 'It’s gone flat. It knows something’s wrong, not what.'],
  grouse: ['It stretches its neck and looks at me with one eye.', 'I could nearly touch it. It only shuffles.', 'It clucks to itself. Still here.'],
  squirrel: ['It’s stopped chewing. One eye on me.', 'Tail flicking. It’s about to make up its mind.'],
  moose: ['It’s enormous from here. I can hear it breathing.', 'Its ears swing round, past me, and back.'],
  duck: ['They’ve bunched up. One neck goes straight, then another.', 'Close enough to hear the water run off their bills.'],
  other: ['It’s still here, watching what I do.'],
};
// Halfway there, something goes wrong. Each is a small choice of its own.
const TWISTS = [
  { text: ['A twig goes under my heel. Its head comes up.', 'My knee cracks like a dry stick. It’s stopped eating.'], do: a => { a.nerves = (a.nerves || 0) + 0.5; } },
  { when: (c, a) => c.wind > 2 && a.kind !== 'grouse', text: ['The wind turns, and I feel it on the back of my neck. It’ll have my smell in a moment.', 'The breeze swings round behind me. Bad luck.'], wind: true },
  { when: c => c.light > 0.4 && c.trees > 0.1, text: ['Somewhere above me a squirrel starts scolding. Thanks a lot.', 'A jay calls out right overhead. Everything looks up.'], do: a => { a.nerves = (a.nerves || 0) + 0.5; } },
  { when: c => c.numb > 0.25, text: ['Close enough. But my fingers won’t close properly.', 'I’m here, and I can’t feel my hands.'], hands: true },
  { text: ['My leg’s gone dead from crouching. I have to move it, or fall over.', 'A cramp, right in the calf. Of course. Now.'], cramp: true },
];

// ---------- what he can do ----------
const leave = (g, a, label = 'Leave it, and remember the spot') => ({ label, note: a.kind === 'duck' ? 'They like this water. They’ll be back' : 'I could come back, or set a trap here', then: c => { keep(g, a); return { say: ['Not today. But I know where you live.', 'Go on, then. I’ll remember this place.', a.kind === 'duck' ? 'Eat up, all of you.' : 'I’ll be back here with a snare.'], log: `Saw a ${NAME[a.kind]} and let it be` }; } });
const keep = (g, a) => note(g, a.kind, `Where I saw the ${NAME[a.kind]}`, a.home0 || a);
const shots = (g, a) => hunting(g, a).filter(q => !q.why && q.shotAt && !(a.kind === 'moose' && /stone|stick|slingshot/i.test(q.label))).slice(0, 2);
const as = (g, a, q, more) => ({ label: q.label, note: q.note, job: q, then: c => after(g, a), broke: c => after(g, a), ...more });
function options(g, a, stage) {
  const l = hunting(g, a).filter(q => !q.why && !q.shotAt), s = shots(g, a), slow = l.find(q => q.key === 'stalk'), fast = l.find(q => q.key === 'rush'), up = a.state === 'tree', out = s.map(q => as(g, a, q));
  if (slow && (stage !== 'near' || !s.length || a.kind !== 'moose')) out.push(as(g, a, slow, { label: s.length ? 'Creep closer still' : 'Stalk it, slowly', then: c => crept(g, a) }));
  if (fast && !s.length) out.push(as(g, a, fast, { label: 'Go now, quickly' }));
  if (stage !== 'gone') out.push(still(g, a, up)); out.push(leave(g, a)); return out;
}
// Waiting is a gamble too: it settles and comes on feeding, or it wanders off.
const still = (g, a, up) => ({ label: up ? 'Sit still until it comes down' : 'Keep still, and see what it does', min: up ? 9 : 4, met: 1.2, pose: up ? 'kneel' : 'stand', p: () => clamp(0.68 - 0.12 * (a.nerves || 0) - (g.env.weather.wind > 6 ? 0.08 : 0), 0.2, 0.8), broke: () => after(g, a),
  yes: () => { if (!here(g, a) || runs(a)) return after(g, a); a.nerves = Math.max(0, (a.nerves || 0) - 1); a.alarm = 0; if (up) { a.up = 0; a.state = 'feed'; } const d = far(a, g.p), k = way(a, g.p), n = Math.min(4, Math.max(0, d - 4.5)); if (a.kind !== 'moose' && a.kind !== 'duck' && g.world.bank(a.x + Math.sin(k) * n, a.z + Math.cos(k) * n) > 0.5) a.stroll = { x: a.x + Math.sin(k) * n, z: a.z + Math.cos(k) * n }; g.gain('hunt', 0.02); return scene(g, a, 'near', up ? ['Down it comes, tail first, as if I’d never been here.'] : ['It forgets about me, and comes a few steps this way.', 'It goes back to eating. Closer now, if anything.', 'It settles. I haven’t breathed in a while.']); },
  no: () => { if (!here(g, a) || runs(a)) return after(g, a); hear(g, () => spook(g, a, false)); return after(g, a, ['It made up its mind before I did.', 'It didn’t like something, and went.']); } });

// ---------- one thing after another ----------
const scene = (g, a, stage, first) => ({ title: BEASTS[a.kind].name, text: [one(first || (a.state === 'tree' ? TREE : NEAR[a.kind] || NEAR.other))], choices: options(g, a, stage) });
function crept(g, a) {
  if (!here(g, a) || runs(a) || rnd() > 0.4) return after(g, a);
  const c = g.moment.c, t = one(TWISTS.filter(t => !t.when || t.when(c, a))); g.moment.lines = []; if (t.do) t.do(a); const s = shots(g, a), out = s.slice(0, 1).map(q => as(g, a, q, { label: `${q.label}, now` }));
  const go = (label, min, p, yes, more) => out.push({ label, min, met: 1.4, p, yes: () => { a.nerves = Math.max(0, (a.nerves || 0) - 0.5); return after(g, a, yes); }, no: () => { if (here(g, a) && !runs(a)) hear(g, () => spook(g, a, true)); return after(g, a); }, broke: () => after(g, a), ...more });
  if (t.wind) go('Circle round, back into the wind', 10, clamp(0.5 + c.skill('hunt') * 0.03, 0, 0.85), ['The wind’s in my face again. It never knew.'], { met: 2 });
  else if (t.hands) go('Warm them under my arms first', 6, 0.7, ['They hurt now. Good. They work.'], { pose: 'stand', yes: () => { g.body.thawed = 0.5; g.body.numb = Math.max(0, g.body.numb - 0.25); return after(g, a, ['They hurt now. Good. That means they work.']); } });
  else if (t.cramp) go('Shift my weight, very slowly', 2, 0.68, ['There. It didn’t see.'], { pose: 'kneel' });
  else go('Freeze, and wait it out', 5, clamp(0.52 + c.skill('hunt') * 0.03, 0, 0.85), ['A long minute. Then it goes back to what it was doing.'], { pose: 'stand' });
  out.push(leave(g, a, 'Back off, and leave it for another day')); return { title: BEASTS[a.kind].name, text: t.text, choices: out };
}
// Something has just been tried. What is true now?
function after(g, a, first) {
  const b = g.beasts, m = g.moment, down = a.fell, got = down && !down.told, name = NAME[a.kind], title = BEASTS[a.kind].name, say = m.lines.length ? '' : first ? one(first) : '';
  if (got && a.kind !== 'moose') { down.told = true; return { title, text: say || (m.lines.length ? '' : 'It’s down.'), log: `Hunted down a ${name}`, choices: [fetch(g, down, name), { label: 'Leave it lying for now', over: true }] }; }
  if (a.state === 'charge') return null;                                                            // no time for thinking
  const h = b.hunt && b.hunt.a === a.id ? b.hunt : null;
  if (a.bleeds && h && !h.close) return { title, text: say || 'It’s hurt, and it ran. There’s blood on the moss.', choices: wounded(g, a, name) };
  if (!here(g, a) || runs(a) || a.state === 'still' && !a.spotted) {
    const f = h && followJob(g); if (!f || f.why) { if (!m.lines.length && !say) return null; return { say: say || m.lines.splice(0).join(' ') }; }
    return { title, text: say || (m.lines.length ? '' : 'Gone. But not far.'), choices: [{ label: 'Go after it', note: f.note, job: f, then: () => trailed(g, a), broke: () => null }, leave(g, a, 'Let it go, and remember the spot'), { label: 'Forget it', over: true }] };
  }
  return scene(g, a, 'near', first);
}
function wounded(g, a, name) {
  const f = followJob(g), track = (label, min, note, wait) => ({ label, note, ...(min ? { min, met: 1.2, pose: 'kneel' } : { job: f }), then: () => (wait ? wait() : trailed(g, a)), broke: () => null });
  return [f && !f.why && track('Follow the blood now', 0, `${f.note}. It may keep running if I push it`), f && !f.why && track('Give it a while to lie down', 14, 'Then go after it. The trail gets older', () => { if (here(g, a) && a.kind !== 'moose' && a.dies === undefined && rnd() < 0.55) a.dies = 0.4; if (g.beasts.hunt) g.beasts.hunt.age += 0.25; const j = followJob(g); return j && !j.why ? { title: BEASTS[a.kind].name, text: ['Long enough. It’s quiet over there.', 'That’s time enough. Now, gently.'], choices: [{ label: 'Follow the blood', note: j.note, job: j, then: () => trailed(g, a), broke: () => null }, { label: 'Let it go after all', over: true }] } : { say: 'I waited too long. I can’t find the first drop.' }; }),
    { label: 'Let it go', note: 'It won’t sit well with me', then: c => { c.sink(5); return { say: ['It’ll die in there somewhere, for nothing. I did that.', 'I should have gone after it.'], log: `Wounded a ${name} and let it go` }; } }].filter(Boolean);
}
// At the end of a stretch of tracks.
function trailed(g, a) {
  const h = g.beasts.hunt; if (!h) return null; const q = h.a && g.beasts.list.find(o => o.id === h.a);
  if (h.close && q) { g.moment.a = q; g.sighting = null; return scene(g, q, 'near'); }
  const f = followJob(g); if (!f || f.why) return null;
  return { title: 'The trail', text: g.moment.lines.length ? '' : h.cold ? 'The prints stop. They’ll be here somewhere.' : 'The trail goes on.', choices: [{ label: f.label, note: f.note, job: f, then: () => trailed(g, a), broke: () => null }, { label: 'That’s enough for today', note: 'The tracks will still be here a while', over: true }] };
}
const fetch = (g, at, id) => ({ label: 'Go and pick it up', at, job: { label: 'Fetch it', time: 0.3, met: 2, at: { x: at.x, z: at.z }, reach: 1.3, pose: 'kneel', done() {
  for (const k of [id, 'arrow']) {                                                                    // and the arrow, if one lies there with it
    const t = g.things.find(t => t.type === 'pile' && far(t, at) < 2 && t.items.some(s => s.id === k)), s = t && t.items.find(s => s.id === k); if (!s) continue; s.n--; t.items = t.items.filter(q => q.n > 0); if (t.items.length) g.touch(t); else g.removeThing(t); g.give(k, 1, s.wet || 0);
  }
} }, then: () => ({ say: ['Still warm. Thank you.', `One ${ITEMS[id].name.toLowerCase()}. I needed that.`] }) });

// ---------- a moose, and thieves ----------
function moose(g, a) {
  const d = far(a, g.p), warn = a.state === 'warn' || a.alarm > 0.6, back = way(a, g.p), safe = { x: g.p.x + Math.sin(back) * 14, z: g.p.z + Math.cos(back) * 14 }, dry = g.world.bank(safe.x, safe.z) > 0.5, out = [];
  if (warn) a.dared = true;          // from here on he knows what it can do
  const settle = (p, yes) => ({ p, yes: () => { a.alarm = 0; if (a.state === 'warn') a.state = 'feed'; g.body.fear = Math.max(0, g.body.fear - 4); return yes; }, no: () => { if (d < 15) { a.dared = true; charge(a, d); cry(g, 'crash', a); return { say: 'It’s coming. Move!' }; } hear(g, () => spook(g, a, true)); return null; }, broke: () => null });
  if (warn) return { title: 'Moose', text: ['Its ears go flat. The hair on its hump stands up. That’s the only warning I’ll get.', 'It’s stopped chewing. It lowers its head and looks straight at me.'], choices: [
    dry && { label: 'Back away, slowly, facing it', min: 2, met: 1.8, at: safe, creep: true, pose: 'stand', ...settle(0.85, { say: ['One step. Another. It goes back to its willows.', 'It lets me go. My knees are water.'], log: 'Backed away from an angry moose' }) },
    { label: 'Get a tree between us', min: 0.6, met: 3, pose: 'stand', ...settle(0.78, { say: ['It can’t work out where I went.', 'It snorts at the tree, and loses interest.'], log: 'Hid from a moose behind a tree' }) },
    { label: 'Stand tall and shout', min: 0.2, met: 2.5, pose: 'reach', ...settle(0.5, null), yes: () => { g.emit('shout'); hear(g, () => bolt(g, a)); return { say: 'It turned. I can’t believe it turned.', log: 'Shouted down a moose' }; } }, ...shots(g, a).map(q => as(g, a, q))] };
  const slow = hunting(g, a).find(q => q.key === 'stalk' && !q.why), armed = g.has('spear') || (g.has('bow') && g.has('arrow'));
  if (dry) out.push({ label: 'Slip away and leave it be', min: 2, met: 1.8, at: safe, creep: true, note: 'It never has to know', then: () => { note(g, 'moose', 'Where I saw the moose', a); return { say: ['It never knew I was here. I like that.', 'Another day, with a better plan.'], log: 'Left a moose in peace' }; } });
  out.push({ label: 'Stay down and watch it', min: 8, met: 1.2, pose: 'kneel', note: 'If the wind holds', p: 0.86, yes: c => { c.lift(6, 'awe'); c.ease(4); g.gain('hunt', 0.05); return { say: THINK.watch_moose, log: 'Lay still and watched a moose' }; }, no: () => { hear(g, () => spook(g, a, true)); return { say: 'It caught my smell, and the whole forest shook.' }; }, broke: () => null });
  if (armed) { out.push(...shots(g, a).map(q => as(g, a, q))); if (slow) out.push(as(g, a, slow, { label: 'Stalk it', then: () => crept(g, a) })); }
  return { title: 'Moose', text: SEEN.moose, choices: out };
}
function thief(g, a) {
  const food = g.moment ? null : ['guts', 'bone', 'fat', 'meat'].find(id => g.has(id)), f = g.tales.flags, big = a.kind === 'wolverine', name = NAME[a.kind], s = shots(g, a).slice(0, 1);
  return { title: BEASTS[a.kind].name, text: a.kind === 'fox' && f.fox ? ['The same fox, I think. It remembers I was good for something.', 'That fox again. Closer than last time.'] : SEEN[a.kind], choices: [
    { label: 'Shout and wave my arms', min: 0.2, met: 2.5, pose: 'reach', p: big ? 0.6 : 0.95, yes: () => { g.emit('shout'); if (here(g, a)) flee(g, a); if (a.kind === 'fox') f.fox = 0; return { say: ['And stay out!', 'Gone. For now.'], log: `Chased a ${name} away from the food` }; }, no: () => { g.emit('shout'); return { say: ['It looks at me as if I were the rude one, and keeps coming.', 'It isn’t impressed.'] }; } },
    food && a.kind !== 'jay' && { label: `Toss it some ${ITEMS[food].name.toLowerCase()}`, note: 'It’ll go away fed. It’ll also remember', then: c => { c.take(food); if (here(g, a)) flee(g, a); if (a.kind === 'fox') f.fox = Math.min(3, (f.fox || 0) + 1); c.lift(4); return { text: ['It grabs it and is gone between two trees. I have a neighbor now.', 'It takes it as if it had paid for it. I suppose I’ll see it again.'], log: `Fed a ${name}` }; } },
    a.kind === 'jay' && { label: 'Hold out a crumb on my palm', min: 3, met: 1.2, pose: 'reach', p: 0.55, yes: c => { c.lift(7); return { say: ['Two cold little feet on my fingers. Then it’s gone. I’m grinning like a fool.'], log: 'Had a jay eat from my hand' }; }, no: () => ({ say: ['It wants the whole supper, not a crumb.'] }) },
    ...s.map(q => as(g, a, q)), { label: 'Let it be, and watch', min: 2, met: 1.2, pose: 'stand', note: 'It’ll take what it came for', then: c => { c.lift(2.5); return { say: THINK['watch_' + a.kind] || ['Bold thing. I’d do the same.'], log: `Watched a ${name} help itself` }; }, broke: () => null }] };
}

// ---------- when it comes up ----------
const first = (g, a) => (a.kind === 'moose' ? moose(g, a) : CARRY[a.kind] ? thief(g, a) : { title: BEASTS[a.kind].name, text: a.state === 'tree' ? TREE : SEEN[a.kind], choices: options(g, a, 'seen') });
/** The card for one animal. free: he asked for it himself, so it does not count toward the day. */
export function meet(g, a, free) {
  if (g.moment || !here(g, a) || runs(a) && !free) return false; g.sighting = null; a.asked = g.t; const h = g.beasts.hunt, near = h && h.close && h.a === a.id;
  open(g, near && a.kind !== 'moose' ? scene(g, a, 'near') : first(g, a), { a, free, food: !!PREY[a.kind] || a.kind === 'moose' }); return true;
}
const ASK = { grouse: 0.2, hare: 0.12, squirrel: 0.04, moose: 0.7, fox: 0.35, marten: 0.35, wolverine: 0.7, jay: 0.12, duck: 0.12 };          // most animals he sees are only seen. The right-click list is always there
/** He has just noticed an animal, or come to the end of its tracks. True if that is what happens now. */
export function sighted(g) {
  const q = g.sighting; if (!q) return false; const a = q.a, wild = q.trail || q.warn;
  if (!here(g, a) || runs(a) || g.t - q.t > 2) { g.sighting = null; return false; } if (g.current && (g.current.stalk || g.current.shotAt)) { g.sighting = null; return false; } if (!calm(g)) return false;          // he is already after one from the menu
  g.sighting = null; if (q.warn ? today(g) >= MOST : !wild && (!room(g) || PREY[a.kind] && fed(g) || g.t - (a.asked ?? -1e9) < 240 || !shown(g, a.x, a.z) || sees(g, a.x, a.z) < 0.3 || rnd() > ASK[a.kind])) return false;
  return meet(g, a, !!q.trail);          // the end of a trail is his own doing, so it does not count toward the day
}

// ---------- a moose he can only hear ----------
const FAR = { title: 'Far off', text: ['Low and long, like a barn door. A moose, a good way off through the trees.', 'Branches breaking, far off, and a lot of them. Only one thing out here walks like that.'] };
/** The moose has just called or crashed about, out of sight. It is really there, so its trail can be found and followed. */
export function heardMoose(g) {
  const q = g.called; if (!q) return false; if (g.t - q.t > 6 || !g.beasts.moose) { g.called = null; return false; } if (!calm(g) || (g.current && g.current.trail)) return false;
  g.called = null; if (!room(g) || g.beasts.hunt || g.beasts.list.some(a => a.kind === 'moose') || rnd() > 0.4 || g.t - (g.tales.seen['moose-far'] ?? -1e9) < 2 * 1440) return false;
  const bow = g.has('bow') && g.has('arrow'), armed = bow || g.has('spear'), at = { x: q.x, z: q.z }, k = way(g.p, at), d = Math.min(9, far(g.p, at)), to = { x: g.p.x + Math.sin(k) * d, z: g.p.z + Math.cos(k) * d }, dry = g.world.bank(to.x, to.z) > 0.5;
  open(g, { ...FAR, choices: c => [
    { label: bow ? 'Take the bow and track it' : armed ? 'Take the spear and track it' : 'Go and find its tracks', doing: 'Looking for the moose’s trail', min: 14, met: 3, at: dry ? to : null, reach: 1.5, pose: 'look', p: () => clamp(0.5 + c.skill('hunt') * 0.04 + (c.snow > 0.015 ? 0.15 : 0) - (c.dark ? 0.3 : 0), 0.1, 0.9), note: armed ? 'Hours of walking, maybe for nothing' : 'I’ve nothing that would stop a moose, but I’d know where it goes',
      yes: () => (trailFrom(g, 'moose', 0.3) ? trailed(g) : { say: 'Prints, and then none. It’s already somewhere else.' }), no: { say: ['The sound came from everywhere, and the ground says nothing.', 'I walked toward where it was. It isn’t there any more.'], do: c => { c.tire(3); c.learn('hunt', 0.03); }, log: 'Went after a moose I heard, and never found its trail' } },
    { label: 'Lie low and let it pass', doing: 'Lying low', min: 20, met: 1.2, pose: 'kneel', note: 'It stays easy, and I stay still in the cold', then: { text: ['It takes its time. A branch, a pause, another branch, each one fainter. My knees have set by the end of it.', 'I listen until there’s nothing left to listen to. That was a lot of food walking off.'], do: c => { c.ease(6); c.freeze(0.06); c.learn('hunt', 0.03); }, log: 'Lay low while a moose went by' } },
    { label: 'Remember where it called', note: 'It may stay around for days. It may not', then: { say: ['Over there. I’ll have a plan by the time I go.', 'Stay put. I’ll be better armed next time.'], do: c => c.note('moose', 'Where I heard the moose', at), log: 'Heard a moose far off and marked the direction' } },
  ] }, { id: 'moose-far' }); return true;
}
