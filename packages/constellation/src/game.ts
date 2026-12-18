import { createRandom, type Random } from "./random";

/**
 * Constellation: a field of stars on a small grid. Draw one line through every star, moving
 * between neighbours up, down, left or right, never crossing a star twice. Each finished
 * constellation adds time to the clock and brings a bigger one; the run ends when time runs out.
 *
 * Every puzzle is made by walking a random path over the grid first, so every puzzle can be
 * solved. Cells the walk never reached are left empty.
 */

export const CONSTELLATION = {
  STEP: 1 / 120,
  START_TIME: 45,
  MAX_TIME: 99,
  /** Seconds added for a solve: a base plus a little per star. */
  TIME_BASE: 3,
  TIME_PER_STAR: 0.3,
  POINTS_PER_STAR: 10,
  /** A solve with no undo and no restart pays this much more. */
  CLEAN_BONUS: 0.5,
  /** Solving within this many seconds pays up to double. */
  QUICK: 8,
  /** Pause between a solve and the next puzzle, in seconds. */
  BREAK: 0.7,
} as const;

export interface Puzzle {
  cols: number;
  rows: number;
  /** True where a cell has no star. */
  holes: boolean[];
  /** One path through every star, to prove it can be done. */
  solution: number[];
}

export interface PuzzleClear {
  level: number;
  seconds: number;
  clean: boolean;
}

export interface RunStats {
  score: number;
  solved: number;
  clean: number;
  stars: number;
  cleared: PuzzleClear[];
}

export type ConstellationEvent =
  | { type: "link"; cell: number; length: number }
  | { type: "undo"; cell: number }
  | { type: "start"; cell: number }
  | {
      type: "solve";
      level: number;
      points: number;
      bonusTime: number;
      seconds: number;
      clean: boolean;
      stars: 1 | 2 | 3;
    }
  | { type: "next"; level: number }
  | { type: "warning" }
  | { type: "over"; stats: RunStats };

export interface Game {
  rng: Random;
  /** Lawns are taller than wide, for a phone held upright. */
  tall: boolean;
  level: number;
  puzzle: Puzzle;
  path: number[];
  /** Seconds left on the clock. */
  time: number;
  elapsed: number;
  levelStart: number;
  /** Undos and restarts on this puzzle. */
  fumbles: number;
  /** Time left in the pause after a solve, or 0. */
  breakLeft: number;
  warned: boolean;
  stats: RunStats;
  over: boolean;
}

/** Grid size for each puzzle in a run: they grow quickly, then slowly. */
export function sizeFor(
  level: number,
  tall = false,
): { cols: number; rows: number } {
  const size = squareSizeFor(level);
  // A tall phone gets taller lawns, so the board fills the screen instead of a band in the middle.
  if (!tall) return size;
  const rows = Math.max(size.rows, Math.round(size.cols * 1.4));
  return { cols: size.cols, rows };
}

function squareSizeFor(level: number): { cols: number; rows: number } {
  const sizes: Array<[number, number]> = [
    [3, 3],
    [3, 4],
    [4, 4],
    [4, 4],
    [4, 5],
    [5, 5],
    [5, 5],
    [5, 6],
    [6, 6],
  ];
  const [cols, rows] = sizes[Math.min(level - 1, sizes.length - 1)]!;
  if (level <= sizes.length) return { cols, rows };
  // Past the list, alternate a little taller and a little wider.
  return level % 2 ? { cols: 6, rows: 7 } : { cols: 6, rows: 6 };
}

export function starsFor(seconds: number, level: number): 1 | 2 | 3 {
  const scale = 1 + (level - 1) * 0.25;
  if (seconds <= 6 * scale) return 3;
  if (seconds <= 12 * scale) return 2;
  return 1;
}

export function neighbours(puzzle: Puzzle, cell: number): number[] {
  const { cols, rows } = puzzle;
  const x = cell % cols;
  const y = Math.floor(cell / cols);
  const out: number[] = [];
  if (x > 0) out.push(cell - 1);
  if (x < cols - 1) out.push(cell + 1);
  if (y > 0) out.push(cell - cols);
  if (y < rows - 1) out.push(cell + cols);
  return out;
}

export function starCount(puzzle: Puzzle): number {
  return puzzle.holes.filter((h) => !h).length;
}

/**
 * Makes a puzzle by walking a random path that visits most of the grid. The walk prefers cells
 * with fewer free neighbours (so it rarely strands a corner) with a little randomness, which
 * gives winding, varied shapes.
 */
export function generate(level: number, rng: Random, tall = false): Puzzle {
  const { cols, rows } = sizeFor(level, tall);
  const cells = cols * rows;
  const maxHoles = level <= 1 ? 0 : Math.max(1, Math.round(cells * 0.15));
  let best: number[] = [];
  for (let attempt = 0; attempt < 300; attempt++) {
    const start = Math.floor(rng.next() * cells);
    const seen = new Array<boolean>(cells).fill(false);
    const path = [start];
    seen[start] = true;
    const shape: Puzzle = {
      cols,
      rows,
      holes: new Array<boolean>(cells).fill(false),
      solution: [],
    };
    for (;;) {
      const last = path[path.length - 1]!;
      const options = neighbours(shape, last).filter((c) => !seen[c]);
      if (!options.length) break;
      const scored = options.map((c) => ({
        c,
        score:
          neighbours(shape, c).filter((n) => !seen[n]).length +
          rng.next() * 1.6,
      }));
      scored.sort((a, b) => a.score - b.score);
      const next = scored[0]!.c;
      seen[next] = true;
      path.push(next);
    }
    if (path.length > best.length) best = path;
    const holes = cells - path.length;
    // A few holes make interesting shapes; too many make it trivial.
    const wantHoles = level <= 1 ? 0 : attempt < 150 ? 1 : 0;
    if (holes <= maxHoles && holes >= Math.min(wantHoles, maxHoles)) {
      best = path;
      break;
    }
  }
  const holes = new Array<boolean>(cells).fill(true);
  for (const c of best) holes[c] = false;
  return { cols, rows, holes, solution: best };
}

export function createGame(
  options: { seed?: number; tall?: boolean } = {},
): Game {
  const rng = createRandom(options.seed ?? Date.now());
  const tall = options.tall ?? false;
  return {
    rng,
    tall,
    level: 1,
    puzzle: generate(1, rng, tall),
    path: [],
    time: CONSTELLATION.START_TIME,
    elapsed: 0,
    levelStart: 0,
    fumbles: 0,
    breakLeft: 0,
    warned: false,
    stats: { score: 0, solved: 0, clean: 0, stars: 0, cleared: [] },
    over: false,
  };
}

function playable(game: Game): boolean {
  return !game.over && game.breakLeft <= 0;
}

/**
 * The finger came down on a cell. On the end of the line it carries on from there; on the
 * line it cuts the line back to that star; anywhere else it starts a new line.
 */
export function press(game: Game, cell: number): ConstellationEvent[] {
  if (!playable(game) || game.puzzle.holes[cell] !== false) return [];
  const at = game.path.indexOf(cell);
  if (at === game.path.length - 1 && at >= 0) return [];
  if (at >= 0) {
    game.path.length = at + 1;
    game.fumbles++;
    return [{ type: "undo", cell }];
  }
  if (game.path.length > 0) game.fumbles++;
  game.path = [cell];
  return [{ type: "start", cell }];
}

/**
 * The finger moved onto a cell. Onto the star before the end, the line steps back; onto a free
 * neighbouring star, the line grows. Finishing the line solves the puzzle.
 */
export function drag(game: Game, cell: number): ConstellationEvent[] {
  if (!playable(game) || game.path.length === 0) return [];
  const { puzzle, path } = game;
  const last = path[path.length - 1]!;
  if (cell === last) return [];
  if (path.length >= 2 && cell === path[path.length - 2]) {
    path.pop();
    game.fumbles++;
    return [{ type: "undo", cell: last }];
  }
  if (puzzle.holes[cell] !== false || path.includes(cell)) return [];
  if (!neighbours(puzzle, last).includes(cell)) return [];
  path.push(cell);
  const events: ConstellationEvent[] = [
    { type: "link", cell, length: path.length },
  ];
  if (path.length === starCount(puzzle)) events.push(solve(game));
  return events;
}

function solve(game: Game): ConstellationEvent {
  const stars = starCount(game.puzzle);
  const seconds = game.elapsed - game.levelStart;
  const clean = game.fumbles === 0;
  const quick =
    1 + Math.max(0, CONSTELLATION.QUICK - seconds) / CONSTELLATION.QUICK;
  const points = Math.round(
    stars *
      CONSTELLATION.POINTS_PER_STAR *
      quick *
      (clean ? 1 + CONSTELLATION.CLEAN_BONUS : 1),
  );
  const bonusTime =
    CONSTELLATION.TIME_BASE + stars * CONSTELLATION.TIME_PER_STAR;
  game.time = Math.min(CONSTELLATION.MAX_TIME, game.time + bonusTime);
  game.stats.score += points;
  game.stats.solved++;
  game.stats.stars += stars;
  if (clean) game.stats.clean++;
  game.stats.cleared.push({ level: game.level, seconds, clean });
  game.breakLeft = CONSTELLATION.BREAK;
  if (game.time > 10) game.warned = false;
  return {
    type: "solve",
    level: game.level,
    points,
    bonusTime,
    seconds,
    clean,
    stars: starsFor(seconds, game.level),
  };
}

export function step(game: Game, dt: number): ConstellationEvent[] {
  if (game.over) return [];
  const events: ConstellationEvent[] = [];
  if (game.breakLeft > 0) {
    // The clock stops while the finished constellation shines.
    game.breakLeft -= dt;
    if (game.breakLeft <= 0) {
      game.breakLeft = 0;
      game.level++;
      game.puzzle = generate(game.level, game.rng, game.tall);
      game.path = [];
      game.fumbles = 0;
      game.levelStart = game.elapsed;
      events.push({ type: "next", level: game.level });
    }
    return events;
  }
  game.elapsed += dt;
  game.time -= dt;
  if (game.time <= 10 && !game.warned) {
    game.warned = true;
    events.push({ type: "warning" });
  }
  if (game.time <= 0) {
    game.time = 0;
    game.over = true;
    events.push({ type: "over", stats: game.stats });
  }
  return events;
}
