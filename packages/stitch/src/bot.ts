import {
  isBead,
  longestFrom,
  squareLoops,
  stitch,
  workLeft,
  type Rng,
  type StitchState,
} from "./game";

/** Threads worth trying: every square loop, and the longest thread from each bead. */
export function candidates(state: StitchState): number[][] {
  const out = squareLoops(state);
  const seen = new Set<string>();
  state.tiles.forEach((t, i) => {
    if (!isBead(t)) return;
    const path = longestFrom(state, i, 120);
    if (path.length < 2) return;
    const key = [...path].sort((a, b) => a - b).join(",");
    if (seen.has(key)) return;
    seen.add(key);
    out.push(path);
  });
  return out;
}

/** A greedy test player: tries each thread and keeps the one that does the most work. */
export function botThread(state: StitchState, rng: Rng): number[] | null {
  let best: number[] | null = null;
  let bestValue = -Infinity;
  const before = workLeft(state);
  for (const path of candidates(state)) {
    const copy = structuredClone(state);
    stitch(copy, path, rng);
    const value =
      (before - workLeft(copy)) * 10 + copy.score / 100 + rng() * 0.5;
    if (value > bestValue) {
      bestValue = value;
      best = path;
    }
  }
  return best;
}

/** Plays a level to the end; returns the moves it took, or null if it ran out. */
export function botPlay(state: StitchState, rng: Rng): number | null {
  let used = 0;
  while (!state.result) {
    const path = botThread(state, rng);
    if (!path) return null;
    stitch(state, path, rng);
    used++;
  }
  return state.result === "won" ? used : null;
}
