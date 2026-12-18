import { int, type Random } from "./random";

/**
 * Balance: a parcel sits on one pan of the kitchen scales. Put brass weights on the other pan
 * until it balances, then weigh. From level 7 some weights are awkward (1, 3, 9, 27...) and a
 * weight may go on the parcel's pan too, which takes it away: the sums start running backwards.
 */

export interface BalanceRound {
  parcel: number;
  /** The weights on the bench, in grams, largest first. One of each entry. */
  weights: number[];
  /** True when weights may also go on the parcel's pan. */
  bothPans: boolean;
  /** The fewest weights that balance it, for the bonus. */
  fewest: number;
}

const EASY = [50, 20, 20, 10, 5, 2, 2, 1];
const KITCHEN = [500, 200, 200, 100, 50, 20, 20, 10, 5, 2, 2, 1];
const THIRDS = [243, 81, 27, 9, 3, 1];

export function benchFor(level: number): {
  weights: number[];
  bothPans: boolean;
  min: number;
  max: number;
} {
  if (level <= 3) return { weights: EASY, bothPans: false, min: 11, max: 99 };
  if (level <= 6)
    return { weights: KITCHEN, bothPans: false, min: 101, max: 999 };
  if (level <= 9)
    return { weights: THIRDS.slice(2), bothPans: true, min: 2, max: 40 };
  return { weights: THIRDS, bothPans: true, min: 20, max: 364 };
}

/**
 * The fewest weights that balance `target`, or null when it can't be done. Each weight is used
 * at most once: on the other pan (adds), on the parcel's pan (subtracts, if allowed), or not at all.
 */
export function fewestWeights(
  target: number,
  weights: readonly number[],
  bothPans: boolean,
): number | null {
  let best = new Map<number, number>([[0, 0]]);
  for (const w of weights) {
    const next = new Map(best);
    for (const [sum, count] of best) {
      for (const signed of bothPans ? [w, -w] : [w]) {
        const s = sum + signed;
        if ((next.get(s) ?? Infinity) > count + 1) next.set(s, count + 1);
      }
    }
    best = next;
  }
  return best.get(target) ?? null;
}

/** What the scales read: positive when the weights' pan is heavier. */
export function tilt(
  parcel: number,
  weightsPan: readonly number[],
  parcelPan: readonly number[],
): number {
  const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
  return sum(weightsPan) - (parcel + sum(parcelPan));
}

export function makeBalance(level: number, rnd: Random): BalanceRound {
  const { weights, bothPans, min, max } = benchFor(level);
  for (;;) {
    const parcel = int(rnd, min, max);
    const fewest = fewestWeights(parcel, weights, bothPans);
    // Skip parcels that are a single weight: there's nothing to work out.
    if (fewest !== null && fewest > 1)
      return { parcel, weights: [...weights], bothPans, fewest };
  }
}
