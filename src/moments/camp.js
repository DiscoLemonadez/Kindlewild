// Moments in camp by day and in the evening, and in his own head.
import { ITEMS } from '../items.js';
import { bedSpot } from '../shelter.js';

const EVENING = c => c.hour >= 17 && c.hour < 22.5, home = c => c.camp && !c.walking;
const fresh = (c, id) => { const s = c.g.stack(id); return s && !s.frozen && (s.age || 0) < 0.3; };
// What small teeth and small feet go for, loose in a pack.
const crumbs = c => c.any('trailmix', 'berries', 'cranberries', 'drymeat', 'dryfish', 'pemmican', 'cooked', 'cookfish');
const sweet = c => c.any('berries', 'trailmix', 'cooked', 'cookfish', 'pemmican');
const treat = c => ['pemmican', 'trailmix', 'cooked', 'cookfish', 'drymeat'].find(id => c.count(id) === 1 && fresh(c, id));
const meal = (c, id) => { if (c.take(id)) c.eat(ITEMS[id].kcal); };
// A bed of boughs a spark could reach.
const bedBy = c => c.fire && c.g.things.find(t => { if (!(t.bed > 0) || t.bedWet > 0.4) return false; const at = bedSpot(t); return Math.hypot(at.x - c.fire.x, at.z - c.fire.z) < 4; });
const thin = (c, n) => { const t = bedBy(c); if (t) { t.bed = Math.max(1, t.bed - n); c.g.touch(t); } };
const wetBed = (c, k) => { const t = bedBy(c); if (t) { t.bedWet = Math.min(1, (t.bedWet || 0) + k); c.g.touch(t); } };
// Small things that go missing.
const SMALL = { whetstone: 'whetstone', whistle: 'whistle', wire: 'snare wire', charcoal: 'bit of charcoal', hooks: 'fishing line' };
const small = c => c.any(...Object.keys(SMALL));

export default [
  { id: 'mouse-pack', w: 2, when: c => home(c) && !c.dark && crumbs(c),
    title: 'In the pack', text: ['The pack is rustling. I’m not touching the pack.', 'Something small is moving house in the bottom of my pack.'],
    choices: c => [
      { label: 'Tip everything out', min: 6, met: 2, pose: 'kneel', sound: 'rustle', note: (c.rain > 0.1 || c.falling > 0.1) && !c.roof ? 'It ends the visit, and everything I own gets wet' : 'It ends the visit, and then I pack again',
        then: { text: 'A vole goes over my boot and away. Behind it, everything I own, in a heap. I put it back in a better order than before.', do: c => { if ((c.rain > 0.1 || c.falling > 0.1) && !c.roof) c.damp(0.15); c.tire(1); }, log: 'Turned out my pack to be rid of a vole' } },
      { label: 'Reach in and grab it', min: 1, met: 2, pose: 'reach', sound: 'rustle', p: 0.3, note: 'It knows its way around in there better than I do',
        yes: { text: 'Got it. A red-backed vole, all heartbeat. It looks at me as if I were the burglar.', choices: c => [
          c.fire && { label: 'Roast it on a twig', min: 8, met: 1.5, pose: 'kneel', note: 'Meat is meat, if hardly any', then: { text: 'Two bites, one of them mostly foot. I’ve had worse, though not smaller.', do: c => { c.eat(35); c.sink(2); }, log: 'Roasted a vole and ate it' } },
          { label: 'Carry it off and let it go', min: 5, met: 2, pose: 'kneel', note: 'It may well be back', then: { say: ['Off you go. Tell the others there’s nothing here.', 'It ran a little way and stopped to wash its face.'], do: c => c.lift(5), log: 'Caught a vole in my pack and let it go' } },
        ] },
        no: { text: 'All I got was a handful of crumbs. It went up my sleeve, out at the collar and away.', do: c => { c.take(crumbs(c)); c.lift(2); }, log: 'Lost a wrestling match with a vole' } },
      { label: 'Let it have its supper', note: 'It’s company, but it’s my food', p: 0.45,
        yes: { say: ['It came out, looked me over and left. I almost asked it to stay.'], do: c => c.lift(6), log: 'Had a vole for company' },
        no: { text: 'It stayed for a second helping. What it didn’t eat, it slept in.', do: c => { c.take(crumbs(c), 2); c.lift(3); }, log: 'Fed a vole without meaning to' } },
    ] },

  { id: 'bed-spark', w: 4, loud: true, when: c => home(c) && bedBy(c) && c.rain < 0.2,
    title: 'A spark', text: ['A knot goes off like a shot, and a spark lands in my bedding. There’s a thread of smoke coming up.'],
    choices: c => [
      { label: 'Slap it out', min: 1, met: 3, pose: 'kneel', sound: 'rustle', p: 0.7, note: 'Quick, if I get to all of it',
        yes: { say: ['Out. The bed smells like a chimney, but it’s still a bed.'], log: 'Slapped out a spark in my bed' },
        no: { text: 'I put it out on top. It went on eating underneath, and by the time I found it there was a hole I could sit in.', do: c => { thin(c, 1); c.sink(3); }, log: 'Lost part of my bed to a spark' } },
      { label: c.snow > 0.04 ? 'Throw snow on it' : 'Throw wet moss on it', min: 2, met: 3, pose: 'kneel', sound: 'rustle', note: 'It’s sure to go out, and I’ll be lying on that tonight',
        then: { text: 'It hisses and dies. Now I have a bed that won’t burn, or keep anyone warm until it dries.', do: c => wetBed(c, 0.3), log: 'Drowned a spark, and my bed with it' } },
      { label: 'Pull the bed apart and look', min: 12, met: 4, pose: 'kneel', sound: 'rustle', note: 'Slow and thorough',
        then: { say: ['Found it, three layers down. The bed is fluffier now, at least.'], do: c => { c.tire(2); c.learn('fire', 0.03); }, log: 'Took my bed apart to find a spark' } },
      { label: 'Watch it for a moment', p: 0.5, note: 'Green needles don’t always take',
        yes: { say: ['It winked at me and went out.', 'It thought about it, and went out.'], do: c => c.ease(2) },
        no: { text: 'Then it takes, all at once, with that oily crackle. I kick the burning half away and stamp on it.', do: c => { thin(c, 2); c.scare(6); c.sink(3); }, log: 'Watched a spark burn half my bed' } },
    ] },

  { id: 'ants-food', w: 3, when: c => home(c) && !c.dark && c.snow < 0.02 && c.temp > 52 && c.rain < 0.1 && c.season !== 'winter' && sweet(c),
    title: 'Ants', text: ['There’s a line of ants to my food, and another line going home, heavier.', 'Ants have found the food. All of them, by the look of it.'],
    choices: c => [
      { label: 'Eat it as it is', min: 5, met: 1.3, pose: 'kneel', note: 'Ants are food too, technically',
        then: { text: 'They taste of vinegar, and they tickle. It’s inside me now and not in an anthill, so I call that a win.', do: c => { meal(c, sweet(c)); c.eat(8); c.sink(2); }, log: 'Ate a meal with the ants still in it' } },
      { label: 'Pick them off one by one', min: 25, met: 1.3, pose: 'kneel', note: 'I’d keep every scrap, but there are a lot of ants',
        then: { say: ['I counted for a while. Then I stopped counting, and that was better.'], do: c => { c.tire(1); c.sink(1); }, log: 'Spent a good while picking ants off my food' } },
      { label: 'Leave them a share, away from camp', doing: 'Leading the ants away', min: 5, met: 2, pose: 'kneel', note: 'It costs me some food and buys me some peace',
        then: { text: 'I put the worst of it down by their road and shake out the rest. The line bends toward it like a river finding a hole.', do: c => { c.take(sweet(c)); c.lift(4); }, log: 'Paid off the ants' } },
    ] },

  { id: 'smoke-turns', w: 3, rest: 15, when: c => home(c) && c.fire && EVENING(c) && c.env.weather.wind < 5,
    title: 'Smoke', text: ['The smoke has picked me tonight. I move, it moves. My eyes are streaming.', 'Whichever side I sit on, that’s the side the smoke wants.'],
    choices: c => [
      { label: 'Give up and sit back from the fire', min: 20, met: 1.2, pose: 'stand', note: 'Clean air, cold knees',
        then: { say: ['Good air back here. I can see the fire having a nice evening without me.'], do: c => { if (c.temp < 50) c.chill(0.1); c.lift(3); } } },
      c.any('split', 'sticks', 'twigs') && { label: 'Build it up until it burns clean', min: 8, met: 2.5, pose: 'kneel', sound: 'wood', note: 'A hot fire smokes less, and eats more',
        then: { text: 'It catches, and the smoke stands up straight and leaves by the top. That was tomorrow’s wood, but tonight I can see.', do: c => { c.take(c.any('split', 'sticks', 'twigs')); c.burn(1.25); c.lift(6); }, log: 'Burned good wood to be rid of the smoke' } },
      { label: 'Stay put and out-stubborn it', min: 20, met: 1.2, pose: 'kneel', p: 0.4, note: 'It has to turn some time',
        yes: { say: ['It turned. I’d like to think it was something I said.'], do: c => { c.thaw(0.2); c.lift(5); }, log: 'Outsat the smoke' },
        no: { say: ['It didn’t turn. I’m warm, half blind, and cured like a ham.'], do: c => { c.thaw(0.2); c.sink(4); }, log: 'Sat in the smoke all evening' } },
    ] },

  { id: 'sleep-in', w: 5, rest: 12, when: c => home(c) && c.hour >= 5 && c.hour < 9 && c.light > 0.15 && c.tired > 12 && !c.sitting,
    title: 'Up already', text: ['I’m on my feet, but nobody asked me about it. Everything in me wants to go back to bed.', 'Morning. No clock, no boss, no reason. The bed is right there.'],
    choices: c => [
      { label: 'Shut my eyes a while longer', doing: 'Dozing', min: 80, met: 1, pose: 'kneel', note: 'I’d be rested, and the best of the light would be gone',
        then: { text: ['I dreamed about toast. The morning went on without me and doesn’t seem to have minded.', 'I dozed until my own snoring woke me. My legs feel new. The day feels used.'], do: c => { c.tire(-9); c.lift(3); }, log: 'Slept in' } },
      { label: 'Do the worst chore first', min: 25, met: 5, pose: 'reach', sound: 'wood', note: 'Hard on a stiff back, and then it’s done',
        then: { say: ['Done, and the day has hardly started. I’m insufferable, and there’s no one here to suffer it.'], do: c => { c.tire(4); c.thaw(0.2); c.lift(7); }, log: 'Got the worst chore done early' } },
      { label: 'Stand here until something happens', min: 10, met: 1.2, pose: 'stand', p: 0.5, note: 'It’s a kind of compromise',
        yes: { say: ['A bird started up, then another. That’ll do for something.'], do: c => { c.lift(5); c.ease(2); } },
        no: { say: ['Nothing happened. I got cold doing it.'], do: c => c.chill(0.1) } },
    ] },

  { id: 'half-song', w: 2, when: c => home(c) && EVENING(c) && c.day > 2,
    title: 'Half a song', text: ['A song has been going round in my head since noon. I have the first verse and then it falls off a cliff.'],
    choices: c => [
      { label: 'Sing it until the rest comes', min: 15, met: 1.6, pose: 'stand', p: 0.35, note: 'Loud, and it may never come',
        yes: { text: 'It came. The whole second verse, in one breath, in my mother’s kitchen voice. I sang it twice more to be sure.', do: c => { c.lift(10); c.ease(3); }, log: 'Remembered the rest of a song' },
        no: { say: ['The same four lines, forty times. Everything with ears has moved to the next valley.', 'I’ve worn a hole in it. Now I don’t even like the first verse.'], do: c => { c.lift(2); c.tire(2); } } },
      { label: 'Make up my own ending', min: 25, met: 1.4, pose: 'stand', note: 'There goes the evening, and the real one with it',
        then: { text: ['It’s about firewood now. The rhymes are terrible. I don’t think I’ll ever get the real words back.', 'My version has a beaver in it. It doesn’t scan, and I can’t remember what the right one was about.'], do: c => { c.lift(6); c.tire(2); }, log: 'Finished a song with words of my own' } },
      { label: 'Hush, and listen to the woods', note: 'It’ll be stuck in there all night', then: { say: ['Quiet. I can hear a long way. Then, very softly, the first verse.'], do: c => { c.ease(5); c.sink(2); } } },
    ] },

  { id: 'homesick', w: 3, rest: 18, when: c => home(c) && c.day > 5 && c.mood < 75 && c.hour > 16 && c.hour < 22.5,
    title: 'Home', text: ['About now they’d be setting the table. It gets me right under the ribs.', 'I smelled coffee just now. There is no coffee. It was somebody’s kitchen, a long way from here.'],
    choices: c => [
      c.has('bark') && c.has('charcoal') && { label: 'Write to them on birch bark', min: 30, met: 1.3, pose: 'kneel', note: 'It takes a sheet of my best tinder',
        then: { text: 'It took a while to start. Then I ran out of bark before I ran out of things to say. I read it over once.', do: c => c.take('bark'), choices: c => [
          { label: 'Keep it inside my shirt', note: 'It’ll be there to read again, which cuts both ways', then: { say: ['It crackles when I breathe.'], do: c => { c.lift(6); c.scare(2); }, log: 'Wrote a letter home and kept it' } },
          c.fire && { label: 'Give it to the fire', note: 'It’s the only post there is', then: { say: ['Birch bark burns bright. They’d have liked it.'], do: c => { c.burn(1.05); c.lift(4); c.ease(6); }, log: 'Wrote a letter home and burned it' } },
        ] } },
      { label: 'Go through them all, face by face', doing: 'Thinking of home', min: 25, met: 1.2, pose: 'stand', p: 0.55, note: 'It’ll hurt before it helps, if it helps',
        yes: { text: 'I got to my uncle and the business with the boat, and I laughed out loud. They’re all still there. I only have to go back.', do: c => c.lift(10), log: 'Thought of everyone at home, and laughed' },
        no: { text: 'I couldn’t get one of the faces right. I kept at it, and it kept sliding.', do: c => c.sink(7), log: 'Missed everyone at home' } },
      (c.near.snag || c.near.spruce) && { label: 'Work until it stops', min: 35, met: 5, pose: 'reach', sound: 'wood', note: 'I’ll be worn out, and the woodpile will be better for it',
        then: { say: ['Broke off every dead branch within reach. It’s still there, but it’s too tired to talk.'], do: c => { c.wood('twigs', 2); c.tire(6); c.sink(1); }, log: 'Worked off a bad hour' } },
    ] },

  { id: 'walk-out', w: 3, rest: 30, when: c => home(c) && c.day > 9 && c.mood < 62 && !c.dark,
    title: 'Enough', text: ['It comes out of nowhere. I don’t want to do this any more. I want to stand up and walk until there’s a road.'],
    choices: c => [
      { label: 'Pack for it', doing: 'Packing to leave', min: 40, met: 2.5, pose: 'kneel', sound: 'rustle', note: 'To see how it feels',
        then: { text: 'Everything I own, strapped down and ready. I stood under it for a while. Which way, though? Then I unpacked, and found a few things I’d forgotten I had.', do: c => { c.tire(3); c.lift(6); }, log: 'Packed to leave, and unpacked again' } },
      { label: 'Get out the flare and look at it', min: 5, met: 1.2, pose: 'look', p: 0.5, note: 'I could end this today, and knowing it can go either way',
        yes: { text: 'So the door isn’t locked. Funny how much easier it is to sit in a room when you know that.', do: c => { c.lift(7); c.ease(6); }, log: 'Looked at the flare and put it back' },
        no: { text: 'I read the instructions. Then I read them again. It took a long time to put it away, and I know exactly where it is.', do: c => c.sink(6), log: 'Nearly fired the flare' } },
      { label: 'Tell myself tomorrow', note: 'It’s worked so far', then: { say: ['Tomorrow, then. I’ve been saying that for days, and look how far it’s got me.'], do: c => { c.sink(3); c.ease(3); } } },
      { label: 'Say it out loud, all of it', min: 6, met: 2.5, pose: 'stand', note: 'No one will hear, for better or worse', then: { text: 'I went on for some time. The weather, the food, my boots, one stump in particular. My throat hurts. The stump took it well.', do: c => { c.lift(5); c.drink(-0.1); c.tire(1); }, log: 'Shouted at a stump' } },
    ] },

  { id: 'lost-thing', w: 2, when: c => home(c) && c.light > 0.4 && small(c),
    title: 'Where is it', text: c => `My ${SMALL[small(c)]} isn’t where I put it. I always put it there. That’s the whole point of there.`,
    choices: c => { const id = small(c), it = SMALL[id]; return [
      { label: 'Go over the ground on my knees', min: 25, met: 2.5, pose: 'crawl', sound: 'rustle', p: c.snow > 0.04 ? 0.5 : 0.7, note: c.snow > 0.04 ? 'Snow swallows small things' : 'Moss swallows small things',
        yes: { say: [`There it is. I’d been kneeling on it.`, `Got it. The ${it} was in plain sight, which is the best place to hide.`], do: c => c.lift(5), log: `Lost my ${it} and found it again` },
        no: { text: 'I’ve met every twig in this camp personally. It’s gone.', do: c => { c.take(id); c.feet(0.1); c.sink(4); }, log: `Lost my ${it}` } },
      { label: 'Empty every pocket and the whole pack', min: 40, met: 1.8, pose: 'kneel', sound: 'rustle', p: 0.88, note: 'Most of an hour, but if I have it, I’ll find it',
        yes: { say: ['Other pocket. It was in the other pocket.'], do: c => c.tire(1), log: `Spent most of an hour finding my ${it}` },
        no: { text: 'Everything I own is laid out in rows, and there’s a gap in one of them.', do: c => { c.take(id); c.sink(3); }, log: `Lost my ${it}` } },
      { label: 'Stop looking, and let it turn up', p: 0.4, note: 'It costs no time, only maybe the thing itself',
        yes: { say: ['I gave up, put my hat on, and there it was, in the hat.'], do: c => c.lift(4) },
        no: { text: 'It didn’t turn up. Some raven will be very pleased with it.', do: c => { c.take(id); c.lift(1); }, log: `Let my ${it} go` } },
    ]; } },

  { id: 'axe-handle', w: 2, when: c => home(c) && !c.dark && c.has('axe') && c.temp > 20,
    title: 'The axe', text: ['The axe clicks when I shake it. It didn’t click yesterday. The head has worked a little loose.'],
    choices: c => [
      c.any('knife', 'stoneknife', 'slateknife') && { label: 'Carve a new wedge and drive it in', min: 40, met: 2.5, pose: 'kneel', sound: 'carve', p: 0.7, note: 'The proper fix, if the wood doesn’t split on me',
        yes: { say: ['Tight as a tooth. No click.'], do: c => { c.learn('carving', 0.08); c.lift(5); }, log: 'Wedged the axe head tight' },
        no: { text: 'The wedge split halfway in and won’t come out or go on. It’ll hold, but every swing will remind me.', do: c => { c.learn('carving', 0.05); c.tire(3); c.sink(4); }, log: 'Broke a wedge off in the axe' } },
      c.has('pot') && c.temp > 34 && { label: 'Stand the head in water a while', min: 60, met: 1.3, pose: 'kneel', sound: 'water', note: 'Wood swells tight. Then it dries, and the edge hates it',
        then: { say: ['No click. It’s swollen up snug, and there’s a bloom of rust along the edge already.'], do: c => c.dull(0.08), log: 'Soaked the axe tight for now' } },
      { label: 'Knock the butt of the handle on a log', min: 3, met: 4, pose: 'chop', sound: 'chop', p: 0.6, note: 'The head climbs up the handle by its own weight',
        yes: { say: ['A few good knocks and it’s seated. Oldest trick there is.'], do: c => c.learn('axe', 0.03), log: 'Knocked the axe head tight' },
        no: { say: ['It sat down, then it slipped again and the edge found a stone.'], do: c => c.dull(0.12), log: 'Dulled the axe trying to tighten it' } },
      { label: 'Keep an ear on it and carry on', note: 'I save the time and pay for it in nerves', then: { say: ['Click. I’ll stand well clear of whatever’s in front of me.'], do: c => c.scare(5) } },
    ] },

  { id: 'last-bite', w: 4, when: c => home(c) && treat(c),
    title: 'The last of it', text: c => ({ pemmican: 'That’s the last of the pemmican.', trailmix: 'One handful of trail mix left. I can see a raisin.', cooked: 'One piece of cooked meat left, the one with the crisp edge.', cookfish: 'One piece of cooked fish left, with the skin still on.', drymeat: 'One strip of dried meat left.' })[treat(c)] + ' I’ve been walking around it all day.',
    choices: c => { const id = treat(c); return [
      { label: 'Eat it now, slowly', min: 15, met: 1.2, pose: 'stand', note: 'Then it’s gone',
        then: { text: 'I made it last. I chewed until there was nothing left to chew, and then a bit more. It was very good.', do: c => { meal(c, id); c.lift(9); }, log: 'Ate the last of something good, slowly' } },
      { label: 'Put it away for a worse day', p: 0.7, note: 'If I can keep my hands off it',
        yes: { say: ['Right at the bottom, under everything. I know it’s there. It knows I know.'], do: c => { c.sink(3); c.ease(4); }, log: 'Saved the last of something good' },
        no: { text: 'I put it away. I took it out to see that it was all right. Then I ate it standing up, in two bites, and barely tasted it.', do: c => { meal(c, id); c.lift(1); }, log: 'Meant to save the last bite, and didn’t' } },
    ]; } },

  { id: 'pitch-beard', w: 2, when: c => c.g.who.beard && home(c) && c.day > 6 && c.near.spruce > 0 && c.temp > 35 && !c.dark,
    title: 'Pitch', text: ['I leaned on a spruce, and now there’s pitch in my beard. My chin is stuck to my collar.'],
    choices: c => [
      c.any('fat', 'tallow') && { label: 'Work some fat into it', min: 12, met: 1.5, pose: 'stand', note: 'It melts pitch, and it’s also dinner',
        then: { text: 'It comes out in strings. My beard is soft, shining, and smells like a kitchen. So does everything else around here.', do: c => { c.take(c.any('fat', 'tallow')); c.lift(6); c.smell(); }, log: 'Washed my beard in good fat' } },
      c.any('knife', 'flake', 'stoneknife') && { label: 'Cut it out', min: 8, met: 1.5, pose: 'stand', sound: 'carve', note: 'No mirror, and that was a warm beard',
        then: { say: ['Free. By feel, I’d say I look like a badly plucked grouse. The wind goes straight in at the gap.'], do: c => { c.chill(0.1); c.lift(3); }, log: 'Cut the pitch out of my beard' } },
      { label: 'Pull it loose, hair by hair', min: 30, met: 1.5, pose: 'stand', note: 'Slow, and I’ll swear a lot',
        then: { say: ['My eyes watered the whole time. Most of the beard is still mine.'], do: c => { c.sink(2); c.tire(1); } } },
      { label: 'Wear it', note: 'It smells good, and it’ll collect things', then: { say: ['So far, one feather, some moss and a bit of my collar. I smell like Christmas.'], do: c => { c.lift(2); c.tear(0.05); }, log: 'Went about with pitch in my beard' } },
    ] },
];
