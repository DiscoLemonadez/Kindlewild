// The five people who can go in. They are fixed: what each one is good at is a head start, and practice makes anyone good at anything.
// size is how tall each stands beside the Builder, tones the colours of the clothes, model the file of the shape (assets/person-<model>.json), room how far the pack straps are let out over a fur vest.
import { BUILDER } from './body.js';

export const PEOPLE = [
  { id: 'hunter', name: 'The Hunter', height: '5 ft 10 in', weightLb: 170, fat: 0.15, workLb: 50, heavyLb: 75, maxLb: 125, pic: 'bow',
    back: 'Grew up feeding the family from the woods', why: 'To see if it can be done on what the woods give',
    good: 'Knows whose tracks they are on the move. Gets closer, and often a second try.', weak: 'Builds poorly. Goes hungry first.',
    load: 'Light on the feet. A big load slows everything down.',
    skills: { fire: 3, axe: 2, shelter: 1, carving: 3, plants: 1, weather: 2, knots: 2, hunt: 5, fish: 2, music: 0.5 },
    model: 'hunter', size: 0.947, tones: { jacket: [0.155, 0.098, 0.045], sweater: [0.05, 0.062, 0.04] } },
  { id: 'forager', name: 'The Forager', height: '5 ft 5 in', weightLb: 145, fat: 0.26, workLb: 45, heavyLb: 65, maxLb: 105, pic: 'berries',
    back: 'Learned the plants from a grandparent', why: 'To honor that grandparent, now gone',
    good: 'Spots berries and wet ground from far off, picks more, and feels weather coming.', weak: 'Slow with an axe. Carries the least.',
    load: 'A small frame. Two light trips beat one heavy one.',
    skills: { fire: 3, axe: 1, shelter: 2, carving: 2, plants: 5, weather: 4, knots: 3, hunt: 1, fish: 2, music: 1 },
    model: 'forager', room: 1.27, size: 0.878, tones: { jacket: [0.082, 0.036, 0.046] } },
  { ...BUILDER, pic: 'axe',
    good: 'Fast with an axe, strong, and lays roofs that leak less.', weak: 'Poor at tracking and fishing. Eats the most.',
    load: 'Strong back. A medium load all day is nothing new. A heavy one is a crawl.', beard: true, size: 1 },
  { id: 'fisher', name: 'The Fisher', height: '5 ft 11 in', weightLb: 195, fat: 0.28, workLb: 60, heavyLb: 90, maxLb: 140, pic: 'gillnet',
    back: 'Half a lifetime on cold water', why: 'A promise made to a child at home',
    good: 'Sees where fish hold, gets more bites, saves nets, and can read bad ice.', weak: 'Poor at tracking and with hides.',
    load: 'Used to hauling wet nets. A medium load all day is fine.', beard: true,
    skills: { fire: 2, axe: 2, shelter: 2, carving: 2, plants: 2, weather: 4, knots: 5, hunt: 1, fish: 5, music: 1 },
    model: 'fisher', size: 0.959, tones: { jacket: [0.19, 0.13, 0.045] } },
  { id: 'crafter', name: 'The Craftsperson', height: '5 ft 8 in', weightLb: 160, fat: 0.21, workLb: 50, heavyLb: 70, maxLb: 115, pic: 'knife',
    back: 'Made things by hand for a living', why: 'To find out if the old ways still work',
    good: 'Makes things faster with less cord, keeps tools sharp, and lives for the work.', weak: 'Slow with an axe. A poor shot.',
    load: 'Strong hands, ordinary back. A heavy load is hard going.',
    skills: { fire: 2, axe: 1, shelter: 2, carving: 5, plants: 3, weather: 2, knots: 4, hunt: 1, fish: 2, music: 3 },
    model: 'crafter', room: 1.27, size: 0.92, tones: { jacket: [0.04, 0.058, 0.08] } },
];
// Runs from before there was a choice were all the Builder's.
export const personOf = id => PEOPLE.find(p => p.id === id) || PEOPLE.find(p => p.id === 'builder');
export const is = (g, id) => !!g.who && g.who.id === id;

// How likely one more handful is, from the same patch.
export const handful = g => g.body.skills.plants / 20 + (is(g, 'forager') ? 0.35 : 0);
// How fast an edge goes, against anyone else's.
export const wears = g => (is(g, 'crafter') ? 0.6 : 1);
// Against the Builder, how often something takes the bait or swims into a hand net.
export const bites = g => (0.92 + (g.body.skills.fish ?? 1) * 0.04) * (is(g, 'fisher') ? 1.2 : 1);
