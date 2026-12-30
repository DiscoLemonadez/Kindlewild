// Moments set off by wind, weather and sky, outside deep winter.
const mild = c => c.season !== 'winter' && c.snow < 0.03 && !c.falling, dry = c => c.rain < 0.05;
// Read straight from the weather and the body, because in context() the wind and `wind: out of breath` have the same name.
const wind = c => c.env.weather.wind, puff = (c, n) => { c.g.body.breath = Math.max(0, c.g.body.breath - n); };
// The nearest grown spruce, so that waiting under it really happens under it.
const spruce = c => [...c.g.world.near(c.g.p.x, c.g.p.z, 6)].filter(o => o.kind === 'spruce' && !o.gone).sort((a, b) => Math.hypot(a.x - c.g.p.x, a.z - c.g.p.z) - Math.hypot(b.x - c.g.p.x, b.z - c.g.p.z))[0];
const LIGHT = { map: 'My bark map', bark: 'A sheet of birch bark', grass: 'A wad of dry grass', curls: 'A feather stick' }, blown = c => c.any('bark', 'grass', 'curls', 'map');
// What the next hour really brings.
const rainLater = c => c.g.weather.at(c.g.t + 60).rain > 0.05;

export default [
  { id: 'snag-groans', w: 4, loud: true, when: c => mild(c) && wind(c) > 8 && c.near.snag && c.light > 0.3 && !c.roof,
    title: 'A groaning tree', text: ['The dead spruce beside me groans in the wind, all the way down to the roots.', 'Creak. Creak. The dead spruce is leaning a little more with every gust, and I’m well within its reach.'],
    choices: [
      { label: 'Stand clear until the wind drops', doing: 'Keeping an eye on the dead tree', min: 20, met: 1.4, pose: 'look', note: 'It costs me the time',
        then: c => ({ say: wind(c) > 6 ? 'Still blowing, still creaking, still standing. I can’t wait on it all day.' : 'The wind’s let go of it. It stands there as if nothing happened.', do: c => { c.ease(8); c.tire(-2); } }) },
      { label: 'Put my shoulder to it and rock it', doing: 'Rocking the dead tree', min: 4, met: 6, pose: 'reach', sound: 'wood', p: 0.45, note: 'Dry wood up there, and me underneath it',
        yes: { text: 'It stays up, but it lets go of half its dead limbs. I jump back and they land in a heap. Firewood, delivered.', do: c => { c.wood('sticks', 2); c.wood('twigs', 1); puff(c, 25); c.scare(4); }, log: 'Shook a load of firewood out of a dead spruce' },
        no: { text: 'One limb comes down, and it takes a piece of my clothes with it. The tree doesn’t move.', do: c => { c.tear(0.14); c.scare(12); puff(c, 25); }, log: 'Lost an argument with a dead spruce' } },
      { label: 'Carry on beside it', p: 0.72, note: 'It has stood this long',
        yes: { say: ['It complains, and I ignore it. We get along.', 'All talk, that tree.'] },
        no: { text: 'Crack. A limb as thick as my arm hits the ground a step away. I say a few things to it. Then I notice that it’s good dry wood.', do: c => { c.wood('sticks', 1); c.scare(26); c.sink(2); }, log: 'Had a dead limb come down a step away' } },
    ] },

  { id: 'gust-takes', w: 3, loud: true, when: c => mild(c) && dry(c) && wind(c) > 7.5 && c.light > 0.3 && !c.roof && !!blown(c),
    title: 'A gust', text: c => `A gust gets into my open pack. ${LIGHT[blown(c)]} goes up, turns over twice and sails off through the trees.`,
    choices: c => { const id = blown(c); return [
      { label: 'Run after it', doing: 'Chasing something light', min: 3, met: 6, pose: 'reach', sound: 'rustle', p: 0.6, note: 'My pack stays behind, still open',
        yes: { say: ['Got it, on the third grab. Nobody saw the first two.', 'Caught it against a trunk with my whole body.'], do: c => puff(c, 35), log: 'Ran down something the wind had taken' },
        no: { text: 'It goes over the brush and I don’t. I walk back to see what else has left without me.', do: c => { c.take(id); const more = c.any('grass', 'bark', 'curls'); if (more) c.take(more); puff(c, 35); c.sink(3); }, log: 'Chased something the wind took, and lost it' } },
      { label: 'Let it go, and hold down the rest', note: 'One thing gone, and nothing more', then: { text: 'I sit on the pack and watch it go. It flies better than I would have guessed.', do: c => c.take(id) } },
      { label: 'Dive for it through the brush', doing: 'Diving into the brush', min: 1, met: 6, pose: 'crawl', sound: 'rustle', p: 0.85, note: 'Quick, and hard on my clothes',
        yes: { say: 'I have it. The brush has some of my sleeve.', do: c => { c.tear(0.13); puff(c, 15); } },
        no: { text: 'I land where it was. It’s two trees farther on, and climbing.', do: c => { c.take(id); c.tear(0.13); c.sink(2); }, log: 'Dived into the brush after something, for nothing' } },
    ]; } },

  { id: 'squall-spruce', w: 3, when: c => mild(c) && c.rain > 0.3 && c.temp > 36 && c.light > 0.25 && !c.roof && !c.fire && !!spruce(c),
    title: 'Hard rain', text: ['The rain means it now. A few steps off stands a spruce with low, thick skirts, and the ground under it is still pale.', 'Rain down my neck. There’s a big spruce close by, and it’s hardly dripping underneath.'],
    choices: c => { const s = spruce(c), at = s && { x: s.x, z: s.z }; return [
      { label: 'Wait it out under the spruce', doing: 'Waiting under the spruce', min: 25, met: 1.2, at, reach: 1.1, pose: 'look', note: 'Drier, but I’ll stiffen up standing still',
        then: c => ({ say: c.rain > 0.1 ? 'Back against the trunk, needles in my collar. It’s still coming down out there.' : 'It’s easing off, and I’m mostly dry. Pitch all over my back, though.', do: c => { c.tire(-3); c.chill(0.12); } }) },
      { label: 'Snap off the dead twigs before they get wet', doing: 'Gathering twigs in the rain', min: 6, met: 3, at, reach: 1.1, pose: 'reach', sound: 'wood', note: 'Dry kindling now, a wet back later',
        then: { text: 'The lowest branches are dead and still dry. They snap like chalk. I keep them out of the rain by standing in it myself.', do: c => { c.give('twigs', 1, 0.1); c.soak(0.15); }, log: 'Saved some dry twigs from the rain' } },
      { label: 'Put my face up and let it rain', note: 'No time lost, and nothing kept dry', then: { say: ['Wet is wet. It tastes of nothing at all, and I needed the wash.', 'First bath in a while. Someone should tell my socks.'], do: c => { c.drink(0.05); c.lift(4); c.feet(0.45); c.damp(0.06); c.chill(0.1); } } },
    ]; } },

  { id: 'fog-closes', w: 3, when: c => mild(c) && c.fog > 0.4 && c.light > 0.3 && !c.roof,
    title: 'Fog', text: ['The fog has come right up to me. The nearest trees are grey, and the ones behind them are only a rumor.', 'White on every side. I can hear water dripping off the needles, and not much else.'],
    choices: [
      { label: 'Sit still until I can see', doing: 'Waiting in the fog', min: 45, met: 1.2, pose: 'stand', note: 'No wrong turns, and a damp, cold wait',
        then: c => ({ say: c.fog > 0.3 ? 'Still white. At least my legs have had their rest.' : 'The trees come back one at a time, and I know most of them.', do: c => { c.tire(-6); c.ease(6); c.chill(0.18); } }) },
      { label: 'Creep into it and see how close I get to things', doing: 'Creeping through the fog', min: 15, met: 2.2, pose: 'crawl', sound: 'rustle', p: 0.35, note: 'Nothing can see me either. Wet knees',
        yes: { text: 'A snort, very close, and then heavy feet going away through the brush. A moose, and neither of us had any idea.', do: c => { c.scare(18); c.learn('hunt', 0.08); c.feet(0.3); c.note('moose', 'Where I heard a moose in the fog'); }, log: 'Nearly walked into a moose in the fog' },
        no: { say: 'I stalked a stump. It never knew I was there.', do: c => c.feet(0.45) } },
      { label: 'Shout, to hear something', p: 0.5, note: 'It may answer, it may not',
        yes: { say: 'It comes back to me from somewhere, a little late. Good to hear a voice, even that one.', do: c => c.lift(5) },
        no: { say: 'The fog swallows it whole. I wish I hadn’t.', do: c => { c.sink(4); c.scare(5); } } },
    ] },

  { id: 'mosquito-calm', w: 3, loud: true, when: c => c.season === 'summer' && dry(c) && wind(c) < 2.2 && c.temp > 50 && c.light > 0.2 && !c.fire && !c.roof,
    title: 'Mosquitoes', text: ['The air has all but stopped, and every mosquito in the country has noticed. They’re in my ears.', 'No wind to speak of. A thin whine, then a thick one. I breathe in and get two of them.'],
    choices: c => [
      { label: 'Button everything up to the chin', note: 'Fewer bites, and I’ll cook in here', then: { say: 'Collar up, cuffs tight, sweat running down my back. They’re working on my eyelids now.', do: c => { c.drink(-0.25); c.tire(2); c.sink(1); } } },
      c.bank < 7 && c.bank > 0 && { label: 'Smear mud on my face and neck', doing: 'Putting on mud', min: 8, met: 2, pose: 'kneel', sound: 'water', note: 'It works until it cracks. Wet knees',
        then: { say: 'Cool, and it stinks of old leaves. They whine around it, offended.', do: c => { c.feet(0.3); c.lift(3); }, log: 'Wore a face of mud against the mosquitoes' } },
      { label: 'Make my own wind and run', doing: 'Running from mosquitoes', min: 4, met: 6.5, pose: 'reach', sound: 'rustle', p: 0.5, note: 'They’re slow, but there are a lot of them',
        yes: { say: 'Lost them, for now. Hands on my knees, laughing at nothing.', do: c => { puff(c, 45); c.tire(3); c.lift(5); } },
        no: { say: 'I outran those. These are new ones, and now I’m hot and breathing hard, which they love.', do: c => { puff(c, 45); c.tire(3); c.sink(4); } } },
      { label: 'Let them eat', note: 'It costs nothing but blood and temper', then: { say: ['Fine. Everybody has to live on something.', 'I stop slapping. That’s worse for a while, and then it isn’t.'], do: c => c.sink(6), log: 'Got eaten alive by mosquitoes' } },
    ] },

  { id: 'hot-noon', w: 4, when: c => c.season === 'summer' && dry(c) && c.temp > 69 && c.cloud < 0.45 && wind(c) < 4 && c.hour > 12 && c.hour < 16.5 && !c.roof,
    title: 'Hot', text: ['Hardly a needle moving. The whole forest smells of warm pitch, and my shirt is stuck to me.', 'The sun is as high as it goes. Even the birds have quit. It’s too hot for wool, and wool is what I have.'],
    choices: c => [
      { label: 'Lie down until it passes', doing: 'Lying low in the heat', min: 75, met: 1, pose: 'stand', note: 'A good rest, and there goes the afternoon',
        then: { say: 'I shut my eyes for a minute. The shadows have moved more than a minute.', do: c => { c.tire(-12); c.lift(3); }, log: 'Slept through the heat of the day' } },
      c.river && { label: 'Put my whole head in the stream', doing: 'Cooling my head', min: 2, met: 1.5, at: c.river, reach: 3, pose: 'kneel', sound: 'water', p: 0.7, note: 'I know I’ll end up drinking some',
        yes: { say: 'So cold it rings. I come up new.', do: c => { c.lift(8); c.drink(0.3); } },
        no: { say: 'Lovely. Then I see the slime on the stone right above where I was drinking.', do: c => { c.lift(4); c.drink(0.3); c.ill(0.4, 'water'); } } },
      { label: 'Work through it', note: 'I keep the daylight, and pay in sweat', then: { say: ['Salt in my eyes. The hours don’t come back, so I use them.', 'I’ll want this heat in January. I tell myself that twice.'], do: c => { c.drink(-0.4); c.tire(5); } } },
    ] },

  { id: 'sun-patch', w: 2, when: c => mild(c) && dry(c) && c.fog < 0.1 && (c.season === 'fall' || c.season === 'spring') && c.temp > 28 && c.temp < 56 && c.cloud > 0.3 && c.cloud < 0.7 && c.light > 0.85 && !c.roof,
    title: 'A bit of sun', text: ['The cloud opens, and one piece of sun lands exactly where I’m standing. I feel it right through the wool.', 'Sun, all of a sudden. It won’t stay. There’s more cloud behind it.'],
    choices: [
      { label: 'Stop and stand in it', doing: 'Standing in the sun', min: 12, met: 1.2, pose: 'look', note: 'Warm hands, and nothing done', then: { say: ['Face up, eyes shut, red light through the lids. That’s about all anyone needs.', 'I turn around once to do the back. Like a roast.'], do: c => { c.lift(6); c.thaw(0.2); } } },
      { label: 'Get my boots off and air my feet', doing: 'Airing my feet', min: 25, met: 1.2, pose: 'kneel', note: 'Drier socks, but the ground is cold',
        then: { say: 'Socks on a branch, toes in the light. They look like something from under a log.', do: c => { const b = c.g.body; b.feet = Math.max(0, b.feet - 0.4); c.chill(0.15); c.lift(1); } } },
      { label: 'Use the good light to look around', doing: 'Looking around in the sun', min: 8, met: 2, pose: 'look', p: 0.4, note: 'Low sun shows up a trail. I may only see trees',
        yes: { text: 'With the light coming in sideways, I can see a thin line pressed through the moss. Small feet, going the same way many times.', do: c => { c.learn('hunt', 0.06); c.note('run', 'Where I saw a run in the moss'); }, log: 'Found a small run in the moss' },
        no: { say: 'Trees, very well lit. Then the cloud shuts again, and I’ve missed the warm part.', do: c => c.sink(2) } },
    ] },

  { id: 'far-smoke', w: 2, rest: 40, when: c => c.season === 'summer' && dry(c) && c.temp > 55 && wind(c) > 1.5 && c.fog < 0.1 && c.light > 0.4 && !c.fire && !c.roof && !c.g.things.some(t => t.type === 'fire' && t.fire && t.fire.heat > 0.5),
    title: 'Smoke', text: ['Smoke on the wind, and it isn’t mine. Thin and sour, from a long way off. Somewhere the forest is burning.', 'I stop with my nose up. Wood smoke, old and far away. Lightning must have started something.'],
    choices: c => [
      c.near.spruce && { label: 'Climb a spruce and look', doing: 'Climbing a spruce', min: 15, met: 5, pose: 'reach', sound: 'wood', p: 0.55, note: 'Hard on clothes, and I may see nothing',
        yes: { text: 'A brown smear, low on the edge of the world, with a lot of wet ground between it and me. I climb down slower than I went up.', do: c => { c.ease(15); c.tear(0.08); c.tire(4); }, log: 'Climbed a spruce and saw a wildfire far away' },
        no: { text: 'More treetops, and haze that could be anything. Now I have pitch in my hair and I still don’t know.', do: c => { c.tear(0.08); c.tire(4); c.scare(7); }, log: 'Climbed a spruce to look for a wildfire, and saw only trees' } },
      { label: 'Pack so that I could leave in a hurry', doing: 'Packing for a quick start', min: 20, met: 2, pose: 'kneel', sound: 'rustle', note: 'I’d sleep better. It’s probably for nothing',
        then: { say: 'Everything tied down, water first, stream beds in mind. Now it won’t come, of course.', do: c => { c.ease(10); c.tire(1); } } },
      { label: 'Leave it to the wind', note: 'No time spent, and something to think about', then: { say: ['It’s a big country. It can burn over there without me.', 'I go on. I also keep sniffing, every few minutes, like a dog.'], do: c => c.scare(9), log: 'Smelled a wildfire a long way off' } },
    ] },

  { id: 'leaves-let-go', w: 4, rest: 200, when: c => c.season === 'fall' && c.leaves > 0.06 && c.leaves < 0.65 && c.near.birch && dry(c) && wind(c) < 6 && c.snow < 0.01 && !c.falling && c.light > 0.4 && !c.roof,
    title: 'Leaves coming down', text: ['The birch lets go. No reason that I can see. The leaves come down all together, ticking against each other like small rain.', 'Yellow, everywhere, all at once. The birch has decided that today is the day.'],
    choices: [
      { label: 'Stand under it', doing: 'Standing in the leaves', min: 5, met: 1.2, pose: 'look', p: 0.6, note: 'It could cheer me up. It could do the opposite',
        yes: { say: 'One lands on my sleeve and stays. I let it ride.', do: c => c.lift(8), log: 'Stood under a birch while it dropped its leaves' },
        no: { say: 'Pretty. Then I can see the sky through the branches, and I know what comes next.', do: c => c.sink(5), log: 'Watched the summer come down off a birch' } },
      { label: 'Rake them up while they’re dry', doing: 'Raking up leaves', min: 14, met: 4, pose: 'kneel', sound: 'rustle', note: 'Good stuffing, and a bulky load',
        then: { text: 'A great armful of them, light as nothing until I have a lot of nothing. I smell like a compost heap, a warm one.', do: c => { c.give('debris', 1, 0.15); c.tire(2); }, log: 'Raked up birch leaves for stuffing' } },
      { label: 'Look for what they were hiding', doing: 'Searching the bare branches', min: 10, met: 3, pose: 'reach', sound: 'rustle', p: 0.4, note: 'There may be an old nest in there',
        yes: { text: 'A bird’s nest in a low fork, empty since summer. All fine dry grass, woven better than I could. It’ll light with one spark. Sorry, bird.', do: c => { c.give('grass', 1, 0.08); c.sink(1); }, log: 'Took an old nest for tinder' },
        no: { say: 'They were hiding branches. My neck hurts.', do: c => c.tire(1) } },
    ] },

  { id: 'dew-brush', w: 2, when: c => mild(c) && dry(c) && c.hour > 5 && c.hour < 9.5 && c.leaves > 0.3 && wind(c) < 3 && c.cloud < 0.5 && c.fog < 0.2 && c.temp > 35 && c.temp < 62 && c.light > 0.4 && !c.roof && c.trail < 0.4 && (c.g.season.frost || 0) < 0.1,
    title: 'Heavy dew', text: ['A wet morning, with no rain in it. Every leaf from here on is loaded, and it’s all at the height of my knees.', 'The brush is grey with dew. It might as well be a stream, only standing up.'],
    choices: c => [
      { label: 'Just push through', note: 'Quick, and I’ll squelch all morning', then: { say: ['Soaked to the thigh inside a minute. I’ve been drier in rivers.', 'Squelch. Squelch. Good morning to you too.'], do: c => { c.feet(0.8); c.sink(1); } } },
      { label: 'Carry my boots and trousers, and go bare', doing: 'Going through the dew barelegged', min: 8, met: 3, pose: 'reach', sound: 'rustle', note: 'Dry clothes afterwards. Very cold legs now',
        then: { say: 'Blue knees, dry socks. I’m glad this is a lonely country.', do: c => { c.chill(0.35); c.lift(3); }, log: 'Walked through the dew with no trousers on' } },
      { label: 'Knock it down ahead of me with a stick', doing: 'Beating the dew off the brush', min: 14, met: 4.5, pose: 'chop', sound: 'rustle', note: 'Slow, tiring and loud',
        then: { say: 'Whack, step, whack, step. Damp to the ankle, and everything with ears knows I’m up.', do: c => { c.feet(0.25); c.tire(3); c.g.emit('noise'); } } },
      c.thirsty && { label: 'Mop it up with my sleeve and drink it', doing: 'Mopping up dew', min: 18, met: 2, pose: 'kneel', sound: 'rustle', note: 'Clean water, a mouthful at a time. Cold hands',
        then: { say: 'Mop, wring, suck. It tastes of leaves and old shirt, and I want more.', do: c => { c.drink(0.3); c.freeze(0.12); c.feet(0.35); }, log: 'Drank dew out of a sleeve' } },
    ] },

  { id: 'far-thunder', w: 4, loud: true, when: c => (c.season === 'summer' || c.season === 'spring') && c.rain > 0.1 && c.temp > 50 && c.light > 0.2,
    title: 'Thunder', text: ['Under the noise of the rain, something long and low. Thunder, a good way off. I feel it more than I hear it.', 'Thunder. Far away, like somebody moving furniture in another house.'],
    choices: c => [
      { label: 'Stand still and listen where it’s going', doing: 'Listening to the thunder', min: 10, met: 1.2, pose: 'look', note: c.roof ? 'I’ll know more. It takes a while' : 'I’ll know more, and be wetter',
        then: c => ({ say: rainLater(c) ? 'It’s in no hurry, and neither is the rain. I should plan on being wet for a while yet.' : 'Each one is a little fainter. I think the rain will go with it before long.', do: c => { c.ease(4); if (!c.roof) c.damp(0.04); } }) },
      !c.roof && { label: 'Crouch somewhere low, away from the tall trees', doing: 'Crouching low', min: 25, met: 1.3, pose: 'kneel', note: 'Safe is a puddle, as it turns out',
        then: { say: 'Low ground is where the water goes. I knew that. My boots know it now too.', do: c => { c.feet(0.7); c.ease(10); c.chill(0.1); }, log: 'Sat out some thunder in a puddle' } },
      { label: 'Carry on, and count between them', note: 'No time lost. My shoulders will be up around my ears', then: c => ({ say: ['I count, and lose count, and start again. It’s far. It’s probably far.', !c.roof && 'Every rumble, I look at the tallest tree. Then I look at how close I am to it.'].filter(Boolean), do: c => c.scare(12) }) },
    ] },

  { id: 'white-frost', w: 5, rest: 60, when: c => c.season === 'fall' && c.snow < 0.01 && !c.falling && dry(c) && (c.g.season.frost || 0) > 0.2 && c.hour > 4 && c.hour < 11 && c.light > 0.3 && !c.roof,
    title: 'Frost', text: ['White, all of it. Every blade and twig has an edge on it this morning, and the moss crunches. Fall is done being polite.', 'Frost. The ground looks salted, and my breath hangs around as if it had nowhere to be.'],
    choices: c => [
      { label: 'Look for footprints before it melts', doing: 'Looking for prints in the frost', min: 14, met: 2.4, pose: 'look', p: () => 0.38 + c.skill('hunt') * 0.03, note: 'Frost tells on everyone. My feet will freeze',
        yes: { text: 'A dark line of prints across the white. A hare, not long ago, and it knew where it was going. Now so do I.', do: c => { c.learn('hunt', 0.08); c.feet(0.15); c.note('hare', 'Where I saw hare prints in the frost'); }, log: 'Found hare prints in the frost' },
        no: { say: 'One set of prints, very clear. Big, clumsy, and mine.', do: c => { c.feet(0.15); c.chill(0.1); } } },
      c.hips && c.bank > 0 && c.bank < 12 && { label: 'See if the frost has sweetened the rose hips', doing: 'Picking frosted rose hips', min: 10, met: 2, pose: 'reach', sound: 'rustle', note: 'A handful of food for a handful of cold fingers',
        then: { text: 'Soft now, and nearly sweet. I spit seeds and pick until I can’t feel which ones are hips and which are fingers.', do: c => { c.give('hips'); c.freeze(0.25); }, log: 'Picked rose hips with the frost on them' } },
      { label: 'Go through my gear and think about winter', doing: 'Going through my gear', min: 15, met: 1.5, pose: 'kneel', sound: 'rustle', p: () => (c.has('blanket') || c.has('bag') || c.has('robe') ? 0.65 : 0.3), note: 'I may not like what I find',
        yes: { say: 'It’s not much, but every piece of it earns its weight. It might do.', do: c => { c.ease(10); c.lift(3); } },
        no: { say: 'I lay it all out. Then I lay it out again, closer together, so it looks like more.', do: c => { c.sink(4); c.scare(8); } } },
      { label: 'Stamp my feet and get on with it', note: 'Warm soon, and hungry sooner', then: { say: 'I stamp until the frost comes off the twigs. So that’s how it’s going to be.', do: c => { c.thaw(0.12); c.tire(2); c.g.body.quick = Math.max(0, c.g.body.quick - 25); }, log: 'Stamped some life into my feet on a white morning' } },
    ] },
];
