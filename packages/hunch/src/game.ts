/**
 * Hunch. A jar is picked from a shelf without you seeing which, and beads are drawn from it (each
 * put back before the next). Say how likely it is that the jar was a particular one, as a
 * percentage, and see how close your hunch was.
 *
 * Later lessons fill the shelf unevenly (most jars plain, one special), draw several beads, and
 * then swap the jars for people, emails and essays, and the beads for test results and alarms.
 * Underneath, every lesson is the same sum: how common each kind of jar is, times how likely the
 * beads were from it.
 */

export interface Outcome {
  id: string;
  label: string;
  colour: string;
}

export interface Kind {
  id: string;
  /** What these are called: "the red-lid jar", or a plural like "ill people" in a story. */
  label: string;
  /** How many of this kind are on the shelf (or, in a story, out of how many). */
  count: number;
  colour: string;
  /** How often each outcome comes out of one of these, as weights. */
  weights: Record<string, number>;
}

export interface LevelSpec {
  level: number;
  chapter: number;
  /** The scene, in a sentence or two; jar lessons leave it to the picture. */
  story?: string;
  kinds: Kind[];
  outcomes: Outcome[];
  /** What came out, in order. */
  seen: string[];
  /** The kind the player puts a number on. */
  ask: string;
  question: string;
}

/** How likely one outcome is from one kind. */
export function chance(kind: Kind, outcome: string): number {
  const total = Object.values(kind.weights).reduce((s, w) => s + w, 0);
  return (kind.weights[outcome] ?? 0) / total;
}

/** How common each kind is before anything is seen. */
export function prior(spec: LevelSpec): Record<string, number> {
  const total = spec.kinds.reduce((s, k) => s + k.count, 0);
  return Object.fromEntries(spec.kinds.map((k) => [k.id, k.count / total]));
}

/** How likely the beads seen are from each kind. */
export function likelihood(spec: LevelSpec, seen = spec.seen): Record<string, number> {
  return Object.fromEntries(
    spec.kinds.map((k) => [k.id, seen.reduce((p, o) => p * chance(k, o), 1)]),
  );
}

/** How likely each kind is after the beads seen: Bayes' rule. */
export function posterior(spec: LevelSpec, seen = spec.seen): Record<string, number> {
  const before = prior(spec);
  const like = likelihood(spec, seen);
  const joint = spec.kinds.map((k) => [k.id, before[k.id]! * like[k.id]!] as const);
  const total = joint.reduce((s, [, p]) => s + p, 0);
  return Object.fromEntries(joint.map(([id, p]) => [id, p / total]));
}

/** The answer: how likely the asked-about kind is, after everything seen. */
export const truth = (spec: LevelSpec) => posterior(spec)[spec.ask]!;

/** Stars for a hunch, by how far it was from the truth (both as fractions). */
export function starsFor(guess: number, actual: number): 0 | 1 | 2 | 3 {
  const off = Math.abs(guess - actual) - 1e-9;
  return off <= 0.05 ? 3 : off <= 0.12 ? 2 : off <= 0.25 ? 1 : 0;
}

/** Points: a hundred a star, plus up to fifty for being spot on. */
export const scoreFor = (guess: number, actual: number) => {
  const stars = starsFor(guess, actual);
  return stars ? stars * 100 + Math.max(0, Math.round(50 - Math.abs(guess - actual) * 1000)) : 0;
};

/**
 * The same thing as counts out of `n` tries: how many times each kind would be picked, and how
 * many of those would also show what was seen. The way people find these sums easiest.
 */
export function outOf(
  spec: LevelSpec,
  n: number,
): Array<{ id: string; picked: number; matching: number }> {
  const before = prior(spec);
  const like = likelihood(spec);
  return spec.kinds.map((k) => ({
    id: k.id,
    picked: before[k.id]! * n,
    matching: before[k.id]! * like[k.id]! * n,
  }));
}
