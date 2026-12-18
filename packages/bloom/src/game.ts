/**
 * Bloom: a match-3 garden. Swap two neighbouring flowers to line up three or more of a kind;
 * every flower cleared waters the soil under it. A level is won when the whole bed is green,
 * within its moves.
 *
 * The twists:
 * - Roots: at the end of a move, dry soil hemmed in by green (on three sides, or on every side
 *   a corner has) turns green by itself, so a well-planned bed finishes its own corners.
 * - Weeds: a weed is pulled by a clear on it or right beside it, and then the soil still needs
 *   watering. A move that pulls no weed lets one weed spread to a neighbour.
 * - Four in a row makes a sprinkler that waters its whole line; an L or T makes a bee that
 *   waters the 3x3 around it; five in a row makes a rain cloud that, swapped with a flower,
 *   clears every flower of that kind.
 *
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

export const BLOOM = {
  /** Flower kinds the game knows; a level uses the first few. */
  KINDS: 6,
  POINTS_TILE: 10,
  POINTS_POWER: 40,
  POINTS_SOIL: 15,
  POINTS_SPARE_MOVE: 120,
} as const;

/** Sprinkler (waters its row or column), bee (waters 3x3), rain cloud (clears one kind). */
export type Power = "row" | "col" | "bee" | "rain";

export interface Tile {
  id: number;
  /** 0 to KINDS-1; -1 for a rain cloud, which has no kind. */
  kind: number;
  power?: Power;
}

export type Soil = "none" | "dry" | "green" | "weed";

export interface Board {
  cols: number;
  rows: number;
  tiles: Array<Tile | null>;
  soil: Soil[];
}

export interface LevelSpec {
  level: number;
  cols: number;
  rows: number;
  /** One letter per cell: "." none, "d" dry, "g" green, "w" weed. */
  layout: string[];
  kinds: number;
  moves: number;
}

export interface BloomState extends Board {
  spec: LevelSpec;
  movesLeft: number;
  score: number;
  nextId: number;
  /** Set once the bed is green (won) or the moves run out (lost). */
  result: "won" | "lost" | null;
  /** Moves left at the moment of winning, for the stars. */
  spare: number;
  /** Best cascade in this level, and powers set off, for feats. */
  bestCombo: number;
  powersUsed: number;
}

/** One beat of a move, with the board as it stands after it. */
export type Step =
  | { type: "swap"; a: number; b: number; back: boolean }
  | {
      type: "clear";
      /** Cells whose flowers went, with the powers that fired. */
      cells: number[];
      fired: Array<{ cell: number; power: Power }>;
      /** Powers made by this clear, left in place of a flower. */
      made: Array<{ cell: number; power: Power }>;
      combo: number;
      points: number;
    }
  | { type: "soil"; watered: number[]; pulled: number[] }
  | { type: "fall"; drops: Record<number, number> }
  | { type: "roots"; cells: number[] }
  | { type: "weeds"; from: number; to: number }
  | { type: "shuffle" }
  | { type: "shower"; cell: number; power: Power }
  | { type: "end"; result: "won" | "lost" };

export interface Frame {
  step: Step;
  tiles: Array<Tile | null>;
  soil: Soil[];
  score: number;
  movesLeft: number;
}

// ---------------------------------------------------------------------------------------------
// Levels

/**
 * The beds, hand-drawn. Later levels reuse them with more kinds of flower, weeds and tighter
 * moves, so each shape comes back as a harder version of itself.
 */
const BEDS: string[][] = [
  // 1: a small square with a dry heart, to learn the swap.
  ["gggggg", "gddddg", "gddddg", "gddddg", "gddddg", "gggggg"],
  // 2: the full patch.
  ["ddddddd", "ddddddd", "ddddddd", "ddddddd", "ddddddd", "ddddddd", "ddddddd"],
  // 3: two beds with a path between.
  ["ddd.ddd", "ddd.ddd", "ddd.ddd", "ddddddd", "ddd.ddd", "ddd.ddd", "ddd.ddd"],
  // 4: a diamond.
  [
    "...dd...",
    "..dddd..",
    ".dddddd.",
    "dddddddd",
    "dddddddd",
    ".dddddd.",
    "..dddd..",
    "...dd...",
  ],
  // 5: a ring round a pond.
  [
    "dddddddd",
    "dddddddd",
    "dddddddd",
    "ddd..ddd",
    "ddd..ddd",
    "dddddddd",
    "dddddddd",
    "dddddddd",
  ],
  // 6: rows of furrows.
  [
    "dddddddd",
    "gggggggg",
    "dddddddd",
    "gggggggg",
    "dddddddd",
    "gggggggg",
    "dddddddd",
    "gggggggg",
  ],
  // 7: a cross.
  [
    "..dddd..",
    "..dddd..",
    "dddddddd",
    "dddddddd",
    "dddddddd",
    "dddddddd",
    "..dddd..",
    "..dddd..",
  ],
  // 8: corners only, green in the middle.
  [
    "ddddgddd",
    "dddggddd",
    "ddgggddd",
    "gggggggg",
    "gggggggg",
    "dddgggdd",
    "dddggddd",
    "dddgdddd",
  ],
  // 9: the big bed.
  [
    "dddddddd",
    "dddddddd",
    "dddddddd",
    "dddddddd",
    "dddddddd",
    "dddddddd",
    "dddddddd",
    "dddddddd",
    "dddddddd",
  ],
  // 10: a heart.
  [
    ".dd..dd.",
    "dddddddd",
    "dddddddd",
    "dddddddd",
    ".dddddd.",
    "..dddd..",
    "...dd...",
  ],
];

/** Where weeds start on a bed, by level band; cells already dry get them. */
const WEED_SPOTS = [[], [3], [3, 60], [3, 31, 60]];

export const LEVEL_COUNT = 40;

/**
 * Moves per level. Tuned by playing each level many times with the greedy test player
 * (bot.ts): about 1.7 times the moves it needs at first, down to 1.3 times by level 31.
 */
const MOVES = [
  7, 16, 23, 18, 35, 12, 31, 24, 23, 24, 8, 25, 38, 20, 37, 13, 22, 28, 26, 25,
  8, 22, 39, 22, 29, 14, 24, 20, 21, 19, 9, 36, 43, 33, 47, 14, 44, 26, 38, 34,
];

/** The spec of a level, 1-based. */
export function levelSpec(level: number): LevelSpec {
  const n = Math.max(1, Math.min(LEVEL_COUNT, Math.floor(level)));
  const bed = BEDS[(n - 1) % BEDS.length]!;
  const round = Math.floor((n - 1) / BEDS.length); // 0 to 3
  const rows = bed.length;
  const cols = bed[0]!.length;
  const cells = bed.join("").split("");
  // Weeds from the second time round, on the first dry cells near their spots.
  const weeds = WEED_SPOTS[round] ?? [];
  for (const spot of weeds) {
    for (let k = 0; k < cells.length; k++) {
      const i = (spot + k * 7) % cells.length;
      if (cells[i] === "d") {
        cells[i] = "w";
        break;
      }
    }
  }
  const layout = Array.from({ length: rows }, (_, r) =>
    cells.slice(r * cols, (r + 1) * cols).join(""),
  );
  const kinds = n <= 3 ? 4 : n <= 14 ? 5 : n <= 30 ? 5 : 6;
  const moves = MOVES[n - 1]!;
  return { level: n, cols, rows, layout, kinds, moves };
}

// ---------------------------------------------------------------------------------------------
// Setting up

export function createGame(spec: LevelSpec, rng: Rng): BloomState {
  const soil: Soil[] = spec.layout
    .join("")
    .split("")
    .map((c) =>
      c === "." ? "none" : c === "g" ? "green" : c === "w" ? "weed" : "dry",
    );
  const state: BloomState = {
    spec,
    cols: spec.cols,
    rows: spec.rows,
    tiles: soil.map(() => null),
    soil,
    movesLeft: spec.moves,
    score: 0,
    nextId: 1,
    result: null,
    spare: 0,
    bestCombo: 0,
    powersUsed: 0,
  };
  fillFresh(state, rng);
  return state;
}

/** Fills every playable cell with no ready-made match, and makes sure a move exists. */
function fillFresh(state: BloomState, rng: Rng): void {
  for (let tries = 0; tries < 50; tries++) {
    for (let i = 0; i < state.tiles.length; i++) {
      if (state.soil[i] === "none") continue;
      const banned = new Set<number>();
      const { cols } = state;
      const k = (j: number) => state.tiles[j]?.kind;
      const c = i % cols;
      if (c >= 2 && k(i - 1) !== undefined && k(i - 1) === k(i - 2))
        banned.add(k(i - 1)!);
      if (
        i >= 2 * cols &&
        k(i - cols) !== undefined &&
        k(i - cols) === k(i - 2 * cols)
      )
        banned.add(k(i - cols)!);
      const options = Array.from(
        { length: state.spec.kinds },
        (_, n) => n,
      ).filter((n) => !banned.has(n));
      state.tiles[i] = {
        id: state.nextId++,
        kind: options[Math.floor(rng() * options.length)]!,
      };
    }
    if (findMove(state)) return;
  }
}

// ---------------------------------------------------------------------------------------------
// Geometry

export function isCell(state: Board, i: number): boolean {
  return i >= 0 && i < state.soil.length && state.soil[i] !== "none";
}

export function neighbours(state: Board, i: number): number[] {
  const { cols } = state;
  const c = i % cols;
  const out: number[] = [];
  if (c > 0) out.push(i - 1);
  if (c < cols - 1) out.push(i + 1);
  if (i - cols >= 0) out.push(i - cols);
  if (i + cols < state.soil.length) out.push(i + cols);
  return out.filter((j) => isCell(state, j));
}

export function adjacent(state: Board, a: number, b: number): boolean {
  return neighbours(state, a).includes(b);
}

// ---------------------------------------------------------------------------------------------
// Matches

interface Group {
  cells: number[];
  /** Longest straight run in the group, and its direction. */
  run: number;
  dir: "row" | "col";
  /** True when the group has runs both ways: an L or a T. */
  bent: boolean;
}

function matchable(t: Tile | null | undefined): t is Tile {
  return !!t && t.kind >= 0;
}

/** Every group of three or more in a line, joined where runs cross. */
export function findGroups(state: Board): Group[] {
  const { cols, rows, tiles } = state;
  const runs: Array<{ cells: number[]; dir: "row" | "col" }> = [];
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const t = tiles[r * cols + c];
      let end = c + 1;
      if (matchable(t))
        while (end < cols && tiles[r * cols + end]?.kind === t.kind) end++;
      if (matchable(t) && end - c >= 3)
        runs.push({
          cells: Array.from({ length: end - c }, (_, k) => r * cols + c + k),
          dir: "row",
        });
      c = end;
    }
  }
  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const t = tiles[r * cols + c];
      let end = r + 1;
      if (matchable(t))
        while (end < rows && tiles[end * cols + c]?.kind === t.kind) end++;
      if (matchable(t) && end - r >= 3)
        runs.push({
          cells: Array.from({ length: end - r }, (_, k) => (r + k) * cols + c),
          dir: "col",
        });
      r = end;
    }
  }
  // Join runs that share a cell.
  const groups: Group[] = [];
  const used = runs.map(() => false);
  for (let i = 0; i < runs.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const members = [runs[i]!];
    let grew = true;
    while (grew) {
      grew = false;
      for (let j = 0; j < runs.length; j++) {
        if (used[j]) continue;
        if (
          members.some((m) =>
            m.cells.some((cell) => runs[j]!.cells.includes(cell)),
          )
        ) {
          used[j] = true;
          members.push(runs[j]!);
          grew = true;
        }
      }
    }
    const longest = members.reduce((a, b) =>
      b.cells.length > a.cells.length ? b : a,
    );
    groups.push({
      cells: [...new Set(members.flatMap((m) => m.cells))],
      run: longest.cells.length,
      dir: longest.dir,
      bent:
        members.some((m) => m.dir === "row") &&
        members.some((m) => m.dir === "col"),
    });
  }
  return groups;
}

/** The power a group makes, if any. */
function powerOf(group: Group): Power | null {
  if (group.run >= 5) return "rain";
  if (group.bent) return "bee";
  if (group.run === 4) return group.dir;
  return null;
}

/** True when swapping a and b would do something. */
export function isGoodSwap(state: BloomState, a: number, b: number): boolean {
  if (!adjacent(state, a, b)) return false;
  const ta = state.tiles[a];
  const tb = state.tiles[b];
  if (!ta || !tb) return false;
  if (ta.power === "rain" || tb.power === "rain") return true;
  if (ta.power && tb.power) return true;
  state.tiles[a] = tb;
  state.tiles[b] = ta;
  const ok = findGroups(state).length > 0;
  state.tiles[a] = ta;
  state.tiles[b] = tb;
  return ok;
}

/** A move that works, for hints and for checking the board isn't stuck. */
export function findMove(state: BloomState): [number, number] | null {
  for (let i = 0; i < state.tiles.length; i++) {
    if (!isCell(state, i)) continue;
    for (const j of [i + 1, i + state.cols]) {
      if (j % state.cols === 0 && j === i + 1) continue;
      if (isCell(state, j) && isGoodSwap(state, i, j)) return [i, j];
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Moves

function frame(state: BloomState, step: Step): Frame {
  return {
    step,
    tiles: state.tiles.map((t) => (t ? { ...t } : null)),
    soil: [...state.soil],
    score: state.score,
    movesLeft: state.movesLeft,
  };
}

/** The cells a power reaches when it fires from `cell`. */
function reach(
  state: BloomState,
  cell: number,
  power: Power,
  rng: Rng,
  against?: number,
): number[] {
  const { cols, rows } = state;
  const r = Math.floor(cell / cols);
  const c = cell % cols;
  const out: number[] = [];
  if (power === "row") for (let x = 0; x < cols; x++) out.push(r * cols + x);
  else if (power === "col")
    for (let y = 0; y < rows; y++) out.push(y * cols + c);
  else if (power === "bee")
    for (let y = r - 1; y <= r + 1; y++)
      for (let x = c - 1; x <= c + 1; x++)
        if (y >= 0 && y < rows && x >= 0 && x < cols) out.push(y * cols + x);
        else {
          // A rain cloud set off by something else clears the commonest kind on the board.
          const kind = against ?? commonestKind(state, rng);
          state.tiles.forEach((t, i) => {
            if (t && t.kind === kind) out.push(i);
          });
        }
  return out.filter((i) => isCell(state, i));
}

function commonestKind(state: BloomState, rng: Rng): number {
  const counts = new Array<number>(BLOOM.KINDS).fill(0);
  for (const t of state.tiles) if (t && t.kind >= 0) counts[t.kind]!++;
  const best = Math.max(...counts);
  const ties = counts.flatMap((n, k) => (n === best ? [k] : []));
  return ties[Math.floor(rng() * ties.length)] ?? 0;
}

/**
 * Clears `start` cells, setting off any powers among them in a chain, waters the soil under
 * them, and leaves `made` powers in place. Pushes the clear and soil frames.
 */
function clearCells(
  state: BloomState,
  start: Iterable<number>,
  made: Array<{ cell: number; power: Power; kind: number }>,
  combo: number,
  frames: Frame[],
  rng: Rng,
  pulledAny: { value: boolean },
): void {
  const keep = new Set(made.map((m) => m.cell));
  const doomed = new Set<number>();
  const fired: Array<{ cell: number; power: Power }> = [];
  const queue = [...start];
  while (queue.length) {
    const i = queue.shift()!;
    if (doomed.has(i) || !isCell(state, i) || !state.tiles[i]) continue;
    doomed.add(i);
    const t = state.tiles[i]!;
    if (t.power && !keep.has(i)) {
      fired.push({ cell: i, power: t.power });
      for (const j of reach(state, i, t.power, rng))
        if (!doomed.has(j)) queue.push(j);
    }
  }
  const watered: number[] = [];
  const pulled: number[] = [];
  for (const i of doomed) {
    if (state.soil[i] === "weed") {
      state.soil[i] = "dry";
      pulled.push(i);
    } else if (state.soil[i] === "dry") {
      state.soil[i] = "green";
      watered.push(i);
    }
  }
  // A clear right beside a weed pulls it too, roots and all.
  for (const i of doomed)
    for (const j of neighbours(state, i))
      if (state.soil[j] === "weed" && !doomed.has(j)) {
        state.soil[j] = "dry";
        pulled.push(j);
      }
  // A power's own reach also waters cells whose flower was already gone.
  const cleared = [...doomed].filter((i) => !keep.has(i));
  for (const i of cleared) state.tiles[i] = null;
  for (const m of made)
    state.tiles[m.cell] = {
      id: state.nextId++,
      kind: m.power === "rain" ? -1 : m.kind,
      power: m.power,
    };
  const points =
    (cleared.length * BLOOM.POINTS_TILE + fired.length * BLOOM.POINTS_POWER) *
      combo +
    (watered.length + pulled.length) * BLOOM.POINTS_SOIL;
  state.score += points;
  state.powersUsed += fired.length;
  if (pulled.length) pulledAny.value = true;
  frames.push(
    frame(state, {
      type: "clear",
      cells: cleared,
      fired,
      made: made.map(({ cell, power }) => ({ cell, power })),
      combo,
      points,
    }),
  );
  if (watered.length || pulled.length)
    frames.push(frame(state, { type: "soil", watered, pulled }));
}

/** Drops flowers into gaps, column by column, and plants new ones at the top. */
function settle(state: BloomState, rng: Rng, frames: Frame[]): void {
  const { cols, rows } = state;
  const drops: Record<number, number> = {};
  for (let c = 0; c < cols; c++) {
    const cells: number[] = [];
    for (let r = 0; r < rows; r++)
      if (isCell(state, r * cols + c)) cells.push(r * cols + c);
    const kept = cells.map((i) => state.tiles[i]).filter((t): t is Tile => !!t);
    const missing = cells.length - kept.length;
    if (!missing) continue;
    const fresh: Tile[] = Array.from({ length: missing }, () => ({
      id: state.nextId++,
      kind: Math.floor(rng() * state.spec.kinds),
    }));
    const column = [...fresh, ...kept];
    const top = Math.floor(cells[0]! / cols);
    const rowsBefore = new Map<number, number>();
    for (const i of cells)
      if (state.tiles[i])
        rowsBefore.set(state.tiles[i]!.id, Math.floor(i / cols));
    cells.forEach((cell, k) => {
      const t = column[k]!;
      const rowNow = Math.floor(cell / cols);
      // New flowers start in a stack above the bed, in order.
      const from = rowsBefore.get(t.id) ?? top - (missing - k);
      if (rowNow !== from) drops[t.id] = rowNow - from;
      state.tiles[cell] = t;
    });
  }
  frames.push(frame(state, { type: "fall", drops }));
}

/** Clears matches until the board is still, counting the cascade. */
function cascade(
  state: BloomState,
  rng: Rng,
  frames: Frame[],
  combo: number,
  pulledAny: { value: boolean },
  swapped: number[] = [],
): void {
  for (;;) {
    const groups = findGroups(state);
    if (!groups.length) return;
    state.bestCombo = Math.max(state.bestCombo, combo);
    const start = new Set<number>();
    const made: Array<{ cell: number; power: Power; kind: number }> = [];
    for (const g of groups) {
      g.cells.forEach((cell) => start.add(cell));
      const power = powerOf(g);
      if (power) {
        const at =
          g.cells.find((cell) => swapped.includes(cell)) ??
          g.cells[Math.floor(g.cells.length / 2)]!;
        if (!made.some((m) => m.cell === at))
          made.push({ cell: at, power, kind: state.tiles[at]!.kind });
      }
    }
    clearCells(state, start, made, combo, frames, rng, pulledAny);
    settle(state, rng, frames);
    combo++;
    swapped = [];
  }
}

/** Swaps two powers or sets off a rain cloud: the special swaps that need no match. */
function specialSwap(
  state: BloomState,
  a: number,
  b: number,
  rng: Rng,
  frames: Frame[],
  pulledAny: { value: boolean },
): boolean {
  const ta = state.tiles[a]!;
  const tb = state.tiles[b]!;
  const rainA = ta.power === "rain";
  const rainB = tb.power === "rain";
  if (!rainA && !rainB && !(ta.power && tb.power)) return false;
  state.powersUsed++;
  let start: number[] = [];
  if (rainA && rainB) {
    start = state.tiles.flatMap((t, i) => (t ? [i] : []));
  } else if (rainA || rainB) {
    const other = rainA ? tb : ta;
    const rainCell = rainA ? a : b;
    state.tiles[rainCell] = null;
    if (other.power) {
      // Every flower of that kind becomes the same power, and they all go off.
      state.tiles.forEach((t, i) => {
        if (t && t.kind === other.kind)
          t.power = other.power === "bee" ? "bee" : rng() < 0.5 ? "row" : "col";
      });
    }
    start = [
      rainCell,
      ...state.tiles.flatMap((t, i) => (t && t.kind === other.kind ? [i] : [])),
    ];
  } else {
    // Two powers together: crossing sprinklers, a wide sprinkler band, or a big bee.
    const powers = [ta.power!, tb.power!];
    state.tiles[a] = null;
    state.tiles[b] = null;
    const bees = powers.filter((p) => p === "bee").length;
    if (bees === 2) {
      start = reachSquare(state, b, 2);
    } else if (bees === 1) {
      const { cols } = state;
      const r = Math.floor(b / cols);
      const c = b % cols;
      for (let d = -1; d <= 1; d++) {
        if (r + d >= 0 && r + d < state.rows)
          start.push(...reach(state, (r + d) * cols + c, "row", rng));
        if (c + d >= 0 && c + d < cols)
          start.push(...reach(state, r * cols + c + d, "col", rng));
      }
    } else {
      start = [...reach(state, b, "row", rng), ...reach(state, b, "col", rng)];
    }
    start.push(a, b);
    // The two used powers are spent; count them as fired.
    state.score += 2 * BLOOM.POINTS_POWER;
  }
  clearCells(state, start, [], 1, frames, rng, pulledAny);
  settle(state, rng, frames);
  return true;
}

function reachSquare(state: BloomState, cell: number, size: number): number[] {
  const { cols, rows } = state;
  const r = Math.floor(cell / cols);
  const c = cell % cols;
  const out: number[] = [];
  for (let y = r - size; y <= r + size; y++)
    for (let x = c - size; x <= c + size; x++)
      if (
        y >= 0 &&
        y < rows &&
        x >= 0 &&
        x < cols &&
        isCell(state, y * cols + x)
      )
        out.push(y * cols + x);
  return out;
}

/**
 * Plays a swap and returns its frames. A swap that makes nothing comes back as a single
 * frame with `back: true` and costs no move.
 */
export function swap(
  state: BloomState,
  a: number,
  b: number,
  rng: Rng,
): Frame[] {
  if (
    state.result ||
    !adjacent(state, a, b) ||
    !state.tiles[a] ||
    !state.tiles[b]
  )
    return [];
  const frames: Frame[] = [];
  if (!isGoodSwap(state, a, b)) {
    frames.push(frame(state, { type: "swap", a, b, back: true }));
    return frames;
  }
  const ta = state.tiles[a]!;
  state.tiles[a] = state.tiles[b]!;
  state.tiles[b] = ta;
  state.movesLeft--;
  frames.push(frame(state, { type: "swap", a, b, back: false }));
  const pulledAny = { value: false };
  if (!specialSwap(state, b, a, rng, frames, pulledAny))
    cascade(state, rng, frames, 1, pulledAny, [a, b]);
  else cascade(state, rng, frames, 2, pulledAny);
  endOfMove(state, rng, frames, pulledAny.value);
  return frames;
}

function endOfMove(
  state: BloomState,
  rng: Rng,
  frames: Frame[],
  pulled: boolean,
): void {
  // Roots: dry soil hemmed in by green (three sides, or every side a corner has) greens itself.
  const rooted = state.soil.flatMap((s, i) => {
    if (s !== "dry") return [];
    const around = neighbours(state, i);
    const green = around.filter((j) => state.soil[j] === "green").length;
    return green >= Math.min(3, around.length) ? [i] : [];
  });
  if (rooted.length) {
    for (const i of rooted) state.soil[i] = "green";
    state.score += rooted.length * BLOOM.POINTS_SOIL;
    frames.push(frame(state, { type: "roots", cells: rooted }));
  }
  // Weeds spread when none were pulled.
  if (!pulled) {
    const weeds = state.soil.flatMap((s, i) => (s === "weed" ? [i] : []));
    const options = weeds.flatMap((w) =>
      neighbours(state, w)
        .filter((j) => state.soil[j] === "green" || state.soil[j] === "dry")
        .map((j) => [w, j] as const),
    );
    if (options.length) {
      const [from, to] = options[Math.floor(rng() * options.length)]!;
      state.soil[to] = "weed";
      frames.push(frame(state, { type: "weeds", from, to }));
    }
  }
  if (!state.soil.some((s) => s === "dry" || s === "weed")) {
    state.result = "won";
    state.spare = state.movesLeft;
    // The shower's fireworks are a reward, not play: they don't count toward feats.
    const { bestCombo, powersUsed } = state;
    frames.push(...shower(state, rng));
    state.bestCombo = bestCombo;
    state.powersUsed = powersUsed;
    frames.push(frame(state, { type: "end", result: "won" }));
    return;
  }
  if (state.movesLeft <= 0) {
    state.result = "lost";
    frames.push(frame(state, { type: "end", result: "lost" }));
    return;
  }
  if (!findMove(state)) {
    shuffle(state, rng);
    frames.push(frame(state, { type: "shuffle" }));
  }
}

/** Mixes the flowers up when no move is left, keeping powers, until a move exists. */
export function shuffle(state: BloomState, rng: Rng): void {
  const cells = state.tiles.flatMap((t, i) => (t ? [i] : []));
  for (let tries = 0; tries < 100; tries++) {
    const tiles = cells.map((i) => state.tiles[i]!);
    for (let k = tiles.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [tiles[k], tiles[j]] = [tiles[j]!, tiles[k]!];
    }
    cells.forEach((cell, k) => (state.tiles[cell] = tiles[k]!));
    if (!findGroups(state).length && findMove(state)) return;
  }
  // A board this stuck is rare: plant fresh flowers.
  for (const i of cells) state.tiles[i] = null;
  fillFresh(state, rng);
}

/**
 * The spring shower after a win: every spare move turns a flower into a sprinkler that goes
 * off, for points. Capped so a big lead doesn't play on for ages.
 */
function shower(state: BloomState, rng: Rng): Frame[] {
  const frames: Frame[] = [];
  const spare = state.movesLeft;
  state.score += spare * BLOOM.POINTS_SPARE_MOVE;
  const shows = Math.min(spare, 6);
  const pulledAny = { value: false };
  for (let k = 0; k < shows; k++) {
    const cells = state.tiles.flatMap((t, i) => (t && !t.power ? [i] : []));
    if (!cells.length) break;
    const cell = cells[Math.floor(rng() * cells.length)]!;
    const power: Power = rng() < 0.5 ? "row" : "col";
    state.tiles[cell]!.power = power;
    state.movesLeft--;
    frames.push(frame(state, { type: "shower", cell, power }));
    clearCells(state, [cell], [], 1, frames, rng, pulledAny);
    settle(state, rng, frames);
    cascade(state, rng, frames, 2, pulledAny);
  }
  state.movesLeft = 0;
  return frames;
}

/** Stars for a won level, by moves to spare. */
export function starsFor(spec: LevelSpec, spare: number): 1 | 2 | 3 {
  if (spare >= Math.ceil(spec.moves * 0.25)) return 3;
  if (spare >= Math.ceil(spec.moves * 0.1)) return 2;
  return 1;
}

/** How much of the bed is green, 0 to 1, for the progress bar. */
export function greenShare(state: Board): number {
  const bed = state.soil.filter((s) => s !== "none");
  return bed.filter((s) => s === "green").length / Math.max(1, bed.length);
}
