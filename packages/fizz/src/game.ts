/**
 * Fizz: a crate of soda bottles. Tap a group of two or more touching bottles of one flavour to
 * pour them; the bottles above drop down and fresh ones come in from the top. A level asks you
 * to pour so many bottles of some flavours, melt the ice under the bottles, or break the
 * wooden crates, within its moves.
 *
 * The twists:
 * - Pour six or more at once and the bottle you tapped stays behind as a cork, which pops its
 *   whole row and column when tapped. Pour nine or more and it's a fountain instead, which pours
 *   every bottle of its flavour.
 * - Tap a power that sits beside another power and the two go off together: two corks blast
 *   three rows and three columns, a fountain beside a cork turns every bottle of its flavour
 *   into a cork and pops them all, and two fountains pour the whole crate.
 * - A power caught in a blast goes off too, so a well-placed cork sets off a chain.
 * - Ice melts a layer when a bottle is poured on it or beside it, or a blast reaches it. A crate
 *   cracks when a bottle beside it is poured, or when a blast hits it. Each tap melts or
 *   cracks a slot once at most.
 *
 * A tap returns a script of steps, each with the board as it stands after it, so an app just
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

export const FIZZ = {
  /** Flavours the game knows; a level uses the first few. */
  KINDS: 6,
  /** Pour this many at once for a cork, or a fountain. */
  CORK_AT: 6,
  FOUNTAIN_AT: 9,
  POINTS_BOTTLE: 10,
  POINTS_BLAST: 15,
  POINTS_POWER: 50,
  POINTS_CRATE: 30,
  POINTS_ICE: 20,
  POINTS_SPARE_MOVE: 120,
} as const;

/** A cork pops its row and column; a fountain pours every bottle of its flavour. */
export type Power = "cork" | "fountain";

export interface Tile {
  id: number;
  /** The flavour, 0 to KINDS-1; -1 for a crate. */
  kind: number;
  power?: Power;
  /** A crate's knocks left, 1 or 2. */
  crate?: number;
}

export interface Board {
  cols: number;
  rows: number;
  /** False where the crate has no slot. */
  cells: boolean[];
  tiles: Array<Tile | null>;
  /** Layers of ice under each slot, 0 to 2. */
  ice: number[];
}

export interface LevelSpec {
  level: number;
  cols: number;
  rows: number;
  /** One letter per slot: "." none, "o" open, "i" ice, "I" thick ice, "c" crate, "C" big crate. */
  layout: string[];
  kinds: number;
  /** Bottles to pour of each flavour; 0 where the level doesn't ask. */
  pour: number[];
  moves: number;
}

export interface FizzState extends Board {
  spec: LevelSpec;
  movesLeft: number;
  score: number;
  nextId: number;
  /** Bottles poured of each flavour so far. */
  poured: number[];
  /** Set once every goal is met (won) or the moves run out (lost). */
  result: "won" | "lost" | null;
  /** Moves left at the moment of winning, for the stars. */
  spare: number;
  /** The biggest single pour, powers set off and double powers, for feats. */
  biggest: number;
  powersUsed: number;
  doubles: number;
}

/** One beat of a tap, with the board as it stands after it. */
export type Step =
  | {
      type: "pop";
      /** Slots whose bottles went. */
      cells: number[];
      /** Powers that went off in this wave. */
      fired: Array<{ cell: number; power: Power }>;
      /** A power left where the group was tapped. */
      made: { cell: number; power: Power } | null;
      /** Crates knocked, and ice melted a layer. */
      crates: number[];
      ice: number[];
      points: number;
      /** 0 for the tap itself, then 1, 2... for powers it set off. */
      wave: number;
    }
  | { type: "charge"; cells: number[] }
  | { type: "fall"; drops: Record<number, number> }
  | { type: "shuffle" }
  | { type: "shower"; cell: number }
  | { type: "end"; result: "won" | "lost" };

export interface Frame {
  step: Step;
  tiles: Array<Tile | null>;
  ice: number[];
  poured: number[];
  score: number;
  movesLeft: number;
}

// ---------------------------------------------------------------------------------------------
// Levels

/** The crates, hand-drawn; letters as in LevelSpec.layout. */
const CRATES: string[][] = [
  // 0: a small crate, to learn the tap.
  ["ooooooo", "ooooooo", "ooooooo", "ooooooo", "ooooooo", "ooooooo", "ooooooo"],
  // 1: a full crate.
  [
    "ooooooo",
    "ooooooo",
    "ooooooo",
    "ooooooo",
    "ooooooo",
    "ooooooo",
    "ooooooo",
    "ooooooo",
  ],
  // 2: ice along the bottom.
  [
    "oooooooo",
    "oooooooo",
    "oooooooo",
    "oooooooo",
    "oooooooo",
    "oooooooo",
    "iiiiiiii",
    "iiiiiiii",
  ],
  // 3: a shelf of crates.
  [
    "oooooooo",
    "oooooooo",
    "oooooooo",
    "cccccccc",
    "oooooooo",
    "oooooooo",
    "oooooooo",
    "oooooooo",
  ],
  // 4: a block of thick ice in the middle.
  [
    "oooooooo",
    "oooooooo",
    "ooIIIIoo",
    "ooIIIIoo",
    "ooIIIIoo",
    "ooIIIIoo",
    "oooooooo",
    "oooooooo",
  ],
  // 5: a six-pack with the corners cut.
  [
    "..oooo..",
    ".oooooo.",
    "oooooooo",
    "oooooooo",
    "oooooooo",
    "oooooooo",
    ".oooooo.",
    "..oooo..",
  ],
  // 6: crates stacked in two towers.
  [
    "oooooooo",
    "ocoooocc",
    "ocoooooc",
    "occoocco",
    "oooooooo",
    "ocoooocc",
    "occoocco",
    "oooooooo",
  ],
  // 7: ice everywhere.
  [
    "iiiiiiii",
    "iiiiiiii",
    "iiiiiiii",
    "iiiiiiii",
    "iiiiiiii",
    "iiiiiiii",
    "iiiiiiii",
    "iiiiiiii",
  ],
  // 8: big crates up top, ice below.
  [
    "CCoooCCo",
    "oooooooo",
    "oooooooo",
    "oooooooo",
    "oooooooo",
    "oooooooo",
    "iiiiiiii",
    "iiiiiiii",
    "iiiiiiii",
  ],
  // 9: a heart of ice.
  [
    ".oo..oo.",
    "oiioioio",
    "oiiiiiio",
    "oiiiiiio",
    ".oiiiio.",
    "..oiio..",
    "...oo...",
  ],
  // 10: a chequer of crates.
  [
    "oooooooo",
    "ocococoo",
    "oooooooo",
    "oocococo",
    "oooooooo",
    "ocococoo",
    "oooooooo",
    "oooooooo",
    "oooooooo",
  ],
  // 11: thick ice in the corners, crates in the middle.
  [
    "IIooooII",
    "IIooooII",
    "oooccooo",
    "ooCooCoo",
    "ooCooCoo",
    "oooccooo",
    "IIooooII",
    "IIooooII",
  ],
];

/**
 * [crate, flavours, pour] for levels 1 to 20; 21 to 40 come back harder (see levelSpec). Four
 * flavours suits most crates: with five, groups get small and the last ice or crate can come
 * down to luck, so only levels that just ask for pouring use five.
 */
const PLAN: Array<[number, number, string]> = [
  [0, 3, "0:20"],
  [0, 3, "1:20 2:20"],
  [1, 4, "0:20"],
  [2, 4, ""],
  [1, 4, "2:20 3:20"],
  [3, 4, ""],
  [4, 4, ""],
  [5, 4, "0:15 1:15 2:15"],
  [6, 4, "3:20"],
  [7, 4, ""],
  [8, 4, ""],
  [9, 4, "1:15"],
  [10, 4, ""],
  [11, 4, ""],
  [2, 4, "0:20"],
  [3, 4, "3:20"],
  [4, 4, ""],
  [5, 5, "0:20 3:20"],
  [6, 4, ""],
  [7, 5, "2:20"],
];

export const LEVEL_COUNT = 40;

/**
 * Moves per level. Tuned by playing each level many times with the greedy test player
 * (bot.ts): about 1.6 times the moves it needs on most of its tries at first, down to 1.25
 * times by the end.
 */
const MOVES = [
  13, 15, 21, 8, 30, 10, 11, 20, 26, 16, 17, 20, 9, 26, 20, 22, 11, 35, 13, 38,
  16, 20, 19, 16, 30, 16, 10, 26, 53, 29, 26, 19, 15, 30, 26, 25, 9, 46, 29, 52,
];

/** The spec of a level, 1-based. */
export function levelSpec(level: number): LevelSpec {
  const n = Math.max(1, Math.min(LEVEL_COUNT, Math.floor(level)));
  const hard = n > PLAN.length;
  const [crate, flavours, pourText] = PLAN[(n - 1) % PLAN.length]!;
  let layout = CRATES[crate]!;
  // The second time round, ice is thicker and crates are bigger.
  if (hard)
    layout = layout.map((row) => row.replace(/i/g, "I").replace(/c/g, "C"));
  const pour = Array.from({ length: FIZZ.KINDS }, () => 0);
  for (const part of pourText.split(" ").filter(Boolean)) {
    const [k, count] = part.split(":").map(Number);
    pour[k!] = hard ? Math.round((count! * 1.3) / 5) * 5 : count!;
  }
  return {
    level: n,
    cols: layout[0]!.length,
    rows: layout.length,
    layout,
    kinds: flavours,
    pour,
    moves: MOVES[n - 1]!,
  };
}

// ---------------------------------------------------------------------------------------------
// Setting up

export function createGame(spec: LevelSpec, rng: Rng): FizzState {
  const letters = spec.layout.join("").split("");
  const state: FizzState = {
    spec,
    cols: spec.cols,
    rows: spec.rows,
    cells: letters.map((c) => c !== "."),
    tiles: letters.map(() => null),
    ice: letters.map((c) => (c === "I" ? 2 : c === "i" ? 1 : 0)),
    movesLeft: spec.moves,
    score: 0,
    nextId: 1,
    poured: Array.from({ length: FIZZ.KINDS }, () => 0),
    result: null,
    spare: 0,
    biggest: 0,
    powersUsed: 0,
    doubles: 0,
  };
  letters.forEach((c, i) => {
    if (c === "c" || c === "C")
      state.tiles[i] = {
        id: state.nextId++,
        kind: -1,
        crate: c === "C" ? 2 : 1,
      };
  });
  for (let tries = 0; tries < 50; tries++) {
    letters.forEach((c, i) => {
      if (state.cells[i] && !state.tiles[i]?.crate)
        state.tiles[i] = bottle(state, rng);
    });
    if (hasMove(state)) break;
  }
  return state;
}

function bottle(state: FizzState, rng: Rng): Tile {
  return { id: state.nextId++, kind: Math.floor(rng() * state.spec.kinds) };
}

// ---------------------------------------------------------------------------------------------
// Geometry

export function isCell(state: Board, i: number): boolean {
  return i >= 0 && i < state.cells.length && state.cells[i]!;
}

export function neighbours(state: Board, i: number): number[] {
  const { cols } = state;
  const c = i % cols;
  const out: number[] = [];
  if (c > 0) out.push(i - 1);
  if (c < cols - 1) out.push(i + 1);
  if (i - cols >= 0) out.push(i - cols);
  if (i + cols < state.cells.length) out.push(i + cols);
  return out.filter((j) => isCell(state, j));
}

const isBottle = (t: Tile | null | undefined): t is Tile =>
  !!t && t.kind >= 0 && !t.power;

/** The touching bottles of one flavour around a slot, powers and crates aside. */
export function groupAt(state: Board, cell: number): number[] {
  const start = state.tiles[cell];
  if (!isBottle(start)) return [];
  const seen = new Set([cell]);
  const todo = [cell];
  while (todo.length) {
    const i = todo.pop()!;
    for (const j of neighbours(state, i)) {
      const t = state.tiles[j];
      if (!seen.has(j) && isBottle(t) && t.kind === start.kind) {
        seen.add(j);
        todo.push(j);
      }
    }
  }
  return [...seen];
}

/** Every group of two or more, once each, biggest first. */
export function allGroups(state: Board): number[][] {
  const seen = new Set<number>();
  const out: number[][] = [];
  for (let i = 0; i < state.tiles.length; i++) {
    if (seen.has(i)) continue;
    const g = groupAt(state, i);
    for (const j of g) seen.add(j);
    if (g.length >= 2) out.push(g);
  }
  return out.sort((a, b) => b.length - a.length);
}

/** Whether a tap on this slot does anything. */
export function canTap(state: Board, cell: number): boolean {
  const t = state.tiles[cell];
  if (!t || t.crate) return false;
  return !!t.power || groupAt(state, cell).length >= 2;
}

export function hasMove(state: Board): boolean {
  return state.tiles.some(
    (t, i) => !!t?.power || (isBottle(t) && canTap(state, i)),
  );
}

/** A good tap to suggest when the player is stuck: a power, else the biggest group. */
export function suggestTap(state: Board): number | null {
  const power = state.tiles.findIndex((t) => !!t?.power);
  if (power >= 0) return power;
  return allGroups(state)[0]?.[0] ?? null;
}

/** The power a pour of this many leaves behind, if any. */
export function powerFor(size: number): Power | null {
  if (size >= FIZZ.FOUNTAIN_AT) return "fountain";
  if (size >= FIZZ.CORK_AT) return "cork";
  return null;
}

// ---------------------------------------------------------------------------------------------
// Goals

export interface GoalsLeft {
  /** Bottles still to pour of each flavour. */
  pour: number[];
  /** Layers of ice left, and crate knocks left. */
  ice: number;
  crates: number;
}

export function goalsLeft(
  state: Pick<FizzState, "spec" | "poured" | "ice" | "tiles">,
): GoalsLeft {
  return {
    pour: state.spec.pour.map((n, k) => Math.max(0, n - state.poured[k]!)),
    ice: state.ice.reduce((a, b) => a + b, 0),
    crates: state.tiles.reduce((a, t) => a + (t?.crate ?? 0), 0),
  };
}

/** How much is left to do, all goals together; 0 when the level is won. */
export function workLeft(state: FizzState): number {
  const g = goalsLeft(state);
  return g.pour.reduce((a, b) => a + b, 0) + g.ice * 3 + g.crates * 3;
}

/** How far through the level's goals the player is, 0 to 1. */
export function progressOf(state: FizzState): number {
  const fresh = createGoalsTotal(state.spec);
  return fresh ? 1 - workLeft(state) / fresh : 1;
}

function createGoalsTotal(spec: LevelSpec): number {
  const letters = spec.layout.join("");
  let total = spec.pour.reduce((a, b) => a + b, 0);
  for (const c of letters) {
    if (c === "i" || c === "c") total += 3;
    if (c === "I" || c === "C") total += 6;
  }
  return total;
}

// ---------------------------------------------------------------------------------------------
// Playing

function frame(state: FizzState, step: Step): Frame {
  return {
    step,
    tiles: state.tiles.map((t) => (t ? { ...t } : null)),
    ice: [...state.ice],
    poured: [...state.poured],
    score: state.score,
    movesLeft: state.movesLeft,
  };
}

/**
 * Plays a tap and returns its frames. A tap that does nothing (a lone bottle, a crate, an
 * empty slot, or a level already over) returns no frames and costs no move.
 */
export function tap(state: FizzState, cell: number, rng: Rng): Frame[] {
  if (state.result || !canTap(state, cell)) return [];
  const frames: Frame[] = [];
  state.movesLeft--;
  if (state.tiles[cell]!.power) fire(state, cell, frames);
  else pour(state, cell, frames);
  settle(state, rng, frames);
  endOfTap(state, rng, frames);
  return frames;
}

/** Pours the group at a slot, leaving a power behind when it's big enough. */
function pour(state: FizzState, cell: number, frames: Frame[]): void {
  const group = groupAt(state, cell);
  const kind = state.tiles[cell]!.kind;
  const power = powerFor(group.length);
  const iceHit = new Set<number>();
  const crates = new Set<number>();
  const gone: number[] = [];
  for (const i of group) {
    melt(state, i, iceHit);
    for (const j of neighbours(state, i)) melt(state, j, iceHit);
    if (power && i === cell) continue;
    state.tiles[i] = null;
    state.poured[kind]!++;
    gone.push(i);
  }
  for (const i of group)
    for (const j of neighbours(state, i))
      if (state.tiles[j]?.crate && !crates.has(j)) {
        crates.add(j);
        knock(state, j);
      }
  if (power) state.tiles[cell] = { ...state.tiles[cell]!, power };
  // Bigger pours are worth more than their bottles.
  const n = group.length;
  const points =
    n * FIZZ.POINTS_BOTTLE +
    (n - 2) ** 2 * 5 +
    crates.size * FIZZ.POINTS_CRATE +
    iceHit.size * FIZZ.POINTS_ICE;
  state.score += points;
  state.biggest = Math.max(state.biggest, n);
  frames.push(
    frame(state, {
      type: "pop",
      cells: gone,
      fired: [],
      made: power ? { cell, power } : null,
      crates: [...crates],
      ice: [...iceHit],
      points,
      wave: 0,
    }),
  );
}

function melt(state: FizzState, i: number, done: Set<number>): void {
  if (state.ice[i]! > 0 && !done.has(i)) {
    state.ice[i]!--;
    done.add(i);
  }
}

function knock(state: FizzState, i: number): void {
  const t = state.tiles[i]!;
  t.crate = (t.crate ?? 1) - 1;
  if (t.crate <= 0) state.tiles[i] = null;
}

function line(state: Board, cell: number, rowsToo: number): number[] {
  const { cols, rows } = state;
  const r = Math.floor(cell / cols);
  const c = cell % cols;
  const out = new Set<number>();
  for (let d = -rowsToo; d <= rowsToo; d++) {
    if (r + d >= 0 && r + d < rows)
      for (let x = 0; x < cols; x++) out.add((r + d) * cols + x);
    if (c + d >= 0 && c + d < cols)
      for (let y = 0; y < rows; y++) out.add(y * cols + c + d);
  }
  return [...out].filter((i) => isCell(state, i));
}

/** The slots a power reaches when it goes off by itself. */
function reach(
  state: Board,
  cell: number,
  power: Power,
  kind: number,
): number[] {
  if (power === "cork") return line(state, cell, 0);
  return state.tiles.flatMap((t, i) =>
    i === cell || (t && t.kind === kind && !t.crate) ? [i] : [],
  );
}

/** Sets off the power at a slot, with any power beside it, and every power its blast catches. */
function fire(state: FizzState, cell: number, frames: Frame[]): void {
  const me = state.tiles[cell]!;
  const around = neighbours(state, cell).filter((j) => state.tiles[j]?.power);
  const partner =
    around.find((j) => state.tiles[j]!.power === "fountain") ?? around[0];
  const fired = new Set<number>([cell]);
  let hits: number[];
  const firstFired: Array<{ cell: number; power: Power }> = [
    { cell, power: me.power! },
  ];
  if (partner === undefined) {
    hits = reach(state, cell, me.power!, me.kind);
  } else {
    const other = state.tiles[partner]!;
    fired.add(partner);
    firstFired.push({ cell: partner, power: other.power! });
    state.doubles++;
    const powers = [me.power, other.power];
    if (powers.every((p) => p === "fountain")) {
      hits = state.tiles.flatMap((_, i) => (isCell(state, i) ? [i] : []));
    } else if (powers.every((p) => p === "cork")) {
      hits = [...new Set([...line(state, cell, 1), partner])];
    } else {
      // A fountain and a cork: every bottle of the fountain's flavour turns into a cork.
      const fountain = me.power === "fountain" ? me : other;
      const charged = state.tiles.flatMap((t, i) =>
        isBottle(t) && t.kind === fountain.kind ? [i] : [],
      );
      for (const i of charged) {
        state.tiles[i] = { ...state.tiles[i]!, power: "cork" };
        fired.add(i);
        firstFired.push({ cell: i, power: "cork" });
      }
      frames.push(frame(state, { type: "charge", cells: charged }));
      const all = new Set<number>([cell, partner]);
      for (const i of charged) for (const j of line(state, i, 0)) all.add(j);
      hits = [...all];
    }
  }
  blast(state, hits, fired, firstFired, frames);
}

/** Clears every slot a blast reaches, wave by wave as caught powers go off. */
function blast(
  state: FizzState,
  first: number[],
  fired: Set<number>,
  firstFired: Array<{ cell: number; power: Power }>,
  frames: Frame[],
): void {
  const iceHit = new Set<number>();
  const crateHit = new Set<number>();
  let hits = first;
  let goingOff = firstFired;
  for (let wave = 0; hits.length; wave++) {
    const caught: Array<{ cell: number; tile: Tile }> = [];
    const gone: number[] = [];
    const crates: number[] = [];
    const ice: number[] = [];
    let points = goingOff.length * FIZZ.POINTS_POWER;
    for (const i of hits) {
      const t = state.tiles[i];
      if (state.ice[i]! > 0 && !iceHit.has(i)) {
        melt(state, i, iceHit);
        ice.push(i);
        points += FIZZ.POINTS_ICE;
      }
      if (!t) continue;
      if (t.crate) {
        if (crateHit.has(i)) continue;
        crateHit.add(i);
        knock(state, i);
        crates.push(i);
        points += FIZZ.POINTS_CRATE;
        continue;
      }
      if (t.power && !fired.has(i)) caught.push({ cell: i, tile: t });
      state.tiles[i] = null;
      state.poured[t.kind]!++;
      gone.push(i);
      points += FIZZ.POINTS_BLAST;
    }
    state.powersUsed += goingOff.length;
    state.score += points;
    frames.push(
      frame(state, {
        type: "pop",
        cells: gone,
        fired: goingOff,
        made: null,
        crates,
        ice,
        points,
        wave,
      }),
    );
    const next = new Set<number>();
    goingOff = [];
    for (const { cell, tile } of caught) {
      fired.add(cell);
      goingOff.push({ cell, power: tile.power! });
      for (const j of reach(state, cell, tile.power!, tile.kind)) next.add(j);
    }
    hits = [...next];
  }
}

/** Drops bottles and crates down their columns and fills the gaps from the top. */
function settle(state: FizzState, rng: Rng, frames: Frame[]): void {
  const { cols } = state;
  const drops: Record<number, number> = {};
  for (let c = 0; c < cols; c++) {
    const slots: number[] = [];
    for (let i = c; i < state.cells.length; i += cols)
      if (state.cells[i]) slots.push(i);
    const kept = slots.flatMap((i) =>
      state.tiles[i] ? [{ tile: state.tiles[i]!, from: i }] : [],
    );
    const fresh = slots.length - kept.length;
    if (!fresh) continue;
    const row = (i: number) => Math.floor(i / cols);
    slots.forEach((slot, k) => {
      if (k < fresh) {
        const t = bottle(state, rng);
        state.tiles[slot] = t;
        drops[t.id] = row(slot) - (row(slots[0]!) - fresh + k);
      } else {
        const { tile, from } = kept[k - fresh]!;
        state.tiles[slot] = tile;
        if (from !== slot) drops[tile.id] = row(slot) - row(from);
      }
    });
  }
  if (Object.keys(drops).length)
    frames.push(frame(state, { type: "fall", drops }));
}

function endOfTap(state: FizzState, rng: Rng, frames: Frame[]): void {
  if (workLeft(state) === 0) {
    state.result = "won";
    state.spare = state.movesLeft;
    // The shower's fireworks are a reward, not play: they don't count toward feats.
    const { biggest, powersUsed, doubles } = state;
    shower(state, rng, frames);
    Object.assign(state, { biggest, powersUsed, doubles });
    frames.push(frame(state, { type: "end", result: "won" }));
    return;
  }
  if (state.movesLeft <= 0) {
    state.result = "lost";
    frames.push(frame(state, { type: "end", result: "lost" }));
    return;
  }
  if (!hasMove(state)) {
    shuffle(state, rng);
    frames.push(frame(state, { type: "shuffle" }));
  }
}

/** Mixes the bottles up when no tap is left, keeping crates and powers where they are. */
export function shuffle(state: FizzState, rng: Rng): void {
  const cells = state.tiles.flatMap((t, i) => (isBottle(t) ? [i] : []));
  for (let tries = 0; tries < 100; tries++) {
    const tiles = cells.map((i) => state.tiles[i]!);
    for (let k = tiles.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [tiles[k], tiles[j]] = [tiles[j]!, tiles[k]!];
    }
    cells.forEach((cell, k) => (state.tiles[cell] = tiles[k]!));
    if (hasMove(state)) return;
  }
  // A crate this stuck is rare: bring fresh bottles.
  for (const i of cells) state.tiles[i] = bottle(state, rng);
  if (!hasMove(state) && cells.length >= 2) {
    state.tiles[cells[1]!] = { ...state.tiles[cells[1]!]!, power: "cork" };
  }
}

/**
 * The fizz-out after a win: every spare move pops a cork somewhere, for points. Capped so a
 * big lead doesn't play on for ages.
 */
function shower(state: FizzState, rng: Rng, frames: Frame[]): void {
  const spare = state.movesLeft;
  state.score += spare * FIZZ.POINTS_SPARE_MOVE;
  const shows = Math.min(spare, 6);
  for (let k = 0; k < shows; k++) {
    const cells = state.tiles.flatMap((t, i) => (isBottle(t) ? [i] : []));
    if (!cells.length) break;
    const cell = cells[Math.floor(rng() * cells.length)]!;
    state.tiles[cell] = { ...state.tiles[cell]!, power: "cork" };
    state.movesLeft--;
    frames.push(frame(state, { type: "shower", cell }));
    blast(
      state,
      line(state, cell, 0),
      new Set([cell]),
      [{ cell, power: "cork" }],
      frames,
    );
    settle(state, rng, frames);
  }
  state.movesLeft = 0;
}

/** Stars for a won level, by moves to spare. */
export function starsFor(spec: LevelSpec, spare: number): 1 | 2 | 3 {
  if (spare >= Math.ceil(spec.moves * 0.25)) return 3;
  if (spare >= Math.ceil(spec.moves * 0.1)) return 2;
  return 1;
}
