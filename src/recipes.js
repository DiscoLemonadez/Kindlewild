// Everything that can be made or built, for the crafting screen: what it takes, and how to start it.
// key: a line in the ground menu, started where the player points. make: made by hand, right here. tie: strung between two trees.
import { TRAPS, lacks } from './traps.js';
import { makeEntries } from './actions.js';
import { ITEMS } from './items.js';

export const RECIPES = [
  { group: 'Tools', name: 'Digging stick', icon: 'digstick', needs: { sticks: 1 }, edge: true, make: 'Digging stick', text: 'A hard stick cut to a chisel point. Digs almost twice as fast as bare hands.' },
  { group: 'Tools', name: 'Wooden shovel', icon: 'shovel', needs: { split: 1 }, edge: true, make: 'Wooden shovel', text: 'Carved from one split log. The fastest way to move soil.' },
  { group: 'Tools', name: 'Bark cord', icon: 'strips', needs: { strips: 2 }, make: 'Bark cord', text: 'Inner bark stripped from a willow by the stream, twisted into string.' },
  { group: 'Tools', name: 'Root cord', icon: 'cord', needs: { roots: 1 }, make: 'Root cord', text: 'Spruce roots, split and twisted. For lashing, snares and nets.' },
  { group: 'Tools', name: 'Bow drill set', icon: 'bowdrill', needs: { sticks: 1, cord: 1 }, edge: true, make: 'Bow drill set', text: 'Makes fire by friction, with patience.' },
  { group: 'Stone', name: 'Stone flakes', icon: 'flake', needs: { chert: 1, stone: 1 }, make: 'Stone flakes', text: 'Struck from chert with a hard stone, which I keep. Razor sharp, but they snap.' },
  { group: 'Stone', name: 'Stone knife', icon: 'stoneknife', needs: { flake: 1, sticks: 1, cord: 1 }, make: 'Stone knife', text: 'A flake bound into a handle. It lasts.' },
  { group: 'Stone', name: 'Slate knife', icon: 'slateknife', needs: { slate: 1, sandstone: 1 }, make: 'Slate knife', text: 'Slate, which is hardened shale, ground to an edge. I keep the sandstone.' },
  { group: 'Stone', name: 'Stone hatchet', icon: 'hatchet', needs: { stone: 1, sandstone: 1, sticks: 1, cord: 2 }, edge: true, make: 'Stone hatchet', text: 'A cobble ground to a bit and lashed to a handle. Slow, but it fells trees and splits logs. I keep the sandstone.' },
  { group: 'Fire', name: 'Feather sticks', icon: 'curls', needs: { split: 1 }, edge: true, make: 'Feather sticks', text: 'Tinder shaved from the dry heart of split wood. Sticks work too.', or: ['sticks'] },
  { group: 'Fire', name: 'Fire place', icon: 'twigs', needs: {}, key: 'fire', text: 'A patch scraped to bare earth. Lay tinder, then twigs, light it, then add sticks and split wood.' },
  { group: 'Fire', name: 'Stone hearth', icon: 'stone', needs: {}, later: { stone: 5 }, key: 'fire', text: 'Clear a fire place, then right-click it and ring it with stones. They stay warm for hours after the flames.' },
  { group: 'Fire', name: 'Fire pit', icon: 'stone', needs: {}, key: 'pit', text: 'Dig a hole, then right-click it to make it a fire pit. The wind hardly touches a fire down there.' },
  { group: 'Shelter', name: 'Tarp shelter', icon: 'tarp', needs: { tarp: 1 }, tie: 'tarp', text: 'Strung between two trees or posts. Up in minutes. Keeps the rain off, not the cold.' },
  { group: 'Shelter', name: 'Bough lean-to', icon: 'boughs', needs: { pole: 1, cord: 1 }, later: { sticks: 4, boughs: 8 }, tie: 'leanto', text: 'A ridgepole between two trees, ribs down one side, then boughs like shingles.' },
  { group: 'Shelter', name: 'Debris hut', icon: 'debris', needs: { pole: 1 }, later: { sticks: 6, twigs: 4, debris: 9 }, key: 'hut', text: 'One long pole, ribs, brush, and an arm\'s depth of moss and leaves. The warmest thing to sleep in.' },
  { group: 'Shelter', name: 'Post', icon: 'pole', needs: { pole: 1 }, key: 'post', text: 'A pole set in the ground, to tie a tarp or ridgepole to where no tree stands.' },
  { group: 'Camp', name: 'Bough bed', icon: 'boughs', needs: { boughs: 1 }, later: { boughs: 3 }, key: 'bed', text: 'Four layers keep the cold ground away.' },
  { group: 'Camp', name: 'Raised bed', icon: 'round', needs: { round: 2 }, later: { sticks: 2, boughs: 4 }, key: 'raised', text: 'Two logs, sticks laid across, boughs on top. Warmer and drier than lying on the ground.' },
  { group: 'Camp', name: 'Log seat', icon: 'round', needs: { round: 1 }, key: 'seat', text: 'Somewhere dry to sit by the fire.' },
  { group: 'Camp', name: 'Cairn', icon: 'stone', needs: { stone: 5 }, key: 'cairn', text: 'A stack of stones to mark a trail, a cache or the way back to camp.' },
  { group: 'Camp', name: 'Hole', icon: 'shovel', needs: {}, key: 'pit', text: 'For a fire pit, for a firm post, or for cleaner water beside the stream.' },
  { group: 'Water', name: 'Bark container', icon: 'barkpot', needs: { bark: 2 }, edge: true, make: 'Bark container', text: 'Fill it at the stream. Heat four dry stones in a good fire, right-click the fire, and drop them in to boil the water.' },
  { group: 'Food', name: 'Snare', icon: 'cord', needs: TRAPS.snare.needs, key: 'snare', text: 'Catches hares, mostly at night. Look for tracks first, and check it in the morning.' },
  { group: 'Food', name: 'Deadfall trap', icon: 'stone', needs: TRAPS.deadfall.needs, key: 'deadfall', text: 'Stones propped on a notched stick, for squirrels.' },
  { group: 'Food', name: 'Fish trap', icon: 'fish', needs: TRAPS.basket.needs, key: 'basket', water: true, text: 'A woven basket set in the stream. Fish swim in and cannot find the way out.' },
  { group: 'Food', name: 'Gill net', icon: 'fish', needs: TRAPS.net.needs, key: 'net', water: true, text: 'Slow to knot, and the best there is for fish.' },
  { group: 'Pastime', name: 'Carved figure', icon: 'figure', needs: { split: 1 }, edge: true, make: 'Small carved figure', or: ['sticks'], text: 'Good company, and good for the spirits.' },
];
// What still stands in the way, in words, or null.
export function missing(g, r) {
  if (r.make) return makeEntries(g).find(e => e.label === r.make)?.why ?? (makeEntries(g).some(e => e.label === r.make) ? null : 'I have one');
  const l = lacks(g, r.needs); return l.length ? `Needs ${l.join(' and ')}` : null;
}

// Where to look for each thing, for a click on what is missing.
export const WHERE = {
  sticks: 'Off the ground under trees, or dead branches broken from a spruce or a standing dead tree.', twigs: 'Dead ones snap off low on any spruce.', split: 'Split a log length with an axe or a stone hatchet.', round: 'Cut a felled tree into lengths. Dead ones are lighter and dry.',
  pole: 'Cut down a young spruce, or work a long branch free of a fallen log.', boughs: 'From the low branches of any spruce.', debris: 'Right-click the forest floor, then Gather, and rake it up.', stone: 'Right-click the ground near the stream, then Gather. The gravel is full of them.',
  chert: 'In the gravel by the stream. Turn stones over, or look for tool stone.', slate: 'In the gravel by the stream. It lies flat and gray among the round ones.', sandstone: 'In the gravel by the stream. It feels gritty as a file.', flake: 'Struck from chert with a hard stone.',
  strips: 'Strip the bark off a willow. They grow along the stream.', roots: 'Dig them up beside a spruce.', cord: 'Twist it from two willow bark strips, or from spruce roots.', bark: 'Loose bark peels off any white birch.', tarp: 'Only what I walked in with. Boughs and moss do the same job, slower.',
  grass: 'In open ground, under Gather.', hide: 'Off a hare or anything bigger, when the kill is cleaned.', leather: 'Hide that has been scraped, greased and worked soft.', bone: 'Kept from a kill when it is cleaned.', sinew: 'From the legs and back of a kill, when it is cleaned.', guts: 'From a kill or a fish, when it is cleaned.', fat: 'From a kill, when it is cleaned.',
  netting: 'Only what I walked in with. A net can be knotted from cord, slowly.', wire: 'Only what I walked in with. Cord makes a snare too.', rope: 'Only what I walked in with. Cord does for smaller things.', edge: 'A knife or an axe. Or strike flakes from chert, which lies in the gravel by the stream.',
};
export const where = id => WHERE[id] || (ITEMS[id].gear ? 'Only what I walked in with.' : ITEMS[id].info);
