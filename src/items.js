// Everything that can be carried, burned, eaten or worn out.
import { ifHurts } from './injuries.js';
export const ITEMS = {
  // gear, with prices in starting points
  axe:     { name: 'Axe', lb: 3.5, gear: 5, edge: 2, chop: true, get info() { return 'Fells and splits.' + ifHurts(' The most dangerous thing out here to slip with.', ' Nothing else out here does as much with one swing.'); } },
  saw:     { name: 'Folding saw', lb: 0.9, gear: 4, chop: true, get info() { return ifHurts('Cuts wood with less effort and risk than an axe.', 'Cuts wood with less effort than an axe.') + ' It can’t split.'; } },
  knife:   { name: 'Belt knife', lb: 0.5, gear: 3, edge: 1, info: 'For carving, feather sticks and cutting boughs.' },
  ferro:   { name: 'Ferro rod', lb: 0.15, gear: 4, info: 'Throws hot sparks, even damp. It still needs dry tinder. I keep it on a cord round my neck.' },
  tarp:    { name: 'Tarp', lb: 2.6, gear: 3, info: 'A dry roof in minutes. No warmth of its own.' },
  pot:     { name: 'Cooking pot', lb: 1.8, gear: 4, holds: 2, metal: true, info: 'Goes straight on the fire to boil water.' },
  bag:     { name: 'Sleeping bag', lb: 4.5, gear: 5, info: 'The best sleep in the cold, as long as it stays dry.' },
  blanket: { name: 'Wool blanket', lb: 4, gear: 2, info: 'Warm even when damp.' },
  pemmican:{ name: 'Pemmican', lb: 0.125, gear: 4, pack: 40, kcal: 350, info: 'Dried meat and fat. Every bite counts.' },
  bottle:  { name: 'Water bottle', lb: 0.3, gear: 1, holds: 1, info: 'Carries water. It can’t go on the fire.' },
  steel:   { name: 'Steel bottle', lb: 0.8, gear: 2, holds: 1, metal: true, info: 'Carries water, and can stand in the fire with the cap off to boil it.' },
  lamp:    { name: 'Headlamp', lb: 0.2, gear: 1, info: 'About 40 hours of light, then nothing.' },

  // more gear
  gillnet: { name: 'Gill net', lb: 1.2, gear: 5, info: 'Forty feet of fine mesh with floats. Set across a pool, it fishes day and night.' },
  netting: { name: 'Roll of netting', lb: 1, gear: 3, info: 'Loose knotted mesh. It can be cut and tied into nearly anything that has to hold something in, up or out.' },
  hooks:   { name: 'Hooks and line', lb: 0.15, gear: 3, info: 'A spool of strong line and a tin of hooks. It wants bait, and patience.' },
  wire:    { name: 'Snare wire', lb: 0.3, gear: 3, pack: 6, info: 'Brass wire. Holds its loop, and nothing chews through it.' },
  rope:    { name: 'Rope', lb: 2, gear: 2, info: 'Fifty feet. Hangs food out of reach, lifts heavy things, ties anything.' },
  bow:     { name: 'Hunting bow', lb: 2.5, gear: 6, info: 'Quiet, and good for as long as the arrows are.' },
  arrow:   { name: 'Arrow', lb: 0.08, info: 'Worth walking a long way to get back.' },
  slingshot:{ name: 'Slingshot', lb: 0.4, gear: 3, info: 'For small game, close up. The stream is full of ammunition.' },
  aid:     { name: 'First-aid kit', lb: 0.8, gear: 2, info: 'Bandages, tape, a needle for splinters and something that stings.' },
  sewing:  { name: 'Sewing kit', lb: 0.1, gear: 1, info: 'Needles and strong thread. Mends clothes, and joins hides.' },
  salt:    { name: 'Salt', lb: 1, gear: 2, info: 'Draws the water out of meat and fish, so they keep.' },
  mitts:   { name: 'Wool hat and mitts', lb: 0.5, gear: 2, info: 'Fingers that still work in the cold.' },
  parka:   { name: 'Winter parka', lb: 3.2, gear: 5, info: 'Thick, long and windproof. Too hot for summer, and it fills the pack until I need it.' },
  poncho:  { name: 'Rain poncho', lb: 0.9, gear: 2, info: 'Keeps rain off me and most of the pack. The wind gets under it.' },
  whetstone:{ name: 'Whetstone', lb: 0.4, gear: 1, info: 'Puts an edge back on anything made of iron.' },
  spade:   { name: 'Folding spade', lb: 2.4, gear: 3, digs: 3.4, info: 'Holes, hearths, roots and snow.' },
  candle:  { name: 'Candle', lb: 0.3, gear: 1, info: 'A steady little flame. Good for coaxing damp wood, and for company.' },
  trailmix:{ name: 'Trail mix', lb: 0.15, gear: 2, pack: 16, kcal: 210, info: 'Nuts and raisins. Easy to finish without noticing.' },

  // what he walked in wearing, once it is off him. See drying.js
  jacket:  { name: 'Canvas jacket', lb: 3, tool: true, info: 'Keeps the wind out, and most of a shower.' },
  sweater: { name: 'Wool sweater', lb: 1.8, tool: true, info: 'Thick wool. Still a little warm when it’s wet.' },
  shirt:   { name: 'Wool shirt and trousers', lb: 3.4, tool: true, info: 'Without these I’m standing out here in long underwear.' },
  boots:   { name: 'Leather boots', lb: 4, tool: true, info: 'With the socks stuffed inside. I don’t get far without them.' },

  // tinder
  bark:    { name: 'Birch bark', lb: 0.1, fuel: 'tinder', info: 'Tinder. Oily and papery. It’ll even take a flame a little damp.', oily: true },
  grass:   { name: 'Dry grass', lb: 0.1, fuel: 'tinder', info: 'Tinder. Flares up fast and is gone.' },
  curls:   { name: 'Feather sticks', lb: 0.2, fuel: 'tinder', info: 'Tinder. Dry wood shaved into curls.' },
  charcoal:{ name: 'Charcoal', lb: 0.05, info: 'Black, light and soft. It leaves a dark line on bark.' },
  map:     { name: 'Bark map', lb: 0.15, tool: true, info: 'My own map, in charcoal. It’s only as good as I was the day I drew it.' },
  // wood, by thickness
  twigs:   { name: 'Bundle of twigs', lb: 1, fuel: 'twigs', info: 'Match-thin to pencil-thin. The step between tinder and real wood.' },
  sticks:  { name: 'Bundle of sticks', lb: 4, fuel: 'sticks', info: 'Thumb-thick. Burns a good half hour.' },
  split:   { name: 'Split wood', lb: 5.5, fuel: 'split', info: 'Splitting opens up the dry heart of the log.' },
  round:   { name: 'Log length', lb: 22, fuel: 'round', info: 'Too thick to catch without a strong fire under it. Better split.' },
  thinlog: { name: 'Thin log', lb: 7, fuel: 'split', info: 'Cut from a young spruce. As good as a big one in a wall, only thinner, and it burns without splitting.' },
  pole:    { name: 'Long pole', lb: 14, info: 'Straight and strong enough to hold up a shelter.' },
  // materials
  digstick:{ name: 'Digging stick', lb: 1.8, digs: 1.7, info: 'A hard stick cut to a chisel point. It breaks up soil that hands can’t.' },
  shovel:  { name: 'Wooden shovel', lb: 3, digs: 2.8, info: 'Carved from one split log. Lifts loose soil fast, as long as nobody pries with it.' },
  boughs:  { name: 'Spruce boughs', lb: 6, info: 'Springy. Layered thick, they keep the cold ground away.' },
  debris:  { name: 'Moss and leaves', lb: 4, info: 'Traps still air. The deeper the pile, the warmer the hut.' },
  mud:     { name: 'Wet mud', lb: 8, info: 'Heavy, cold and sticky. Smeared over moss, it seals a sloped wall until the rain takes it.' },
  roots:   { name: 'Spruce roots', lb: 0.6, info: 'Long and tough. Split and twisted, they make cord.' },
  strips:  { name: 'Willow bark strips', lb: 0.3, info: 'The tough inner bark, peeled long. Twisted against itself, it makes cord.' },
  cord:    { name: 'Cord', lb: 0.2, info: 'Twisted by hand. Strong enough for lashing.' },
  // tool stone, and what comes of it
  chert:   { name: 'Chert', lb: 1.5, info: 'Smooth and waxy, and it breaks like glass. Struck with a hard stone, it sheds flakes with a razor edge.' },
  slate:   { name: 'Slate', lb: 1.5, info: 'Shale, pressed hard deep underground. Splits into flat sheets that can be ground to a long, tough edge.' },
  sandstone:{ name: 'Sandstone', lb: 3, info: 'Gritty as a file. Grinds slate or a hard cobble to an edge, and sharpens a dull one. It doesn’t get used up.' },
  flake:   { name: 'Stone flake', lb: 0.05, edge: 1, info: 'Sharper than most knives, and brittle. It won’t last long.' },
  stoneknife:{ name: 'Stone knife', lb: 0.4, edge: 1, tool: true, info: 'A chert flake set in a split handle and bound with cord.' },
  slateknife:{ name: 'Slate knife', lb: 0.5, edge: 1, tool: true, info: 'Ground to an edge on sandstone. People here carried these for thousands of years.' },
  hatchet: { name: 'Stone hatchet', lb: 2.4, edge: 1, chop: true, slow: 2.2, tool: true, info: 'A hard cobble, ground to a bit and lashed to a handle. It bruises its way through wood, but it gets there.' },
  stone:   { name: 'Stone', lb: 4, info: 'From dry ground, so it shouldn’t burst in the fire.' },
  barkpot: { name: 'Bark container', lb: 0.4, holds: 1.2, info: 'Folded birch bark. Fill it at the stream. Four hot stones from the fire, dropped in, will boil it.' },
  bowdrill:{ name: 'Bow drill set', lb: 1.4, info: 'Spindle, board, bow and cord. Patience is the other part.' },
  figure:  { name: 'Carved figure', lb: 0.4, info: 'A little rough around the ears. It’s good company.' },
  // for the evenings
  withes:  { name: 'Willow shoots', lb: 0.5, info: 'Long, thin and straight, for weaving.' },
  weave:   { name: 'Unfinished basket', lb: 0.9, tool: true, info: 'Willow, over and under.' },
  basket:  { name: 'Willow basket', lb: 1.3, tool: true, info: 'Berries and other small things go straight into it.' },
  gblank:  { name: 'Guitar body, unfinished', lb: 7, tool: true, info: 'Half a log in the shape of a long pear.' },
  gbody:   { name: 'Guitar body', lb: 2.4, tool: true, info: 'Hollow, and light for its size. It hums when I knock on it.' },
  gtop:    { name: 'Guitar top', lb: 0.3, tool: true, info: 'Spruce shaved so thin that light comes through.' },
  gneck:   { name: 'Guitar neck and pegs', lb: 1, tool: true, info: 'Straight-grained, with four pegs to turn.' },
  gstrings:{ name: 'Guitar strings', lb: 0.05, tool: true, info: 'Four of them, twisted and stretched.' },
  guitar:  { name: 'Homemade guitar', lb: 3.4, tool: true, info: 'A log, four strings and a lot of evenings. Keep it dry.' },
  spoon:   { name: 'Wooden spoon', lb: 0.1, tool: true, info: 'Carved to fit my mouth and nobody else’s.' },
  bowl:    { name: 'Wooden bowl', lb: 0.7, holds: 0.6, info: 'Burned hollow and scraped smooth. Can’t go on the fire.' },
  whistle: { name: 'Willow whistle', lb: 0.05, tool: true, info: 'One clear note, and a few more if I bend it.' },
  tally:   { name: 'Day stick', lb: 0.3, tool: true, info: 'A notch for every day.' },
  // catches and food
  hare:    { name: 'Snowshoe hare', lb: 3, kill: ['meat', 3], also: { hide: 1, bone: 1, sinew: 1, guts: 1 }, info: 'Lean. Has to be skinned and cleaned before it’s food.' },
  squirrel:{ name: 'Red squirrel', lb: 0.5, kill: ['meat', 1], also: { hide: 0.4, guts: 0.5 }, info: 'Hardly a mouthful, once it’s cleaned.' },
  fish:    { name: 'Whitefish', lb: 2.2, kill: ['fillet', 3], also: { guts: 1 }, info: 'Has to be gutted before it’s food.' },
  grayling:{ name: 'Grayling', lb: 0.8, kill: ['fillet', 1], also: { guts: 0.5 }, info: 'Small, with a fin like a sail. Has to be gutted before it’s food.' },
  bigfish: { name: 'Big whitefish', lb: 3, kill: ['fillet', 4], also: { guts: 1 }, info: 'As long as my forearm. Has to be gutted before it’s food.' },
  meat:    { name: 'Raw meat', lb: 0.5, kcal: 250, raw: 'cooked', info: 'Should go over the fire before I eat it.' },
  fillet:  { name: 'Raw fish', lb: 0.5, kcal: 245, raw: 'cookfish', info: 'Should go over the fire before I eat it.' },
  cooked:  { name: 'Cooked meat', lb: 0.4, kcal: 250, info: 'Hot, smoky, and worth every step it took.' },
  cookfish:{ name: 'Cooked fish', lb: 0.4, kcal: 245, info: 'Falls off the bone.' },
  // from animals and the store
  spear:   { name: 'Wooden spear', lb: 2.2, tool: true, info: 'A straight pole with a point hardened in the fire. For fish, and for keeping something at a distance.' },
  grouse:  { name: 'Spruce grouse', lb: 1.2, kill: ['meat', 2], also: { bone: 0.6, fat: 0.4, guts: 1 }, info: 'Has to be plucked and cleaned before it’s food.' },
  duck:    { name: 'Mallard', lb: 2.4, kill: ['meat', 2], also: { bone: 0.6, fat: 0.6, guts: 1 }, info: 'Fat under the skin, the way ducks are. Has to be plucked and cleaned before it’s food.' },
  hide:    { name: 'Raw hide', lb: 0.6, info: 'Scraped and dried it is stiff and strong. Scraped, greased and worked, it is soft.' },
  scraped: { name: 'Scraped hide', lb: 0.45, info: 'Clean of fat and flesh. Once it’s dry it can be greased and worked soft.' },
  pebble:  { name: 'Round pebbles', lb: 0.12, info: 'Smooth, and heavy for their size. They fly straight.' },
  pelt:    { name: 'Scraped pelt', lb: 0.5, info: 'Fur on one side, scraped clean on the other. Once it’s dry it can be greased and worked soft.' },
  fur:     { name: 'Soft fur', lb: 0.45, info: 'Nothing woven is this warm for its weight.' },
  furmitts:{ name: 'Hide mittens', lb: 0.4, tool: true, info: 'No good for knots. Good for keeping fingers.' },
  hood:    { name: 'Fur hood', lb: 0.5, tool: true, info: 'Deep enough that the wind can’t find my ears.' },
  vest:    { name: 'Fur vest', lb: 1.6, tool: true, info: 'Goes over the jacket, fur side in. As good as another sweater, and better than that when it’s still.' },
  liners:  { name: 'Fur boot liners', lb: 0.4, tool: true, info: 'Fur stockings for inside my boots.' },
  robe:    { name: 'Fur robe', lb: 3.6, tool: true, info: 'Covers me when I lie down, and goes round my shoulders when I sit.' },
  awl:     { name: 'Bone awl', lb: 0.05, tool: true, info: 'A splinter of bone ground to a point. It makes the holes, and sinew does the rest.' },
  legbone: { name: 'Leg bone', lb: 2.5, info: 'Big, and heavy with marrow. A stone will open it.' },
  marrow:  { name: 'Marrow', lb: 0.075, kcal: 250, info: 'Soft, pale and nearly all fat. The best bite on the animal.' },
  fatlamp: { name: 'Stone lamp', lb: 2.6, tool: true, info: 'A hollow stone that burns fat. Light to work by, and a little warmth in a small shelter.' },
  waterskin:{ name: 'Water skin', lb: 0.3, holds: 2, info: 'It was a bladder once. It carries two litres, and it can’t go near the fire.' },
  leather: { name: 'Soft hide', lb: 0.4, info: 'Warm, quiet, and it takes a needle.' },
  bone:    { name: 'Bone', lb: 0.3, info: 'Splits into points, needles and hooks.' },
  sinew:   { name: 'Sinew', lb: 0.05, info: 'Dried and shredded into threads. Stronger than any cord I can twist.' },
  guts:    { name: 'Guts', lb: 0.5, info: 'Bait. It smells, and everything out here has a nose.' },
  fat:     { name: 'Fat', lb: 0.25, kcal: 900, info: 'The thing the body wants most out here. Keeps well once it’s rendered.' },
  tallow:  { name: 'Rendered fat', lb: 0.22, kcal: 860, info: 'Melted slowly, strained and set hard. Keeps for months, and there’s nothing richer.' },
  grubs:   { name: 'Grubs', lb: 0.02, kcal: 12, info: 'Fat white things out of a rotten log. Fish love them. I could, if I had to.' },
  netbag:  { name: 'Net bag', lb: 0.3, tool: true, info: 'Holds food up in a tree, or down in cold water.' },
  dipnet:  { name: 'Dip net', lb: 1.6, tool: true, info: 'Mesh on a hoop, on a long handle. For scooping fish out of narrow water.' },
  seine:   { name: 'Drag net', lb: 2.2, tool: true, info: 'A strip of mesh between two sticks, with stones tied along the bottom. Walked through narrow water, it sweeps up what is there.' },
  drymeat: { name: 'Dried meat', lb: 0.12, kcal: 240, info: 'Light, hard, and it keeps.' },
  dryfish: { name: 'Dried fish', lb: 0.12, kcal: 235, info: 'Stiff as a board, and it keeps.' },
  peat:    { name: 'Peat moss', lb: 0.4, get info() { return 'Soaks up many times its own weight.' + ifHurts(' On a wound it keeps things clean.'); } },
  resin:   { name: 'Spruce resin', lb: 0.05, info: 'Sticky, sharp-smelling lumps off a spruce. Warmed soft and spread on a clean cut, it seals it and keeps the rot out.' },
  tin:     { name: 'Old tin can', lb: 0.2, holds: 0.7, metal: true, info: 'Rusty on the outside, sound on the inside. It can stand right in the coals.' },
  berries: { name: 'Blueberries', lb: 0.22, kcal: 57, water: 0.08, info: 'Sweet, and gone too soon. Berries alone won’t keep anyone going.' },
  cranberries:{ name: 'Lowbush cranberries', lb: 0.22, kcal: 46, water: 0.08, info: 'Sour enough to make my eyes water. They keep for months.' },
  hips:    { name: 'Rose hips', lb: 0.2, kcal: 70, water: 0.04, info: 'Sweet skin around a lot of itchy seeds. Better after a frost.' },
  innerbark:{ name: 'Inner bark', lb: 0.2, kcal: 40, info: 'The soft layer under the outer bark. People have lived through bad winters on it.' },
};

// What a stack of food remembers: how far gone it is, how much salt it took, and how dry it is. Stacks put together share it out,
// but fresh food does not go in with food that is turning.
const MIX = ['age', 'salt', 'dry', 'smoke', 'stiff', 'holes', 'tear', 'seam'];      // smoke and stiff belong to hides, see furs.js. holes, tear and seam belong to the tarp, see canvas.js
export const aging = s => { let o; for (const k of MIX) if (s[k]) (o ||= {})[k] = s[k]; return o; };
export const alike = (a, b) => MIX.every(k => Math.abs((a[k] || 0) - ((b && b[k]) || 0)) < 0.3);
export function mixIn(s, n, b) { for (const k of MIX) { const v = ((s[k] || 0) * s.n + ((b && b[k]) || 0) * n) / (s.n + n || 1); if (v) s[k] = v; else delete s[k]; } }
const DRIED = new Set(['drymeat', 'dryfish', 'pemmican', 'trailmix', 'tallow']);
// How food looks and smells, in words. Empty while there is nothing to say.
export function foodWord(s) {
  const a = s.age || 0;
  if (s.id === 'tarp') return s.tear > 0.01 ? 'torn' : s.holes > 0 ? 'burnt through in places' : '';
  if (s.frozen) return 'frozen hard';
  if (s.id === 'hide') return a > 0.75 ? 'hair slipping' : a > 0.5 ? 'starting to smell' : '';
  if (DRIED.has(s.id)) return a > 0.75 ? 'moldy' : a > 0.4 ? 'a spot of mold' : (s.wet || 0) > 0.25 ? 'getting damp' : '';
  if (/berries$|^hips/.test(s.id)) return a > 0.85 ? 'moldy' : a > 0.6 ? 'going to wine' : a > 0.35 ? 'soft' : '';
  return a > 0.95 ? 'rotten' : a > 0.75 ? 'turned' : a > 0.55 ? 'starting to turn' : a > 0.3 ? 'not as fresh as it was' : s.dry > 0.6 ? 'nearly dry' : s.dry > 0.25 ? 'half dry' : s.salt > 0.4 ? 'salted' : '';
}
const FOODSAY = { 'hair slipping': 'The hair comes away in my fingers. Too late for fur, but bare hide will still do.', 'starting to smell': 'It’s starting to smell. It should be scraped soon.', 'frozen hard': 'Frozen hard. It’ll keep as long as the cold does.', moldy: 'Moldy. I’d be sorry I ate it.', 'a spot of mold': 'A spot of mold. I could scrape that off.', 'getting damp': 'It’s getting damp. It has to stay dry, or it molds.', 'going to wine': 'It smells like wine. Not the good kind.', soft: 'Going soft.', rotten: 'Rotten. Bait, maybe.', turned: 'Sour, and sticky to the touch. It’s turned.', 'starting to turn': 'It smells a little off. It’s starting to turn.', 'not as fresh as it was': 'Not as fresh as it was, but fine.', 'nearly dry': 'Stiff, and nearly dry through.', 'half dry': 'Dry on the outside, soft in the middle.', salted: 'Rubbed with salt.' };
const leftWord = u => (u < 0.12 ? '' : u < 0.4 ? 'Most of it is left.' : u < 0.65 ? 'About half is left.' : u < 0.9 ? 'Not much left.' : 'Nearly gone.');

// Things that carry a state of their own, such as an edge or water, and never merge into a heap.
export const single = id => !!(ITEMS[id].holds || ITEMS[id].gear || ITEMS[id].tool);
export const SHARPENS = new Set(['axe', 'knife', 'slateknife', 'hatchet']);

// How many starting points there can be, and how many there are unless the player picks another number.
export const POINTS = [12, 18, 24, 30], BUDGET = 18;
export const DEFAULT_KIT = ['axe', 'ferro', 'tarp', 'pot', 'blanket'];          // all 18 points, and something to carry and boil water in

export const FUEL = {
  tinder: { power: 2.3, mins: 9, need: 0.3, warm: 0.3 },
  twigs:  { power: 3.4, mins: 20, need: 1.2, warm: 0.8 },
  sticks: { power: 4.8, mins: 60, need: 2.6, warm: 2 },
  split:  { power: 5.4, mins: 110, need: 3.8, warm: 4.5 },
  round:  { power: 6.2, mins: 260, need: 5.4, warm: 11 },
};

export function wetWord(w) {
  return w < 0.06 ? 'bone dry' : w < 0.18 ? 'dry' : w < 0.38 ? 'damp' : w < 0.68 ? 'wet' : 'soaked';
}

// How much water is in it, the way it looks held up to the light.
export function waterWord(s) {
  const k = s.water / ITEMS[s.id].holds, what = s.brew ? `${s.brew.sour ? 'sour ' : ''}${s.brew.name}` : s.clean ? 'boiled water' : 'raw water';
  return !(s.water > 0.02) ? 'empty' : k > 0.93 ? `full of ${what}` : k > 0.65 ? `nearly full of ${what}` : k > 0.35 ? `half full of ${what}` : k > 0.12 ? `a little ${what} left` : `a last swallow of ${what}`;
}
// How much there is to a bite of it. Nobody out here can count calories.
const biteWord = n => (n >= 600 ? 'About the richest thing there is out here.' : n >= 300 ? 'Rich. It fills more than it looks.' : n >= 150 ? 'Real food, but a day’s work takes a lot of it.' : 'Hardly anything in one of these.');

export function describe(stack, skill) {
  const it = ITEMS[stack.id], w = stack.wet || 0, word = wetWord(w);
  const parts = [it.info];
  if (it.fuel || ['debris', 'boughs', 'blanket', 'bag'].includes(stack.id)) {
    let t = `${stack.n > 1 ? 'These are' : 'This is'} ${word}.`;
    if (it.fuel && w > 0.18 && skill >= 3) t += it.fuel === 'round' || it.fuel === 'split' ? ' The heart may be drier than the outside.' : ' Some time beside a fire would fix that.';
    if (it.fuel === 'tinder' && w > 0.3) t += stack.id === 'bark' ? ' It might still catch.' : ' I wouldn’t count on it.';
    parts.push(t);
  }
  if (it.holds) parts.push(stack.water > 0.02 ? `${waterWord(stack)[0].toUpperCase()}${waterWord(stack).slice(1)}.` : stack.snow > 0.02 ? 'Packed with snow.' : 'It’s empty.');
  if (SHARPENS.has(stack.id)) parts.push((stack.dull || 0) > 0.5 ? 'The edge is getting dull.' : 'The edge is good.');
  if (foodWord(stack)) parts.push(FOODSAY[foodWord(stack)]);
  if (stack.used && stack.id !== 'lamp' && leftWord(stack.used)) parts.push(stack.id === 'hooks' && stack.used > 0.95 ? 'All the hooks are out.' : leftWord(stack.used));
  if (stack.wear > 0.2) parts.push(stack.wear > 0.6 ? 'Badly torn. It needs mending.' : 'A few holes in it.');
  if (['gillnet', 'dipnet', 'seine'].includes(stack.id) && w > 0.4) parts.push('It’s wet. It should be spread out to dry, or it’ll rot.');
  if (['jacket', 'sweater', 'shirt', 'boots'].includes(stack.id)) {
    if (stack.torn > 0.25) parts.push(stack.torn > 0.6 ? 'It’s in rags.' : 'It’s torn, and wants a needle.');
    parts.push(w < 0.18 ? 'Dry.' : `Still ${word}. It won’t dry in the bag. It should hang somewhere.`);
  }
  if (stack.smoke > 0.5) parts.push('Smoked, so it dries soft.');
  if (stack.stiff > 0.3) parts.push('It got soaked, and it’s gone stiff as bark. It wants working soft again.');
  if (stack.id === 'fatlamp' && stack.oil) parts.push('There’s fat in it.');
  if (it.kcal) parts.push(biteWord(it.kcal));
  return parts.join(' ');
}
