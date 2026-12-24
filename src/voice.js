// What goes through the character's head. Most of what the player learns comes this way: a short thought that says what
// is wrong or what just happened, the way a person would think it. Several ways to say each, so they do not wear out.
export const THINK = {
  // lighting a fire
  damp: ['Damn. This stuff’s too damp.', 'It just blackens. Too wet to catch.', 'Come on... no. I need something drier than this.', 'Wet tinder. Of course it’s wet.', 'Might as well strike sparks at a sponge.', 'This was dry an hour ago. Wasn’t it?', 'Nope. Damp right through.', 'Should’ve kept this inside my shirt.', 'It wants to. It’s just too wet.'],
  giveUp: ['This is going nowhere. Birch bark lights even when it’s damp. Or shave some dry wood.', 'Stop. I’m wasting my strength. I need dry tinder and something overhead.', 'Okay. Stop. Think. What’s dry around here?', 'Doing it harder won’t make it drier.', 'Enough. Go find something that actually burns.'],
  rained: ['Every spark drowns. I need something over this.', 'Not in this rain. Not without a roof on it.', 'Damn rain. It puts them out before they land.', 'It’s like striking sparks in a bathtub.', 'Roof first, then fire. I know better than this.', 'The rain wins this one.'],
  blown: ['The wind keeps stealing my sparks.', 'Need to block this wind. Rocks, my back, anything.', 'Gone before they even land. Stupid wind.', 'Wrong side of the wind. Again.', 'If I put a wall of rocks here, this would work.', 'Every single spark goes sideways.'],
  numb: ['My fingers won’t do what I tell them.', 'Can’t even feel the rod. Warm the hands first.', 'Dropped it again. My hands are too cold for this.', 'Hands. Come on, hands.', 'Under the armpits for a minute, then try again.'],
  drill: ['Smoke, brown dust, no coal. My arms are on fire at least.', 'Almost. I smelled it that time.', 'Keep the bow level. Again.', 'Up, down, up, down. Don’t stop, don’t stop... stopped.', 'Smoke isn’t fire. Keep going.', 'My shoulders are going to hate me tomorrow.'],
  spark: ['So close. Again.', 'Sparks, a bit of smoke, nothing.', 'Come on. Catch.', 'One good one. That’s all I need.', 'Right on it, and nothing.', 'Closer. Scrape slower, press harder.', 'Patience.', 'It glowed. I swear it glowed.', 'That one landed. Come on.'],
  noTinder: ['Nothing left to light. I need more tinder.', 'That was the last of the tinder. Damn.', 'Nothing fine left in there. Bark, grass, shavings, anything.', 'I’ve burned through all of it. Back to the birches.'],
  catches: ['Yes! It’s climbing into the twigs.', 'There it is. Easy now, easy.', 'Got it. Look at that.', 'Ha! Fire.', 'Look at you. Look at you go.', 'That’s it. That’s the best thing I’ve seen all day.', 'It’s crackling. Oh, that’s a good sound.', 'Still got it.'],
  catchesBare: ['It’s lit! Twigs, quick, where are my twigs?', 'Yes! No, no, don’t die, I need twigs.', 'Flame! Tiny, tiny flame. Feed it, quick.', 'It’s going! Thin stuff, now, before it isn’t.'],
  // keeping one
  tooBig: ['Too much, too soon. I’m going to choke it.', 'That’s a big piece for such a little fire.', 'Smaller. It has to work up to that.', 'I’m impatient. The fire doesn’t care.'],
  embers: ['Just coals now. Lay some wood on them and it’ll come back.', 'Flames are gone, but it’s still red under there. Sticks, now.', 'Coals. Good, hot ones. I can bring that back.'],
  rainedOut: ['The rain got it. It needs a roof next time.', 'Drowned. Under the thick trees, or under a tarp.', 'Well, the rain won that one.'],
  starved: ['That’s too thick for a flame this small. It needs twigs.', 'It’s licking at the wood and not biting. More twigs.', 'Thin stuff under there, quick, or it burns out from under.'],
  hiss: ['Listen to it hiss. That wood’s still wet.', 'More steam than smoke. I should dry these by the fire first.', 'Hissing like a cat. That’s water boiling out.', 'Smoke in my eyes. Serves me right for burning wet wood.', 'That one was lying in the moss too long.'],
  low: ['Two or three good pieces would bring that back.', 'Getting low. If I let it die now, I have to start all over.', 'Fire’s hungry. Where’s that wood?', 'Don’t you go out on me.', 'Those flames are looking short.', 'Down to the red part. It needs wood soon.', 'It’s eating faster than I am.'],
  out: ['Damn. It’s out.', 'And there it goes. Cold and dark.', 'No, no... out. Start again.', 'Well. That’s that, then.', 'Ash. I turned my back for one minute.', 'Out. All that work, and out.', 'And it got quiet. I hate that kind of quiet.'],
  gust: ['Damn wind nearly had it.', 'That gust flattened it. It needs a wall.', 'Hey! No. Leave it alone.', 'One more like that and I’m starting over.', 'The wind found it.'],
  outAsleep: ['So cold. The fire’s out.', 'Can’t feel my toes. The fire died on me.', 'Something’s wrong. Cold. It’s the fire.', 'Black and cold. How long has it been out?'],
  lowAsleep: ['Fire’s nearly gone. Up. Feed it.', 'Getting chilly. It wants more wood.', 'Only coals left. Get up, just for a minute.', 'Sleep later. Fire first.'],
  allWood: ['That’s all the wood I’ve got.', 'And that’s the last of it.', 'Woodpile’s gone.', 'Nothing left but bark dust.', 'That’s everything. I need to go get more.'],
  // the pack
  full: ['No room. It can stay on the ground for now.', 'Can’t fit it. Something has to come out first.', 'Pack’s stuffed. I’ll leave it here.', 'Nope. Not without leaving something behind.', 'It won’t go. I’ve tried it three ways.', 'Leave it. It’s not going anywhere.'],
  heavy: ['My back says no.', 'That’s more than I can carry. Leave it.', 'Too heavy. Two trips, then.', 'I’m not twenty anymore.', 'If I pick that up, I’m not walking anywhere.', 'Greedy. Put something down.'],
  // the body
  shiver: ['Can’t stop shivering. I need heat, now.', 'My teeth won’t quit chattering.', 'This is getting bad. Fire. Get to the fire.', 'Shaking so hard I bit my tongue.', 'Move. Keep moving. Or get warm. One of those.', 'My whole body’s buzzing. That’s not good.', 'I can hear my own teeth.'],
  sweat: ['Shirt’s soaked. I’ll pay for that when the sun goes.', 'Slow down. Sweat now, freeze later.', 'Dripping. Take a layer off before it soaks through.', 'Too warm, too fast. The cold loves a wet shirt.', 'Ease up. It’s not a race.'],
  thirst: ['My mouth’s like bark. I need water.', 'When did I last drink?', 'Head’s starting to pound. Water.', 'Tongue’s sticking to my teeth.', 'Drink before you need to. I forgot to do that.', 'All I can think about is that stream.'],
  hunger: ['Berries by the stream, maybe. Or a snare for tonight.', 'Weak arms. I need to eat before I do anything heavy.', 'My stomach’s talking to me again.', 'I keep thinking about bacon.', 'Running on fumes. There has to be something to eat out here.', 'What I’d give for one greasy diner breakfast.', 'Berries, fish, anything.', 'Everything takes twice the effort on an empty stomach.'],
  numbed: ['Can’t feel the ends of my fingers. No knife work like this.', 'Fingers are going stiff. Pockets, or fire.', 'I can’t feel my fingertips.', 'White fingertips. That’s a warning.', 'Dropping things. Time to warm up.', 'Hands first. Without hands I’ve got nothing.'],
  soaked: ['Everything I’m wearing is wet. That’s how people die out here.', 'I need to get dry before dark.', 'Squelching when I walk. Great.', 'Wet wool’s still warm, a little. Only a little.', 'Wring it out, get by the fire. Now, not later.'],
  worn: ['Could just sit down here a minute. No. Get up.', 'So tired. Don’t sit. If I sit, I stay.', 'Everything’s slow. Why’s everything so slow?', 'Not cold anymore. That’s bad. That’s really bad.', 'Keep your eyes open. Keep them open.'],
  dull: ['The edge is going. It’s bouncing more than biting.', 'This needs a stone on it before I hurt myself.', 'It’s chewing the wood, not cutting it.', 'A dull edge is the one that gets you. Sharpen it.', 'That sounded wrong. Check the edge.'],
  boots: ['Wet feet. I should dry these by a fire tonight.', 'Ah! Right over the boots.', 'Wet feet. Great. Just great.', 'Cold! Cold, cold, cold.', 'Should’ve looked for a narrower spot.'],
  // the day
  dusk: ['Sun’s dropping. What do I still need before dark?', 'An hour of light, maybe. Better hurry.', 'Shadows are getting long. Whatever I’m doing, finish it.', 'Light’s going gold. Pretty. Also a deadline.', 'Last call for firewood.', 'It gets dark slowly here, and then all at once.'],
  dark: ['And there goes the light. I can hardly see my hands.', 'Dark. Really dark. Should have done more by now.', 'Can’t see a thing past my own arm.', 'I’d forgotten what real dark is like.', 'Every tree’s the same tree now.', 'Small steps. A twisted ankle out here is no joke.'],
  darkFire: ['Dark now. The fire makes the trees move.', 'Night. Stay close to the fire.', 'One little circle of light, and that’s the whole world.', 'Whatever’s out there can see me a lot better than I can see it.', 'Dark all around, and warm right here. I’ll take it.', 'Fire makes any place a home.'],
  rain: ['Here it comes. Is my wood covered?', 'Rain. Keep the dry stuff dry.', 'First drops. Move.', 'There it is. Hood up, head down.', 'I was hoping I was wrong about that.', 'Rain on the leaves. It’d be nice if I were indoors.'],
  packRain: ['Damn, my pack’s sitting out in this.', 'My pack! Everything in it is getting wet.', 'Leave the pack in the rain, why don’t you.', 'That pack’s got my dry tinder in it!', 'Get that under something before it’s soup.'],
  stream: ['Is that water? Sounds like water.', 'I can hear a stream. That’s one problem solved.', 'Running water. Good. Now I know where I am, sort of.', 'There’s the stream. Water, fish maybe, and good rocks.'],
  // An hour or two before rain. A feeling to act on, never a forecast.
  sky: ['Smells like rain. I’d feel better with that firewood under something.', 'I don’t like that sky. I’d rather be under a roof for this one.', 'That wind has water in it. Maybe I’m imagining it. Probably not.', 'Sky’s gone the color of old tin. I’ve been soaked under a sky like that.', 'Something’s coming over those hills. How dry is my wood going to stay?', 'It got still. It does that right before it pours.', 'Those clouds are getting heavy. My woodpile’s sitting out in the open, isn’t it.', 'If I were up on a roof, I’d be climbing down about now.', 'Clouds are stacking up. If I’ve got a roof to finish, finish it.'],
  // looking for things
  noRock: ['Moss, roots, more moss. No rocks here.', 'Nothing. Try nearer the water.', 'Dirt. Lovely, useless dirt.', 'A pinecone. Not what I was after.', 'Soft all the way down.'],
  noStone: ['Granite, granite, quartz. None of this takes an edge.', 'Just plain rocks. Keep looking.', 'Pretty ones. Useless, but pretty.', 'I’m looking for something that breaks like glass.', 'Too coarse. It would only crumble.'],
  rotten: ['Rotten, all of it. Falls apart in my hands.', 'Punky wood. Useless.', 'It came apart like wet cake.', 'That one’s been dead longer than I’ve been alive.'],
  flakeGone: ['Snap. And that was my last flake.', 'There goes the edge. I need to strike some more.', 'Broke. Of course it did, right in the middle.', 'That’s my edge gone. Where’s that chert?'],
  flakeSnap: ['Snapped. Good thing I made a few.', 'Another flake gone.', 'Snap. Next.', 'They’re sharp, but they don’t last.'],
  noTrap: ['Nothing yet. Give it time.', 'Empty. It still hangs right, though.', 'Not today, I guess.', 'Still set. Nobody’s home.', 'Patience. They’ll come through at night.', 'Be hungry somewhere else for a while, I guess.', 'No luck. Maybe the wrong trail.'],
  robbed: ['Something got here first. Only a bit of fur left. Damn.', 'Robbed. Whatever it was, it’ll be back.', 'Hey! That was mine.', 'Tracks all around it. Somebody ate well, and it wasn’t me.'],
  noFish: ['Empty. Water and weed.', 'Nothing. I can see them out there, too.', 'Slimy, cold and empty.', 'Try a deeper spot, maybe.'],
  // jobs done, things made, food, sleep
  felledGreen: ['Down it goes. Still green, so it’ll build better than it burns.', 'Timber! ...Old habit.', 'That shook the ground. Good straight trunk, too.', 'Heavy with sap. Fine for a frame, slow in a fire.', 'Never gets old, that sound.'],
  felledDry: ['Down it goes. Dry right through. That’s tonight’s fire lying there.', 'Cracked like a rifle. Good dry wood.', 'Dead for years and still standing. Not anymore.', 'That’s a warm night, if I get it cut up.', 'Standing dead. Best firewood there is.'],
  lengths: ['That’s the last of it. Split some for the fire, keep some to build with.', 'All cut up. My back can tell.', 'A stack like that makes me feel rich.', 'Neat pile. I do like a neat pile.'],
  bough: ['Springy. Smells like Christmas.', 'Pitch all over my hands. That’s staying a while.', 'Good thick ones.'],
  bedDone: ['Four layers deep. The ground can’t reach me through that.', 'I’ve paid for worse beds than this.', 'Oh, that’s soft. Don’t lie down yet. Don’t.', 'That’ll do. That’ll do nicely.'],
  raisedDone: ['Off the ground, and it holds my weight. Boughs on top, and it’s a real bed.', 'Bounced on it. Didn’t break. Boughs next.'],
  ribs: ['The ribs are up. It looks like the bones of something.', 'Skeleton’s done. Now it needs a skin.', 'Starting to look like a place.'],
  hutDone: ['An arm deep all round. That’ll hold heat.', 'I can’t see daylight through it anywhere. Good.', 'Looks like a heap of leaves. That’s how it’s supposed to look.'],
  thatchDone: ['Row over row, like shingles. The rain will have to work to find me.', 'Thick enough. A fire in front of this would warm the whole wall.', 'Bottom to top, just like a real roof.'],
  tarpUp: ['Tight as a drum. The rain can run off both sides.', 'Not pretty, but it’s up, and I’m under it.', 'Good knots. They’ll hold.'],
  tarpDown: ['Untied and folded.', 'Rolled up. Ready to move.', 'Down and packed. Don’t forget the cord.'],
  poleUp: ['Chest high and solid. Now it needs ribs down one side.', 'That’ll hold. Ribs next, then boughs.'],
  hearth: ['A proper hearth. The stones will stay warm long after the flames.', 'Now it looks like somebody lives here.', 'Rocks in a circle. People have been doing this forever.'],
  clearFire: ['Bare earth, and nothing overhead to catch.', 'Down to the dirt. No sense burning the forest down.', 'Good spot. Tinder, twigs, sticks. In that order.'],
  cairn: ['A marker I can find again.', 'If I get turned around, I’ll look for you.'],
  post: ['Wedged and tamped. It’ll take a pull.', 'Set a thousand of these. Never with a stick before.'],
  digstick: ['Cut to a chisel point. It’ll bite.', 'Simplest tool there is. A stick, but better.'],
  shovel: ['Rough, but it holds dirt. That’ll save my hands.', 'Took a while. Every hole from now on goes quicker.', 'That’s more like it. No more digging with my fingers.'],
  flakes: ['Three clean flakes, sharp enough to shave with.', 'Look at that edge. Glass isn’t that sharp.', 'One good hit in the right place. That’s the whole trick.'],
  stoneknife: ['Bound tight. A real knife.', 'Fits my hand like it grew there.'],
  slateknife: ['Gray, thin, and sharp the whole way down.', 'My wrists ache, but that’s an edge.', 'I can grind that sharp again whenever it goes.'],
  hatchet: ['Heavy, ugly, and mine. It’ll bring down a tree.', 'People built whole villages with these. I can manage a camp.'],
  cordMade: ['Twist, twist, pass it over. My hands remember this.', 'Tugged it hard. It held.', 'More cord. There’s never enough cord.', 'Funny how a bit of string changes everything.'],
  container: ['Folded, pinned at the corners with a split twig. It holds water.', 'A box out of bark. Not a drip.'],
  figure: ['It might be a bear. It’s good to have made something.', 'Is it a bear? A dog? It’s company, whatever it is.'],
  boiled: ['A rolling boil. Safe to drink.', 'Bubbling. That’s the good kind of water.', 'Hot water. If I only had coffee. Don’t think about coffee.', 'Tastes like smoke and bark. Best drink of my life.'],
  streamDrink: ['So cold it hurts my teeth.', 'Oh, that’s good. I probably shouldn’t have, but that’s good.', 'Clear as glass. That doesn’t mean it’s clean.', 'Straight from the hills. Hope nothing died in it upstream.'],
  seepDrink: ['Cold, and it tastes of stone.', 'Gritty, but the gravel’s cleaned it some.'],
  wash: ['That’s better.', 'Cold enough to wake the dead. Better, though.', 'Clean hands. That matters more out here than it did at home.'],
  filled: ['Full. It needs boiling before I trust it.', 'That’s plenty. Now a fire to boil it on.', 'Looks clean. Looks aren’t much to go on.'],
  hare: ['A hare. Thank you. I set the snare again.', 'Got one! I’m sorry, friend. And thank you.', 'Dinner. Real dinner.'],
  squirrelGot: ['A squirrel. Small, but it’s meat.', 'Hardly a mouthful, but I’m not proud.'],
  fishGot: ['A whitefish, cold and silver.', 'Fish. Fat on it, too. I need that.', 'It worked. It actually worked.'],
  cleaned: ['Clean work. Now it needs a fire.', 'Messy job. Done. Don’t leave the guts near camp.', 'Waste nothing.'],
  roasted: ['That smell. Oh, that smell.', 'Black on the outside, perfect in the middle.', 'Slow down. Chew.'],
  berries: ['Blue fingers, blue tongue. Worth it.', 'Sweet, and gone too fast.', 'I could stand here and eat these all day. That’s the problem.'],
  tooFull: ['Full. More would sit like a stone.', 'Can’t. Not one more bite. Never thought I’d say that out here.'],
  rested: ['I’m rested. That bed did its job.', 'Slept right through. I’d forgotten what that’s like.', 'Still here. Good morning, trees.'],
  sleptOk: ['Morning. I’ve slept better.', 'Everything hurts, but it’s light out.', 'Did I sleep? I must’ve slept.'],
  noise: ['A branch snapped out there. Then nothing.', 'What was that? ...Nothing. Probably nothing.', 'Something small ran over the leaves. Small, I hope.', 'I’m awake. Why am I awake?', 'Hold still. Listen. ...Just the trees.', 'I dreamed someone was calling me.'],
  coldSleep: ['Too cold to sleep. Get up. If I stay here I won’t wake up.', 'No. Get up. Move, get a fire going, anything.'],
  coldWake: ['Shivered myself awake. The cold’s getting in somewhere.', 'The ground’s eating my heat. More under me next time.'],
  dryWake: ['Mouth’s too dry to sleep.', 'Woke up dreaming about water.'],
  // hurts
  boundDirty: ['Bound. It’s still dirty under there, and I know it.', 'That stops the blood. It doesn’t stop what’s in it.', 'Tied off. I should have washed it first.'],
  boundClean: ['Clean, packed with moss, and tied off.', 'Snug, but not too tight. Good.', 'Clean and covered. That’s all I can do for it.'],
  washWound: ['Ah. That stings. Good, it’s supposed to.', 'Boiled water, and a lot of swearing. It’s clean.', 'Got the grit out. Now cover it.'],
  rinseWound: ['Most of the dirt’s out. I’d trust boiled water more.', 'Cold enough to numb it. Cleaner, anyway.'],
  aidWound: ['Clean, taped and covered. Glad I packed that.', 'The stuff in that little bottle bites. That’s how I know it works.'],
  aidGone: ['That was the last of the bandages.', 'And the first-aid kit’s an empty box.'],
  wrapped: ['Wrapped tight. It’ll hold if I’m careful.', 'That helps. Slow steps, and no running.'],
  oldDressing: ['This dressing’s filthy. Time for a new one.', 'The moss on that has gone dry and gray. Change it.'],
  festers: ['It’s red around the edges. I don’t like that.', 'That’s getting hot to the touch. It needs cleaning.', 'It throbs now, and it’s puffy. That’s dirt in there.'],
  fever: ['I’m burning up. It’s that wound.', 'Shivering, and my face is on fire. That’s a fever.', 'I ache all over from it. Clean it, cover it, lie down.'],
  feverGone: ['The fever’s let go. I can think again.', 'Cool forehead. I could cry.'],
  healed: ['That’s closed up nicely. Just a mark now.', 'Huh. That doesn’t hurt anymore.', 'Good as new. Well. Good as old.'],
  sprain: ['Ah! My ankle. No, no, no.', 'It rolled right under me. Damn it. Sit down.', 'Something in there popped. Easy. Don’t run on that.'],
  blister: ['There’s a hot spot on my heel. That’s a blister.', 'Wet socks did that. My heel’s rubbed raw.'],
  burn: ['Ow! Too close.', 'Hot, hot, hot. Stupid.', 'Burned my fingers. Slow down.'],
  limbMiss: ['A branch! It landed right there. I shouldn’t be under that tree.', 'Something big came down next to me. That dead tree’s coming apart.'],
  limbHit: ['Something hit me. A limb. Out of that dead tree.', 'I can’t... a branch came down right on me. I have to move.'],
  nipHands: ['My fingertips are white, and they don’t hurt. That’s not good.', 'Waxy skin. That’s frostnip. Warm them slowly.'],
  nipFeet: ['I can’t feel my toes at all. Boots off, by a fire.', 'My feet are like two blocks of wood. That’s how people lose toes.'],
  warmHands: ['Cold on the belly, but they’re coming back. Pins and needles.', 'Ow. Feeling’s coming back. That’s good. Ow.'],
  sleepyCut: ['My eyes shut for a second, and the blade slipped.', 'I nodded off mid stroke. Look at my hand.'],
  // bad water, bad food
  sickWater: ['My stomach’s in knots. It’s that water I didn’t boil.', 'Oh no. Cramps. I knew I should have boiled it.', 'Everything’s going right through me. That was bad water.'],
  sickFood: ['Something I ate is coming back up.', 'Cold sweat. My stomach’s turning over. It was that food.'],
  sickOn: ['Drink. Boiled water, small sips, all day long.', 'I need to lie still and let this pass.', 'Weak as a kitten. Rest, water, a bite of something.', 'If I try to work through this, it’ll only get worse.'],
  sickOver: ['Stomach’s quiet. I think that’s the end of it.', 'I kept that down. That’s something.', 'Empty and shaky, but the cramps have stopped.'],
  sickAgain: ['It’s back. Worse, this time. I never let it heal.', 'No. Not again. I should’ve rested when I could.'],
  // worn out
  weary: ['I need sleep. Nothing I do right now is any good.', 'Read the same tree three times. Go lie down.', 'My eyes are full of sand.'],
  spent: ['I’m going to fall over. Lie down before I fall down.', 'The ground’s swaying. I can’t keep this up.', 'If I don’t pick a place to sleep, my legs will.'],
  collapse: ['Just... for a second...', 'Can’t. My knees are going.', 'The moss looks so soft.'],
  nodded: ['Huh? I was asleep. How long was that?', 'My chin hit my chest. I nodded off.', 'I wasn’t sleeping. I was sleeping.'],
  fumble: ['What was I doing? I have to do that bit again.', 'My hands stopped and I didn’t notice.', 'Dropped it. My eyes closed for a second.'],
  // spirits
  cantFace: ['Not now. I can’t face it.', 'That’s a long job. I can’t. Not right now.', 'Later. I just want to sit here a minute.', 'I look at it and my arms go heavy. In a while.'],
  quitting: ['The radio’s at the bottom of the pack. I keep thinking about it.', 'How long has it been like this? I can’t remember a good hour.', 'Nobody would blame me for calling it.', 'One good fire. One hot meal. Or I don’t think I can do this.'],
  quitSoon: ['I had the radio in my hand this morning. I put it back. This time.', 'One more day like this and I’m making the call.', 'I’ve worked out what I’d say to them. That’s not a good sign.'],
  tapout: ['That’s enough. It’s all right. That’s enough.', 'I’m done. I gave it everything I had.'],
  dried: ['Dry clothes. I feel like a person again.', 'Warm, dry wool. I’ll never take that for granted.'],
  // keeping a roof up, and keeping warm
  settled: ['The roof’s packed down since I built it. It wants another armful.', 'I can see a thin spot up there. It needs topping up.', 'Moss settles. That was thicker last week.'],
  patched: ['Thick again. That’ll do for a few days.', 'Patched up. A roof’s never really finished out here.'],
  stuffed: ['Itchy as anything, but it’s warm.', 'I look like a scarecrow. A warm scarecrow.'],
};

// ---------- things he notices ----------
// The first time he comes close to each. Half of finding out what a thing is good for is looking at it.
export const NOTICE = {
  birch: ['White birch. That loose bark will light even when it’s damp.', 'Birch. Peel the loose stuff and leave the tree its skin.'],
  snag: ['Standing dead. Dry as a bone in there, I bet.', 'That one’s dead on its feet. Good firewood, if it doesn’t fall on me first.', 'Dead spruce. I’d burn it. I wouldn’t sleep under it.'],
  spruce: ['Those little dead twigs down low snap right off. Kindling.', 'Spruce. Boughs for a bed, roots for cord, and dead twigs underneath.', 'Dry under there even after rain. Trees make decent roofs.'],
  sapling: ['Straight as an arrow. That’d make a good pole.', 'Young spruce. One cut, one ridgepole.'],
  willow: ['Willow. Strip the bark, twist it, and I’ve got string.', 'Willow means water’s close. And cord, if I peel some.'],
  stones: ['Loose rocks. A hearth, or tarp weights. Might be something sharper in there.', 'Worth turning a few of those over. You never know.', 'Rocks. I can always use rocks.'],
  rock: ['Big old boulder. Good thing to put my back against.', 'That would block the wind, if I camped on the right side of it.'],
  log: ['Fallen log. There’s still some firewood in it.', 'Down a year or two. Damp below, but the top might burn.'],
  litter: ['Sticks, free for the taking.', 'Somebody’s been dropping firewood. Thanks, wind.', 'Dead branches down. Grab them before the rain does.'],
  blueberry: ['Bog blueberries. Not much of a meal, but I’ll take it.', 'Blueberries. Good ones, the dusty kind.'],
  dwarf: ['Dwarf birch. It turns red early. Summer’s short up here.', 'Going red already. I don’t have as long as I think.'],
  open: ['Wide open here. Pretty, but the wind would have me for supper.', 'No cover at all. I wouldn’t camp here.'],
  still: ['Quiet in here. The trees stop the wind.', 'Out of the wind. This wouldn’t be a bad place for a camp.'],
};

// ---------- quiet thoughts ----------
// Now and then, when nothing else is going on. nudge: something is still missing, and it is worth a hint. close: it is about what he is doing or feeling this minute.
// grim: still fits when he is freezing, starving or sick. The rest wait until he is well.
// Each has a moment that it belongs to. c is what is true right now.
export const MUSE = {
  // what to do next, when something is still missing
  noFire: { grim: 1, nudge: 1, when: c => c.hour > 16 && !c.dark && !c.everFire, lines: ['No fire yet. That should bother me more than it does.', 'Fire. I keep putting it off. Dry stuff first, then twigs.', 'If I want to be warm tonight, I need to start collecting now.', 'Birch bark, dead twigs, sticks. Get those three and the rest follows.'] },
  noRoof: { grim: 1, nudge: 1, when: c => c.hour > 15 && !c.dark && !c.camp, lines: ['Where am I sleeping tonight? Think about that before it’s dark.', 'I need something over my head. Two good trees and a pole would do.', 'Pick a spot. Out of the wind, not right on the water.'] },
  noBed: { grim: 1, nudge: 1, when: c => c.hour > 18 && c.camp && !c.bed, lines: ['The ground’s what gets you. I need something thick under me.', 'Roof, good. Now boughs. Lots of boughs.', 'Sleep on bare dirt and I’ll be shaking by midnight.'] },
  noWood: { grim: 1, nudge: 1, when: c => c.hour > 18.5 && !c.dark && c.everFire && c.wood < 6, lines: ['That’s not enough wood. It’s never enough wood.', 'Take however much wood I think I need. Double it.', 'I don’t want to be stumbling around for sticks at midnight.'] },
  noWater: { grim: 1, nudge: 1, when: c => c.dry > 0.008 && !c.vessel, lines: ['I’ve got nothing to carry water in. Birch bark folds. Just saying.', 'Drink at the stream, walk back thirsty. I need a bucket of some kind.', 'Something that holds water would change my whole day.'] },
  rawWater: { grim: 1, nudge: 1, when: c => c.rawWater && c.fire > 8, lines: ['Got water, got fire. I should boil that.', 'One bad drink and I’m on my knees for two days. Boil it.'] },
  noFood: { grim: 1, nudge: 1, when: c => c.quick < 900 && !c.traps && c.hour > 7, lines: ['A snare works while I don’t. I should set a few.', 'Calories in, calories out. It’s mostly been out.', 'Hares keep to their own little trails. I should look for tracks.', 'That stream has to have fish in it.'] },
  trapsOut: { grim: 1, nudge: 1, when: c => c.traps && c.hour > 6 && c.hour < 10, lines: ['Morning. Go check the snares before somebody else does.', 'Let’s see if anybody walked into my little loops.'] },
  noEdge: { grim: 1, nudge: 1, when: c => !c.edge, lines: ['Nothing sharp. That’s problem number one.', 'No blade. The right rock breaks sharp, if I can find it.', 'Every job’s harder without an edge. Try the gravel by the stream.'] },
  loadUp: { nudge: 1, when: c => c.load > 75 && c.walking, lines: ['Do I need all this on my back right now?', 'I should set the pack down and work from it.', 'Every pound’s a decision. I’ve made some bad ones.'] },

  // working
  chopping: { close: 1, when: c => c.pose === 'chop', lines: ['Let the weight do the work.', 'Feet apart. Watch the toes.', 'Chop, breathe. Chop, breathe.', 'This I know how to do.', 'Blisters by tonight.', 'Warms you twice, they say. Once now, once when it burns.', 'Watch the knots.'] },
  digging: { close: 1, when: c => c.sound === 'dig', lines: ['This would go quicker with a digging stick. Or a shovel.', 'Roots, roots, rock, roots.', 'It’s cold down there already.', 'Dirt under every fingernail.'] },
  gathering: { close: 1, when: c => c.pose === 'kneel' && c.busy, lines: ['Hands are busy. Head’s quiet. That’s nice, actually.', 'One more armful. It’s always one more armful.', 'Funny what counts as treasure out here.', 'Bend at the knees.'] },
  carving: { close: 1, when: c => c.sound === 'carve', lines: ['Away from the thumb. Always away from the thumb.', 'Nice grain in this one.', 'Curl after curl. I could do this for hours.'] },
  walking: { when: c => c.walking && !c.dark, lines: ['Left, right. Look around. Nobody’s in a hurry here but me.', 'Remember the way back. That bent tree, that boulder.', 'Moss swallows every step.', 'No trail. No signs. Just pick a direction.', 'I should turn around now and then. It looks different going home.', 'My boots are the loudest thing out here.', 'How far have I come? Not as far as it feels.'] },
  running: { when: c => c.pace === 'run' && c.walking, lines: ['This is a good way to break an ankle.', 'Save it. I’ll want that breath later.'] },
  walkDark: { grim: 1, close: 1, when: c => c.walking && c.dark, lines: ['Hand out in front. Slow.', 'That’s a stump. That’s a stump, right?', 'Find the fire. Just look for the light.'] },

  // the land, the light and the weather
  morning: { when: c => c.hour > 5.5 && c.hour < 9 && !c.dark && c.rain < 0.05, lines: ['Dew on everything. Kindling’ll be damp till the sun’s on it.', 'Mist and cold air. Everything smells new.', 'Best hour of the day, this.', 'New day. Same trees.', 'Coffee would make this perfect. Stop thinking about coffee.', 'All right. What’s first?'] },
  midday: { when: c => c.hour > 11 && c.hour < 16 && c.rain < 0.05, lines: ['Sun’s as high as it gets. Not that high, really.', 'Good working light. Use it.', 'I haven’t looked at a phone in... I don’t even know.', 'Nobody knows where I’m standing right now. Huh.', 'It’s so green it doesn’t look real.', 'Listen to that. No engines. Not one.'] },
  evening: { when: c => c.hour > 18 && c.hour < 21.5 && !c.dark && c.rain < 0.05, lines: ['Look at that light on the spruce.', 'Long shadows. They all point the same way, like they know something.', 'Evenings last forever up here. Until they don’t.', 'I should be working. I’m going to look at this for one more minute.'] },
  sunny: { when: c => c.sun > 0.5, lines: ['Good sun. Anything damp should be out in it.', 'Sun on my neck. That’s nice.', 'Good drying weather. Spread things out.', 'Warm enough to forget what this place is.'] },
  gray: { when: c => c.cloud > 0.7 && !c.dark && c.rain < 0.05, lines: ['Gray on gray. Can’t even tell where the sun is.', 'Low clouds. Feels like a lid on a pot.'] },
  inRain: { grim: 1, close: 1, when: c => c.rain > 0.12 && c.roof < 0.4, lines: ['It’s drier right up against a big spruce.', 'Whatever wood I want tonight, I should get it covered.', 'Down the back of my neck. Every time.', 'Everything drips.', 'This would sound lovely from inside.', 'Find a thick spruce and wait it out? Or keep going and get soaked?'] },
  roofRain: { close: 1, when: c => c.rain > 0.12 && c.roof > 0.55, lines: ['Rain on the roof, and I’m dry. I built that.', 'Not a drip. Well. One drip.', 'Go ahead and pour. See if I care.', 'There’s no better sound than rain that isn’t landing on you.'] },
  windy: { when: c => c.wind > 9, lines: ['I wouldn’t light a fire out in this. Not without a wall, or a hole.', 'The whole forest’s leaning.', 'That wind goes right through canvas.', 'The trees are talking. None of it sounds friendly.', 'Get low, get behind something.'] },
  chilly: { grim: 1, when: c => c.temp < 45 && c.fire < 5, lines: ['I can see my breath.', 'That’s fall coming down off the hills.', 'Button up.', 'Cold has a smell. Like metal.'] },
  mild: { when: c => c.temp > 58 && !c.dark && c.rain < 0.05, lines: ['It’s beautiful out here. Easy to forget it’s trying to kill me.', 'Days like this fool people.', 'Enjoy it. Don’t trust it.'] },
  water: { close: 1, when: c => c.bank < 8 && c.bank > 0, lines: ['That stream never shuts up. I like that about it.', 'I could watch water all day.', 'Same water, never the same water. Somebody said that better.', 'Cold air pools down here. I wouldn’t sleep this close.'] },
  autumn: { when: c => !c.dark && c.day > 1, lines: ['Every warm day’s one I should be using.', 'The leaves are turning. I can almost see it happen.', 'Every day’s a few minutes shorter. I can feel it.'] },

  // night and fire
  byFire: { close: 1, when: c => c.fire > 12, lines: ['I could dry my things while it’s burning like this.', 'A ring of stones would hold this heat longer.', 'Front’s roasting, back’s freezing. Turn around.', 'I could sit here till I turn to stone.', 'Smoke follows me wherever I sit. Every time.', 'Pop. Spit. Crackle. That’s a whole conversation.', 'Everything I own is going to smell like this. Good.', 'Warm hands. It’s amazing how much that fixes.'] },
  nightFire: { close: 1, when: c => c.dark && c.fire > 9, lines: ['Nobody for miles, and one little fire. That’s me.', 'I wonder who’d see this light. Nobody, that’s who.', 'Don’t stare into it too long. Can’t see a thing when I look away.', 'The dark starts right there, where the light stops.', 'Feed it, watch it, feed it. That’s the whole night.'] },
  nightDark: { grim: 1, when: c => c.dark && c.fire < 4, lines: ['Birch bark would light, even now.', 'How many hours till light?', 'My ears are working overtime.', 'Everything’s bigger at night.', 'Should’ve had a fire. Should’ve, should’ve.', 'It’s the not knowing that gets you.'] },
  stars: { when: c => c.dark && c.cloud < 0.3, lines: ['Look at those stars. There’s no room left between them.', 'I’d forgotten there were that many.', 'Same stars over home. That’s a strange comfort.', 'Clear sky. Beautiful, and it’ll steal every bit of heat.'] },
  moon: { when: c => c.dark && c.moon > 0.45, lines: ['Good moon tonight. I can nearly work by it.', 'The moon makes everything look like it’s holding its breath.', 'Hello, moon. You’re the only one up.'] },
  sleepy: { when: c => c.tired > 65, lines: ['Feed the fire, then sleep. In that order.', 'My eyes keep closing on their own.', 'That was a long day. Bed.', 'I’m making mistakes. Time to stop.', 'Yawned so hard my jaw clicked.'] },

  // camp, and what he has made of it
  camp: { when: c => c.nearCamp && c.everFire, lines: ['It’s not much. It’s mine, though.', 'I’m already calling it home. That was quick.', 'I’ve charged people a lot of money for less.', 'Every camp starts as a mess. This one’s right on schedule.'] },
  sitting: { close: 1, when: c => c.sitting, lines: ['Just sit for a minute. The work will still be there.', 'When did I last sit still without feeling guilty?', 'Listen for a while. It’s allowed.', 'My feet are throbbing in time with my heart.', 'I came for this. This, right here.'] },

  // being alone
  alone: { when: c => c.day > 1 || c.hour > 19, lines: ['Haven’t heard a voice all day. Not even mine.', '“Hello?” ...That was a mistake. Too quiet after.', 'Nobody to split the work with. Nobody to blame, either.', 'I keep thinking of things to tell people.', 'What’s everyone doing right now? Dinner, probably.', 'I’m talking to myself. At least it’s good company.', 'I wonder if anybody’s wondering about me.'] },
  low: { grim: 1, close: 1, when: c => c.mood < 40, lines: ['Carving something would keep my head quiet.', 'What am I even doing here?', 'I miss the sound of a door opening.', 'One thing at a time. Just the next thing.', 'I could’ve been warm. I could’ve been anywhere.', 'It’s all right to have a bad day. Have it, and then get up.', 'Make something. Anything. It helps.'] },
  high: { when: c => c.mood > 78, lines: ['I’m doing it. I’m actually doing it.', 'Humming. When did I start humming?', 'Not bad. Not bad at all.', 'Whoever said this was a terrible idea should see me now.'] },
  scared: { grim: 1, close: 1, when: c => c.fear > 45, lines: ['Breathe. It’s only the woods.', 'Something moved. No. Did it?', 'My heart’s going like a drum.', 'Back to a tree. Eyes open.'] },
  days: { when: c => c.day > 2, lines: ['How many days now? I should be keeping count somewhere.', 'My hands look like someone else’s.', 'The first day feels like a year ago.', 'You stop hearing the quiet after a while.', 'I’ve stopped checking my wrist for a watch.'] },
  hurt: { grim: 1, when: c => c.hand > 0.15 && !c.bound, lines: ['That cut’s throbbing.', 'Keep it clean. Out here, small things turn into big things.', 'Stupid. One second of not paying attention.'] },
  ill: { grim: 1, close: 1, when: c => c.sick > 0.15, lines: ['Lie still. Drink. Lie still.', 'I’d trade the axe for a hot water bottle.', 'It’ll pass. It has to pass.'] },
  fevered: { grim: 1, close: 1, when: c => c.fever > 0.3 && !(c.sick > 0.15), lines: ['Hot, then cold, then hot.', 'I thought somebody was sitting across the fire.', 'It’s only a fever. Drink something.'] },
  limping: { grim: 1, close: 1, when: c => c.lame && c.walking, lines: ['Step. Wince. Step.', 'Careful where I put that foot.', 'Half as fast, twice as far.'] },
  birds: { close: 1, when: c => c.hour > 4.5 && c.hour < 8.5 && !c.dark && c.rain < 0.05 && c.fear < 40, lines: ['Listen to them all. Singing like it’s free.', 'That one bird has been at it since first light.', 'Birds sound the same here as they did at home.'] },
  roofThin: { grim: 1, nudge: 1, when: c => c.thin, lines: ['That roof needs another layer before the next long rain.', 'I should rake some moss and top up the roof.'] },
  hungry: { grim: 1, close: 1, when: c => c.quick < 700, lines: ['I’m going slower. I can feel it.', 'Funny, I dreamed about soup.', 'You find out who you are when lunch doesn’t come.'] },
};

// One of several lines. heard remembers which have been used, so none comes back until all of its set have had a turn.
const names = new Map([...Object.entries(THINK).map(([k, v]) => [v, k]), ...Object.entries(NOTICE).map(([k, v]) => [v, 'see ' + k]), ...Object.entries(MUSE).map(([k, v]) => [v.lines, 'muse ' + k])]);
export function pick(lines, heard = {}) {
  if (!Array.isArray(lines)) return lines;
  const key = names.get(lines) || lines[0], used = heard[key] || [];
  let left = lines.map((_, i) => i).filter(i => !used.includes(i));
  if (!left.length) { const end = used.at(-1); used.length = 0; left = lines.map((_, i) => i).filter(i => i !== end || lines.length < 2); }
  const i = left[Math.floor(Math.random() * left.length)];
  used.push(i); heard[key] = used; return lines[i];
}
