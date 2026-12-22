/**
 * Conveyor Panic. Crates ride a belt down from the top of the screen through a tree of points
 * (switches) to the bays along the bottom. Each bay's plate says which crates it takes, by their
 * traits: big or small, heavy or light, a red or blue sticker, fragile or sturdy. A crate in the
 * wrong bay costs a life; three and the run ends.
 *
 * Every point asks one yes-or-no question about the crate in front of it, and sends it right for
 * yes and left for no. Tap a point to change its question. So the player is building a decision
 * tree: which question to ask first, which to ask on each branch, and which traits to ignore. The
 * game never says so until a Field Report does.
 *
 * A run is a string of shifts, in four chapters of three:
 *  1. One question: a single point, then two levels asking the same question.
 *  2. Branches: each side of the tree may need its own question, and some bays sit higher up.
 *  3. Deeper trees: three levels of questions.
 *  4. Noise: traits that no bay cares about, more crates and a faster belt.
 * Each shift starts held, so the points can be set before the belt runs. After shift 12 the last
 * chapter carries on, faster. Clear a shift with no mistakes for three stars and a life back.
 *
 * The world is 100 by 100 units; the runner stretches it to the screen. Crates move along each
 * belt at the shift's speed, in units a second, and are routed by the question a point asks when
 * they reach it, so a question can be changed right up to the last moment.
 */

export const CONVEYOR = {
  LIVES: 3,
  /** Points for a crate in the right bay, before the streak bonus. */
  POINTS_CRATE: 10,
  /** Extra points per crate in the current streak, capped. */
  POINTS_STREAK: 2,
  STREAK_CAP: 20,
  GOLD_MULTIPLIER: 3,
  POINTS_SHIFT: 25,
  POINTS_PERFECT: 50,
  /** Seconds between shifts, while the new belts swing in. */
  INTERMISSION: 1.8,
  /** Where the top point and the bays sit. */
  TOP: 16,
  BOTTOM: 90,
  /** How far above the top point crates appear. */
  ENTRY: -6,
} as const;

/** What a crate can be asked about. */
export type Trait = 'big' | 'heavy' | 'red' | 'fragile';
export const TRAITS: readonly Trait[] = ['big', 'heavy', 'red', 'fragile'];
export type Traits = Record<Trait, boolean>;

/** A decision tree: ask a trait, then go to `no` or `yes`; a missing branch is a bay. */
export interface Tree {
  ask: Trait;
  no?: Tree;
  yes?: Tree;
}

export interface Switch {
  kind: 'switch';
  id: number;
  x: number;
  y: number;
  /** Children: [no, yes], drawn [left, right]. */
  out: [number, number];
  /** Which way it points: 0 left, 1 right. */
  way: 0 | 1;
  /** The question the player has it asking; null until one is chosen. */
  question: Trait | null;
  /** The question that sorts every crate right here. */
  truth: Trait;
}

export interface Chute {
  kind: 'chute';
  id: number;
  x: number;
  y: number;
  /** Its number: 0 on the left, counting up to the right. */
  value: number;
  /** The crates it takes: the answers on the way down to it. */
  rule: Partial<Traits>;
}

export type Node = Switch | Chute;

export interface Crate {
  id: number;
  traits: Traits;
  /** The bay it belongs in. */
  value: number;
  gold: boolean;
  /** The belt it is on: from node (or -1 for the entry) to node. */
  from: number;
  to: number;
  /** Distance travelled along that belt. */
  d: number;
}

export interface Layout {
  nodes: Node[];
  /** The top point. */
  root: number;
  /** Points from the top to the deepest bay. */
  depth: number;
  /** Traits that vary on this shift's crates. */
  traits: Trait[];
}

export type ConveyorEvent =
  | { type: 'ask'; node: number; question: Trait }
  | { type: 'route'; node: number; way: 0 | 1 }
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
  | { type: 'release' }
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
  /** The shift waits for the player to release the belt. */
  held: boolean;
  /** Questions changed this shift after the belt started. */
  changes: number;
  cleared: Cleared[];
  over: boolean;
  nextId: number;
  events: ConveyorEvent[];
}

export interface Cleared {
  shift: number;
  mistakes: number;
  delivered: number;
  /** Points in the tree, and its depth. */
  questions: number;
  depth: number;
  /** Traits that varied but no bay cared about. */
  ignored: Trait[];
  /** The tree as the player set it, as text like "big? (no: red?) (yes: red?)". */
  tree: string;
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
  tree: Tree;
  /** Traits that vary on the crates; any not in the tree are noise. */
  traits: Trait[];
  /** Belt speed, in units a second. */
  speed: number;
  /** Belt distance between crates as they appear. */
  gap: number;
  crates: number;
}

const ask = (trait: Trait, no?: Tree, yes?: Tree): Tree => ({ ask: trait, no, yes });

/** Shifts 1 to 12: four chapters of three. */
const SHIFTS: ShiftSpec[] = [
  { tree: ask('big'), traits: ['big'], speed: 13, gap: 34, crates: 8 },
  { tree: ask('red'), traits: ['big', 'red'], speed: 14, gap: 32, crates: 10 },
  {
    tree: ask('big', ask('red'), ask('red')),
    traits: ['big', 'red'],
    speed: 14,
    gap: 34,
    crates: 12,
  },
  {
    tree: ask('heavy', ask('big'), ask('big')),
    traits: ['big', 'heavy', 'red'],
    speed: 14,
    gap: 34,
    crates: 12,
  },
  {
    tree: ask('big', ask('heavy'), ask('red')),
    traits: ['big', 'heavy', 'red'],
    speed: 14,
    gap: 34,
    crates: 12,
  },
  {
    tree: ask('red', undefined, ask('heavy', undefined, ask('big'))),
    traits: ['big', 'heavy', 'red'],
    speed: 15,
    gap: 32,
    crates: 14,
  },
  {
    tree: ask('big', ask('heavy', ask('red'), ask('red')), ask('heavy', ask('red'), ask('red'))),
    traits: ['big', 'heavy', 'red'],
    speed: 13,
    gap: 38,
    crates: 12,
  },
  {
    tree: ask('fragile', ask('big', ask('red'), ask('heavy')), ask('red')),
    traits: ['big', 'heavy', 'red', 'fragile'],
    speed: 13,
    gap: 38,
    crates: 14,
  },
  {
    tree: ask('heavy', ask('red', undefined, ask('big')), ask('fragile', ask('big'), undefined)),
    traits: ['big', 'heavy', 'red', 'fragile'],
    speed: 14,
    gap: 36,
    crates: 14,
  },
  {
    tree: ask('red', ask('big'), ask('big')),
    traits: ['big', 'heavy', 'red', 'fragile'],
    speed: 16,
    gap: 30,
    crates: 16,
  },
  {
    tree: ask('fragile', ask('heavy'), ask('heavy', ask('red'), undefined)),
    traits: ['big', 'heavy', 'red', 'fragile'],
    speed: 16,
    gap: 30,
    crates: 16,
  },
  {
    tree: ask('big', ask('red', undefined, ask('heavy')), ask('heavy', ask('red'), undefined)),
    traits: ['big', 'heavy', 'red', 'fragile'],
    speed: 17,
    gap: 28,
    crates: 18,
  },
];

export const SHIFTS_PER_CHAPTER = 3;
export const CHAPTERS = 4;

/** The rules for a shift. Past shift 12 the last chapter's trees come round again, faster. */
export function shiftSpec(shift: number): ShiftSpec {
  const known = SHIFTS[Math.max(1, shift) - 1];
  if (known) return known;
  const extra = shift - SHIFTS.length;
  const base = SHIFTS[SHIFTS.length - 3 + ((extra - 1) % 3)]!;
  return {
    ...base,
    speed: Math.min(26, base.speed + extra),
    gap: Math.max(22, base.gap - extra),
    crates: Math.min(24, base.crates + extra),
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

export const depthOf = (tree: Tree | undefined): number =>
  tree ? 1 + Math.max(depthOf(tree.no), depthOf(tree.yes)) : 0;

export const questionsIn = (tree: Tree | undefined): number =>
  tree ? 1 + questionsIn(tree.no) + questionsIn(tree.yes) : 0;

/** Every trait a tree asks about. */
export const traitsIn = (tree: Tree | undefined): Set<Trait> =>
  new Set(tree ? [tree.ask, ...traitsIn(tree.no), ...traitsIn(tree.yes)] : []);

/** Which bay (counting leaves from the left) a crate belongs in. */
export function bayFor(tree: Tree, traits: Traits): number {
  const leavesIn = (t: Tree | undefined): number => (t ? leavesIn(t.no) + leavesIn(t.yes) : 1);
  let t: Tree | undefined = tree;
  let offset = 0;
  while (t) {
    if (traits[t.ask]) {
      offset += leavesIn(t.no);
      t = t.yes;
    } else t = t.no;
  }
  return offset;
}

/**
 * The points and bays for a tree: bays evenly along the bottom, numbered from the left, each
 * point above the middle of its two sides, one row per level. Every point starts unset.
 */
export function makeLayout(shift: number, rng: Rng): Layout {
  const spec = shiftSpec(shift);
  const depth = depthOf(spec.tree);
  const leaves = questionsIn(spec.tree) + 1;
  const rowGap = (CONVEYOR.BOTTOM - 14 - CONVEYOR.TOP) / depth;
  const margin = 100 / (leaves * 2);
  const nodes: Node[] = [];
  let value = 0;
  const place = (t: Tree | undefined, level: number, rule: Partial<Traits>): number => {
    const id = nodes.length;
    if (!t) {
      nodes.push({
        kind: 'chute',
        id,
        x: leaves === 1 ? 50 : margin + (value * (100 - 2 * margin)) / (leaves - 1),
        y: CONVEYOR.BOTTOM,
        value: value++,
        rule,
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
      question: null,
      truth: t.ask,
    });
    const l = place(t.no, level + 1, { ...rule, [t.ask]: false });
    const r = place(t.yes, level + 1, { ...rule, [t.ask]: true });
    const node = nodes[id] as Switch;
    node.out = [l, r];
    node.x = (nodes[l]!.x + nodes[r]!.x) / 2;
    return id;
  };
  place(spec.tree, 0, {});
  return { nodes, root: 0, depth, traits: [...spec.traits] };
}

/** The bay with a number. */
export function bayOf(layout: Layout, value: number): Chute {
  return layout.nodes.find((n): n is Chute => n.kind === 'chute' && n.value === value)!;
}

/** The tree as the points are set now, in words: "big? (no: red?) (yes: red?)". */
export function treeText(layout: Layout, id = layout.root): string {
  const n = layout.nodes[id]!;
  if (n.kind === 'chute') return '';
  const q = `${n.question ?? '…'}?`;
  const no = treeText(layout, n.out[0]);
  const yes = treeText(layout, n.out[1]);
  return no || yes ? `${q}${no ? ` (no: ${no})` : ''}${yes ? ` (yes: ${yes})` : ''}` : q;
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
    layout: { nodes: [], root: 0, depth: 1, traits: [] },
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
    held: true,
    changes: 0,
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
  const spec = shiftSpec(shift);
  state.layout = makeLayout(shift, rng);
  state.crates = [];
  state.total = spec.crates;
  state.queue = state.total;
  state.delivered = 0;
  state.speed = spec.speed;
  state.nextIn = 0.6;
  state.mistakes = 0;
  state.pause = 0;
  state.held = true;
  state.changes = 0;
  state.events.push({ type: 'shift-start', shift });
}

/** Starts the belt for a held shift. */
export function release(state: ConveyorState): boolean {
  if (!state.held || state.over || state.pause > 0) return false;
  state.held = false;
  state.events.push({ type: 'release' });
  return true;
}

/**
 * Changes the question a point asks, to the next trait this shift's crates vary in. False when
 * there is no such point or the run isn't on.
 */
export function cycleQuestion(state: ConveyorState, node: number): boolean {
  const n = state.layout.nodes[node];
  if (!n || n.kind !== 'switch' || state.over || state.pause > 0) return false;
  const traits = state.layout.traits;
  const at = n.question ? traits.indexOf(n.question) : -1;
  n.question = traits[(at + 1) % traits.length]!;
  if (!state.held) state.changes++;
  state.events.push({ type: 'ask', node, question: n.question });
  return true;
}

/** Sets a point's question outright, for previews, tests and the start screen. */
export function setQuestion(state: ConveyorState, node: number, question: Trait): void {
  const n = state.layout.nodes[node];
  if (n && n.kind === 'switch') n.question = question;
}

/** The point nearest a spot, within `reach` units, for taps. */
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

/** Which way a point sends a crate: by its question, or the way it points if it has none. */
export function wayFor(n: Switch, crate: Crate): 0 | 1 {
  return n.question ? (crate.traits[n.question] ? 1 : 0) : n.way;
}

/** The bay a crate would reach with the points as they are. */
export function routeOf(state: ConveyorState, crate: Crate): number {
  let node = crate.to;
  for (;;) {
    const n = state.layout.nodes[node]!;
    if (n.kind === 'chute') return node;
    node = n.out[wayFor(n, crate)];
  }
}

/** A crate with random traits among those the shift varies; the rest are off. */
function newTraits(state: ConveyorState, rng: Rng): Traits {
  const traits: Traits = { big: false, heavy: false, red: false, fragile: false };
  for (const t of state.layout.traits) traits[t] = rng() < 0.5;
  return traits;
}

export function step(state: ConveyorState, dt: number, rng: Rng): void {
  if (state.over || state.held) return;
  if (state.pause > 0) {
    state.pause -= dt;
    if (state.pause <= 0) startShift(state, state.shift + 1, rng);
    return;
  }

  if (state.queue > 0) {
    state.nextIn -= dt;
    if (state.nextIn <= 0) {
      state.queue--;
      const traits = newTraits(state, rng);
      state.crates.push({
        id: state.nextId++,
        traits,
        value: bayFor(shiftSpec(state.shift).tree, traits),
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
      const way = wayFor(node, crate);
      if (way !== node.way) state.events.push({ type: 'route', node: node.id, way });
      node.way = way;
      crate.from = node.id;
      crate.to = node.out[way];
    }
    if (state.over) return;
  }

  if (state.queue === 0 && state.crates.length === 0 && state.pause <= 0) {
    const bonus =
      CONVEYOR.POINTS_SHIFT * state.shift + (state.mistakes === 0 ? CONVEYOR.POINTS_PERFECT : 0);
    state.score += bonus;
    const spec = shiftSpec(state.shift);
    const used = traitsIn(spec.tree);
    state.cleared.push({
      shift: state.shift,
      mistakes: state.mistakes,
      delivered: state.delivered,
      questions: questionsIn(spec.tree),
      depth: depthOf(spec.tree),
      ignored: spec.traits.filter((t) => !used.has(t)),
      tree: treeText(state.layout),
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

/** Takes the events since the last call. */
export function drain(state: ConveyorState): ConveyorEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}
