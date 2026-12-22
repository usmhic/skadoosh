/**
 * Foggy Valley. A hiker is lost in fog on a hillside and wants the village at the bottom of the
 * valley. The fog hides the land; all the hiker can feel is the slope underfoot. So every step
 * goes downhill, and its length is the slope times the stride the player picks. Too short a stride
 * and night falls before the village; too long and the hiker overshoots and ends up higher than
 * before.
 *
 * Later chapters add hollows to roll through (with a run-up, momentum), a long narrow valley in two
 * directions, and finally a valley made from data: the hiker's place is the slope of a line, the
 * height is how badly the line fits the points, and each step feels the slope from a few points at
 * a time.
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

export interface Dip {
  at: number;
  depth: number;
  width: number;
}

export type Land =
  /** A smooth valley along one line: a(x − m)², less any dips. */
  | { kind: 'line'; a: number; m: number; dips: Dip[] }
  /** A valley in two directions: a(x − mx)² + b(y − my)². */
  | { kind: 'bowl'; a: number; b: number; mx: number; my: number }
  /** Fitting y = w·x to points: the height is the mean squared error. */
  | { kind: 'fit'; points: Array<[number, number]> };

export interface LevelSpec {
  level: number;
  chapter: number;
  land: Land;
  start: number[];
  /** Strides on offer: the learning rate. */
  strides: number[];
  /** Run-ups on offer: momentum, 0 for none. */
  runs: number[];
  /** Points felt per step, for fit lessons. */
  batches: number[];
  /** Steps before night falls; for fit lessons, points the hiker may feel in all. */
  budget: number;
  /** How close to the lowest height counts as the village. */
  tolerance: number;
  seed: number;
}

export interface Choice {
  stride: number;
  run: number;
  batch: number;
}

// ── The land ─────────────────────────────────────────────────────────────

export function height(land: Land, p: readonly number[]): number {
  if (land.kind === 'line') {
    const x = p[0]!;
    let h = land.a * (x - land.m) ** 2;
    for (const d of land.dips) h -= d.depth * Math.exp(-((x - d.at) ** 2) / (2 * d.width ** 2));
    return h;
  }
  if (land.kind === 'bowl')
    return land.a * (p[0]! - land.mx) ** 2 + land.b * (p[1]! - land.my) ** 2;
  return mse(land.points, p[0]!);
}

const mse = (points: ReadonlyArray<[number, number]>, w: number) =>
  points.reduce((s, [x, y]) => s + (w * x - y) ** 2, 0) / points.length;

/** The slope underfoot: the gradient, from some of the points in a fit lesson. */
export function slope(
  land: Land,
  p: readonly number[],
  points?: ReadonlyArray<[number, number]>,
): number[] {
  if (land.kind === 'line') {
    const x = p[0]!;
    let g = 2 * land.a * (x - land.m);
    for (const d of land.dips)
      g +=
        d.depth * ((x - d.at) / d.width ** 2) * Math.exp(-((x - d.at) ** 2) / (2 * d.width ** 2));
    return [g];
  }
  if (land.kind === 'bowl') return [2 * land.a * (p[0]! - land.mx), 2 * land.b * (p[1]! - land.my)];
  const pts = points ?? land.points;
  const w = p[0]!;
  return [pts.reduce((s, [x, y]) => s + 2 * x * (w * x - y), 0) / pts.length];
}

/** The lowest height the land has, found by a fine search (and exactly for the smooth kinds). */
export function lowest(land: Land): { at: number[]; height: number } {
  if (land.kind === 'bowl') return { at: [land.mx, land.my], height: 0 };
  if (land.kind === 'fit') {
    const sxy = land.points.reduce((s, [x, y]) => s + x * y, 0);
    const sxx = land.points.reduce((s, [x]) => s + x * x, 0);
    const w = sxy / sxx;
    return { at: [w], height: mse(land.points, w) };
  }
  let best = { at: [0], height: Infinity };
  for (let x = 0; x <= 100; x += 0.05) {
    const h = height(land, [x]);
    if (h < best.height) best = { at: [x], height: h };
  }
  return best;
}

// ── The hike ─────────────────────────────────────────────────────────────

export interface Hike {
  /** Where the hiker stood after each step, the start first. */
  path: number[][];
  heights: number[];
  /** The first step from which the hiker stayed in the village; null if it never settled. */
  arrived: number | null;
  /** The hiker was thrown off the map. */
  lost: boolean;
}

/** Steps a fit lesson can afford: its budget of points, felt `batch` at a time. */
export const stepsFor = (spec: LevelSpec, batch: number) =>
  spec.land.kind === 'fit' ? Math.floor(spec.budget / batch) : spec.budget;

/**
 * Walks the hike: each step feels the slope and moves against it, by the stride; with a run-up,
 * part of the last step carries on into the next (momentum).
 */
export function hike(spec: LevelSpec, choice: Choice): Hike {
  const land = spec.land;
  const low = lowest(land).height;
  const rng = seeded(spec.seed);
  let p = [...spec.start];
  let v = p.map(() => 0);
  const path = [[...p]];
  const heights = [height(land, p)];
  let lost = false;
  const steps = stepsFor(spec, choice.batch);
  for (let i = 0; i < steps; i++) {
    let points: Array<[number, number]> | undefined;
    if (land.kind === 'fit') {
      points = [];
      for (let k = 0; k < choice.batch; k++)
        points.push(land.points[Math.floor(rng() * land.points.length)]!);
    }
    const g = slope(land, p, points);
    v = v.map((vi, k) => choice.run * vi - choice.stride * g[k]!);
    p = p.map((pi, k) => pi + v[k]!);
    const h = height(land, p);
    if (!Number.isFinite(h) || p.some((x) => Math.abs(x) > 1e4)) {
      lost = true;
      break;
    }
    path.push([...p]);
    heights.push(h);
  }
  // Arrived: in the village at the end, and counted from the step after which it stayed there.
  let arrived: number | null = null;
  if (!lost && heights[heights.length - 1]! - low <= spec.tolerance) {
    arrived = heights.length - 1;
    while (arrived > 0 && heights[arrived - 1]! - low <= spec.tolerance) arrived--;
  }
  return { path, heights, arrived, lost };
}

/** Every choice the lesson offers. */
export function choices(spec: LevelSpec): Choice[] {
  const out: Choice[] = [];
  for (const stride of spec.strides)
    for (const run of spec.runs) for (const batch of spec.batches) out.push({ stride, run, batch });
  return out;
}

/** How much of the budget arriving took: steps, or for fit lessons, points felt. */
export const costOf = (spec: LevelSpec, h: Hike, choice: Choice) =>
  h.arrived === null ? Infinity : spec.land.kind === 'fit' ? h.arrived * choice.batch : h.arrived;

/** The cheapest arrival any choice manages. */
export function bestCost(spec: LevelSpec): number {
  return Math.min(...choices(spec).map((c) => costOf(spec, hike(spec, c), c)));
}

/** Stars for arriving: three near the best possible, fewer the longer it took. */
export function starsFor(cost: number, best: number): 0 | 1 | 2 | 3 {
  if (!Number.isFinite(cost)) return 0;
  return cost <= Math.ceil(best * 1.25) ? 3 : cost <= best * 2 ? 2 : 1;
}
