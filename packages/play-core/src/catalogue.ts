import type { GameInfo } from './games';

/**
 * Every game in skadoosh, on every platform: the one list the web gallery, the phone app, the
 * rank page and the leaderboard all read. A game's look and rules live in its own package and
 * in each app; what's here is what any app needs to show it on a shelf.
 *
 * `platforms` says where it plays. On the phone app, a game marked "ios" and "android" that
 * also says "web" plays in the app's web view; one without "web" is built natively for phones.
 */
export const CATALOGUE: GameInfo[] = [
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
    platforms: ['web', 'ios', 'android'],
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
    platforms: ['web', 'ios', 'android'],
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
    platforms: ['web', 'ios', 'android'],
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
    platforms: ['web', 'ios', 'android'],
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
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'bloom',
    name: 'Bloom',
    tagline: 'Match flowers to water the bed until every patch is green.',
    description:
      'Swap two flowers to line up three of a kind. Every flower you clear waters the soil under it, and a level is won when the whole bed is green. Four in a row makes a sprinkler, an L makes a bee, five makes a rain cloud. Pull the weeds before they spread.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–3 min',
    badges: [
      {
        id: 'green-fingers',
        name: 'Green fingers',
        hint: 'Score 3,000 on one level',
        score: 3000,
      },
      {
        id: 'monsoon',
        name: 'Monsoon',
        hint: 'Score 8,000 on one level',
        score: 8000,
      },
      {
        id: 'chain',
        name: 'Chain reaction',
        hint: 'Clear 4 times from one swap',
      },
      {
        id: 'rainmaker',
        name: 'Rainmaker',
        hint: 'Set off 5 powers in one level',
      },
      {
        id: 'spare-moves',
        name: 'Early bloomer',
        hint: 'Win a level with half its moves left',
      },
    ],
    plate: '#a9cf7f',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'fizz',
    name: 'Fizz',
    tagline: 'Tap touching bottles to pour them. Pour big for corks that pop.',
    description:
      'Tap two or more touching bottles of one flavour to pour them, and fresh ones drop in. Pour six at once for a cork that pops its row and column, nine for a fountain that pours a whole flavour, and set two off together for a bigger blast. Melt the ice and break the crates within the moves.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–3 min',
    badges: [
      {
        id: 'fizzy',
        name: 'Fizzy',
        hint: 'Score 5,000 on one level',
        score: 5000,
      },
      {
        id: 'soda-fountain',
        name: 'Soda fountain',
        hint: 'Score 10,000 on one level',
        score: 10000,
      },
      { id: 'glug', name: 'Glug', hint: 'Pour 15 bottles in one tap' },
      {
        id: 'double-fizz',
        name: 'Double fizz',
        hint: 'Set off two powers together',
      },
      {
        id: 'pop-star',
        name: 'Pop star',
        hint: 'Set off 6 powers in one level',
      },
      {
        id: 'spare-moves',
        name: 'Last orders',
        hint: 'Win a level with half its moves left',
      },
    ],
    plate: '#8fd0c9',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'sushi',
    name: 'Sushi Slide',
    tagline: 'Drag a row of the belt round. Line up three plates to serve them.',
    description:
      'Plates ride a looping belt: drag a whole row or column and the plate pushed off one end comes back on the other. Line up three of a kind to serve them. Four leaves a dab of wasabi that serves the plates round it, five a gold plate that serves its whole kind. Wipe up soy spills and free plates held by chopsticks within the moves.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–3 min',
    badges: [
      {
        id: 'full-belly',
        name: 'Full belly',
        hint: 'Score 5,000 on one level',
        score: 5000,
      },
      {
        id: 'head-chef',
        name: 'Head chef',
        hint: 'Score 10,000 on one level',
        score: 10000,
      },
      { id: 'gold-plate', name: 'Gold plate', hint: 'Line up five plates' },
      { id: 'conveyor', name: 'Conveyor', hint: 'Set off a chain of four' },
      {
        id: 'chopsticks',
        name: 'Chopsticks down',
        hint: 'Free 3 pinned plates in one level',
      },
      {
        id: 'quick-service',
        name: 'Quick service',
        hint: 'Win a level with half its moves left',
      },
    ],
    plate: '#f3c9a6',
    platforms: ['ios', 'android'],
  },
  {
    id: 'stitch',
    name: 'Stitch',
    tagline: 'Thread touching beads of one colour. Close a loop to clear them all.',
    description:
      'Drag a thread through touching beads of one colour, up, down or sideways, and let go to sew them off. Bring the thread back round to a bead already on it to close a loop and every bead of that colour comes off. Six or more leave a needle that takes its whole row. Mend tears and loosen buttons within the moves.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–3 min',
    badges: [
      {
        id: 'seamstress',
        name: 'Seamstress',
        hint: 'Score 4,000 on one level',
        score: 4000,
      },
      {
        id: 'tailor',
        name: 'Master tailor',
        hint: 'Score 8,000 on one level',
        score: 8000,
      },
      {
        id: 'long-thread',
        name: 'Long thread',
        hint: 'Thread 10 beads at once',
      },
      {
        id: 'loop-de-loop',
        name: 'Loop the loop',
        hint: 'Close 3 loops in one level',
      },
      { id: 'sharp', name: 'Sharp', hint: 'Use 3 needles in one level' },
      {
        id: 'quick-fingers',
        name: 'Quick fingers',
        hint: 'Win a level with half its moves left',
      },
    ],
    plate: '#b7d3c2',
    platforms: ['ios', 'android'],
  },
  {
    id: 'nova',
    name: 'Big Fish',
    tagline: 'Eat the little fish, dodge the big ones, grow up.',
    description:
      "Steer a small fish round the reef, grow by eating anything smaller than you, keep clear of anything bigger, and once you're big enough swim down to a busier sea.",
    status: 'live',
    category: 'action',
    minutes: '1–3 min',
    plate: '#8ccbc8',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'pulsar',
    name: 'Croak',
    tagline: 'Croak ripples across the pond to knock the bugs away.',
    description:
      'A frog on a lily pad. Tap to croak a ripple, hold to croak louder and further, and wait for bugs to line up so one ripple sends several flying.',
    status: 'live',
    category: 'action',
    minutes: '1–3 min',
    plate: '#8fc3b8',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'orbit',
    name: 'Bumble',
    tagline: 'Loop each flower, then dart to the next.',
    description:
      'Your bee circles a flower until you tap; it darts off in a straight line and the next flower it reaches catches it. Climb the meadow before the bee tires.',
    status: 'live',
    category: 'action',
    minutes: '1–3 min',
    plate: '#dfe6bf',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'moonbase',
    name: 'Moon Base',
    tagline: 'Drop modules from a swinging crane and build a base that stands.',
    description:
      'Time each tap so the module lands on the stack, dead centre if you can. Lean the base too far and the top topples. Build it high enough and it launches, then the next pad waits.',
    status: 'live',
    category: 'action',
    minutes: '1–3 min',
    plate: '#202b45',
    platforms: ['web', 'ios', 'android'],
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
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'lastdrop',
    name: 'Last Drop',
    tagline: 'Hold to pour, let go, and the drink settles right on the line.',
    description:
      'The stream in the air still lands after you let go, and fizzy drinks foam up before they settle. Every glass fills at its own pace, and later orders come in layers from a tap that surges.',
    status: 'live',
    category: 'action',
    minutes: '2–4 min',
    badges: [
      {
        id: 'regular-pour',
        name: 'Barback',
        hint: 'Score 1,000 in one run',
        score: 1000,
      },
      {
        id: 'head-pourer',
        name: 'Head pourer',
        hint: 'Score 4,000 in one run',
        score: 4000,
      },
      {
        id: 'steady-hand',
        name: 'Steady hand',
        hint: 'Pour 5 perfect drinks in a row',
      },
      {
        id: 'clean-round',
        name: 'Clean round',
        hint: 'Serve round 3 or later with no misses',
      },
      { id: 'closing-time', name: 'Closing time', hint: 'Serve round 6' },
    ],
    plate: '#15112b',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'rally',
    name: 'Crab Rally',
    tagline: 'Scuttle sideways, return the beach ball, and swipe to curve it.',
    description:
      'Two crabs volley a beach ball over the sand. Where the ball meets your shell sets its angle, and moving as you hit puts spin on it, so a swipe bends a return round the other crab. Each beach adds rock pools, gusts or wandering gulls, and the crab across the net gets sharper. First to five takes a beach.',
    status: 'live',
    category: 'action',
    minutes: '2–6 min',
    badges: [
      {
        id: 'sandy',
        name: 'Sandy paws',
        hint: 'Score 3,000 in one run',
        score: 3000,
      },
      {
        id: 'beach-king',
        name: 'King of the beach',
        hint: 'Score 15,000 in one run',
        score: 15000,
      },
      {
        id: 'long-rally',
        name: 'Long rally',
        hint: 'Keep a rally going for 20 hits',
      },
      {
        id: 'curveball',
        name: 'Curveball',
        hint: 'Win 5 points straight off a curving shot',
      },
      { id: 'flawless', name: 'Clean sweep', hint: 'Win a beach 5–0' },
      { id: 'crab-cup', name: 'Crab Cup', hint: 'Win the eighth beach' },
    ],
    plate: '#f3dfae',
    platforms: ['web'],
  },
  {
    id: 'bluff',
    name: 'Bluff Club',
    tagline: 'Bid on dice nobody can see, and call out the liars.',
    description:
      'Three regulars, three dice each, all under cups. Bid how many of a face are on the whole table, ones wild, or call the last bid a lie. Each regular plays their own way, and every table gets sharper.',
    status: 'live',
    category: 'brain',
    minutes: '3–6 min',
    badges: [
      {
        id: 'house-money',
        name: 'House money',
        hint: 'Score 300 in one run',
        score: 300,
      },
      {
        id: 'high-stakes',
        name: 'Card sharp',
        hint: 'Score 1,000 in one run',
        score: 1000,
      },
      { id: 'sharp-eye', name: 'Sharp eye', hint: 'Catch 3 liars in one run' },
      {
        id: 'poker-face',
        name: 'Poker face',
        hint: 'Win a table without losing a die',
      },
      {
        id: 'high-roller',
        name: 'High roller',
        hint: 'Win 3 tables in one run',
      },
    ],
    plate: '#1d4536',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'postroom',
    name: 'Post Room',
    tagline: 'Sort the post by the rule on the sign, which keeps changing.',
    description:
      'Letters come one at a time: send each left or right by its stamp, its house number or its town, whichever the sign says right now. A quick game of switching how you look.',
    status: 'live',
    category: 'brain',
    minutes: '1–2 min',
    plate: '#d8c09a',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'frames',
    name: 'Frames',
    tagline: 'Every puzzle is a tiny painting with a hidden rule.',
    description:
      'Study three framed before-and-after pictures, work out what changed, then paint the fourth yourself.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–3 min',
    leaderboard: false,
    plate: '#e9e1d2',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'seating',
    name: 'Seating Plan',
    tagline: "Seat the dinner guests so every one of the host's notes is true.",
    description:
      "A row of chairs, a handful of guests and the host's notes: who sits by whom, who can't, who takes an end. Every plan has exactly one answer you can reason your way to.",
    status: 'live',
    category: 'brain',
    minutes: '1–3 min',
    plate: '#c5d3bd',
    platforms: ['web'],
  },
  {
    id: 'constellation',
    name: 'Mow',
    tagline: 'Cut the whole lawn in one go, round the flower beds.',
    description:
      'Swipe one path through every patch of long grass without crossing your own stripes. Each lawn you finish adds time and brings a bigger garden.',
    status: 'live',
    category: 'puzzle',
    minutes: '1–2 min',
    plate: '#e4e8c8',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'pantry',
    name: 'Pantry',
    tagline: 'Look hard at the shelves. When the doors open again, what moved?',
    description:
      'Study the jars, the cupboard shuts, and something has been swapped, taken or added. Tap every spot that changed. More shelves and more changes as you go.',
    status: 'live',
    category: 'brain',
    minutes: '1–2 min',
    plate: '#b9cdd3',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'cutter',
    name: 'Cookie Cutter',
    tagline: 'A shape is cut from the dough. Which cutter made it?',
    description:
      'Turn each cutter in your head to find the one that matches the hole. Mirror images are there to fool you, and the shapes grow as the batches go on.',
    status: 'live',
    category: 'brain',
    minutes: '1–2 min',
    plate: '#e5ad97',
    platforms: ['web', 'ios', 'android'],
  },
  {
    id: 'balance',
    name: 'Balance',
    tagline: 'Weigh the parcel with as few brass weights as you can.',
    description:
      'Load the scales in your head before you trust them: the beam only moves when you weigh. Later parcels let weights sit beside the parcel too, and the sums start running backwards.',
    status: 'live',
    category: 'brain',
    minutes: '1–3 min',
    plate: '#35554a',
    platforms: ['web'],
  },
  {
    id: 'glue',
    name: 'Word Glue',
    tagline: 'Every block is half a word. Glue them into pairs.',
    description:
      'Sun and flower, rail and way: tap two blocks of wood type to glue them into one word. Every block belongs to exactly one word, so a wrong pair leaves you stuck.',
    status: 'live',
    category: 'brain',
    minutes: '1–2 min',
    plate: '#dcd5c5',
    platforms: ['web'],
  },
  {
    id: 'wormhole',
    name: 'Magnet Golf',
    tagline: 'Putt past magnets that bend the ball into the cup.',
    description:
      'Pull back and let go. Every magnet on the table pulls the steel ball off its line; sink it in as few putts as you can, five balls a round.',
    status: 'live',
    category: 'puzzle',
    minutes: '2–4 min',
    plate: '#2f6b68',
    platforms: ['web', 'ios', 'android'],
  },
];

const byId = new Map(CATALOGUE.map((game) => [game.id, game]));

/** One game's details; throws for an id that isn't in the catalogue, so a typo fails early. */
export function gameInfo(id: string): GameInfo {
  const game = byId.get(id);
  if (!game) throw new Error(`No game with id "${id}" in the catalogue`);
  return game;
}
