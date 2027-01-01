import type { GameInfo } from './games';

/**
 * Every game in skadoosh: the one list the gallery, the rank page and the leaderboard all read.
 * A game's look and rules live in its own package and in apps/play; what's here is what the app
 * needs to show it on a shelf.
 */
export const CATALOGUE: GameInfo[] = [
  {
    id: 'switchback',
    name: 'Switchback',
    tagline: 'Tap to switch lanes. Miss the walls, grab the gems.',
    description:
      'A ball races up a two-lane road at night. Tap anywhere and it hops to the other lane. Walls come down one lane at a time and gems sit in the open one; every twelve walls the road gets faster. One wall and the run is over, and the next one starts with a tap.',
    status: 'live',
    category: 'quick',
    minutes: 'Under a minute',
    badges: [
      { id: 'on-a-roll', name: 'On a roll', hint: 'Score 1,000 in one run', score: 1000 },
      { id: 'fast-lane', name: 'Fast lane', hint: 'Score 3,000 in one run', score: 3000 },
      { id: 'gem-streak', name: 'Gem streak', hint: 'Grab 10 gems in a row' },
      { id: 'daredevil', name: 'Daredevil', hint: 'Make 10 close calls in one run' },
    ],
    plate: '#8f7be0',
  },
  {
    id: 'starjar',
    name: 'Star Jar',
    tagline: 'Slide the jar to catch falling stars. Dodge the rocks.',
    description:
      'Stars fall from the night sky and your jar follows your finger. Catch them in a row for a bigger multiplier. Rocks fall too: three in the jar and it breaks, but a gold star mends a crack. Every twelve stars the sky gets busier.',
    status: 'live',
    category: 'quick',
    minutes: '1–2 min',
    badges: [
      { id: 'stargazer', name: 'Stargazer', hint: 'Score 1,000 in one run', score: 1000 },
      { id: 'milky-way', name: 'Milky Way', hint: 'Score 3,000 in one run', score: 3000 },
      { id: 'forty-winks', name: 'Forty winks', hint: 'Catch 40 stars in a row' },
      { id: 'not-a-scratch', name: 'Not a scratch', hint: 'Reach level 6 without a crack' },
    ],
    plate: '#f2d36b',
  },
  {
    id: 'puff',
    name: 'Puff',
    tagline: 'Hold to blow up the balloon. Let go in the gold ring.',
    description:
      'Hold anywhere and the balloon swells, faster the bigger it gets. Let go while its edge is inside the gold ring and it floats away for points; too soon and it fizzles, too long and it pops. Three lost balloons end the run, and every five the balloons get quicker.',
    status: 'live',
    category: 'quick',
    minutes: 'Under a minute',
    badges: [
      { id: 'full-of-air', name: 'Full of air', hint: 'Score 1,000 in one run', score: 1000 },
      { id: 'hot-air', name: 'Hot air', hint: 'Score 3,000 in one run', score: 3000 },
      { id: 'hat-trick', name: 'Hat trick', hint: 'Three bullseyes in a row' },
      { id: 'steady-hands', name: 'Steady hands', hint: 'Tie off 15 balloons in a row' },
    ],
    plate: '#ff8fb0',
  },
  {
    id: 'flock',
    name: 'Night Flock',
    tagline: 'Fence the flock by day. Will your fence hold the new flock at night?',
    description:
      'Plant fence posts so the white sheep stand on one side and the dark ones on the other. When the gate closes, a new flock wanders in from the same meadow and your fence is judged on them. More posts bend the fence further, but some sheep wander, and the night flock never wanders the same way twice. Every chapter ends with a field report on what you were really doing.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–3 min',
    badges: [
      { id: 'good-dog', name: 'Good dog', hint: 'Score 800 on one meadow', score: 800 },
      { id: 'top-dog', name: 'Top dog', hint: 'Score 880 on one meadow', score: 880 },
      {
        id: 'simple-wins',
        name: 'Simple wins',
        hint: 'Three stars among wanderers with three posts or fewer',
      },
      {
        id: 'night-vision',
        name: 'Night vision',
        hint: 'Three stars in the fog without a lantern',
      },
      { id: 'not-one-lost', name: 'Not one lost', hint: 'Hold every sheep of a night flock' },
      { id: 'field-notes', name: 'Field notes', hint: 'Finish all four chapters' },
    ],
    plate: '#9fcf6e',
  },
  {
    id: 'parrot',
    name: 'Parrot School',
    tagline: 'Teach Pip to talk. What you read it is what it says.',
    description:
      'Pip the parrot says what it has heard most often. Choose which cards to read it, and how many times, so it says the line you want. Later Pip remembers more, rolls the dice when it talks, and hears words in pieces. Every chapter ends with a field report on what you were really doing.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–3 min',
    badges: [
      { id: 'chatterbox', name: 'Chatterbox', hint: 'Score 400 on one lesson', score: 400 },
      { id: 'first-words', name: 'First words', hint: 'Get Pip to say its first line' },
      { id: 'cool-head', name: 'Cool head', hint: 'Set the right boldness for both tasks' },
      { id: 'word-smith', name: 'Word smith', hint: 'Three stars on a lesson of word pieces' },
      { id: 'field-notes', name: 'Field notes', hint: 'Finish all four chapters' },
    ],
    plate: '#7cc6b8',
  },
  {
    id: 'lostfound',
    name: 'Lost & Found',
    tagline: 'Everything here is shelved by what it is like. Find it by where it stands.',
    description:
      'In this lost property office alike things sit close together on the floor map. Shelve new arrivals by what they are like, walk the map by steps that mean something, and send out the search lamp to bring back exactly what visitors ask for. Every chapter ends with a field report on what you were really doing.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–3 min',
    badges: [
      { id: 'finder', name: 'Finder', hint: 'Score 300 on one lesson', score: 300 },
      { id: 'spot-on', name: 'Spot on', hint: 'Shelve something right where it belongs' },
      { id: 'straight-arrow', name: 'Straight arrow', hint: 'Three stars on a lesson of steps' },
      { id: 'no-guessing', name: 'No guessing', hint: 'Three stars on a lesson of notes' },
      { id: 'field-notes', name: 'Field notes', hint: 'Finish all four chapters' },
    ],
    plate: '#f0d9a8',
  },
  {
    id: 'valley',
    name: 'Foggy Valley',
    tagline: 'Lost in fog, you can only feel the slope. Pick your stride and head downhill.',
    description:
      'A hiker is lost in the fog above a village and can only feel which way is downhill. Choose how long each stride is: too short and night falls, too long and you overshoot. Later come hollows that need a run-up, a long narrow valley, and a valley made from data. Every chapter ends with a field report on what you were really doing.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–3 min',
    badges: [
      { id: 'pathfinder', name: 'Pathfinder', hint: 'Score 300 on one lesson', score: 300 },
      { id: 'one-stride', name: 'One stride', hint: 'Reach the village in a single step' },
      { id: 'rolling-stone', name: 'Rolling stone', hint: 'Roll through a hollow with a run-up' },
      {
        id: 'small-batches',
        name: 'Small batches',
        hint: 'Three stars feeling a few points at a time',
      },
      { id: 'field-notes', name: 'Field notes', hint: 'Finish all four chapters' },
    ],
    plate: '#b9c8d6',
  },
  {
    id: 'hunch',
    name: 'Hunch',
    tagline: 'A jar was picked in secret. Put a number on your hunch.',
    description:
      'A jar is taken from the shelf without you seeing which, and a few beads come out. How likely is it that it was the red one? Slide your guess and see how close you were. Later the shelf gets uneven, the beads pile up, and the jars turn into test results, spam and AI detectors. Every chapter ends with a field report on what you were really doing.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–2 min',
    badges: [
      { id: 'sharp', name: 'Sharp', hint: 'Score 340 on one lesson', score: 340 },
      { id: 'bullseye', name: 'Bullseye', hint: 'Guess within one point of the truth' },
      { id: 'base-rate', name: 'Base rate', hint: 'Three stars on a rare jar' },
      { id: 'cool-reader', name: 'Cool reader', hint: 'Three stars on a real-world alarm' },
      { id: 'field-notes', name: 'Field notes', hint: 'Finish all four chapters' },
    ],
    plate: '#e9c3c0',
  },
  {
    id: 'conveyor',
    name: 'Conveyor Panic',
    tagline: 'Give every point a question and send each crate to the bay that fits it.',
    description:
      'Crates roll down a tree of belts, each one big or small, heavy or light, red or blue. Tap a point to choose the question it asks, then run the belt. Find which traits matter, which order to ask them in, and when a deeper tree is worth it.',
    status: 'live',
    category: 'action',
    minutes: '2–4 min',
    badges: [
      {
        id: 'line-worker',
        name: 'Line worker',
        hint: 'Score 600 in one run',
        score: 600,
      },
      {
        id: 'foreman',
        name: 'Foreman',
        hint: 'Score 2,500 in one run',
        score: 2500,
      },
      {
        id: 'clean-shift',
        name: 'Clean shift',
        hint: 'Finish shift 3 or later with no wrong bays',
      },
      {
        id: 'streak-50',
        name: 'Fifty straight',
        hint: 'Send 50 crates in a row to the right bay',
      },
      { id: 'night-shift', name: 'Night shift', hint: 'Finish shift 8' },
      { id: 'field-notes', name: 'Field notes', hint: 'Finish all four chapters' },
    ],
    plate: '#d8d2c4',
  },
];

const byId = new Map(CATALOGUE.map((game) => [game.id, game]));

/** One game's details; throws for an id that isn't in the catalogue, so a typo fails early. */
export function gameInfo(id: string): GameInfo {
  const game = byId.get(id);
  if (!game) throw new Error(`No game with id "${id}" in the catalogue`);
  return game;
}
