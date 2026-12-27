// Moments that begin with something he hears and can't see.
const date = c => ((c.g.t / 1440) + 226) % 365;                 // day of the year, 0 is January 1
const blow = c => c.env.weather.wind;                          // metres a second. c.wind is also the word for losing his breath, so neither is taken from there
const puff = (c, n) => { const b = c.g.body; b.breath = Math.max(0, b.breath - n); };
const out = c => !c.roof && !c.dark;                            // out under the sky, with light to see by
const still = c => blow(c) < 7 && c.rain < 0.3;                  // quiet enough to hear something far away
export default [
  { id: 'wolves-far-off', w: 4, loud: true, when: c => out(c) && c.low && c.hour > 12 && still(c),
    title: 'Wolves', hear: 'wolves', text: ['One long howl, a good way off. Then another joins in lower, and then I lose count.', 'Wolves, somewhere past the next ridge. It starts with one, and then the whole choir comes in.'],
    choices: c => [
      { label: 'Howl back', min: 3, met: 2, pose: 'stand', p: 0.45, note: 'Then they know I’m here too',
        yes: { hear: 'wolves', text: ['Quiet. Then every one of them answers, and it goes right through my ribs. Best talk I’ve had in days. I do wish they sounded farther off.'], do: c => { c.lift(9); c.scare(12); }, log: 'Howled at the wolves, and they howled back' },
        no: { hear: 'quiet', text: ['They stop dead. All of them, at once. I’ve ended the concert, and now I stand here listening to nothing.'], do: c => { c.sink(2); c.scare(5); }, log: 'Howled at the wolves and shut them up' } },
      { label: 'Stand and listen to the end', min: 14, met: 1.2, pose: 'look', note: 'The light’s going, and I’ll get cold standing', then: { text: ['It fades out one voice at a time. I’ve used up good light on it, and my hands have gone stiff. I’d do it again.'], do: c => { c.lift(6); c.freeze(0.06); }, log: 'Stood and listened to wolves until they were done' } },
      { label: 'Carry on, and talk to myself', note: 'Less to hear that way', then: { say: ['Right. Where was I. Not over there with them, that’s where.', 'They have their evening and I have mine.'], do: c => { c.ease(4); c.sink(1); } } },
    ] },

  { id: 'huff-in-willows', w: 4, loud: true, when: c => out(c) && c.near.willow && c.snow < 0.03 && ['spring', 'summer', 'fall'].includes(c.season) && c.temp > 32,
    title: 'Something heavy', text: ['A huff from the willows, like a man blowing out a candle. Then a branch breaks, and not a small one. That’s a bear.', 'Something breathes out hard in the willows. Too low for a moose, and it pops its teeth. Bear.'],
    choices: c => [
      { label: 'Talk low and back out of here', min: 6, met: 3, pose: 'stand', note: 'Slow, and backwards through the brush', then: { text: ['I tell it about my day and walk backwards. A dead branch gets hold of my jacket and I let it have the piece. Nothing follows.'], do: c => { c.tear(0.08); c.scare(5); }, log: 'Backed away from a bear I never saw' } },
      { label: 'Stand tall and get loud', min: 2, met: 3, pose: 'stand', p: 0.7, note: 'It’ll go, or it’ll argue',
        yes: { text: ['I shout everything I can think of. The willows thrash, and the noise goes off uphill like a runaway cart. My knees take a while longer.'], do: c => { c.lift(7); c.scare(6); puff(c, 15); }, log: 'Shouted a bear out of the willows' },
        no: { text: ['It huffs back, louder, and slaps the ground. I find I have nothing to add. I leave it the willows, and go around the long way.'], do: c => { c.scare(22); c.tire(3); c.sink(3); }, log: 'Lost an argument with a bear in the willows' } },
      { label: 'Keep quiet until it’s done, then look', doing: 'Waiting for the bear to leave', min: 35, met: 1.3, pose: 'kneel', p: 0.5, note: 'It’s busy with something in there',
        yes: { text: ['When it’s been quiet a good while I go in. It has torn a rotten log to splinters and left in the middle of dinner. There are grubs all over.'], do: c => { c.give('grubs', 4); c.scare(8); }, log: 'Waited out a bear and took over its rotten log' },
        no: { text: ['A long time crouching with my heart in my ears. All it left me is a big wet heap and a smell.'], do: c => { c.scare(10); c.tire(2); }, log: 'Waited out a bear and found only its droppings' } },
    ] },

  { id: 'ravens-over-one-spot', food: true, w: 1.2, loud: true, when: c => out(c) && c.light > 0.4 && still(c) && c.fog < 0.4,
    title: 'Ravens', text: ['Ravens, a whole crowd by the sound, croaking and quarrelling behind the trees. They keep to one spot.', 'There’s a row going on among the ravens over there. Same place for a while now. Something’s dead, or they think so.'],
    choices: c => [
      { label: 'Go and see what they’ve got', min: 22, met: 4.2, pose: 'look', p: 0.4, note: 'Whoever killed it may be near too',
        yes: { text: 'What’s left of a moose, mostly hair and ribs. Wolves had the best of it. The ravens move up one branch and tell me what they think.', do: c => c.scare(6),
          choices: [
            { label: 'Twist off a leg bone and go', min: 5, met: 4, pose: 'kneel', note: 'Marrow keeps well in there', then: { text: ['One long bone, picked clean outside and full inside. I leave without turning my back on the trees.'], do: c => c.give('legbone'), log: 'Took a leg bone from an old wolf kill' } },
            { label: 'Stay and scrape off what meat there is', min: 25, met: 3.5, pose: 'kneel', note: 'It’s been lying a while, and I’ll reek of it', then: { text: ['Dark scraps from between the ribs. The outside smells wrong, the inside less so. So do I now.'], do: c => { c.give('meat'); c.give('sinew'); c.smell(); c.ill(0.12); c.scare(6); }, log: 'Scraped meat off an old wolf kill' } },
            { label: 'Leave it to them', note: 'Somebody already owns it', then: { say: 'I touch nothing. A clean smell on me is worth something too.', do: c => c.ease(3), log: 'Found an old wolf kill and left it alone' } },
          ] },
        no: { text: ['It’s nothing. Or it’s politics. A dozen of them shouting at each other in a dead tree, and not a scrap under it.', 'A tuft of hare fur and one drop of blood. All that noise over a meal for one, and I’m late.'], do: c => { c.tire(3); c.sink(2); }, log: 'Followed the ravens to nothing at all' } },
      { label: 'Remember where I heard them', note: 'It’ll be picked over by then', then: { say: 'If it’s big, there’ll be bones tomorrow. If it’s small, I’ve saved my legs.', do: c => c.note('ravens', 'Where I heard the ravens') } },
      { label: 'Croak at them', note: 'They’ll hold it against me', then: { say: ['Silence. Then one of them does me, and does it better.', 'They stop, talk it over, and carry on without me.'], do: c => c.lift(2) } },
    ] },

  { id: 'grouse-drumming', food: true, w: 4, loud: true, when: c => out(c) && c.near.spruce && date(c) > 100 && date(c) < 152 && still(c),
    title: 'Drumming', text: ['A soft burst of wings in the spruces, like a blanket being shaken. A minute later, again. A cock grouse, showing off.', 'Wings, low and quick, more in my chest than in my ears. It stops, then does it over. Some grouse is in love.'],
    choices: c => [
      c.has('bow') && c.has('arrow') && { label: 'Creep in with the bow', min: 14, met: 2.5, pose: 'crawl', sound: 'rustle', p: () => 0.26 + c.skill('hunt') * 0.02, note: 'Move when he drums, freeze when he stops',
        yes: { text: 'Three steps to every drum roll. He has his tail up and his eyes shut, near enough. He never finishes the last one.', do: c => { c.give('grouse'); c.lift(6, 'catch'); c.learn('hunt', 0.05); }, log: 'Crept up on a drumming grouse and got it' },
        no: { text: 'I come around the last trunk just as he looks up. My arrow goes on into the moss somewhere, and I dig for it a long time without luck.', do: c => { c.take('arrow'); c.sink(3); }, log: 'Lost an arrow on a drumming grouse' } },
      { label: 'Creep in with a stone', min: 14, met: 2.5, pose: 'crawl', sound: 'rustle', p: 0.13, note: 'The ground’s wet, and I’ll be on my belly',
        yes: { text: 'I throw at the sound and the bird together. It’s the best throw of my life, and nobody saw it.', do: c => { c.soak(0.12); c.give('grouse'); c.lift(9, 'catch'); }, log: 'Got a drumming grouse with a stone' },
        no: { text: ['The stone hits the trunk beside him. He goes, and I get up with a wet front and new respect for foxes.', 'He hears my knee crack. That’s it. Wet to the elbows for that.'], do: c => { c.soak(0.12); c.learn('hunt', 0.02); }, log: 'Crawled up to a drumming grouse and scared it off' } },
      { label: 'Let him drum, and remember the spot', note: 'They keep to the same few trees all spring', then: { say: 'He’ll be here tomorrow, making the same fool of himself. Dinner will have to come from somewhere else tonight.', do: c => { c.note('grouse', 'Where the grouse was drumming'); c.lift(2); }, log: 'Heard a grouse drumming and marked the place' } },
    ] },

  { id: 'woodpecker-dead-tree', w: 2, loud: true, when: c => out(c) && c.near.snag && c.light > 0.4 && still(c),
    title: 'A woodpecker', text: ['Tapping, up behind the dead spruce. Not the fast roll they do for fun. This one is working, and flakes of bark come down.', 'Tock, tock, pause. A woodpecker, round the far side of that dead spruce. It wouldn’t bother if nobody lived in there.'],
    choices: c => [
      { label: 'Pry off some bark and see', min: 16, met: 4, pose: 'chop', sound: 'chop', p: 0.6, note: c.any('axe', 'hatchet', 'knife') ? 'Hard on the edge' : 'With my fingers, and a stick',
        yes: { text: 'The bark comes away in a slab. White grubs in their little tunnels, fat and annoyed.', do: c => c.dull(0.04),
          choices: [
            { label: 'Eat them where I stand', min: 2, met: 1.3, pose: 'reach', note: 'They taste of nuts if I don’t look', then: { text: ['They pop. After that it’s not so bad, a little like hazelnut and a little like regret.'], do: c => { c.eat(55); c.sink(2); }, log: 'Ate grubs out of a dead spruce' } },
            { label: 'Put them in my bag', min: 2, met: 1.5, pose: 'reach', note: 'Bait, or supper if it comes to that', then: { text: ['I pick them out one by one and try not to think of them as moving.'], do: c => c.give('grubs', 4), log: 'Took the grubs from a woodpecker’s tree' } },
          ] },
        no: { text: ['Tunnels, sawdust, nobody home. The woodpecker got there first, and it has a better beak than I do.'], do: c => { c.dull(0.04); c.tire(3); }, log: 'Pried at a dead tree and found empty tunnels' } },
      { label: 'Gather up the bark it knocks down', min: 9, met: 2.2, pose: 'kneel', sound: 'rustle', note: 'Dry stuff, but not much of it', then: { text: ['Bark scales and dry twigs from the foot of the tree. A bundle for the fire, and one bit of bark down my collar.'], do: c => c.give('twigs'), log: 'Let a woodpecker gather my kindling' } },
      { label: 'Leave it to its work', note: 'It needs them more than I do, maybe', then: { say: ['One of us should eat well today.', 'Knock on. I’ll listen. It’s company.'], do: c => c.lift(2) } },
    ] },

  { id: 'geese-going-south', w: 4, loud: true, when: c => out(c) && date(c) > 238 && date(c) < 278 && c.snow < 0.05 && blow(c) < 10,
    title: 'Geese', text: ['Geese, high up over the trees, a lot of them, all talking at once. Going south. They don’t sound sorry.', 'That far-off barking isn’t dogs. Geese, going over in one long string, and I know which way without looking.'],
    choices: c => [
      { label: 'Listen until they’re gone', min: 8, met: 1.2, pose: 'look', note: 'It’s a fine sound, and a lonely one', then: [
        { text: 'It takes them a long time to be gone. Afterwards the woods seem to have more room in them than I’d like.', do: c => { c.ease(6); c.sink(4); }, log: 'Listened to the geese leave' },
        { text: 'I listen until I’m only imagining it. Then I notice I’m smiling, and that my neck hurts.', do: c => c.lift(5), log: 'Listened to the geese go over' }] },
      { label: 'Take the hint, and gather moss for my bed', doing: 'Gathering moss', min: 30, met: 3.5, pose: 'kneel', sound: 'rustle', note: 'Whatever else I had planned can wait', then: { text: ['They know what’s coming, so I pull moss like a man who knows too. A good armful each way, and a sore back.'], do: c => { c.give('debris', 2); c.tire(4); }, log: 'Heard the geese leaving and gathered moss for the cold' } },
      { label: 'Get back to it without looking up', note: 'I’d rather not think about winter', then: { say: ['Safe trip. Some of us have to stay and mind the place.', 'I didn’t hear anything. It’s still summer if nobody says so.'], do: c => c.sink(2) } },
    ] },

  { id: 'loon-calling', w: 3, loud: true, when: c => out(c) && c.low && c.hour > 12 && still(c) && date(c) > 130 && date(c) < 255,
    title: 'A loon', text: ['A loon, on some lake I’ve never seen. One long rising note, and then that crazy laugh.', 'Somewhere past the trees a loon starts up. It sounds like someone who has been alone out here longer than me.'],
    choices: c => [
      { label: 'Sit down and just listen', min: 25, met: 1.2, pose: 'kneel', note: 'The rest of the evening’s work won’t get done', then: { text: ['I do nothing at all, on purpose. It calls, the hills hand it back, and it calls again. The work is still there when I get up, of course.'], do: c => { c.lift(6); c.ease(8); c.tire(-2); }, log: 'Sat down and listened to a loon' } },
      { label: 'Call back through my hands', min: 6, met: 1.8, pose: 'stand', p: 0.35, note: 'I’ll sound like a sick dog',
        yes: { text: ['Dreadful. But it answers, and I answer, and we go on like that for some time. I don’t know what I’ve agreed to.'], do: c => { c.lift(9); puff(c, 8); }, log: 'Had a long talk with a loon' },
        no: { text: ['The loon takes a moment to think about what it just heard. It does not call again.'], do: c => c.sink(3), log: 'Offended a loon' } },
      c.any('whistle', 'guitar') && { label: c.has('guitar') ? 'Play along' : 'Whistle along', min: 20, met: 1.6, pose: 'stand', note: 'I’ll hear nothing else that moves out here', then: { text: ['We’re not in the same key, but only one of us minds. By the last tune I couldn’t tell you what else went by.'], do: c => { c.lift(8); c.tire(2); }, log: 'Played a duet with a loon' } },
      { label: 'Use the last light while I have it', note: 'It’ll be a lonely sort of work', then: { say: ['Laugh all you like. I have things to finish.', 'It goes on without me. Most things do.'], do: c => c.sink(1) } },
    ] },

  { id: 'tree-comes-down', w: 1.6, loud: true, when: c => out(c) && c.near.spruce && blow(c) < 5 && c.light > 0.3,
    title: 'A tree falls', text: ['A crack, a long tearing groan, and then a thump I feel in my feet. A tree just came down. There’s hardly any wind.', 'Somewhere close a tree lets go, takes half its neighbors’ branches along, and lands. Nobody touched it. It was just done.'],
    choices: c => [
      { label: 'Go and look for it', min: 15, met: 3.8, pose: 'look', p: 0.6, note: 'Fresh down, and nobody has had to chop it',
        yes: { text: 'An old birch, rotten at the foot and snapped into pieces. It still smells of the inside of a tree. I can carry one load back.',
          choices: [
            { label: 'Peel the bark', min: 10, met: 2.5, pose: 'kneel', sound: 'peel', note: 'Lights in any weather, burns out in no time', then: { text: ['It comes off in stiff curls. The wood stays where it fell, and that bothers me all the way back.'], do: c => c.give('bark', 5), log: 'Peeled a birch that had just come down by itself' } },
            { label: 'Drag back the broken limbs', min: 16, met: 5, pose: 'reach', sound: 'wood', note: 'Heavy, and it catches on everything', then: { text: ['Two bundles, dragged and sworn at. I drop them at my feet. One of the limbs kept a bit of my sleeve.'], do: c => { c.wood('sticks', 2); c.tear(0.05); c.tire(4); }, log: 'Dragged home the limbs of a birch that fell by itself' } },
          ] },
        no: { text: ['I walk a big circle and find a great many trees. Every one of them is standing.', 'Found it. A spruce, hung up in two others at head height and creaking. I look at it from over here, and go back.'], do: c => { c.tire(3); c.scare(2); }, log: 'Went looking for a fallen tree and came back with nothing' } },
      { label: 'Look over the trees around me', min: 8, met: 2, pose: 'look', note: 'That one gave no warning either', then: { text: ['I go round and lean on them one at a time. They all hold. I’ve lost a little time, and now I hear every creak.', 'Roots, trunk, top, next one. Sound, all of them, as far as I can tell. I still move my things a step to the left.'], do: c => { c.ease(4); c.learn('shelter', 0.03); }, log: 'Heard a tree fall and checked the ones over my head' } },
      { label: 'Carry on', note: 'I’ll wonder about it', then: { say: ['So it does make a sound.', 'All those years standing, and I was the only one who came.'], do: c => c.scare(3) } },
    ] },

  { id: 'plane-far-off', w: 1, loud: true, rest: 40, when: c => out(c) && c.light > 0.6 && c.fog < 0.25 && c.rain < 0.15 && c.falling < 0.15 && blow(c) < 9 && c.cloud < 0.9,
    title: 'An engine', text: ['A hum that isn’t a bug. It grows, and gets edges. A small plane, somewhere behind the treetops.', 'An engine. I’d forgotten how even it is, nothing out here runs that even. A bush plane, low, still out of sight.'],
    choices: c => [
      { label: 'Run for a gap and wave one arm', min: 4, met: 7, pose: 'stand', p: 0.3, note: 'One arm says I’m fine. Two would say come and get me',
        yes: { text: ['It goes right over the gap and tips its wings, left, right. Somebody saw me. I stand there with my arm up long after it’s gone.'], do: c => { c.lift(13); puff(c, 30); c.tire(2); }, log: 'Waved at a plane, and it tipped its wings' },
        no: { text: ['I get there with no breath left, and it has already gone by. I wave at the noise. The quiet after it is very big.'], do: c => { c.sink(6); puff(c, 30); c.tire(2); }, log: 'Ran out to wave at a plane and was too late' } },
      c.fire && c.near.spruce && { label: 'Throw green boughs on the fire', doing: 'Making smoke', min: 3, met: 4, pose: 'reach', sound: 'rustle', p: 0.5, note: 'Good smoke, poor fire',
        yes: { text: ['A fat white column, straight up. The engine changes its note, comes round once, and goes on its way. Somebody has me on their map now. My fire’s sulking.'], do: c => { c.burn(0.5); c.lift(10); }, log: 'Smoked at a plane, and it circled once' },
        no: { text: ['The smoke lies down flat and comes for me instead. By the time I can see again, the plane’s gone and the fire nearly is.'], do: c => { c.burn(0.5); c.sink(4); }, log: 'Tried to smoke at a plane and mostly smoked myself' } },
      { label: 'Stand still until I can’t hear it', min: 5, met: 1.2, pose: 'look', note: 'It might be hard to go back to the quiet', then: [
        { text: 'It thins out to a thread, and then to nothing. I had a whole conversation ready.', do: c => c.sink(3), log: 'Listened to a plane until it was gone' },
        { text: 'It thins out to nothing, and the wind comes back in. I find I’m glad. I came here for this.', do: c => { c.lift(5); c.ease(4); }, log: 'Heard a plane and was glad to stay' }] },
      { label: 'Not look up', note: 'He could be the last for a long while', then: { say: ['He has his day, I have mine.', 'I keep my eyes on my hands. They’re doing fine.'], do: c => c.sink(1) } },
    ] },

  { id: 'birds-go-silent', food: true, w: 2, loud: true, when: c => out(c) && c.light > 0.6 && blow(c) < 4 && c.rain < 0.1 && c.falling < 0.1 && c.snow < 0.05 && c.season !== 'winter' && c.near.spruce,
    title: 'Too quiet', text: ['The birds have stopped. Not one after the other. All of them, as if someone had raised a hand.', 'It takes me a moment to notice what changed. Nothing is singing. Nothing is even scolding.'],
    choices: c => [
      { label: 'Freeze, and be one of them', doing: 'Keeping still', min: 10, met: 1.2, pose: 'stand', note: 'I’ll stiffen up, and may learn something', then: [
        { text: 'Quick hard wingbeats go through the trees behind me, low, and are gone. A hawk. Bit by bit everyone starts breathing again, me too.', do: c => { c.learn('hunt', 0.06); c.scare(3); }, log: 'Kept still with the birds while a hawk went through' },
        { text: 'Nothing comes. A chickadee tries one note, then they all pretend it never happened. I have a cramp.', do: c => { c.learn('hunt', 0.03); c.tire(2); }, log: 'Stood still in a sudden silence and never learned why' }] },
      { label: 'Walk to where it’s quietest', min: 13, met: 3, pose: 'look', p: 0.22, note: 'Something’s in there, eating or waiting',
        yes: { text: ['Heavy wings leave as I come. On the moss is a ring of feathers and most of a grouse, still warm. Sorry, hawk. It screams about it for a long time.'], do: c => { c.give('meat'); c.lift(3); c.smell(); c.scare(4); }, log: 'Took a warm grouse away from a hawk' },
        no: { text: ['I walk into the middle of the quiet, and it moves off and stands around me again. I turn back faster than I came.'], do: c => { c.scare(12); }, log: 'Went to see why the birds had stopped, and didn’t like it' } },
      { label: 'Say something out loud', note: 'Anything with ears will clear out', then: { say: ['“Well,” I say. It’s not much of a speech, but a jay answers and the day starts again.', 'I ask who died. Nobody laughs. Then a chickadee does.'], do: c => { c.ease(6); c.lift(1); }, log: 'Talked into a silence until the birds came back' } },
    ] },

  { id: 'moose-calling', w: 5, loud: true, when: c => out(c) && c.near.spruce && date(c) > 258 && date(c) < 288 && still(c),
    title: 'The rut', text: ['A long moan through the trees, like a cow with a broken heart. A moose, calling for company. Near or far, I can’t tell.', 'A grunt, then another, one to each step. A bull, and in love. I’m wide awake all of a sudden. How near is that?'],
    choices: c => [
      { label: 'Get behind a thick tree and wait', min: 25, met: 1.2, pose: 'stand', note: 'It’s cold work, standing', then: { text: ['It goes on for ages, and never seems to be in the same place twice. When it’s been quiet a while I peel myself off the bark, stiff as a plank.', 'Brush cracks, once, not so far off. Then nothing. I give it plenty of time, and lose the feeling in my toes.'], do: c => { c.freeze(0.08); c.ease(2); c.tire(-2); }, log: 'Hid behind a tree from a moose in love' } },
      { label: 'Scrape a dry branch up and down a trunk', doing: 'Raking a branch on a trunk', min: 7, met: 3, pose: 'reach', sound: 'wood', p: 0.4, note: 'To a bull it sounds like another bull',
        yes: { text: ['Something out there rakes a bush right back, then grunts, then does it closer. I put my branch down very gently. He tells me all about it, and leaves the winner.'], do: c => { c.lift(9); c.scare(16); c.learn('hunt', 0.06); }, log: 'Talked back to a bull moose with a branch' },
        no: { text: ['I scrape away like a fool with a fiddle. Whoever it was has stopped calling. I’ve spoiled somebody’s romance, and my arm’s tired.'], do: c => { c.tire(3); c.sink(2); }, log: 'Raked a tree at a moose and got no answer' } },
      { label: 'Bang two sticks together and shout', min: 2, met: 3, pose: 'stand', sound: 'wood', note: 'It’ll know I’m a man, and so will everything else', then: { say: ['There. Now nobody can say they weren’t told. It’ll be a while before anything with a pulse comes by here.', 'I make a proper racket. The woods go quiet and stay that way.'], do: c => { c.ease(6); c.sink(2); }, log: 'Made a racket so a moose would know I was there' } },
    ] },

  { id: 'strange-knocking', w: 1.6, loud: true, when: c => out(c) && c.near.spruce && blow(c) > 2.2 && blow(c) < 9 && c.rain < 0.3,
    title: 'Knocking', text: ['Knock. Knock knock. Wood on wood, or near enough, off in the trees. It waits, then does it again. There are no doors out here.', 'Somebody is knocking. Nobody lives here, so it isn’t somebody. It goes on anyway.'],
    choices: c => [
      { label: 'Follow it', min: 18, met: 3.5, pose: 'look', p: 0.5, note: 'It stops whenever I do',
        yes: [
          { text: 'A rusty can on a wire, hung on a spruce by some trapper long gone. The wind knocks it on the trunk. I take it down, and miss it at once.', do: c => { c.give('tin'); c.sink(1); }, log: 'Followed a knocking to a trapper’s old tin can' },
          { text: 'Two dead poles, leaning into each other and bumping heads in the wind. I break up the fight and bring one home on my shoulder.', do: c => { c.give('pole'); c.tire(4); }, log: 'Followed a knocking to two dead trees and took one' }],
        no: { text: ['Left of me. Then right of me. Then it’s had enough. I stand in the moss with my mouth open, and I’m not sure which way I came.', 'It leads me through every wet hole in the woods, and stops for good. I never find out.'], do: c => { c.feet(0.25); c.scare(6); }, log: 'Followed a knocking in the woods and never found it' } },
      { label: 'Knock back', min: 2, met: 2, pose: 'reach', sound: 'wood', p: 0.35, note: 'I’m not sure I want an answer',
        yes: { text: ['I give the trunk three. Three come back, from straight overhead, and then a croak. A raven. They can do any noise they like, and this one likes doors.'], do: c => c.lift(8), log: 'Knocked on a tree, and a raven knocked back' },
        no: { text: ['I knock. It stops. Now I’ve got silence, and I have to live with having started it.'], do: c => c.scare(9), log: 'Knocked back at a strange knocking, and it stopped' } },
      { label: 'Decide it’s the wind', note: 'I’ll be listening for it all day', then: { say: ['It’s the wind. The wind has knuckles, that’s all.', 'Nobody home. Try next door.'], do: c => { c.scare(4); } } },
    ] },
];
