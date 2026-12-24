// What goes through the character's head. Most of what the player learns comes this way: a short thought that says what
// is wrong or what just happened, the way a person would think it. Several ways to say each, so they do not wear out.
export const THINK = {
  // lighting a fire
  damp: ['Damn. This stuff’s too damp.', 'It just blackens. Too wet to catch.', 'Come on... no. I need something drier than this.', 'Wet tinder. Of course it’s wet.'],
  giveUp: ['This is going nowhere. Birch bark lights even when it’s damp. Or shave some dry wood.', 'Stop. I’m wasting my strength. I need dry tinder and something overhead.'],
  rained: ['Every spark drowns. I need something over this.', 'Not in this rain. Not without a roof on it.', 'Damn rain. It puts them out before they land.'],
  blown: ['The wind keeps stealing my sparks.', 'Need to block this wind. Rocks, my back, anything.', 'Gone before they even land. Stupid wind.'],
  numb: ['My fingers won’t do what I tell them.', 'Can’t even feel the rod. Warm the hands first.', 'Dropped it again. My hands are too cold for this.'],
  drill: ['Smoke, brown dust, no coal. My arms are on fire at least.', 'Almost. I smelled it that time.', 'Keep the bow level. Again.'],
  spark: ['So close. Again.', 'Sparks, a bit of smoke, nothing.', 'Come on. Catch.', 'One good one. That’s all I need.'],
  noTinder: ['Nothing left to light. I need more tinder.', 'That was the last of the tinder. Damn.'],
  catches: ['Yes! It’s climbing into the twigs.', 'There it is. Easy now, easy.', 'Got it. Look at that.'],
  catchesBare: ['It’s lit! Twigs, quick, where are my twigs?', 'Yes! No, no, don’t die, I need twigs.'],
  // keeping one
  tooBig: ['Too much, too soon. I’m going to choke it.', 'That’s a big piece for such a little fire.'],
  hiss: ['Listen to it hiss. That wood’s still wet.', 'More steam than smoke. I should dry these by the fire first.'],
  low: ['Getting low. If I let it die now, I have to start all over.', 'Fire’s hungry. Where’s that wood?', 'Don’t you go out on me.'],
  out: ['Damn. It’s out.', 'And there it goes. Cold and dark.', 'No, no... out. Start again.'],
  gust: ['Damn wind nearly had it.', 'That gust flattened it. It needs a wall.'],
  outAsleep: ['So cold. The fire’s out.', 'Can’t feel my toes. The fire died on me.'],
  lowAsleep: ['Fire’s nearly gone. Up. Feed it.', 'Getting chilly. It wants more wood.'],
  allWood: ['That’s all the wood I’ve got.', 'And that’s the last of it.'],
  // the pack
  full: ['No room. It can stay on the ground for now.', 'Can’t fit it. Something has to come out first.', 'Pack’s stuffed. I’ll leave it here.'],
  heavy: ['My back says no.', 'That’s more than I can carry. Leave it.', 'Too heavy. Two trips, then.'],
  // the body
  shiver: ['Can’t stop shivering. I need heat, now.', 'My teeth won’t quit chattering.', 'This is getting bad. Fire. Get to the fire.'],
  sweat: ['Shirt’s soaked. I’ll pay for that when the sun goes.', 'Slow down. Sweat now, freeze later.'],
  thirst: ['My mouth’s like bark. I need water.', 'When did I last drink?', 'Head’s starting to pound. Water.'],
  hunger: ['My stomach’s talking to me again.', 'I keep thinking about bacon.', 'Running on fumes. There has to be something to eat out here.'],
  numbed: ['Fingers are going stiff. Pockets, or fire.', 'I can’t feel my fingertips.'],
  soaked: ['Everything I’m wearing is wet. That’s how people die out here.', 'I need to get dry before dark.'],
  worn: ['Could just sit down here a minute. No. Get up.', 'So tired. Don’t sit. If I sit, I stay.'],
  dull: ['The edge is going. It’s bouncing more than biting.', 'This needs a stone on it before I hurt myself.'],
  boots: ['Ah! Right over the boots.', 'Wet feet. Great. Just great.'],
  // the day
  dusk: ['Sun’s dropping. What do I still need before dark?', 'An hour of light, maybe. Better hurry.'],
  dark: ['And there goes the light. I can hardly see my hands.', 'Dark. Really dark. Should have done more by now.'],
  darkFire: ['Dark now. The fire makes the trees move.', 'Night. Stay close to the fire.'],
  rain: ['Here it comes. Is my wood covered?', 'Rain. Keep the dry stuff dry.'],
  packRain: ['Damn, my pack’s sitting out in this.', 'My pack! Everything in it is getting wet.'],
  stream: ['Is that water? Sounds like water.', 'I can hear a stream. That’s one problem solved.'],
  // An hour or two before rain. A feeling to act on, never a forecast.
  sky: ['Smells like rain. I’d feel better with that firewood under something.', 'When did the birds stop? I don’t like that sky.', 'That wind has water in it. Maybe I’m imagining it. Probably not.', 'Sky’s gone the color of old tin. I’ve been soaked under a sky like that.', 'Something’s coming over those hills. How dry is my wood going to stay?'],
  // looking for things
  noRock: ['Moss, roots, more moss. No rocks here.', 'Nothing. Try nearer the water.'],
  noStone: ['Granite, granite, quartz. None of this takes an edge.', 'Just plain rocks. Keep looking.'],
  rotten: ['Rotten, all of it. Falls apart in my hands.', 'Punky wood. Useless.'],
  flakeGone: ['Snap. And that was my last flake.', 'There goes the edge. I need to strike some more.'],
  flakeSnap: ['Snapped. Good thing I made a few.', 'Another flake gone.'],
  noTrap: ['Nothing yet. Give it time.', 'Empty. It still hangs right, though.', 'Not today, I guess.'],
  robbed: ['Something got here first. Only a bit of fur left. Damn.', 'Robbed. Whatever it was, it’ll be back.'],
  noFish: ['Empty. Water and weed.', 'Nothing. I can see them out there, too.'],
};
// One of several lines, never the same one twice running.
const last = new Map();
export function pick(lines) {
  if (!Array.isArray(lines)) return lines;
  let i = Math.floor(Math.random() * lines.length); if (lines.length > 1 && i === last.get(lines)) i = (i + 1) % lines.length;
  last.set(lines, i); return lines[i];
}
