// The wolf pack, Hardcore only. Wolves are heard and tracked far more often than met. They hardly ever touch a man, and nobody here kills one.
// They are never drawn: they stay behind the trees, in the dark, or only on the ground as prints.
import { carcassNear, within } from '../haunts.js';
import { closing } from './claws.js';

const knows = c => { if (c.sign('wolves')) c.g.say('They come round the same way every few days. I’m camped on somebody’s road.'); };
const kill = c => ({ title: 'What they were after', text: ['A moose calf, or what’s left. Two ravens, a lot of red moss, and no wolves that I can see.', 'They pulled down something big here. The bones are still wet.'], do: c => { c.scare(8); knows(c); }, choices: [
  { label: 'Take what I can, quickly', min: 12, met: 4, pose: 'kneel', sound: 'carve', p: 0.7, why: c.edge ? null : 'I’d need a blade', note: 'They may only have gone for a drink', yes: { text: 'A few good strips and a leg bone. I leave the rest, and I leave fast.', do: c => { c.give('meat', 2); c.give('legbone', 1); c.scare(8); c.smell(); }, log: 'Took meat from a wolf kill' }, no: closing },
  { label: 'Look it over, and touch nothing', min: 8, met: 1.6, pose: 'look', note: 'I’d learn how they did it', then: { say: 'One in front, two at the back. They’d run it in circles. I’ve never planned anything half as well.', do: c => { c.learn('hunt', 0.12); c.lift(3, 'awe'); }, log: 'Read how the wolves had hunted' } },
  { label: 'Get away from here', min: 10, met: 3, pose: 'stand', p: 0.95, note: 'It isn’t mine, and I’m made of meat too', yes: { say: 'Not my table. I was never here.', do: c => { c.note('wolves', 'Where the wolves made a kill'); c.scare(2); }, log: 'Left a wolf kill alone' }, no: closing },
] });
const resting = c => ({ title: 'The pack', text: ['Five beds melted in the snow, or pressed in the moss, all in a ring. One of them is still warm. They’re close.', 'A yip, just over the rise, and then a lot of small happy noises. They’re home.'], do: c => { c.scare(8); knows(c); }, choices: [
  { label: 'Creep up and look over the rise', min: 15, met: 2, pose: 'crawl', p: 0.72, note: 'If the wind holds', yes: { text: ['Shapes among the trunks, tumbling over each other. Then they’re gone. I don’t think I’ve ever been so far from home, or minded so little.'], do: c => { c.lift(14, 'awe'); c.learn('hunt', 0.08); }, log: 'Crept up on a pack of wolves at play' }, no: closing },
  { label: 'Lie down where I am, and listen', min: 20, met: 1.1, pose: 'kneel', p: 0.9, note: 'Cold ground, good seats', yes: { hear: 'wolves', text: 'They start up all together. It goes right through me and out the other side.', do: c => { c.lift(9, 'awe'); c.freeze(0.08); }, log: 'Lay and listened to the wolves sing' }, no: closing },
  { label: 'Go back, and don’t run', min: 14, met: 2.8, pose: 'stand', note: 'I know where they rest. That’ll do', then: { say: 'Walk like you live here. I do live here.', do: c => { c.note('wolves', 'Where the wolves rest'); c.ease(2); }, log: 'Found where the wolves rest, and left' } },
] });
const follow = c => (Math.random() < 0.5 ? kill(c) : resting(c));

export default [
  { id: 'wolf-prints-camp', hard: true, of: 'wolves', w: 2.5, rest: 12, when: c => c.light > 0.35 && c.camp && c.hour < 13,
    title: 'Visitors', text: ['Dog prints, only there are no dogs here, and no dog has feet like that. They sat down in a row and looked at my shelter.', 'Big round prints go past the door, one set stepping in another’s. I can’t even tell how many.'],
    choices: c => [
      { label: 'Follow their trail', doing: 'Following the wolves', min: 35, met: 3.2, pose: 'look', p: 0.62, note: 'Where wolves go, there’s something to eat', yes: follow, no: { say: ['They fan out, and each one goes its own way. I can’t follow five animals.', 'They can trot all day. I can’t.'], do: c => { c.tire(7); c.learn('hunt', 0.06); }, log: 'Followed wolf tracks until I was tired' } },
      { label: 'Look at the prints, and stay here', min: 6, met: 1.5, pose: 'kneel', note: 'I’d know how many, and when', then: { say: ['Five, I think. Before dawn. One of them limps.'], do: c => { c.learn('hunt', 0.08); knows(c); c.scare(3); }, log: 'Counted the wolves that came to look at me' } },
      { label: 'Stay close, and keep a big fire tonight', min: 30, met: 3.6, pose: 'kneel', sound: 'wood', note: 'It costs me daylight, and buys me sleep', then: { say: 'A stack for tonight, and another beside it. Let them look.', do: c => { c.wood('sticks', 2); c.ease(8); c.tire(4); }, log: 'Laid in wood after wolves came by' } },
    ] },
  { id: 'wolf-pacing', hard: true, of: 'wolves', w: 4, rest: 14, loud: true, when: c => c.low && !c.camp && c.walking && within(c.g, 'wolves') > 0.2,
    title: 'Not alone', text: ['There’s something gray between the trees on my left. When I stop, it stops. There’s another one on my right.', 'I’ve heard feet for a while now, off to the side, keeping time with mine.'],
    choices: c => [
      { label: 'Walk on, steady, and don’t look away', min: 20, met: 3, pose: 'stand', p: 0.84, note: 'They’re probably only curious', yes: { text: ['They see me to the edge of something, some line that only they know, and there they stop.'], do: c => { c.scare(8); c.lift(4, 'awe'); knows(c); }, log: 'Was walked home by wolves' }, no: closing },
      { label: 'Turn, face them, and yell', min: 1, met: 4, pose: 'reach', p: 0.88, note: 'It settles things, one way or the other', yes: { say: ['Gone, like smoke. Did I even see them?'], do: c => { c.g.emit('shout'); c.tire(2); c.lift(4); }, log: 'Turned on the wolves that followed me' }, no: closing },
      { label: 'Stop, and get a fire going right here', min: 25, met: 3, pose: 'kneel', sound: 'wood', p: 0.88, why: c.has('ferro') && c.any('bark', 'grass', 'curls', 'twigs') ? null : 'I’ve nothing here to light one with', note: 'It’ll be dark before I’m done', yes: { text: 'Smoke first, then a little flame. When I look up there’s nobody there. I let it burn down, and go on in the dark.', do: c => { c.take(c.any('bark', 'grass', 'curls', 'twigs')); c.ease(6); c.thaw(0.15); }, log: 'Lit a fire to keep wolves off' }, no: closing },
    ] },
  { id: 'wolves-on-kill', hard: true, of: 'wolves', w: 6, rest: 6, loud: true, when: c => !!carcassNear(c.g),
    title: 'Guests at the table', text: ['Yipping and tearing, over by the carcass. They found it. Of course they found it.', 'Low shapes round my moose, and a growl that isn’t meant for me. Not yet.'],
    choices: c => [
      { label: 'Run at them, yelling', min: 2, met: 6, pose: 'reach', p: 0.72, note: 'They don’t know how scared I am', yes: { text: ['They scatter like boys caught stealing apples. They’ll sit out there and wait for me to sleep.'], do: c => { c.g.emit('shout'); c.gnaw(1); c.lift(6); c.tire(5); }, log: 'Chased wolves off my moose' }, no: closing },
      { label: 'Build a fire beside the meat, and sit up', min: 90, met: 2.2, pose: 'kneel', sound: 'wood', p: 0.9, why: c.has('ferro') && c.any('sticks', 'split', 'twigs') ? null : 'I’d need wood and something to light it', note: 'Hours of it, and no sleep. The meat’s worth more than sleep', yes: { text: 'Eyes, now and then, at the edge of the light. By the end we’re almost used to each other.', do: c => { c.take(c.any('sticks', 'split', 'twigs'), 2); c.gnaw(0.5); c.tire(18); c.lift(3); }, log: 'Sat up beside my moose to keep the wolves off' }, no: closing },
      { label: 'Let them have their share', note: 'They’re hungry too. They’ll take a lot', then: { say: ['Eat, then. Leave me some.', 'I listened to that for an hour. It’s a big moose. It was a big moose.'], do: c => { c.gnaw(4); c.sink(6); c.learn('hunt', 0.04); }, log: 'Let the wolves eat from my moose' } },
    ] },
];
