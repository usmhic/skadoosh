/**
 * Sushi Slide: plates ride a looping belt. Drag a whole row sideways or a whole column up or down,
 * and the plate pushed off one end comes back on at the other. Line up three or more of a kind to
 * serve them. A slide that serves nothing springs back and costs no move.
 *
 * The twists:
 * - Four in a line leaves a dab of wasabi on a plate: serve that plate and the eight around it go
 *   with it. Five in a line leaves a gold plate: serve it and every plate of its kind goes too.
 * - Chopsticks pin a plate to the belt. A pinned plate locks its row and its column, so nothing
 *   there slides until the pinned plate is served by a line made from the other way.
 * - Soy spills sit under plates. Serving a plate wipes one layer from the spill under it.
 *
 * A level asks for orders of particular kinds, spills wiped and pins freed, within its moves.
 * Moves return a script of steps, each with the board as it stands after it, so an app just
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

export const SUSHI = {
  /** Kinds of plate the game knows; a level uses the first few. */
  KINDS: 6,
  POINTS_PLATE: 20,
  POINTS_POWER: 60,
  POINTS_SPILL: 30,
  POINTS_PIN: 80,
  POINTS_SPARE_MOVE: 120,
} as const;

/** A dab of wasabi (serves the 3x3 round it), or a gold plate (serves its whole kind). */
export type Power = "wasabi" | "gold";

export interface Tile {
  id: number;
  kind: number;
  power?: Power;
  /** Held by chopsticks: its row and column can't slide. */
  pinned?: boolean;
}

export type Axis = "row" | "col";

export interface Slide {
  axis: Axis;
  /** Which row or column. */
  index: number;
  /** How many cells along: right or down is positive. */
  by: number;
}

export interface Board {
  cols: number;
  rows: number;
  tiles: Tile[];
  /** Layers of soy spill under each cell, 0 to 2. */
  spills: number[];
}

export interface LevelSpec {
  level: number;
  cols: number;
  rows: number;
  /** One letter per cell: "." clean, "s" a spill, "S" a thick spill, "p" a pinned plate. */
  layout: string[];
  kinds: number;
  /** Plates of each kind to serve. */
  orders: number[];
  moves: number;
}

export interface SushiState extends Board {
  spec: LevelSpec;
  movesLeft: number;
  score: number;
  nextId: number;
  served: number[];
  pinsFreed: number;
  result: "won" | "lost" | null;
  spare: number;
  /** Best cascade in this level, powers set off, and the longest line, for feats. */
  bestCombo: number;
  powersUsed: number;
  longest: number;
}

export type Step =
  | { type: "slide"; slide: Slide }
  | {
      type: "serve";
      cells: number[];
      /** Powers that went off, where they were. */
      fired: Array<{ cell: number; power: Power }>;
      /** Powers left behind by long lines. */
      made: Array<{ cell: number; power: Power }>;
      spills: number[];
      pins: number[];
      points: number;
      wave: number;
    }
  | { type: "fall"; drops: Record<number, number> }
  | { type: "shuffle" }
  | { type: "end"; result: "won" | "lost" };

export interface Frame {
  step: Step;
  tiles: Tile[];
  spills: number[];
  served: number[];
  pinsFreed: number;
  score: number;
  movesLeft: number;
}

// ---------------------------------------------------------------------------------------------
// Levels

/** Boards by letter, each used for a stretch of levels. */
const BOARDS: string[][] = [
  // 1: a plain belt.
  ["......", "......", "......", "......", "......", "......"],
  // 2: a spill down the middle.
  [".......", "...s...", "...s...", "..sss..", "...s...", "...s...", "......."],
  // 3: two pins.
  [".......", ".p.....", ".......", ".......", ".......", ".....p.", "......."],
  // 4: spilt corners.
  ["ss...ss", "s.....s", ".......", ".......", ".......", "s.....s", "ss...ss"],
  // 5: a thick spill and a pin.
  [".......", ".......", "..SSS..", "..SpS..", "..SSS..", ".......", "......."],
  // 6: a tall belt with stripes.
  [
    "......",
    "ssssss",
    "......",
    "......",
    "ssssss",
    "......",
    "......",
    "......",
  ],
  // 7: pins on the diagonal.
  ["p......", ".......", "..p....", ".......", "....p..", ".......", "......p"],
  // 8: a spilt ring.
  [".......", ".sssss.", ".s...s.", ".s...s.", ".s...s.", ".sssss.", "......."],
  // 9: a checkered spill with pins.
  ["s.s.s.s", ".......", "s.sps.s", ".......", "s.s.s.s", ".......", "s.sps.s"],
  // 10: thick everywhere.
  ["SSSSSSS", "S.....S", "S.....S", "S..p..S", "S.....S", "S.....S", "SSSSSSS"],
];

/** [board, kinds, orders as kind:count] for levels 1 to 20; 21 to 40 repeat them harder. */
const PLAN: Array<[number, number, Array<[number, number]>]> = [
  [0, 4, [[0, 25]]],
  [
    0,
    4,
    [
      [1, 25],
      [2, 25],
    ],
  ],
  [1, 4, [[3, 15]]],
  [0, 5, [[3, 30]]],
  [2, 5, []],
  [1, 5, [[0, 25]]],
  [3, 5, []],
  [
    0,
    5,
    [
      [4, 35],
      [1, 35],
    ],
  ],
  [4, 5, [[2, 20]]],
  [5, 5, []],
  [2, 5, [[2, 30]]],
  [6, 5, []],
  [3, 5, [[0, 30]]],
  [7, 5, [[3, 20]]],
  [
    0,
    5,
    [
      [0, 30],
      [2, 30],
      [4, 30],
    ],
  ],
  [5, 5, [[3, 30]]],
  [8, 5, []],
  [6, 5, [[1, 30]]],
  [7, 5, [[4, 30]]],
  [9, 5, [[0, 20]]],
];

export const LEVEL_COUNT = 40;

/**
 * Moves per level, tuned with the greedy test player (bot.ts), which sees every slide at once:
 * about 1.8 times the moves it needs on the first half, 1.5 times on the second.
 */
const MOVES = [
  11, 13, 8, 29, 6, 17, 18, 31, 15, 15, 20, 15, 18, 15, 27, 20, 24, 20, 17, 33,
  11, 14, 8, 38, 9, 17, 26, 35, 14, 18, 23, 11, 29, 17, 29, 23, 24, 24, 21, 30,
];

/** The spec of a level, 1-based. */
export function levelSpec(level: number): LevelSpec {
  const n = Math.max(1, Math.min(LEVEL_COUNT, Math.floor(level)));
  const [board, kinds, orderList] = PLAN[(n - 1) % PLAN.length]!;
  const hard = n > PLAN.length;
  let layout = BOARDS[board]!;
  if (hard) layout = layout.map((row) => row.replace(/s/g, "S"));
  const orders = Array.from({ length: SUSHI.KINDS }, () => 0);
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

export function createGame(spec: LevelSpec, rng: Rng): SushiState {
  const letters = spec.layout.join("").split("");
  const state: SushiState = {
    spec,
    cols: spec.cols,
    rows: spec.rows,
    tiles: [],
    spills: letters.map((c) => (c === "S" ? 2 : c === "s" ? 1 : 0)),
    movesLeft: spec.moves,
    score: 0,
    nextId: 1,
    served: Array.from({ length: SUSHI.KINDS }, () => 0),
    pinsFreed: 0,
    result: null,
    spare: 0,
    bestCombo: 0,
    powersUsed: 0,
    longest: 0,
  };
  fillFresh(state, rng);
  letters.forEach((c, i) => {
    if (c === "p") state.tiles[i]!.pinned = true;
  });
  if (!hasMove(state)) shuffle(state, rng);
  return state;
}

function fresh(state: SushiState, rng: Rng, banned?: Set<number>): Tile {
  const options = Array.from({ length: state.spec.kinds }, (_, k) => k).filter(
    (k) => !banned?.has(k),
  );
  const pool = options.length ? options : [0];
  return {
    id: state.nextId++,
    kind: pool[Math.floor(rng() * pool.length)]!,
  };
}

/** Fills the board with no ready-made line. */
function fillFresh(state: SushiState, rng: Rng): void {
  const { cols } = state;
  state.tiles = [];
  for (let i = 0; i < cols * state.rows; i++) {
    const banned = new Set<number>();
    const k = (j: number) => state.tiles[j]?.kind;
    if (i % cols >= 2 && k(i - 1) === k(i - 2)) banned.add(k(i - 1)!);
    if (i >= 2 * cols && k(i - cols) === k(i - 2 * cols))
      banned.add(k(i - cols)!);
    state.tiles.push(fresh(state, rng, banned));
  }
}

// ---------------------------------------------------------------------------------------------
// Lines and slides

/** The cells of a row or a column, in order along it. */
export function lineCells(
  state: Pick<Board, "cols" | "rows">,
  axis: Axis,
  index: number,
): number[] {
  const { cols, rows } = state;
  return axis === "row"
    ? Array.from({ length: cols }, (_, c) => index * cols + c)
    : Array.from({ length: rows }, (_, r) => r * cols + index);
}

/** A row or column with a pinned plate in it can't slide. */
export function isLocked(state: Board, axis: Axis, index: number): boolean {
  return lineCells(state, axis, index).some((i) => state.tiles[i]?.pinned);
}

/** The board with one line slid round, without changing the state. */
export function slid(state: Board, slide: Slide): Tile[] {
  const cells = lineCells(state, slide.axis, slide.index);
  const n = cells.length;
  const by = ((slide.by % n) + n) % n;
  const tiles = [...state.tiles];
  cells.forEach((cell, k) => {
    tiles[cells[(k + by) % n]!] = state.tiles[cell]!;
  });
  return tiles;
}

/** Lines of three or more of a kind: each is the cells in it. */
export function findLines(board: Board): number[][] {
  const { cols, rows, tiles } = board;
  const lines: number[][] = [];
  const scan = (cells: number[]) => {
    let run: number[] = [];
    for (const i of cells) {
      if (run.length && tiles[run[0]!]!.kind === tiles[i]!.kind) run.push(i);
      else {
        if (run.length >= 3) lines.push(run);
        run = [i];
      }
    }
    if (run.length >= 3) lines.push(run);
  };
  for (let r = 0; r < rows; r++) scan(lineCells(board, "row", r));
  for (let c = 0; c < cols; c++) scan(lineCells(board, "col", c));
  return lines;
}

/** Every slide that serves something. */
export function goodSlides(state: SushiState): Slide[] {
  const out: Slide[] = [];
  for (const axis of ["row", "col"] as const) {
    const count = axis === "row" ? state.rows : state.cols;
    const length = axis === "row" ? state.cols : state.rows;
    for (let index = 0; index < count; index++) {
      if (isLocked(state, axis, index)) continue;
      for (let by = 1; by < length; by++) {
        const slide = { axis, index, by: by <= length / 2 ? by : by - length };
        if (findLines({ ...state, tiles: slid(state, slide) }).length)
          out.push(slide);
      }
    }
  }
  return out;
}

export function hasMove(state: SushiState): boolean {
  return goodSlides(state).length > 0;
}

/** A slide to suggest: the one that serves the most plates straight away. */
export function suggestSlide(state: SushiState): Slide | null {
  let best: Slide | null = null;
  let most = 0;
  for (const slide of goodSlides(state)) {
    const lines = findLines({ ...state, tiles: slid(state, slide) });
    const count = new Set(lines.flat()).size;
    if (count > most) {
      most = count;
      best = slide;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------------------------
// Goals

export interface GoalsLeft {
  orders: number[];
  spills: number;
  pins: number;
}

export function goalsLeft(
  state: Pick<SushiState, "spec" | "served" | "spills" | "tiles">,
): GoalsLeft {
  return {
    orders: state.spec.orders.map((n, k) =>
      Math.max(0, n - (state.served[k] ?? 0)),
    ),
    spills: state.spills.reduce((a, b) => a + b, 0),
    pins: state.tiles.filter((t) => t?.pinned).length,
  };
}

export function workLeft(state: SushiState): number {
  const left = goalsLeft(state);
  return (
    left.orders.reduce((a, b) => a + b, 0) + left.spills * 3 + left.pins * 8
  );
}

// ---------------------------------------------------------------------------------------------
// Playing a slide

function frameOf(state: SushiState, step: Step): Frame {
  return {
    step,
    tiles: state.tiles.map((t) => ({ ...t })),
    spills: [...state.spills],
    served: [...state.served],
    pinsFreed: state.pinsFreed,
    score: state.score,
    movesLeft: state.movesLeft,
  };
}

/**
 * Slides a line and plays out everything that follows. An empty list means the slide wasn't
 * allowed (a locked line, or nothing served), and nothing changed.
 */
export function slide(state: SushiState, move: Slide, rng: Rng): Frame[] {
  if (state.result || move.by === 0) return [];
  if (isLocked(state, move.axis, move.index)) return [];
  const after = slid(state, move);
  if (!findLines({ ...state, tiles: after }).length) return [];
  const moved = new Set(lineCells(state, move.axis, move.index));
  state.tiles = after;
  state.movesLeft--;
  const frames: Frame[] = [frameOf(state, { type: "slide", slide: move })];

  for (let wave = 1; wave < 40; wave++) {
    const lines = findLines(state);
    if (!lines.length) break;
    frames.push(serve(state, lines, wave, wave === 1 ? moved : new Set()));
    frames.push(fall(state, rng));
    state.bestCombo = Math.max(state.bestCombo, wave);
  }
  frames.push(...endOfMove(state, rng));
  return frames;
}

function serve(
  state: SushiState,
  lines: number[][],
  wave: number,
  moved: Set<number>,
): Frame {
  const { cols, rows } = state;
  const gone = new Set<number>();
  const made: Array<{ cell: number; power: Power }> = [];
  for (const line of lines) {
    state.longest = Math.max(state.longest, line.length);
    for (const i of line) gone.add(i);
  }
  // Long lines leave a power behind, on a cell that slid if one did.
  for (const line of lines) {
    if (line.length < 4) continue;
    const power: Power = line.length >= 5 ? "gold" : "wasabi";
    const spot =
      line.find((i) => moved.has(i) && !made.some((m) => m.cell === i)) ??
      line[Math.floor(line.length / 2)]!;
    if (made.some((m) => m.cell === spot)) continue;
    made.push({ cell: spot, power });
  }
  // Powers in the served cells go off, and can set off others.
  const fired: Array<{ cell: number; power: Power }> = [];
  const queue = [...gone];
  const seen = new Set<number>();
  while (queue.length) {
    const i = queue.pop()!;
    if (seen.has(i)) continue;
    seen.add(i);
    const t = state.tiles[i]!;
    if (!t.power || made.some((m) => m.cell === i && m.power === t.power))
      continue;
    fired.push({ cell: i, power: t.power });
    state.powersUsed++;
    const hit: number[] = [];
    if (t.power === "wasabi") {
      const r0 = Math.floor(i / cols);
      const c0 = i % cols;
      for (let r = r0 - 1; r <= r0 + 1; r++)
        for (let c = c0 - 1; c <= c0 + 1; c++)
          if (r >= 0 && r < rows && c >= 0 && c < cols) hit.push(r * cols + c);
    } else {
      state.tiles.forEach((o, j) => {
        if (o.kind === t.kind) hit.push(j);
      });
    }
    for (const j of hit) {
      gone.add(j);
      queue.push(j);
    }
  }

  const spills: number[] = [];
  const pins: number[] = [];
  let points = 0;
  for (const i of gone) {
    const t = state.tiles[i]!;
    const keep = made.find((m) => m.cell === i);
    if (state.spills[i]! > 0) {
      state.spills[i]!--;
      spills.push(i);
      points += SUSHI.POINTS_SPILL;
    }
    if (t.pinned) {
      pins.push(i);
      state.pinsFreed++;
      points += SUSHI.POINTS_PIN;
    }
    state.served[t.kind] = (state.served[t.kind] ?? 0) + 1;
    points += SUSHI.POINTS_PLATE;
    if (keep) {
      // The plate that made the line stays, now carrying its power.
      state.tiles[i] = { id: state.nextId++, kind: t.kind, power: keep.power };
      points += SUSHI.POINTS_POWER;
    }
  }
  points += fired.length * SUSHI.POINTS_POWER;
  points *= wave;
  state.score += points;
  const cells = [...gone].filter((i) => !made.some((m) => m.cell === i));
  for (const i of cells) (state.tiles as Array<Tile | null>)[i] = null;
  return frameOf(state, {
    type: "serve",
    cells,
    fired,
    made,
    spills,
    pins,
    points,
    wave,
  });
}

/** Plates drop into the gaps and new ones come in from the top. */
function fall(state: SushiState, rng: Rng): Frame {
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
      const t = fresh(state, rng);
      tiles[r * cols + c] = t;
      drops[t.id] = empty;
    }
  }
  return frameOf(state, { type: "fall", drops });
}

export function isWon(state: SushiState): boolean {
  const left = goalsLeft(state);
  return (
    left.orders.every((n) => n === 0) && left.spills === 0 && left.pins === 0
  );
}

function endOfMove(state: SushiState, rng: Rng): Frame[] {
  const out: Frame[] = [];
  if (isWon(state)) {
    state.result = "won";
    state.spare = state.movesLeft;
    state.score += state.movesLeft * SUSHI.POINTS_SPARE_MOVE;
    out.push(frameOf(state, { type: "end", result: "won" }));
    return out;
  }
  if (state.movesLeft <= 0) {
    state.result = "lost";
    out.push(frameOf(state, { type: "end", result: "lost" }));
    return out;
  }
  if (!hasMove(state)) {
    shuffle(state, rng);
    out.push(frameOf(state, { type: "shuffle" }));
  }
  return out;
}

/** Deals the free plates out again, keeping pinned plates where they are. */
export function shuffle(state: SushiState, rng: Rng): void {
  const free = state.tiles
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => !t.pinned);
  for (let tries = 0; tries < 60; tries++) {
    const pool = free.map(({ t }) => t);
    for (let k = pool.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [pool[k], pool[j]] = [pool[j]!, pool[k]!];
    }
    free.forEach(({ i }, k) => (state.tiles[i] = pool[k]!));
    if (!findLines(state).length && hasMove(state)) return;
  }
  // A board that won't deal out well gets fresh plates.
  const pinned = state.tiles.map((t) => (t.pinned ? t : null));
  fillFresh(state, rng);
  pinned.forEach((t, i) => {
    if (t) state.tiles[i] = t;
  });
}

/** Three stars for a quarter of the moves to spare, two for a tenth. */
export function starsFor(spec: LevelSpec, spare: number): 1 | 2 | 3 {
  if (spare >= spec.moves * 0.25) return 3;
  if (spare >= spec.moves * 0.1) return 2;
  return 1;
}
