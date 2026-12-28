// The two ways to play. The choice is made before a run and stays with it (g.mode, saved). What each one means in the rules:
// injuries.js (can he be hurt), risk.js (the prompts before it), ford.js FATAL (what can kill outright) and moments/*.js entries marked hard.
export const MODES = [
  { id: 'casual', name: 'Casual', words: 'No injuries, and no animal or accident ends your run. The cold, hunger and thirst are still out there.' },
  { id: 'hard', name: 'Hardcore', words: 'Cuts, sprains and frostbite that need care, and animals that come close. Before anything can hurt you, you choose. Very rarely, it kills.' },
];
export const modeOf = id => MODES.find(m => m.id === id) || MODES[0];
