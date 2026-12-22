/**
 * Night Flock: by day, a meadow of white and dark sheep. Plant fence posts to split the meadow so
 * the white sheep are on one side and the dark ones on the other. When the gate closes, a new
 * flock wanders in from the same meadow at night, and the fence is judged on how many of the
 * night flock it puts on the right side.
 *
 * Underneath, the meadow is a classification problem. Where a sheep stands is its two features,
 * its wool is its label, the day flock is training data, the night flock is test data, the fence
 * is the decision boundary, and the number of posts is the model's complexity. The day count is
 * training accuracy and the night count test accuracy. Each level has a hidden true edge, and
 * some sheep wander to the wrong side of it, which is noise no fence should chase.
 *
 * The meadow is 100 by 100, x to the right and y down.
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

export const MEADOW = 100;

export const FLOCK = {
  /** Sheep in the night flock that judges a fence. */
  NIGHT: 80,
  /** Points for each night sheep on the right side. */
  POINTS_SHEEP: 10,
  /** Bonus for three stars. */
  POINTS_THREE_STARS: 100,
  /** What a lantern costs, in points. */
  POINTS_LANTERN: 40,
  /** Sheep a lantern shows in the fog. */
  LANTERN_SHOWS: 6,
  /** Posts stay this far inside the meadow. */
  EDGE: 2,
} as const;

export interface Pt {
  x: number;
  y: number;
}

/** 0 is a white sheep, 1 a dark one. */
export type Wool = 0 | 1;

export interface Sheep extends Pt {
  id: number;
  wool: Wool;
}

/**
 * The hidden true edge of a level's meadow. Each says which side is dark.
 * - line: through a and b; dark on the left as you walk from a to b (y down).
 * - round: a circle centred on the meadow's edge or a corner; dark inside it.
 * - wave: y = mid + amp * sin(2 pi (x / period) + phase); dark below it.
 * - vee: y = top + slope * |x - tip|; dark below it.
 */
export type Truth =
  | { kind: "line"; a: Pt; b: Pt }
  | { kind: "round"; c: Pt; r: number }
  | { kind: "wave"; mid: number; amp: number; period: number; phase: number }
  | { kind: "vee"; tip: number; top: number; slope: number };

export interface LevelSpec {
  level: number;
  /** 1 to 4: straight fences, wanderers, curved meadows, fog. */
  chapter: number;
  truth: Truth;
  /** Share of sheep that wander to the wrong side of the true edge. */
  noise: number;
  /** Sheep in the day flock. */
  day: number;
  /** In the fog, how many of the day flock can be seen at first; otherwise all of them. */
  seen: number;
  lanterns: number;
  maxPosts: number;
}

// ---------------------------------------------------------------------------------------------
// The true edge

export function trueWool(truth: Truth, p: Pt): Wool {
  switch (truth.kind) {
    case "line": {
      const { a, b } = truth;
      const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
      return cross < 0 ? 1 : 0;
    }
    case "round":
      return Math.hypot(p.x - truth.c.x, p.y - truth.c.y) < truth.r ? 1 : 0;
    case "wave":
      return p.y > waveY(truth, p.x) ? 1 : 0;
    case "vee":
      return p.y > truth.top + truth.slope * Math.abs(p.x - truth.tip) ? 1 : 0;
  }
}

function waveY(t: Extract<Truth, { kind: "wave" }>, x: number): number {
  return t.mid + t.amp * Math.sin((2 * Math.PI * x) / t.period + t.phase);
}

/** Points along the true edge inside the meadow, for drawing it and for a fence that follows it. */
export function truthPath(truth: Truth, n = 24): Pt[] {
  switch (truth.kind) {
    case "line":
      return [truth.a, truth.b];
    case "round": {
      // The arc of the circle that lies in the meadow, from one end to the other.
      const { c, r } = truth;
      const steps = 144;
      const at = (i: number) => {
        const a = (2 * Math.PI * i) / steps;
        return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
      };
      const ok = (p: Pt) =>
        p.x >= -1e-9 &&
        p.x <= MEADOW + 1e-9 &&
        p.y >= -1e-9 &&
        p.y <= MEADOW + 1e-9;
      const out = Array.from({ length: steps }, (_, i) => i).findIndex(
        (i) => !ok(at(i)),
      );
      const arc: Pt[] = [];
      for (let k = 1; k <= steps; k++) {
        const p = at((out + k) % steps);
        if (ok(p)) arc.push(p);
      }
      const keep = Math.max(2, n);
      return Array.from(
        { length: keep },
        (_, i) => arc[Math.round((i * (arc.length - 1)) / (keep - 1))]!,
      );
    }
    case "wave":
      return Array.from({ length: n }, (_, i) => {
        const x = (MEADOW * i) / (n - 1);
        return { x, y: waveY(truth, x) };
      });
    case "vee":
      return [0, truth.tip, MEADOW].map((x) => ({
        x,
        y: truth.top + truth.slope * Math.abs(x - truth.tip),
      }));
  }
}

// ---------------------------------------------------------------------------------------------
// Levels

const line = (ax: number, ay: number, bx: number, by: number): Truth => ({
  kind: "line",
  a: { x: ax, y: ay },
  b: { x: bx, y: by },
});

/** [truth, noise, day flock, first seen, lanterns, posts] for each level, in chapters of five. */
const LEVELS: Array<[Truth, number, number, number, number, number]> = [
  // Chapter 1: straight fences, no wanderers.
  [line(0, 46, 100, 56), 0, 24, 24, 0, 2],
  [line(58, 0, 42, 100), 0, 20, 20, 0, 2],
  [line(0, 18, 100, 86), 0, 16, 16, 0, 2],
  [line(0, 72, 100, 30), 0, 14, 14, 0, 2],
  [line(30, 100, 72, 0), 0, 10, 10, 0, 2],
  // Chapter 2: wanderers, and more posts than are good for you.
  [line(0, 50, 100, 44), 0.1, 30, 30, 0, 8],
  [line(0, 24, 100, 78), 0.12, 28, 28, 0, 8],
  [line(52, 0, 40, 100), 0.15, 26, 26, 0, 8],
  [
    { kind: "wave", mid: 50, amp: 6, period: 200, phase: 0.6 },
    0.1,
    30,
    30,
    0,
    8,
  ],
  [line(0, 62, 100, 38), 0.18, 26, 26, 0, 8],
  // Chapter 3: curved meadows.
  [{ kind: "round", c: { x: 50, y: 100 }, r: 44 }, 0.04, 30, 30, 0, 10],
  [
    { kind: "wave", mid: 50, amp: 18, period: 100, phase: 0 },
    0.05,
    34,
    34,
    0,
    10,
  ],
  [{ kind: "vee", tip: 50, top: 28, slope: 0.9 }, 0.06, 32, 32, 0, 10],
  [{ kind: "round", c: { x: 0, y: 50 }, r: 40 }, 0.08, 30, 30, 0, 10],
  [
    { kind: "wave", mid: 52, amp: 14, period: 60, phase: 1 },
    0.08,
    40,
    40,
    0,
    10,
  ],
  // Chapter 4: fog. Only a few sheep show until a lantern is lit.
  [line(0, 40, 100, 60), 0.05, 26, 6, 3, 6],
  [line(40, 0, 64, 100), 0.08, 24, 6, 3, 6],
  [{ kind: "round", c: { x: 0, y: 0 }, r: 60 }, 0.05, 32, 8, 4, 8],
  [
    { kind: "wave", mid: 50, amp: 16, period: 100, phase: 2 },
    0.06,
    32,
    8,
    4,
    8,
  ],
  [{ kind: "vee", tip: 46, top: 30, slope: 0.8 }, 0.08, 32, 8, 4, 8],
];

export const LEVEL_COUNT = LEVELS.length;
export const CHAPTER_LEVELS = 5;

export function chapterOf(level: number): number {
  return Math.ceil(level / CHAPTER_LEVELS);
}

/** The last level of a chapter, where its Field Report waits. */
export function endsChapter(level: number): boolean {
  return level % CHAPTER_LEVELS === 0;
}

export function levelSpec(level: number): LevelSpec {
  const n = Math.max(1, Math.min(LEVEL_COUNT, Math.floor(level)));
  const [truth, noise, day, seen, lanterns, maxPosts] = LEVELS[n - 1]!;
  return {
    level: n,
    chapter: chapterOf(n),
    truth,
    noise,
    day,
    seen,
    lanterns,
    maxPosts,
  };
}

// ---------------------------------------------------------------------------------------------
// Flocks

let nextId = 1;

/**
 * A flock drawn from the meadow: each sheep somewhere at random, wearing the wool of its side of
 * the true edge, except the few that wander to the other side.
 */
export function drawFlock(spec: LevelSpec, size: number, rng: Rng): Sheep[] {
  const pad = 3;
  return Array.from({ length: size }, () => {
    const p = {
      x: pad + rng() * (MEADOW - 2 * pad),
      y: pad + rng() * (MEADOW - 2 * pad),
    };
    const truth = trueWool(spec.truth, p);
    const wool: Wool = rng() < spec.noise ? ((1 - truth) as Wool) : truth;
    return { ...p, id: nextId++, wool };
  });
}

// ---------------------------------------------------------------------------------------------
// Fences

/**
 * Where a fence's ends meet the meadow's edge: each end runs on in a straight line, the way its
 * last stretch points, until it reaches the edge.
 */
function reach(from: Pt, toward: Pt): Pt {
  let dx = from.x - toward.x;
  let dy = from.y - toward.y;
  if (Math.abs(dx) + Math.abs(dy) < 1e-9) dx = 1;
  let t = Infinity;
  if (dx > 0) t = Math.min(t, (MEADOW - from.x) / dx);
  if (dx < 0) t = Math.min(t, -from.x / dx);
  if (dy > 0) t = Math.min(t, (MEADOW - from.y) / dy);
  if (dy < 0) t = Math.min(t, -from.y / dy);
  return {
    x: clamp(from.x + dx * t, 0, MEADOW),
    y: clamp(from.y + dy * t, 0, MEADOW),
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** Keeps a post inside the meadow. */
export function placePost(p: Pt): Pt {
  return {
    x: clamp(p.x, FLOCK.EDGE, MEADOW - FLOCK.EDGE),
    y: clamp(p.y, FLOCK.EDGE, MEADOW - FLOCK.EDGE),
  };
}

/** The whole fence, from the meadow's edge, through every post, to the edge again. */
export function fenceLine(posts: Pt[]): Pt[] {
  if (posts.length < 2) return posts;
  const first = reach(posts[0]!, posts[1]!);
  const last = reach(posts[posts.length - 1]!, posts[posts.length - 2]!);
  return [first, ...posts, last];
}

/** How far along the meadow's edge a point on it is, clockwise from the top-left corner. */
function around(p: Pt): number {
  const e = 1e-6;
  if (p.y <= e) return p.x;
  if (p.x >= MEADOW - e) return MEADOW + p.y;
  if (p.y >= MEADOW - e) return 2 * MEADOW + (MEADOW - p.x);
  return 3 * MEADOW + (MEADOW - p.y);
}

const CORNERS: Array<[number, Pt]> = [
  [0, { x: 0, y: 0 }],
  [MEADOW, { x: MEADOW, y: 0 }],
  [2 * MEADOW, { x: MEADOW, y: MEADOW }],
  [3 * MEADOW, { x: 0, y: MEADOW }],
];

/**
 * One side of the fence as a shape: the fence, then clockwise round the meadow's edge from where
 * it leaves back to where it came in.
 */
export function fenceSide(posts: Pt[]): Pt[] {
  const fence = fenceLine(posts);
  if (fence.length < 2) return [];
  const start = around(fence[0]!);
  const end = around(fence[fence.length - 1]!);
  const span = (start - end + 4 * MEADOW) % (4 * MEADOW);
  const corners = CORNERS.map(([t, p]) => ({
    d: (t - end + 4 * MEADOW) % (4 * MEADOW),
    p,
  }))
    .filter(({ d }) => d > 0 && d < span)
    .sort((a, b) => a.d - b.d)
    .map(({ p }) => p);
  return [...fence, ...corners];
}

function inside(shape: Pt[], p: Pt): boolean {
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const a = shape[i]!;
    const b = shape[j]!;
    if (
      a.y > p.y !== b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    )
      hit = !hit;
  }
  return hit;
}

/** Which side of the fence a point is on: 1 for the side fenceSide draws, else 0. */
export function sideOf(posts: Pt[], p: Pt): 0 | 1 {
  return inside(fenceSide(posts), p) ? 1 : 0;
}

/**
 * A fence sorts by putting each side's wool on it: the side fenceSide draws is dark when that
 * fits the day flock better. Returns true when that side is the dark one.
 */
export function darkSide(posts: Pt[], flock: Sheep[]): boolean {
  let right = 0;
  for (const s of flock) if (sideOf(posts, s) === s.wool) right++;
  return right * 2 >= flock.length;
}

/** The wool a fence says a sheep at p should have. */
export function predict(posts: Pt[], dark: boolean, p: Pt): Wool {
  const side = sideOf(posts, p);
  return (dark ? side : 1 - side) as Wool;
}

/** How many of a flock a fence puts on the right side. */
export function countRight(posts: Pt[], dark: boolean, flock: Sheep[]): number {
  let n = 0;
  for (const s of flock) if (predict(posts, dark, s) === s.wool) n++;
  return n;
}

/** A fence that follows the true edge, with about n posts. */
export function trueFence(truth: Truth, n: number): Pt[] {
  const path = truthPath(truth, Math.max(2, n));
  return path.map(placePost);
}

/** A fence to start a level with: two posts straight across the middle. */
export function startFence(): Pt[] {
  return [
    { x: 22, y: 50 },
    { x: 78, y: 50 },
  ];
}

/** A post added halfway along the fence's longest stretch between posts. */
export function addPost(posts: Pt[]): Pt[] {
  if (posts.length < 2) return [...posts, { x: 50, y: 50 }];
  let best = 0;
  let longest = -1;
  for (let i = 0; i < posts.length - 1; i++) {
    const a = posts[i]!;
    const b = posts[i + 1]!;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d > longest) {
      longest = d;
      best = i;
    }
  }
  const a = posts[best]!;
  const b = posts[best + 1]!;
  // Nudged off the line, so the new post shows as a bend the player can pull.
  const mid = {
    x: (a.x + b.x) / 2 + (b.y - a.y) * 0.08,
    y: (a.y + b.y) / 2 - (b.x - a.x) * 0.08,
  };
  return [
    ...posts.slice(0, best + 1),
    placePost(mid),
    ...posts.slice(best + 1),
  ];
}

/** The fence with one post taken out, keeping at least two. */
export function removePost(posts: Pt[], index: number): Pt[] {
  if (posts.length <= 2) return posts;
  return posts.filter((_, i) => i !== index);
}

// ---------------------------------------------------------------------------------------------
// Playing a level

export interface FlockState {
  spec: LevelSpec;
  /** The whole day flock; in the fog only the first `seen` of it show. */
  day: Sheep[];
  seen: number;
  lanternsLeft: number;
  posts: Pt[];
}

export function createGame(spec: LevelSpec, rng: Rng): FlockState {
  // Redraw a day flock that is nearly all one wool, so there's always something to split.
  let day = drawFlock(spec, spec.day, rng);
  for (let tries = 0; tries < 20; tries++) {
    const dark = day.slice(0, spec.seen).filter((s) => s.wool === 1).length;
    const share = dark / spec.seen;
    if (share >= 0.25 && share <= 0.75) break;
    day = drawFlock(spec, spec.day, rng);
  }
  return {
    spec,
    day,
    seen: spec.seen,
    lanternsLeft: spec.lanterns,
    posts: startFence(),
  };
}

export function visible(state: FlockState): Sheep[] {
  return state.day.slice(0, state.seen);
}

/** Lights a lantern: six more of the day flock show. False when none are left. */
export function lightLantern(state: FlockState): boolean {
  if (state.lanternsLeft <= 0 || state.seen >= state.day.length) return false;
  state.lanternsLeft--;
  state.seen = Math.min(state.day.length, state.seen + FLOCK.LANTERN_SHOWS);
  return true;
}

/** The fence's day count: how many of the sheep in sight it puts on the right side. */
export function dayCount(state: FlockState): { right: number; of: number } {
  const flock = visible(state);
  const dark = darkSide(state.posts, flock);
  return { right: countRight(state.posts, dark, flock), of: flock.length };
}

export interface NightResult {
  night: Sheep[];
  /** For each night sheep, whether the fence put it on the right side. */
  right: boolean[];
  held: number;
  /** What the true edge itself held on the same night: the best any fence could do. */
  best: number;
  dayRight: number;
  dayOf: number;
  /** True when the side fenceSide draws is the dark one. */
  dark: boolean;
  stars: 0 | 1 | 2 | 3;
  score: number;
  lanternsUsed: number;
  posts: number;
}

/**
 * Closes the gate: a new flock comes in from the same meadow, and the fence is judged on it,
 * beside what the true edge would have held on the same night.
 */
export function closeGate(state: FlockState, rng: Rng): NightResult {
  const flock = visible(state);
  const dark = darkSide(state.posts, flock);
  const night = drawFlock(state.spec, FLOCK.NIGHT, rng);
  const right = night.map((s) => predict(state.posts, dark, s) === s.wool);
  const held = right.filter(Boolean).length;
  const best = night.filter(
    (s) => trueWool(state.spec.truth, s) === s.wool,
  ).length;
  const stars = starsFor(held, best);
  const lanternsUsed = state.spec.lanterns - state.lanternsLeft;
  const score = Math.max(
    0,
    held * FLOCK.POINTS_SHEEP +
      (stars === 3 ? FLOCK.POINTS_THREE_STARS : 0) -
      lanternsUsed * FLOCK.POINTS_LANTERN,
  );
  return {
    night,
    right,
    held,
    best,
    dayRight: countRight(state.posts, dark, flock),
    dayOf: flock.length,
    dark,
    stars,
    score,
    lanternsUsed,
    posts: state.posts.length,
  };
}

/**
 * Stars by how close the fence came to the true edge on the same night: within 4 sheep of 80 for
 * three, 10 for two, 18 for one. Further off, the night flock got through.
 */
export function starsFor(held: number, best: number): 0 | 1 | 2 | 3 {
  const gap = best - held;
  if (gap <= 4) return 3;
  if (gap <= 10) return 2;
  if (gap <= 18) return 1;
  return 0;
}
