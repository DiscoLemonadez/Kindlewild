// Scenes that several animal stories lead into: the bear that charges, being down under it, wolves that come too close. Hardcore only.
// From what really happens: most charges are bluffs, running makes it worse, and nearly everybody walks away. Nobody out here kills a bear or a wolf.
import { ITEMS } from '../items.js';
import { embolden } from '../haunts.js';

export const FOOD = ['meat', 'drymeat', 'cooked', 'fat', 'fish', 'fillet', 'dryfish', 'cookfish', 'hare', 'grouse', 'squirrel', 'berries', 'cranberries'];
export const morsel = c => FOOD.find(id => c.has(id)), called = id => ITEMS[id].name.toLowerCase();
const pick = l => l[Math.floor(Math.random() * l.length)];

// ---------- the bear ----------
// Down, with the bear on him. It hurts, and now and then it is the end.
const mauled = c => ({
  do: c => { c.g.remember('close', 'maul'); c.hurt('cut', pick(['armL', 'armR', 'legL']), 0.45 + Math.random() * 0.35); c.hurt('bruise', 'chest', 0.4 + Math.random() * 0.3); c.tear(0.4); c.scare(35); c.sink(8); if (c.deadly('maul')) c.g.end('maul'); },
  title: 'Down', text: ['It hits me like a falling tree. I’m on my face, and there’s breath on my neck.', 'I’m down. Something has me by the sleeve, and it isn’t only the sleeve.'],
  choices: [
    { label: 'Lie flat, hands behind my neck, and play dead', min: 5, met: 1.2, pose: 'crawl', p: 0.85, note: 'It may only want me to stop being a danger', yes: { text: ['It stands on me and breathes. Then the weight goes, and the brush closes behind it. I lie there a long time.', 'It noses my pack, huffs, and leaves. I count to a hundred, and then do it again.'], do: c => { c.freeze(0.05); c.tire(10); }, log: 'Lay still under a bear until it left' }, no: { text: 'It isn’t finished. I hit it across the nose with everything I have, and it lets go, and goes. So does all the strength in my arms.', do: c => { c.hurt('cut', 'armR', 0.5 + Math.random() * 0.3); c.tire(18); c.winded(60); }, log: 'Got away from a bear with my arm torn' } },
    { label: 'Fight back, at the nose and the eyes', min: 1, met: 8, pose: 'reach', p: 0.5, note: 'It’s many times my weight', yes: { text: 'A fist on the nose, again and again. It jerks back as if I’d broken some rule, and lopes off.', do: c => { c.tire(16); c.winded(70); c.learn('hunt', 0.05); }, log: 'Fought off a bear with my hands' }, no: { text: 'It gets angrier before it gets bored. When it’s gone I’m still there, most of me.', do: c => { c.hurt('cut', 'legR', 0.5 + Math.random() * 0.35); c.hurt('bruise', 'armL', 0.5); c.tire(20); if (c.deadly('maul')) c.g.end('maul'); }, log: 'Lost a fight with a bear and lived' } },
  ],
});
/** It comes at him. title and text can be given. */
export const charge = (text = ['The brush bursts open. Ears flat, head low, and very fast.', 'It huffs, pops its teeth, and comes straight at me.']) => c => {
  const f = morsel(c);
  return { title: 'It’s coming', text, do: c => c.scare(20), choices: [
    { label: 'Stand my ground, and talk to it, low', p: 0.84, note: 'Most of them turn away at the last moment', yes: { text: ['It stops so close that I feel the ground shake. We look at each other. Then it swings away, still grumbling.', 'It veers off a few steps short, all noise. My knees go after it’s out of sight.'], do: c => { c.ease(4); c.learn('hunt', 0.05); }, log: 'Stood still while a bear charged me' }, no: mauled },
    { label: 'Back away, sideways, never taking my eyes off it', min: 4, met: 2, pose: 'stand', p: 0.74, note: 'It gives the bear room', yes: { text: 'One step, and one more. It bounces on its front feet and lets the gap grow.', do: c => c.tire(4), log: 'Backed away from a bear' }, no: mauled },
    f && { label: `Throw it the ${called(f)} and back off`, min: 2, met: 2, pose: 'reach', p: 0.9, note: 'It’ll remember who feeds it', yes: { text: 'It stops at the smell. I leave it to its supper, which was mine.', do: c => { c.take(f, 3); embolden(c.g, 1); c.sink(3); }, log: 'Bought off a bear with my own food' }, no: mauled },
    { label: 'Run for it', min: 1, met: 9, pose: 'stand', p: 0.3, note: 'Nothing on two legs outruns a bear', yes: { text: 'I ran, and it didn’t follow. I’ll never know why.', do: c => { c.tire(12); c.winded(80); }, log: 'Ran from a bear, and got away with it' }, no: mauled },
  ].filter(Boolean) };
};

// ---------- wolves ----------
const bitten = c => ({
  do: c => { c.g.remember('close', 'wolves'); c.hurt('cut', pick(['legL', 'legR', 'armL']), 0.3 + Math.random() * 0.3); c.tear(0.25); c.scare(22); c.tire(8); if (c.deadly('bite')) c.g.end('wolves'); },
  text: ['A pull at my leg, so quick that I only feel it afterward. I swing at the gray shape and hit nothing. Then they’re gone, all at once.', 'One goes for my arm while I’m watching the other. I kick, I yell, and the dark is empty again.'], log: 'Was bitten by a wolf',
});
/** They have come closer than wolves should. */
export const closing = c => ({ title: 'Too close', text: ['One of them steps out where it wants me to see it. There’s another behind me. I heard the snow, or the leaves.', 'They’ve stopped pretending. I can hear them panting.'], do: c => c.scare(12), choices: [
  { label: 'Make myself big, yell, and step toward it', min: 1, met: 4, pose: 'reach', p: 0.9, note: 'Wolves don’t like things that come at them', yes: { text: ['It flinches first. They melt back into the trees as if I’d imagined them.', 'I roar like an idiot. It works. Nobody has to know what I shouted.'], do: c => { c.g.emit('shout'); c.lift(5); c.tire(3); }, log: 'Shouted down a wolf' }, no: bitten },
  { label: 'Back against a tree, and keep facing them', min: 20, met: 1.6, pose: 'stand', p: 0.86, note: 'I’ll get cold standing here', yes: { text: 'They sit. They yawn. They leave, one at a time, as if it had been their own idea.', do: c => { c.freeze(0.12); c.chill(0.2); c.tire(4); }, log: 'Stood against a tree until the wolves left' }, no: bitten },
  { label: 'Climb the nearest tree', min: 45, met: 2, pose: 'reach', p: 0.92, note: 'Wolves can’t climb. The cold can', yes: { text: 'I hang on to a spruce until I can’t feel my arms, and then they’ve gone. My sleeves are all pitch.', do: c => { c.freeze(0.2); c.chill(0.35); c.tire(12); c.tear(0.08); }, log: 'Sat in a tree with wolves under it' }, no: { text: 'The branch goes. I come down in a heap, and the noise scares them more than I ever could.', do: c => { c.hurt('sprain', 'footL', 0.35 + Math.random() * 0.25); }, log: 'Fell out of a tree and frightened the wolves' } },
  { label: 'Run', min: 2, met: 9, pose: 'stand', p: 0.5, note: 'Running is what food does', yes: { text: 'They let me go. I think they were laughing.', do: c => { c.tire(12); c.winded(80); }, log: 'Ran from wolves' }, no: bitten },
] });
