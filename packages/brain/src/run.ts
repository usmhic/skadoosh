/**
 * How a brain game's run goes, shared by all of them: a series of levels, each a little harder,
 * until the third mistake. A level cleared with no mistakes earns three stars, one mistake two,
 * more than that one. Points come from each level, with a bonus for speed.
 */

export const BRAIN = {
  /** Mistakes allowed in a run; the last one ends it. */
  STRIKES: 3,
  POINTS_LEVEL: 100,
  /** Up to this many extra points for a quick level, falling to 0 at `SLOW_SECONDS`. */
  SPEED_BONUS: 100,
  SLOW_SECONDS: 40,
} as const;

export type Stars = 1 | 2 | 3;

export interface BrainRun {
  level: number;
  score: number;
  strikes: number;
  /** Mistakes made in the current level. */
  mistakes: number;
  cleared: Array<{ level: number; stars: Stars }>;
  over: boolean;
}

export function createRun(): BrainRun {
  return {
    level: 1,
    score: 0,
    strikes: 0,
    mistakes: 0,
    cleared: [],
    over: false,
  };
}

export function starsForMistakes(mistakes: number): Stars {
  return mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;
}

/** A wrong answer: a strike for the run and a mistake against this level's stars. */
export function miss(run: BrainRun): BrainRun {
  if (run.over) return run;
  const strikes = run.strikes + 1;
  return {
    ...run,
    strikes,
    mistakes: run.mistakes + 1,
    over: strikes >= BRAIN.STRIKES,
  };
}

/** A right answer partway through a level. */
export function score(run: BrainRun, points: number): BrainRun {
  if (run.over) return run;
  return { ...run, score: run.score + Math.max(0, Math.round(points)) };
}

/** Points a level pays when it's finished in `seconds`. */
export function levelPoints(level: number, seconds: number): number {
  const speed = Math.max(0, 1 - seconds / BRAIN.SLOW_SECONDS);
  return (
    BRAIN.POINTS_LEVEL + level * 10 + Math.round(BRAIN.SPEED_BONUS * speed)
  );
}

/** The level is done: bank its stars and points and move on. */
export function finishLevel(run: BrainRun, seconds: number): BrainRun {
  if (run.over) return run;
  return {
    ...run,
    score: run.score + levelPoints(run.level, seconds),
    cleared: [
      ...run.cleared,
      { level: run.level, stars: starsForMistakes(run.mistakes) },
    ],
    level: run.level + 1,
    mistakes: 0,
  };
}
