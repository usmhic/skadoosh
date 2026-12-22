import type { Goal, LevelSpec } from './game';

const SAY: Goal = { kind: 'say' };

type Row = Omit<LevelSpec, 'level' | 'chapter'>;

/** Twenty lessons in four chapters of five. */
const ROWS: Row[] = [
  // 1. Heard it before: Pip says what most often came next.
  {
    memory: 1,
    heard: [],
    shelf: ['pip wants a nap', 'pip wants a cracker'],
    reads: 1,
    target: 'pip wants a nap',
    goal: SAY,
  },
  {
    memory: 1,
    heard: ['pip wants a cracker'],
    shelf: ['pip wants a nap', 'a nap is nice'],
    reads: 3,
    target: 'pip wants a nap',
    goal: SAY,
  },
  {
    memory: 1,
    heard: ['pip wants a cracker', 'pip wants a cracker'],
    shelf: ['pip sings a song', 'sings a song', 'a song for you'],
    reads: 4,
    target: 'pip sings a song',
    goal: SAY,
  },
  {
    memory: 1,
    heard: ['pip flies home', 'the sea is calm'],
    shelf: ['pip flies over the sea', 'over the hill', 'fly over the sea'],
    reads: 3,
    target: 'pip flies over the sea',
    goal: SAY,
  },
  {
    memory: 1,
    heard: ['pip eats a seed', 'pip eats a seed', 'a big storm is coming'],
    shelf: ['pip sees a big wave', 'a big wave', 'pip sees the moon', 'the moon is big'],
    reads: 4,
    target: 'pip sees a big wave',
    goal: SAY,
  },
  // 2. Two words back: Pip remembers more of what it just said.
  {
    memory: 2,
    heard: ['the cat saw the bird', 'the bird saw the cat'],
    shelf: ['the cat saw the bird', 'the bird saw the cat', 'the cat ran'],
    reads: 2,
    target: 'the cat saw the bird',
    goal: SAY,
  },
  {
    memory: 2,
    heard: ['pip sat on the mat', 'the mat is red'],
    shelf: ['pip sat on the roof', 'on the roof', 'the roof is red'],
    reads: 3,
    target: 'pip sat on the roof',
    goal: SAY,
  },
  {
    memory: 2,
    heard: ['the sun is hot', 'the sun is hot', 'the sea is blue'],
    shelf: ['it is hot and the sea is cold', 'the sea is cold', 'is hot and'],
    reads: 5,
    target: 'the sun is hot and the sea is cold',
    goal: SAY,
  },
  {
    memory: 2,
    heard: ['pip can fly', 'pip can fly', 'can you sing'],
    shelf: ['pip can sing a song', 'you can sing a song', 'sing a song'],
    reads: 4,
    target: 'pip can sing a song',
    goal: SAY,
  },
  {
    memory: 2,
    heard: ['the old man has a boat', 'the old boat has a sail'],
    shelf: ['the old man has a hat', 'a hat', 'the man has a hat', 'has a sail'],
    reads: 4,
    target: 'the old man has a hat',
    goal: SAY,
  },
  // 3. Rolling the dice: Pip picks by the odds, and its boldness bends them.
  {
    memory: 1,
    heard: ['pip wants a cracker'],
    shelf: ['pip wants a nap', 'a nap'],
    reads: 2,
    target: 'pip wants a nap',
    goal: { kind: 'odds', temperature: 1, odds: 0.5 },
  },
  {
    memory: 1,
    heard: ['pip wants a cracker'],
    shelf: ['pip wants a nap', 'a nap'],
    reads: 4,
    target: 'pip wants a nap',
    goal: { kind: 'odds', temperature: 1, odds: 0.75 },
  },
  {
    memory: 1,
    heard: ['pip wants a cracker'],
    shelf: ['pip wants a nap', 'a nap'],
    reads: 3,
    target: 'pip wants a nap',
    goal: { kind: 'odds', temperature: 0.5, odds: 0.75 },
  },
  {
    memory: 1,
    heard: ['pip wants a cracker', 'pip sees a ship'],
    shelf: ['pip wants a nap', 'a nap', 'pip wants', 'wants a nap'],
    reads: 5,
    target: 'pip wants a nap',
    goal: { kind: 'odds', temperature: 1.5, odds: 0.4 },
  },
  {
    memory: 1,
    heard: [
      'two and two is four',
      'two and two is four',
      'two and two is four',
      'two and two is more',
      'is four more',
      'sing me a song',
      'sing me a song',
      'sing to the sea',
      'a song for the moon',
      'the sea is blue',
    ],
    shelf: [],
    reads: 0,
    goal: {
      kind: 'tune',
      tasks: [
        { prompt: 'two and two is', want: 'exact', line: 'two and two is four', odds: 0.9 },
        { prompt: 'sing', want: 'fresh', odds: 0.5 },
      ],
    },
  },
  // 4. Pieces of words: Pip hears words in pieces, so it can build new ones.
  {
    memory: 1,
    heard: ['pip can un|tie it'],
    shelf: ['pip can lock the door', 'pip can un|lock the door', 'un|lock'],
    reads: 3,
    target: 'pip can un|lock the door',
    goal: SAY,
  },
  {
    memory: 1,
    heard: ['pip is sing|ing', 'pip is happy'],
    shelf: ['fly|ing', 'is fly|ing', 'pip can fly'],
    reads: 4,
    target: 'pip is fly|ing',
    goal: SAY,
  },
  {
    memory: 1,
    heard: ['it is eat|able', 'it is sweet', 'it is un|tie|d'],
    shelf: ['it is un|pack|ed', 'un|pack', 'pack|able', 'it is big'],
    reads: 5,
    target: 'it is un|pack|able',
    goal: SAY,
  },
  {
    memory: 1,
    heard: ['no more un|kind words', 'no more un|kind words', 'no more rain'],
    shelf: ['kind|ness', 'such kind|ness', 'great kind|ness', 'un|kind words'],
    reads: 4,
    target: 'no more un|kind|ness',
    goal: SAY,
  },
  {
    memory: 1,
    heard: ['the door is shut', 'the door is shut', 'the door is un|done'],
    shelf: ['the door is un|lock|ed', 'a lock|able box', 'so lock|able', 'the key will un|lock it'],
    reads: 6,
    target: 'the door is un|lock|able',
    goal: SAY,
  },
];

export const CHAPTER_LEVELS = 5;
export const LEVEL_COUNT = ROWS.length;

export const chapterOf = (level: number) => Math.ceil(level / CHAPTER_LEVELS);
export const endsChapter = (level: number) => level % CHAPTER_LEVELS === 0;

export function levelSpec(level: number): LevelSpec {
  const row = ROWS[level - 1];
  if (!row) throw new Error(`No level ${level}`);
  return { ...row, level, chapter: chapterOf(level) };
}
