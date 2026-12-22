import type { Kind, LevelSpec, Outcome } from './game';

const RED = '#d9473a';
const BLUE = '#3b7fc4';
const BEADS: Outcome[] = [
  { id: 'red', label: 'red bead', colour: RED },
  { id: 'blue', label: 'blue bead', colour: BLUE },
];

/** A jar with so many red and blue beads in it, and how many like it are on the shelf. */
const jar = (
  id: string,
  label: string,
  colour: string,
  red: number,
  blue: number,
  count = 1,
): Kind => ({
  id,
  label,
  colour,
  count,
  weights: { red, blue },
});

const A = (red: number, blue: number, count = 1) =>
  jar('a', 'the red-lid jar', RED, red, blue, count);
const B = (red: number, blue: number, count = 1) =>
  jar('b', 'the blue-lid jar', BLUE, red, blue, count);

type Row = Omit<LevelSpec, 'level' | 'chapter'>;

const ROWS: Row[] = [
  // 1. Which jar? Each is as likely to be picked.
  {
    kinds: [A(3, 1), B(1, 3)],
    outcomes: BEADS,
    seen: ['red'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  {
    kinds: [A(4, 1), B(2, 3)],
    outcomes: BEADS,
    seen: ['red'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  {
    kinds: [A(4, 0), jar('m', 'the striped jar', '#8a6bb8', 2, 2), B(0, 4)],
    outcomes: BEADS,
    seen: ['red'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  {
    kinds: [A(3, 1), B(1, 3)],
    outcomes: BEADS,
    seen: ['red', 'blue'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  // 2. Common and rare: the shelf is not even.
  {
    kinds: [A(3, 1), B(1, 3, 4)],
    outcomes: BEADS,
    seen: ['red'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  {
    kinds: [A(9, 1), B(1, 9, 9)],
    outcomes: BEADS,
    seen: ['red'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  {
    kinds: [A(9, 1), B(1, 9, 19)],
    outcomes: BEADS,
    seen: ['red'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  {
    kinds: [A(4, 1), B(1, 4, 4)],
    outcomes: BEADS,
    seen: ['red', 'red'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  // 3. One more bead: evidence piles up.
  {
    kinds: [A(3, 1), B(1, 3)],
    outcomes: BEADS,
    seen: ['red', 'red'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  {
    kinds: [A(3, 1), B(1, 3)],
    outcomes: BEADS,
    seen: ['red', 'red', 'red', 'blue'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  {
    kinds: [A(4, 1), jar('m', 'the striped jar', '#8a6bb8', 1, 1), B(1, 4)],
    outcomes: BEADS,
    seen: ['red', 'red', 'blue'],
    ask: 'm',
    question: 'How likely is it the striped jar?',
  },
  {
    kinds: [A(9, 1), B(3, 7, 4)],
    outcomes: BEADS,
    seen: ['red', 'red', 'red'],
    ask: 'a',
    question: 'How likely is it the red-lid jar?',
  },
  // 4. Real alarms.
  {
    story:
      '1 in 100 people screened has the illness. The test is positive for 80% of people who have it, and for 10% of people who don’t. Someone tests positive.',
    kinds: [
      { id: 'ill', label: 'ill people', count: 1, colour: RED, weights: { pos: 80, neg: 20 } },
      { id: 'well', label: 'well people', count: 99, colour: BLUE, weights: { pos: 10, neg: 90 } },
    ],
    outcomes: [
      { id: 'pos', label: 'positive test', colour: RED },
      { id: 'neg', label: 'negative test', colour: BLUE },
    ],
    seen: ['pos'],
    ask: 'ill',
    question: 'How likely is it that they have the illness?',
  },
  {
    story:
      'Half the mail in this inbox is spam. The word “prize” turns up in 40% of spam and in 2% of real mail. An email says “prize”.',
    kinds: [
      { id: 'spam', label: 'spam emails', count: 1, colour: RED, weights: { word: 40, none: 60 } },
      { id: 'real', label: 'real emails', count: 1, colour: BLUE, weights: { word: 2, none: 98 } },
    ],
    outcomes: [
      { id: 'word', label: '“prize” in it', colour: RED },
      { id: 'none', label: 'no “prize”', colour: BLUE },
    ],
    seen: ['word'],
    ask: 'spam',
    question: 'How likely is it spam?',
  },
  {
    story:
      'In a class, 1 essay in 10 was written by AI. A detector flags 26% of AI-written essays, and also 9% of essays people wrote. An essay is flagged.',
    kinds: [
      {
        id: 'ai',
        label: 'AI-written essays',
        count: 1,
        colour: RED,
        weights: { flag: 26, clear: 74 },
      },
      {
        id: 'human',
        label: 'essays by people',
        count: 9,
        colour: BLUE,
        weights: { flag: 9, clear: 91 },
      },
    ],
    outcomes: [
      { id: 'flag', label: 'flagged', colour: RED },
      { id: 'clear', label: 'not flagged', colour: BLUE },
    ],
    seen: ['flag'],
    ask: 'ai',
    question: 'How likely is it that AI wrote it?',
  },
  {
    story:
      'The same illness, 1 in 100. A second, separate test is positive for 90% of people who have it and 9% of people who don’t. Someone tests positive on both.',
    kinds: [
      { id: 'ill', label: 'ill people', count: 1, colour: RED, weights: { pos: 90, neg: 10 } },
      { id: 'well', label: 'well people', count: 99, colour: BLUE, weights: { pos: 9, neg: 91 } },
    ],
    outcomes: [
      { id: 'pos', label: 'positive test', colour: RED },
      { id: 'neg', label: 'negative test', colour: BLUE },
    ],
    seen: ['pos', 'pos'],
    ask: 'ill',
    question: 'How likely is it that they have the illness?',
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
