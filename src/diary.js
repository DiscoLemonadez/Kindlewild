// His journal in his own words. journal.js keeps the small counts of each day, and this turns them into the page he writes at the end of it.
// The same day always reads the same: which line he picks comes from the forest's number and the day.
import { ITEMS } from './items.js';
import { dateOf } from './starts.js';
import { countWord, firstWord } from './pickup.js';
import { opens, part, heads, phrase, worstCold, underWhat, spell } from './journal.js';

const once = a => a.map((t, i) => { const v = /^(brought down|caught) /.exec(t); return v && i && a[i - 1].startsWith(v[0]) ? t.slice(v[0].length) : t; });          // the verb once for a run of animals
const N = spell, lower = s => (/^I\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1)), and = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const LEAD = { Dawn: ['At first light I', 'Up with the light. I'], Morning: ['This morning I', 'In the morning I'], Midday: ['Around the middle of the day I', 'By midday I'], Afternoon: ['In the afternoon I', 'Later on I'], Evening: ['Toward evening I', 'In the evening I'], Dusk: ['As the light went I', 'At dusk I'], Night: ['After dark I', 'In the dark I'], Early: ['Before it was light I', 'Up in the dark. I'], Late: ['In the small hours I', 'Long after dark I'] };
const SKY = {
  snow: ['It snowed most of the day.', 'Snow, nearly all day. Everything has gone quiet.', 'More snow than daylight today.'], flakes: ['Some snow came down.', 'A little snow, on and off.'],
  rain: ['Rain, most of the day.', 'It hardly stopped raining.', 'Rain on everything, hour after hour.'], showers: ['Rain on and off.', 'It rained, quit, and rained again.'], shower: ['One short shower, then nothing.', 'A bit of rain. It didn’t last.'],
  blue: ['Clear skies.', 'Not a cloud worth naming.', 'A blue day, start to finish.'], clear: ['Mostly clear skies.', 'A bright day, with a cloud here and there.'], some: ['Some cloud, no rain.', 'Cloud and sun, taking turns.', 'Dry, with a bit of cloud.'], gray: ['Gray, but dry.', 'Low gray cloud all day. No rain in it.', 'A flat gray sky.'],
};
// What he adds about something the first time he does it.
const AFTER = {
  fire: 'I sat and looked at that flame longer than I needed to.', food: 'First thing this place has given me to eat.', water: 'Clean water. I drank until it hurt.', tree: 'It came down where I wanted it. My shoulders will tell me about it tomorrow.', hut: 'It isn’t pretty. It’s mine.', roof: 'A roof. That changes everything.',
  craft: 'It’s a small thing, but I’m glad to have it to look at.', basket: 'It even holds things.', guitar: 'Now I only have to learn to play the thing.', played: 'Nobody clapped. The birds went quiet, which I’ll take.', statue: 'Whoever comes here after me can wonder about it.',
  at_pond: 'Beavers have been busy there a long time.', at_tarn: 'Flat water, and the sky lying in it.', at_lake: 'I stood there a long time. You forget how far you can see.', at_bog: 'Worth going back to when the cranberries turn.', at_burn: 'All that standing dead wood.', at_ruin: 'Somebody lived here once. I stood in the doorway a while.', at_cliff: 'I’ll remember where that is.', at_falls: 'I could hardly hear myself think. It was wonderful.', at_peaks: 'It’s no place to stay. I’m glad I saw it.',
};
const HARD = { cut: 'I cut my hand. Careless.', cold: 'I got colder than I ever want to be again.', sick: 'My stomach turned on me. Something I ate or drank.', dry: 'I let myself get badly short of water. Stupid.', hungry: 'I’m running on nothing. My legs keep telling me.', fall: 'I took a bad fall, and lay there a minute counting my bones.', maul: 'A bear had me on the ground today. I don’t know why it stopped. My hand’s shaking, so this is hard to read.', wolves: 'One of the wolves got its teeth in me. I hadn’t thought they would.', moose: 'A moose put me on the ground. I’d like to say I stood my ground.', ice: 'The ice let go under me. I got out. I don’t want to write about it.', river: 'The river had me for a while. I’ll cross somewhere better next time.', blaze: 'I lost a shelter to fire. All that work, gone in minutes.' };
const EMPTY = ['Nothing much to show for today.', 'I didn’t get much done. Some days are like that.', 'A slow day. I let it be slow.', 'Nothing worth writing down, which is its own kind of good news.', 'Small chores, mostly. They add up to a day.'];
const HUNGRY = ['Nothing to eat today.', 'Went without food.', 'My stomach has stopped asking and started complaining.', 'No food. I thought about pancakes for an hour.'], LITTLE = ['Not enough, but something.', 'It took the edge off, no more than that.', 'I could have eaten all of it twice.'], HALF = ['Still, I worked off more than I ate.', 'It helped. I could have used more.'], FULL = ['I’m full. Really full.', 'For once I ate all I needed.'];
const THIN = [, 'My belt is one hole in from where it was.', 'My clothes hang loose on me now.', 'I can count my ribs without trying.', 'There isn’t much of me left.'];
// How it leaves him, from the bottom up.
const CLOSING = [
  ['I don’t know why I’m still writing this down.', 'I keep thinking about the flare.', 'I talk to the fire now. It’s better company than I am.', 'I want to go home. There, I wrote it.', 'I can’t remember what I thought this would be like.'],
  ['It’s too quiet out here some nights.', 'I miss hearing somebody else in the next room.', 'Tomorrow has to be better than this.', 'I’m tired in a way that sleep doesn’t fix.', 'One day at a time. That’s all I’ve got.', 'I caught myself setting out two cups in my head.', 'Harder than I told everyone it would be.'],
  ['Tomorrow there’s more to do.', 'It’s enough for one day.', 'My hands hurt. The good kind of hurt.', 'I’m learning where things are.', 'I know this place a little better than I did yesterday.', 'Wood first tomorrow. Always wood.', 'Still here.', 'Not bad. Not easy.', 'I’ll take a day like this one.'],
  ['I wouldn’t trade places with anybody.', 'I sat still a while just to listen. I never did that at home.', 'I think I’m getting the hang of this.', 'If this is what it costs to see this place, fine.', 'I laughed out loud today, at nothing. It felt good.', 'I came for days like this.', 'There’s nowhere I have to be. I keep noticing that.', 'I could get used to it here.'],
];
// What broke the night.
const NIGHT = {
  passed: ['Something big walked past in the dark. I’m going to look for its tracks.', 'Heavy steps woke me. Whatever it was, it kept going.', 'Something the size of a horse went by while I lay there.'],
  fireout: ['The fire died while I slept, and the cold woke me.', 'I woke up shivering beside a dead fire.'], rain: ['Rain on my face woke me.', 'I woke up getting rained on.'], dream: ['I had a bad dream and lay there a while after.', 'I dreamed of home. Waking up was the hard part.'],
};
const TENS = { 10: 'Ten days. I said I’d do ten.', 20: 'Twenty days out here.', 30: 'Thirty days. A whole month on my own.', 50: 'Fifty days. I had to count the marks twice.', 75: 'Seventy-five days.', 100: 'A hundred days. I never thought I’d write that number.', 150: 'A hundred and fifty days.', 200: 'Two hundred days. I’m not sure who I was before.', 300: 'Three hundred days.', 365: 'One year. A whole year.' };

const lived = d => d.m > 60 || d.e.length > 0, ate = d => d.e.some(q => q[1] === 'ate') || (d.q && d.q[1] > 60);
// What he would have written about the thing that killed him, if he had lived.
const LAST = { fall: 'fall', cold: 'cold', river: 'river', ice: 'ice', hunger: 'hungry', thirst: 'dry', moose: 'moose', maul: 'maul', wolves: 'wolves' };
/** One day as he writes it: { day, date, text: [paragraph] }. A day that is still going has no night, no supper and no last thought. */
export function entry(g, day) {
  let d = g.journal[day]; if (g.over && day === g.day && LAST[g.over.cause]) d = { ...d, e: d.e.filter(q => q[1] !== 'close' || q[2] !== LAST[g.over.cause]) };
  const shut = day < g.day, turn = g.seed % 97 + day, pick = (a, off = 0) => a[(turn + off) % a.length], date = dateOf(opens(g, day)), out = [];
  if (!lived(d)) return { day, date, text: [] };
  // The sky, and what he did.
  const sky = d.m < 60 ? null : d.s > 20 && d.s >= d.r ? (d.s > d.m * 0.4 ? 'snow' : 'flakes') : d.r > 5 ? (d.r > d.m * 0.4 ? 'rain' : d.r > 60 ? 'showers' : 'shower') : d.c < d.m * 0.1 ? 'blue' : d.c < d.m * 0.35 ? 'clear' : d.c < d.m * 0.7 ? 'some' : 'gray';
  const a = []; if (day === 1) a.push(g.pickup ? firstWord(g) : 'They set me down, and then it was just me and the trees.'); if (TENS[day] && !countWord(g, day)) a.push(TENS[day]); if (sky) a.push(pick(SKY[sky]));
  if (d.s > 20 && !Object.keys(g.journal).some(k => +k < day && g.journal[k].s > 20)) a.push('The first snow since I got here.');
  // Jobs from the same part of the day share a sentence. One he has something to say about ends it, so the remark follows the job itself.
  const runs = [], wild = d.e.some(q => q[1] === 'ate' && ITEMS[q[2]] && !ITEMS[q[2]].gear); let said = 0;
  for (const q of heads(d, d.e)) {
    const hard = q[1] === 'close', first = q[1] === 'first', text = hard ? HARD[q[2]] : q[1] === 'ate' || (wild && first && q[2] === 'food') ? null : first && q[2] === 'food' ? 'Found something to eat' : phrase(q); if (!text) continue;
    const light = part(g, opens(g, day) + q[0] * 60), p = q[0] >= 18.2 ? 'Late' : light === 'Night' && q[0] < 7 ? 'Early' : light, last = runs.at(-1), more = first && q[2] !== 'food' && said < 2 && AFTER[q[2]]; if (more) said++;
    if (hard) runs.push({ text }); else if (last && last.p === p && !last.more && last.did.length < 4) { last.did.push(lower(text)); last.more = more; } else runs.push({ p, did: [lower(text)], more });
  }
  let before = ''; const did = [];
  runs.forEach((r, i) => { if (!r.did) return did.push(r.text); did.push(`${r.p === before ? ['Then I', 'I also'][i % 2] : LEAD[r.p][i ? (turn + i) % 2 : r.p === 'Afternoon' ? 0 : turn % 2]} ${and(once(r.did))}.`); before = r.p; if (r.more) did.push(r.more); });
  out.push([...a, ...(did.length ? did : shut ? [pick(EMPTY)] : [])].join(' '));
  if (!shut) return { day, date, text: out.filter(Boolean) };
  // Food, and how far he went.
  const b = [];
  if (d.q) {
    const [burned, eaten, walked] = d.q, k = eaten / Math.max(1, burned), foods = [...new Set(d.e.filter(q => q[1] === 'ate' && ITEMS[q[2]]).map(q => lower(ITEMS[q[2]].name)))].slice(0, 3); let dry = 1; for (let i = day - 1; i > 0 && g.journal[i] && g.journal[i].q && !ate(g.journal[i]); i--) dry++;
    if (!ate(d)) b.push(dry > 2 ? `That’s ${N(dry)} days without food.` : pick(HUNGRY)); else b.push(`${foods.length ? `I ate ${and(foods)}.` : pick(['I ate a little.', 'I had a bite to eat.', 'There was a little to eat.'])} ${k < 0.3 ? pick(LITTLE) : k < 0.85 ? pick(HALF) : pick(FULL)}`); if (wild && d.e.some(q => q[1] === 'first' && q[2] === 'food')) b.push(AFTER.food);
    const was = Math.max(0, ...Object.keys(g.journal).filter(i => +i < day).map(i => g.journal[i].l || 0)); if (d.l > was) b.push(THIN[d.l]);
    const miles = Math.round(walked / 160.9), far = miles > 1 ? `about ${N(miles)} miles` : 'a mile or so'; if (miles > 2 || (miles && turn % 2)) b.push(pick([`I walked ${far}, all told.`, `My legs say ${far} today.`, `I must have covered ${far}.`])); else if (!miles && day > 1) b.push(pick(['I hardly left camp.', 'I stayed close to camp.']));
  }
  if (b.length) out.push(b.join(' '));
  const n = d.n, c = [];
  const slept = d.z ?? (n ? n.s : 0);
  if (!(n && n.d >= 60) && slept > 60) c.push(`It hardly got dark. I slept about ${N(Math.round(slept / 60)) === 'one' ? 'an hour' : `${N(Math.round(slept / 60))} hours`}.`);
  if (n && n.d >= 60) {
    const f = n.f / n.d, h = m => (m < 45 ? 'half an hour' : m < 90 ? 'an hour' : `${N(Math.round(m / 60))} hours`), [roof, share] = underWhat(n), worst = worstCold(d);
    c.push(n.f < 15 ? pick(['No fire last night.', 'I spent the night without a fire.']) : f > 0.85 ? pick(['I kept the fire going all night.', 'The fire never went out. I made sure of it.']) : pick([`The fire gave me about ${h(n.f)}. The rest of the night I did without.`, `About ${h(n.f)} of fire, and then the dark.`]));
    const bare = share < 0.12, where = bare ? pick(['with nothing over me but the trees', 'out in the open', 'under the sky']) : `${lower(roof)}${share > 0.8 ? '' : ' for part of it'}`;
    c.push(slept < 20 ? (d.e.some(q => q[0] > 15) ? 'I didn’t sleep.' : pick(['I didn’t sleep.', 'I lay awake the whole night.', 'No sleep. I listened to the woods instead.'])) : bare && turn % 2 ? `I slept about ${h(slept)}.` : `I slept about ${h(slept)}, ${where}.`);
    c.push([pick(['So cold I stopped shivering. That scared me.', 'The shivering quit, and that’s the bad sign.', 'For a while I wasn’t sure I’d see the morning.']), pick(['I couldn’t feel my hands at the worst of it.', 'My fingers went numb.']), pick(['The cold got all the way in.', 'I was cold right through.']), pick(['I shivered hard for a while.', 'My teeth wouldn’t stop for a while.']), pick(['A chill now and then, nothing worse.', 'I got a little cold, no more than that.'])][worst] || pick(['I was never really cold.', 'Warm enough, the whole night.']));
  }
  for (const q of d.e) if (q[1] === 'night' && NIGHT[q[2]]) c.push(pick(NIGHT[q[2]]));
  if (countWord(g, day)) c.push(countWord(g, day));
  if (d.h != null) c.push(pick(CLOSING[d.h < 18 ? 0 : d.h < 42 ? 1 : d.h < 74 ? 2 : 3].filter(t => !/fire/.test(t) || (n && n.f > 60)), 3));
  if (c.length) out.push(c.join(' '));
  return { day, date, text: out.filter(Boolean) };
}
/** Every day he lived, the first one first. */
export const diary = g => Object.keys(g.journal).map(Number).sort((a, b) => a - b).filter(k => k === g.day || lived(g.journal[k])).map(k => entry(g, k));
