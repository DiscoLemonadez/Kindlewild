# Boreal survival (working title: Alone)

A realistic survival game set in a boreal forest, played in the browser. First playable test: one character (the Builder), one autumn start, and the first night.

## Play it on your computer

The game is plain web files with no build step, but it has to be served, not opened as a file:

    npx http-server -c-1 .

Then open the address it prints.

## Where things are

- `src/carry.js` says where things are carried: the pockets of the pack, their grids, and how big everything is. `src/panels.js` draws the pack and body screens, and `src/icons.js` the pictures in them. `src/gear.js` is the screen where the gear is chosen: its groups and the ready kits.
- `src/journal.js` keeps the short journal of each day and says, truthfully, what each night was like. The morning card, the day log and the last card all read from it.
- `src/world.js` grows the land from the run's seed. Only what the player changes is saved.
- `src/body.js`, `fire.js`, `weather.js`, `items.js` and `actions.js` hold the rules. They know nothing about drawing.
- `src/layout.js` is the half-metre building grid: what space each thing takes, what is in its way, and what is cleared for it. `src/placing.js` shows the see-through picture that is pointed into place. `node tools/check-layout.mjs` checks it.
- `src/rooms.js` holds walls, doorways and roofs on a one-metre grid, works out which walls close in a room, and what that room keeps out. `src/roomart.js` draws them a load at a time, `src/laying.js` drags out the floor plan, and `src/indoors.js` keeps firelight inside the walls. `node tools/check-rooms.mjs` checks them and `node tools/shots-rooms.mjs <folder> styles|grow|inside|drag day|night|snow` takes pictures.
- `src/lodges.js` holds the shelters that go up as one thing (wigwam, A-frame, pit house, snow hut) and the raised cache: their stages, material, work time and what they keep out. `src/lodgeart.js` draws them a load at a time. Drying poles under any closed roof make a smokehouse (`loftEntry` in `src/food.js`). `node tools/check-lodges.mjs` builds each one, `node tools/shots-lodges.mjs <folder> all|grow|inside|place day|night|snow` takes pictures.
- `src/stoop.js` knows how low every roof hangs at any point, and `src/person.js` bends, squats or crawls just enough to stay under it. A new roof needs its underside described there. `node tools/check-headroom.mjs [kind ...]` tries every pose all over the floor of each shelter.
- `src/injuries.js` is the switch for getting cut and hurt. It is off until healing is worked out: set `INJURY.on` to true and the hurts, their care, the first-aid kit and the warnings come back.
- `src/hurts.js` holds cuts, burns, blisters, sprains, frostnip and illness, how they are looked after, and what can be worn or stuffed in the jacket. `src/mind.js` holds spirits, tiredness and giving up. `node tools/check-body.mjs` proves what each one costs.
- `src/ford.js` holds wading, currents, being swept off and logs across a stream, `src/icefall.js` thin ice and hauling out, `src/steep.js` climbing, slips and falls, `src/blaze.js` sparks and burning shelters (`src/blazeart.js` draws them). `node tools/check-dangers.mjs` checks all four, `node tools/shots-dangers.mjs <folder> river|ice|slope|fire|cabin|wigwam` plays and photographs them.
- `src/season.js` works out frost, snow, ice and leaves from the weather, and what they do to camp. `node tools/check-season.mjs` checks the year, `node tools/winter-camp.mjs` plays four days in camp at five dates.
- `src/evening.js` holds the crafts for long evenings: willow baskets, the guitar, big carvings and small things. `src/eveningart.js` draws them, `src/eveningvoice.js` has his thoughts about them, and `src/strings.js` plays the guitar and whistle live. `node tools/check-evening.mjs` makes every one of them, `node tools/ui-evening.mjs` does it with the mouse, `node tools/shots-evening.mjs` draws them all.
- `src/game.js` ties the rules together: moving, queued jobs, sleep, saving.
- `src/food.js` holds what happens to food: spoiling, drying, smoking, cooking in a pot, and the places to store it. `traps.js` holds snares, nets, lines, weirs and where the fish are, `gear.js` what the smaller gear can do, and `camp.js` draws the racks, stores and nets. `node tools/check-food.mjs 10` also plays ten days of fishing and prints what was eaten.
- `src/forage.js` holds wild food besides blueberries (cranberries, rose hips, inner bark), the limit on lean meat, the sizes of fish and the fall fish run. `node tools/ui-forage.mjs` tries it through the real menus. `WARM=1 node tools/play-days.mjs 7 allround 45 0 0.2` shows how food alone goes.
- `src/animals.js` holds the animals, their homes, tracks and thieves. `src/hunt.js` is the hunting: look for tracks, follow them, get close, shoot, each by chance and with the odds told in words. `src/beasts.js` draws them, `src/huntart.js` has the models and icons of what a kill gives, and `node tools/check-animals.mjs` tries it all out.
- `src/nav.js` is knowing the way: how sure he is of it (dark, fog and snow take it away on ground he does not know), blazes and cairns, which way camp is, and what his bark map holds. `src/mapview.js` draws the map, `src/navart.js` the blazes. `node tools/check-nav.mjs` checks it, `node tools/ui-map.mjs` opens the map in the real page, pictures with `tools/shots-nav.mjs`.
- `src/whole.js` holds what is made from hide, bone and fat: furs, winter clothes, marrow, candles and the stone lamp. `src/worn.js` shapes them on him. `src/furs.js` says what each piece of clothing does for the body and what wet does to it, and `src/wholeart.js` draws them. `node tools/check-whole.mjs` tries it all through the menus, and `node tools/ui-whole.mjs` checks the screens.
- `src/clearing.js` clears ground for a camp and piles what comes off it (`node tools/check-clearing.mjs`, pictures with `tools/shots-clearing.mjs`).
- `src/shelter.js` holds everything about roofs: what they can be tied to, what ground they cover, and how much rain, wind and cold each one stops. `tying.js` is the picking of the two ends with the mouse.
- `src/view.js` draws it. `models.js`, `props.js`, `person.js`, `figure.js` (the drawn look of the character) and `art.js` turn the files in `assets/` into what it draws, and `looks.js` holds the target lighting, with its own set for when snow lies. The season is drawn from `game.season` alone: snow and frost are laid over every surface by `snowOn` in `paint.js`, over the land and the ice in `view.js`. `tools/shots-season.mjs` takes a picture of each stage.
- `src/places.js` decides from the seed which big squares of land hold a beaver pond, a bog, an old burn, a trapper’s cabin or a cliff, and shapes the ground there. It is part of land 4; older runs keep the land they had. `src/visits.js` is what can be done, found and feared in them. `node tools/check-places.mjs`, `check-visits.mjs` and `ui-places.mjs` test them.
- `src/placeart.js` shapes what belongs to the five places of `places.js`: burnt trees, the beaver's dam and lodge, the cabin, the bog and the cliff. The ground there is coloured in `view.js` from `Places.ground`. `node tools/shots-places.mjs all day snow` takes the pictures.
- `src/main.js` has the screens, menus and controls. `cursor.js` draws the mouse pointers.
- `src/audio.js` mixes the recorded forest in `assets/sound/` with footsteps and tools made live. `src/music.js` plays the light music. `tools/make-sounds.py` prepares the recordings, and `assets/sound/CREDITS.md` says whose they are. `node tools/check-sound.mjs` writes what the player hears to files.
- `art/` holds this game's own models. `node tools/pack-models.mjs` packs them into `assets/models.json`, which the game loads together with the pictures in `assets/`. `lib/` holds three.js 0.186 (MIT licence).
- `tools/` has checks. `first-night.mjs` plays a whole first night without drawing, for example `node tools/first-night.mjs 7 good` (also `lazy`, `nothing`, `wet`). `play-days.mjs` plays a sensible person through weeks, only through the menus, and prints weight, mood, wood, hurts and bugs, for example `node tools/play-days.mjs 7 fisher 20`. The `ui-` and `shots-` files drive the real page in Chrome through playwright-core.
