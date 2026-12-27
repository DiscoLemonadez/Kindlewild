// Moments about food: plants, hunger, and what he will and won't put in his mouth.
// Nothing here ever tells him an unknown plant or mushroom is safe. Going by luck can cost him his stomach.
const doy = c => ((c.g.t / 1440) + 226) % 365, between = (c, a, b) => doy(c) >= a && doy(c) <= b;     // day of the year
const LIGHT = c => c.light > 0.35;
const LAST = { pemmican: 'a piece of pemmican', trailmix: 'a handful of trail mix', drymeat: 'a strip of dried meat', dryfish: 'a piece of dried fish', cooked: 'a piece of roasted meat', cookfish: 'a piece of roasted fish' };
const KCAL = { pemmican: 350, trailmix: 210, drymeat: 240, dryfish: 235, cooked: 250, cookfish: 245 };
const ready = c => c.any(...Object.keys(LAST));
const OTHER = ['meat', 'fillet', 'hare', 'squirrel', 'grouse', 'duck', 'fish', 'grayling', 'bigfish', 'fat', 'tallow', 'marrow', 'berries', 'cranberries', 'hips', 'innerbark', 'grubs'];
const down = c => Object.keys(LAST).reduce((n, id) => n + c.count(id), 0) === 1 && !c.any(...OTHER);      // one thing left to eat, and only one
const roasted = c => c.any('cooked', 'cookfish');
const age = c => { const s = c.g.stack(roasted(c)); return (s && s.age) || 0; };
const cup = c => c.any('pot', 'tin', 'barkpot', 'steel', 'bottle', 'bowl');

export default [
  { id: 'mushroom-almost', w: 1.5, when: c => between(c, 205, 262) && c.snow < 0.01 && c.trees > 0.15 && LIGHT(c),
    title: 'A mushroom', text: ['A fat brown mushroom in the moss. I almost know this one. Almost is the trouble with it.', 'Brown cap, pale stem. It looks a lot like one I used to pick. It also looks like one I was warned about.'],
    choices: c => [
      { label: 'Eat a small piece', min: 3, pose: 'kneel', p: 0.5, note: 'I don’t know what it is, and it could make me very sick',
        yes: { text: 'It tastes like a good mushroom. So do some of the bad ones. It’s staying down so far, and I still couldn’t tell you its name.', do: c => { c.eat(6); c.scare(4); }, log: 'Ate a piece of a mushroom without knowing what it was' },
        no: { text: 'Mild, then bitter all the way back. I spit out what I can. Some of it has already gone down.', do: c => { c.ill(0.6); c.sink(5); }, log: 'Ate a piece of the wrong mushroom' } },
      { label: 'Take it apart and study it', min: 10, met: 1.4, pose: 'kneel', note: 'Time spent, and no supper out of it',
        then: { text: 'Gills, stem, the bulb under the moss. By the end I know it very well, except for what it is. I wipe my hands and leave the pieces.', do: c => c.learn('plants', 0.06) } },
      { label: 'Leave it standing', note: 'Maybe good food, left behind', then: { say: ['If I was right, that was dinner.', 'Somebody will eat it. Slugs aren’t fussy.'] } },
    ] },

  { id: 'berry-patch-raided', food: true, w: 2.5, when: c => c.berries && c.near.blueberry > 0 && LIGHT(c),
    title: 'Somebody was here', text: ['Half these blueberry bushes are stripped, leaves and all. There’s a big soft blue heap in the middle, and it isn’t old.', 'Something has been raking through the berries here. Flattened bushes, and a dropping the size of my hat.'],
    choices: c => [
      { label: 'Pick what’s left, fast', min: 8, met: 3, pose: 'kneel', sound: 'rustle', p: 0.7, note: 'It may not be done with them',
        yes: { text: 'I pick with both hands and look over both shoulders. Plenty of leaves in there too.', do: c => { c.give('berries', 1); c.scare(4); }, log: 'Picked berries behind a bear' },
        no: { text: 'A stick breaks back in the trees, and then something huffs. I go out the way I came in, empty-handed and without running, which takes some doing.', do: c => c.scare(18), log: 'Got huffed at in a berry patch' } },
      { label: 'Pick slowly, and sing', min: 25, met: 2, pose: 'kneel', sound: 'rustle', note: 'It’ll hear me coming, and so will everything I could eat', then: { text: 'I do all the verses I know and make up the rest. Nobody comes to complain. The good bushes were already done.', do: c => { c.give('berries', 1); c.lift(2); }, log: 'Sang in the blueberries so a bear would hear' } },
      { label: 'Let it have them, and remember the patch', note: 'There may be nothing left by then', then: { say: ['It was here first, and it’s bigger.', 'I’ll come back when it’s full. If it gets full.'], do: c => c.note('berries', 'The berry patch with company'), log: 'Left a berry patch to a bear' } },
    ] },

  { id: 'spruce-tips', w: 2.5, when: c => between(c, 143, 170) && c.near.spruce > 0 && c.snow < 0.01 && LIGHT(c),
    title: 'New growth', text: ['The spruce has put out its new tips, soft and bright green, some with the brown paper cap still on.', 'Every twig on this spruce ends in a soft green tuft. The only week of the year it doesn’t prick.'],
    choices: c => [
      { label: 'Eat a few', min: 3, met: 1.5, pose: 'reach', p: 0.65, note: 'Sour at best',
        yes: { say: ['Lemon, and a little bit of floor cleaner. I have a few more.', 'Sharp and green. My whole mouth wakes up.'], do: c => { c.eat(4); c.lift(3); }, log: 'Ate spruce tips off the tree' },
        no: { say: 'Too old by a few days. It’s like chewing a Christmas tree.', do: c => c.sink(1) } },
      { label: 'Go from tree to tree for the youngest', min: 18, met: 2.5, pose: 'reach', note: 'A good while for very little food', then: { text: 'Only the ones with caps on, one or two from a tree. They’re tender and sour, and they leave me about as hungry as I came, and thirstier.', do: c => { c.eat(14); c.lift(4); c.drink(-0.08); c.learn('plants', 0.04); }, log: 'Grazed on spruce tips like a moose' } },
      { label: 'Leave the tree alone', note: 'They toughen up within days', then: { say: ['It waited all winter to do that.', 'I’m not that short of salad.'] } },
    ] },

  { id: 'fireweed-shoots', w: 2.5, when: c => between(c, 129, 151) && c.snow < 0.01 && c.open > 0.3 && LIGHT(c),
    title: 'Red shoots', text: 'Red shoots are pushing up through the dead grass, finger high, leaves still folded in. It could be fireweed. Everything looks like something at that size.',
    choices: c => [
      { label: 'Find last year’s stalks first', min: 12, met: 2, pose: 'kneel', sound: 'rustle', note: 'Slow, but I’d know what I’m eating',
        then: { text: 'Under the grass there’s a tall dead stalk with split, curled pods, on the same root as the shoots. Fireweed. I eat a few. Peppery, and green, which I’d missed.', do: c => { c.eat(8); c.lift(4); c.learn('plants', 0.07); }, log: 'Found fireweed shoots, the first greens of the year' } },
      { label: 'Pick a hatful and eat it', min: 6, met: 2, pose: 'kneel', sound: 'rustle', p: 0.5, note: 'Going by the color, on a stomach that hasn’t seen greens in months',
        yes: { text: 'A bit slimy, a bit like asparagus. I stop when it’s gone, and hope I had the right plant all the way through.', do: c => { c.eat(20); c.lift(4); }, log: 'Ate a hatful of green shoots' },
        no: { text: 'The last few tasted different from the first few. My stomach has begun to discuss it.', do: c => { c.eat(8); c.ill(0.35); c.drink(-0.1); c.sink(3); }, log: 'Ate too many green shoots, too fast' } },
      { label: 'Walk around them', note: 'They’re only tender this once', then: { say: ['Come July they’ll be over my head.', 'Green things can wait a day. Maybe they can’t. I’ll find out.'] } },
    ] },

  { id: 'birch-sap', w: 3.5, when: c => between(c, 106, 130) && c.leaves < 0.2 && c.near.birch > 0 && c.temp > 35 && LIGHT(c),
    title: 'A dripping birch', text: ['The birch is dripping from a broken branch, and it isn’t rain. The sap is up.', 'Drops are falling off a snapped birch twig, slow and clear. No leaves yet. The tree is drinking.'],
    choices: c => [
      { label: 'Stand under it with my mouth open', min: 10, met: 1.3, pose: 'look', note: 'A swallow, and a stiff neck', then: { say: ['Cold water with a rumor of sugar in it.', 'Most of it went in my ear. The rest was nice.'], do: c => { c.drink(0.05); c.eat(1); c.lift(3); }, log: 'Drank birch sap straight from the tree' } },
      c.edge && cup(c) && { label: 'Cut a notch and hang something under it', doing: 'Tapping the birch', min: 40, met: 1.8, pose: 'reach', sound: 'carve', p: 0.7, note: 'It takes time, and it leaves the tree a scar',
        yes: { text: 'It runs down the chip and ticks away in the bottom. I sit with it, then drink it off. Thin and faintly sweet, like water that’s been told about syrup.', do: c => { c.drink(0.4); c.eat(10); c.lift(5); c.dull(0.02); c.learn('plants', 0.05); }, log: 'Tapped a birch and drank the sap' },
        no: { text: 'It weeps a little and quits. I picked the cold side of the tree. A wet spoonful, and a birch with a grudge.', do: c => { c.drink(0.03); c.dull(0.02); }, log: 'Tapped a birch for almost nothing' } },
      { label: 'Let it drip', note: 'It stops once the leaves come', then: { say: ['Spring, then. Good to have it from a reliable source.', 'It has leaves to make. I have things to do too.'], do: c => c.lift(1) } },
    ] },

  { id: 'meat-doubt', w: 2, when: c => roasted(c) && !(c.g.stack(roasted(c)) || {}).frozen && c.temp > 36 && age(c) < 0.9,
    title: 'A smell', text: c => (age(c) > 0.5 ? 'I open the bag, and something in there is off. It’s the food. I hold a piece up to my nose, and then away from it.' : 'Something in my bag smells a bit off. It could be the food I’m carrying. It could also be me. I sniff one, then the other, and learn nothing.'),
    choices: c => [
      { label: 'Eat that piece now, before it gets worse', doing: 'Eating the doubtful piece', min: 4, met: 1.3, p: c => 0.9 - Math.max(0, age(c) - 0.35) * 1.2, note: 'My stomach carries the risk',
        yes: { say: ['A bit strong. It stays where I put it.', 'Fine. It was me.'], do: c => { const id = roasted(c); c.take(id); c.eat(KCAL[id]); }, log: 'Ate a doubtful piece of food and got away with it' },
        no: { text: 'It’s all right until I swallow, and then it’s sour the whole way down. Too late to be picky.', do: c => { const id = roasted(c); c.take(id); c.eat(KCAL[id] * 0.6); c.ill(0.4); c.sink(3); }, log: 'Ate something that had gone off' } },
      c.edge && { label: 'Trim it hard, eat only the middle', min: 9, met: 1.6, pose: 'kneel', sound: 'carve', p: c => 0.96 - Math.max(0, age(c) - 0.35) * 0.8, note: 'Half of it wasted',
        yes: { text: 'There isn’t much middle in a piece this size. What there is goes down well.', do: c => { const id = roasted(c); c.take(id); c.eat(KCAL[id] * 0.5); } },
        no: { text: 'I should have trimmed the middle off too.', do: c => { c.take(roasted(c)); c.eat(60); c.ill(0.25); } } },
      { label: 'Throw that piece far away', min: 2, met: 2, pose: 'stand', note: 'Food gone, on the word of my nose', then: { text: 'It lands in the brush. Something out there has lower standards than I do, or a better nose.', do: c => { c.take(roasted(c)); c.sink(2); }, log: 'Threw away food that smelled wrong' } },
      { label: 'Close the bag', note: 'Nothing lost today, but time won’t help it', then: { say: 'I’ll have an opinion about it later.' } },
    ] },

  { id: 'craving-breakfast', w: 0.8, rest: 40, when: c => c.g.day > 3 && c.fear < 40 && (c.hour < 11 || c.hungry),
    title: 'Breakfast', text: ['I can smell toast. There’s no toast. There’s no bread, no toaster and no kitchen, and I can smell the butter on it.', 'Out of nowhere, I want pancakes. Not food. Pancakes, on the blue plate with the chip in it.'],
    choices: c => [
      { label: 'Cook the whole breakfast in my head', doing: 'Making breakfast, in my head', min: 6, met: 1.2, pose: 'stand', note: 'Good company, or the worst idea of the day',
        then: { text: 'The pan’s hot. Eggs are in, coffee’s on, the radio is saying something about traffic. All I have to do is sit down.', choices: c => [
          { label: 'Sit down and eat it slowly', min: 10, met: 1.2, pose: 'stand', p: c => (c.hungry ? 0.3 : 0.6), note: 'I’ll have to come back afterward',
            yes: { text: 'I have seconds. When I look up it’s all spruce again, and I’m in a better mood than the menu deserves.', do: c => c.lift(6), log: 'Ate a very good breakfast that wasn’t there' },
            no: { text: 'The plate’s empty, and so am I. Now I’m hungry and homesick, and I did it to myself.', do: c => c.sink(6), log: 'Thought about breakfast until it hurt' } },
          { label: 'Turn off the stove and go', note: 'Leaves me wanting', then: { say: 'I leave the coffee on, just in case.', do: c => c.lift(1) } },
        ] } },
      ready(c) && { label: 'Eat something real instead', min: 4, met: 1.3, note: 'That comes out of the supplies', then: { text: ['It isn’t toast. It has the advantage of being here.'], do: c => { const id = ready(c); c.take(id); c.eat(KCAL[id]); c.lift(3); } } },
      { label: 'Tighten my belt and find work', note: 'Work makes me hungrier', then: { say: ['Butter all the way to the edges. Right. Work.', 'It’ll pass. It passed last time, around noon.'], do: c => c.tire(1) } },
    ] },

  { id: 'hip-worm', w: 2, when: c => c.hips && between(c, 240, 275) && c.snow < 0.02 && (c.bank < 12 || c.open > 0.4) && LIGHT(c),
    title: 'Already taken', text: 'I pick a fat rose hip and split it with my thumbnail. A small white worm is living in it, and has done well for itself.',
    choices: c => [
      { label: 'Eat it, tenant and all', min: 1, met: 1.3, p: 0.7, note: 'The seeds in there are hairy, and they itch',
        yes: { say: ['Sweet, with a little extra in it.', 'I’ve paid good money for worse.'], do: c => { c.eat(7); c.lift(1); }, log: 'Ate a rose hip with somebody in it' },
        no: { text: 'The worm was no trouble. The seed hairs are. I cough for a while, and I’m told they itch on the way out as well.', do: c => { c.eat(5); c.sink(3); c.drink(-0.04); } } },
      { label: 'Open every one before I keep it', min: 22, met: 1.8, pose: 'reach', sound: 'rustle', note: 'A long time for a small handful', then: { text: 'Split, look, scrape out the seeds, next. The worms get evicted, and I end up with one clean handful and orange thumbs.', do: c => { c.give('hips', 1); c.learn('plants', 0.05); }, log: 'Sorted rose hips from worms' } },
      { label: 'Drop it and forget this bush', note: 'They can’t all be lived in', then: { say: ['It was there first. It’s practically furnished.', 'I’ll tell myself the others were worse.'] } },
    ] },

  { id: 'last-of-the-food', w: 2, rest: 30, when: c => down(c),
    title: 'The emergency food', text: c => `That’s ${LAST[ready(c)]}, and it’s the last thing to eat in my bag. I’ve been calling it the emergency food. I never decided what the emergency was.`,
    choices: c => [
      { label: 'This is it. Eat', doing: 'Eating the last of the food', min: 5, met: 1.2, pose: 'stand', note: 'After this there’s nothing between me and the woods', then: { text: 'Gone in a few bites. For a while I feel looked after. Then I feel the bag, and how flat it is.', do: c => { const id = ready(c); c.take(id); c.eat(KCAL[id]); c.lift(3); c.scare(5); }, log: 'Ate the last of the food' } },
      { label: 'Make it last an hour', doing: 'Eating very slowly', min: 60, met: 1.2, pose: 'stand', note: 'It costs the hour as well', then: { text: 'Crumb by crumb, like a man at a fancy restaurant. It’s no bigger that way, but there’s a lot more of it.', do: c => { const id = ready(c); c.take(id); c.eat(KCAL[id]); c.lift(7); c.tire(-2); }, log: 'Spent an hour eating the last of the food' } },
      { label: 'Bury it at the bottom of the bag', note: 'I’ll think about it all day', then: { say: ['Not yet. I’ll know it when I see it.', 'It’s worth more in there than in me. I say that now.'], do: c => { c.ease(5); c.sink(c.hungry ? 4 : 1); }, log: 'Saved the last of the food' } },
    ] },

  { id: 'ground-nest', w: 2.5, when: c => between(c, 142, 166) && c.snow < 0.01 && LIGHT(c) && c.rain < 0.3 && !c.sitting,
    title: 'A nest', text: 'A small gray bird shoots out from beside my boot. Under the moss there’s a cup of grass with speckled eggs in it, still warm, none of them bigger than the end of my thumb.',
    choices: c => [
      { label: 'Eat them all', doing: 'Eating the eggs', min: 2, met: 1.4, pose: 'kneel', p: 0.55, note: 'If they’re fresh. She’s been sitting on them for some time',
        yes: { text: 'One swallow each, warm and rich. The bird sits in a spruce and tells everybody.', do: c => { c.eat(45); c.sink(2); }, log: 'Emptied a nest and ate the eggs' },
        no: { text: 'The first one was nearly a bird. I put my hand over the rest for a moment, and then I put it back in my pocket.', do: c => { c.eat(8); c.sink(7); }, log: 'Opened an egg too late' } },
      { label: 'Take one and leave her the others', min: 1, met: 1.4, pose: 'kneel', note: 'Hardly a taste, and she may not come back', then: { say: ['A taste of yolk, and it’s over. I’m not sure either of us feels better.', 'She’ll count them. I would.'], do: c => { c.eat(10); c.sink(1); }, log: 'Took one egg out of a nest' } },
      { label: 'Back off and see if she returns', min: 15, met: 1.2, pose: 'look', p: 0.7, note: 'I go without, and I sit still for it',
        yes: { text: 'She comes back in short hops, pretending to be on other business, and then she’s just a bit of moss with an eye.', do: c => { c.lift(6); c.ease(4); }, log: 'Watched a bird go back to her eggs' },
        no: { say: 'She stays up in the branches, ticking at me. I’m too close, I look like trouble, and we both know it.', do: c => c.sink(1) } },
      { label: 'Step over and keep going', note: 'That was the only egg I’ll see for a while', then: { say: 'Bad place for a house. I nearly put my foot through it.' } },
    ] },

  { id: 'grubs-under-bark', w: 1.5, when: c => (c.near.log || c.near.roots) && c.temp > 42 && c.snow < 0.01 && LIGHT(c),
    title: 'White grubs', text: ['A slab of bark comes off the old wood in my hand. Behind it, fat white grubs, all trying to be somewhere else.', 'I peel back some loose bark to see what’s home. Grubs, white as candle wax, curled up in the soft wood.'],
    choices: c => [
      { label: 'Eat a couple as they are', min: 1, met: 1.3, pose: 'kneel', p: 0.65, note: 'Raw, and they wriggle',
        yes: { say: ['It pops. Then it’s nuts and cream, if I don’t think.', 'Not bad. I wish I hadn’t looked it in the face.'], do: c => { c.eat(20); c.learn('plants', 0.02); }, log: 'Ate raw grubs' },
        no: { text: 'The first goes down. The second tries to come back up, and brings the first one with it.', do: c => { c.sink(4); c.ill(0.12); }, log: 'Tried a raw grub and lost' } },
      c.fire && { label: 'Roll them in the hot ashes', min: 9, met: 1.6, pose: 'kneel', note: 'They shrink to almost nothing', then: { text: 'They stiffen up and go golden. Bacon rind, I decide, and I’m careful not to decide again.', do: c => { c.eat(24); c.lift(4); }, log: 'Toasted grubs in the ashes' } },
      { label: 'Dig for bait', min: 10, met: 2, pose: 'kneel', sound: 'peel', note: 'Fish like them better than I do, but there’s no fish yet', then: { text: 'They back down their tunnels faster than I can dig. The one I get goes in my bag, and I try to remember which pocket.', do: c => c.give('grubs', 1), log: 'Dug a grub out of old wood for bait' } },
      { label: 'Put the bark back', note: 'Something to eat, if I ever get that far', then: { say: ['Sorry to disturb you.', 'I’m not there yet. I know where they live.'] } },
    ] },

  { id: 'spruce-gum', w: 1, when: c => c.near.spruce > 0 && LIGHT(c) && c.rain < 0.3,
    title: 'Spruce gum', text: ['An old scar on the spruce has bled and dried. There’s a lump of pitch on it, hard and amber. People used to chew this.', 'Beads of old pitch on the spruce bark, hard as glass. Gum, if you know how. I know roughly how.'],
    choices: c => [
      { label: 'Snap off a piece and chew', min: 4, met: 1.4, pose: 'reach', p: c => (c.temp < 25 ? 0.35 : 0.55), note: 'It either comes together or it doesn’t',
        yes: { say: ['Dust, dust, bitter dust, and then suddenly gum. Pink, too.', 'It holds. Something to do with my mouth besides talk to myself.'], do: c => { c.lift(5); c.ease(3); }, log: 'Chewed spruce gum' },
        no: { say: ['It goes to sand and glues itself to every tooth I own.', 'Turpentine. I’ll be tasting that until tomorrow.'], do: c => c.sink(3) } },
      { label: 'Warm it in my hand first', min: 14, met: 1.4, pose: 'reach', p: 0.85, note: 'Slower, and pitch doesn’t wash off',
        yes: { text: 'It softens, and chews up well once the bitter part is spat out. My hand now sticks to everything I touch, which is most things.', do: c => { c.lift(5); c.learn('plants', 0.03); }, log: 'Made gum out of spruce pitch' },
        no: { say: 'It melts into my palm and stays there. No gum. One very sticky hand.', do: c => c.sink(2) } },
      c.fire && { label: 'Throw it on the fire', min: 2, met: 1.6, pose: 'reach', note: 'Burns hot and smokes black', then: { say: 'It spits, flares up yellow, and stinks beautifully.', do: c => { c.burn(1.12); c.lift(1); } } },
      { label: 'Leave the scar covered', note: 'Nothing for me', then: { say: ['That’s its bandage. I’d want mine left on.', 'Not today. I like my teeth.'] } },
    ] },
];
