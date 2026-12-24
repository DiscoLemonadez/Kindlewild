// Everything that can be made or built, for the crafting screen: what it takes, and how to start it.
// key: a line in the ground menu, started where the player points. make: made by hand, right here. tie: strung between two trees.
import { TRAPS, lacks } from './traps.js';
import { makeEntries } from './actions.js';
import { ITEMS } from './items.js';
import { LODGES, LODGE_MENU } from './lodges.js';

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
  { group: 'Shelter', name: 'Brush shack', icon: 'sticks', needs: {}, later: { sticks: 16, boughs: 11, pole: 2 }, plan: 'brush', key: 'brush', text: 'Stakes, woven sticks and boughs, with a roof over it. A quick room out of the wind, for sleeping or for keeping things dry. Drag out any size.' },
  { group: 'Shelter', name: 'Pole shed', icon: 'pole', needs: {}, later: { pole: 22, sticks: 10, boughs: 6 }, plan: 'pole', key: 'pole', text: 'Straight poles set side by side in the ground. Nearly nothing gets in, so it makes a good store for food. Drag out any size.' },
  { group: 'Shelter', name: 'Log cabin', icon: 'round', needs: {}, later: { round: 52, pole: 7, boughs: 12 }, plan: 'log', key: 'log', text: 'Logs notched and stacked, a roof of poles and moss, and moss stuffed in the gaps. Days of work. A small fire inside keeps it warm all night. Drag out any size.' },
  ...LODGE_MENU.map(k => ({ group: 'Shelter', name: LODGES[k].name, icon: LODGES[k].icon, needs: {}, later: { ...LODGES[k].later, ...(LODGES[k].needs.pole ? { pole: LODGES[k].later.pole + 1 } : {}) }, key: k, text: LODGES[k].text })),
  { group: 'Shelter', name: 'Debris hut', icon: 'debris', needs: { pole: 1 }, later: { sticks: 6, twigs: 4, debris: 1 }, key: 'hut', text: 'One long pole, ribs, brush, and an arm\'s depth of moss and leaves. Most of an afternoon\'s work, and the warmest thing to sleep in. It settles, and needs topping up.' },
  { group: 'Shelter', name: 'Post', icon: 'pole', needs: { pole: 1 }, key: 'post', text: 'A pole set in the ground, to tie a tarp or ridgepole to where no tree stands.' },
  { group: 'Camp', name: 'Bough bed', icon: 'boughs', needs: { boughs: 1 }, later: { boughs: 3 }, key: 'bed', text: 'Four layers keep the cold ground away.' },
  { group: 'Camp', name: 'Raised bed', icon: 'round', needs: { round: 2 }, later: { sticks: 2, boughs: 4 }, key: 'raised', text: 'Two logs, sticks laid across, boughs on top. Warmer and drier than lying on the ground.' },
  { group: 'Camp', name: 'Log seat', icon: 'round', needs: { round: 1 }, key: 'seat', text: 'Somewhere dry to sit by the fire.' },
  { group: 'Camp', name: 'Wood pile', icon: 'round', needs: {}, key: 'stack', text: 'Sticks, logs and split wood, stacked neatly between uprights. Start it with whatever wood is in hand. Wood put down nearby goes on it.' },
  { group: 'Camp', name: 'Cairn', icon: 'stone', needs: { stone: 5 }, key: 'cairn', text: 'A stack of stones to mark a trail, a cache or the way back to camp.' },
  { group: 'Camp', name: 'Cleared ground', icon: 'debris', needs: {}, key: 'camp', text: 'Moss, brush, sticks and stones come off a round patch and go on a pile at its edge. Building goes a little quicker there. To choose where the pile goes, right-click the ground.' },
  { group: 'Camp', name: 'Hole', icon: 'shovel', needs: {}, key: 'pit', text: 'For a fire pit, for a firm post, or for cleaner water beside the stream.' },
  { group: 'Water', name: 'Bark container', icon: 'barkpot', needs: { bark: 2 }, edge: true, make: 'Bark container', text: 'Fill it at the stream. Heat four dry stones in a good fire, right-click the fire, and drop them in to boil the water.' },
  { group: 'Food', name: 'Snare', icon: 'cord', needs: TRAPS.snare.needs, key: 'snare', text: 'Catches hares, mostly at night. Look for tracks first, and check it in the morning.' },
  { group: 'Food', name: 'Deadfall trap', icon: 'stone', needs: TRAPS.deadfall.needs, key: 'deadfall', text: 'Stones propped on a notched stick, for squirrels.' },
  { group: 'Food', name: 'Fish trap', icon: 'fish', needs: TRAPS.basket.needs, key: 'basket', water: true, text: 'A woven basket set in the stream. Fish swim in and cannot find the way out.' },
  { group: 'Food', name: 'Knotted gill net', icon: 'fish', needs: TRAPS.net.needs, key: 'net', water: true, text: 'Slow to knot. Hang it in a pool, pick the weed out and mend it, and it fishes day and night.' },
  { group: 'Food', name: 'Set the gill net', icon: 'gillnet', needs: TRAPS.gillnet.needs, key: 'gillnet', water: true, text: 'Fine mesh with floats. Better than anything I could knot. It wants a deep, slow pool, and it can be taken up, dried and moved.' },
  { group: 'Food', name: 'Set line', icon: 'hooks', needs: TRAPS.line.needs, key: 'line', water: true, text: 'A baited hook tied to the bank. Several can fish at once, as long as there is bait: guts, grubs or a scrap of meat.' },
  { group: 'Food', name: 'Hand line', icon: 'hooks', needs: { hooks: 1 }, key: 'hand', water: true, text: 'Fishing by hand, with bait. Slow, and best in a pool at dusk or dawn.' },
  { group: 'Food', name: 'Fish weir', icon: 'stone', needs: TRAPS.weir.needs, later: { stone: 18 }, key: 'weir', water: true, text: 'A wall of stones across a narrow stream, with one gap that leads into a pen. Hours of cold work, and the fish stay alive until I want them.' },
  { group: 'Food', name: 'Wire snare', icon: 'wire', needs: TRAPS.wiresnare.needs, key: 'wiresnare', text: 'Holds its loop, and no hare can chew through it.' },
  { group: 'Food', name: 'Net snare', icon: 'netting', needs: TRAPS.mesh.needs, key: 'mesh', edge: true, text: 'A piece of netting hung loose across a hare run.' },
  { group: 'Food', name: 'Net bag', icon: 'netbag', needs: { netting: 1 }, edge: true, make: 'Net bag', text: 'Cut from the roll of netting. Holds food up in a tree, or down in cold water where it keeps for days longer.' },
  { group: 'Food', name: 'Dip net', icon: 'dipnet', needs: { netting: 1, sticks: 1, cord: 1 }, edge: true, make: 'Dip net', text: 'Netting on a hoop, for scooping fish out of a narrow run.' },
  { group: 'Food', name: 'Drag net', icon: 'seine', needs: { netting: 1, sticks: 1, cord: 2, stone: 2 }, edge: true, make: 'Drag net', text: 'Takes most of the roll. Walked through a narrow stream, it sweeps up what is there. Then the place needs a rest.' },
  { group: 'Food', name: 'Raised cache', icon: 'pole', needs: {}, later: { pole: 8, sticks: 4, debris: 3 }, key: 'cache', text: LODGES.cache.text },
  { group: 'Food', name: 'Smokehouse', icon: 'pole', needs: {}, later: { pole: 2, cord: 2 }, plan: 'pole', text: 'Any closed room with a roof will do, even a small one. Right-click its wall to hang drying poles, then keep a small fire below. It dries twice what a rack holds, faster, and rain can’t touch it.' },
  { group: 'Food', name: 'Drying rack', icon: 'sticks', needs: { sticks: 2, cord: 2 }, key: 'rack', text: 'Thin strips of meat or fish dry on it in a few days of sun and wind, or most of a day beside a small smoky fire. Rain undoes it.' },
  { group: 'Food', name: 'Cold cache', icon: 'stone', needs: {}, later: { stone: 4 }, key: 'pit', text: 'Dig a hole knee deep, then right-click it and cover it with stones. Cold in there even in August, and hard to rob. To hang food up instead, right-click a big tree with rope or cord.' },
  { group: 'Food', name: 'Pemmican', icon: 'pemmican', needs: { drymeat: 2, tallow: 1, stone: 1 }, make: 'Pemmican', text: 'Dried meat pounded to powder and stirred into rendered fat. Render fat in a pot over the fire.' },
  { group: 'Hunting', name: 'Wooden spear', icon: 'spear', needs: { pole: 1 }, edge: true, make: 'Wooden spear', text: 'A straight pole carved to a long point. For fish, for something close, and for keeping a thing at a distance.' },
  { group: 'Hunting', name: 'Arrows', icon: 'arrow', needs: { sticks: 1, flake: 1, sinew: 1 }, edge: true, make: 'Arrows', text: 'Two arrows. A bone will do for the points, and cord for the binding.' },
  { group: 'Hunting', name: 'Hooks and line', icon: 'hooks', needs: { bone: 1, sinew: 2 }, edge: true, make: 'Bone hooks and line', text: 'Slivers of bone, sharpened at both ends, on a sinew line.' },
  { group: 'Hides', name: 'Needles and thread', icon: 'sewing', needs: { bone: 1, sinew: 1 }, edge: true, make: 'Bone needles and thread', text: 'For mending clothes and joining hides.' },
  { group: 'Hides', name: 'Sinew cord', icon: 'sinew', needs: { sinew: 2 }, make: 'Sinew cord', text: 'Stronger than bark or root, and it tightens as it dries.' },
  { group: 'Hides', name: 'Scraped hide', icon: 'scraped', needs: { hide: 1 }, edge: true, make: 'Scrape the hide', text: 'Fat and flesh scraped off. It has to dry before it can be worked.' },
  { group: 'Hides', name: 'Soft hide', icon: 'leather', needs: { scraped: 1, fat: 1 }, make: 'Work the hide soft', text: 'A dry, scraped hide, greased and pulled until it stays soft.' },
  { group: 'Hides', name: 'Scraped pelt', icon: 'pelt', needs: { hide: 1 }, edge: true, make: 'Scrape the hide, fur left on', text: 'Only the flesh side is scraped, so the fur stays. A hide left lying for days loses its hair. It has to dry before it can be worked.' },
  { group: 'Hides', name: 'Soft fur', icon: 'fur', needs: { pelt: 1, fat: 1 }, make: 'Work the pelt soft', text: 'A dry pelt, greased and pulled until it stays soft. Hang it in the smoke of a small fire, and it stays soft even after a soaking.' },
  { group: 'Hides', name: 'Rawhide cord', icon: 'cord', needs: { scraped: 1 }, edge: true, make: 'Rawhide cord', text: 'One long strip, cut round and round. Three lengths from a hide.' },
  { group: 'Hides', name: 'Bone awl', icon: 'awl', needs: { bone: 1 }, edge: true, make: 'Bone awl', text: 'Makes the holes, so sinew can be the thread. Sewing goes quicker with it.' },
  { group: 'Winter clothes', name: 'Hide mittens', icon: 'furmitts', needs: { fur: 2 }, or: ['leather'], make: 'Hide mittens', text: 'Two soft furs, or two soft hides. Sewn with a sewing kit, or with a bone awl and sinew.' },
  { group: 'Winter clothes', name: 'Fur hood', icon: 'hood', needs: { fur: 2 }, make: 'Fur hood', text: 'Warmer than a wool hat, and it goes on over one. Sewn with a sewing kit, or with a bone awl and sinew.' },
  { group: 'Winter clothes', name: 'Fur boot liners', icon: 'liners', needs: { fur: 2 }, make: 'Fur boot liners', text: 'Worn inside the boots, against frozen toes. Dry boots still matter. Sewn with a sewing kit, or an awl and sinew.' },
  { group: 'Winter clothes', name: 'Fur vest', icon: 'vest', needs: { fur: 4 }, make: 'Fur vest', text: 'Worn under the jacket. Like a second sweater. Sewn with a sewing kit, or an awl and sinew.' },
  { group: 'Winter clothes', name: 'Fur robe', icon: 'robe', needs: { fur: 8 }, make: 'Fur robe', text: 'Eight furs, or most of one moose. Days of work, and the warmest cover there is out here. Sewn with a sewing kit, or an awl and sinew.' },
  { group: 'Fat and bone', name: 'Marrow', icon: 'marrow', needs: { legbone: 1, stone: 1 }, make: 'Crack a leg bone for the marrow', text: 'The richest food on a big animal. The broken bone makes tools or broth.' },
  { group: 'Fat and bone', name: 'Stone lamp', icon: 'fatlamp', needs: { sandstone: 1, stone: 1 }, make: 'Stone lamp', text: 'Set it down, put fat in it and light it. Light for the long evenings, and a little warmth in a hut. The fat it burns is fat I don’t eat.' },
  { group: 'Fat and bone', name: 'Greased boots', icon: 'tallow', needs: { tallow: 1 }, or: ['fat'], make: 'Grease my boots', text: 'Keeps most of the snow and splashes out for about a week.' },
  { group: 'Long evenings', name: 'Willow basket', icon: 'basket', needs: { withes: 2 }, later: { withes: 6, roots: 1 }, make: 'Start a basket', then: ['Weave the first rows', 'Weave the sides up', 'Weave the last rows', 'Bind the rim'], text: 'Cut long shoots from a willow and keep them wet. Set the ribs, weave the sides in three rounds, then bind the rim. Berries go straight into it, or it can stand in camp and hold small things.' },
  { group: 'Long evenings', name: 'Guitar body', icon: 'gbody', needs: { round: 1 }, edge: true, make: 'Rough out a guitar body', then: ['Burn and scrape the body hollow'], text: 'Cut half a log to shape, then hollow it with coals from the fire and scrape out the black. Three evenings of a guitar are in this part.' },
  { group: 'Long evenings', name: 'Guitar top', icon: 'gtop', needs: { split: 1 }, edge: true, make: 'Shave a thin top for a guitar', text: 'A board of spruce, shaved until the light comes through.' },
  { group: 'Long evenings', name: 'Guitar neck and pegs', icon: 'gneck', needs: { split: 1 }, edge: true, make: 'Carve a neck and pegs', text: 'Straight wood, and four pegs that hold.' },
  { group: 'Long evenings', name: 'Guitar strings', icon: 'gstrings', needs: { guts: 2 }, or: ['sinew'], make: 'Twist guitar strings', text: 'Guts from two kills, or four lengths of sinew, twisted and stretched. They have to dry before they hold a note.' },
  { group: 'Long evenings', name: 'Guitar', icon: 'guitar', needs: { gbody: 1, gtop: 1, gneck: 1, gstrings: 1, cord: 1 }, edge: true, make: 'Put the guitar together', text: 'Four parts, each an evening or more. Then it wants practice, a dry place, and tuning when the air is damp.' },
  { group: 'Long evenings', name: 'Big carving', icon: 'figure', needs: { round: 1 }, later: { fat: 1 }, key: 'carving', text: 'A log stood on end, carved into an animal I have seen out here. Rough it out, shape it, cut the detail, then rub in fat. Wet wood close to a fire cracks.' },
  { group: 'Long evenings', name: 'Wooden spoon', icon: 'spoon', needs: { split: 1 }, or: ['sticks'], edge: true, make: 'Wooden spoon', text: 'Hot food is better with one.' },
  { group: 'Long evenings', name: 'Wooden bowl', icon: 'bowl', needs: { split: 1 }, edge: true, make: 'Wooden bowl', text: 'Burned out with coals beside a fire, then scraped smooth.' },
  { group: 'Long evenings', name: 'Willow whistle', icon: 'whistle', needs: { withes: 1, cord: 1 }, edge: true, make: 'Willow whistle', text: 'In spring the bark slips off whole and no cord is needed. The rest of the year it is split, hollowed and bound.' },
  { group: 'Long evenings', name: 'Day stick', icon: 'tally', needs: { sticks: 1 }, edge: true, make: 'Day stick', text: 'A notch for every day out here.' },
  { group: 'Long evenings', name: 'Carved figure', icon: 'figure', needs: { split: 1 }, edge: true, make: 'Small carved figure', or: ['sticks'], text: 'Good company, and good for the spirits.' },
];
// The job to do now for something made by hand: the next step of one already begun, or else the first.
export function stepOf(g, r) { const all = makeEntries(g); return all.find(e => (r.then || []).includes(e.label)) || all.find(e => e.label === r.make); }
// What still stands in the way, in words, or null.
export function missing(g, r) {
  if (r.make) { const e = stepOf(g, r); return e ? e.why ?? null : 'I have one'; }
  const l = lacks(g, r.needs); return l.length ? `Needs ${l.join(' and ')}` : null;
}

// Where to look for each thing, for a click on what is missing.
export const WHERE = {
  sticks: 'Off the ground under trees, or dead branches broken from a spruce or a standing dead tree.', twigs: 'Dead ones snap off low on any spruce.', split: 'Split a log length with an axe or a stone hatchet.', round: 'Cut a felled tree into lengths. Dead ones are lighter and dry.',
  pole: 'Cut down a young spruce, or work a long branch free of a fallen log.', boughs: 'From the low branches of any spruce.', debris: 'Right-click the forest floor, then Gather, and rake it up.', stone: 'Right-click the ground near the stream, then Gather. The gravel is full of them.',
  chert: 'In the gravel by the stream. Turn stones over, or look for tool stone.', slate: 'In the gravel by the stream. It lies flat and gray among the round ones.', sandstone: 'In the gravel by the stream. It feels gritty as a file.', flake: 'Struck from chert with a hard stone.',
  strips: 'Strip the bark off a willow. They grow along the stream.', roots: 'Dig them up beside a spruce.', cord: 'Twist it from two willow bark strips, or from spruce roots.', bark: 'Loose bark peels off any white birch.', tarp: 'Only what I walked in with. Boughs and moss do the same job, slower.',
  grass: 'In open ground, under Gather.', hide: 'Off a hare or anything bigger, when the kill is cleaned.', leather: 'Hide that has been scraped, greased and worked soft.', bone: 'Kept from a kill when it is cleaned.', sinew: 'From the legs and back of a kill, when it is cleaned.', guts: 'From a kill or a fish, when it is cleaned.', fat: 'From a kill, when it is cleaned.',
  withes: 'Cut long shoots from a willow. They grow along the stream.', gbody: 'Roughed out of a log length, then hollowed with coals.', gtop: 'Shaved from split wood.', gneck: 'Carved from split wood.', gstrings: 'Twisted from guts or sinew, then dried.',
  pelt: 'A raw hide, scraped on the flesh side only, and dried.', fur: 'A dry pelt, greased and worked soft.', legbone: 'From a moose, when it is cleaned.',
  sapling: 'A young spruce, cut with an axe, a saw or a stone hatchet.', scraped: 'A raw hide, scraped clean and hung to dry.', drymeat: 'Thin strips, hung on a drying rack for a few days.', tallow: 'Fat melted in a pot over the fire.', pebble: 'In the gravel by the stream.',
  gillnet: 'Only what I walked in with. A net can be knotted from cord, slowly.', hooks: 'Brought from home, or carved from a bone.',
  netting: 'Only what I walked in with. A net can be knotted from cord, slowly.', wire: 'Only what I walked in with. Cord makes a snare too.', rope: 'Only what I walked in with. Cord does for smaller things.', edge: 'A knife or an axe. Or strike flakes from chert, which lies in the gravel by the stream.',
};
export const where = id => WHERE[id] || (ITEMS[id].gear ? 'Only what I walked in with.' : ITEMS[id].info);
