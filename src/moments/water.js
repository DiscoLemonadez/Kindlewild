// Moments at and in the water.
const yearDay = c => (c.g.t / 1440 + 226) % 365, high = c => c.g.season.high || 0, breeze = c => c.env.weather.wind, late = c => c.hour > 15 || c.hour < 2;
const beside = c => c.pool && c.bank < 4, stream = c => beside(c) && !c.pool.still;          // open water within a step or two, and running water
// Out of the water and onto dry ground, on his own side.
const ashore = (c, id, n, wet) => { const p = c.g.p, r = c.river || p, L = Math.hypot(p.x - r.x, p.z - r.z) || 1; c.g.drop(id, n, wet, undefined, p.x + (p.x - r.x) / L * 0.8, p.z + (p.z - r.z) / L * 0.8); };
// Things of his that float.
const FLOATS = { bark: 'birch bark', cord: 'cord', twigs: 'bundle of twigs', spoon: 'spoon', strips: 'willow bark', grass: 'dry grass' }, floater = c => c.any(...Object.keys(FLOATS));
export default [
  { id: 'fish-shallows', food: true, w: 5, when: c => c.pool && c.pool.left > 0.45 && c.light > 0.3 && c.rain < 0.3,
    title: 'A fish', text: ['A fish, holding still in the shallows. Long as my forearm. I could almost reach it.', 'Something silver turns in the slack water, right by the bank. It hasn’t seen me.'],
    choices: c => [
      { label: 'Jump in after it', doing: 'Going in after the fish', min: 1, met: 6, pose: 'kneel', sound: 'water', p: 0.17, note: 'I’ll be soaked either way',
        yes: { text: ['I land on it more than catch it. It’s thrashing against my chest, and I’m not letting go.'], do: c => { c.soak(0.7); c.give('fish'); c.lift(9, 'catch'); }, log: 'Jumped in the stream after a fish, and got it' },
        no: { text: ['Cold up to my neck, a handful of gravel, and no fish. It was gone before I landed.'], do: c => { c.soak(0.7); c.sink(3); }, log: 'Jumped in the stream after a fish, and missed' } },
      c.has('spear') && { label: 'Try it with the spear', min: 3, met: 2, pose: 'kneel', sound: 'water', p: () => 0.24 + c.skill('hunt') * 0.02, note: 'Aim under it',
        yes: { text: 'The point goes in behind the gills. I flip it up on the bank and sit on it.', do: c => { c.feet(0.3); c.give('fish'); c.lift(8, 'catch'); }, log: 'Speared a fish from the bank' },
        no: { say: ['It wasn’t where it looked. They never are.', 'All I speared was the stream.'], do: c => c.feet(0.3) } },
      { label: 'Leave it, and remember this pool', note: 'A net or a line would do well here', then: { say: ['Where there’s one, there are more. I’ll be back with a net.', 'Stay fat. I know where you live.'], do: c => c.note('pool', 'The pool with the big fish', c.river), log: 'Found a pool worth coming back to with a net' } },
    ] },

  { id: 'rings-at-dusk', food: true, w: 3, when: c => beside(c) && c.pool.left > 0.4 && c.low && late(c) && c.rain < 0.1 && c.falling < 0.1 && breeze(c) < 5 && c.temp > 38 && c.season !== 'winter',
    title: 'Rings', text: c => [c.season === 'fall' ? 'Rings on the water, one after the other. They’re feeding as if they know what’s coming.' : 'Rings on the water, one after the other. Everybody’s having a meal but me.', 'A small wet kiss of a sound, and a ring spreading. Then another, closer in.'],
    choices: c => [
      { label: 'Drop a stone on the next ring', doing: 'Waiting with a stone', min: 6, met: 2, pose: 'stand', sound: 'stone', p: 0.06, note: 'It ends the show for certain',
        yes: { text: 'I don’t believe it either. A grayling, belly up and dazed, and I have it before it remembers itself.', do: c => { c.feet(0.4); c.give('grayling'); c.lift(8, 'catch'); }, log: 'Knocked a grayling silly with a stone' },
        no: { say: ['A fine splash. The rings are all mine now.', 'That’s the lot of them gone to the bottom.'], do: c => c.lift(1) } },
      { label: 'Sit and watch them feed', doing: 'Watching the rings', min: 25, met: 1.2, pose: 'look', note: 'It gets cold by the water', then: { text: ['They come up in the same few places, over and over. By the time they stop I know this water better, and my backside is numb.'], do: c => { c.lift(6); c.chill(0.2); c.learn('hunt', 0.04); }, log: 'Sat by the water and watched the fish rise' } },
      { label: 'Mark the spot and use the light I have', note: 'They may not rise tomorrow', then: { say: ['Just there, off the edge of the bank. I’ll know it again.', 'Eat up. We’ll talk later.'], do: c => c.note('pool', 'The place where fish were rising', c.river) } },
    ] },

  { id: 'drowned-spruce', food: true, w: 3, when: c => stream(c) && c.pool.pool > 0.25 && c.light > 0.4 && c.rain < 0.3,
    title: 'A drowned tree', text: ['There’s a whole spruce down there under the water, branches and all. Something slides in and out of its shade.'],
    choices: [
      { label: 'Feel along under the trunk', min: 8, met: 2.5, pose: 'kneel', sound: 'water', p: 0.15, note: 'Bare arms in cold water, up to the shoulder',
        yes: { text: 'Something smooth leans against my fingers. I close them. It’s a grayling, and it’s as surprised as I am.', do: c => { c.freeze(0.3); c.give('grayling'); c.lift(7, 'catch'); }, log: 'Caught a grayling with my bare hands under a drowned tree' },
        no: { text: ['Slime, bark, more slime. Then I can’t feel what I’m feeling, so I stop.', 'It brushed my wrist on its way out. My fingers were too slow to do anything about it.'], do: c => { c.freeze(0.35); c.chill(0.1); } } },
      { label: 'Haul out what branches will break', min: 14, met: 5, pose: 'reach', sound: 'snap', note: 'Soaked wood, and there goes the hiding place', then: { text: 'A good heap of branches on the bank, running with water. It’ll burn some day. Not today.', do: c => { ashore(c, 'sticks', 3, 0.95); c.feet(0.6); c.tire(3); }, log: 'Dragged wet branches out of the stream' } },
      { label: 'Leave the fish its house', note: 'A good spot to come back to, and a bad one for a net', then: { say: ['A net would never come out of that in one piece. A line might.'], do: c => c.note('pool', 'The drowned spruce', c.river) } },
    ] },

  { id: 'driftwood', w: 5, loud: true, when: c => stream(c) && c.bank < 3 && c.light > 0.3 && (high(c) > 0.35 || c.rain > 0.45) && c.temp > 33,
    title: 'Driftwood', text: ['A raft of driftwood comes round the bend, turning slowly. There’s a long straight pole on top. It’ll pass just out of reach.'],
    choices: c => [
      { label: 'Lean out and grab the pole', min: 1, met: 5, pose: 'reach', sound: 'water', p: 0.5, note: 'If the bank gives, I go with it',
        yes: { text: 'Got it by the thin end. It nearly takes me along, then swings in to the bank like a tired horse.', do: c => { ashore(c, 'pole', 1, 0.8); ashore(c, 'sticks', 1, 0.9); c.feet(0.3); c.lift(3); }, log: 'Pulled a good pole out of the high water' },
        no: { text: 'The edge goes soft under my boot and I sit down in the stream. The pole goes by without a glance.', do: c => { c.soak(0.45); c.sink(1); }, log: 'Went after driftwood and sat down in the stream' } },
      c.has('spear') && { label: 'Hook it in with the spear', min: 1, met: 4, pose: 'reach', sound: 'wood', p: 0.65, note: 'I stay dry, but the spear might not stay mine',
        yes: { text: 'The point catches in the tangle and the whole mess turns toward me. A pole and an armful of sticks.', do: c => { ashore(c, 'pole', 1, 0.8); ashore(c, 'sticks', 2, 0.9); c.lift(4); }, log: 'Hooked driftwood out of the high water with the spear' },
        no: { text: 'The point catches, all right. Then the raft keeps going, and I can let go or go along.', do: c => { c.take('spear'); c.sink(4); }, log: 'Lost the spear to a raft of driftwood' } },
      { label: 'Stand back and let it by', note: 'Dry feet, no pole', then: { say: ['There goes half a shelter.', 'It bumps the bank once, as if to ask, and goes on.'] } },
    ] },

  { id: 'beaver-slap', w: 4, loud: true, when: c => stream(c) && c.pool.pool > 0.25 && (c.low || c.dark) && c.rain < 0.3 && c.temp > 30 && c.snow < 0.05,
    title: 'A slap', text: ['A crack on the water, like a plank dropped flat. My heart takes a moment to come back. A beaver, somewhere past the bend, telling everyone about me.'],
    choices: [
      { label: 'Keep still until it forgets me', doing: 'Keeping still', min: 22, met: 1.2, pose: 'look', p: 0.45, note: 'A cold way to pass the time',
        yes: { text: 'After a long while it starts again, out of sight. Teeth on wood, steady, like someone eating a carrot in the next room.', do: c => { c.lift(6); c.ease(8); c.chill(0.1); c.learn('hunt', 0.03); }, log: 'Listened to a beaver eat' },
        no: { text: 'It has more patience than I have, and a better coat.', do: c => c.chill(0.2) } },
      { label: 'Poke along the edge for its leftovers', min: 12, met: 2.5, pose: 'reach', sound: 'rustle', p: 0.6, note: 'Wet boots for some firewood',
        yes: { text: 'Peeled sticks, washed up in a row, white as bone and cut clean at both ends. Nicer work than mine.', do: c => { c.feet(0.6); ashore(c, 'sticks', 2, 0.4); }, log: 'Helped myself to a beaver’s leftover sticks' },
        no: { say: 'One stump, chewed to a point, and mud over my ankles.', do: c => c.feet(0.7) } },
      { label: 'Slap the water right back', min: 1, met: 3, pose: 'kneel', sound: 'water', note: 'Childish, and wet to the elbows', then: { text: ['I give it my best, flat hand. A pause. Then another slap, louder. I’ve been told.'], do: c => { c.lift(5); c.ease(5); c.freeze(0.12); c.damp(0.03); }, log: 'Had words with a beaver' } },
    ] },

  { id: 'wood-frogs', w: 5, when: c => beside(c) && yearDay(c) > 112 && yearDay(c) < 150 && c.temp > 40 && c.snow < 0.05 && breeze(c) < 7 && (c.pool.still || c.pool.pool > 0.25),
    title: 'Frogs', text: ['Quacking from the slack water, and not a duck in it. Wood frogs. They were frozen stiff under the leaves all winter, and now listen to them.'],
    choices: [
      { label: 'Sit down and hear them out', min: 20, met: 1.2, pose: 'look', note: 'The ground’s still cold', then: { text: 'It’s a terrible choir and they mean every word. I stay for longer than I meant to. The ground comes up through my trousers.', do: c => { c.lift(7); c.chill(0.2); }, log: 'Sat and listened to the frogs' } },
      { label: 'Creep up and try to see one', min: 7, met: 2.5, pose: 'crawl', sound: 'rustle', p: 0.4, note: 'It’s all bog along there',
        yes: { text: 'Brown, with a robber’s mask, and no longer than my thumb. All that noise out of that.', do: c => { c.feet(0.6); c.lift(6); }, log: 'Got a good look at a wood frog' },
        no: { text: 'They stop, all at once, as if someone shut a door. I’m left on my knees in a bog.', do: c => { c.feet(0.7); c.sink(1); } } },
      { label: 'Toss in a pebble to hush them', note: 'I can’t hear a thing behind me with this going on', then: { say: ['Quiet. I can hear the woods again. I liked it better with the frogs.', 'Now I can hear what’s behind me. Nothing is.'], do: c => { c.ease(8); c.sink(2); } } },
    ] },

  { id: 'clay-bank', w: 2, when: c => stream(c) && c.bank < 3 && c.light > 0.4 && c.snow < 0.02 && c.temp > 36 && c.rain < 0.3,
    title: 'Clay', text: ['Down where the water has been at the bank there’s a seam of blue-grey clay, smooth as butter, with gravel packed in under it.'],
    choices: [
      { label: 'Make something out of the clay', min: 25, met: 1.5, pose: 'kneel', sound: 'water', note: 'No earthly use, and cold on the fingers', then: { text: ['A bear, I think. It could be a potato with ears. I stand it on the bank to keep an eye on things.', 'I start on a cup and end up with a hare. One ear falls off. I leave it looking at the water.'], do: c => { c.lift(7, 'craft'); c.freeze(0.15); c.learn('carving', 0.02); }, log: 'Made a clay animal and left it on the bank' } },
      { label: 'Dig in the gravel for good stone', min: 18, met: 4, pose: 'kneel', sound: 'stone', p: 0.22, note: 'Mostly it’s just gravel',
        yes: { text: 'One lump that isn’t like the others. Waxy, and it rings when I knock on it. Chert.', do: c => { c.give('chert'); c.freeze(0.2); c.lift(3); }, log: 'Dug a lump of chert out of the bank' },
        no: { text: 'Grey stones, brown stones, and clay up to my elbows. One of them is round enough to be worth throwing.', do: c => { c.give('pebble'); c.freeze(0.25); c.tire(3); } } },
      { label: 'Wipe my boots and go on', note: 'The next high water may take it', then: { say: ['Someone with a kiln would be very happy here.', 'I have enough dirt on me as it is.'] } },
    ] },

  { id: 'minnows', w: 3, when: c => beside(c) && c.pool.left > 0.3 && c.light > 0.5 && c.rain < 0.1 && c.temp > 48 && breeze(c) < 7 && (c.season === 'summer' || c.season === 'fall'),
    title: 'Minnows', text: ['The slack water at the edge is full of minnows. They all turn at once, like one animal made of splinters.'],
    choices: c => [
      c.any('pot', 'barkpot', 'tin') && { label: 'Try to scoop some up', min: 10, met: 2.5, pose: 'kneel', sound: 'water', p: 0.5, note: 'A lot of dipping for a mouthful',
        yes: { text: 'A dozen or so, going round and round in there. Hardly a meal. Hardly a bite, really.', do: c => c.feet(0.3), choices: c => [
          { label: 'Swallow them as they are', note: 'Raw fish is a gamble', then: c => ({ text: 'They wriggle all the way down. I’d rather not talk about it.', do: c => { c.eat(40); c.sink(1); if (c.roll(0.3)) c.ill(0.35, 'food'); }, log: 'Swallowed a dozen live minnows' }) },
          c.fire && c.any('pot', 'tin') && { label: 'Boil them over the fire', min: 12, met: 1.4, pose: 'kneel', note: 'Takes a while, and they shrink', then: { text: 'Grey soup with eyes in it. It’s hot and it tastes of fish, and I drink every drop.', do: c => { c.eat(40); c.drink(0.3); c.lift(3, 'meal'); }, log: 'Had minnow soup' } },
          { label: 'Tip them out over the deep part', min: 5, met: 1.5, pose: 'look', sound: 'water', note: 'To see who comes', then: c => (c.pool && c.pool.left > 0.55 ? { text: 'They scatter. Then a long shadow comes up from the bottom, and there are fewer of them. So that’s who lives here.', do: c => { c.note('pool', 'The deep part with the long shadow', c.river); c.learn('hunt', 0.03); }, log: 'Fed minnows to something big' } : 'They scatter and nothing comes for them. At least somebody had a good day.') },
        ] },
        no: { say: ['I’ve caught some very clear water.', 'They part around it, and close up again behind.'], do: c => { c.feet(0.4); c.tire(1); } } },
      { label: 'Lie on my belly and watch', min: 12, met: 1.2, pose: 'crawl', note: 'The bank is wet', then: { text: 'If I keep my shadow off them they come right up to my nose. I get up with a wet front and nothing to show for it.', do: c => { c.lift(5); c.damp(0.04); c.chill(0.1); } } },
      { label: 'Step over and carry on', note: 'Nothing gained, nothing wet', then: { say: ['Come back when you’ve grown.', 'It would take a hundred of them to make a supper.'] } },
    ] },

  { id: 'duck-nest', food: true, w: 6, rest: 200, when: c => beside(c) && yearDay(c) > 138 && yearDay(c) < 172 && c.light > 0.4 && c.rain < 0.3 && c.snow < 0.02,
    title: 'A nest', text: ['A duck goes off behind me with a great fuss. Under the dead grass at my feet there’s a bowl of down, and eggs in it. Still warm.'],
    choices: [
      { label: 'Eat two and cover the rest', min: 3, met: 1.5, pose: 'kneel', sound: 'rustle', p: 0.6, note: 'No telling how far along they are',
        yes: { text: 'Raw, straight from the shell, rich as cream. I pull the down back over the others and wipe my chin.', do: c => { c.eat(150); c.lift(3, 'meal'); }, log: 'Ate two duck eggs and left the rest' },
        no: { text: 'The first is an egg. The second is mostly a duck. I get the first one down.', do: c => { c.eat(75); c.sink(4); }, log: 'Cracked a duck egg that was nearly a duck' } },
      { label: 'Take every one', min: 8, met: 1.5, pose: 'kneel', sound: 'rustle', note: 'More to eat than I’ll find all day, and nothing to come back for', then: { text: ['I eat until the bowl is empty, and don’t look too hard at a few of them. She’s calling from somewhere down the water.'], do: c => { c.eat(420); c.sink(5); c.smell(); }, log: 'Emptied a duck’s nest' } },
      { label: 'Back away before they get cold', note: 'I’ll be thinking of eggs all day', then: { say: ['She’ll be back. I walk on and think of omelettes.', 'All right, all right. I was never here.'], do: c => c.lift(3), log: 'Left a duck’s nest alone' } },
    ] },

  { id: 'brown-water', w: 5, when: c => stream(c) && c.bank < 3 && c.light > 0.25 && (high(c) > 0.35 || c.rain > 0.45) && c.temp > 33 && c.snow < 0.1,
    title: 'Brown water', text: ['All that wet has turned the stream the color of tea. Yellow foam goes round in the eddies, and I was just about to drink.'],
    choices: c => [
      { label: 'Drink it anyway', min: 1, met: 1.5, pose: 'kneel', sound: 'water', note: 'The whole forest floor has washed into it', then: c => ({ text: ['Leaves, earth, and a little something I can’t place. It’s wet, though.', 'It crunches. I drink my fill and pick a bit of moss off my tongue.'], do: c => { c.drink(0.7); if (c.roll(0.3)) c.ill(0.45, 'water'); }, log: 'Drank the stream when it ran brown' }) },
      { label: 'Dig a hole in the bank and let it seep in', doing: 'Digging a seep', min: 25, met: 4, pose: 'kneel', sound: 'stone', p: 0.6, note: 'Slow, but the ground strains it',
        yes: { text: 'The first fill is mud. I bail it out and wait. The second is nearly clear, and so cold my teeth ache.', do: c => { c.drink(0.6); c.freeze(0.1); c.tire(2); c.lift(3); }, log: 'Dug a seep beside the brown stream and drank from it' },
        no: { text: 'I dig, I bail, I wait. What comes in is as brown as what I started with, only there’s less of it.', do: c => { c.freeze(0.15); c.tire(4); c.sink(2); } } },
      { label: 'Go thirsty until it clears', note: 'My stomach will thank me, my head won’t', then: { say: ['Water everywhere, and I’m being fussy.', 'It’ll run clear again in a day or so. I’ve been thirsty before.'], do: c => { c.sink(2); c.tire(2); } } },
    ] },

  { id: 'ripe', w: 3, when: c => beside(c) && c.light > 0.6 && c.temp > 60 && c.rain < 0.05 && c.cloud < 0.6 && breeze(c) < 6 && !c.cold,
    title: 'Downwind of myself', text: ['A warm day, the water right there, and a smell I’ve been blaming on the bog. It’s me.'],
    choices: [
      { label: 'Strip off and go right under', min: 10, met: 3, pose: 'kneel', sound: 'water', note: 'Warm air, but the water never heard about it', then: { text: 'I say some things no one should hear. Then I’m on the bank in the sun, pink as a ham and more pleased with myself than I’ve been in days.', do: c => { c.lift(9, 'wash'); c.chill(0.4); c.freeze(0.1); }, log: 'Had a bath in the stream' } },
      { label: 'Wash the clothes as well, with me in them', doing: 'Washing everything at once', min: 15, met: 3.5, pose: 'kneel', sound: 'water', note: 'They’ll take the rest of the day to dry', then: { text: 'The water runs off me grey, then brown, then grey again. I squelch when I walk, but I smell of nothing at all.', do: c => { c.soak(0.4); c.lift(9, 'wash'); }, log: 'Washed my clothes without taking them off' } },
      { label: 'Stay as I am', note: 'Warm, dry, and hard to live with', then: { say: ['Nobody’s complained so far.', 'I’m used to it. The hares will have to be, too.'], do: c => c.sink(1) } },
    ] },

  { id: 'floats-off', w: 3, loud: true, when: c => stream(c) && c.bank < 2.5 && c.light > 0.25 && !!floater(c),
    title: 'Going, going', text: c => `Something slides out of my pack and lands in the stream with hardly a sound. My ${FLOATS[floater(c)] || 'things'}, already on its way.`,
    choices: c => [
      { label: 'Wade in after it', min: 2, met: 4, pose: 'reach', sound: 'water', note: 'I’ll have it back, and boots full of water', then: { text: ['Three long steps and I have it. The stream is over my boot tops by the second.'], do: c => { c.feet(1); c.chill(0.1); const s = c.g.stack(floater(c)); if (s) s.wet = Math.max(s.wet || 0, 0.6); }, log: 'Waded in after something I dropped' } },
      c.any('spear', 'pole', 'digstick') && { label: 'Fish for it with a long stick', min: 1, met: 2.5, pose: 'reach', sound: 'wood', p: 0.5, note: 'One try, and it’s round the bend',
        yes: { say: 'Pinned it against a stone. Wet, but mine.', do: c => { const s = c.g.stack(floater(c)); if (s) s.wet = Math.max(s.wet || 0, 0.6); } },
        no: { text: 'I give it a good push in the right direction. The right direction for the stream.', do: c => { c.take(floater(c)); c.sink(2); } } },
      { label: 'Wave it off', note: 'I can make or find another', then: { text: ['It goes round the bend quite gracefully. I tie the pack shut, now that it’s too late.'], do: c => { c.take(floater(c)); c.sink(1); }, log: 'Let the stream have something of mine' } },
    ] },

  { id: 'hatch', food: true, w: 4, when: c => beside(c) && !c.dark && c.light < 0.9 && late(c) && c.temp > 50 && breeze(c) < 4 && c.rain < 0.05 && yearDay(c) > 135 && yearDay(c) < 250,
    title: 'New wings', text: ['Mayflies are coming up off the water in their hundreds. They land on my sleeves, my collar, my lip. They have a day or so to live and they’re spending it on me.'],
    choices: c => [
      c.has('hooks') && { label: 'Put one on a hook and let it drift', min: 20, met: 1.6, pose: 'look', sound: 'water', p: () => (c.pool.left > 0.5 ? 0.38 : 0.2), note: 'The mosquitoes are out as well',
        yes: { text: 'It floats about as far as I can spit. Then there’s a hole in the water where it was, and a grayling on my line.', do: c => { c.give('grayling'); c.lift(6, 'catch'); }, log: 'Took a grayling on a mayfly' },
        no: { text: 'With a thousand free ones to pick from, nobody wants the one with the string on it. The mosquitoes aren’t so choosy.', do: c => c.sink(3) } },
      { label: 'Comb them off my sleeves and eat them', min: 6, met: 1.3, pose: 'stand', note: 'It’s food, in a manner of speaking', then: { text: ['Like chewing dry leaves with legs. There’s some good in them, I’m sure. I find a wing in my teeth an hour later.'], do: c => { c.eat(20); c.sink(2); }, log: 'Ate mayflies off my own sleeve' } },
      { label: 'Stand there and be landed on', min: 10, met: 1.2, pose: 'stand', note: 'The ones that bite will find me too', then: { text: 'For a while I’m the best tree on the stream. Then the first mosquito finds my neck and tells its friends.', do: c => { c.lift(5); c.tire(1); }, log: 'Stood in a cloud of mayflies' } },
      { label: 'Button up and get out of it', then: { say: ['I spit one out, and then another.', 'Enjoy your evening, all of you.'] }, note: 'Fewer bites, and the fish have it to themselves' },
    ] },
];
