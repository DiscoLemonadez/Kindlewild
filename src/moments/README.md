# Writing moments

A moment: something happens, time stops, he chooses. One entry in one of the lists in this folder. `water.js` begins with a full example.

    { id, w, when: c => true or false, loud, rest, title, text, choices: c => [choice, ...] }

- `id` unique, kebab-case. `w` weight, 1 is ordinary. Give 2 to 5 to what needs a rare place, hour or weather. `rest` days before it can return (25 if left out).
- `when` must make the text TRUE: season, light, weather, place, what he has. Nothing in the text may contradict the picture.
- `food: true` if it can bring a real meal (an animal, meat, a heap of berries). Those come far more rarely, and one a day at most.
- `hard: true` only happens in Hardcore, and never within three days of the last one like it. `of: 'bear'` or `'wolves'` makes it likelier on that animal's own ground.
- `loud: true` only if it would really make him stop in the middle of work (a sound, a gust, something close).
- `title` two or three plain words. `text` one string or several to pick from.
- 2 to 4 choices, 5 at most. Falsy ones are dropped, so `c.has('bow') && {...}` works.

A choice:

    { label, doing, min, met, pose, sound, p, note, then | yes + no }

- `min` game minutes it takes. Leave out for a choice that takes no time. `met` effort: 1.2 resting, 2 light, 4 steady, 6 hard. `pose`: stand, look, kneel, reach, chop, crawl. `sound`: water, rustle, wood, stone, carve, chop. `doing` is the job line if the label does not fit.
- `p` chance 0 to 1, or a function. Then give `yes` and `no`. The game itself tells the odds in words before `note`. Without `p`, give `then`.
- `note` short reason or cost, no full stop. He must be able to guess the trade.
- A result is a string, a list (one is picked), a function of c, or `{ text | say, do: c => {}, log, choices }`. `text` opens a card to read. `say` is just a passing thought: use it for quiet endings. `choices` leads to a second choice, at most two levels deep, except in the bear, wolf and moose stories, which may branch further.
- `hear: 'wolves' | 'ice' | 'tree'`, on a moment or a result, plays that sound as the card opens. `'quiet'` stops the wolves.
- `log` one past-tense line for his journal, no "I", no full stop, starts with a capital: 'Let a grouse be'. Give it to outcomes worth remembering. It is joined into "This morning I let a grouse be and ...", so it must read well there.

`c` (see `context` in `../moments.js`): hour, light 0-1, dark, low (dawn or dusk), rain, falling (snow), fog, wind (m/s), cloud, temp (F), moon, snow and ice (metres), leaves, berries, cranberries, hips, season, bank (metres to water), river, pool, open 0-1, trees 0-1, trail, roof, fire (a lit fire near him, or null), camp, sitting, walking, cold, numb, wet, thirsty, hungry, tired 0-100, mood 0-100, fear, near.spruce / birch / snag (standing dead spruce) / rock / log / roots (upturned stump) / willow / blueberry (how many within six metres), has(id), any(...ids), count(id), edge, food(), skill('hunt' | 'plants' | 'axe' | 'fire' | 'shelter' | 'carving' | 'knots').
Doing: give, take, lift, sink (mood), scare, ease (fear), tire, winded, soak 0-1, feet, chill (at most 0.5), thaw, freeze (fingers), eat kcal, drink litres, ill(0-1, 'food' | 'water'), tear (clothes, 0.05 to 0.3), damp (the pack), smell (draws scavengers), wood(id, n) onto the ground, burn (fire heat times), dull (blade), learn(skill, 0.01 to 0.1), note(kind, 'Where I ...') to come back to, flag / is.

## Zack's rules

1. No choice is the right one. Every choice, "leave it" included, has a real upside and a real downside. Often nothing much happens, and that is fine. No lecture, no moral.
2. Is this how it would work in real life? If not sure, look it up or leave it out. Interior Alaska boreal forest. Nothing supernatural, no other people met in person, no loot that would not be there.
3. No numbers, percentages or stats in any words the player reads. Food stays scarce: a moment gives a mouthful or a small animal now and then, never a feast.
4. He never dies or gets injured by a moment, except in one marked `hard`, and there only after he chose to go closer, stay or run (`claws.js` has the shared scenes). A step back is always offered. Nobody ever kills a bear or a wolf. Cold, wet, lost gear, lost time, a bad stomach, torn clothes and bad spirits are the prices.
5. Only hare, squirrel, grouse, jay, fox, marten, wolverine and moose are ever drawn, and encounter.js handles seeing those. Any other animal (bear, wolf, owl, raven, beaver, lynx) is heard, smelled, or known by signs. Never "it stands in front of me". A bird passing overhead, out of the picture, is fine.
6. Primitive survival. No metal working, no upgrades.
7. His voice: first person, short, dry, plain, a little humor. A few short sentences, under 200 characters each text. Curly apostrophes (’), no straight quotes, no dashes as punctuation, no exclamation spam. He is "he" in comments and "I" in text.

`node tools/check-moments.mjs [file]` plays every choice both ways and checks the words.
