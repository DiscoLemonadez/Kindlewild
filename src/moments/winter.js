// Moments that belong to snow, ice and hard cold, and to the edges of winter.
const out = c => !c.roof, wind = c => c.env.weather.wind;      // c.wind is the doing that takes his breath, not the weather
export default [
  { id: 'ice-booms', w: 3, loud: true, when: c => c.ice > 0.08 && c.bank > 0 && c.bank < 12 && c.temp < 20,
    title: 'The ice', hear: 'ice', text: ['The ice lets out a long low boom that starts beside me and ends somewhere round the bend.', 'A crack runs through the ice from one end of the stream to the other. I feel it in my boots.'],
    choices: [
      { label: 'Go out and stamp on it', min: 3, met: 3, pose: 'look', sound: 'wood', p: 0.65, note: 'I’d know if it holds. So would my socks',
        yes: { text: 'It holds. The noise is only the cold making it thicker. I walk back slower than I need to, for the look of it.', do: c => { c.ease(8); c.lift(3); c.tire(1); }, log: 'Stamped on the booming ice, and it held' },
        no: { text: 'It holds, but water wells up through the crack and over my boots. I leave with less dignity than I came.', do: c => { c.feet(0.4); c.scare(4); }, log: 'Stamped on the booming ice and got wet boots for it' } },
      { label: 'Stand and listen to it', min: 10, met: 1.2, pose: 'stand', note: 'It’s a cold place to stand',
        then: { text: ['It groans, thinks about it, and answers itself from further down. Best conversation I’ve had this week.', 'It twangs like a wire, then growls. After a while I stop flinching. I also stop feeling my toes.'], do: c => { c.lift(5); c.chill(0.15); }, log: 'Listened to the ice for a while' } },
      { label: 'Get away from the bank', note: 'No use to anyone, but quick', then: { say: ['I know it’s only the cold. My legs don’t.', 'It can do that without me.'], do: c => c.scare(3) } },
    ] },

  { id: 'overflow', w: 4, when: c => c.ice > 0.08 && c.snow > 0.1 && c.bank > 0 && c.bank < 4 && c.temp < 20 && c.light > 0.25,
    title: 'Water on the ice', text: 'Steam off the snow at the edge of the stream. I try it with one foot and it comes up grey with slush. Water has pushed up over the ice and hidden there.',
    choices: [
      { label: 'Roll the boot in dry snow', min: 4, met: 2, pose: 'kneel', sound: 'rustle', note: 'Powder soaks up water. My fingers will hate it',
        then: { text: 'The powder drinks it up and I knock it off in grey crumbs, again and again. The boot is nearly dry. My hands are somebody else’s.', do: c => { c.feet(0.05); c.freeze(0.2); }, log: 'Got a wet boot dry by rolling it in the snow' } },
      { label: 'Drink, now that I’m wet anyway', min: 3, met: 1.6, pose: 'kneel', sound: 'water', note: 'Water without chopping or melting. Not boiled, and the boot stays wet',
        then: { text: 'I scoop a hole and let it clear. So cold it has no taste, only edges.', do: c => { c.drink(0.5); c.feet(0.35); c.chill(0.1); c.ill(0.08, 'water'); }, log: 'Drank from water lying on top of the ice' } },
      { label: 'Let it freeze and carry on', note: 'No time lost. Some of it is already inside', then: { say: ['It sets into a shell. Half boot, half bucket.', 'One foot clanks now.'], do: c => c.feet(0.25) } },
    ] },

  { id: 'spruce-lets-go', w: 2, loud: true, when: c => out(c) && c.near.spruce > 0 && c.snow > 0.15 && c.trees > 0.25 && (wind(c) > 5 || c.temp > 22),
    title: 'Snow down my neck', text: ['The spruce above me lets go of everything it’s been holding since the last storm. A good share goes down my neck.', 'A soft thump, and I’m white. The branch swings back up, much relieved.'],
    choices: [
      { label: 'Strip off and shake it all out', min: 4, met: 2.5, pose: 'reach', sound: 'rustle', note: 'Bitter now, dry later',
        then: { text: 'I stand there in very little, flapping my clothes at a tree. Then back into them, cold and dry.', do: c => c.chill(0.2) } },
      { label: 'Shake down the rest and look under it', min: 6, met: 4, pose: 'reach', sound: 'wood', p: 0.6, note: 'Dry dead twigs grow low on a spruce. More snow first',
        yes: { text: 'A second helping, down the same neck. But the low twigs come out from under it brown and brittle, and they snap clean.', do: c => { c.give('twigs'); c.chill(0.12); c.damp(0.05); }, log: 'Shook the snow off a spruce and got dry twigs from under it' },
        no: { text: 'A second helping, down the same neck. All the twigs under it are green and bend like string.', do: c => { c.chill(0.12); c.damp(0.05); c.sink(2); } } },
      { label: 'Hunch up and carry on', note: 'It’ll melt on its way down', then: { say: ['There it goes. All the way to the belt.', 'It’s finding places I’d forgotten about.'], do: c => { c.chill(0.08); c.damp(0.04); c.sink(1); } } },
    ] },

  { id: 'snow-roost', food: true, w: 4, when: c => out(c) && c.snow > 0.22 && c.light > 0.3 && c.bank > 4 && c.temp < 25,
    title: 'A hole in the snow', text: 'A hole in the snow, about as wide as two hands, and no tracks going to it. Grouse dive in and sleep under there. It may still be home.',
    choices: c => [
      { label: 'Throw myself on it', min: 1, met: 6, pose: 'kneel', sound: 'rustle', p: () => 0.12 + c.skill('hunt') * 0.015, note: 'I’ll be wearing a lot of snow either way',
        yes: { text: 'Something goes mad under my chest. I hang on until it stops, and lie there a moment, both of us surprised.', do: c => { c.give('grouse'); c.lift(8, 'catch'); c.chill(0.1); }, log: 'Fell on a grouse asleep under the snow' },
        no: { text: ['The snow blows open an arm’s length to the left and a grouse leaves through it. I’ve caught the hole.', 'Nobody home. Just droppings, and now me.'], do: c => { c.chill(0.15); c.damp(0.04); c.sink(2); }, log: 'Threw myself on a snow hole and caught nothing' } },
      { label: 'Walk round it and read the snow', min: 4, met: 2, pose: 'look', note: 'I’d learn something. If it’s in there, it’ll hear me',
        then: [{ text: 'A second hole further on, with a wing mark each side of it. It left this morning. In by one door, out by another.', do: c => c.learn('hunt', 0.06), log: 'Learned how a grouse comes and goes under the snow' },
          { text: 'The snow explodes by my knee and a grouse is gone through the trees. My heart follows it part of the way.', do: c => { c.scare(6); c.learn('hunt', 0.04); }, log: 'Had a grouse burst out of the snow at my feet' }] },
      { label: 'Leave it, and remember the place', note: 'They like the same soft snow. Or it’s gone for good', then: { say: ['Sleep well. I’ll be by.', 'Good bed. I might be back about it.'], do: c => c.note('grouse', 'Where a grouse slept in the snow'), log: 'Found where a grouse sleeps under the snow' } },
    ] },

  { id: 'trees-crack', w: 3, loud: true, when: c => c.temp < 0 && c.trees > 0.15 && wind(c) < 6,
    title: 'A shot in the trees', hear: 'tree', text: ['A crack like a rifle, close by. No rifle. That was a tree splitting in the cold.', 'Bang. I’m halfway behind a trunk before I work out that it was another trunk that did it.'],
    choices: c => [
      c.light > 0.3 && { label: 'Go and find which one', min: 12, met: 3, pose: 'look', p: 0.5, note: 'A walk in the cold to look at a tree',
        yes: { text: 'A pale seam up the trunk, longer than I am and just wide enough for a thumbnail. Wood this frozen will split for me too. Worth knowing.', do: c => { c.lift(4); c.learn('axe', 0.05); c.chill(0.1); }, log: 'Found the tree that the cold had split' },
        no: { text: 'They all look innocent. I go from trunk to trunk like a policeman until my face stops working.', do: c => { c.chill(0.12); c.tire(2); } } },
      { label: 'Swing my arms until I’m warm', min: 6, met: 6, pose: 'reach', note: 'If trees can’t take it, I should do something. It burns food',
        then: { text: 'I flap and stamp until my fingers burn. It works. So does my stomach, now.', do: c => { c.thaw(0.3); c.tire(3); } } },
      { label: 'Let it bang', note: 'Nothing to pay but nerves', then: { say: ['One more like that and I’ll answer.', 'Fine. I’m awake.'], do: c => c.scare(4) } },
    ] },

  { id: 'vole-stitches', w: 2, when: c => out(c) && c.snow > 0.05 && c.light > 0.35 && c.falling < 0.1 && wind(c) < 7 && (c.near.log || c.near.snag),
    title: 'Tiny tracks', text: 'A line of stitches across the snow, each one no bigger than a pea. A vole went over here, in a hurry, and down a hole by the dead wood.',
    choices: [
      { label: 'Dig for its nest', min: 8, met: 3.5, pose: 'kneel', sound: 'rustle', p: 0.55, note: 'They sleep in balls of dry grass. Cold on the hands',
        yes: { text: 'A ball of grass, chewed soft and dry as paper. Still warm in the middle. The owner is under the log, saying what it thinks of me.', do: c => { c.give('grass'); c.freeze(0.12); c.sink(2); }, log: 'Took a vole’s nest for tinder' },
        no: { text: 'The hole forks, and forks again, and then I’m only somebody digging in the snow with bare hands.', do: c => { c.freeze(0.15); c.tire(1); } } },
      { label: 'See where it came from', min: 6, met: 2, pose: 'look', note: 'It may be a short story',
        then: [{ text: 'Out of one hole, twice round a grass stem, and into the next. A whole expedition, no longer than my bed. I feel well travelled.', do: c => { c.lift(4); c.chill(0.05); }, log: 'Followed a vole’s tracks from door to door' },
          { text: 'Halfway back there’s another trail that just stops, with the print of a wing on each side. I look up. So would you.', do: c => { c.sink(1); c.learn('hunt', 0.05); }, log: 'Found where an owl had taken a vole off the snow' }] },
      { label: 'Step over it', note: 'Something that small will still find my food', then: { say: ['After you.', 'Mind the owls.'], do: c => c.lift(1) } },
    ] },

  { id: 'frozen-beard', w: 3, when: c => c.g.who.beard && out(c) && c.temp < 0 && !c.sitting,
    title: 'Stuck to myself', text: 'I turn my head and my collar comes along. My breath has frozen my beard to it.',
    choices: c => [
      { label: 'Tear it loose', note: 'Quick. Some of the beard will stay behind', then: { say: ['That’s going to leave a gap.', 'My collar has a beard now.'], do: c => c.sink(3) } },
      c.edge && { label: 'Cut it free', min: 3, met: 1.6, pose: 'reach', sound: 'carve', note: 'No mirror, bare hands',
        then: { text: 'I saw away by feel. A lump of ice and whiskers drops in the snow. Lighter, lopsided, and cold where I used to be warm.', do: c => { c.freeze(0.12); c.chill(0.06); c.lift(2); c.dull(0.02); }, log: 'Cut off a piece of beard that had frozen to my collar' } },
      { label: 'Breathe down my collar until it melts', min: 9, met: 1.3, pose: 'stand', note: 'I keep the beard, and get a wet neck',
        then: { text: 'It gives in one hair at a time. Now I have a whole beard and a wet collar, which is how it started.', do: c => c.chill(0.12) } },
      { label: 'Leave it on', note: 'It does keep the wind out', then: { say: ['I’ll just face forward for a while.', 'Fewer decisions this way. I go where my collar goes.'], do: c => c.tire(2) } },
    ] },

  { id: 'diamond-dust', w: 5, when: c => out(c) && c.temp < 0 && c.cloud < 0.45 && wind(c) < 3 && c.falling < 0.05 && c.fog < 0.3 && c.light > 0.4,
    title: 'Glitter', text: 'The air is full of glitter, falling out of a sky with nothing in it to fall from. The sun shines through it and warms nothing at all.',
    choices: c => [
      { label: 'Stand in it', min: 12, met: 1.2, pose: 'stand', note: 'Pretty, and very cold',
        then: { text: 'It turns over as it comes down, each speck lit once and then gone. I stay until I can’t feel my nose. Nobody will ever believe it was worth a nose.', do: c => { c.lift(8); c.chill(0.2); }, log: 'Stood in falling ice dust until my nose went numb' } },
      c.near.spruce > 0 && { label: 'Break boughs for a warmer bed', min: 8, met: 4, pose: 'reach', sound: 'wood', note: 'A sky this clear means a hard night. Rough on the fingers',
        then: { text: 'Frozen boughs snap off like glass. I get an armful, and glitter in my eyelashes, and never really look up.', do: c => { c.give('boughs'); c.freeze(0.1); c.tire(2); } } },
      { label: 'Keep my head down', note: 'It’s cold enough without stopping', then: { say: ['Very nice. Now do heat.', 'I’ll look at it some other time. That’s what I always say.'], do: c => c.sink(1) } },
    ] },

  { id: 'snow-glare', w: 5, when: c => out(c) && c.snow > 0.08 && c.cloud < 0.45 && c.light > 0.8 && c.open > 0.4 && c.fog < 0.2 && c.falling < 0.05,
    title: 'Too much light', text: 'The sun comes at me twice, once from the sky and once off the snow. My eyes are running and there’s sand in them that isn’t there.',
    choices: c => [
      c.has('bark') && c.edge && { label: 'Cut slits in some bark and wear it', min: 14, met: 1.6, pose: 'craft', sound: 'carve', note: 'Costs a piece of good tinder',
        then: { text: 'Two thin slits and the world goes quiet. I can see straight ahead and nothing else. I must look like a bad owl.', do: c => { c.take('bark'); c.learn('carving', 0.05); c.lift(4); }, log: 'Made snow goggles out of birch bark' } },
      c.has('charcoal') && { label: 'Black my cheeks with charcoal', min: 2, met: 1.4, pose: 'reach', note: 'Helps a little',
        then: { text: 'It takes the edge off. The rest of it I still have to squint at, now with a dirty face.', do: c => { c.take('charcoal'); c.tire(1); } } },
      { label: 'Sit with my eyes shut for a while', min: 35, met: 1.2, pose: 'kneel', note: 'Good daylight gone',
        then: { text: 'Red, then orange, then a slow dark. When I open them the snow is only snow again, and the shadows have moved.', do: c => { c.tire(-4); c.chill(0.1); } } },
      { label: 'Squint and get on with it', note: 'I’ll have a headache to show for it', then: { say: ['Everything’s pink. That can’t be right.', 'I’ll do it by feel.'], do: c => { c.tire(4); c.sink(3); } } },
    ] },

  { id: 'thaw-day', w: 4, when: c => out(c) && c.snow > 0.05 && (c.temp > 35 || (c.temp > 27 && c.cloud < 0.45 && c.light > 0.9)) && c.rain < 0.1 && c.light > 0.4 && c.near.spruce > 0 && c.season !== 'fall' && !c.g.body.off.jacket,
    title: 'Dripping', text: c => (c.temp > 35 ? ['Everything drips. The snow has gone heavy as wet sand, and under the spruce there’s a dark ring of bare ground. It smells of dirt again.', 'Water is ticking off every branch. The snow sags, and the ground is showing around the spruce.'] : 'The sun has some weight in it today. It’s melting the snow off the branches, and there’s a ring of bare ground around the spruce.'),
    choices: [
      { label: 'Search the bare ground under the spruce', min: 12, met: 2.5, pose: 'kneel', sound: 'rustle', p: 0.4, note: 'Cranberries keep under snow. Wet knees, wet boots',
        yes: { text: 'A handful, dark and soft and sweeter than a cranberry has any right to be. The slush got into my boots while I was busy being pleased.', do: c => { c.give('cranberries'); c.feet(0.3); c.lift(3); }, log: 'Found old cranberries where the snow had melted' },
        no: { text: 'Needles, a cone taken apart by a squirrel, and slush up to my ankles.', do: c => { c.feet(0.3); c.sink(1); } } },
      { label: 'Open my jacket and do nothing', min: 25, met: 1.2, pose: 'stand', note: 'An idle half hour under a dripping tree',
        then: { text: 'I’d forgotten my shoulders could come down from my ears. By the time I button up again I’ve been dripped on all over.', do: c => { c.lift(6); c.tire(-3); c.damp(0.08); }, log: 'Stood about in the thaw with my jacket open' } },
      { label: 'Catch the drips and drink', min: 8, met: 1.4, pose: 'reach', sound: 'water', note: 'No fire needed. Slow, and it runs up my sleeves',
        then: { text: 'It tastes of spruce and a little of squirrel. Half goes in me, half goes down to my elbows.', do: c => { c.drink(0.3); c.chill(0.08); } } },
    ] },

  { id: 'browsed-willow', food: true, w: 3, when: c => out(c) && c.near.willow > 0 && c.snow > 0.12 && c.light > 0.3,
    title: 'Pruned willow', text: 'Every shoot on this willow is bitten off on a slant, all at one height. A hare did it, standing on the snow. Each storm lifts it to a new shelf.',
    choices: c => [
      { label: 'Hide close by with a stick to throw', min: 45, met: 1.3, pose: 'kneel', p: () => 0.07 + c.skill('hunt') * 0.015, note: 'Long and cold, and hares hear everything',
        yes: { text: 'A piece of the snow gets up and starts eating. I throw before I can think about it, which is the only way I ever hit anything.', do: c => { c.give('hare'); c.chill(0.25); c.lift(8, 'catch'); }, log: 'Waited by a browsed willow and got a hare' },
        no: { text: ['Nothing comes. I get up in stages, like a folding chair.', 'Two ears, far back in the brush. They turn my way, and then there are none.'], do: c => { c.chill(0.25); c.learn('hunt', 0.04); }, log: 'Waited for a hare that had better things to do' } },
      { label: 'Gather the shoots it couldn’t reach', min: 7, met: 2.5, pose: 'reach', sound: 'snap', note: 'Good for weaving. It’s also what keeps the hare coming here',
        then: { text: 'Long, straight and bendy, even in the cold. I’ve cleared the table, though. It’ll eat somewhere else now.', do: c => { c.give('withes'); c.freeze(0.08); } } },
      { label: 'Remember it for a snare', note: 'Nothing in hand today', then: { say: ['Same table every night. That’s a bad habit, for a hare.', 'It’ll be back. The question is whether I will.'], do: c => c.note('hare', 'The willow the hare eats from'), log: 'Found a willow that a hare keeps coming back to' } },
    ] },

  { id: 'boots-like-boards', w: 4, when: c => c.temp < 12 && c.hour > 4.5 && c.hour < 10 && c.camp && !c.g.body.off.boots && c.g.body.feet < 0.3,
    title: 'Frozen boots', text: 'Yesterday’s sweat froze in my boots overnight. I’ve got them on, but they don’t bend. I walk like something carved.',
    choices: c => [
      c.fire && { label: 'Hold them to the fire, not too near', min: 18, met: 1.3, pose: 'kneel', note: 'Leather cracks if I hurry it. There goes the early morning',
        then: { text: 'They steam, then sag, then smell. By the time they bend the day has got ahead of me, and the fire is down.', do: c => { c.feet(-0.2); c.lift(3); c.burn(0.75); }, log: 'Thawed my boots by the fire before doing anything else' } },
      { label: 'Stamp until they give', min: 5, met: 5, pose: 'stand', sound: 'wood', note: 'Warm work. The ice melts into my socks',
        then: { text: 'Round and round in my own tracks, knees up, like a very small parade. They bend. They’re also wet.', do: c => { c.feet(0.25); c.tire(3); c.thaw(0.1); } } },
      { label: 'Take them off and warm them against my belly', min: 14, met: 1.3, pose: 'kneel', note: 'They get soft. I get cold',
        then: { text: 'Two frozen boots against my ribs. They take all the heat I’d saved up in the night, and give nothing back but the smell.', do: c => { c.feet(-0.05); c.chill(0.25); } } },
      { label: 'Clump about in them as they are', note: 'Dry at least, and slow', then: { say: ['Left. Right. Like moving furniture.', 'If I fall over I’ll stay the same shape.'], do: c => { c.tire(4); c.sink(1); } } },
    ] },
];
