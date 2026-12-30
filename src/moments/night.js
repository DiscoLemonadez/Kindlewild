// Moments in the dark, while he is awake. What wakes him is not here. No animal is seen, only heard, felt or caught as eyeshine.
import { ITEMS } from '../items.js';
import { addFuel, flames } from '../fire.js';

const clear = c => c.dark && c.cloud < 0.3 && c.fog < 0.2 && c.rain < 0.05 && c.falling < 0.05;
const breeze = c => c.env.weather.wind;                                   // c.wind is the doing, which hides the reading
const still = c => c.dark && c.rain < 0.1 && breeze(c) < 5;
const woody = c => (c.near.spruce || 0) + (c.near.birch || 0) + (c.near.snag || 0) > 0;
const limbs = c => (c.near.spruce || 0) + (c.near.snag || 0) > 0;          // dead lower branches in reach
const month = c => (Math.floor(c.g.t / 1440) + 226) % 365;                 // day of the year
const fuel = c => c.any('split', 'sticks');
const meal = c => c.any('cooked', 'cookfish', 'pemmican', 'trailmix', 'drymeat', 'dryfish');
const scrap = c => c.any('guts', 'meat', 'fillet', 'cooked', 'cookfish');
const feed = c => { const id = fuel(c); if (!id || !c.fire) return; const got = c.g.take(id); addFuel(c.fire.fire, ITEMS[id].fuel, got.wet || 0); };
// Pushes the burnt ends together: hotter for a while, and gone sooner.
const shove = c => { if (!c.fire) return; const f = c.fire.fire; f.boost = Math.max(f.boost || 0, 12); for (const p of f.pieces) if (p.lit) p.left *= 0.75; };
const last = c => c.fire && c.fire.fire.pieces.length === 1 && flames(c.fire.fire);

export default [
  { id: 'night-aurora', w: 4, rest: 12, when: c => c.g.weather.lights(c.g.t).level > 0.4 && c.trees < 0.55,          // only when they are really up there
    title: 'Northern lights', text: ['A green band has come up over the trees. While I look at it, it starts to fold and run.', 'The sky is moving. Green, mostly, with a dirty pink along the bottom edge. No sound to it at all.'],
    choices: c => [
      { label: 'Stand out in the open and watch it all', min: 40, met: 1.3, pose: 'look', sky: true, note: 'Cold work, standing still', then: { text: ['It went from one side of the sky to the other and back. I forgot I had feet. Now I remember them.', 'My neck aches and my fingers are stiff. I’d have paid money for that, back when I had some.'], do: c => { c.lift(10); c.chill(0.2); c.freeze(0.12); }, log: 'Stood out in the cold watching the northern lights' } },
      { label: 'Whistle at it', min: 3, pose: 'stand', note: 'I’ve heard it brings them down after me', then: [
        { text: 'I whistle. A long streamer swings out right over my head. Coincidence. I stop whistling anyway.', do: c => { c.lift(5); c.scare(7); }, log: 'Whistled at the northern lights, and thought better of it' },
        { text: 'It fades out halfway through my tune. I’ve had audiences like that.', do: c => { c.sink(1); c.ease(5); }, log: 'Whistled at the northern lights until they left' } ] },
      { label: 'One look, then back to it', note: 'It may be gone when I look again', then: { say: ['Very nice. My hands are still cold.', 'Next time I looked up, it was only stars.'], do: c => c.lift(2) } },
    ] },

  { id: 'night-shooting-star', w: 2, when: clear,
    title: 'A falling star', text: 'A white scratch across the stars, there and gone. I was looking right at it, for once.',
    choices: [
      { label: 'Make a wish', note: 'Wishing leads to thinking', then: { text: 'All right. One wish, and nobody to hear it.', choices: [
        { label: 'A hot supper, with butter', then: { say: ['I got as far as the potatoes. Now my stomach’s awake too.', 'Bread, butter, a plate. That was a mistake, and I enjoyed it.'], do: c => { c.lift(3); c.tire(2); }, log: 'Wished on a falling star for a hot supper' } },
        { label: 'For them to be all right at home', then: { text: 'They’d be under the same star, if they’re up. It helps, and then it’s very quiet.', do: c => { c.ease(10); c.sink(3); }, log: 'Wished on a falling star for the people at home' } } ] } },
      { label: 'Wait for another', min: 20, met: 1.2, pose: 'look', p: 0.45, note: 'It means keeping still in the cold',
        yes: { text: 'Another, slower, and it broke in two before it went out. Worth the stiff neck.', do: c => { c.lift(6); c.freeze(0.05); }, log: 'Waited in the dark for a second falling star' },
        no: { say: ['Nothing. The stars stayed where they were put.', 'My eyes watered and I saw several that weren’t there.'], do: c => { c.freeze(0.05); c.tire(-2); } } },
      { label: 'Let it go by', note: 'No time lost, and nothing else either', then: { say: ['Somebody else can have that one.', 'It was in a hurry. So am I.'] } },
    ] },

  { id: 'night-owl', w: 1.5, when: c => still(c) && c.trees > 0.1, loud: true,
    title: 'Something overhead', text: ['Cold air moves on the top of my head, as if someone waved a hat. No wingbeat. Then a hoot from the trees behind me.', 'A bit of the dark went over me without a sound. An owl calls, close, from where it must have landed.'],
    choices: c => [
      { label: 'Squeak like a mouse', min: 4, pose: 'kneel', p: 0.5, note: 'It might come in for a closer listen',
        yes: { text: 'Air on my face, near enough to make me duck. It found out what I was and I found out how fast it is.', do: c => { c.lift(7); c.scare(8); c.learn('hunt', 0.03); }, log: 'Fooled an owl by squeaking like a mouse' },
        no: { say: ['It wasn’t fooled. I sounded like somebody squeaking.', 'Silence. The owl is embarrassed for me.'], do: c => c.sink(1) } },
      { label: 'Keep still and follow the calls', min: 15, met: 1.2, pose: 'look', note: 'An owl hunts where there’s something to eat', then: { text: 'It works its way along the same dark edge, calling and stopping. Hares there, most likely. My feet went to sleep finding that out.', do: c => { c.learn('hunt', 0.04); c.freeze(0.05); c.note('hares', 'Where I heard the owl hunting'); }, log: 'Listened to an owl hunting in the dark' } },
      { label: 'Clap it away', note: 'Quieter head, emptier night', then: { say: 'It went. I didn’t hear it go, but the trees feel empty now.', do: c => { c.ease(5); c.sink(2); } } },
    ] },

  { id: 'night-circling', w: 2, when: c => still(c) && c.fire, loud: true,
    title: 'Heavy steps', text: c => (c.snow > 0.05 ? 'Snow creaks under something heavy, out past the firelight. It stops. It starts again further round. It’s walking a circle, and I’m the middle of it.' : 'Something heavy is walking, out past the firelight. A stick goes under it. Then steps again, further round. It’s making a circle, and I’m the middle of it.'),
    choices: c => [
      { label: 'Talk to it, loud and steady', min: 5, pose: 'stand', p: 0.65, note: 'It learns what I am, and where',
        yes: { text: 'I tell it about my day. Somewhere in the part about breakfast the steps go off through the brush, in no hurry.', do: c => { c.ease(6); c.lift(3); }, log: 'Talked something heavy into leaving the edge of the firelight' },
        no: { text: 'It stops to listen. That’s worse than walking. It’s a long while before I hear it leave, and by then I’m hoarse.', do: c => { c.scare(12); c.drink(-0.1); c.tire(3); }, log: 'Talked to something heavy in the dark until I was hoarse' } },
      fuel(c) && { label: 'Put more wood on, now', min: 2, met: 2, pose: 'kneel', sound: 'wood', note: 'A bigger light costs me wood', then: { text: 'The light jumps back a few trees. The steps move back with it, and after a while I can’t pick them out.', do: c => { feed(c); c.ease(8); }, log: 'Fed the fire while something circled it' } },
      { label: 'Sit and count its steps', min: 20, met: 1.2, pose: 'look', note: 'I might learn what it is. I won’t enjoy it', then: [
        { text: 'Long gaps, and a hoof knocking on wood. A moose, going round me to get where it was going. My shirt is damp anyway.', do: c => { c.learn('hunt', 0.05); c.scare(4); }, log: 'Sat still while a moose walked round my fire in the dark' },
        { text: 'Two slow rounds, one long breath out, then nothing. I still don’t know what it was. It knows about me.', do: c => { c.scare(12); c.learn('hunt', 0.02); }, log: 'Listened to something circle the fire twice' } ] },
    ] },

  { id: 'night-eyes', w: 1.6, when: c => c.dark && c.fire && c.rain < 0.3 && c.fog < 0.4, loud: true,
    title: 'Eyes', text: ['Two green sparks at the edge of the light, low down. They go out together and come back together. Those aren’t sparks.', 'The fire is shining back at me from under the brush. Two small lights, side by side. They blink.'],
    choices: c => [
      scrap(c) && { label: 'Toss it a scrap', min: 1, pose: 'reach', note: 'Company, at the price of food', then: { text: 'The lights drop to the ground where it fell. Small teeth at work. Then the dark, licked clean. It’ll know the way next time.', do: c => { c.take(scrap(c)); c.lift(6); c.ease(6); c.smell(); }, log: 'Shared a scrap with a pair of eyes in the dark' } },
      { label: 'Throw a burning stick at it', min: 1, met: 2, pose: 'reach', sound: 'wood', note: 'It costs the fire some heat', then: { say: ['The stick went one way and the eyes went the other. I had to go and stamp it out.', 'Gone. So is the best stick I had burning.'], do: c => { c.burn(0.7); if (c.fire) for (const p of c.fire.fire.pieces) if (p.lit) p.left *= 0.8; c.ease(8); }, log: 'Threw a burning stick at a pair of eyes' } },
      { label: 'Stare back', min: 6, met: 1.2, pose: 'look', p: 0.5, note: 'One of us has to look away',
        yes: { say: ['It blinked first. I’ll take my wins where I find them.', 'The lights turned aside and went out. I won, whatever it was.'], do: c => { c.lift(4); c.ease(4); }, log: 'Won a staring match with something in the dark' },
        no: { text: 'I looked down to rub the smoke out of my eyes. When I looked up there was only brush. Now I don’t know where it is.', do: c => c.scare(9) } },
    ] },

  { id: 'night-wolves', w: 1.6, when: still, loud: true,
    title: 'Wolves', hear: 'wolves', text: ['One wolf, a long way off, starts low and climbs. Before it’s done another answers from the other side of me.', 'A howl, then a whole tangle of them from across the valley. They’re talking over my head.'],
    choices: [
      { label: 'Howl back', min: 3, pose: 'stand', p: 0.4, note: 'They may answer. I’ve told them where I am',
        yes: { hear: 'wolves', text: 'A pause. Then all of them at once, both sides. The hair stands up on my arms. I’m grinning like an idiot.', do: c => { c.lift(10); c.scare(9); }, log: 'Howled at the wolves, and they answered' },
        no: { hear: 'quiet', text: 'They stop. All of them. I’ve ended a conversation, and now I get to listen to the quiet.', do: c => { c.scare(6); c.sink(2); }, log: 'Howled at the wolves and shut them up' } },
      { label: 'Work out where each one is', min: 15, met: 1.2, pose: 'look', note: 'Good to know, and hard to stop knowing', then: { text: 'Two lots, far apart. I turn my head until each is loudest and fix the lines in my mind. They’re miles off. Miles isn’t much to a wolf.', do: c => { c.learn('hunt', 0.05); c.scare(6); }, log: 'Listened to two packs of wolves answer each other' } },
      { label: 'Pull my collar up and hum', note: 'I won’t hear them, or anything else', then: { say: ['I know one and a half songs. I hummed them both.', 'Hummed until it was only me. They were better.'], do: c => { c.ease(6); c.tire(1); } } },
    ] },

  { id: 'night-fire-sinking', w: 3, rest: 10, when: c => c.dark && c.tired >= 30 && last(c),
    title: 'The fire is sinking', text: c => (c.tired > 62 ? 'The fire’s down to its last piece. I’ve told my legs about it twice. They’ve stopped taking orders.' : 'One piece left burning, and the light is drawing in. I was just starting to feel heavy and comfortable.'),
    choices: c => [
      fuel(c) && { label: 'Get up and feed it', min: 3, met: 2.5, pose: 'kneel', sound: 'wood', note: 'Warm later, awake now, and less wood', then: { say: ['Up, groaning like a door. It’s fed. I’m wide awake and annoyed.', 'Done. The warm spot I’d made is cold again.'], do: c => { feed(c); c.tire(2); }, log: 'Got up to feed the fire when I didn’t want to' } },
      { label: 'Shove the ends in with my boot', min: 1, pose: 'reach', sound: 'wood', note: 'Bright for a bit, and burnt up sooner', then: { say: ['A good blaze for no effort. It won’t last, but neither will I.', 'Sparks, heat, and that’s tomorrow’s charcoal gone.'], do: c => { shove(c); c.lift(3); } } },
      { label: 'Sit and watch it go down', min: 25, met: 1.2, pose: 'look', note: 'I need the rest. I need the heat too', then: { text: 'I watched the light pull in until it was only lighting itself. My legs feel better for it. My back has gone cold.', do: c => { c.tire(-6); c.chill(0.15); }, log: 'Let the fire sink because I was too tired to get up' } },
    ] },

  { id: 'night-moonlight', w: 3, rest: 12, when: c => c.dark && c.moon > 0.5 && c.fog < 0.2 && c.falling < 0.05 && c.rain < 0.05 && limbs(c),
    title: 'A bright moon', text: c => (c.snow > 0.05 ? 'The moon’s on the snow and I can see every twig. My shadow has edges. It’s a shame to waste a light like this.' : 'The moon has cleared the trees and I’ve got a shadow. I can see my own hands. It’s a shame to waste a light like this.'),
    choices: c => [
      { label: 'Break off dead wood while I can see', min: 35, met: 4, pose: 'reach', sound: 'wood', note: 'Work now, tired tomorrow', then: { text: 'Everything is blue or black, so I go by feel and by the snap. A fair heap of it, and I’m done in.', do: c => { c.wood('sticks', 2); c.wood('twigs', 1); c.tire(6); c.tear(0.05); }, log: 'Gathered firewood by moonlight' } },
      c.edge && { label: 'Sit and practise my carving', min: 40, met: 1.5, pose: 'kneel', sound: 'carve', note: 'Good for the hands, bad for the blade', then: { text: 'I made a peg, then a smaller peg out of the peg. The cuts are getting cleaner. My fingers have gone stiff round the handle.', do: c => { c.learn('carving', 0.08); c.dull(0.03); c.freeze(0.1); }, log: 'Practised carving by moonlight' } },
      { label: 'Just look at it a while', min: 15, met: 1.2, pose: 'look', note: 'Rest for the head, nothing for the woodpile', then: { say: ['Same old moon. It gets around more than I do.', 'I got nothing done, very thoroughly.'], do: c => { c.lift(6); c.ease(5); c.freeze(0.04); } } },
    ] },

  { id: 'night-scraping', w: 1.6, when: c => c.dark && c.near.birch && breeze(c) > 2 && c.rain < 0.2, loud: true,
    title: 'Scraping', text: 'Scrape. Stop. Scrape, scrape. Close by, about as high as my head. It sounds like something with claws and a lot of patience.',
    choices: [
      { label: 'Walk up and see what it is', min: 6, met: 2, pose: 'reach', sound: 'rustle', note: 'I’ll know. I may not like it', then: { text: 'A curl of loose bark, scratching its own birch in the wind. I stood there with my heart going, ready to fight a tree. I’ve pulled it off.', do: c => { c.give('bark'); c.ease(5); c.sink(1); c.tire(2); }, log: 'Stalked a noise in the dark and arrested a piece of bark' } },
      { label: 'Shout at it', note: 'It costs me the quiet', p: 0.35, yes: { say: ['It stopped. I’ll never know what I scared.', 'The wind dropped just then. I’ll call that obedience.'], do: c => { c.lift(3); c.ease(5); } }, no: { say: ['Scrape, scrape. It has no manners.', 'It kept on. Now I’ve shouted, and it’s still there.'], do: c => c.scare(7) } },
      { label: 'Decide it’s nothing', note: 'My ears won’t believe me', then: { say: ['It’s nothing. It’s been nothing for a good while now.', 'Nothing. I listened to it with my whole back.'], do: c => c.scare(4) } },
    ] },

  { id: 'night-hard-cold', w: 2, rest: 14, when: c => clear(c) && c.temp < 32,
    title: 'Cold coming down', text: c => [c.temp < 8 ? 'No cloud, no lid. The stars have gone hard and small, and the inside of my nose crackles.' : 'No cloud, no lid. The stars have gone hard and small, and the cold is coming up through my boots.', 'It’s got colder just while I’ve been standing here. Every star is out, and that’s where the heat is going.'],
    choices: c => [
      { label: 'Walk up and down until I’m warm', min: 12, met: 5, pose: 'stand', note: 'Burns food and strength', then: { say: ['Warm to the toes, and puffing. That was supper I just walked off.', 'Up, down, up, down. If anything’s watching, it’s worried about me.'], do: c => { c.thaw(0.15); c.tire(4); } } },
      meal(c) && { label: 'Eat something for the heat in it', min: 4, met: 1.2, pose: 'kneel', note: 'One less for tomorrow', then: { text: 'Chewed slowly, with my hands up my sleeves between bites. There’s a small stove in my belly now, and a small hole in the food.', do: c => { const id = meal(c); if (!id) return; c.take(id); c.eat(ITEMS[id].kcal); c.lift(3); }, log: 'Ate against the cold under a clear sky' } },
      { label: 'Curl up small and save my strength', min: 15, met: 1.2, pose: 'kneel', note: 'Rests me. Won’t warm me', then: { say: ['Knees to my chin, hands in my armpits. Rested, and about as warm as a stone.', 'I made myself as small as I could. The cold found me anyway.'], do: c => { c.tire(-4); c.chill(0.2); c.freeze(0.08); } } },
    ] },

  { id: 'night-moths', w: 2, when: c => c.dark && c.fire && c.temp > 40 && c.snow < 0.01 && c.rain < 0.1 && breeze(c) < 4 && (c.season === 'summer' || c.season === 'fall'),
    title: 'Moths', text: ['Moths have found the fire. They come in out of the dark in spirals, and now and then one gets there.', 'A brown moth lands on my knee, thinks about it, and goes back to circling the fire with the others.'],
    choices: [
      { label: 'Catch one and eat it', min: 2, pose: 'reach', p: 0.5, note: 'Hardly a mouthful, and dusty',
        yes: { text: 'Fat in the middle, like a bad nut. The wings stick to the roof of my mouth. I’ve paid for worse.', do: c => { c.eat(6); c.lift(2); }, log: 'Ate a moth' },
        no: { say: ['I clapped at the air for a while. The moths didn’t seem to mind.', 'Got a palm full of brown dust, and no moth.'], do: c => c.sink(1) } },
      { label: 'Wave them off the flames', min: 8, met: 2, pose: 'reach', note: 'My arms, their lives', then: { say: ['I saved some of them. They came straight back.', 'They won’t be told. I know the type.'], do: c => { c.lift(3); c.tire(3); }, log: 'Tried to keep the moths out of the fire' } },
      { label: 'Pull the fire apart so it burns low', min: 3, pose: 'kneel', sound: 'wood', note: 'Dark and cooler, but it saves wood', then: { text: 'The light drops and they lose interest, one by one. The wood will last longer. It’s just me and the coals now.', do: c => { c.burn(0.45); if (c.fire) for (const p of c.fire.fire.pieces) p.left = Math.min(1, p.left * 1.15); c.sink(2); }, log: 'Let the fire burn low so the moths would leave' } },
      { label: 'Leave them to it', note: 'Company, of a doomed kind', then: { say: ['Tick. Tick. There goes another.', 'They’ve got one idea and they’re sticking to it.'], do: c => { c.ease(5); c.sink(2); } } },
    ] },

  { id: 'night-crack', w: 1.6, when: c => c.dark && woody(c) && c.rain < 0.4, loud: true,
    title: 'A crack', text: ['Crack. A branch, a thick one, and close. Then a thump I felt through my boots. Then nothing at all.', 'Something breaks in the dark, a few steps off, and lands heavily. I’ve stopped breathing to hear better.'],
    choices: c => [
      { label: 'Feel my way over to it', min: 10, met: 2.5, pose: 'crawl', sound: 'rustle', p: 0.55, note: 'If it’s a dead limb, it’s firewood',
        yes: { text: 'A dead limb, dropped of old age. I put my hand right on it. It breaks up nicely, and I only swore at one bush.', do: c => { c.wood('sticks', 1); c.lift(3); }, log: 'Found a fallen limb in the dark by feel' },
        no: { text: 'I found a bush, another bush, and a hole. No branch. The bush kept some of my sleeve.', do: c => { c.tear(0.12); c.scare(5); }, log: 'Groped about in the dark after a noise and tore my sleeve' } },
      { label: 'Get my back against a trunk and wait', min: 15, met: 1.2, pose: 'stand', note: 'Safe feeling, slow night', then: { say: ['Nobody came. The tree and I got to know each other.', 'My back was covered. My feet froze for it.'], do: c => { c.ease(7); c.freeze(0.06); } } },
      { label: 'Carry on as if I hadn’t heard', note: 'I’ll be guessing for the rest of the night', then: { say: ['Trees drop things. That’s all that was. Probably.', 'I carried on. Quietly, though.'], do: c => c.scare(6) } },
    ] },

  { id: 'night-woodless', w: 3, rest: 10, when: c => c.dark && c.fire && limbs(c) && !c.any('sticks', 'split', 'round'),
    title: 'Out of wood', text: ['I reach behind me for wood and get a handful of nothing. What’s left is out there, past where the light stops.', 'That was the last of the wood. There’s plenty more. All of it is standing in the dark.'],
    choices: c => [
      c.has('bark') && { label: 'Light a roll of bark and go', min: 15, met: 3.5, pose: 'reach', sound: 'wood', note: 'Uses up good tinder', then: { text: 'It burns fast, black and dripping, and I snap off dead limbs as quickly as I can see them. Two good armfuls before it’s down to my fingers.', do: c => { c.take('bark'); c.wood('sticks', 2); c.tire(3); }, log: 'Fetched wood by the light of burning bark' } },
      { label: 'Go out with my hands in front of me', min: 25, met: 3.5, pose: 'reach', sound: 'rustle', p: 0.6, note: 'Dead wood snaps, live wood slaps',
        yes: { text: 'I went by the snap. An armful, a faceful of branches, and the fire looked very small from out there.', do: c => { c.wood('sticks', 1); c.wood('twigs', 1); c.scare(4); }, log: 'Fetched wood in the dark by feel' },
        no: { text: 'Everything I grabbed was green and bent. I came back with twigs and a torn cuff.', do: c => { c.wood('twigs', 1); c.tear(0.1); c.scare(6); }, log: 'Went out for wood in the dark and came back with twigs' } },
      { label: 'Stay, and make do with what’s burning', note: 'Dry and unscratched. Cold later', then: { say: ['It’ll burn as long as it burns. Then I’ll be brave.', 'I moved closer instead. The dark did too.'], do: c => { c.tire(-2); c.sink(2); } } },
    ] },
];
