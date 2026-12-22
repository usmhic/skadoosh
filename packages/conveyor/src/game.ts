/**
 * Conveyor Panic. Crates ride a belt down from the top of the screen through a tree of switches
 * to the chutes (bays) along the bottom. Each crate says which bay it belongs in. Tap a switch to
 * flip which way it sends the next crate. A crate in the wrong bay costs a life; three and the
 * shift ends the run.
 *
 * The tree is always full: every switch has two sides, every bay is the same number of switches
 * down. Bays are numbered from 0 on the left, so the way to bay n is n written in binary, top
 * switch first: 0 is left and 1 is right. The game never says so until a Field Report does.
 *
 * A run is a string of shifts, in four chapters of three:
 *  1. Lamps: crates and bays carry a colour and a row of lamps; shift 3 drops the colours.
 *  2. Eight bays: three switches deep, lamps only.
 *  3. Numbers: crates and bays carry ordinary numbers.
 *  4. Flippers: some switches flip by themselves after every crate that passes.
 * After shift 12 the fourth chapter's rules carry on, faster. Clear a shift with no mistakes for
 * three stars and a life back.
 *
 * The world is 100 by 100 units; the runner stretches it to the screen. Crates move along each
 * belt at the shift's speed, in units a second, and only decide their way when they reach a
 * switch, so a flip counts right up to the last moment.
 */

export const CONVEYOR = {
  LIVES: 3,
  /** Points for a crate in the right chute, before the streak bonus. */
  POINTS_CRATE: 10,
  /** Extra points per crate in the current streak, capped. */
  POINTS_STREAK: 2,
  STREAK_CAP: 20,
  GOLD_MULTIPLIER: 3,
  POINTS_SHIFT: 25,
  POINTS_PERFECT: 50,
  /** Seconds between shifts, while the new belts swing in. */
  INTERMISSION: 1.8,
  /** Where the top switch and the chutes sit. */
  TOP: 16,
  BOTTOM: 90,
  /** How far above the top switch crates appear. */
  ENTRY: -6,
} as const;

export const COLOURS = 6;

export interface Switch {
  kind: 'switch';
  id: number;
  x: number;
  y: number;
  /** Children: [left, right]. */
  out: [number, number];
  /** 0 sends the next crate left, 1 right. */
  way: 0 | 1;
  /** Flips by itself after each crate. */
  flipper: boolean;
}

export interface Chute {
  kind: 'chute';
  id: number;
  x: number;
  y: number;
  /** Its number: 0 on the left, counting up to the right. */
  value: number;
  /** Its paint, in shifts that use colours; -1 otherwise. */
  colour: number;
}

export type Node = Switch | Chute;

export interface Crate {
  id: number;
  /** The bay it belongs in. */
  value: number;
  /** Its paint, in shifts that use colours; -1 otherwise. */
  colour: number;
  gold: boolean;
  /** The belt it is on: from node (or -1 for the entry) to node. */
  from: number;
  to: number;
  /** Distance travelled along that belt. */
  d: number;
}

export interface Layout {
  nodes: Node[];
  /** The top switch. */
  root: number;
  /** Switches from the top to any bay. */
  depth: number;
  /** What the crates and bays are marked with. */
  label: Label;
}

/** How crates and bays are marked: colours with lamps, lamps alone, or numbers. */
export type Label = 'colour' | 'lamps' | 'number';

/** A crate that reached its bay, kept as the example for a shift's report. */
export interface Delivered {
  value: number;
  depth: number;
}

export type ConveyorEvent =
  | { type: 'flip'; node: number }
  | { type: 'auto-flip'; node: number }
  | {
      type: 'deliver';
      crate: Crate;
      chute: number;
      points: number;
      streak: number;
    }
  | { type: 'wrong'; crate: Crate; chute: number }
  | { type: 'shift-clear'; shift: number; mistakes: number; bonus: number }
  | { type: 'shift-start'; shift: number }
  | { type: 'over' };

export interface ConveyorState {
  shift: number;
  layout: Layout;
  crates: Crate[];
  /** Crates still to come this shift. */
  queue: number;
  /** Crates this shift, all told. */
  total: number;
  delivered: number;
  /** Seconds until the next crate appears. */
  nextIn: number;
  speed: number;
  score: number;
  lives: number;
  streak: number;
  bestStreak: number;
  mistakes: number;
  /** Seconds left of the pause between shifts; 0 while a shift runs. */
  pause: number;
  cleared: Cleared[];
  /** The crate delivered this shift that best shows how the lamps read. */
  example: Delivered | null;
  /** Times a flipper swung by itself this shift. */
  autoFlips: number;
  over: boolean;
  nextId: number;
  events: ConveyorEvent[];
}

export interface Cleared {
  shift: number;
  mistakes: number;
  delivered: number;
  example: Delivered | null;
  autoFlips: number;
}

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

// ── Shifts ───────────────────────────────────────────────────────────────

export interface ShiftSpec {
  depth: 1 | 2 | 3;
  label: Label;
  flippers: number;
  /** Belt speed, in units a second. */
  speed: number;
  /** Belt distance between crates as they appear. */
  gap: number;
  crates: number;
}

/** Shifts 1 to 12: four chapters of three. */
const SHIFTS: ShiftSpec[] = [
  { depth: 1, label: 'colour', flippers: 0, speed: 15, gap: 34, crates: 8 },
  { depth: 2, label: 'colour', flippers: 0, speed: 16, gap: 32, crates: 10 },
  { depth: 2, label: 'lamps', flippers: 0, speed: 15, gap: 34, crates: 12 },
  { depth: 3, label: 'lamps', flippers: 0, speed: 13, gap: 38, crates: 10 },
  { depth: 3, label: 'lamps', flippers: 0, speed: 14.5, gap: 35, crates: 12 },
  { depth: 3, label: 'lamps', flippers: 0, speed: 16, gap: 33, crates: 14 },
  { depth: 2, label: 'number', flippers: 0, speed: 16, gap: 32, crates: 12 },
  { depth: 3, label: 'number', flippers: 0, speed: 14.5, gap: 36, crates: 12 },
  { depth: 3, label: 'number', flippers: 0, speed: 16, gap: 33, crates: 14 },
  { depth: 3, label: 'number', flippers: 1, speed: 14.5, gap: 38, crates: 12 },
  { depth: 3, label: 'number', flippers: 2, speed: 15, gap: 38, crates: 14 },
  { depth: 3, label: 'number', flippers: 3, speed: 15.5, gap: 37, crates: 14 },
];

export const SHIFTS_PER_CHAPTER = 3;
export const CHAPTERS = 4;

/** The rules for a shift. Past shift 12 the last chapter carries on, a little faster each time. */
export function shiftSpec(shift: number): ShiftSpec {
  const known = SHIFTS[Math.max(1, shift) - 1];
  if (known) return known;
  const extra = shift - SHIFTS.length;
  return {
    depth: 3,
    label: 'number',
    flippers: 2 + (extra % 2),
    speed: Math.min(26, 15.5 + extra),
    gap: Math.max(26, 37 - extra),
    crates: Math.min(24, 14 + extra),
  };
}

/** The chapter a shift belongs to, 1 to 4; later shifts stay in the fourth. */
export function chapterOfShift(shift: number): number {
  return Math.min(CHAPTERS, Math.ceil(Math.max(1, shift) / SHIFTS_PER_CHAPTER));
}

/** The shift a chapter starts on. */
export function firstShiftOf(chapter: number): number {
  return (chapter - 1) * SHIFTS_PER_CHAPTER + 1;
}

/** The chapter that clearing this shift completes, or null. */
export function chapterEndedBy(shift: number): number | null {
  return shift % SHIFTS_PER_CHAPTER === 0 && shift <= CHAPTERS * SHIFTS_PER_CHAPTER
    ? shift / SHIFTS_PER_CHAPTER
    : null;
}

export function starsForShift(mistakes: number): 1 | 2 | 3 {
  return mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;
}

/** A bay's number as its row of lamps, top switch first: true is lit, the way right. */
export function bitsOf(value: number, depth: number): boolean[] {
  return Array.from({ length: depth }, (_, i) => ((value >> (depth - 1 - i)) & 1) === 1);
}

/** The number a row of lamps stands for. */
export function valueOf(bits: boolean[]): number {
  return bits.reduce((n, lit) => n * 2 + (lit ? 1 : 0), 0);
}

/**
 * A full tree of switches `depth` deep, with its 2^depth bays evenly along the bottom, numbered
 * from 0 on the left, and each switch above the middle of its two sides.
 */
export function makeLayout(shift: number, rng: Rng): Layout {
  const spec = shiftSpec(shift);
  const { depth } = spec;
  const bays = 2 ** depth;
  const rowGap = (CONVEYOR.BOTTOM - 14 - CONVEYOR.TOP) / depth;
  const margin = 100 / (bays * 2);
  const nodes: Node[] = [];
  let value = 0;
  const place = (level: number): number => {
    const id = nodes.length;
    if (level === depth) {
      nodes.push({
        kind: 'chute',
        id,
        x: margin + (value * (100 - 2 * margin)) / (bays - 1),
        y: CONVEYOR.BOTTOM,
        value: value++,
        colour: -1,
      });
      return id;
    }
    nodes.push({
      kind: 'switch',
      id,
      x: 0,
      y: CONVEYOR.TOP + level * rowGap,
      out: [-1, -1],
      way: rng() < 0.5 ? 0 : 1,
      flipper: false,
    });
    const l = place(level + 1);
    const r = place(level + 1);
    const node = nodes[id] as Switch;
    node.out = [l, r];
    node.x = (nodes[l]!.x + nodes[r]!.x) / 2;
    return id;
  };
  place(0);

  if (spec.label === 'colour') {
    const palette = shuffle(
      Array.from({ length: COLOURS }, (_, i) => i),
      rng,
    );
    for (const n of nodes) if (n.kind === 'chute') n.colour = palette[n.value % COLOURS]!;
  }

  // Flippers, never every switch.
  const switches = nodes.filter((n): n is Switch => n.kind === 'switch');
  for (const s of shuffle(switches, rng).slice(0, Math.min(spec.flippers, switches.length - 1)))
    s.flipper = true;

  return { nodes, root: 0, depth, label: spec.label };
}

/** The bay with a number. */
export function bayOf(layout: Layout, value: number): Chute {
  return layout.nodes.find((n): n is Chute => n.kind === 'chute' && n.value === value)!;
}

function shuffle<T>(list: T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

// ── Belts ────────────────────────────────────────────────────────────────

/** The points a belt runs through: straight down, across, straight down. */
export function beltPoints(layout: Layout, from: number, to: number): Array<[number, number]> {
  const b = layout.nodes[to]!;
  if (from < 0)
    return [
      [b.x, CONVEYOR.ENTRY],
      [b.x, b.y],
    ];
  const a = layout.nodes[from]!;
  const dy = b.y - a.y;
  return [
    [a.x, a.y],
    [a.x, a.y + dy * 0.3],
    [b.x, a.y + dy * 0.62],
    [b.x, b.y],
  ];
}

export function beltLength(points: Array<[number, number]>): number {
  let length = 0;
  for (let i = 1; i < points.length; i++)
    length += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
  return length;
}

/** Where a crate is on the screen. */
export function crateAt(layout: Layout, crate: Crate): [number, number] {
  const points = beltPoints(layout, crate.from, crate.to);
  let left = crate.d;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    const seg = Math.hypot(bx - ax, by - ay);
    if (left <= seg || i === points.length - 1) {
      const t = seg > 0 ? Math.min(1, left / seg) : 1;
      return [ax + (bx - ax) * t, ay + (by - ay) * t];
    }
    left -= seg;
  }
  return points[points.length - 1]!;
}

// ── The run ──────────────────────────────────────────────────────────────

/** A new run. `firstShift` starts later on, for previews and tests. */
export function createGame(rng: Rng, firstShift = 1): ConveyorState {
  const state: ConveyorState = {
    shift: 0,
    layout: { nodes: [], root: 0, depth: 1, label: 'colour' },
    crates: [],
    queue: 0,
    total: 0,
    delivered: 0,
    nextIn: 0,
    speed: 0,
    score: 0,
    lives: CONVEYOR.LIVES,
    streak: 0,
    bestStreak: 0,
    mistakes: 0,
    pause: 0,
    cleared: [],
    example: null,
    autoFlips: 0,
    over: false,
    nextId: 1,
    events: [],
  };
  startShift(state, firstShift, rng);
  return state;
}

function startShift(state: ConveyorState, shift: number, rng: Rng): void {
  state.shift = shift;
  const spec = shiftSpec(shift);
  state.layout = makeLayout(shift, rng);
  state.crates = [];
  state.total = spec.crates;
  state.queue = state.total;
  state.delivered = 0;
  state.example = null;
  state.autoFlips = 0;
  state.speed = spec.speed;
  state.nextIn = 0.6;
  state.mistakes = 0;
  state.pause = 0;
  state.events.push({ type: 'shift-start', shift });
}

/** Flips a switch. False when there is no such switch or the run isn't on. */
export function flip(state: ConveyorState, node: number): boolean {
  const n = state.layout.nodes[node];
  if (!n || n.kind !== 'switch' || state.over || state.pause > 0) return false;
  n.way = n.way === 0 ? 1 : 0;
  state.events.push({ type: 'flip', node });
  return true;
}

/** The switch nearest a point, within `reach` units, for taps. */
export function switchNear(
  state: ConveyorState,
  x: number,
  y: number,
  reach: number,
): number | null {
  let best: number | null = null;
  let bestD = reach;
  for (const n of state.layout.nodes) {
    if (n.kind !== 'switch') continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d <= bestD) {
      bestD = d;
      best = n.id;
    }
  }
  return best;
}

/** The chute a crate would reach if no switch changed. */
export function routeOf(state: ConveyorState, crate: Crate): number {
  let node = crate.to;
  for (;;) {
    const n = state.layout.nodes[node]!;
    if (n.kind === 'chute') return node;
    node = n.out[n.way];
  }
}

function pickValue(state: ConveyorState, rng: Rng): number {
  const bays = 2 ** state.layout.depth;
  // Avoid long runs of one bay: re-roll once if it matches the last crate.
  const last = state.crates[state.crates.length - 1]?.value;
  let v = Math.floor(rng() * bays);
  if (v === last) v = Math.floor(rng() * bays);
  return v;
}

export function step(state: ConveyorState, dt: number, rng: Rng): void {
  if (state.over) return;
  if (state.pause > 0) {
    state.pause -= dt;
    if (state.pause <= 0) startShift(state, state.shift + 1, rng);
    return;
  }

  if (state.queue > 0) {
    state.nextIn -= dt;
    if (state.nextIn <= 0) {
      state.queue--;
      const value = pickValue(state, rng);
      state.crates.push({
        id: state.nextId++,
        value,
        colour: bayOf(state.layout, value).colour,
        gold: state.shift >= 2 && rng() < 0.08,
        from: -1,
        to: state.layout.root,
        d: 0,
      });
      state.nextIn += shiftSpec(state.shift).gap / state.speed;
    }
  }

  const move = state.speed * dt;
  for (const crate of [...state.crates]) {
    crate.d += move;
    for (;;) {
      const length = beltLength(beltPoints(state.layout, crate.from, crate.to));
      if (crate.d < length) break;
      const node = state.layout.nodes[crate.to]!;
      if (node.kind === 'chute') {
        arrive(state, crate, node);
        break;
      }
      crate.d -= length;
      crate.from = node.id;
      crate.to = node.out[node.way];
      if (node.flipper) {
        node.way = node.way === 0 ? 1 : 0;
        state.autoFlips++;
        state.events.push({ type: 'auto-flip', node: node.id });
      }
    }
    if (state.over) return;
  }

  if (state.queue === 0 && state.crates.length === 0 && state.pause <= 0) {
    const bonus =
      CONVEYOR.POINTS_SHIFT * state.shift + (state.mistakes === 0 ? CONVEYOR.POINTS_PERFECT : 0);
    state.score += bonus;
    state.cleared.push({
      shift: state.shift,
      mistakes: state.mistakes,
      delivered: state.delivered,
      example: state.example,
      autoFlips: state.autoFlips,
    });
    if (state.mistakes === 0) state.lives = Math.min(CONVEYOR.LIVES, state.lives + 1);
    state.events.push({
      type: 'shift-clear',
      shift: state.shift,
      mistakes: state.mistakes,
      bonus,
    });
    state.pause = CONVEYOR.INTERMISSION;
  }
}

function arrive(state: ConveyorState, crate: Crate, chute: Chute): void {
  state.crates = state.crates.filter((p) => p !== crate);
  state.delivered++;
  if (chute.value === crate.value) {
    state.streak++;
    const example = { value: crate.value, depth: state.layout.depth };
    if (!state.example || telling(example) >= telling(state.example)) state.example = example;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const points =
      (CONVEYOR.POINTS_CRATE +
        Math.min(state.streak, CONVEYOR.STREAK_CAP) * CONVEYOR.POINTS_STREAK) *
      (crate.gold ? CONVEYOR.GOLD_MULTIPLIER : 1);
    state.score += points;
    state.events.push({
      type: 'deliver',
      crate,
      chute: chute.id,
      points,
      streak: state.streak,
    });
    return;
  }
  state.streak = 0;
  state.mistakes++;
  state.lives--;
  state.events.push({ type: 'wrong', crate, chute: chute.id });
  if (state.lives <= 0) {
    state.over = true;
    state.events.push({ type: 'over' });
  }
}

/**
 * How well a crate shows off its lamps, for picking a report's example: more lit lamps, with at
 * least one dark among them, like ●○● for 5.
 */
function telling({ value, depth }: Delivered): number {
  const lit = bitsOf(value, depth).filter(Boolean).length;
  return lit + (lit < depth ? 1.5 : 0) + value / 100;
}

/** Takes the events since the last call. */
export function drain(state: ConveyorState): ConveyorEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}
