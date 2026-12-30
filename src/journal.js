// His journal: a few short lines for each day, worked out from small counts, so that a long run stays small in the save.
// A day runs from sunrise to sunrise. g.journal[day] = { e: events, r: rain minutes, s: snow minutes, c: cloud minutes, m: minutes lived, n: the night,
// o: burned, eaten and walked when it began, q: the same for this day alone, h: his spirits, z: minutes slept, l: how thin he is }. diary.js makes his pages from it.
import { ITEMS } from './items.js';
import { flames } from './fire.js';
import { ifHurts } from './injuries.js';
import { warmth, coreF, waterShare, DRY, lostShare } from './body.js';

const SUNRISE = 345; export const opens = (g, day) => SUNRISE + (day - 1 + (g.came || 0)) * 1440;      // when a day of his begins, on the clock of the land
// To have something new remembered, add a line here. first: g.first(key). built: a thing added to the world, by type, or by trap kind.
export const FIRST = { at_pond: 'Found a beaver pond', at_tarn: 'Found a pond', at_lake: 'Came out on the shore of a big lake', at_bog: 'Found a cranberry bog', at_burn: 'Found an old burn', at_ruin: 'Found a trapper’s cabin, fallen in', at_cliff: 'Found a cliff with good stone', at_falls: 'Found where the river falls out of the mountains', at_peaks: 'Climbed above the last of the trees', fire: 'Got a fire going', food: 'Ate what the land gave me', water: 'Boiled water to drink', tree: 'Felled a tree', hut: 'Finished the debris hut', roof: 'Thatched the sloped wall right to the top', craft: 'Carved a small figure', basket: 'Wove a basket', guitar: 'Made a guitar', played: 'Played the first tune', statue: 'Finished a big carving' };
export const BUILT = {
  fire: ['Cleared a place for a fire', 'Cleared # places for a fire'], hut: ['Started a debris hut', 'Started # debris huts'], tarp: ['Strung up the tarp', 'Strung up the tarp # times'], leanto: ['Put up a ridgepole', 'Put up # ridgepoles'],
  wigwam: ['Started a wigwam', 'Started # wigwams'], aframe: ['Started an A-frame', 'Started # A-frames'], pithouse: ['Started digging a pit house', 'Started # pit houses'], snowhut: ['Heaped up a snow hut', 'Heaped up # snow huts'], raised: ['Started a raised cache', 'Started # raised caches'],
  hollow: ['Dug in against something big', 'Dug in # times'],
  roof: ['Laid out a building', 'Laid out # buildings'],
  bed: ['Laid down a bed', 'Laid down # beds'], post: ['Set a post', 'Set # posts'], carving: ['Stood a log up to carve', 'Stood # logs up to carve'], cairn: ['Stacked a cairn', 'Stacked # cairns'], blaze: ['Blazed a tree', 'Blazed # trees'], pit: ['Dug a hole', 'Dug # holes'],
  washline: ['Tied up a clothesline', 'Tied up # clotheslines'],
  rack: ['Put up a drying rack', 'Put up # drying racks'], hoist: ['Hung food high in a tree', 'Hung food up # times'], cache: ['Made a cold cache', 'Made # cold caches'], snowwall: ['Built a snow wall', 'Built # snow walls'], icehole: ['Chopped a hole in the ice', 'Chopped # holes in the ice'],
  gillnet: ['Set the gill net', 'Set the gill net # times'], line: ['Set a line', 'Set # lines'], weir: ['Started a fish weir', 'Started # fish weirs'], wiresnare: ['Set a wire snare', 'Set # wire snares'], birdsnare: ['Set a grouse snare', 'Set # grouse snares'], squirrelpole: ['Leaned up a squirrel pole', 'Leaned up # squirrel poles'], mesh: ['Hung a net snare', 'Hung # net snares'],
  snare: ['Set a snare', 'Set # snares'], deadfall: ['Set a deadfall', 'Set # deadfalls'], basket: ['Set a fish trap', 'Set # fish traps'], net: ['Set a gill net', 'Set # gill nets'],
};
const CLOSE = { cut: 'Cut my hand', cold: 'Got dangerously cold', sick: 'Sick to my stomach', dry: 'Badly short of water', hungry: 'Weak from hunger', get fall() { return ifHurts('Hurt myself', 'Took a bad fall'); }, maul: 'Was mauled by a bear', wolves: 'Fought off a wolf', moose: 'Knocked down by a moose', ice: 'Went through the ice', river: 'Went into the river', blaze: 'Lost a shelter to fire' };
const N = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], num = n => N[n] || String(n);
const TEEN = ['thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TEN = [, , 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const spell = n => (n < 13 ? N[n] : n < 20 ? TEEN[n - 13] : n < 100 ? TEN[Math.floor(n / 10)] + (n % 10 ? `-${N[n % 10]}` : '') : 'more than a hundred');

const today = g => ((g.journal ||= {})[g.day] ||= { e: [], r: 0, s: 0, c: 0, m: 0 });
// Something worth a line. The same thing again on the same day only adds to its count.
export function remember(g, kind, key, n = 1) {
  if (kind === 'first' && !FIRST[key]) return;
  const e = today(g).e, was = e.find(q => q[1] === kind && q[2] === key);
  if (was) was[3] += n; else if (e.length < 40) e.push([Math.round((g.t - opens(g, g.day)) / 6) / 10, kind, key, n]);
}
export const built = (g, t) => { const k = t.trap || (t.type === 'store' ? (t.kind === 'pit' ? 'cache' : t.kind === 'cache' ? 'raised' : t.kind)  : t.type === 'lodge' ? t.kind : t.type === 'line' ? 'washline' : t.type); if (BUILT[k]) remember(g, 'built', k); };
// Runs from before there was a journal at least keep the first time of each thing.
export function fromOld(g) {
  for (const [k, t] of Object.entries(g.stats.firsts)) if (FIRST[k] && t > 1) { const d = Math.floor((t - SUNRISE) / 1440) + 1; ((g.journal[d] ||= { e: [], r: 0, s: 0, c: 0, m: 0 }).e).push([Math.round((t - SUNRISE - (d - 1) * 1440) / 6) / 10, 'first', k, 1]); }
}

// One step of dt game minutes.
export function stepJournal(g, dt) {
  const d = today(g), b = g.body, env = g.env, w = env.weather;
  const so = [b.burned, b.eaten, g.stats.walked]; if (!d.o && d.m < 30) d.o = so; if (d.o) d.q = so.map((v, i) => v - d.o[i]);          // a day from an older save, already under way, is not guessed at
  const lost = lostShare(b); d.l = lost < 0.03 ? 0 : lost < 0.05 ? 1 : lost < 0.12 ? 2 : lost < 0.25 ? 3 : 4; d.h = b.mood; if (g.asleep) d.z = (d.z || 0) + dt;
  d.m += dt; d.c += w.cloud * dt; if (w.rain > 0.06) d.r += dt; if (w.snow > 0.06) d.s += dt;
  for (const k of (g.beasts && g.beasts.down) || []) if (!k.told && !g.asleep && Math.hypot(k.x - g.p.x, k.z - g.p.z) < 3) { k.told = 1; remember(g, 'shot', k.kind); }          // one that ran off hurt counts when he gets to it
  if (coreF(b) < 92 && !d.cold) { d.cold = 1; remember(g, 'close', 'cold'); }
  if (b.sick > 0.3 && !d.sick) { d.sick = 1; remember(g, 'close', 'sick'); }
  if (waterShare(b) > DRY.ache && !d.dry) { d.dry = 1; remember(g, 'close', 'dry'); }
  if (b.quick < 200 && !d.hungry) { d.hungry = 1; remember(g, 'close', 'hungry'); }
  if (!env.dark) return;
  const n = d.n ||= { d: 0, f: 0, s: 0, r: {}, c: {} }, step = warmth(b).step;
  n.d += dt; if (g.asleep) n.s += dt;
  if (env.fire > 9 && env.fireThing && flames(env.fireThing.fire)) n.f += dt;
  if (env.roof.name) n.r[env.roof.name] = (n.r[env.roof.name] || 0) + dt;
  if (step < 5) n.c[step] = (n.c[step] || 0) + dt;
}

// For the save: whole numbers are plenty.
export const slim = j => { const s = JSON.parse(JSON.stringify(j, (k, v) => (typeof v === 'number' && k !== '0' ? Math.round(v) : v))); for (const d of Object.values(s)) for (const k of ['o', 'q']) if (d[k]) d[k][0] = Math.round(d[k][0]); return s; };

// ---------- in words ----------
const hours = m => (m < 45 ? 'half an hour' : m < 90 ? 'an hour' : `${num(Math.round(m / 60))} hours`), cap = s => s[0].toUpperCase() + s.slice(1);
// What the night was really like: the fire, the roof, the sleep and the cold. Empty if there was hardly any night.
export function nightWords(d) {
  const n = d && d.n; if (!n || n.d < 60) return [];
  const f = n.f / n.d, [roof, share] = underWhat(n), worst = worstCold(d);
  return [
    n.f < 15 ? 'No fire.' : f > 0.85 ? 'By a live fire all night.' : `About ${hours(n.f)} by a live fire, and ${hours(n.d - n.f)} without one.`,
    share < 0.12 ? 'Nothing overhead but the trees.' : share > 0.8 ? `${roof} the whole night.` : `${roof} for part of it.`,
    n.s < 20 ? 'No sleep.' : `Slept about ${hours(n.s)}.`,
    ['So cold the shivering stopped.', 'Numb with cold at the worst of it.', 'Cold right through at the worst of it.', 'Shivered hard at the worst of it.', 'A chill now and then, nothing worse.'][worst] || 'Never got really cold.',
  ];
}
export const worstCold = d => [0, 1, 2, 3, 4].find(k => (d.n.c[k] || 0) > (k < 2 ? 0 : 8)), coldest = d => (d && d.n ? worstCold(d) ?? 9 : 9);
export const underWhat = n => { const [roof, under] = Object.entries(n.r).sort((a, b) => b[1] - a[1])[0] || ['', 0]; return [roof, under / n.d]; };
function sky(d) {
  if (d.m < 60) return '';
  if (d.s > 20) return d.s > d.m * 0.4 ? 'Snow most of the day.' : 'Some snow.';
  if (d.r > 5) return d.r > d.m * 0.4 ? 'Rain most of the day.' : d.r > 60 ? 'Rain on and off.' : 'A short shower.';
  return d.c < d.m * 0.35 ? 'Clear skies.' : d.c < d.m * 0.7 ? 'Some cloud, no rain.' : 'Gray, but dry.';
}
// The part of the day by the light itself. The sun stands highest near two in the afternoon here.
export function part(g, t) {
  const h = (t % 1440) / 60, s = g.weather.sun(t), am = h < 12;
  return s.light < 0.25 ? 'Night' : s.light < 0.7 && !(h >= 11.5 && h < 15 && s.light > 0.4) ? (am ? 'Dawn' : 'Dusk') : h < 11.5 ? 'Morning' : h < 15 ? 'Midday' : h < 19 ? 'Afternoon' : 'Evening';
}
export function phrase([, kind, key, n]) {
  if (kind === 'first') return FIRST[key];
  if (kind === 'close') return CLOSE[key];
  if (kind === 'tale') return key;
  if (kind === 'built') return BUILT[key] && (n > 1 ? BUILT[key][1].replace('#', spell(n)) : BUILT[key][0]);
  if (kind === 'caught' && ITEMS[key]) return `Caught ${n > 1 ? num(n) : 'a'} ${ITEMS[key].name.toLowerCase()}${n > 1 && !/(fish|grouse)$/.test(ITEMS[key].name) ? 's' : ''}`;
  if (kind === 'shot') return `Brought down ${n > 1 ? num(n) : 'a'} ${key === 'moose' ? key : ITEMS[key].name.toLowerCase()}${n > 1 && !/^(moose|grouse)$/.test(key) ? 's' : ''}`;
  return null;
}
export const heads = (d, list) => list.filter(q => !(q[1] === 'built' && q[2] === 'fire' && d.e.some(o => o[1] === 'first' && o[2] === 'fire')));      // the fire itself says it
// One day: { day, sky, parts: [[part of day, text]], night }.
export function dayPage(g, day) {
  const d = g.journal[day], parts = [];
  for (const q of heads(d, d.e)) {
    const p = part(g, opens(g, day) + q[0] * 60), text = phrase(q); if (!text) continue;
    const last = parts.at(-1); if (last && last[0] === p) last[1].push(text); else parts.push([p, [text]]);
  }
  return { day: +day, sky: sky(d), parts: parts.map(([p, l]) => [p, l.map((t, i) => (i ? t[0].toLowerCase() + t.slice(1) : t)).join(', ') + '.']), night: nightWords(d).join(' ') };
}
export const pages = g => Object.keys(g.journal).map(Number).sort((a, b) => b - a).map(k => dayPage(g, k));
// The run in a few lines, for the end of it: the first days, then the last ones.
export function story(g) {
  const all = Object.keys(g.journal).map(Number).filter(k => g.journal[k].m > 60 || g.journal[k].e.length).sort((a, b) => a - b), use = all.length > 4 ? [all[0], ...all.slice(-3)] : all;
  return use.map(k => { const d = g.journal[k], own = heads(d, d.e).map(phrase).filter(Boolean).slice(0, 7), n = nightWords(d); return [k, [sky(d), own.length ? own.map((t, i) => (i ? t[0].toLowerCase() + t.slice(1) : t)).join(', ') + '.' : 'Nothing much to show for it.', n.length ? `The night: ${n.map(t => t[0].toLowerCase() + t.slice(1, -1)).join(', ')}.` : ''].filter(Boolean).join(' ')]; });
}
