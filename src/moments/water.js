// Moments at and in the water.
export default [
  { id: 'fish-shallows', w: 5, when: c => c.pool && c.pool.left > 0.45 && c.light > 0.3 && c.rain < 0.3,
    title: 'A fish', text: ['A fish, holding still in the shallows. Long as my forearm. I could almost reach it.', 'Something silver turns in the slack water, right by the bank. It hasn’t seen me.'],
    choices: c => [
      { label: 'Jump in after it', doing: 'Going in after the fish', min: 1, met: 6, pose: 'kneel', sound: 'water', p: 0.17, note: 'I’ll be soaked either way',
        yes: { text: ['I land on it more than catch it. It’s thrashing against my chest, and I’m not letting go.'], do: c => { c.soak(0.7); c.give('fish'); c.lift(9, 'catch'); }, log: 'Jumped in the stream after a fish, and got it' },
        no: { text: ['Cold up to my neck, a handful of gravel, and no fish. It was gone before I landed.'], do: c => { c.soak(0.7); c.sink(3); }, log: 'Jumped in the stream after a fish, and missed' } },
      c.has('spear') && { label: 'Try it with the spear', min: 3, met: 2, pose: 'kneel', sound: 'water', p: () => 0.24 + c.skill('hunt') * 0.02, note: 'Aim under it',
        yes: { text: 'The point goes in behind the gills. I flip it up on the bank and sit on it.', do: c => { c.feet(0.3); c.give('fish'); c.lift(8, 'catch'); }, log: 'Speared a fish from the bank' },
        no: { say: ['It wasn’t where it looked. They never are.', 'All I speared was the stream.'], do: c => c.feet(0.3) } },
      { label: 'Leave it, and remember this pool', note: 'A net or a line would do well here', then: { say: ['Where there’s one, there are more. I’ll be back with a net.', 'Stay fat. I know where you live.'], do: c => c.note('pool', 'The pool with the big fish', c.river), log: 'Found a pool worth coming back to with a net' } },
    ] },
];
