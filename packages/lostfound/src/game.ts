/**
 * Lost & Found. The office shelves everything by what it is like: on its big floor map, alike
 * things sit close together. Visitors ask for things, and the player finds them by where they
 * stand on the map, never by name.
 *
 * Four kinds of lesson:
 *  - place: a new thing comes in; put it where it belongs, so its nearest neighbour is the thing
 *    it is most like.
 *  - arrow: start from one thing and walk the map by arrows between two others (man to woman,
 *    cat to kitten) to land on the thing asked for.
 *  - fetch: put the search lamp down and choose how many of the nearest things to bring back, so
 *    that exactly the things asked for come back.
 *  - ask: the same, with notes from the office's files, which the clerk then reads to answer a
 *    question. Missing notes, it makes an answer up; the wrong note, it gives the wrong answer.
 *
 * The map is 100 by 100, y down.
 */

export interface Pt {
  x: number;
  y: number;
}

export interface Item extends Pt {
  word: string;
}

export type Goal =
  | { kind: 'place'; query: string; target: string; truth: Pt }
  | {
      kind: 'arrow';
      target: string;
      starts: string[];
      arrows: Array<[string, string]>;
      most: number;
    }
  | { kind: 'fetch'; request: string; wanted: string[]; most: number }
  | {
      kind: 'ask';
      question: string;
      wanted: string[];
      /** Notes that look right and give the wrong answer. */
      traps: string[];
      most: number;
      right: string;
      wrong: string;
      madeUp: string;
    };

export interface LevelSpec {
  level: number;
  chapter: number;
  items: Item[];
  goal: Goal;
}

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** The `k` things nearest a point, nearest first, leaving out `skip`. */
export function nearest(
  items: readonly Item[],
  p: Pt,
  k: number,
  skip: readonly string[] = [],
): Item[] {
  return items
    .filter((i) => !skip.includes(i.word))
    .sort((a, b) => dist(a, p) - dist(b, p) || a.word.localeCompare(b.word))
    .slice(0, k);
}

export const itemOf = (items: readonly Item[], word: string) => {
  const item = items.find((i) => i.word === word);
  if (!item) throw new Error(`No ${word}`);
  return item;
};

/** Where a start and some arrows land: the start, moved by each arrow's step. */
export function walk(
  items: readonly Item[],
  start: string,
  arrows: ReadonlyArray<[string, string]>,
): Pt {
  const s = itemOf(items, start);
  return arrows.reduce(
    (p, [from, to]) => {
      const a = itemOf(items, from);
      const b = itemOf(items, to);
      return { x: p.x + b.x - a.x, y: p.y + b.y - a.y };
    },
    { x: s.x, y: s.y },
  );
}

/**
 * What an arrow lesson doesn't count as an answer: only the start, since walking nowhere would
 * otherwise find it. (Word-analogy tests often leave out every word used; landing right on a word
 * is clearer here.)
 */
export const inputsOf = (start: string) => [start];

export interface Move {
  /** Where the lamp stands (place and fetch), or the start and arrows (arrow). */
  probe?: Pt;
  k?: number;
  start?: string;
  arrows?: Array<[string, string]>;
}

export interface Verdict {
  pass: boolean;
  stars: 0 | 1 | 2 | 3;
  /** Where the search looked. */
  at: Pt;
  /** What came back, nearest first. */
  found: Item[];
  /** For ask lessons: what the clerk said. */
  answer?: string;
}

/** Stars for placing a new thing: by how close it is to where it truly belongs. */
export function placeStars(gap: number): 1 | 2 | 3 {
  return gap <= 9 ? 3 : gap <= 18 ? 2 : 1;
}

export function judge(spec: LevelSpec, move: Move): Verdict {
  const goal = spec.goal;
  if (goal.kind === 'place') {
    const at = move.probe ?? { x: 50, y: 50 };
    const found = nearest(spec.items, at, 1);
    const pass = found[0]?.word === goal.target;
    return { pass, stars: pass ? placeStars(dist(at, goal.truth)) : 0, at, found };
  }
  if (goal.kind === 'arrow') {
    const start = move.start ?? goal.starts[0]!;
    const arrows = (move.arrows ?? []).slice(0, goal.most);
    const at = walk(spec.items, start, arrows);
    const found = nearest(spec.items, at, 1, inputsOf(start));
    const pass = found[0]?.word === goal.target;
    return { pass, stars: pass ? (arrows.length <= fewestArrows(spec) ? 3 : 2) : 0, at, found };
  }
  const at = move.probe ?? { x: 50, y: 50 };
  const k = Math.max(1, Math.min(goal.most, move.k ?? 1));
  const found = nearest(spec.items, at, k);
  const words = found.map((f) => f.word);
  const all = goal.wanted.every((w) => words.includes(w));
  const extra = words.filter((w) => !goal.wanted.includes(w)).length;
  if (goal.kind === 'fetch') {
    const pass = all;
    return { pass, stars: !pass ? 0 : extra === 0 ? 3 : extra === 1 ? 2 : 1, at, found };
  }
  const trapped = words.some((w) => goal.traps.includes(w));
  const pass = all && !trapped;
  const answer = trapped ? goal.wrong : all ? goal.right : goal.madeUp;
  return { pass, stars: !pass ? 0 : extra === 0 ? 3 : extra === 1 ? 2 : 1, at, found, answer };
}

/** The fewest arrows that land on the target from any start offered; Infinity if none do. */
export function fewestArrows(spec: LevelSpec): number {
  const goal = spec.goal;
  if (goal.kind !== 'arrow') return 0;
  let best = Infinity;
  for (const combo of arrowCombos(goal.arrows, goal.most))
    for (const start of goal.starts) {
      const at = walk(spec.items, start, combo);
      const found = nearest(spec.items, at, 1, inputsOf(start));
      if (found[0]?.word === goal.target) best = Math.min(best, combo.length);
    }
  return best;
}

/** Every way to take up to `most` different arrows, in order given. */
export function arrowCombos(
  arrows: ReadonlyArray<[string, string]>,
  most: number,
): Array<Array<[string, string]>> {
  const out: Array<Array<[string, string]>> = [[]];
  const grow = (from: number, picked: Array<[string, string]>) => {
    if (picked.length === most) return;
    for (let i = from; i < arrows.length; i++) {
      const next = [...picked, arrows[i]!];
      out.push(next);
      grow(i + 1, next);
    }
  };
  grow(0, []);
  return out;
}

/** The best stars a lamp can earn anywhere on a grid of the map, and one spot and k that earn them. */
export function bestLamp(spec: LevelSpec, step = 1): { stars: number; probe: Pt; k: number } {
  const goal = spec.goal;
  const most = goal.kind === 'fetch' || goal.kind === 'ask' ? goal.most : 1;
  let best = { stars: 0, probe: { x: 50, y: 50 }, k: 1 };
  for (let x = 0; x <= 100; x += step)
    for (let y = 0; y <= 100; y += step)
      for (let k = 1; k <= most; k++) {
        const v = judge(spec, { probe: { x, y }, k });
        if (v.stars > best.stars) best = { stars: v.stars, probe: { x, y }, k };
      }
  return best;
}

export const SCORE = { STAR: 100, FIRST_TRY: 60 } as const;
