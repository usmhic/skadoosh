import {
  allGroups,
  seeded,
  tap,
  workLeft,
  type FizzState,
  type Rng,
} from "./game";

/**
 * A fair, greedy player for tests: tries every group and every power once and keeps the tap
 * that leaves the least work, liking powers it can use later.
 */
export function botTap(state: FizzState): number | null {
  const options = [
    ...allGroups(state).map((g) => g[0]!),
    ...state.tiles.flatMap((t, i) => (t?.power ? [i] : [])),
  ];
  let best: number | null = null;
  let bestValue = -Infinity;
  for (const cell of options) {
    const trial: FizzState = structuredClone(state);
    tap(trial, cell, seeded(cell * 31 + state.movesLeft));
    const powers = trial.tiles.filter((t) => t?.power).length;
    const value =
      (trial.result === "won" ? 10000 : 0) -
      workLeft(trial) * 10 +
      powers * 12 +
      trial.score / 1000;
    if (value > bestValue) {
      bestValue = value;
      best = cell;
    }
  }
  return best;
}

/** Plays a level to the end. */
export function botPlay(state: FizzState, rng: Rng): FizzState {
  while (!state.result) {
    const cell = botTap(state);
    if (cell === null) break;
    tap(state, cell, rng);
  }
  return state;
}
