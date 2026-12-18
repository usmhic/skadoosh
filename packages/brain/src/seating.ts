import { pick, shuffle, type Random } from "./random";

/**
 * Seating Plan: seat the guests along one side of a table so that every note from the host is
 * true. Each plan is generated with exactly one answer, so it can always be reasoned out.
 */

export const GUESTS = [
  "Ada",
  "Ben",
  "Cleo",
  "Dev",
  "Esme",
  "Finn",
  "Gus",
  "Hana",
];

export type Clue =
  | { kind: "next"; a: string; b: string }
  | { kind: "apart"; a: string; b: string }
  | { kind: "leftOf"; a: string; b: string }
  | { kind: "rightNext"; a: string; b: string }
  | { kind: "end"; a: string }
  | { kind: "notEnd"; a: string }
  | { kind: "seat"; a: string; seat: number };

/** Seats are numbered from 1 on the left. A plan lists who sits in each seat, left to right. */
export type Plan = readonly string[];

export function holds(clue: Clue, plan: Plan): boolean {
  const at = (name: string) => plan.indexOf(name);
  const a = at(clue.a);
  if (a < 0) return false;
  switch (clue.kind) {
    case "next":
      return Math.abs(a - at(clue.b)) === 1;
    case "apart":
      return Math.abs(a - at(clue.b)) > 1;
    case "leftOf":
      return a < at(clue.b);
    case "rightNext":
      return at(clue.b) === a - 1;
    case "end":
      return a === 0 || a === plan.length - 1;
    case "notEnd":
      return a > 0 && a < plan.length - 1;
    case "seat":
      return a === clue.seat - 1;
  }
}

/** The host's note for a clue, in plain words. */
export function describe(clue: Clue): string {
  switch (clue.kind) {
    case "next":
      return `${clue.a} sits next to ${clue.b}`;
    case "apart":
      return `${clue.a} and ${clue.b} are not side by side`;
    case "leftOf":
      return `${clue.a} sits somewhere left of ${clue.b}`;
    case "rightNext":
      return `${clue.a} sits just right of ${clue.b}`;
    case "end":
      return `${clue.a} sits at an end`;
    case "notEnd":
      return `${clue.a} is not at an end`;
    case "seat":
      return `${clue.a} takes seat ${clue.seat}`;
  }
}

export function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  const out: T[][] = [];
  items.forEach((item, i) => {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const p of permutations(rest)) out.push([item, ...p]);
  });
  return out;
}

export interface SeatingPuzzle {
  guests: string[];
  clues: Clue[];
  answer: Plan;
}

export function guestsFor(level: number): number {
  return level <= 2 ? 4 : level <= 5 ? 5 : 6;
}

function randomClue(names: string[], answer: Plan, rnd: Random): Clue {
  const [a, b] = shuffle(rnd, names);
  const kinds = [
    "next",
    "apart",
    "leftOf",
    "rightNext",
    "end",
    "notEnd",
    "seat",
  ] as const;
  const kind = pick(rnd, kinds);
  // Mostly clues that are true of the answer as written; the rest are flipped to be true.
  let clue: Clue =
    kind === "seat"
      ? { kind, a: a!, seat: answer.indexOf(a!) + 1 }
      : kind === "end" || kind === "notEnd"
        ? { kind, a: a! }
        : { kind, a: a!, b: b! };
  if (!holds(clue, answer)) {
    if (clue.kind === "next") clue = { ...clue, kind: "apart" };
    else if (clue.kind === "apart") clue = { ...clue, kind: "next" };
    else if (clue.kind === "leftOf")
      clue = { kind: "leftOf", a: clue.b, b: clue.a };
    else if (clue.kind === "end") clue = { kind: "notEnd", a: clue.a };
    else if (clue.kind === "notEnd") clue = { kind: "end", a: clue.a };
    else if (clue.kind === "rightNext") {
      const b = answer[answer.indexOf(clue.a) - 1];
      clue = b
        ? { kind: "rightNext", a: clue.a, b }
        : { kind: "end", a: clue.a };
    }
  }
  return clue;
}

/**
 * A puzzle with one answer: add true clues until only the answer fits, then drop any clue the
 * others already imply, so every note matters. Direct "takes seat" clues are kept rare.
 */
export function makeSeating(level: number, rnd: Random): SeatingPuzzle {
  const guests = GUESTS.slice(0, guestsFor(level));
  const answer = shuffle(rnd, guests);
  const all = permutations(guests);
  const clues: Clue[] = [];
  let fits = all;
  let seats = 0;
  while (fits.length > 1) {
    const clue = randomClue(guests, answer, rnd);
    if (clue.kind === "seat" && seats >= (level >= 4 ? 0 : 1)) continue;
    const next = fits.filter((plan) => holds(clue, plan));
    if (next.length === fits.length) continue;
    if (clue.kind === "seat") seats++;
    clues.push(clue);
    fits = next;
  }
  for (let i = clues.length - 1; i >= 0; i--) {
    const without = clues.filter((_, j) => j !== i);
    if (all.filter((plan) => without.every((c) => holds(c, plan))).length === 1)
      clues.splice(i, 1);
  }
  return { guests: shuffle(rnd, guests), clues: shuffle(rnd, clues), answer };
}

/** Which clues a seating breaks, for the "check" button. Empty means solved. */
export function broken(
  puzzle: SeatingPuzzle,
  plan: ReadonlyArray<string | null>,
): Clue[] {
  if (plan.some((name) => !name)) return puzzle.clues;
  return puzzle.clues.filter((clue) => !holds(clue, plan as Plan));
}
