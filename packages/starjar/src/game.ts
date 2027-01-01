/**
 * Star Jar: stars fall from the night sky and you slide a jar under them. Rocks fall too, and
 * each one that lands in the jar cracks it; three cracks and the run is over. A gold star mends
 * a crack. Catching stars in a row builds a multiplier that one missed star takes away.
 *
 * The sky is one unit wide and one unit tall: x runs from 0 at the left to 1 at the right, and
 * y from 0 at the top to 1 at the ground.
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

export type FallKind = 'star' | 'gold' | 'rock';

export interface Faller {
  id: number;
  kind: FallKind;
  x: number;
  y: number;
  /** Fall speed, in sky heights a second. */
  vy: number;
  /** A little sideways drift, so not everything drops straight. */
  vx: number;
  /** Radius, in sky widths. */
  r: number;
  spin: number;
}

export const STARJAR = {
  /** Stars caught per level. */
  PER_LEVEL: 12,
  LIVES: 3,
  /** Half the jar's mouth, in sky widths, and the height of its rim. */
  JAR: 0.09,
  RIM: 0.86,
  /** How fast the jar slides towards the finger, in sky widths a second. */
  JAR_SPEED: 2.6,
  /** Seconds between things falling at level 1, and the least it can get to. */
  EVERY: 0.8,
  EVERY_STEP: 0.07,
  EVERY_MIN: 0.3,
  /** Fall speed at level 1, and what each level adds. */
  FALL: 0.38,
  FALL_STEP: 0.055,
  FALL_MAX: 1.15,
  /** Chance that something falling is a rock, at level 1 and at most. */
  ROCKS: 0.22,
  ROCKS_STEP: 0.04,
  ROCKS_MAX: 0.5,
  GOLD: 0.05,
  POINTS_STAR: 10,
  POINTS_GOLD: 50,
  /** Stars in a row per step of the multiplier, and its top. */
  PER_MULTIPLIER: 5,
  MULTIPLIER_MAX: 5,
} as const;

export interface StarJarState {
  rng: Rng;
  /** Where the jar is, and where the player wants it. */
  x: number;
  target: number;
  fallers: Faller[];
  nextId: number;
  /** Seconds to the next thing falling. */
  wait: number;
  level: number;
  /** Stars caught this level, and stars missed this level. */
  levelCaught: number;
  levelMissed: number;
  caught: number;
  /** Stars caught in a row. */
  streak: number;
  bestStreak: number;
  lives: number;
  /** Cracks this run: a run with none is worth a badge. */
  cracks: number;
  score: number;
  over: boolean;
  cleared: Array<{ level: number; stars: 1 | 2 | 3 }>;
}

export type StarJarEvent =
  | { type: 'catch'; kind: 'star' | 'gold'; points: number; multiplier: number; x: number }
  | { type: 'crack'; lives: number; x: number }
  | { type: 'miss'; kind: FallKind; x: number; streak: number }
  | { type: 'level'; level: number; stars: 1 | 2 | 3 }
  | { type: 'over' };

export const everyOf = (level: number) =>
  Math.max(STARJAR.EVERY_MIN, STARJAR.EVERY - STARJAR.EVERY_STEP * (level - 1));
export const fallOf = (level: number) =>
  Math.min(STARJAR.FALL_MAX, STARJAR.FALL + STARJAR.FALL_STEP * (level - 1));
export const rocksOf = (level: number) =>
  Math.min(STARJAR.ROCKS_MAX, STARJAR.ROCKS + STARJAR.ROCKS_STEP * (level - 1));

export function multiplierOf(streak: number): number {
  return Math.min(STARJAR.MULTIPLIER_MAX, 1 + Math.floor(streak / STARJAR.PER_MULTIPLIER));
}

/** A level's stars from the stars that got away during it. */
export function starsForLevel(missed: number): 1 | 2 | 3 {
  if (missed <= 1) return 3;
  return missed <= 4 ? 2 : 1;
}

export function createGame(seed: number = Date.now()): StarJarState {
  return {
    rng: seeded(seed),
    x: 0.5,
    target: 0.5,
    fallers: [],
    nextId: 1,
    wait: 0.4,
    level: 1,
    levelCaught: 0,
    levelMissed: 0,
    caught: 0,
    streak: 0,
    bestStreak: 0,
    lives: STARJAR.LIVES,
    cracks: 0,
    score: 0,
    over: false,
    cleared: [],
  };
}

/** Where the player is pointing: the jar slides there. */
export function aim(state: StarJarState, x: number): void {
  state.target = Math.min(1 - STARJAR.JAR, Math.max(STARJAR.JAR, x));
}

function drop(state: StarJarState): void {
  const { rng, level } = state;
  const roll = rng();
  const kind: FallKind =
    roll < STARJAR.GOLD && state.lives < STARJAR.LIVES
      ? 'gold'
      : roll < STARJAR.GOLD + rocksOf(level)
        ? 'rock'
        : 'star';
  const r = kind === 'rock' ? 0.05 + rng() * 0.02 : kind === 'gold' ? 0.05 : 0.04;
  const x = r + rng() * (1 - 2 * r);
  // Rocks fall a touch faster than stars, so a jar parked under a star still has to watch up.
  const vy = fallOf(level) * (0.85 + rng() * 0.35) * (kind === 'rock' ? 1.2 : 1);
  state.fallers.push({
    id: state.nextId++,
    kind,
    x,
    y: -r,
    vy,
    vx: (rng() * 2 - 1) * 0.05,
    r,
    spin: rng() * Math.PI * 2,
  });
}

/** Moves the run on by `dt` seconds. */
export function step(state: StarJarState, dt: number): StarJarEvent[] {
  if (state.over) return [];
  const events: StarJarEvent[] = [];
  const gap = state.target - state.x;
  const move = STARJAR.JAR_SPEED * dt;
  state.x += Math.abs(gap) <= move ? gap : Math.sign(gap) * move;

  state.wait -= dt;
  if (state.wait <= 0) {
    drop(state);
    state.wait = everyOf(state.level) * (0.7 + state.rng() * 0.6);
  }

  const keep: Faller[] = [];
  for (const f of state.fallers) {
    const before = f.y;
    f.y += f.vy * dt;
    f.x += f.vx * dt;
    if (f.x < f.r || f.x > 1 - f.r) f.vx = -f.vx;
    f.spin += dt * (f.kind === 'rock' ? 2 : 1.2);
    // It lands in the jar as it crosses the rim inside the mouth.
    if (
      before < STARJAR.RIM &&
      f.y >= STARJAR.RIM &&
      Math.abs(f.x - state.x) < STARJAR.JAR + f.r * 0.5
    ) {
      if (f.kind === 'rock') {
        state.lives--;
        state.cracks++;
        state.streak = 0;
        events.push({ type: 'crack', lives: state.lives, x: f.x });
        if (state.lives <= 0) {
          state.over = true;
          events.push({ type: 'over' });
          return events;
        }
        continue;
      }
      state.streak++;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      const multiplier = multiplierOf(state.streak);
      const points = (f.kind === 'gold' ? STARJAR.POINTS_GOLD : STARJAR.POINTS_STAR) * multiplier;
      state.score += points;
      if (f.kind === 'gold') state.lives = Math.min(STARJAR.LIVES, state.lives + 1);
      state.caught++;
      state.levelCaught++;
      events.push({ type: 'catch', kind: f.kind, points, multiplier, x: f.x });
      if (state.levelCaught >= STARJAR.PER_LEVEL) {
        const stars = starsForLevel(state.levelMissed);
        state.cleared.push({ level: state.level, stars });
        events.push({ type: 'level', level: state.level, stars });
        state.level++;
        state.levelCaught = 0;
        state.levelMissed = 0;
      }
      continue;
    }
    if (f.y - f.r > 1) {
      if (f.kind !== 'rock') {
        events.push({ type: 'miss', kind: f.kind, x: f.x, streak: state.streak });
        state.levelMissed++;
        state.streak = 0;
      }
      continue;
    }
    keep.push(f);
  }
  state.fallers = keep;
  return events;
}
