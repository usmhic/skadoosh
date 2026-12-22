import { seeded, type Dip, type Land, type LevelSpec } from './game';

const ONE_STRIDES = [1, 2, 5, 10, 20, 50, 100];
const RUNS = [0, 0.5, 0.9];

/** Points along y = 2.5x, nudged by a seeded wobble, for the data lessons. */
function cloud(n: number, seed: number, wobble: number): Array<[number, number]> {
  const rng = seeded(seed);
  return Array.from({ length: n }, (_, i) => {
    const x = 0.5 + (3.5 * i) / (n - 1);
    return [x, 2.5 * x + (rng() - 0.5) * 2 * wobble] as [number, number];
  });
}

type Row = Omit<LevelSpec, 'level' | 'chapter' | 'seed'> & { seed?: number };

const line = (a: number, m: number, dips: Dip[] = []): Land => ({ kind: 'line', a, m, dips });

const ROWS: Row[] = [
  // 1. Feel the slope: pick a stride.
  {
    land: line(0.02, 70),
    start: [10],
    strides: ONE_STRIDES,
    runs: [0],
    batches: [1],
    budget: 12,
    tolerance: 0.5,
  },
  {
    land: line(0.08, 70),
    start: [10],
    strides: ONE_STRIDES,
    runs: [0],
    batches: [1],
    budget: 12,
    tolerance: 0.5,
  },
  {
    land: line(0.005, 70),
    start: [10],
    strides: ONE_STRIDES,
    runs: [0],
    batches: [1],
    budget: 12,
    tolerance: 0.5,
  },
  {
    land: line(0.03, 70),
    start: [10],
    strides: ONE_STRIDES,
    runs: [0],
    batches: [1],
    budget: 4,
    tolerance: 0.2,
  },
  // 2. Hollows: a run-up carries the hiker through.
  {
    land: line(0.01, 80, [{ at: 35, depth: 6, width: 4 }]),
    start: [10],
    strides: [5, 10, 20],
    runs: RUNS,
    batches: [1],
    budget: 30,
    tolerance: 0.5,
  },
  {
    land: line(0.01, 80, [
      { at: 30, depth: 5, width: 3 },
      { at: 55, depth: 4, width: 3 },
    ]),
    start: [8],
    strides: [5, 10, 20],
    runs: RUNS,
    batches: [1],
    budget: 30,
    tolerance: 0.5,
  },
  {
    land: line(0.006, 80, [{ at: 40, depth: 8, width: 8 }]),
    start: [12],
    strides: [5, 20, 60, 120],
    runs: RUNS,
    batches: [1],
    budget: 25,
    tolerance: 0.5,
  },
  {
    land: line(0.012, 78, [
      { at: 28, depth: 6, width: 3 },
      { at: 48, depth: 5, width: 4 },
      { at: 92, depth: 3, width: 3 },
    ]),
    start: [6],
    strides: [5, 10, 20, 40],
    runs: RUNS,
    batches: [1],
    budget: 30,
    tolerance: 0.5,
  },
  // 3. The long valley: two directions at once.
  {
    land: { kind: 'bowl', a: 0.02, b: 0.02, mx: 50, my: 50 },
    start: [15, 85],
    strides: [5, 10, 25, 60],
    runs: [0],
    batches: [1],
    budget: 15,
    tolerance: 0.5,
  },
  {
    land: { kind: 'bowl', a: 0.08, b: 0.005, mx: 50, my: 50 },
    start: [20, 90],
    strides: [2, 5, 10, 13],
    runs: [0],
    batches: [1],
    budget: 40,
    tolerance: 0.5,
  },
  {
    land: { kind: 'bowl', a: 0.08, b: 0.005, mx: 50, my: 50 },
    start: [20, 90],
    strides: [2, 5, 10, 13],
    runs: RUNS,
    batches: [1],
    budget: 30,
    tolerance: 0.5,
  },
  {
    land: { kind: 'bowl', a: 0.12, b: 0.004, mx: 50, my: 50 },
    start: [80, 10],
    strides: [2, 4, 8, 10],
    runs: RUNS,
    batches: [1],
    budget: 30,
    tolerance: 0.5,
  },
  // 4. The slope comes from the data.
  {
    land: { kind: 'fit', points: cloud(20, 3, 0.6) },
    start: [0],
    strides: [0.005, 0.02, 0.05, 0.1, 0.25],
    runs: [0],
    batches: [20],
    budget: 200,
    tolerance: 0.05,
  },
  {
    land: { kind: 'fit', points: cloud(20, 5, 0.6) },
    start: [0],
    strides: [0.02, 0.05, 0.1],
    runs: [0],
    batches: [1, 5, 20],
    budget: 60,
    tolerance: 0.02,
  },
  {
    land: { kind: 'fit', points: cloud(20, 8, 1) },
    start: [5],
    strides: [0.01, 0.03, 0.06, 0.12],
    runs: [0],
    batches: [1, 5, 20],
    budget: 60,
    tolerance: 0.05,
  },
  {
    land: { kind: 'fit', points: cloud(30, 11, 1.2) },
    start: [0],
    strides: [0.01, 0.03, 0.06, 0.12],
    runs: [0, 0.5],
    batches: [1, 5, 30],
    budget: 90,
    tolerance: 0.05,
  },
];

export const CHAPTER_LEVELS = 4;
export const LEVEL_COUNT = ROWS.length;
export const chapterOf = (level: number) => Math.ceil(level / CHAPTER_LEVELS);
export const endsChapter = (level: number) => level % CHAPTER_LEVELS === 0;

export function levelSpec(level: number): LevelSpec {
  const row = ROWS[level - 1];
  if (!row) throw new Error(`No level ${level}`);
  return { seed: 1000 + level, ...row, level, chapter: chapterOf(level) };
}
