/**
 * Stitch: beads sit on a square of cloth. Drag a thread through touching beads of one colour, up,
 * down or sideways, and let go to sew them off. Bring the thread back round to a bead already on
 * it to close a loop, and every bead of that colour comes off the cloth.
 *
 * The twists:
 * - A thread of six or more leaves a needle on its last bead. Sew a needle off and its whole row
 *   comes off with it.
 * - Tears sit under beads. Sewing a bead off a tear mends one layer of it.
 * - Buttons take up a cell and can't be threaded. Sewing a bead off beside a button loosens it;
 *   a big button needs loosening twice.
 *
 * A level asks for beads of particular colours, tears mended and buttons cleared, within its
 * moves. Moves return a script of steps, each with the cloth as it stands after it, so an app just
 * animates from one snapshot to the next.
 */

export type Rng = () => number;

/** A seeded random source (mulberry32). */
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

export const STITCH = {
  /** Colours of bead the game knows; a level uses the first few. */
  KINDS: 6,
  /** Beads in a thread that leave a needle behind. */
  NEEDLE_AT: 6,
  POINTS_BEAD: 10,
  POINTS_LOOP: 150,
  POINTS_TEAR: 30,
  POINTS_BUTTON: 60,
  POINTS_SPARE_MOVE: 120,
} as const;

export interface Tile {
  id: number;
  /** The bead's colour, or -1 for a button. */
  kind: number;
  /** A needle through the bead: sewing it off takes its whole row. */
  needle?: boolean;
  /** A button and how many loosenings it still needs. */
  button?: number;
}

export interface Cloth {
  cols: number;
  rows: number;
  tiles: Tile[];
  /** Layers of tear under each cell, 0 to 2. */
  tears: number[];
}

export interface LevelSpec {
  level: number;
  cols: number;
  rows: number;
  /** One letter per cell: "." whole, "t" a tear, "T" a deep tear, "b" a button, "B" a big one. */
  layout: string[];
  kinds: number;
  /** Beads of each colour to sew off. */
  orders: number[];
  moves: number;
}

export interface StitchState extends Cloth {
  spec: LevelSpec;
  movesLeft: number;
  score: number;
  nextId: number;
  sewn: number[];
  buttonsCleared: number;
  result: "won" | "lost" | null;
  spare: number;
  /** For feats: loops closed, the longest thread, and needles used. */
  loops: number;
  longest: number;
  needles: number;
}

export type Step =
  | { type: "thread"; path: number[]; loop: boolean }
  | {
      type: "sew";
      cells: number[];
      /** Needles that went, where they were. */
      needles: number[];
      /** The bead that kept a new needle, if any. */
      made: number | null;
      tears: number[];
      /** Buttons loosened, and the ones that came off. */
      loosened: number[];
      cleared: number[];
      points: number;
      loop: boolean;
    }
  | { type: "fall"; drops: Record<number, number> }
  | { type: "shuffle" }
  | { type: "end"; result: "won" | "lost" };

export interface Frame {
  step: Step;
  tiles: Tile[];
  tears: number[];
  sewn: number[];
  score: number;
  movesLeft: number;
}

// ---------------------------------------------------------------------------------------------
// Levels

/** Cloths by number, each used for a stretch of levels. */
const CLOTHS: string[][] = [
  // 0: a plain square.
  ["......", "......", "......", "......", "......", "......"],
  // 1: a tear across the middle.
  [".......", ".......", ".......", "ttttttt", ".......", ".......", "......."],
  // 2: buttons in the corners.
  ["b.....b", ".......", ".......", ".......", ".......", ".......", "b.....b"],
  // 3: a torn diamond.
  [".......", "...t...", "..ttt..", ".ttTtt.", "..ttt..", "...t...", "......."],
  // 4: a row of buttons.
  [".......", ".......", ".......", ".b.b.b.", ".......", ".......", "......."],
  // 5: torn edges.
  ["ttttttt", "t.....t", "t.....t", "t.....t", "t.....t", "t.....t", "ttttttt"],
  // 6: a big button in the middle.
  [".......", ".......", ".......", "...B...", ".......", ".......", "......."],
  // 7: patches and buttons.
  ["tt...tt", "tt...tt", "...b...", "..b.b..", "...b...", "tt...tt", "tt...tt"],
  // 8: a tall cloth with deep tears.
  [
    "......",
    ".TTTT.",
    "......",
    "......",
    ".TTTT.",
    "......",
    "......",
    "......",
  ],
  // 9: everything.
  ["B.....B", ".ttttt.", ".t...t.", ".t.b.t.", ".t...t.", ".ttttt.", "B.....B"],
];

/** [cloth, colours, orders as colour:count] for levels 1 to 20; 21 to 40 repeat them harder. */
const PLAN: Array<[number, number, Array<[number, number]>]> = [
  [0, 4, [[0, 15]]],
  [
    0,
    4,
    [
      [1, 15],
      [2, 15],
    ],
  ],
  [1, 4, [[3, 10]]],
  [0, 4, [[3, 25]]],
  [2, 4, []],
  [1, 4, [[0, 20]]],
  [3, 4, []],
  [
    0,
    4,
    [
      [2, 20],
      [1, 20],
    ],
  ],
  [4, 4, [[2, 15]]],
  [5, 4, []],
  [2, 4, [[2, 20]]],
  [6, 4, [[0, 15]]],
  [3, 4, [[0, 15]]],
  [7, 4, [[3, 15]]],
  [
    0,
    4,
    [
      [0, 15],
      [2, 15],
      [3, 15],
    ],
  ],
  [5, 4, [[3, 15]]],
  [8, 4, []],
  [6, 4, [[1, 20]]],
  [7, 4, [[1, 15]]],
  [9, 4, [[0, 15]]],
];

export const LEVEL_COUNT = 40;

/**
 * Moves per level, tuned with the greedy test player (bot.ts), which sees every thread at once:
 * about 1.8 times the moves it needs on the first half, 1.5 times on the second.
 */
const MOVES = [
  24, 27, 15, 33, 13, 26, 22, 36, 17, 30, 20, 15, 20, 26, 33, 20, 22, 24, 26,
  35, 20, 30, 15, 42, 14, 32, 18, 36, 26, 38, 23, 18, 23, 29, 33, 33, 15, 29,
  42, 24,
];

/** The spec of a level, 1-based. */
export function levelSpec(level: number): LevelSpec {
  const n = Math.max(1, Math.min(LEVEL_COUNT, Math.floor(level)));
  const [cloth, kinds, orderList] = PLAN[(n - 1) % PLAN.length]!;
  const hard = n > PLAN.length;
  let layout = CLOTHS[cloth]!;
  if (hard)
    layout = layout.map((row) => row.replace(/t/g, "T").replace(/b/g, "B"));
  const orders = Array.from({ length: STITCH.KINDS }, () => 0);
  for (const [kind, count] of orderList)
    orders[kind] = hard ? Math.round((count * 1.3) / 5) * 5 : count;
  return {
    level: n,
    cols: layout[0]!.length,
    rows: layout.length,
    layout,
    kinds,
    orders,
    moves: MOVES[n - 1]!,
  };
}

// ---------------------------------------------------------------------------------------------
// Setting up

export function createGame(spec: LevelSpec, rng: Rng): StitchState {
  const letters = spec.layout.join("").split("");
  const state: StitchState = {
    spec,
    cols: spec.cols,
    rows: spec.rows,
    tiles: [],
    tears: letters.map((c) => (c === "T" ? 2 : c === "t" ? 1 : 0)),
    movesLeft: spec.moves,
    score: 0,
    nextId: 1,
    sewn: Array.from({ length: STITCH.KINDS }, () => 0),
    buttonsCleared: 0,
    result: null,
    spare: 0,
    loops: 0,
    longest: 0,
    needles: 0,
  };
  state.tiles = letters.map((c) =>
    c === "b" || c === "B"
      ? { id: state.nextId++, kind: -1, button: c === "B" ? 2 : 1 }
      : bead(state, rng),
  );
  if (!hasMove(state)) shuffle(state, rng);
  return state;
}

function bead(state: StitchState, rng: Rng): Tile {
  return {
    id: state.nextId++,
    kind: Math.floor(rng() * state.spec.kinds),
  };
}

// ---------------------------------------------------------------------------------------------
// Threads

export function isBead(t: Tile | null | undefined): t is Tile {
  return !!t && t.kind >= 0 && !t.button;
}

/** The cells up, down, left and right of a cell. */
export function around(
  cloth: Pick<Cloth, "cols" | "rows">,
  cell: number,
): number[] {
  const { cols, rows } = cloth;
  const r = Math.floor(cell / cols);
  const c = cell % cols;
  const out: number[] = [];
  if (r > 0) out.push(cell - cols);
  if (r < rows - 1) out.push(cell + cols);
  if (c > 0) out.push(cell - 1);
  if (c < cols - 1) out.push(cell + 1);
  return out;
}

export function touching(
  cloth: Pick<Cloth, "cols" | "rows">,
  a: number,
  b: number,
): boolean {
  return around(cloth, a).includes(b);
}

/**
 * Whether a thread can go on to a cell: the next bead along, of the same colour, not already on
 * it unless it closes a loop. Returns "loop" when it closes one.
 */
export function canGo(
  state: Cloth,
  path: number[],
  cell: number,
): "yes" | "loop" | "no" {
  const t = state.tiles[cell];
  if (!isBead(t)) return "no";
  if (!path.length) return "yes";
  const last = path[path.length - 1]!;
  if (isLoop(path)) return "no";
  if (t.kind !== state.tiles[path[0]!]!.kind) return "no";
  if (!touching(state, last, cell)) return "no";
  const at = path.indexOf(cell);
  if (at === -1) return "yes";
  // Going back over the last step isn't a loop; closing round on an earlier bead is.
  if (at === path.length - 2) return "no";
  return path.length - at >= 3 ? "loop" : "no";
}

/** A thread that ends on a bead it already went through. */
export function isLoop(path: number[]): boolean {
  return (
    path.length >= 5 && path.indexOf(path[path.length - 1]!) < path.length - 1
  );
}

/** Whether a whole thread is one a player could sew. */
export function isThread(state: Cloth, path: number[]): boolean {
  if (path.length < 2) return false;
  for (let i = 0; i < path.length; i++) {
    const ok = canGo(state, path.slice(0, i), path[i]!);
    if (ok === "no") return false;
    if (ok === "loop" && i !== path.length - 1) return false;
  }
  return true;
}

/** The beads a thread would sew off: the beads on it, or every bead of its colour for a loop. */
export function threadCells(state: Cloth, path: number[]): number[] {
  if (!isLoop(path)) return [...new Set(path)];
  const kind = state.tiles[path[0]!]!.kind;
  return state.tiles.flatMap((t, i) =>
    isBead(t) && t.kind === kind ? [i] : [],
  );
}

export function hasMove(state: Cloth): boolean {
  return state.tiles.some(
    (t, i) =>
      isBead(t) &&
      around(state, i).some(
        (j) => isBead(state.tiles[j]) && state.tiles[j]!.kind === t.kind,
      ),
  );
}

/** Every square of four beads of one colour, as a loop round it. */
export function squareLoops(state: Cloth): number[][] {
  const { cols, rows, tiles } = state;
  const out: number[][] = [];
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const cells = [a, a + 1, a + cols + 1, a + cols];
      const k = tiles[a];
      if (cells.every((i) => isBead(tiles[i]) && tiles[i]!.kind === k!.kind))
        out.push([...cells, a]);
    }
  return out;
}

/** The longest thread from a bead it can find, looking a bounded way. */
export function longestFrom(
  state: Cloth,
  start: number,
  budget = 400,
): number[] {
  let best: number[] = [start];
  let left = budget;
  const walk = (path: number[]) => {
    if (left-- <= 0) return;
    if (path.length > best.length) best = [...path];
    for (const j of around(state, path[path.length - 1]!)) {
      if (canGo(state, path, j) !== "yes") continue;
      path.push(j);
      walk(path);
      path.pop();
    }
  };
  walk([start]);
  return best;
}

/** A thread to suggest: a loop if there is one, otherwise the longest thread about. */
export function suggestThread(state: Cloth): number[] | null {
  const loop = squareLoops(state)[0];
  if (loop) return loop;
  let best: number[] | null = null;
  const seen = new Set<number>();
  state.tiles.forEach((t, i) => {
    if (!isBead(t) || seen.has(i)) return;
    const path = longestFrom(state, i, 150);
    for (const j of path) seen.add(j);
    if (path.length >= 2 && (!best || path.length > best.length)) best = path;
  });
  return best;
}

// ---------------------------------------------------------------------------------------------
// Goals

export interface GoalsLeft {
  orders: number[];
  tears: number;
  buttons: number;
}

export function goalsLeft(
  state: Pick<StitchState, "spec" | "sewn" | "tears" | "tiles">,
): GoalsLeft {
  return {
    orders: state.spec.orders.map((n, k) =>
      Math.max(0, n - (state.sewn[k] ?? 0)),
    ),
    tears: state.tears.reduce((a, b) => a + b, 0),
    buttons: state.tiles.reduce((a, t) => a + (t?.button ?? 0), 0),
  };
}

export function workLeft(state: StitchState): number {
  const left = goalsLeft(state);
  return (
    left.orders.reduce((a, b) => a + b, 0) + left.tears * 3 + left.buttons * 5
  );
}

// ---------------------------------------------------------------------------------------------
// Sewing a thread

function frameOf(state: StitchState, step: Step): Frame {
  return {
    step,
    tiles: state.tiles.map((t) => ({ ...t })),
    tears: [...state.tears],
    sewn: [...state.sewn],
    score: state.score,
    movesLeft: state.movesLeft,
  };
}

/**
 * Sews a thread off and plays out what follows. An empty list means the thread wasn't one a
 * player could sew, and nothing changed.
 */
export function stitch(state: StitchState, path: number[], rng: Rng): Frame[] {
  if (state.result || !isThread(state, path)) return [];
  const loop = isLoop(path);
  state.movesLeft--;
  const frames: Frame[] = [frameOf(state, { type: "thread", path, loop })];
  frames.push(sew(state, path, loop));
  frames.push(fall(state, rng));
  frames.push(...endOfMove(state, rng));
  return frames;
}

function sew(state: StitchState, path: number[], loop: boolean): Frame {
  const { cols } = state;
  const gone = new Set(threadCells(state, path));
  const unique = new Set(path).size;
  state.longest = Math.max(state.longest, unique);
  if (loop) state.loops++;
  // A long thread leaves a needle on its last bead, which stays on the cloth.
  const last = path[path.length - 1]!;
  const made =
    !loop && unique >= STITCH.NEEDLE_AT && !state.tiles[last]!.needle
      ? last
      : null;
  // Needles take their row, and can set off others.
  const needles: number[] = [];
  const queue = [...gone];
  const seen = new Set<number>();
  while (queue.length) {
    const i = queue.pop()!;
    if (seen.has(i)) continue;
    seen.add(i);
    const t = state.tiles[i]!;
    if (!t.needle || i === made) continue;
    needles.push(i);
    state.needles++;
    const r = Math.floor(i / cols);
    for (let c = 0; c < cols; c++) {
      const j = r * cols + c;
      if (isBead(state.tiles[j]) && !gone.has(j)) {
        gone.add(j);
        queue.push(j);
      }
    }
  }

  const tears: number[] = [];
  let points = 0;
  for (const i of gone) {
    const t = state.tiles[i]!;
    if (state.tears[i]! > 0) {
      state.tears[i]!--;
      tears.push(i);
      points += STITCH.POINTS_TEAR;
    }
    state.sewn[t.kind] = (state.sewn[t.kind] ?? 0) + 1;
    points += STITCH.POINTS_BEAD;
  }
  // Each button beside the sewing loosens once.
  const loosened: number[] = [];
  const cleared: number[] = [];
  const near = new Set([...gone].flatMap((i) => around(state, i)));
  for (const j of near) {
    const t = state.tiles[j]!;
    if (!t.button || gone.has(j)) continue;
    t.button--;
    loosened.push(j);
    points += STITCH.POINTS_BUTTON;
    if (t.button === 0) {
      cleared.push(j);
      state.buttonsCleared++;
    }
  }
  if (loop) points += STITCH.POINTS_LOOP;
  points += needles.length * STITCH.POINTS_LOOP;
  // Longer threads score more for each bead.
  points = Math.round(points * (1 + Math.max(0, unique - 3) * 0.1));
  state.score += points;
  const tiles = state.tiles as Array<Tile | null>;
  for (const i of gone) {
    if (i === made)
      tiles[i] = { id: state.nextId++, kind: tiles[i]!.kind, needle: true };
    else tiles[i] = null;
  }
  for (const j of cleared) tiles[j] = null;
  return frameOf(state, {
    type: "sew",
    cells: [...gone].filter((i) => i !== made),
    needles,
    made,
    tears,
    loosened,
    cleared,
    points,
    loop,
  });
}

/** Beads and buttons drop into the gaps and new beads come in from the top. */
function fall(state: StitchState, rng: Rng): Frame {
  const { cols, rows } = state;
  const tiles = state.tiles as Array<Tile | null>;
  const drops: Record<number, number> = {};
  for (let c = 0; c < cols; c++) {
    let write = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      const t = tiles[r * cols + c];
      if (!t) continue;
      if (write !== r) {
        tiles[write * cols + c] = t;
        tiles[r * cols + c] = null;
        drops[t.id] = write - r;
      }
      write--;
    }
    const empty = write + 1;
    for (let r = write; r >= 0; r--) {
      const t = bead(state, rng);
      tiles[r * cols + c] = t;
      drops[t.id] = empty;
    }
  }
  return frameOf(state, { type: "fall", drops });
}

export function isWon(state: StitchState): boolean {
  const left = goalsLeft(state);
  return (
    left.orders.every((n) => n === 0) && left.tears === 0 && left.buttons === 0
  );
}

function endOfMove(state: StitchState, rng: Rng): Frame[] {
  if (isWon(state)) {
    state.result = "won";
    state.spare = state.movesLeft;
    state.score += state.movesLeft * STITCH.POINTS_SPARE_MOVE;
    return [frameOf(state, { type: "end", result: "won" })];
  }
  if (state.movesLeft <= 0) {
    state.result = "lost";
    return [frameOf(state, { type: "end", result: "lost" })];
  }
  if (!hasMove(state)) {
    shuffle(state, rng);
    return [frameOf(state, { type: "shuffle" })];
  }
  return [];
}

/** Deals the beads out again, leaving buttons where they are. */
export function shuffle(state: StitchState, rng: Rng): void {
  const spots = state.tiles.flatMap((t, i) => (isBead(t) ? [i] : []));
  for (let tries = 0; tries < 60; tries++) {
    const pool = spots.map((i) => state.tiles[i]!);
    for (let k = pool.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [pool[k], pool[j]] = [pool[j]!, pool[k]!];
    }
    spots.forEach((i, k) => (state.tiles[i] = pool[k]!));
    if (hasMove(state)) return;
  }
  // A cloth that won't deal out well gets fresh beads.
  for (const i of spots) state.tiles[i] = bead(state, rng);
  if (!hasMove(state)) shuffle(state, rng);
}

/** Three stars for a quarter of the moves to spare, two for a tenth. */
export function starsFor(spec: LevelSpec, spare: number): 1 | 2 | 3 {
  if (spare >= spec.moves * 0.25) return 3;
  if (spare >= spec.moves * 0.1) return 2;
  return 1;
}
