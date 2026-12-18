import { pick, shuffle, type Random } from "./random";

/**
 * Pantry: study the shelves, the cupboard closes, and when it opens again something has moved,
 * gone or turned up. Tap every shelf spot that changed.
 */

export const JARS = [
  "jam",
  "honey",
  "pickles",
  "flour",
  "beans",
  "tea",
  "salt",
  "olives",
  "lemons",
] as const;
export type Jar = (typeof JARS)[number];
export type Shelf = ReadonlyArray<Jar | null>;

export interface PantryRound {
  rows: number;
  cols: number;
  before: Shelf;
  after: Shelf;
  /** Spots whose contents differ, in order. */
  changed: number[];
  /** Seconds to study the shelves before the doors close. */
  study: number;
}

export function sizeFor(level: number): {
  rows: number;
  cols: number;
  filled: number;
  changes: number;
} {
  if (level <= 2) return { rows: 2, cols: 3, filled: 4, changes: 1 };
  if (level <= 4) return { rows: 2, cols: 4, filled: 6, changes: 1 };
  if (level <= 6) return { rows: 3, cols: 4, filled: 8, changes: 2 };
  if (level <= 9) return { rows: 3, cols: 4, filled: 9, changes: 2 };
  return { rows: 3, cols: 5, filled: 11, changes: 3 };
}

type Change = "swap" | "remove" | "add" | "replace";

export function changedSpots(before: Shelf, after: Shelf): number[] {
  return before.flatMap((jar, i) => (jar !== after[i] ? [i] : []));
}

export function makePantry(level: number, rnd: Random): PantryRound {
  const { rows, cols, filled, changes } = sizeFor(level);
  const spots = rows * cols;
  const before: Array<Jar | null> = Array(spots).fill(null);
  for (const spot of shuffle(rnd, [...Array(spots).keys()]).slice(0, filled))
    before[spot] = pick(rnd, JARS);
  const after = [...before];
  const touched = new Set<number>();
  const free = (pred: (i: number) => boolean) =>
    [...Array(spots).keys()].filter((i) => !touched.has(i) && pred(i));
  let made = 0;
  let tries = 0;
  while (made < changes && tries++ < 100) {
    const kind = pick(rnd, ["swap", "remove", "add", "replace"] as Change[]);
    if (kind === "swap") {
      const full = free((i) => after[i] !== null);
      const a = full.length ? pick(rnd, full) : -1;
      const others = free((i) => i !== a && after[i] !== after[a]);
      if (a < 0 || !others.length) continue;
      const b = pick(rnd, others);
      [after[a], after[b]] = [after[b]!, after[a]!];
      touched.add(a).add(b);
    } else if (kind === "remove") {
      const full = free((i) => after[i] !== null);
      if (!full.length) continue;
      const a = pick(rnd, full);
      after[a] = null;
      touched.add(a);
    } else if (kind === "add") {
      const empty = free((i) => after[i] === null);
      if (!empty.length) continue;
      const a = pick(rnd, empty);
      after[a] = pick(rnd, JARS);
      touched.add(a);
    } else {
      const full = free((i) => after[i] !== null);
      if (!full.length) continue;
      const a = pick(rnd, full);
      after[a] = pick(
        rnd,
        JARS.filter((j) => j !== after[a]),
      );
      touched.add(a);
    }
    made++;
  }
  return {
    rows,
    cols,
    before,
    after,
    changed: changedSpots(before, after),
    study: Math.round((2.5 + filled * 0.35) * 10) / 10,
  };
}
