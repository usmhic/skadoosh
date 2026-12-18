import { int, pick, type Random } from "./random";

/**
 * Post Room: letters arrive one at a time and go left or right by the rule on the sign. The rule
 * changes every few letters, so the game is about switching quickly and cleanly between ways of
 * looking at the same letter.
 */

export type SortRule = "stamp" | "number" | "town";
export type Side = "left" | "right";

export interface Letter {
  id: number;
  stamp: "red" | "blue";
  /** The house number on the address. */
  number: number;
  town: string;
}

/** Towns A to M go left, N to Z go right. */
export const TOWNS_LEFT = [
  "Alder",
  "Brook",
  "Cobb",
  "Dunmore",
  "Elmley",
  "Fenwick",
  "Glen",
  "Hale",
  "Kirk",
  "Lyme",
];
export const TOWNS_RIGHT = [
  "Netley",
  "Oakham",
  "Pike",
  "Rye",
  "Stow",
  "Tarn",
  "Upton",
  "Wells",
  "Yarrow",
  "Zeal",
];

/** What each side's pigeonhole says under each rule. */
export const BINS: Record<SortRule, Record<Side, string>> = {
  stamp: { left: "Red stamp", right: "Blue stamp" },
  number: { left: "Odd number", right: "Even number" },
  town: { left: "Towns A–M", right: "Towns N–Z" },
};

export function sideFor(letter: Letter, rule: SortRule): Side {
  if (rule === "stamp") return letter.stamp === "red" ? "left" : "right";
  if (rule === "number") return letter.number % 2 === 1 ? "left" : "right";
  return TOWNS_LEFT.includes(letter.town) ? "left" : "right";
}

export interface Shift {
  letters: Letter[];
  /** The rule in force for each letter. */
  rules: SortRule[];
  /** Seconds each letter waits before it counts as missed. */
  seconds: number;
}

export const LETTERS_PER_SHIFT = 12;

/** The rules a level uses: towns join from level 3. */
export function rulesFor(level: number): SortRule[] {
  return level >= 3 ? ["stamp", "number", "town"] : ["stamp", "number"];
}

/** One level's worth of post. The rule holds for 2 to 5 letters, less as levels rise. */
export function makeShift(level: number, rnd: Random): Shift {
  const rules = rulesFor(level);
  const letters: Letter[] = [];
  const order: SortRule[] = [];
  let rule = pick(rnd, rules);
  let left = 0;
  const longest = Math.max(2, 5 - Math.floor(level / 3));
  for (let i = 0; i < LETTERS_PER_SHIFT; i++) {
    if (left === 0) {
      rule = pick(
        rnd,
        rules.filter((r) => r !== rule),
      );
      left = int(rnd, 2, longest);
    }
    left--;
    letters.push({
      id: i,
      stamp: rnd.next() < 0.5 ? "red" : "blue",
      number: int(rnd, 1, 99),
      town: pick(rnd, rnd.next() < 0.5 ? TOWNS_LEFT : TOWNS_RIGHT),
    });
    order.push(rule);
  }
  return { letters, rules: order, seconds: Math.max(1.4, 3.6 - level * 0.2) };
}
