// Moments met on foot, going somewhere through the woods.
const abroad = c => !c.sitting && !c.camp && !c.roof;
const booted = c => !c.g.body.off.boots;
// He has a camp, and it is not here.
const home = c => c.g.things.some(t => ['tarp', 'hut', 'leanto', 'lodge', 'bed'].includes(t.type));
// A trail he can see from where he is. They are narrow, so he is seldom right on one.
const trailBy = c => { if (c.trail > 0.15) return true; const { p, world } = c.g; for (let r = 1; r <= 5; r += 0.5) for (let a = 0; a < 6.28; a += 0.5) if (world.trail(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r) > 0.3) return true; return false; };
const small = c => c.any('twigs', 'bark', 'grass', 'cord', 'roots', 'sticks');

export default [
  { id: 'walk-blowdown', w: 2, when: c => abroad(c) && c.near.log >= 2 && c.snow < 0.2 && c.light > 0.3,
    title: 'Trees down', text: ['Two trees down, one across the other, with every branch still on and all of them pointing at me.', 'The wind has been stacking timber here. It’s lying right across the way I wanted to go.'],
    choices: c => [
      { label: 'Climb through it', min: 4, met: 5, pose: 'crawl', sound: 'wood', p: 0.55, note: 'Quick, if my clothes agree',
        yes: { say: ['Over, under, over. I come out the far side with everything I went in with.', 'Through. It was mostly a matter of where to put my knees.'] },
        no: { text: 'A branch takes hold of my sleeve and we have a disagreement. The branch keeps some of it.', do: c => { c.tear(0.14); c.sink(2); }, log: 'Climbed through some fallen trees and tore my clothes' } },
      { label: 'Break a way through', min: 16, met: 4.5, pose: 'reach', sound: 'wood', note: 'Slow, but I’d keep what I snap off',
        then: { text: 'I snap my way in one end and out the other. It leaves me sweating, with an armful of kindling.', do: c => { c.give('twigs'); c.give('sticks'); c.tire(3); } } },
      { label: 'Go the long way around', min: 22, met: 3, note: 'Easy on the clothes, not on the day',
        then: c => (c.near.birch && c.roll(0.4) ? { text: 'Around the root end, through the wet part, and past a birch with a loose curl of bark on it. I wouldn’t have come this way otherwise.', do: c => c.give('bark') } : { say: ['It was a longer tree than I thought.', 'Around. Nothing torn, nothing found, and the sun has moved.'].slice(c.cloud > 0.7 ? 0 : 1) }) },
    ] },

  { id: 'walk-moss-hole', w: 1.5, when: c => abroad(c) && booted(c) && c.snow < 0.03 && c.temp > 36 && c.trees + c.near.spruce > 0 && c.bank > 2,
    title: 'Soft ground', text: ['The moss looked solid. I’m in it to the knee, and something down there has hold of my boot.', 'One leg stops at the ground and the other keeps going. Cold water finds the top of my boot.'],
    choices: c => [
      { label: 'Pull hard', min: 1, met: 6, pose: 'stand', sound: 'water', p: 0.6, note: 'The boot may not come along',
        yes: { say: ['It lets go with a noise I’d apologize for in company.', 'Out, boot and all. One foot squelches.'], do: c => c.feet(0.3) },
        no: { text: 'My foot comes out. The boot doesn’t. I stand on one leg for a bit, then I stop pretending and put the sock down.', do: c => { c.feet(0.75); c.sink(3); }, log: 'Lost a boot in the moss for a while and got it back full of water' } },
      { label: 'Dig the boot free', min: 9, met: 3, pose: 'kneel', sound: 'rustle', note: 'The foot sits in cold water meanwhile',
        then: { text: 'I dig the moss out in handfuls until the boot floats up by itself. It’s good moss, so I keep some.', do: c => { c.feet(0.5); c.give('peat'); } } },
      { label: 'Lie back and ease it out', min: 3, met: 2, pose: 'crawl', sound: 'rustle', note: 'Saves the foot, wets the rest',
        then: { text: 'Flat on my back, the leg slides out like nothing was ever wrong. The moss I’m lying on is a sponge.', do: c => { c.feet(0.15); c.soak(0.18); } } },
    ] },

  { id: 'walk-alders', w: 3, when: c => abroad(c) && c.near.willow && c.leaves > 0.5 && c.light > 0.3 && c.snow < 0.03,
    title: 'Alder thicket', text: ['Alders, growing sideways first and up later. I can see about as far as my own hand.', 'A wall of alder and willow. Nothing in there grows in the direction I’m going.'],
    choices: c => [
      { label: 'Push straight through', min: 9, met: 6, pose: 'reach', sound: 'rustle', p: 0.45, note: c.load > 45 ? 'With this load, it’ll be a wrestle' : 'Hard work, but short',
        yes: { say: ['I fall out the far side with leaves down my collar. Shorter than it looked.', 'Through, and still facing the right way. I’m as surprised as anyone.'], do: c => c.tire(2) },
        no: { text: 'Halfway in, the branches have my sleeve, my collar and one leg. I get out by being more stubborn than a bush.', do: c => { c.tire(6); c.tear(0.08); c.winded(35); }, log: 'Fought an alder thicket and came out second' } },
      { label: 'Crawl in underneath', min: 14, met: 4, pose: 'crawl', sound: 'rustle', p: 0.4, note: 'More room down there, and more mud',
        yes: { text: 'There’s a whole road down here at hare height, with droppings on it. A snare would fit nicely.', do: c => { c.soak(0.08); c.note('run', 'The hare run under the alders'); c.learn('hunt', 0.03); }, log: 'Crawled under some alders and found a hare run' },
        no: { text: 'Wet leaves, black mud and a root for each knee. I arrive on the other side looking recently buried.', do: c => { c.soak(0.16); c.sink(1); } } },
      c.any('knife', 'stoneknife', 'slateknife', 'axe', 'hatchet') && { label: 'Cut some willow along the edge', min: 13, met: 2.5, pose: 'reach', sound: 'carve', note: 'Good shoots, but I’d still be on this side',
        then: { text: 'Straight ones, long as my arm and longer. A good handful goes with me, and the thicket hasn’t noticed.', do: c => { c.g.give('withes', 5); c.dull(0.02); } } },
      { label: 'Walk around it', min: 26, met: 3, note: 'Costs me time and nothing else', then: { say: ['It went on longer than was reasonable.', 'Dry, whole, and late.'] } },
    ] },

  { id: 'walk-game-trail', w: 5, when: c => abroad(c) && trailBy(c) && c.snow < 0.1 && c.light > 0.3,
    title: 'A game trail', text: ['A game trail, going very nearly where I’m going. Nearly.', 'Something with hooves has worn a path here. It’s better than mine and points a little wrong.'],
    choices: c => [
      { label: 'Follow it for a while', min: 12, met: 2.5, p: 0.5, note: 'Easy walking, but not to my address',
        yes: { text: 'It bends back my way behind the next trees. The moose has done my route planning, and done it well.', do: c => { c.lift(4); c.tire(-2); }, log: 'Let a game trail pick the way and it picked well' },
        no: { text: 'It goes straight to a wet hollow, which is no doubt lovely if you’re a moose. I come back with full boots.', do: c => { c.feet(0.45); c.sink(2); }, log: 'Followed a game trail into a wet hollow' } },
      { label: 'Get down and read it', min: 9, met: 1.6, pose: 'kneel', note: 'Slow, and it might only say moose',
        then: { text: ['Old prints under newer ones, and droppings gone gray. It’s used, just not on any timetable.', 'Brown hair on a twig, bark rubbed at chest height. Worth knowing about.'], do: c => { c.learn('hunt', 0.04); c.note('trail', 'The game trail'); }, log: 'Found a game trail in use' } },
      { label: 'Keep to my own line', note: 'Rougher, but I know where it ends', then: { say: ['Back into the brush. At least I know who chose this.', 'My way has more sticks in it.'], do: c => c.tire(2) } },
    ] },

  { id: 'walk-long-view', w: 2, when: c => abroad(c) && c.open > 0.45 && c.light > 0.6 && c.fog < 0.2 && c.rain < 0.1 && c.falling < 0.1,
    title: 'A long view', text: ['The trees stand back here, and for once I can see farther than I can throw.', 'A gap in the timber, and a good stretch of country in it. No smoke. No roofs. Just more of it.'],
    choices: c => [
      { label: 'Stand here a while', min: 12, met: 1.2, pose: 'look', note: c.wind > 5 || c.temp < 35 ? 'It’s a cold place to stand' : 'Nothing gets done meanwhile',
        then: c => ({ text: ['It’s very big and none of it is waiting for me. Oddly restful.', 'I look until I run out of things to look for. Then I look a bit more.'], do: c => { c.lift(6); c.ease(4); if (c.wind > 5 || c.temp < 35) c.chill(0.12); }, log: 'Stood a while at a good view' }) },
      { label: 'Watch the far edge for game', min: 30, met: 1.2, pose: 'kneel', p: 0.35, note: 'It takes sitting still for a long time',
        yes: { text: 'A stump on the far side gets up and walks into the trees. Good to know which stumps do that.', do: c => { c.learn('hunt', 0.06); c.lift(3); c.note('view', 'The gap with the long view'); if (c.temp < 45) c.chill(0.12); }, log: 'Watched a clearing and saw something big cross the far side' },
        no: { say: ['Nothing moved but the clouds, and my backside has gone to sleep.', 'If anything was there, it was better at this than I am.'], do: c => { c.learn('hunt', 0.02); if (c.temp < 45) c.chill(0.12); } } },
      { label: 'Keep walking', note: 'The light is good for walking too', then: { say: ['I saw it. That’ll have to do.', 'I look back once, and trip on something for it.'], do: c => c.sink(1) } },
    ] },

  { id: 'walk-knee-log', w: 2, when: c => abroad(c) && c.snow < 0.1 && c.light > 0.3 && c.g.world.near(c.g.p.x, c.g.p.z, 6).some(o => o.kind === 'log' && !o.gone && !o.rotten),
    title: 'Easy wood', text: ['A fallen tree, held up off the ground by its own limbs. Knee height. I couldn’t have set it up better.', 'Sound wood, lying just where a sawhorse would hold it. And I’m on my way somewhere else.'],
    choices: c => [
      c.any('axe', 'hatchet', 'saw') && { label: 'Take a length off it now', min: 18, met: 6, pose: 'chop', sound: 'chop', note: 'Good wood, and all of it heavy',
        then: { text: 'One length of it, lying in the moss. Now I get to find out how far I feel like carrying it.', do: c => { c.wood('round', 1); c.tire(4); c.learn('axe', 0.02); if (!c.has('saw')) c.dull(0.04); }, log: 'Stopped to cut a length off a fallen tree' } },
      { label: 'Snap off the thin limbs', min: 6, met: 3.5, pose: 'reach', sound: 'wood', note: 'Light to carry, and soon burned',
        then: { say: 'A bundle under my arm, and the best of the tree still lying there.', do: c => c.give('sticks') } },
      { label: 'Leave it, and remember the place', note: 'It’ll be here, wetter or drier', then: { say: ['It’s been lying there for years. It can manage another day.', 'I’ve put it on the list. The list is mostly wood.'], do: c => c.note('wood', 'The easy fallen tree'), log: 'Found a fallen tree at a good height for cutting' } },
    ] },

  { id: 'walk-wasps', w: 3, when: c => abroad(c) && c.season === 'summer' && c.leaves > 0.5 && c.temp > 55 && c.light > 0.5 && c.rain < 0.05 && c.bank > 3,
    title: 'Humming ground', text: ['The ground is humming. There’s a hole in the moss by my foot, and wasps going in and out like they’re paid for it.', 'A wasp goes into the moss a step ahead. Then another. Then I see the hole they’re all using.'],
    choices: c => [
      { label: 'Back off, very slowly', min: 3, met: 2, pose: 'stand', p: 0.7, note: 'As long as I don’t step on a stick',
        yes: { say: ['One step. Another. Nobody in there looks up.', 'I leave the way you leave a room with a sleeping dog in it.'], do: c => c.scare(3) },
        no: { text: 'I step on a stick. The humming goes up a note. I do the rest of it at a run, with my arms over my face.', do: c => { c.winded(50); c.scare(10); c.tear(0.06); }, log: 'Backed into a stick beside a wasp nest and had to run' } },
      { label: 'Run for it', min: 1, met: 8, pose: 'stand', sound: 'rustle', note: 'Fast, blind, and whatever falls off stays',
        then: c => { const id = small(c); return id && c.roll(0.5) ? { text: 'I’m well away before the first of them is out. So is something I was carrying, and I’m not going back to ask.', do: c => { c.take(id); c.winded(45); c.scare(4); }, log: 'Ran from a wasp nest and dropped something on the way' } : { say: ['Straight through a bush and out the other side. Nothing followed. I looked anyway.', 'I ran much farther than a wasp is worth.'], do: c => { c.winded(45); c.scare(4); c.tear(0.05); } }; } },
      { label: 'Stay put and watch them', min: 8, met: 1.2, pose: 'look', p: 0.6, note: 'Interesting, right up until it isn’t',
        yes: { text: 'Out empty, home with bits of caterpillar. Nobody bumps into anybody. I’ve worked in worse places.', do: c => { c.lift(5); c.ease(4); }, log: 'Watched a wasp nest at work' },
        no: { text: 'One stops in front of my nose to look at me. Then three. I remember something I have to do elsewhere, quickly.', do: c => { c.winded(55); c.scare(12); } } },
    ] },

  { id: 'walk-pack-strap', w: 1.5, rest: 40, when: c => abroad(c) && !c.g.bag && c.load > 18 && c.light > 0.2,
    title: 'A strap goes', text: c => [c.load > 45 ? 'A pack strap lets go, and all that weight swings around and tries to sit me down.' : 'A pack strap lets go. The pack slides around to my hip and hangs there, looking at me.'],
    choices: c => { const fix = c.any('sewing', 'cord', 'sinew', 'roots'); return [
      { label: 'Tie a knot in it', min: 2, met: 2, pose: 'kneel', p: c.load > 45 ? 0.4 : 0.6, note: 'Depends what the knot thinks of the weight',
        yes: { say: ['Ugly, a hand shorter than the other one, and holding.', 'I walk with a slight lean now. It’ll do.'], do: c => c.learn('knots', 0.02) },
        no: { text: 'It holds until I trust it. Then the pack goes down in the wet moss, open end first, and I pick my things out one by one.', do: c => { c.damp(0.15); c.sink(4); const id = small(c); if (id) c.take(id); }, log: 'Had a pack strap break twice in the same hour' } },
      fix && { label: fix === 'sewing' ? 'Sit down and sew it' : 'Mend it properly', min: 28, met: 1.6, pose: 'kneel', note: fix === 'sewing' ? 'A good half hour gone' : `Uses up some ${{ cord: 'cord', sinew: 'sinew', roots: 'spruce root' }[fix]}, and time`,
        then: { text: 'Through, around, back through, and pulled tight with my teeth. It’s now the best part of the pack.', do: c => { if (fix !== 'sewing') c.take(fix); c.learn('knots', 0.05); c.lift(3); }, log: 'Mended a broken pack strap' } },
      { label: 'Carry it on one shoulder', note: 'No time lost. My back pays', then: { say: ['One shoulder does all the work and the other one watches.', 'I change sides whenever the complaining gets loud.'], do: c => c.tire(c.load > 45 ? 9 : 5) } },
    ]; } },

  { id: 'walk-boot-stone', w: 1, when: c => abroad(c) && booted(c) && c.snow < 0.05 && c.light > 0.2,
    title: 'Something in my boot', text: ['There’s a stone in my boot. It was under the toes for a while. Now it’s found the heel and seems happy.', 'A stone in my boot. From the feel of it, about the size of a cabin.'],
    choices: c => [
      { label: 'Sit down and take the boot off', min: 5, met: 1.5, pose: 'kneel', note: c.rain > 0.2 ? 'The rain can get in while I look' : c.temp < 38 ? 'Cold fingers for cold laces' : 'Laces, sock, laces again',
        then: c => ({ text: 'It’s smaller than a pea. I turn the boot over twice more, looking for the real one.', do: c => { c.lift(2); if (c.rain > 0.2) c.feet(0.15); if (c.temp < 38) c.freeze(0.08); } }) },
      { label: 'Walk on it', p: 0.4, note: 'It might find somewhere else to be',
        yes: { say: ['It’s moved in between two toes and gone quiet. We can live like this.', 'Gone. Or my foot has stopped reporting it.'] },
        no: { say: 'I’m walking like somebody with a wooden leg, and it’s all I can think about.', do: c => { c.tire(4); c.sink(4); } } },
      (c.near.spruce || c.near.birch || c.near.snag) && { label: 'Kick a tree', min: 1, met: 4, pose: 'stand', sound: 'wood', p: 0.35, note: 'It shifts the stone, or the tree',
        yes: { say: 'One good kick and it hops up beside the ankle, where there’s room for it. Science.', do: c => c.lift(3) },
        no: { text: 'The stone stays. The tree drops a whole winter’s worth of old needles and bark down my neck.', do: c => { c.sink(3); c.winded(10); } } },
    ] },

  { id: 'walk-better-camp', w: 2, when: c => abroad(c) && c.bank > 9 && c.bank < 60 && c.near.spruce && c.open < 0.7 && c.snow < 0.1 && c.light > 0.35 && c.rain < 0.2 && c.g.world.slope(c.g.p.x, c.g.p.z) < 0.25,
    title: 'A good spot', text: c => (home(c) ? ['Flat ground, spruce close by, water not far off. It’s better than where I sleep, and I wish I hadn’t seen it.', 'Level, sheltered, wood all around. I think of my own camp and the root that lives under my back.'] : ['Flat ground, spruce close by, water not far off. Somebody could sleep well here.']),
    choices: c => [
      { label: 'Lie down and try it', min: 15, met: 1.3, pose: 'crawl', p: 0.5, note: 'The ground tells you more lying down',
        yes: { text: 'No roots, no lumps, and no draft along the ground. I nearly don’t get up again.', do: c => { c.tire(-3); c.lift(3); c.learn('shelter', 0.04); c.note('camp', 'The good camp spot'); }, log: 'Tried out a place to camp and liked it' },
        no: { text: 'It’s a very shallow bowl. Water would sit here, and it has: my whole back is damp.', do: c => { c.soak(0.1); c.learn('shelter', 0.05); }, log: 'Tried out a place to camp and got a wet back' } },
      { label: 'Start a bough pile here', min: 22, met: 4, pose: 'reach', sound: 'rustle', note: 'Work done here isn’t done anywhere else',
        then: { text: 'A fair heap of boughs, waiting for me to make up my mind. They’ll keep a while. So will the doubt.', do: c => { c.wood('boughs', 3); c.tire(3); c.note('camp', 'The spot with my bough pile'); }, log: 'Left a pile of boughs at a good place to camp' } },
      { label: home(c) ? 'Stick with the camp I have' : 'Keep going', note: home(c) ? 'Moving house is a day’s work' : 'There may be a better one, or not',
        then: c => (home(c) ? { say: ['It’s a bad root, but I know where it is.', 'My firewood is over there. That settles most arguments.'], do: c => c.ease(3) } : { say: ['I keep thinking about it for longer than I’d like.', 'The next one will be better. That’s how people end up sleeping in swamps.'], do: c => c.sink(1) }) },
    ] },

  { id: 'walk-which-way', w: 1.5, when: c => abroad(c) && c.near.spruce >= 3 && c.open < 0.3 && c.bank > 25 && !trailBy(c) && c.light > 0.3,
    title: 'Which way', text: ['I’ve been thinking about bread for some time and not about where I was going. Every direction is the same spruce.', 'I turn around to check the way I came. There are several ways I could have come.'],
    choices: c => [
      { label: c.snow > 0.03 ? 'Look for my tracks' : 'Look for my own scuffs', min: 14, met: 2, pose: 'kneel', p: c.snow > 0.03 && c.falling < 0.2 ? 0.9 : 0.5, note: c.snow > 0.03 ? 'Snow keeps better notes than I do' : 'Moss springs back',
        yes: { say: ['There. A heel mark, and it’s mine. I came from behind my left shoulder.', 'Found them. I’d have sworn it was the other way.'], do: c => { c.ease(4); c.learn('hunt', 0.02); } },
        no: { text: 'I find a lot of marks. By the end most of them are from me looking for marks.', do: c => { c.scare(8); c.sink(2); }, log: 'Lost my bearings and trampled my own trail looking for it' } },
      { label: 'Climb a spruce and look', min: 16, met: 5.5, pose: 'reach', sound: 'wood', p: c.fog > 0.4 || c.falling > 0.3 ? 0.25 : 0.7, note: 'Pitch and broken twigs all the way up',
        yes: { text: 'Above the rest of them, the land goes back to having a shape. I come down sticky and well informed.', do: c => { c.ease(8); c.tear(0.06); c.tire(3); c.lift(2); }, log: 'Climbed a spruce to find out where I was' },
        no: { text: 'From up here I can see the tops of the trees I was standing under. I come down with pitch in my hair.', do: c => { c.tear(0.08); c.tire(4); c.sink(2); } } },
      { label: 'Pick a way and believe in it', min: 11, met: 3, p: 0.5, note: 'No fuss, if I’m right',
        yes: { say: ['A little way on there’s a leaning tree I remember. I knew it all along, I tell the tree.'], do: c => c.lift(3) },
        no: { text: 'After a good walk I meet some footprints. Fresh, about my size. I’ve been around in a circle.', do: c => { c.scare(10); c.tire(4); }, log: 'Walked in a circle and met my own footprints' } },
    ] },

  { id: 'walk-sun-boulder', w: 5, when: c => abroad(c) && c.near.rock && c.light > 0.7 && c.cloud < 0.5 && c.rain < 0.02 && c.fog < 0.2 && c.temp > 42 && c.snow < 0.02,
    title: 'A rock in the sun', text: ['A mossy rock with the sun on it. It has a dent in the top about the shape of me.', 'The sun has found a gap and put all of it on one rock, moss and everything.'],
    choices: c => [
      { label: 'Sit on it', min: 18, met: 1.2, pose: 'look', p: 0.65, note: 'Moss can hold a lot of water',
        yes: { text: 'Warm above and warm below. For a while there’s no list of things to do. Then there is again.', do: c => { c.lift(6); c.tire(-3); }, log: 'Sat on a warm rock and did nothing' },
        no: { text: 'Warm on top, a full sponge underneath. I stay anyway. I’m already wet, and the sun is still good.', do: c => { c.soak(0.1); c.lift(2); c.tire(-2); } } },
      booted(c) && c.g.body.feet > 0.15 && { label: 'Dry my boots on it', min: 45, met: 1.2, pose: 'look', note: 'Slow, and I’d be barefoot for all of it',
        then: { text: 'Boots on the rock, socks beside them, me hopping around the edge of the sun. They’re not dry. They’re better.', do: c => { c.feet(-Math.min(0.35, c.g.body.feet)); c.lift(2); c.sink(1); } } },
      { label: 'Peel off some of the moss', min: 7, met: 2.5, pose: 'reach', sound: 'rustle', note: 'Good stuffing, and a balder rock',
        then: { say: 'It comes away like a rug. The rock looks cold without it, and I feel a bit like a thief.', do: c => { c.give('debris'); c.sink(1); } } },
      { label: 'Keep moving', note: 'If I sit down, I’ll stay down', then: { say: ['I pat it on the way past.', 'My legs had already started sitting. I had to talk to them.'], do: c => c.tire(1) } },
    ] },
];
