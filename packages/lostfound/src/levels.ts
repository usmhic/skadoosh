import type { Goal, Item, LevelSpec } from './game';

const at = (word: string, x: number, y: number): Item => ({ word, x, y });

/** Four corners of meaning, used across the first chapter. */
const CORNERS = {
  cat: at('cat', 20, 22),
  dog: at('dog', 32, 14),
  lion: at('lion', 12, 36),
  horse: at('horse', 34, 32),
  apple: at('apple', 70, 16),
  banana: at('banana', 84, 24),
  grape: at('grape', 72, 32),
  car: at('car', 18, 72),
  bus: at('bus', 34, 80),
  bike: at('bike', 12, 86),
  tea: at('tea', 70, 70),
  coffee: at('coffee', 82, 66),
  juice: at('juice', 74, 86),
  milk: at('milk', 88, 82),
};

/** Who is who: across is he to she, down is young to grown to royal. */
const PEOPLE: Item[] = [
  at('boy', 16, 14),
  at('girl', 36, 14),
  at('man', 16, 34),
  at('woman', 36, 34),
  at('prince', 16, 56),
  at('princess', 36, 56),
  at('king', 16, 76),
  at('queen', 36, 76),
  at('puppy', 66, 14),
  at('kitten', 86, 14),
  at('dog', 66, 34),
  at('cat', 86, 34),
  at('foal', 66, 62),
  at('horse', 66, 82),
];

const C = CORNERS;

type Row = { items: Item[]; goal: Goal };

const ROWS: Row[] = [
  // 1. Near means alike.
  {
    items: [C.cat, C.apple, C.car, C.tea],
    goal: { kind: 'place', query: 'kitten', target: 'cat', truth: { x: 22, y: 26 } },
  },
  {
    items: [C.cat, C.dog, C.apple, C.banana, C.car, C.tea],
    goal: { kind: 'place', query: 'pear', target: 'apple', truth: { x: 68, y: 20 } },
  },
  {
    items: [C.cat, C.horse, C.apple, C.car, C.bus, C.bike, C.tea, C.juice],
    goal: { kind: 'place', query: 'lorry', target: 'bus', truth: { x: 38, y: 78 } },
  },
  {
    items: [C.dog, C.lion, C.grape, C.banana, C.car, C.tea, C.coffee, C.juice, C.milk],
    goal: { kind: 'place', query: 'milkshake', target: 'milk', truth: { x: 86, y: 88 } },
  },
  // 2. Directions mean something.
  {
    items: PEOPLE,
    goal: { kind: 'arrow', target: 'queen', starts: ['king'], arrows: [['man', 'woman']], most: 1 },
  },
  {
    items: PEOPLE,
    goal: {
      kind: 'arrow',
      target: 'kitten',
      starts: ['cat', 'queen'],
      arrows: [
        ['dog', 'horse'],
        ['man', 'boy'],
      ],
      most: 1,
    },
  },
  {
    items: PEOPLE,
    goal: {
      kind: 'arrow',
      target: 'princess',
      starts: ['king', 'boy'],
      arrows: [
        ['man', 'woman'],
        ['king', 'prince'],
        ['dog', 'cat'],
      ],
      most: 2,
    },
  },
  {
    items: PEOPLE,
    goal: {
      kind: 'arrow',
      target: 'foal',
      starts: ['kitten', 'puppy', 'queen'],
      arrows: [
        ['dog', 'puppy'],
        ['man', 'woman'],
        ['dog', 'horse'],
        ['king', 'prince'],
      ],
      most: 2,
    },
  },
  // 3. How many to fetch.
  {
    items: Object.values(C),
    goal: {
      kind: 'fetch',
      request: 'all the fruit',
      wanted: ['apple', 'banana', 'grape'],
      most: 6,
    },
  },
  {
    items: [
      ...Object.values(C).filter((i) => i.word !== 'milk'),
      at('cocoa', 78, 58),
      at('mug', 60, 62),
      at('milk', 90, 84),
    ],
    goal: { kind: 'fetch', request: 'hot drinks', wanted: ['tea', 'coffee', 'cocoa'], most: 6 },
  },
  {
    items: [
      at('car', 18, 72),
      at('bus', 34, 78),
      at('bike', 10, 86),
      at('scooter', 24, 90),
      at('road', 30, 62),
      at('helmet', 6, 70),
      at('cat', 20, 22),
      at('dog', 32, 14),
      at('apple', 70, 16),
      at('tea', 70, 70),
    ],
    goal: {
      kind: 'fetch',
      request: 'things with wheels',
      wanted: ['car', 'bus', 'bike', 'scooter'],
      most: 6,
    },
  },
  {
    items: [
      at('cat', 30, 30),
      at('dog', 44, 30),
      at('hamster', 36, 42),
      at('lion', 18, 20),
      at('wolf', 58, 22),
      at('goldfish', 40, 54),
      at('shark', 52, 66),
      at('apple', 80, 20),
      at('car', 20, 80),
      at('tea', 80, 78),
    ],
    goal: {
      kind: 'fetch',
      request: 'pets',
      wanted: ['cat', 'dog', 'hamster', 'goldfish'],
      most: 6,
    },
  },
  // 4. Look it up first.
  {
    items: [
      at('Sunday hours', 22, 24),
      at('Weekday hours', 34, 16),
      at('Parking', 76, 22),
      at('Lost keys', 70, 74),
      at('Refunds', 26, 78),
    ],
    goal: {
      kind: 'ask',
      question: 'When do you close on Sundays?',
      wanted: ['Sunday hours'],
      traps: ['Weekday hours'],
      most: 3,
      right: 'We close at 4 on Sundays.',
      wrong: 'We close at 6.',
      madeUp: 'We close at 9 on Sundays, I think.',
    },
  },
  {
    items: [
      at('Pets on buses', 30, 30),
      at('Bus tickets', 44, 40),
      at('Train tickets', 60, 46),
      at('Lost pets', 14, 22),
      at('Umbrellas', 78, 80),
      at('Refunds', 22, 80),
    ],
    goal: {
      kind: 'ask',
      question: 'How much is a bus ticket for my dog?',
      wanted: ['Pets on buses', 'Bus tickets'],
      traps: ['Train tickets'],
      most: 4,
      right: 'Dogs ride for half the adult fare: 1.50.',
      wrong: 'Dogs ride for 4.00, the train fare.',
      madeUp: 'Dogs ride free, I believe.',
    },
  },
  {
    items: [
      at('Summer hours', 40, 26),
      at('Winter hours', 54, 34),
      at('Holiday closures', 66, 22),
      at('Parking', 20, 70),
      at('Lost phones', 78, 78),
      at('Refunds', 30, 86),
    ],
    goal: {
      kind: 'ask',
      question: 'When do you open on a Monday in December?',
      wanted: ['Winter hours'],
      traps: ['Summer hours'],
      most: 3,
      right: 'In winter we open at 10.',
      wrong: 'We open at 8.',
      madeUp: 'We open at 7, as far as I know.',
    },
  },
  {
    items: [
      at('Refunds', 40, 40),
      at('Sale items', 54, 46),
      at('Refunds (2019)', 30, 30),
      at('Gift cards', 66, 56),
      at('Opening hours', 76, 18),
      at('Lost bags', 18, 76),
      at('Parking', 82, 82),
    ],
    goal: {
      kind: 'ask',
      question: 'How long do I have to return something I bought in the sale?',
      wanted: ['Refunds', 'Sale items'],
      traps: ['Refunds (2019)'],
      most: 4,
      right: 'Sale items can come back within 14 days.',
      wrong: 'You have 60 days, like everything else.',
      madeUp: 'You have 30 days, I expect.',
    },
  },
];

export const CHAPTER_LEVELS = 4;
export const LEVEL_COUNT = ROWS.length;
export const chapterOf = (level: number) => Math.ceil(level / CHAPTER_LEVELS);
export const endsChapter = (level: number) => level % CHAPTER_LEVELS === 0;

export function levelSpec(level: number): LevelSpec {
  const row = ROWS[level - 1];
  if (!row) throw new Error(`No level ${level}`);
  return { ...row, level, chapter: chapterOf(level) };
}
