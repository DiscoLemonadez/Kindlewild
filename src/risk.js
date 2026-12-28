// Hardcore: nothing hurts him unless he was asked first. When something has made what he is doing dangerous, time stops and he chooses:
// stop, go slower, or keep pushing. Pushing on is only a chance of getting hurt, and most of the time he gets away with it.
// What he chose stands for a while (g.body.dare, saved), so ordinary work is not interrupted again and again.
// hurt() in hurts.js lets nothing through in a run that is being played unless it happens inside pledged().
import { INJURY, UNHURT } from './injuries.js';
import { open } from './moments.js';
import { THINK } from './voice.js';
import { FATAL } from './ford.js';
import { remember } from './journal.js';
import { clamp, smooth } from './rng.js';

const rnd = () => Math.random(), one = l => l[Math.floor(rnd() * l.length)];
/** True in a Hardcore run that somebody is playing. Test scripts that never answer keep the bare rules. */
export const asking = g => INJURY.on && !!g.asks;
/** What happens in fn was the outcome of a choice, so it may hurt. */
export function pledged(g, fn) { const was = g.pledged; g.pledged = true; try { return fn(); } finally { g.pledged = was; } }
/** May an accident leave a mark on him now? */
export const marks = g => INJURY.on && (!g.asks || !!g.pledged);
/** His words for an accident, by whether it left a mark. */
export const told = (g, key) => (marks(g) ? THINK[key] : UNHURT[key] || THINK[key]);

// ---------- what he has agreed to ----------
const HOLDS = { hands: 360, feet: 120, slope: 120, river: 20, ice: 20, blister: 300, frost: 240, wind: 360, fire: 180, floor: 240, flames: 30 };          // game minutes an answer stands
const dares = g => (g.body.dare ||= {});
const held = (g, kind) => { const d = dares(g)[kind]; return d && g.t - d.t < HOLDS[kind] && g.t >= d.t ? d : null; };
/** 'push', 'slow', or null when he was not asked or has stopped. */
export const dared = (g, kind) => { const d = held(g, kind); return d && d.how !== 'stop' ? d.how : null; };
// How likely it is to go wrong, for one job or one stretch of ground.
const odds = (sev, how) => (how === 'slow' ? 0.2 : 1) * clamp(0.07 + 0.2 * sev, 0, 0.38);
const word = p => (p < 0.035 ? 'Hardly any chance of getting hurt' : p < 0.1 ? 'A small chance of getting hurt' : p < 0.22 ? 'A fair chance of getting hurt' : 'A good chance of getting hurt');
/** Runs fn, which may hurt him, if he agreed to this and luck is against him. share: how much of the whole danger this bit is. */
export function gamble(g, kind, share, fn) {
  const d = held(g, kind); if (!d || d.how === 'stop' || rnd() > odds(d.sev, d.how) * share) return false;
  pledged(g, fn); return true;
}
/** The worst end of an accident, 0 unless he chose the danger. In Casual it never happens. */
export const fatal = (g, key) => (!INJURY.on ? 0 : !g.asks || g.pledged ? FATAL[key] : 0);

// ---------- the prompts ----------
const why = (l, all) => { for (const [on, lines] of all) if (on) return one(lines); return one(l); };
const blade = a => a && /chop|carve|saw/.test(a.sound || '') && a.time > 0.5, hooky = a => a && (a.uses || []).includes('hooks');
// Each: sev(g) from 0 up, asked from `from` on. text, stop, slow and push say it. fix: what stopping for a while puts right, in game minutes.
export const RISKS = {
  hands: {
    from: 0.42, title: 'Working with a blade',
    sev(g) { const a = g.current, b = g.body; if (!a || a.phase !== 'work' || !(blade(a) || hooky(a))) return 0; const dull = a.sound === 'chop' ? ((g.stack('axe') || g.stack('hatchet') || {}).dull || 0) : 0; return (smooth(0.3, 0.8, b.numb) + (g.env.dark && !g.env.lit && !g.lampOn && !g.candleOn ? 0.5 : 0) + smooth(76, 100, b.tired) + smooth(0.55, 1, dull) * 0.5 + (b.quick < 200 ? 0.2 : 0)) * (a.met > 8 ? 1.25 : 1) * (hooky(a) ? 0.8 : 1); },
    text: g => why(['One slip is all it takes.'], [[g.body.numb > 0.45, ['I can’t feel my fingers on the handle. This is how people get cut.', 'My hands are two blocks of wood, and one of them is holding a blade.']], [g.body.tired > 85, ['I’ve read the same knot three times. I’m too tired for sharp things.', 'My arms are finishing the swing without me. That’s how it goes wrong.']], [g.env.dark && !g.env.lit, ['I can hear where the blade lands better than I can see it.', 'Too dark to see my own thumb, and it’s right next to the edge.']], [true, ['This edge skids more than it bites. A dull blade goes where it likes.', 'It’s glancing off now. Sooner or later it glances my way.']]]),
    fix: g => (g.body.numb > 0.45 ? { label: 'Warm my hands under my arms first', min: 10, pose: 'stand', do: () => { g.body.thawed = 1; g.body.numb *= 0.25; }, say: ['They burn now. Good. They’re mine again.', 'Pins and needles. Better than nothing at all.'] } : null),
    stop: 'Put the blade down for now', slow: 'Go on, small careful strokes', push: 'Keep at it, and get it done',
    hit(g) { const a = g.current || {}; g.hurt('cut', rnd() < 0.75 ? 'handL' : 'legL', (a.sound === 'chop' ? 0.35 : 0.22) + rnd() * 0.4, one(hooky(a) ? ['The hook goes in past the barb. I had to push it through.'] : ['The blade jumps, and there’s my blood on the wood.', 'It slipped. It’s deep enough that I don’t want to look.'])); remember(g, 'close', 'cut'); },
  },
  fire: {
    from: 0.55, title: 'Close to the fire',
    sev(g) { const a = g.current, b = g.body; if (!a || a.phase !== 'work' || a.pose !== 'kneel' || !a.at || !(a.time > 0.3)) return 0; const f = g.nearestFire(a.at.x, a.at.z, 0.6); return f && f.fire.heat > 3 ? smooth(0.35, 0.85, b.numb) + smooth(82, 100, b.tired) * 0.9 : 0; },
    text: g => (g.body.numb > 0.5 ? ['I’m holding my hands in the heat and feeling nothing. I wouldn’t know if they were burning.'] : ['My head keeps dropping, and the coals are right there.']),
    stop: 'Sit back from it', slow: 'Go on with a long stick, at arm’s length', push: 'Reach in and get it done',
    hit(g) { g.hurt('burn', rnd() < 0.5 ? 'handL' : 'handR', 0.2 + rnd() * 0.3, THINK.burn); },
  },
  flames: {
    from: 0.1, title: 'Bare hands and fire', sev: g => (g.current && g.current.phase === 'work' && g.current.scorch ? 0.8 : 0),
    text: ['It’s burning higher than my arms are long. I can save it, or I can keep my skin.'], stop: 'Let it burn', slow: 'Beat at the edges only', push: 'Get in close and fight it',
    hit(g) { g.hurt('burn', rnd() < 0.5 ? 'handL' : 'handR', 0.2 + rnd() * 0.25, THINK.burn); },
  },
  floor: {
    from: 0.1, title: 'A rotten floor', sev: g => (g.current && g.current.phase === 'work' && g.current.rotten ? 0.5 : 0),
    text: ['The floor gives a little under my knee, and there are rusty nails standing up everywhere.', 'Every board here is soft. Something under this one cracked.'], stop: 'Back out the way I came', slow: 'Test every board before I lean on it', push: 'Reach in quickly',
    hit(g) { if (rnd() < 0.6) g.hurt('cut', 'handL', 0.25 + rnd() * 0.35, THINK.nail); else { g.hurt('sprain', rnd() < 0.5 ? 'footL' : 'footR', 0.25 + rnd() * 0.25, THINK.floor); g.stop(true); } },
  },
  feet: {
    from: 0.45, title: 'Bad footing',
    sev(g) { const b = g.body, p = g.movePace; if (!g.moving || g.world.bank(g.p.x, g.p.z) < 0) return 0; const dark = g.env.dark && !g.lampOn && !g.candleOn && !(g.env.lit && g.env.fire > 9), fast = p === 'run' ? 1 : p === 'hike' ? 0.6 : 0.15, bare = b.off.boots && g._cover && g._cover.bank > 0.5 ? 0.6 : 0; return bare + fast * ((dark ? 0.8 : 0) + smooth(78, 100, b.tired) * 0.8 + (g.load() > 70 ? 0.3 : 0)); },
    text: g => (g.body.off.boots ? ['Bare feet on sticks and stones. One sharp one, and I’m not walking anywhere.'] : g.env.dark ? ['I can’t see the roots, only feel them. I’m going too fast for this.', 'Black as a cellar, and my feet are guessing.'] : ['My ankles have started to wobble. I’m too tired for this ground.', 'I’ve caught my toe on the last three roots.']),
    stop: 'Stop here', slow: 'Slow down, and feel for each step', push: 'Keep up the pace',
    hit(g) { const s = rnd() < 0.5 ? 'footL' : 'footR'; if (g.body.off.boots) g.hurt('cut', s, 0.15 + rnd() * 0.25, THINK.bareCut); else { g.hurt('sprain', s, 0.3 + rnd() * 0.5, THINK.sprain); g.stop(true); } },
  },
  blister: {
    from: 0.7, title: 'A hot spot', sev(g) { const b = g.body; return g.moving && !b.off.boots ? (b.rub || 0) / (1 + 1.5 * (b.tough || 0)) : 0; },
    text: ['There’s a hot spot on my heel, right where the sock is bunched.', 'My heel’s started to burn. It isn’t a blister yet.'],
    fix: g => ({ label: 'Stop, wring out the socks, and pad the heel', min: 12, pose: 'kneel', do: () => { g.body.rub = 0; g.body.feet = Math.max(0, g.body.feet - 0.35); }, say: ['Moss in the heel, sock pulled flat. That was worth stopping for.'] }),
    stop: 'Sit down for a while', slow: 'Go on, and favor the other foot', push: 'Walk through it', hit(g) { g.hurt('blister', rnd() < 0.5 ? 'footL' : 'footR', 0.3, THINK.blister); },
  },
  frost: {
    from: 0.6, title: 'White skin', sev(g) { const b = g.body; return Math.max(b.nipH || 0, b.nipF || 0); },
    text: g => ((g.body.nipH || 0) >= (g.body.nipF || 0) ? ['My fingertips have gone white and hard, like candle ends.'] : ['I stopped feeling my toes a while ago. I only just noticed.']),
    fix: g => ({ label: 'Stop, and thaw them against my skin', min: 15, pose: 'kneel', do: () => { g.body.nipH = g.body.nipF = 0; g.body.thawed = 1; g.body.numb *= 0.25; }, say: ['It hurts like fire when it comes back. That’s how I know it came back.'] }),
    stop: 'Stop what I’m doing', slow: 'Go on, and swing my arms and stamp', push: 'Keep going, I’m nearly done',
    hit(g) { const hand = (g.body.nipH || 0) >= (g.body.nipF || 0), part = hand ? 'handR' : 'footL'; g.hurt('frost', part, 0.25 + rnd() * 0.2, hand ? THINK.nipHands : THINK.nipFeet); },
  },
  wind: {
    from: 0.4, title: 'Dead trees in the wind',
    sev(g) { const w = g.env.weather.wind; if (w < 10 || g.moving || !g.current || g.current.phase !== 'work') return 0; for (const o of g.world.near(g.p.x, g.p.z, 8.5)) if ((o.kind === 'snag' || o.kind === 'char') && !o.gone) return 0.4 + smooth(10, 22, w) * 0.6; return 0; },
    text: ['The dead tree over me is creaking, and its top is swinging the wrong way.', 'Bark and twigs are coming down all round me. Bigger things could follow.'], stop: 'Get out from under it', slow: 'Go on, with one eye on the top', push: 'Ignore it and carry on', hit: null,
  },
  slope: {
    from: 0.1, title: 'Steep ground', sev: () => 0, text: g => (g.season.snow > 0.03 || g.season.frost > 0.3 ? ['It’s steep, and every step wants to slide. If I go here, I go all the way down.'] : ['Wet moss on steep ground. If a foot goes here, the rest of me follows.', 'It drops away under my boots. A slip here wouldn’t be a small one.']),
    stop: 'Stop, and look for a better way', slow: 'Down on hands and knees, one hold at a time', push: 'Keep going the way I am',
  },
  river: {
    from: 0.1, title: 'The pull', sev: () => 0, text: ['The water leans on my knees like a big dog. It’s stronger further out.', 'I feel the stones roll under me. The river wants my feet.'], stop: 'Turn back while I can', slow: 'Sideways, small steps, facing the current', push: 'Push straight across',
  },
  ice: {
    from: 0.1, title: 'Thin ice', sev: () => 0, text: ['The ice groans, and a white line runs out from under my boot.', 'It sags. I can see dark water moving under it.'], stop: 'Back the way I came', slow: 'Lie down and spread my weight', push: 'Keep walking',
  },
};
const note = (kind, how, sev) => (kind === 'river' || kind === 'ice' || kind === 'slope' ? (how === 'slow' ? 'Slower, and safer. It can still go wrong' : 'Quicker. If it goes wrong here, it goes badly wrong') : `${how === 'slow' ? 'Takes longer' : 'No time lost'}. ${word(odds(sev, how))}`);
/** Puts the question to him now. Returns true if the card went up. */
export function ask(g, kind, sev = RISKS[kind].sev(g)) {
  const R = RISKS[kind]; if (!asking(g) || g.moment || g.plight || g.asleep || g.over || !g.asks()) return false;
  const say = v => (typeof v === 'function' ? v(g) : v), set = how => { dares(g)[kind] = { how, t: Math.round(g.t), sev: Math.round(sev * 100) / 100 }; }, fix = R.fix && R.fix(g);
  const halt = () => { set('stop'); const m = g.moment; m.held = null; m.sat = false; g.current = null; g.queue = []; g.keptOff = kind; return null; };
  open(g, { title: R.title, text: say(R.text), choices: [
    fix ? { label: fix.label, min: fix.min, met: 1.3, pose: fix.pose, note: 'Safe. Then back to what I was doing', then: () => { fix.do(); return { say: fix.say }; } } : { label: R.stop, note: 'Safe. It has to wait, or be done some other way', then: halt },
    { label: R.slow, note: note(kind, 'slow', sev), then: () => { set('slow'); return null; } },
    { label: R.push, note: note(kind, 'push', sev), then: () => { set('push'); return null; } },
    fix && { label: R.stop, note: 'Safe. It has to wait', then: halt },
  ] }, { free: true });
  g.askedRisk = g.t; return true;
}
/** Going on foot into something dangerous. 'wait' while he is asked or has turned back, else 'push' or 'slow'. Null in Casual. */
export function venture(g, kind) {
  if (!asking(g)) return null; const d = held(g, kind);
  if (d && d.how !== 'stop') { d.t = Math.round(g.t); return d.how; }
  if (d && g.t - d.t < 1) return 'wait';
  return ask(g, kind, 0.6) ? 'wait' : 'none';
}
const WATCH = ['flames', 'floor', 'hands', 'fire', 'frost', 'feet', 'blister', 'wind'], GAP = 60, DAILY = 2;          // DAILY: the most of these in one day. Past that he is left alone, and nothing hurts him either
/** Looks, now and then, whether what he is doing has turned dangerous. */
export function stepRisk(g) {
  if (!asking(g) || g.moment || g.asleep || g.plight || g.over) return false;
  if (g._looked !== undefined && g.t >= g._looked && g.t - g._looked < 0.4) return false; g._looked = g.t;
  for (const kind of WATCH) {
    const R = RISKS[kind], sev = R.sev(g); if (sev < R.from) continue; const d = held(g, kind);
    if (d && sev < d.sev + 0.45) continue;                                                       // he has answered, and it has not got much worse
    const n = g.body.asked && g.body.asked.day === g.day ? g.body.asked.n : 0;
    if (kind !== 'flames' && kind !== 'floor' && (n >= DAILY || (g.t - (g.askedRisk ?? -1e9) < GAP && g.t >= g.askedRisk))) continue;
    if (ask(g, kind, sev)) { g.body.asked = { day: g.day, n: n + 1 }; return true; }
  }
  return false;
}
// ---------- when it goes wrong ----------
/** After a job. One roll for one piece of work. */
export function afterJob(g, a) {
  if (!asking(g) || !(a.time > 0)) return; const share = clamp(a.time / 20, 0.3, 1), was = g.current; g.current = a;
  const roll = (kind, k = 1) => gamble(g, kind, k, () => RISKS[kind].hit(g));
  if (a.scorch) roll('flames'); else if (a.rotten) roll('floor'); else if (blade(a) || hooky(a)) roll('hands', share); else if (a.pose === 'kneel' && a.at && g.nearestFire(a.at.x, a.at.z, 0.6)) roll('fire', share);
  if (g.current === a) g.current = was;
}
/** While he walks, for so many game minutes. The whole danger is spread over about half an hour. */
export function afoot(g, min) { if (dared(g, 'feet') && RISKS.feet.sev(g) > 0.2) gamble(g, 'feet', min / 30, () => RISKS.feet.hit(g)); }
/** Going slowly takes longer. */
export const careful = (g, a) => (asking(g) && (a.scorch ? dared(g, 'flames') : a.rotten ? dared(g, 'floor') : blade(a) || hooky(a) ? dared(g, 'hands') : null) === 'slow' ? 1.5 : 1);
/** The most he moves at, while he has chosen to be careful on his feet. */
export const minds = g => asking(g) && (dared(g, 'feet') === 'slow' || dared(g, 'slope') === 'slow' || dared(g, 'ice') === 'slow');
