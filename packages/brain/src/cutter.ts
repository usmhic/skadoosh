import { int, pick, shuffle, type Random } from "./random";

/**
 * Cookie Cutter: a shape is cut from the dough. Which cutters made it? A cutter can be turned
 * but not flipped over, so a mirror image never fits. A game of turning shapes in your head.
 */

export type Cell = readonly [number, number];
export type Shape = readonly Cell[];

/** Move a shape so its smallest x and y are 0, and sort its cells. */
export function normalise(shape: Shape): Shape {
  const minX = Math.min(...shape.map(([x]) => x));
  const minY = Math.min(...shape.map(([, y]) => y));
  return shape
    .map(([x, y]) => [x - minX, y - minY] as const)
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

export function rotate(shape: Shape, quarterTurns = 1): Shape {
  let out = shape;
  for (let i = 0; i < ((quarterTurns % 4) + 4) % 4; i++)
    out = out.map(([x, y]) => [-y, x] as const);
  return normalise(out);
}

export function mirror(shape: Shape): Shape {
  return normalise(shape.map(([x, y]) => [-x, y] as const));
}

const key = (shape: Shape) =>
  normalise(shape)
    .map(([x, y]) => `${x},${y}`)
    .join(" ");

/** True when `b` is `a` turned (never flipped). */
export function sameShape(a: Shape, b: Shape): boolean {
  if (a.length !== b.length) return false;
  const target = key(b);
  return [0, 1, 2, 3].some((t) => key(rotate(a, t)) === target);
}

/** True when `b` is `a` turned or flipped. */
export function sameUpToMirror(a: Shape, b: Shape): boolean {
  return sameShape(a, b) || sameShape(mirror(a), b);
}

function neighbours([x, y]: Cell): Cell[] {
  return [
    [x + 1, y],
    [x - 1, y],
    [x, y + 1],
    [x, y - 1],
  ];
}

function connected(shape: Shape): boolean {
  const keys = new Set(shape.map(([x, y]) => `${x},${y}`));
  const seen = new Set<string>();
  const stack = [shape[0]!];
  while (stack.length) {
    const c = stack.pop()!;
    const k = `${c[0]},${c[1]}`;
    if (seen.has(k) || !keys.has(k)) continue;
    seen.add(k);
    stack.push(...neighbours(c));
  }
  return seen.size === shape.length;
}

/** Grow a random shape cell by cell. */
export function growShape(cells: number, rnd: Random): Shape {
  const shape: Cell[] = [[0, 0]];
  const has = (c: Cell) => shape.some(([x, y]) => x === c[0] && y === c[1]);
  while (shape.length < cells) {
    const options = shape.flatMap(neighbours).filter((c) => !has(c));
    shape.push(pick(rnd, options));
  }
  return normalise(shape);
}

/** Move one cell somewhere else so the shape stays in one piece but becomes a new shape. */
function nudge(shape: Shape, rnd: Random): Shape | null {
  for (let tries = 0; tries < 40; tries++) {
    const i = int(rnd, 0, shape.length - 1);
    const rest = shape.filter((_, j) => j !== i);
    const has = (c: Cell) => rest.some(([x, y]) => x === c[0] && y === c[1]);
    const spots = rest
      .flatMap(neighbours)
      .filter(
        (c) => !has(c) && !(c[0] === shape[i]![0] && c[1] === shape[i]![1]),
      );
    if (!spots.length) continue;
    const next = normalise([...rest, pick(rnd, spots)]);
    if (connected(next) && !sameUpToMirror(next, shape)) return next;
  }
  return null;
}

export interface CutterRound {
  /** The hole in the dough. */
  target: Shape;
  /** Cutters to choose from, already turned at random. */
  options: Shape[];
  /** Indexes of the options that fit. */
  fits: number[];
}

export function cellsFor(level: number): number {
  return Math.min(8, 4 + Math.floor((level - 1) / 2));
}

/**
 * Four cutters: one or two that fit (turned), the mirror image (turned too), and a near miss
 * that differs by one cell. The target shape is always one whose mirror image is different.
 */
export function makeCutters(level: number, rnd: Random): CutterRound {
  const cells = cellsFor(level);
  let target = growShape(cells, rnd);
  while (sameShape(target, mirror(target))) target = growShape(cells, rnd);
  const turned = (s: Shape) => rotate(s, int(rnd, 0, 3));
  const right = level >= 4 && rnd.next() < 0.5 ? 2 : 1;
  const options: Array<{ shape: Shape; fits: boolean }> = [];
  for (let i = 0; i < right; i++)
    options.push({ shape: turned(target), fits: true });
  options.push({ shape: turned(mirror(target)), fits: false });
  while (options.length < 4) {
    const base = rnd.next() < 0.5 ? target : mirror(target);
    const near = nudge(base, rnd);
    if (near && !options.some((o) => sameShape(o.shape, near)))
      options.push({ shape: turned(near), fits: false });
  }
  const order = shuffle(rnd, options);
  return {
    target: turned(target),
    options: order.map((o) => o.shape),
    fits: order.flatMap((o, i) => (o.fits ? [i] : [])),
  };
}
