import {
  colorsIn,
  emptyGrid,
  gridKey,
  gridsEqual,
  PAINTS,
  SIZE,
  type Color,
  type Grid,
} from "./grid";
import { createRandom, type Random } from "./random";
import {
  applyRule,
  describeRule,
  paintsUsedBy,
  singleRules,
  TIERS,
  type Direction,
  type Paint,
  type Rule,
  type RuleKind,
} from "./rules";

/** 1 to 3 are single rules of rising subtlety; 4 chains two rules. */
export type Difficulty = 1 | 2 | 3 | 4;

export interface Exhibit {
  before: Grid;
  after: Grid;
}

export interface Room {
  id: string;
  /** A short gallery title, like "Quiet Harbor". */
  title: string;
  difficulty: Difficulty;
  rule: Rule;
  /** The hidden rule's title, shown once the room is solved. */
  ruleTitle: string;
  /** The three framed examples. */
  exhibits: Exhibit[];
  /** The fourth frame's "before". The player paints its "after". */
  test: Grid;
  answer: Grid;
}

/** Another rule that explains every exhibit but paints the fourth frame differently. */
export interface Ambiguity {
  rule: Rule;
  answer: Grid;
}

export const EXHIBITS_PER_ROOM = 3;

export const ROOM_TITLES = [
  "Quiet Harbor",
  "Morning Window",
  "Salt Garden",
  "The Long Table",
  "Small Weather",
  "Paper Moon",
  "Orchard Study",
  "North Light",
  "Tide Clock",
  "Red Kite",
  "Glass House",
  "The Archive",
  "Lantern Row",
  "Field Notes",
  "Blue Hour",
  "Copper Stair",
  "Folded Map",
  "Night Market",
  "Open Studio",
  "Still Water",
  "Amber Room",
  "The Courtyard",
  "Low Sun",
  "Moss Steps",
] as const;

let singlesCache: Rule[] | null = null;
function singles(): Rule[] {
  return (singlesCache ??= singleRules());
}

function isComposite(rule: Rule): boolean {
  return rule.kind === "then";
}

/**
 * Finds rules a careful player could infer from the exhibits that paint the fourth frame
 * differently. Single rules are always checked; chains of two are checked for chained rooms.
 */
export function findAmbiguities(
  rule: Rule,
  exhibitInputs: Grid[],
  test: Grid,
): Ambiguity[] {
  const expectedOutputs = exhibitInputs.map((g) => applyRule(rule, g));
  const answer = applyRule(rule, test);
  const found = new Map<string, Ambiguity>();

  const consider = (candidate: Rule, apply: (g: Grid, i: number) => Grid) => {
    for (let i = 0; i < exhibitInputs.length; i++) {
      if (!gridsEqual(apply(exhibitInputs[i]!, i), expectedOutputs[i]!)) return;
    }
    const other = apply(test, -1);
    if (!gridsEqual(other, answer))
      found.set(gridKey(other), { rule: candidate, answer: other });
  };

  for (const candidate of singles())
    consider(candidate, (g) => applyRule(candidate, g));

  if (isComposite(rule)) {
    // Cache each single rule's output on each input so a chain costs one more application.
    const inputs = [...exhibitInputs, test];
    const firstPass = singles().map((r) => inputs.map((g) => applyRule(r, g)));
    singles().forEach((first, fi) => {
      for (const second of singles()) {
        const candidate: Rule = { kind: "then", first, second };
        consider(candidate, (_g, i) =>
          applyRule(second, firstPass[fi]![i === -1 ? inputs.length - 1 : i]!),
        );
      }
    });
  }
  return [...found.values()];
}

export interface RoomDraft {
  id: string;
  title?: string;
  difficulty?: Difficulty;
  rule: Rule;
  /** Three exhibit inputs followed by the fourth frame's input. */
  inputs: Grid[];
}

/** Problems that make a room unfair or broken. An empty list means the room is ready to hang. */
export function validateRoom(draft: RoomDraft): string[] {
  const problems: string[] = [];
  if (draft.inputs.length !== EXHIBITS_PER_ROOM + 1) {
    problems.push(
      `A room needs ${EXHIBITS_PER_ROOM} exhibits and one frame to paint (${EXHIBITS_PER_ROOM + 1} inputs).`,
    );
    return problems;
  }
  const size = draft.inputs[0]!.length;
  draft.inputs.forEach((g, i) => {
    if (g.length !== size || g.some((row) => row.length !== size))
      problems.push(`Input ${i + 1} is not a ${size} by ${size} grid.`);
  });
  if (problems.length) return problems;

  const outputs = draft.inputs.map((g) => applyRule(draft.rule, g));
  outputs.forEach((out, i) => {
    if (gridsEqual(out, draft.inputs[i]!)) {
      problems.push(
        i < EXHIBITS_PER_ROOM
          ? `Exhibit ${i + 1} doesn't change, so it shows nothing.`
          : "The fourth frame doesn't change.",
      );
    }
  });
  const keys = draft.inputs.map(gridKey);
  if (new Set(keys).size !== keys.length)
    problems.push("Two frames start from the same picture.");

  const exhibits = draft.inputs.slice(0, EXHIBITS_PER_ROOM);
  const test = draft.inputs[EXHIBITS_PER_ROOM]!;
  for (const a of findAmbiguities(draft.rule, exhibits, test)) {
    problems.push(
      `The exhibits also fit "${describeRule(a.rule)}", which paints the fourth frame differently.`,
    );
  }
  return problems;
}

/** Builds a room from a draft. Throws if the draft isn't fair; call validateRoom to see why. */
export function buildRoom(draft: RoomDraft): Room {
  const problems = validateRoom(draft);
  if (problems.length)
    throw new Error(`Room "${draft.id}" isn't ready: ${problems.join(" ")}`);
  const exhibits = draft.inputs
    .slice(0, EXHIBITS_PER_ROOM)
    .map((before) => ({ before, after: applyRule(draft.rule, before) }));
  const test = draft.inputs[EXHIBITS_PER_ROOM]!;
  return {
    id: draft.id,
    title: draft.title ?? "Untitled",
    difficulty: draft.difficulty ?? (isComposite(draft.rule) ? 4 : 1),
    rule: draft.rule,
    ruleTitle: describeRule(draft.rule),
    exhibits,
    test,
    answer: applyRule(draft.rule, test),
  };
}

// ── Generation ───────────────────────────────────────────────────────────────

const DIRECTIONS: readonly Direction[] = ["up", "down", "left", "right"];

function pickPaints(rng: Random, count: number): Paint[] {
  return rng.shuffle(PAINTS).slice(0, count);
}

function ruleOfKind(rng: Random, kind: RuleKind): Rule {
  const [a, b] = pickPaints(rng, 2) as [Paint, Paint];
  switch (kind) {
    case "gravity":
      return { kind, dir: rng.pick(DIRECTIONS) };
    case "shift":
      return { kind, dir: rng.pick(DIRECTIONS) };
    case "mirror":
      return { kind, axis: rng.pick(["horizontal", "vertical"] as const) };
    case "rotate":
      return { kind, turns: rng.pick([1, 2, 3] as const) };
    case "transpose":
    case "lonely":
      return { kind };
    case "swap":
      return { kind, a: Math.min(a, b) as Paint, b: Math.max(a, b) as Paint };
    case "recolor":
      return { kind, from: a, to: b };
    case "grow":
    case "erase":
    case "fillRow":
    case "fillColumn":
    case "invert":
      return { kind, color: a };
    case "then":
      throw new Error("Pick chained rules with pickRule.");
  }
}

export function pickRule(
  rng: Random,
  difficulty: Difficulty,
  kind?: RuleKind,
): Rule {
  if (kind && kind !== "then") return ruleOfKind(rng, kind);
  if (difficulty === 4) {
    const pool: RuleKind[] = [...TIERS[1], ...TIERS[2]];
    const firstKind = rng.pick(pool);
    const secondKind = rng.pick(pool.filter((k) => k !== firstKind));
    return {
      kind: "then",
      first: ruleOfKind(rng, firstKind),
      second: ruleOfKind(rng, secondKind),
    };
  }
  return ruleOfKind(rng, rng.pick(TIERS[difficulty]));
}

/** How much paint a rule's pictures should carry so its effect is easy to see. */
function densityFor(rule: Rule, rng: Random): number {
  const span = (lo: number, hi: number) => lo + rng.next() * (hi - lo);
  switch (rule.kind) {
    case "grow":
      return span(0.1, 0.18);
    case "fillRow":
    case "fillColumn":
      return span(0.15, 0.25);
    case "lonely":
      return span(0.22, 0.34);
    case "invert":
      return span(0.3, 0.45);
    case "gravity":
      return span(0.2, 0.36);
    default:
      return span(0.28, 0.44);
  }
}

/** A random picture that shows off the rule: it holds every paint the rule cares about. */
export function randomGrid(rng: Random, rule: Rule, size = SIZE): Grid {
  const needed = paintsUsedBy(rule);
  const colorCount = Math.max(needed.length, 2 + rng.int(2));
  const extras = rng
    .shuffle(PAINTS.filter((p) => !needed.includes(p)))
    .slice(0, colorCount - needed.length);
  const palette: Paint[] = [...needed, ...extras];

  const grid = emptyGrid(size);
  const cells = rng.shuffle(Array.from({ length: size * size }, (_, i) => i));
  const target = Math.max(
    needed.length + 1,
    Math.round(size * size * densityFor(rule, rng)),
  );
  // Paints that fill whole rows or columns stay rare, or every picture turns into one block.
  const rare =
    rule.kind === "fillRow" || rule.kind === "fillColumn" ? rule.color : null;
  let rareLeft = 1 + rng.int(2);

  cells.slice(0, target).forEach((index, i) => {
    let color: Paint = i < needed.length ? needed[i]! : rng.pick(palette);
    if (color === rare && i >= needed.length) {
      if (rareLeft <= 1) color = palette.find((p) => p !== rare) ?? color;
      else rareLeft--;
    }
    grid[Math.floor(index / size)]![index % size] = color as Color;
  });
  return grid;
}

export interface GenerateOptions {
  id: string;
  seed: string;
  difficulty: Difficulty;
  title?: string;
  /** Keep the hidden rule to this family, so a wing can vary its rooms. */
  kind?: RuleKind;
}

/**
 * Generates a fair room from a seed: the same seed always hangs the same room. Rejects rooms
 * where an exhibit shows no change, where pictures repeat, or where another rule fits the
 * exhibits but paints the fourth frame differently.
 */
export function generateRoom({
  id,
  seed,
  difficulty,
  title,
  kind,
}: GenerateOptions): Room {
  const rng = createRandom(seed);
  const roomTitle = title ?? rng.pick(ROOM_TITLES);
  for (let attempt = 0; attempt < 400; attempt++) {
    const rule = pickRule(rng, difficulty, kind);
    const inputs = Array.from({ length: EXHIBITS_PER_ROOM + 1 }, () =>
      randomGrid(rng, rule),
    );
    if (!isInteresting(rule, inputs)) continue;
    if (validateRoom({ id, rule, inputs }).length) continue;
    return buildRoom({ id, title: roomTitle, difficulty, rule, inputs });
  }
  throw new Error(`Couldn't hang a fair room for seed "${seed}".`);
}

function isInteresting(rule: Rule, inputs: Grid[]): boolean {
  const outputs = inputs.map((g) => applyRule(rule, g));
  // A chained room must need both steps: no single rule may explain all four frames.
  if (rule.kind === "then") {
    const explainedBySingle = singles().some((s) =>
      inputs.every((g, i) => gridsEqual(applyRule(s, g), outputs[i]!)),
    );
    if (explainedBySingle) return false;
  }
  // Pictures with no paint left, or a whole canvas of one paint, teach nothing.
  return outputs.every((out) => {
    const painted = colorsIn(out).size;
    const cells = out.flat().filter((c) => c !== 0).length;
    return painted > 0 && cells < out.length * out.length;
  });
}
