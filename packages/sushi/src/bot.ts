import {
  goodSlides,
  slide,
  workLeft,
  type Rng,
  type Slide,
  type SushiState,
} from "./game";

/** A greedy test player: tries every slide and keeps the one that does the most work. */
export function botSlide(state: SushiState, rng: Rng): Slide | null {
  let best: Slide | null = null;
  let bestValue = -Infinity;
  const before = workLeft(state);
  for (const move of goodSlides(state)) {
    const copy = structuredClone(state);
    slide(copy, move, rng);
    const value =
      (before - workLeft(copy)) * 10 + copy.score / 100 + rng() * 0.5;
    if (value > bestValue) {
      bestValue = value;
      best = move;
    }
  }
  return best;
}

/** Plays a level to the end; returns the moves it took, or null if it ran out. */
export function botPlay(state: SushiState, rng: Rng): number | null {
  let used = 0;
  while (!state.result) {
    const move = botSlide(state, rng);
    if (!move) return null;
    slide(state, move, rng);
    used++;
  }
  return state.result === "won" ? used : null;
}
