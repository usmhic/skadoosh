/**
 * Puff: hold to blow up a balloon, let go to tie it off. Each balloon shows a gold ring; tie it
 * off while its edge is inside the ring and it floats away for points. Let go too soon and it
 * fizzles; hold too long and it pops. Either way you lose one of three balloons in hand.
 *
 * A balloon grows faster the bigger it gets, like a real one, so the last moment before the ring
 * is where the tension is. Each level the balloons grow faster and the ring gets thinner.
 * Sizes are radii in units of the largest balloon that fits the screen.
 */

export type Rng = () => number;

/** A seeded random source (mulberry32), so a run can be replayed in tests. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PUFF = {
  /** Balloons per level. */
  PER_LEVEL: 5,
  LIVES: 3,
  /** The size a balloon starts at. */
  START: 0.12,
  /** Growth per second at level 1, and what each level multiplies it by. */
  GROW: 0.32,
  GROW_STEP: 1.09,
  GROW_MAX: 0.95,
  /** The ring's width at level 1, what each level takes off, and the thinnest it gets. */
  RING: 0.17,
  RING_STEP: 0.012,
  RING_MIN: 0.06,
  /** Where a ring's middle may sit. */
  RING_LOW: 0.5,
  RING_HIGH: 0.86,
  /** The middle third of the ring is a bullseye, worth double. */
  BULLSEYE: 1 / 3,
  POINTS: 50,
  /** Good balloons in a row per step of the multiplier, and its top. */
  PER_MULTIPLIER: 3,
  MULTIPLIER_MAX: 5,
  /** This many good balloons in a row give a lost balloon back. */
  MEND: 8,
} as const;

export interface Balloon {
  id: number;
  size: number;
  ring: { from: number; to: number };
  /** Which of the balloon colours it is. */
  hue: number;
}

export interface PuffState {
  rng: Rng;
  balloon: Balloon;
  /** True while the player holds. */
  blowing: boolean;
  level: number;
  /** Balloons done this level, and how many of them were good. */
  levelDone: number;
  levelGood: number;
  /** Good balloons in a row. */
  streak: number;
  bestStreak: number;
  bullseyes: number;
  /** Bullseyes in a row. */
  bullseyeRun: number;
  bestBullseyeRun: number;
  lives: number;
  score: number;
  over: boolean;
  cleared: Array<{ level: number; stars: 1 | 2 | 3 }>;
  nextId: number;
}

export type PuffEvent =
  | { type: 'tie'; points: number; multiplier: number; bullseye: boolean; size: number }
  | { type: 'fizzle'; size: number; lives: number }
  | { type: 'pop'; size: number; lives: number }
  | { type: 'mend'; lives: number }
  | { type: 'level'; level: number; stars: 1 | 2 | 3 }
  | { type: 'over' };

export const growOf = (level: number) =>
  Math.min(PUFF.GROW_MAX, PUFF.GROW * PUFF.GROW_STEP ** (level - 1));
export const ringOf = (level: number) =>
  Math.max(PUFF.RING_MIN, PUFF.RING - PUFF.RING_STEP * (level - 1));

export function multiplierOf(streak: number): number {
  return Math.min(PUFF.MULTIPLIER_MAX, 1 + Math.floor(streak / PUFF.PER_MULTIPLIER));
}

/** A level's stars from its good balloons: all five for three. */
export function starsForLevel(good: number): 1 | 2 | 3 {
  if (good >= PUFF.PER_LEVEL) return 3;
  return good >= 3 ? 2 : 1;
}

function newBalloon(state: Pick<PuffState, 'rng' | 'level' | 'nextId'>): Balloon {
  const width = ringOf(state.level);
  const middle = PUFF.RING_LOW + state.rng() * (PUFF.RING_HIGH - PUFF.RING_LOW);
  return {
    id: state.nextId,
    size: PUFF.START,
    ring: { from: middle - width / 2, to: middle + width / 2 },
    hue: Math.floor(state.rng() * 6),
  };
}

export function createGame(seed: number = Date.now()): PuffState {
  const rng = seeded(seed);
  return {
    rng,
    balloon: newBalloon({ rng, level: 1, nextId: 1 }),
    blowing: false,
    level: 1,
    levelDone: 0,
    levelGood: 0,
    streak: 0,
    bestStreak: 0,
    bullseyes: 0,
    bullseyeRun: 0,
    bestBullseyeRun: 0,
    lives: PUFF.LIVES,
    score: 0,
    over: false,
    cleared: [],
    nextId: 2,
  };
}

/** Finger down: start blowing. */
export function press(state: PuffState): void {
  if (!state.over) state.blowing = true;
}

/** Finger up: tie the balloon off, and judge it. Letting go before blowing at all does nothing. */
export function letGo(state: PuffState): PuffEvent[] {
  if (state.over || !state.blowing) return [];
  state.blowing = false;
  const { balloon } = state;
  if (balloon.size <= PUFF.START + 0.005) return [];
  const { from, to } = balloon.ring;
  if (balloon.size < from) return lose(state, 'fizzle');
  const middle = (from + to) / 2;
  const bullseye = Math.abs(balloon.size - middle) <= ((to - from) * PUFF.BULLSEYE) / 2;
  state.streak++;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  if (bullseye) {
    state.bullseyes++;
    state.bullseyeRun++;
    state.bestBullseyeRun = Math.max(state.bestBullseyeRun, state.bullseyeRun);
  } else {
    state.bullseyeRun = 0;
  }
  const multiplier = multiplierOf(state.streak);
  const points = PUFF.POINTS * multiplier * (bullseye ? 2 : 1);
  state.score += points;
  state.levelGood++;
  const events: PuffEvent[] = [{ type: 'tie', points, multiplier, bullseye, size: balloon.size }];
  if (state.streak % PUFF.MEND === 0 && state.lives < PUFF.LIVES) {
    state.lives++;
    events.push({ type: 'mend', lives: state.lives });
  }
  return [...events, ...next(state)];
}

/** A balloon that fizzled or popped: one fewer in hand, and the streak starts again. */
function lose(state: PuffState, type: 'fizzle' | 'pop'): PuffEvent[] {
  state.blowing = false;
  state.lives--;
  state.streak = 0;
  state.bullseyeRun = 0;
  const events: PuffEvent[] = [{ type, size: state.balloon.size, lives: state.lives }];
  if (state.lives <= 0) {
    state.over = true;
    events.push({ type: 'over' });
    return events;
  }
  return [...events, ...next(state)];
}

/** On to the next balloon, finishing the level when it's the fifth. */
function next(state: PuffState): PuffEvent[] {
  const events: PuffEvent[] = [];
  state.levelDone++;
  if (state.levelDone >= PUFF.PER_LEVEL) {
    const stars = starsForLevel(state.levelGood);
    state.cleared.push({ level: state.level, stars });
    events.push({ type: 'level', level: state.level, stars });
    state.level++;
    state.levelDone = 0;
    state.levelGood = 0;
  }
  state.balloon = newBalloon(state);
  state.nextId++;
  return events;
}

/** Moves the run on by `dt` seconds. */
export function step(state: PuffState, dt: number): PuffEvent[] {
  if (state.over || !state.blowing) return [];
  const { balloon } = state;
  // Growth speeds up with size, which is how a balloon feels: slow to start, then all at once.
  balloon.size += growOf(state.level) * (0.45 + balloon.size) * dt;
  if (balloon.size > balloon.ring.to) return lose(state, 'pop');
  return [];
}
