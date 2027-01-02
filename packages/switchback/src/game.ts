/**
 * Switchback: a ball runs up a road with two lanes. Tap and it hops to the other lane. Walls
 * come down one lane at a time; gems sit in the open lane. That's the whole game.
 *
 * Distances are in road units, about a screen's height each where the ball is; the road runs
 * three units ahead to the horizon. Every wall is placed far enough after the one before it that a quick tap
 * always gets through, so a crash is always the player's own late tap, never a trap.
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

export type Lane = 0 | 1;

export interface Thing {
  id: number;
  kind: 'wall' | 'gem';
  lane: Lane;
  /** Distance along the road. */
  at: number;
  /** Set once the ball has gone past it (or picked it up). */
  done?: boolean;
}

export const SWITCHBACK = {
  /** Walls passed per level. */
  PER_LEVEL: 12,
  /** Road speed at level 1, in screen heights a second, and what each level adds. */
  SPEED: 0.7,
  SPEED_STEP: 0.07,
  SPEED_MAX: 1.5,
  /** Seconds a hop from one lane to the other takes. */
  HOP: 0.1,
  /**
   * Seconds between two walls in different lanes, at the least. It shrinks a little each level
   * but never below what a person can react to.
   */
  GAP: 0.55,
  GAP_STEP: 0.022,
  GAP_MIN: 0.32,
  /** Half the depth of the ball and of a wall, for the crash test. */
  BALL: 0.026,
  WALL: 0.02,
  /** A wall passed this soon after hopping away from it is a close call. */
  CLOSE: 0.24,
  POINTS_WALL: 10,
  POINTS_CLOSE: 15,
  POINTS_GEM: 25,
  COMBO_MAX: 10,
} as const;

export interface SwitchbackState {
  rng: Rng;
  /** Distance travelled. */
  at: number;
  /** Where the ball is across the road: 0 is the left lane, 1 the right. */
  x: number;
  lane: Lane;
  /** Seconds since the last hop. */
  sinceHop: number;
  things: Thing[];
  nextId: number;
  /** Where the last wall was put, and in which lane. */
  lastWall: { at: number; lane: Lane };
  level: number;
  /** Walls passed, all run and this level. */
  walls: number;
  levelWalls: number;
  /** Gems this level: how many came and how many were caught. */
  levelGems: { seen: number; caught: number };
  combo: number;
  bestCombo: number;
  closeCalls: number;
  score: number;
  over: boolean;
  /** Levels finished this run, with the stars each earned. */
  cleared: Array<{ level: number; stars: 1 | 2 | 3 }>;
}

export type SwitchbackEvent =
  | { type: 'hop'; lane: Lane }
  | { type: 'pass'; points: number; close: boolean; lane: Lane }
  | { type: 'gem'; points: number; combo: number; lane: Lane }
  | { type: 'gemMissed' }
  | { type: 'level'; level: number; stars: 1 | 2 | 3 }
  | { type: 'crash'; lane: Lane };

export function speedOf(level: number): number {
  return Math.min(SWITCHBACK.SPEED_MAX, SWITCHBACK.SPEED + SWITCHBACK.SPEED_STEP * (level - 1));
}

/** The shortest time between walls in different lanes at this level. */
export function gapOf(level: number): number {
  return Math.max(SWITCHBACK.GAP_MIN, SWITCHBACK.GAP - SWITCHBACK.GAP_STEP * (level - 1));
}

/** A level's stars from the gems caught in it: most of them for three. */
export function starsForLevel(seen: number, caught: number): 1 | 2 | 3 {
  if (seen === 0 || caught / seen >= 0.85) return 3;
  return caught / seen >= 0.5 ? 2 : 1;
}

export function createGame(seed: number = Date.now()): SwitchbackState {
  const state: SwitchbackState = {
    rng: seeded(seed),
    at: 0,
    x: 0,
    lane: 0,
    sinceHop: 10,
    things: [],
    nextId: 1,
    // The first wall comes after a breath, in the lane the ball isn't in.
    lastWall: { at: 0.6, lane: 0 },
    level: 1,
    walls: 0,
    levelWalls: 0,
    levelGems: { seen: 0, caught: 0 },
    combo: 0,
    bestCombo: 0,
    closeCalls: 0,
    score: 0,
    over: false,
    cleared: [],
  };
  fill(state);
  return state;
}

/** Tap: hop to the other lane. */
export function hop(state: SwitchbackState): SwitchbackEvent[] {
  if (state.over) return [];
  state.lane = state.lane === 0 ? 1 : 0;
  state.sinceHop = 0;
  return [{ type: 'hop', lane: state.lane }];
}

/** Keeps the road laid out to the horizon ahead of the ball. */
function fill(state: SwitchbackState): void {
  while (state.lastWall.at < state.at + 3.2) {
    const level = state.level;
    // Measured at the next level's speed, so road laid down before a speed-up is still fair.
    const gap = gapOf(level) * speedOf(level + 1);
    const { rng } = state;
    // Mostly the walls swap sides, which is what keeps the ball hopping; sometimes one lane
    // takes two in a row, which rewards a player who waits instead of tapping on rhythm.
    const same = rng() < 0.25;
    const lane: Lane = same ? state.lastWall.lane : state.lastWall.lane === 0 ? 1 : 0;
    // A wall in the same lane can come sooner: the ball is already out of its way.
    const spacing = (same ? 0.7 : 1) * gap * (1 + rng() * 0.9);
    const at = state.lastWall.at + spacing;
    state.things.push({ id: state.nextId++, kind: 'wall', lane, at });
    // A gem in the open lane, between this wall and the last, asks for a hop right now.
    if (rng() < 0.55) {
      const open: Lane = lane === 0 ? 1 : 0;
      state.things.push({
        id: state.nextId++,
        kind: 'gem',
        lane: open,
        at: at - spacing * (0.25 + rng() * 0.2),
      });
    }
    state.lastWall = { at, lane };
  }
}

/** Moves the run on by `dt` seconds. */
export function step(state: SwitchbackState, dt: number): SwitchbackEvent[] {
  if (state.over) return [];
  const events: SwitchbackEvent[] = [];
  const before = state.at;
  state.at += speedOf(state.level) * dt;
  state.sinceHop += dt;
  const target = state.lane;
  const move = dt / SWITCHBACK.HOP;
  state.x = target > state.x ? Math.min(target, state.x + move) : Math.max(target, state.x - move);

  for (const thing of state.things) {
    if (thing.done) continue;
    if (thing.kind === 'gem') {
      if (
        Math.abs(thing.at - state.at) <= SWITCHBACK.BALL * 2 &&
        Math.abs(state.x - thing.lane) < 0.5
      ) {
        thing.done = true;
        state.combo = Math.min(SWITCHBACK.COMBO_MAX, state.combo + 1);
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        state.levelGems.caught++;
        state.levelGems.seen++;
        const points = SWITCHBACK.POINTS_GEM * state.combo;
        state.score += points;
        events.push({ type: 'gem', points, combo: state.combo, lane: thing.lane });
      } else if (thing.at < state.at - SWITCHBACK.BALL * 2) {
        thing.done = true;
        state.levelGems.seen++;
        if (state.combo > 0) events.push({ type: 'gemMissed' });
        state.combo = 0;
      }
      continue;
    }
    const reach = SWITCHBACK.BALL + SWITCHBACK.WALL;
    // The ball hits a wall when the two overlap along the road while the ball is mostly in
    // the wall's lane. Half a hop out of the way is out of the way.
    const overlaps = thing.at - reach < state.at && thing.at + reach > before;
    if (overlaps && Math.abs(state.x - thing.lane) < 0.5) {
      state.over = true;
      events.push({ type: 'crash', lane: thing.lane });
      return events;
    }
    if (thing.at + reach <= state.at) {
      thing.done = true;
      const close = state.sinceHop <= SWITCHBACK.CLOSE && state.lane !== thing.lane;
      const points = SWITCHBACK.POINTS_WALL + (close ? SWITCHBACK.POINTS_CLOSE : 0);
      if (close) state.closeCalls++;
      state.score += points;
      state.walls++;
      state.levelWalls++;
      events.push({ type: 'pass', points, close, lane: thing.lane });
      if (state.levelWalls >= SWITCHBACK.PER_LEVEL) {
        const stars = starsForLevel(state.levelGems.seen, state.levelGems.caught);
        state.cleared.push({ level: state.level, stars });
        events.push({ type: 'level', level: state.level, stars });
        state.level++;
        state.levelWalls = 0;
        state.levelGems = { seen: 0, caught: 0 };
      }
    }
  }
  state.things = state.things.filter((t) => !t.done || t.at > state.at - 0.5);
  fill(state);
  return events;
}
