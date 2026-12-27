// Moments where he finds something. Modest things: the woods are not a store. What people left behind is rare.
const about = c => c.light > 0.35 && !c.sitting && !c.roof && !c.camp && c.bank > 1;      // out and about, on dry land, and able to see
const ground = c => about(c) && c.snow < 0.02;                                             // and the ground is bare
const nearest = (c, r, test) => { let best = null, far = r; for (const o of c.g.world.near(c.g.p.x, c.g.p.z, r)) { const d = Math.hypot(o.x - c.g.p.x, o.z - c.g.p.z); if (!o.gone && d < far && test(o)) { best = o; far = d; } } return best; };
const used = (c, o, k, n = 1) => { if (o && o.left) { o.left[k] = (o.left[k] || 0) + n; c.g.world.change(o, {}); } };      // so the same tree or log does not give it twice
const rotten = c => nearest(c, 6, o => o.kind === 'log' && o.rotten && !(o.left && o.left.grubs));
const young = c => nearest(c, 6, o => o.kind === 'sapling');
const blade = c => ['axe', 'knife', 'hatchet'].map(id => c.g.stack(id)).find(s => s && s.dull > 0.08);

export default [
  { id: 'shed-antler', w: 0.6, rest: 70, when: ground,
    title: 'Half a crown', text: ['A moose antler in the moss, just the one. Green along the edge, and something small has been gnawing the points.', 'What I took for a gray root is a moose antler. He dropped it some winter ago and walked off lighter.'],
    choices: c => [
      { label: 'Knock the points off with a rock', min: 14, met: 4.5, pose: 'kneel', sound: 'stone', p: 0.6, note: 'Good for tools. Loud work, and slow',
        yes: { text: 'Two points come away clean. Everything with ears knows where I am, but they’ll make an awl or a hook.', do: c => { c.give('bone', 2); c.tire(2); }, log: 'Broke the points off an old moose antler' },
        no: { text: ['The rock breaks before the antler does. I can see why they fight with these.'], do: c => { c.tire(3); c.sink(1); } } },
      { label: 'Hang it in a tree as a signpost', min: 4, met: 3, pose: 'reach', sound: 'wood', note: 'Easy to find again. No use as tools up there',
        then: { say: ['It looks like the tree is thinking of becoming a moose.', 'Turn left at the antler. Now I have an address.'], do: c => { c.note('antler', 'Where I hung the antler'); c.lift(3); }, log: 'Hung a moose antler in a tree to steer by' } },
      { label: 'Leave it to the mice', note: 'They were here first, and I have enough to carry', then: { say: ['They’ve put more work into it than I have.', 'It’ll be gone in a few years. They’re in no hurry.'] } },
    ] },

  { id: 'old-can', w: 0.15, rest: 300, when: c => ground(c) && !c.has('tin'),
    title: 'Rust in the moss', text: 'The rim of a tin can, sunk in the moss. No road, no cabin. Somebody ate lunch here, a long time before me.',
    choices: () => [
      { label: 'Dig it out', min: 4, met: 2.4, pose: 'kneel', sound: 'rustle', p: 0.5, note: 'It could be all rust. The moss is wet',
        yes: { text: 'Brown all over, but it holds when I squeeze it. I knock out the dirt and a beetle. The beetle is not pleased.', do: c => { c.chill(0.05); c.give('tin'); c.lift(5, 'find'); }, log: 'Dug an old tin can out of the moss' },
        no: { text: 'I lift, and the rim comes up by itself. The rest of the can is a brown stain. My knees are soaked.', do: c => { c.chill(0.12); c.sink(2); }, log: 'Dug up what used to be a tin can' } },
      { label: 'Look around for what else he left', min: 25, met: 2.6, p: 0.3, note: 'Men who leave one thing often leave two',
        yes: { text: ['A ring of black stones, grown over, on a level spot out of the wind. He knew how to pick a camp. The can fell apart when I stepped back on it.'], do: c => { c.note('oldcamp', 'Where I found the old camp'); c.lift(4); c.learn('shelter', 0.05); }, log: 'Found the fire ring of some old camp' },
        no: { say: ['One can. He was tidier than I gave him credit for.', 'Nothing. By now I’ve lost the can too.'], do: c => c.tire(2) } },
      { label: 'Let it rust', note: 'Nothing gained, no wet knees', then: { say: ['Funny. I feel less alone, and it’s only a can.', 'I hope it was peaches.'], do: c => c.ease(3) } },
    ] },

  { id: 'old-snare', w: 0.2, rest: 200, when: c => ground(c) && !c.g.body.off.boots && (c.near.spruce || c.near.willow),
    title: 'Somebody’s snare', text: 'Something plucks at my bootlace. A loop of brass wire, nearly black, still tied to its stub. Whoever set it stopped coming years ago.',
    choices: c => [
      { label: 'Work the wire loose by hand', min: 9, met: 1.8, pose: 'kneel', p: () => 0.5 - c.numb * 0.3 + c.skill('knots') * 0.02, note: 'Old wire hates being bent',
        yes: { text: 'One turn at a time, and it lets go of the wood in one piece. It has a few more hares in it.', do: c => { c.give('wire'); c.learn('knots', 0.04); }, log: 'Took the wire from an old trapper’s snare' },
        no: { text: ['It snaps at the last kink. Now I have two short wires that are no good to anyone.'], do: c => c.sink(2) } },
      c.has('axe') && { label: 'Chop the stub off, wire and all', min: 3, met: 4, pose: 'chop', sound: 'chop', note: 'Quick and sure, but wire is hard on an edge',
        then: { text: 'Three blows, and one of them rings. The wire is mine, and there’s a bright nick in the axe.', do: c => { c.give('wire'); c.dull(0.18); }, log: 'Chopped an old snare free, and nicked the axe on it' } },
      { label: 'Read where he set it', min: 12, met: 1.8, pose: 'kneel', note: 'He knew hares. The wire stays, too brittle to touch twice',
        then: { text: 'Between two bushes, a fist off the ground, where there’s only one way through. I flatten the loop so it won’t catch anything for nobody.', do: c => { c.learn('hunt', 0.08); c.note('snare', 'Where I found the old snare'); }, log: 'Studied an old snare and how it was set' } },
      { label: 'Step out of it and go on', then: { say: ['It caught something in the end. It let me go.', 'I check the next few steps more carefully.'] }, note: 'No time lost. It stays set' },
    ] },

  { id: 'pitch-snag', w: 1, when: c => about(c) && c.near.snag && c.rain < 0.3,
    title: 'A bleeding tree', text: ['A dead spruce with old pitch down one side, set hard in yellow lumps. It smells like a church on fire.', 'This dead spruce bled a lot before it quit. The pitch has dried on it like candle wax.'],
    choices: c => [
      c.edge && { label: 'Shave off the pitchy wood', min: 10, met: 3, pose: 'reach', sound: 'carve', note: 'Burns like a torch. It’ll gum up the blade',
        then: { text: ['Long yellow curls, sticky as jam. My blade is a mess, and so am I, but the next fire will be an easy one.'], do: c => { c.give('curls', 2, 0.03); c.dull(0.08); c.learn('fire', 0.03); }, log: 'Shaved pitch wood off a dead spruce' } },
      { label: 'Chew a piece', min: 2, met: 1.3, pose: 'reach', p: 0.55, note: 'Spruce gum, if it’s hard enough. Glue, if it isn’t',
        yes: { say: ['Dust, then bitter, then it turns to gum. An hour of something to do with my jaw.'], do: c => c.lift(4), log: 'Chewed spruce gum all the way along' },
        no: { say: ['Still soft in the middle. My teeth are now one tooth.', 'It has glued itself to everything I own in there.'], do: c => c.sink(2) } },
      { label: 'Give the trunk a good shove', min: 1, met: 6, pose: 'reach', sound: 'snap', p: 0.45, note: 'Dry branches might come down. So might the top',
        yes: { say: ['A rattle, and an armload of dry branches around my boots.'], do: c => { c.wood('sticks', 2); c.winded(8); }, log: 'Shook firewood out of a dead spruce' },
        no: { text: 'It creaks somewhere high up and the whole top leans out over me. I leave backwards, through a bush. The tree stays up.', do: c => { c.scare(10); c.tear(0.06); }, log: 'Shoved a dead tree, and thought better of it' } },
      { label: 'Remember it for a wet day', note: 'If I can find it again when I need it', then: { say: 'There’ll be a morning when nothing else will burn.', do: c => c.note('pitch', 'Where I saw the pitchy spruce') } },
    ] },

  { id: 'birch-shelf', w: 1, when: c => about(c) && c.near.birch && c.temp > 25,
    title: 'Shelves on a birch', text: ['Pale fungus on a birch, stacked like plates, smooth on top and corky underneath. The tree is on its way out.'],
    choices: c => [
      blade(c) && c.edge && { label: 'Cut a strip and strop my blade on it', min: 14, met: 1.8, pose: 'reach', sound: 'carve', note: 'Barbers did it once. It’s slow, and no whetstone',
        then: { text: 'Back and forth till my arm is bored. It won’t mend a nick, but the edge has some bite again.', do: c => { const s = blade(c); if (s) s.dull = Math.max(0, s.dull - 0.12); c.tire(1); }, log: 'Stropped a blade on birch fungus' } },
      { label: 'Pull at the bark around them', min: 4, met: 3, pose: 'reach', sound: 'peel', p: 0.6, note: 'A sick birch lets go of its bark. Maybe of more than that',
        yes: { say: 'It comes off in big loose sheets, with no fight at all.', do: c => { c.give('bark', 4, 0.15); used(c, nearest(c, 6, o => o.kind === 'birch'), 'bark', 2); }, log: 'Peeled a dying birch' },
        no: { text: ['A dead limb lets go up there and bursts beside me, soft as cake. I have wet rot in my hair and down my neck.'], do: c => { c.chill(0.1); c.damp(0.06); c.scare(4); }, log: 'Got a rotten birch limb down the neck' } },
      { label: 'Nibble a corner', min: 1, met: 1.2, pose: 'reach', p: 0.3, note: 'I’m fairly sure which one this is',
        yes: { say: ['Bitter as a tax letter, and like chewing a cork. But my stomach takes it.'], do: c => { c.eat(8); c.learn('plants', 0.06); } },
        no: { say: 'So bitter that I spit for a hundred steps. Even the beetles leave this side alone.', do: c => { c.sink(2); c.learn('plants', 0.03); } } },
      { label: 'Keep well clear of that tree', note: 'Nothing gained, nothing on my head', then: { say: ['Good place not to sleep under.', 'The fungus has the table set. I’m not staying for it.'] } },
    ] },

  { id: 'grub-log', w: 1.4, when: c => ground(c) && c.temp > 38 && !!rotten(c),
    title: 'The log gives way', text: ['My boot goes through a rotten log. Inside, fat white grubs, curled up and surprised.', 'A slab of rotten log slides off under my foot. White grubs underneath, as thick as my little finger.'],
    choices: c => [
      { label: 'Pick them out for bait', min: 9, met: 2.2, pose: 'kneel', sound: 'wood', note: 'Fish love them. It means kneeling in the wet',
        then: { text: ['I get most of them. A few dig down faster than I do. My knees are wet through, and something in my bag is moving.'], do: c => { used(c, rotten(c), 'grubs', 2); c.give('grubs', c.roll(0.5) ? 6 : 4); c.chill(0.08); }, log: 'Gathered grubs out of a rotten log' } },
      { label: 'Eat a few, right here', min: 3, met: 1.4, pose: 'kneel', p: 0.7, note: () => (c.hungry ? 'I’m hungry enough' : 'Fat is fat. Raw is raw'),
        yes: { say: ['Not bad. Like butter that has been told about nuts.', 'I bite before I think. That seems to be the trick.'], do: c => { used(c, rotten(c), 'grubs'); c.eat(45); c.lift(1); }, log: 'Ate grubs, and lived' },
        no: { text: 'The third one is mostly what it had for breakfast. It goes down, but it doesn’t lie quiet.', do: c => { used(c, rotten(c), 'grubs'); c.eat(25); c.ill(0.12); c.sink(4); }, log: 'Ate a grub that didn’t agree' } },
      { label: 'Set the slab back on top', min: 1, met: 2, pose: 'kneel', sound: 'wood', note: 'They’ll keep, unless a bear has the same idea',
        then: { say: ['Lid on. I know where the pantry is.'], do: c => c.note('grubs', 'Where I left the grubs'), log: 'Left a log full of grubs for later' } },
    ] },

  { id: 'cone-heap', w: 1.2, when: c => ground(c) && c.near.spruce > 2 && (c.season === 'summer' || c.season === 'fall'),
    title: 'Years of leftovers', text: ['A heap of cone scales under a spruce, up to my knee. Some squirrel’s family has eaten at this table for years.', 'The ground goes soft. I’m standing in a squirrel’s heap of old cone scales, with green cones tucked in all over.'],
    choices: c => [
      { label: 'Dig out cones and pick the seeds', min: 28, met: 2, pose: 'kneel', sound: 'rustle', note: 'Tiny seeds, sticky fingers. A lot of sitting still',
        then: { text: ['Half an hour for a pinch of seeds and ten black fingers. I have new respect for squirrels.'], do: c => { c.eat(30); c.learn('plants', 0.03); c.lift(1); }, log: 'Picked spruce seeds out of a squirrel’s hoard' } },
      { label: 'Try the mushrooms it hung out to dry', min: 5, met: 1.8, pose: 'reach', p: 0.55, note: 'Squirrels can stomach some that I can’t',
        yes: { say: ['Leather with a taste of cellar. I chew for a long time and feel like a thief.'], do: c => { c.eat(25); c.lift(2); }, log: 'Stole a squirrel’s dried mushrooms' },
        no: { text: 'It tastes all right. Then my stomach starts asking questions. The squirrel could have put up a sign.', do: c => { c.eat(8); c.ill(0.3); c.sink(3); }, log: 'Ate a squirrel’s mushroom and was sorry' } },
      { label: 'Mark the place and leave it be', note: 'Where there’s a pantry, there’s an owner', then: { say: ['I’ll come back when it’s home. It won’t like that.'], do: c => c.note('heap', 'Where I found the cone heap'), log: 'Found a squirrel’s larder' } },
    ] },

  { id: 'empty-nest', w: 1.1, when: c => about(c) && c.leaves < 0.6 && c.season !== 'summer' && (c.near.willow || c.near.birch) && c.rain < 0.2 && c.falling < 0.2,
    title: 'A house to let', text: ['A bird’s nest in a fork, at the height of my chest. Grass and hair, woven tight. Nobody has been home since summer.'],
    choices: c => [
      { label: 'Take the whole thing', min: 1, met: 1.6, pose: 'reach', p: 0.65, note: 'Good tinder, as long as nobody stayed behind',
        yes: { say: ['Dry right through, and it fits in one hand. Months of work, and it’ll burn for a minute.'], do: c => c.give('grass', 1, 0.06), log: 'Took an old bird’s nest for tinder' },
        no: { text: ['Dry, yes. Also lived in. By the time I’ve put it away, something is walking up my arm in several places.'], do: c => { c.give('grass', 1, 0.06); c.sink(4); }, log: 'Took an old nest for tinder, and its fleas along with it' } },
      { label: 'Feel inside first', min: 1, met: 1.4, pose: 'reach', p: 0.4, note: 'Voles climb, and they like a ready made pantry',
        yes: { text: 'It’s full to the brim. Some vole has been hauling rose hips up here, one at a time.', choices: () => [
          { label: 'Take half', min: 2, met: 1.4, pose: 'reach', note: 'A mouthful for me, and it still has a winter', then: { say: 'Fair rent, I’d say. The vole wasn’t asked.', do: c => { c.give('hips'); c.lift(2); }, log: 'Split a store of rose hips with a vole' } },
          { label: 'Take it all, nest too', min: 3, met: 1.6, pose: 'reach', note: 'Food and tinder. It has been handled by a vole', then: { say: ['I leave a bare fork and tell myself it was a rich vole.'], do: c => { c.give('hips', 2); c.give('grass', 1, 0.1); c.ill(0.06); c.sink(2); }, log: 'Cleaned out a vole’s winter store' } },
          { label: 'Close it up again', note: 'It climbed all this way for them', then: { say: ['Sleep well, whoever you are.'], do: c => c.lift(3), log: 'Left a vole its rose hips' } }] },
        no: { say: ['Droppings, old and wet. The bottom comes apart in my fingers, and there goes the tinder.', 'An empty nest, now with a hole in it.'], do: c => c.sink(1) } },
      { label: 'Study how it’s made', min: 8, met: 1.3, note: 'Nothing for the bag, but there’s a trick in it', then: { say: ['Every end tucked under the next. No hands, one beak. I’ve got no excuse.'], do: c => { c.learn('knots', 0.06); c.lift(2); }, log: 'Took a lesson in weaving from a bird' } },
    ] },

  { id: 'moose-hair', w: 1.2, when: c => about(c) && c.season === 'spring' && c.temp < 60 && (c.near.spruce || c.near.birch),
    title: 'A winter coat', text: ['Moose hair on a rough trunk, gray mats of it, rubbed off at the height of my shoulder. Somebody was itching.'],
    choices: c => [
      { label: 'Stuff some in my sleeves and boots', min: 4, met: 1.8, pose: 'reach', note: 'Warm stuff. It smells of moose, and soon so will I',
        then: { text: ['Every hair is hollow, and it works. I’m warm, I itch, and anything downwind now thinks a moose is walking around on two legs.'], do: c => { c.thaw(0.25); c.lift(2); c.smell(); }, log: 'Stuffed moose hair in both boots' } },
      { label: 'See which way it went', min: 14, met: 3, p: () => 0.35 + c.skill('hunt') * 0.04, note: 'Tree to tree, if it went on itching',
        yes: { text: 'More hair on the next trunk, and the next. Then droppings, and bitten willow. This isn’t a visit. It comes through here often.', do: c => { c.learn('hunt', 0.07); c.note('moose', 'Where I saw the moose rubs'); }, log: 'Followed moose hair from tree to tree' },
        no: { say: ['One tree, one itch. After that it left no address.'], do: c => c.tire(2) } },
      { label: 'Leave it on the tree', note: 'My hands stay clean. Fingers stay as they are', then: { say: ['Some jay will line a nest with that, and be warmer than me.'] } },
    ] },

  { id: 'straight-sapling', w: 1.1, when: c => about(c) && c.snow < 0.1 && !!young(c),
    title: 'One in a hundred', text: ['A young spruce as straight as a plumb line. Everything else around here leans on something.'],
    choices: c => { const o = young(c), at = o && { x: o.x, z: o.z }; return [
      o && (c.edge || c.has('saw')) && { label: 'Cut it now', min: c.has('axe') || c.has('saw') ? 3 : 8, met: 4.8, pose: 'chop', sound: 'chop', at, reach: 1.4, note: 'A fine pole or spear. I’ll be carrying it, though',
        then: { text: 'Down in a moment. It took thirty winters to get that straight. Now it’s on my shoulder, catching on every branch.', do: c => { c.g.world.change(o, { gone: true }); c.g._cover = null; c.g.addThing({ type: 'stump', kind: 'sapling', x: o.x, z: o.z, scale: 0.5 }); c.g.emit('fell', { o }); c.give('pole', 1, 0.6); c.tire(1); }, log: 'Cut a perfectly straight young spruce' } },
      { label: 'Bend it over and feel the spring', min: 2, met: 4, pose: 'reach', at, reach: 1.4, p: 0.55, note: 'It might teach me something. It might hit me',
        yes: { say: ['Down to the ground and back up, quick as a whip. That would lift a hare clean off its feet.'], do: c => { c.learn('knots', 0.05); c.lift(2); }, log: 'Tried the spring of a young spruce' },
        no: { say: ['It slips my grip and slaps me across the face with a wet branch. The tree is fine.'], do: c => { c.sink(2); c.chill(0.03); } } },
      { label: 'Let it stand till I need it', note: 'Nothing to carry. It’ll be a walk to get it', then: { say: ['Don’t start leaning.', 'It has waited this long.'], do: c => c.note('sapling', 'Where I saw the straight spruce') } },
    ]; } },

  { id: 'waxy-stone', w: 0.5, rest: 60, when: c => ground(c) && c.temp > 30 && !c.has('chert') && (c.near.stones || c.near.rock) && c.bank < 25,
    title: 'Not like the others', text: ['One stone among the gray ones has a shine to it, like cold candle wax. I turn it over with my boot. Chert, maybe.'],
    choices: () => [
      { label: 'Break it open here', min: 7, met: 3, pose: 'kneel', sound: 'stone', p: 0.45, note: 'Light flakes if it’s good, gravel if frost got to it first',
        yes: { text: 'It rings, and splits like glass. Two flakes worth keeping, thin enough to see light through. The rest is crumbs.', do: c => { c.give('flake', 2); c.learn('carving', 0.04); }, log: 'Struck two good flakes off a stone' },
        no: { text: ['A dull clack, and it falls into little cubes. The frost broke it years ago. It just hadn’t been told.'], do: c => { c.sink(2); c.learn('carving', 0.02); }, log: 'Broke a promising stone into gravel' } },
      { label: 'Carry it home whole', min: 1, met: 2, pose: 'kneel', sound: 'stone', note: 'Weight in the bag, and time to do it properly',
        then: { say: ['Every man alone in the woods ends up with a favorite rock.'], do: c => c.give('chert'), log: 'Picked up a good piece of chert' } },
      { label: 'Kick it along for a while', min: 5, met: 2.6, note: 'I’ll lose it. That’s the game',
        then: { say: ['Eleven good kicks, then a bush. Best game I’ve had all week.', 'It lasts until the first bush. I look for it longer than I’d admit.'], do: c => c.lift(4), log: 'Kicked a stone along like a schoolboy' } },
    ] },

  { id: 'own-bootprint', w: 1, rest: 40, when: c => ground(c) && !c.g.body.off.boots && c.temp > 34 && c.rain < 0.2 && c.bank < 40 && c.g.t - c.g.began > 3 * 1440,
    title: 'A bootprint', text: ['A man’s bootprint in the mud. My heart jumps. Then I set my boot in it, and it fits.', 'Somebody has walked here. I’m halfway through a greeting before I know the heel. It’s mine.'],
    choices: c => [
      { label: 'Follow myself for a bit', min: 12, met: 3, p: 0.5, note: 'I’d like to know how I walk when I’m not looking',
        yes: { text: ['I drift left. Around every tree, always left. No wonder this place keeps moving.'], do: c => { c.ease(6); c.learn('hunt', 0.05); }, log: 'Tracked myself, and found that I drift left' },
        no: { say: ['I lost me at the first patch of moss. I’d make a poor detective, or a good fugitive.'], do: c => { c.tire(2); c.feet(0.15); } } },
      { label: 'Say good day to him anyway', min: 1, met: 1.2, pose: 'stand', p: 0.6, note: 'It’s good to hear a voice. Or it isn’t',
        yes: { say: ['He seems all right. Bit quiet.', 'We agree about the weather.'], do: c => c.lift(5), log: 'Had a word with an old bootprint' },
        no: { say: 'My voice comes out cracked. I hadn’t noticed how long it’s been.', do: c => c.sink(4), log: 'Spoke out loud, and it sounded strange' } },
      { label: 'Scratch an arrow beside it', min: 2, met: 1.8, pose: 'kneel', note: 'So the next one along knows the way. That’ll be me', then: { say: ['There. Directions, from me, for me.'], do: c => { c.note('print', 'Where I met my own bootprint'); c.feet(0.1); } } },
      { label: 'Walk on', note: 'It’s only mud', then: { say: ['Nobody. It’s all right. I had nothing to offer him.', 'For a second there I was wondering if I should shave.'] } },
    ] },
];
