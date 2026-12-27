// Shelters people of the north have built for a very long time, and the cache on stilts. Each is one thing on the grid that goes up a load at a time.
// A finished one counts as a room (see rooms.js), so he walks in through its door, and beds, fires and racks can stand inside.
import { clamp } from './rng.js';
import { THINK } from './voice.js';

const SKIN = ['bark', 'hide', 'boughs', 'debris'], EARTH = ['debris', 'boughs'];
// size: squares across. stages: what goes on, in order. ids: any one of these for each load, or none where it is only work. room: from which stage on there is an inside.
export const LODGES = {
  wigwam: { name: 'Wigwam', size: [8, 8], round: 1.86, high: 2.05, room: 2, cover: 2, fire: true, wind: 0.9, warm: 8, hold: 0.55, doors: 0.45,
    stages: [{ ids: ['pole'], n: 8, time: 18, say: 'bent' }, { ids: ['sticks'], n: 3, time: 20, what: 'Tie hoops round it' }, { ids: SKIN, n: 12, time: 13, what: 'Cover it', sound: 'rustle' }],
    needs: { pole: 1 }, later: { pole: 7, sticks: 3, bark: 12 }, icon: 'bark', text: 'Eight saplings bent into a dome, hoops lashed round them, then a skin of birch bark, hides, boughs or moss. Smoke goes out at the top, so a small fire can burn inside.', note: 'A dome of bent saplings. Room for a bed and a fire' },
  aframe: { name: 'A-frame', size: [6, 6], high: 1.95, room: 1, cover: 1, open: true, wind: 0.62, warm: 4, hold: 0.1, doors: 0.8,
    stages: [{ ids: ['pole'], n: 5, time: 10, say: 'propped' }, { ids: ['sticks'], n: 4, time: 9, what: 'Lean ribs on it' }, { ids: SKIN, n: 10, time: 7, what: 'Thatch it', sound: 'rustle' }],
    needs: { pole: 1 }, later: { pole: 4, sticks: 4, boughs: 10 }, icon: 'boughs', text: 'A ridgepole on two pairs of crossed legs, thatched down both sides and closed at the back. No trees needed. A fire in front of the open end shines right in.', note: 'A lean-to with two sides. Stands anywhere, open at the front' },
  pithouse: { name: 'Pit house', size: [8, 8], half: 1.7, high: 2, room: 3, cover: 3, fire: true, wind: 0.97, warm: 14, least: 22, hold: 0.88, doors: 0.45,
    stages: [{ n: 10, time: 100, dig: true, what: 'Dig it out', say: 'waist' }, { ids: ['round'], n: 4, time: 25, what: 'Set the four posts' }, { ids: ['pole'], n: 10, time: 14, what: 'Lay beams and rafters' }, { ids: EARTH, n: 14, time: 10, what: 'Cover it with moss and earth', sound: 'rustle' }],
    needs: {}, later: { round: 4, pole: 10, debris: 14 }, icon: 'shovel', text: 'Dug waist deep, with four posts, a roof of poles, and moss and earth over all of it. A long day of digging. The ground itself keeps it warm, all winter long.', note: 'Dug into the ground, roofed with moss and earth. The warmest in deep winter' },
  hollow: { name: 'Hollow', size: [6, 6], round: 1.15, high: 1.45, room: 1, cover: 2, open: true, wind: 0.88, warm: 6, hold: 0.2, doors: 0.8,
    stages: [{ n: 5, time: 34, dig: true, what: 'Dig it out', say: 'dugIn' }, { ids: ['pole'], n: 5, time: 7, what: 'Lean poles over it' }, { ids: ['boughs', 'debris', 'bark', 'hide'], n: 8, time: 7, what: 'Cover it', sound: 'rustle' }],
    needs: {}, later: { pole: 5, boughs: 8 }, icon: 'shovel', text: '', note: '' },
  snowhut: { name: 'Snow hut', size: [6, 6], round: 1.38, high: 1.5, room: 2, cover: 1, wind: 0.97, warm: 6, least: 27, hold: 0.4, doors: 0.4,
    stages: [{ n: 8, time: 11, snow: true, what: 'Heap up snow', say: 'heaped' }, { n: 5, time: 10, snow: true, hollow: true, what: 'Hollow it out' }],
    needs: {}, later: {}, icon: 'shovel', text: 'A heap of snow as tall as I am, left to set for two hours, then hollowed out. Never much below freezing inside, however cold it gets. No fire in there.', note: 'Only in deep snow and hard cold. Heap it, let it set, hollow it out' },
  cache: { name: 'Raised cache', size: [4, 4], high: 3.4, store: true,
    stages: [{ ids: ['pole'], n: 4, time: 48, dig: true, say: 'legs' }, { ids: ['pole'], n: 4, time: 23, what: 'Lay the floor' }, { ids: ['sticks', 'pole'], n: 4, time: 28, what: 'Build up the sides' }, { ids: ['debris', 'boughs', 'bark'], n: 3, time: 18, what: 'Roof it', sound: 'rustle' }],
    needs: { pole: 1 }, later: { pole: 7, sticks: 4, debris: 3 }, icon: 'pole', text: 'A little cabin on tall legs, with a ladder I take away. The old way to keep a winter’s meat from bears, wolverines and mice. Holds far more than a hoist.', note: 'A small box on tall legs. Dry, and out of reach of nearly everything' },
};
export const LODGE_MENU = ['wigwam', 'aframe', 'pithouse', 'snowhut'];
export const lodgeKind = t => (t.type === 'lodge' || (t.type === 'store' && t.kind === 'cache') ? LODGES[t.kind] : null);
export const lodgeSteps = t => LODGES[t.kind].stages.reduce((n, s) => n + s.n, 0);
export const lodgeUp = t => t.done >= lodgeSteps(t);
// Which stage it is at, and how many loads of that stage are on.
export function stageOf(t) { let n = t.done; const S = LODGES[t.kind].stages; for (let i = 0; i < S.length; i++) { if (n < S[i].n) return { i, n, of: S[i] }; n -= S[i].n; } return { i: S.length, n: 0, of: null }; }
export const stageShare = (t, i) => { const s = stageOf(t); return s.i > i ? 1 : s.i < i ? 0 : s.n / LODGES[t.kind].stages[i].n; };

// ---------- as a room ----------
/** The inside of a shelter that is far enough along to have one, in the form rooms.js uses. */
export function lodgeRoom(t) {
  const K = LODGES[t.kind]; if (t.type !== 'lodge' || stageOf(t).i < K.room) return null;
  const w = K.size[0] / 2 - (K.round ? 0.2 : 0.4), d = K.size[1] / 2 - (K.round ? 0.2 : 0.4), sx = Math.sin(t.rot), sz = Math.cos(t.rot), R = d / 2;
  return { lodge: t, open: K.open, round: !!K.round, x: t.x, z: t.z, w, d, x0: t.x - w / 2, z0: t.z - d / 2, area: K.round ? Math.PI * R * R : w * d, square: true, walls: [], doors: [{ x: t.x + sx * R, z: t.z + sz * R, rot: t.rot }], b: t.id, roof: { share: stageShare(t, K.cover) } };
}
export function lodgeQuality(g, r) {
  const t = r.lodge, K = LODGES[t.kind], on = r.roof.share, sk = g.body.skills.shelter;
  return { rain: clamp(on ** 0.9 * (0.94 + sk * 0.01), 0, 0.98), wind: K.wind * (0.25 + 0.75 * on), warm: K.warm * on, least: on >= 1 ? K.least : undefined, back: 0, head: on ? K.high : 9, name: on > 0.05 ? `Inside the ${K.name.toLowerCase().replace('a-frame', 'A-frame')}` : 'Inside the frame', thing: t, room: r };
}
// The wall as circles to walk around, with a gap for the door.
export function lodgeCircles(t, out, x, z, r) {
  const K = lodgeKind(t); if (!K || Math.hypot(t.x - x, t.z - z) > r + 3) return;
  const s = Math.sin(t.rot), c = Math.cos(t.rot), put = (u, v, rad) => out.push({ x: t.x + c * u + s * v, z: t.z - s * u + c * v, r: rad });
  if (t.kind === 'hollow') { if (stageOf(t).i < 1) return; const s = t.side, low = stageShare(t, 1) >= 1 ? 0.72 : 1.0; for (let v = -1.25; v <= 1.21; v += 0.26) for (let u = low; u < 1.3; u += 0.27) put(-s * u, v, 0.27); if (stageShare(t, 2) > 0.6) for (let u = -0.7; u <= 0.7; u += 0.27) put(u, -1.3, 0.27); return; }
  if (K.store) { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(u * 0.66, v * 0.66, 0.3); return; }
  const st = stageOf(t); if (!t.done) return;
  if (t.kind === 'snowhut' && st.i < 1) { put(0, 0, 0.6 + st.n * 0.1); return; }
  if (t.kind === 'snowhut' && st.i < 2) { put(0, 0, 1.45); return; }
  if (t.kind === 'pithouse' && st.i < 1) return;
  if (K.round) { for (const q of [-1, 1]) put(Math.sin(K.doors + 0.03) * K.round * q, Math.cos(K.doors + 0.03) * K.round, 0.27);
    for (let a = 0; a < 6.28; a += 0.24) { const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (off > K.doors) put(Math.sin(a) * K.round, Math.cos(a) * K.round, 0.27); if (st.i >= K.room && off > K.doors + 0.12) put(Math.sin(a) * (K.round - 0.28), Math.cos(a) * (K.round - 0.28), 0.27); } return; }          // the second ring: where the roof is too low to stand
  const h = K.half || 1.35;
  // Close to the wall the roof comes down too low to stand. Inside, that is where he stops.
  const low = stageOf(t).i >= K.room ? K.open ? 0.78 : 1.25 : h;
  for (let k = -h; k <= h + 0.01; k += 0.27) { put(-h, k, 0.27); put(h, k, 0.27); put(k, -h, 0.27); if (!K.open && Math.abs(k) > 0.62) put(k, h, 0.27); for (let q = low; q < h; q += 0.28) if (Math.abs(k) <= (K.open ? h : q)) { put(-q, k, 0.27); put(q, k, 0.27); if (!K.open) { put(k, -q, 0.27); if (Math.abs(k) > 0.6) put(k, q, 0.27); } } }
}

// ---------- building ----------
const say = { dugIn: () => THINK.dugIn, bent: () => THINK.bent, propped: () => THINK.propped, waist: () => THINK.waist, heaped: () => THINK.heaped, legs: () => THINK.legs };
/** kit: what rooms.js knows about material lying round a building: onSite, fetch, words. */
export function lodgeJob(g, t, kit) {
  const { of: S } = stageOf(t); if (!S) return null;
  const K = LODGES[t.kind], at = { x: t.x, z: t.z }, sk = 1.2 - g.body.skills.shelter * 0.05, have = S.ids && S.ids.find(id => kit.onSite(g, at, id) > 0), left = [];
  let n = t.done; for (const q of K.stages) { const here = clamp(n, 0, q.n); n -= here; if (q.ids && here < q.n) left.push(kit.many(q.ids[0], q.n - here) + (q.ids.length > 1 ? ` or ${kit.word(q.ids.at(-1))}` : '')); }
  let why = S.ids && !have ? `Needs ${S.ids.map(kit.word).join(' or ')} beside it` : null;
  if (S.snow) { if (g.env.weather.temp > 30) why = 'Too warm. The snow won’t hold together'; else if (!S.hollow && g.season.snow < 0.12) why = 'Needs deeper snow all round'; else if (S.hollow && g.t < (t.set || 0)) why = 'Let it set first, two hours or so. Hollowed now it would come down on me'; }
  const speed = S.dig || S.snow ? 1 / kit.dig(g) ** (S.snow ? 0.5 : 1) * (S.dig ? 1 + kit.frozen(g) : 1) : 1;
  return {
    label: S.what || 'Go on building', time: S.time * sk * speed, met: S.dig || S.snow ? 5 : 4.2, at, reach: K.size[0] / 4 + 0.75, why, key: 'build', store: t, pose: S.dig || S.snow ? 'kneel' : 'reach', sound: S.dig || S.snow ? 'dig' : S.sound || 'wood',
    note: left.length ? `Still to go: ${left.join(', ')}. Anything piled close by is used` : S.dig || S.snow ? 'A shovel makes it far quicker' : undefined,
    can: () => (t.gone ? 'That’s gone.' : S.ids && !S.ids.some(id => kit.onSite(g, at, id) > 0) ? `I’m out of ${S.ids.map(kit.word).join(' and ')}.` : null),
    done: () => {
      const was = stageOf(t); if (S.ids) { const id = S.ids.find(k => kit.onSite(g, at, k) > 0); if (!id || !kit.fetch(g, at, id)) return; if (was.i === K.cover) (t.skin ||= []).push(id); }
      t.done++; g.gain('shelter', 0.04); const now = stageOf(t); if (t.kind === 'snowhut' && now.i === 1 && was.i === 0) t.set = g.t + 120;
      if (lodgeUp(t)) { g.say(THINK[t.kind + 'Done'], 'good'); g.cheer(t.kind, K.store ? 8 : 14); if (K.store) t.items ||= []; else g.first('roof', ''); } else if (now.i !== was.i && S.say) g.say(say[S.say]());
      g._rooms = null; g.touch(t);
    },
    again: () => { const j = lodgeJob(g, t, kit); if (!j) return null; if (j.why) { if (stageOf(t).of.ids) g.say(`${j.why.replace('Needs', 'I need')}.`); return null; } return j; },
  };
}
export function lodgeMenu(g, t, at, e, job, kit, more) {
  const K = LODGES[t.kind], next = lodgeJob(g, t, kit);
  if (next) e.push(next); else if (more) more();
  e.push({ label: 'Look it over', time: 0, at, reach: 4, done: () => g.say(words(g, t)) });
  job(t.done ? 'Take it down' : 'Forget this plan', t.done ? 3 + t.done * 0.6 : 0.3, 4.2, () => {
    let n = t.done; const skin = [...(t.skin || [])]; K.stages.forEach((q, i) => { const here = clamp(n, 0, q.n); n -= here; if (!q.ids || !here) return; if (i === K.cover) for (const id of skin) g.drop(id, 1, 0.25, undefined, at.x, at.z); else g.drop(q.ids[0], here, 0.2, undefined, at.x, at.z); });
    for (const s of t.items || []) g.drop(s.id, s.n, s.wet || 0, s, at.x, at.z); g.removeThing(t);
  }, { reach: 2.6, sound: 'wood', in: 'Take down', note: t.done && t.kind !== 'snowhut' ? 'I get most of it back' : undefined });
  return { title: K.name, entries: e, target: t };
}
function words(g, t) {
  const s = stageOf(t);
  if (s.i >= LODGES[t.kind].stages.length) return { hollow: t.stone ? 'Rock on one side, roof on the other. A fire at the open end will warm the rock, and the rock will warm me.' : 'Roots for a wall and a roof over the hole. Damp, but out of the wind. No fire close to those roots.', wigwam: 'Tight all round, with a hole for the smoke. People have wintered in these forever.', aframe: 'Sheds rain on both sides. The open end wants a fire in front of it.', pithouse: 'From outside it’s hardly a bump in the ground. Inside it’s another season.', snowhut: 'Blue light through the walls. Quietest place in the world.', cache: 'High, dry, and nothing climbs it without a ladder.' }[t.kind];
  if (t.kind === 'snowhut' && s.i === 1) return g.t < (t.set || 0) ? 'Setting. Leave it be a while longer.' : 'Hard as chalk. I can start hollowing it out.';
  if (t.kind === 'hollow') return s.i === 0 ? 'A scrape so far. It wants to be deep enough to sit in.' : 'Low, and out of the wind already. It needs a roof.';
  return s.i === 0 ? 'Barely begun.' : 'It has its shape. There’s still a fair way to go.';
}
// Snow huts slump in a thaw.
export function stepLodges(g, dt) {
  const T = g.env.weather.temp; for (const t of g.things) if (t.type === 'lodge' && t.kind === 'snowhut') {
    t.melt = clamp((t.melt || 0) + (T > 33 ? (T - 33) / 12 * dt / 1440 : 0), 0, 1); if (t.melt >= 1) { g.removeThing(t); if (Math.hypot(t.x - g.p.x, t.z - g.p.z) < 25) g.say('The snow hut has sagged in on itself.', 'bad'); return; }
  }
}
