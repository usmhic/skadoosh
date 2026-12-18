import {
  greenShare,
  isCell,
  isGoodSwap,
  seeded,
  swap,
  type BloomState,
  type Rng,
} from "./game";

/** A fair, greedy player for tests: tries every swap and keeps the one that greens most. */
export function botMove(state: BloomState): [number, number] | null {
  let best: [number, number] | null = null;
  let bestValue = -Infinity;
  for (let i = 0; i < state.tiles.length; i++) {
    if (!isCell(state, i)) continue;
    for (const j of [i + 1, i + state.cols]) {
      if (j === i + 1 && j % state.cols === 0) continue;
      if (!isCell(state, j) || !isGoodSwap(state, i, j)) continue;
      const trial: BloomState = structuredClone(state);
      swap(trial, i, j, seeded(i * 31 + j));
      const value =
        (trial.result === "won" ? 100 : 0) +
        greenShare(trial) * 50 -
        trial.soil.filter((s) => s === "weed").length * 2 +
        trial.score / 1000;
      if (value > bestValue) {
        bestValue = value;
        best = [i, j];
      }
    }
  }
  return best;
}

/** Plays a level to the end; returns the result and the moves to spare. */
export function botPlay(state: BloomState, rng: Rng): BloomState {
  while (!state.result) {
    const move = botMove(state);
    if (!move) break;
    swap(state, move[0], move[1], rng);
  }
  return state;
}
