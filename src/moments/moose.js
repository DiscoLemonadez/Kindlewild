// Moose, in the ways people really meet them: the call in the fall, the cow with a calf, the one that will not leave the trail.
// The bull of the rut is the real one in g.beasts.moose, so calling it can end in a kill, by the rules of hunt.js. The others are heard behind the brush and never drawn.
import { rut } from '../haunts.js';

const far = (g, m) => Math.hypot(m.x - g.p.x, m.z - g.p.z);
// Brings the real bull closer, on the far side of some trees, and lets the ordinary meeting take over.
const comes = c => { const g = c.g, M = g.beasts.moose; if (!M) return; for (let r = 26; r < 44; r += 3) for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, x = g.p.x + Math.sin(a) * r, z = g.p.z + Math.cos(a) * r; if (g.world.bank(x, z) > 2 && !(g.sees && g.sees(x, z) > 0.15)) { M.x = x; M.z = z; M.ends = Math.max(M.ends, g.t + 1440); return; } } };
const butted = c => ({ text: ['It goes over me like a table falling downstairs. I curl up, hands on my head, and lie still until the hoofs stop.', 'I see the hump come up and the ears go flat, and then I see the sky. I stay down until it’s gone.'], do: c => { c.g.remember('close', 'moose'); c.hurt('bruise', Math.random() < 0.5 ? 'chest' : 'legR', 0.45 + Math.random() * 0.4); if (Math.random() < 0.3) c.hurt('cut', 'armL', 0.25 + Math.random() * 0.25); c.scare(25); c.sink(6); if (Math.random() < 0.5 && c.deadly('maul')) c.g.end('moose'); }, log: 'Was run down by a moose' });
const charged = c => ({ title: 'It’s coming', text: ['Ears flat, and all that weight coming through the brush at me.', 'It drops its head, and the ground starts to shake.'], do: c => c.scare(16), choices: [
  { label: 'Get behind the biggest tree there is', min: 0.5, met: 8, pose: 'stand', p: 0.86, note: 'It can’t turn as tightly as I can', yes: { text: ['Round the trunk I go, and round again. It gives up before I do. Only just.'], do: c => { c.tire(6); c.winded(50); }, log: 'Ran round a tree with a moose behind me' }, no: butted },
  { label: 'Stand still, and hope that it’s bluffing', p: 0.62, note: 'Many of them are', yes: { text: 'It pulls up, blowing, close enough to touch. Then it remembers something it had to do.', do: c => c.lift(3, 'awe'), log: 'Stood still for a moose that was bluffing' }, no: butted },
  { label: 'Run for it', min: 1, met: 9, pose: 'stand', p: 0.6, note: 'Moose don’t chase far. They do chase fast', yes: { say: 'It stopped. I didn’t, for a long while.', do: c => { c.tire(10); c.winded(80); }, log: 'Ran from a moose' }, no: butted },
] });

export default [
  { id: 'moose-rut', food: true, w: 14, rest: 3, when: c => rut(c.g) && !c.dark && !c.camp && c.wind < 7 && !!c.g.beasts.moose && !c.g.beasts.moose.wound && far(c.g, c.g.beasts.moose) > 45 && !c.g.beasts.list.some(a => a.kind === 'moose'),
    title: 'A bull, somewhere', text: ['A grunt, deep and short, over and over, a long way off. It’s the time of year when they come to anyone who sounds like a cow.', 'Antlers, raking on wood, far back in the trees. He’s showing off for somebody. It might as well be me.'],
    choices: c => [
      { label: 'Cup my hands and call him in', min: 25, met: 1.6, pose: 'kneel', p: 0.4, note: 'If he comes, he comes in close, and he’ll be in a mood', yes: { text: ['Silence. Then a branch, and another. He’s coming, and he isn’t being careful about it.'], do: c => { comes(c); c.scare(8); c.learn('hunt', 0.08); }, log: 'Called in a bull moose' }, no: { say: ['I sounded like a drain. He’s gone quiet.', 'Nothing. Somewhere a bull’s having doubts about that cow.'], do: c => c.learn('hunt', 0.04), log: 'Called a moose, and none came' } },
      { label: 'Scrape a stick on a tree, like another bull', min: 15, met: 2.4, pose: 'reach', sound: 'wood', p: 0.34, note: 'He might come to fight', yes: { text: ['That made him angry. I can hear him breaking his way over here.'], do: c => { comes(c); c.scare(12); }, log: 'Challenged a bull moose with a stick' }, no: { say: ['He’s thought it over, and I’m not worth it.'], log: 'Rattled a stick at a moose that didn’t care' } },
      { label: 'Listen, and learn where he keeps to', min: 15, met: 1.2, pose: 'look', note: 'Then I could go to him, when I’m ready', then: { say: 'Same place, every time. He isn’t going anywhere soon.', do: c => { c.note('moose', 'Where the bull was grunting', c.g.beasts.moose); c.learn('hunt', 0.05); }, log: 'Listened to a bull moose in the rut' } },
    ] },
  { id: 'moose-calf', hard: true, w: 2, rest: 20, loud: true, when: c => (c.season === 'spring' || c.season === 'summer') && c.light > 0.35 && !c.camp && (c.near.willow > 0 || c.bank < 12),
    title: 'A calf', text: ['A bleat in the willows, like a creaky gate. A moose calf. Its mother won’t be far, and she won’t be friendly.', 'Something on long red legs wobbles behind the willows. I can hear something much bigger, right behind it.'],
    choices: c => [
      { label: 'Go back the way I came, right now', min: 8, met: 3, pose: 'stand', p: 0.94, note: 'Bears worry me less than she does', yes: { say: ['She snorted once. I got the message.'], do: c => c.scare(3), log: 'Backed away from a moose with a calf' }, no: charged },
      { label: 'Stay low, and watch them', min: 12, met: 1.2, pose: 'kneel', p: 0.76, note: 'I’d have to be very still', yes: { text: ['It drinks, falls over, and gets up as if it had meant to. She licks it flat again. I could have stayed all day.'], do: c => { c.lift(11, 'awe'); c.learn('hunt', 0.04); }, log: 'Watched a cow moose with her calf' }, no: charged },
      { label: 'Slip past, close to the trees', min: 4, met: 2.6, pose: 'stand', p: 0.7, note: 'It saves the long way round', yes: { say: 'Tree to tree to tree. She watched me the whole way.', do: c => c.scare(6), log: 'Slipped past a cow moose' }, no: charged },
    ] },
  { id: 'moose-in-the-way', hard: true, w: 2.5, rest: 14, loud: true, when: c => c.season === 'winter' && c.snow > 0.2 && c.light > 0.35 && !c.camp && c.walking,
    title: 'Whose trail is this', text: ['A big dark shape has bedded down behind the spruces, right where the going is easy. It’s tired, it’s hungry, and it isn’t moving for me.', 'Steam goes up behind the next trees, and there’s a long, slow breath. A moose. The snow’s deep for it, too.'],
    choices: c => [
      { label: 'Go round, through the deep snow', min: 22, met: 5.5, pose: 'stand', note: 'Hard work, and wet to the thighs', then: { say: 'It never even got up. I sweated the whole way round it.', do: c => { c.tire(8); c.feet(0.25); }, log: 'Waded round a moose in deep snow' } },
      { label: 'Wait for it to move', min: 45, met: 1.3, pose: 'stand', p: 0.7, note: 'It’ll get colder than I like', yes: { say: 'It stood up, looked at me for a while, and wandered off. It isn’t a bad way to be told to be patient.', do: c => { c.freeze(0.15); c.chill(0.2); c.lift(4); }, log: 'Waited for a moose to give me the trail' }, no: { say: 'I’m the one who got cold. It’s still there.', do: c => { c.freeze(0.2); c.chill(0.3); c.tire(3); }, log: 'Lost a waiting match with a moose' } },
      { label: 'Walk up, and talk it off the trail', min: 3, met: 2.6, pose: 'stand', p: 0.58, note: 'It’s in no mood for company', yes: { say: 'It heaved itself up and went, with a look I’ve had from waiters.', do: c => c.lift(3), log: 'Talked a moose off the trail' }, no: charged },
    ] },
];
