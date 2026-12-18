/**
 * Conveyor Panic. Crates ride a belt down from the top of the screen through a tree of switches
 * to the chutes along the bottom. Each crate's colour (and stamp) says which chute it belongs in.
 * Tap a switch to flip which way it sends the next crate. A crate in the wrong chute costs a
 * life; three and the shift ends the run.
 *
 * A run is a string of shifts. Each shift brings a new layout of belts: more chutes, deeper trees,
 * a faster belt, crates closer together, and later, flippers: switches that flip by themselves
 * after every crate that passes. Clear a shift with no mistakes for three stars and a life back.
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
  kind: "switch";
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
  kind: "chute";
  id: number;
  x: number;
  y: number;
  colour: number;
}

export type Node = Switch | Chute;

export interface Crate {
  id: number;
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
  /** The top switch (or chute). */
  root: number;
  /** Chute colours in play. */
  colours: number[];
}

export type ConveyorEvent =
  | { type: "flip"; node: number }
  | { type: "auto-flip"; node: number }
  | {
      type: "deliver";
      crate: Crate;
      chute: number;
      points: number;
      streak: number;
    }
  | { type: "wrong"; crate: Crate; chute: number }
  | { type: "shift-clear"; shift: number; mistakes: number; bonus: number }
  | { type: "shift-start"; shift: number }
  | { type: "over" };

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
  cleared: Array<{ shift: number; mistakes: number }>;
  over: boolean;
  nextId: number;
  events: ConveyorEvent[];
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

/** How many chutes a shift has, at least and at most. */
export function chutesFor(shift: number): [number, number] {
  if (shift <= 1) return [2, 2];
  if (shift === 2) return [3, 3];
  if (shift === 3) return [4, 4];
  if (shift <= 5) return [4, 5];
  return [5, 6];
}

export function speedFor(shift: number): number {
  return Math.min(34, 15 + 2.2 * (shift - 1));
}

/** Belt distance between crates as they appear. */
export function gapFor(shift: number): number {
  return Math.max(15, 36 - 2.5 * (shift - 1));
}

export function cratesFor(shift: number): number {
  return Math.min(24, 8 + 2 * shift);
}

export function starsForShift(mistakes: number): 1 | 2 | 3 {
  return mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;
}

/**
 * A random tree of switches with `chutes` leaves, laid out with the chutes evenly along the
 * bottom and each switch above the middle of its two sides.
 */
export function makeLayout(shift: number, rng: Rng): Layout {
  const [min, max] = chutesFor(shift);
  const want = min + Math.floor(rng() * (max - min + 1));
  // Build the tree's shape: split a random leaf until there are enough.
  type Shape = { leaf: true } | { leaf: false; l: Shape; r: Shape };
  const depthCap = want <= 4 ? 2 : 3;
  let root: Shape = { leaf: true };
  const leaves = (
    s: Shape,
    depth: number,
    out: Array<[Shape, number]>,
  ): Array<[Shape, number]> => {
    if (s.leaf) out.push([s, depth]);
    else {
      leaves(s.l, depth + 1, out);
      leaves(s.r, depth + 1, out);
    }
    return out;
  };
  for (let n = 1; n < want; n++) {
    const options: Array<[Shape, number]> = leaves(root, 0, []).filter(
      ([, d]) => d < depthCap,
    );
    // Prefer shallow leaves, so trees stay readable.
    const shallowest = Math.min(...options.map(([, d]) => d));
    const pool: Array<[Shape, number]> = options.filter(
      ([, d]) => d === shallowest || rng() < 0.35,
    );
    const [pick]: [Shape, number] = pool[Math.floor(rng() * pool.length)]!;
    const split: Shape = { leaf: false, l: { leaf: true }, r: { leaf: true } };
    if (pick === root) root = split;
    else Object.assign(pick, split);
  }

  const depthOf = (s: Shape): number =>
    s.leaf ? 0 : 1 + Math.max(depthOf(s.l), depthOf(s.r));
  const depth = depthOf(root);
  const rowGap = depth > 0 ? (CONVEYOR.BOTTOM - 14 - CONVEYOR.TOP) / depth : 0;
  const nodes: Node[] = [];
  let leafIndex = 0;
  const margin = 100 / (want * 2);
  const place = (s: Shape, level: number): number => {
    const id = nodes.length;
    if (s.leaf) {
      const x =
        margin + (leafIndex++ * (100 - 2 * margin)) / Math.max(1, want - 1);
      nodes.push({
        kind: "chute",
        id,
        x: want === 1 ? 50 : x,
        y: CONVEYOR.BOTTOM,
        colour: 0,
      });
      return id;
    }
    nodes.push({
      kind: "switch",
      id,
      x: 0,
      y: CONVEYOR.TOP + level * rowGap,
      out: [-1, -1],
      way: rng() < 0.5 ? 0 : 1,
      flipper: false,
    });
    const l = place(s.l, level + 1);
    const r = place(s.r, level + 1);
    const node = nodes[id] as Switch;
    node.out = [l, r];
    node.x = (nodes[l]!.x + nodes[r]!.x) / 2;
    return id;
  };
  place(root, 0);

  // Colours: one per chute while there are enough, each colour at least once.
  const chutes = nodes.filter((n): n is Chute => n.kind === "chute");
  const palette = shuffle(
    Array.from({ length: COLOURS }, (_, i) => i),
    rng,
  ).slice(0, Math.min(COLOURS, chutes.length));
  const order = shuffle(chutes, rng);
  order.forEach((c, i) => (c.colour = palette[i % palette.length]!));

  // Flippers from shift 4: one, then up to two.
  const switches = nodes.filter((n): n is Switch => n.kind === "switch");
  const flippers = shift >= 7 ? 2 : shift >= 4 ? 1 : 0;
  for (const s of shuffle(switches, rng).slice(
    0,
    Math.min(flippers, switches.length - 1),
  ))
    s.flipper = true;

  return { nodes, root: 0, colours: palette };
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
export function beltPoints(
  layout: Layout,
  from: number,
  to: number,
): Array<[number, number]> {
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
    length += Math.hypot(
      points[i]![0] - points[i - 1]![0],
      points[i]![1] - points[i - 1]![1],
    );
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
    layout: { nodes: [], root: 0, colours: [] },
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
    over: false,
    nextId: 1,
    events: [],
  };
  startShift(state, firstShift, rng);
  return state;
}

function startShift(state: ConveyorState, shift: number, rng: Rng): void {
  state.shift = shift;
  state.layout = makeLayout(shift, rng);
  state.crates = [];
  state.total = cratesFor(shift);
  state.queue = state.total;
  state.delivered = 0;
  state.speed = speedFor(shift);
  state.nextIn = 0.6;
  state.mistakes = 0;
  state.pause = 0;
  state.events.push({ type: "shift-start", shift });
}

/** Flips a switch. False when there is no such switch or the run isn't on. */
export function flip(state: ConveyorState, node: number): boolean {
  const n = state.layout.nodes[node];
  if (!n || n.kind !== "switch" || state.over || state.pause > 0) return false;
  n.way = n.way === 0 ? 1 : 0;
  state.events.push({ type: "flip", node });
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
    if (n.kind !== "switch") continue;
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
    if (n.kind === "chute") return node;
    node = n.out[n.way];
  }
}

function pickColour(state: ConveyorState, rng: Rng): number {
  const colours = state.layout.colours;
  // Avoid long runs of one colour: re-roll once if it matches the last crate.
  const last = state.crates[state.crates.length - 1]?.colour;
  let c = colours[Math.floor(rng() * colours.length)]!;
  if (c === last) c = colours[Math.floor(rng() * colours.length)]!;
  return c;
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
      state.crates.push({
        id: state.nextId++,
        colour: pickColour(state, rng),
        gold: state.shift >= 2 && rng() < 0.08,
        from: -1,
        to: state.layout.root,
        d: 0,
      });
      state.nextIn += gapFor(state.shift) / state.speed;
    }
  }

  const move = state.speed * dt;
  for (const crate of [...state.crates]) {
    crate.d += move;
    for (;;) {
      const length = beltLength(beltPoints(state.layout, crate.from, crate.to));
      if (crate.d < length) break;
      const node = state.layout.nodes[crate.to]!;
      if (node.kind === "chute") {
        arrive(state, crate, node);
        break;
      }
      crate.d -= length;
      crate.from = node.id;
      crate.to = node.out[node.way];
      if (node.flipper) {
        node.way = node.way === 0 ? 1 : 0;
        state.events.push({ type: "auto-flip", node: node.id });
      }
    }
    if (state.over) return;
  }

  if (state.queue === 0 && state.crates.length === 0 && state.pause <= 0) {
    const bonus =
      CONVEYOR.POINTS_SHIFT * state.shift +
      (state.mistakes === 0 ? CONVEYOR.POINTS_PERFECT : 0);
    state.score += bonus;
    state.cleared.push({ shift: state.shift, mistakes: state.mistakes });
    if (state.mistakes === 0)
      state.lives = Math.min(CONVEYOR.LIVES, state.lives + 1);
    state.events.push({
      type: "shift-clear",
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
  if (chute.colour === crate.colour) {
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const points =
      (CONVEYOR.POINTS_CRATE +
        Math.min(state.streak, CONVEYOR.STREAK_CAP) * CONVEYOR.POINTS_STREAK) *
      (crate.gold ? CONVEYOR.GOLD_MULTIPLIER : 1);
    state.score += points;
    state.events.push({
      type: "deliver",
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
  state.events.push({ type: "wrong", crate, chute: chute.id });
  if (state.lives <= 0) {
    state.over = true;
    state.events.push({ type: "over" });
  }
}

/** Takes the events since the last call. */
export function drain(state: ConveyorState): ConveyorEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}
