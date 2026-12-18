import {
  cloneGrid,
  colorName,
  emptyGrid,
  PAINTS,
  type Color,
  type Grid,
} from "./grid";

/**
 * Hidden rules. Each rule is plain data (so rooms serialize and creators can save them) and
 * `applyRule` turns it into a transformation. Every rule is deterministic and works on any
 * square grid.
 */

export type Direction = "up" | "down" | "left" | "right";
export type Paint = Exclude<Color, 0>;

export type Rule =
  | { kind: "gravity"; dir: Direction }
  | { kind: "mirror"; axis: "horizontal" | "vertical" }
  | { kind: "rotate"; turns: 1 | 2 | 3 }
  | { kind: "transpose" }
  | { kind: "swap"; a: Paint; b: Paint }
  | { kind: "recolor"; from: Paint; to: Paint }
  | { kind: "shift"; dir: Direction }
  | { kind: "grow"; color: Paint }
  | { kind: "erase"; color: Paint }
  | { kind: "lonely" }
  | { kind: "fillRow"; color: Paint }
  | { kind: "fillColumn"; color: Paint }
  | { kind: "invert"; color: Paint }
  | { kind: "then"; first: Rule; second: Rule };

export type RuleKind = Rule["kind"];

const DIRECTIONS: readonly Direction[] = ["up", "down", "left", "right"];
const STEP: Record<Direction, [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

function gravity(grid: Grid, dir: Direction): Grid {
  const n = grid.length;
  const out = emptyGrid(n);
  for (let line = 0; line < n; line++) {
    // Read the line from the wall the paint falls toward, then stack it against that wall.
    const cells: Color[] = [];
    for (let i = 0; i < n; i++) {
      const k = dir === "down" || dir === "right" ? n - 1 - i : i;
      const v =
        dir === "up" || dir === "down" ? grid[k]![line]! : grid[line]![k]!;
      if (v !== 0) cells.push(v);
    }
    cells.forEach((v, i) => {
      const k = dir === "down" || dir === "right" ? n - 1 - i : i;
      if (dir === "up" || dir === "down") out[k]![line] = v;
      else out[line]![k] = v;
    });
  }
  return out;
}

function rotateOnce(grid: Grid): Grid {
  const n = grid.length;
  const out = emptyGrid(n);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) out[c]![n - 1 - r] = grid[r]![c]!;
  return out;
}

function map(grid: Grid, fn: (v: Color, r: number, c: number) => Color): Grid {
  return grid.map((row, r) => row.map((v, c) => fn(v, r, c)));
}

function neighbors(grid: Grid, r: number, c: number): Color[] {
  const out: Color[] = [];
  for (const [dr, dc] of Object.values(STEP)) {
    const v = grid[r + dr]?.[c + dc];
    if (v !== undefined) out.push(v);
  }
  return out;
}

export function applyRule(rule: Rule, grid: Grid): Grid {
  const n = grid.length;
  switch (rule.kind) {
    case "gravity":
      return gravity(grid, rule.dir);
    case "mirror":
      return rule.axis === "horizontal"
        ? grid.map((row) => row.slice().reverse())
        : cloneGrid(grid).reverse();
    case "rotate": {
      let g = grid;
      for (let i = 0; i < rule.turns; i++) g = rotateOnce(g);
      return g === grid ? cloneGrid(grid) : g;
    }
    case "transpose":
      return map(grid, (_v, r, c) => grid[c]![r]!);
    case "swap":
      return map(grid, (v) =>
        v === rule.a ? rule.b : v === rule.b ? rule.a : v,
      );
    case "recolor":
      return map(grid, (v) => (v === rule.from ? rule.to : v));
    case "shift": {
      const [dr, dc] = STEP[rule.dir];
      return map(
        grid,
        (_v, r, c) => grid[(r - dr + n) % n]![(c - dc + n) % n]!,
      );
    }
    case "grow":
      return map(grid, (v, r, c) =>
        v === 0 && neighbors(grid, r, c).includes(rule.color) ? rule.color : v,
      );
    case "erase":
      return map(grid, (v) => (v === rule.color ? 0 : v));
    case "lonely":
      return map(grid, (v, r, c) =>
        v !== 0 && neighbors(grid, r, c).every((x) => x === 0) ? 0 : v,
      );
    case "fillRow":
      return grid.map((row) =>
        row.includes(rule.color) ? row.map(() => rule.color) : row.slice(),
      );
    case "fillColumn": {
      const cols = new Set<number>();
      grid.forEach((row) =>
        row.forEach((v, c) => v === rule.color && cols.add(c)),
      );
      return map(grid, (v, _r, c) => (cols.has(c) ? rule.color : v));
    }
    case "invert":
      return map(grid, (v) => (v === 0 ? rule.color : 0));
    case "then":
      return applyRule(rule.second, applyRule(rule.first, grid));
  }
}

const WALL: Record<Direction, string> = {
  up: "the ceiling",
  down: "the floor",
  left: "the left wall",
  right: "the right wall",
};
const name = (p: Paint) => colorName(p);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The rule's title, revealed when the room is solved. */
export function describeRule(rule: Rule): string {
  switch (rule.kind) {
    case "gravity":
      return rule.dir === "down"
        ? "Everything falls to the floor"
        : rule.dir === "up"
          ? "Everything rises to the ceiling"
          : `Everything slides to ${WALL[rule.dir]}`;
    case "mirror":
      return rule.axis === "horizontal"
        ? "Seen in a mirror"
        : "Reflected in still water";
    case "rotate":
      return rule.turns === 1
        ? "A quarter turn clockwise"
        : rule.turns === 2
          ? "Hung upside down"
          : "A quarter turn counterclockwise";
    case "transpose":
      return "Folded along the diagonal";
    case "swap":
      return `${cap(name(rule.a))} and ${name(rule.b)} trade places`;
    case "recolor":
      return `Every ${name(rule.from)} turns ${name(rule.to)}`;
    case "shift":
      return `Everything steps ${rule.dir === "up" || rule.dir === "down" ? rule.dir : `to the ${rule.dir}`} and wraps around`;
    case "grow":
      return `${cap(name(rule.color))} spreads to its neighbors`;
    case "erase":
      return `${cap(name(rule.color))} fades away`;
    case "lonely":
      return "Lonely cells fade";
    case "fillRow":
      return `${cap(name(rule.color))} paints its whole row`;
    case "fillColumn":
      return `${cap(name(rule.color))} paints its whole column`;
    case "invert":
      return `Painted cells go bare and bare cells turn ${name(rule.color)}`;
    case "then":
      return `${describeRule(rule.first)}, then ${lowerFirst(describeRule(rule.second))}`;
  }
}

function lowerFirst(s: string) {
  // Keep paint names readable after "then"; only the first letter of the sentence changes.
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/** Paints a rule needs to see in a grid before it shows anything. */
export function paintsUsedBy(rule: Rule): Paint[] {
  switch (rule.kind) {
    case "swap":
      return [rule.a, rule.b];
    case "recolor":
      return [rule.from];
    case "grow":
    case "erase":
    case "fillRow":
    case "fillColumn":
      return [rule.color];
    case "then":
      return [
        ...new Set([...paintsUsedBy(rule.first), ...paintsUsedBy(rule.second)]),
      ];
    default:
      return [];
  }
}

/** Every single rule with every parameter: the space a player could reasonably guess from. */
export function singleRules(): Rule[] {
  const rules: Rule[] = [];
  for (const dir of DIRECTIONS)
    rules.push({ kind: "gravity", dir }, { kind: "shift", dir });
  rules.push(
    { kind: "mirror", axis: "horizontal" },
    { kind: "mirror", axis: "vertical" },
  );
  rules.push(
    { kind: "rotate", turns: 1 },
    { kind: "rotate", turns: 2 },
    { kind: "rotate", turns: 3 },
  );
  rules.push({ kind: "transpose" }, { kind: "lonely" });
  for (const a of PAINTS) {
    rules.push(
      { kind: "grow", color: a },
      { kind: "erase", color: a },
      { kind: "fillRow", color: a },
      { kind: "fillColumn", color: a },
      { kind: "invert", color: a },
    );
    for (const b of PAINTS) {
      if (a === b) continue;
      rules.push({ kind: "recolor", from: a, to: b });
      if (a < b) rules.push({ kind: "swap", a, b });
    }
  }
  return rules;
}

/** Rule families grouped by how hard they are to spot. */
export const TIERS: Record<1 | 2 | 3, RuleKind[]> = {
  1: ["gravity", "mirror", "recolor", "erase"],
  2: ["rotate", "swap", "shift", "invert", "transpose"],
  3: ["grow", "lonely", "fillRow", "fillColumn"],
};

export function ruleKey(rule: Rule): string {
  return JSON.stringify(rule);
}
