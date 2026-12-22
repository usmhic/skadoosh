/**
 * Parrot School. Pip the parrot learns to talk from the sentences read to it, and when it talks it
 * says, word by word, what most often came next in everything it has heard. Each level has a line
 * Pip should say. Read it the right cards, as often as they're needed, within the level's reads.
 *
 * Pip looks back one word, or two in later levels, to decide what comes next. In the third chapter
 * it rolls the dice instead of always taking the favourite, and how bold it is (its temperature)
 * changes the odds. In the fourth it hears words in pieces, so it can say words it never heard
 * whole.
 *
 * Words are tokens, separated by spaces. In the fourth chapter "un|lock" is one word in two
 * pieces: "un" and "~lock", where "~" joins a piece to the one before. A piece looks back the
 * same however it was joined, which is what lets Pip build words it never heard whole.
 */

export const START = '^';
export const END = '$';
/** Pip gives up, rambling, after this many words. */
export const MAX_WORDS = 12;
export const TEMPERATURES = [0, 0.5, 1, 1.5, 2] as const;

export type Goal =
  /** Pip, always taking the favourite, says the target. */
  | { kind: 'say' }
  /** Pip, rolling the dice at this temperature, says the target at least this often. */
  | { kind: 'odds'; temperature: number; odds: number }
  /** The player sets Pip's temperature for each task in turn. */
  | { kind: 'tune'; tasks: Task[] };

/**
 * One thing asked of Pip, starting from a prompt it carries on from: to give the line exactly at
 * least `odds` of the time, or to make up a line it has never heard at least `odds` of the time.
 */
export type Task =
  | { prompt: string; want: 'exact'; line: string; odds: number }
  | { prompt: string; want: 'fresh'; odds: number };

export interface LevelSpec {
  level: number;
  chapter: number;
  /** Words Pip looks back on. */
  memory: 1 | 2;
  /** What Pip has heard before the level starts; a sentence twice counts twice. */
  heard: string[];
  /** Cards the player may read, any of them any number of times. */
  shelf: string[];
  /** Reads allowed. */
  reads: number;
  /** The line Pip should say; none for a tune level. */
  target?: string;
  goal: Goal;
}

// ── Words and pieces ─────────────────────────────────────────────────────

/** A sentence as Pip hears it: its words, with "a|b" split into "a" and "~b". */
export function tokens(sentence: string): string[] {
  const out: string[] = [];
  for (const word of sentence.trim().split(/\s+/)) {
    if (!word) continue;
    word.split('|').forEach((piece, i) => out.push(i === 0 ? piece : `~${piece}`));
  }
  return out;
}

/** Tokens back to words, pieces joined: ["un", "~lock"] reads "unlock". */
export function words(list: readonly string[]): string[] {
  const out: string[] = [];
  for (const t of list) {
    if (t.startsWith('~') && out.length) out[out.length - 1] += t.slice(1);
    else out.push(t.replace(/^~/, ''));
  }
  return out;
}

export const say = (list: readonly string[]) => words(list).join(' ');

// ── What Pip has heard ───────────────────────────────────────────────────

/** For each context, how often each token came next. */
export interface Model {
  memory: 1 | 2;
  counts: Map<string, Map<string, number>>;
}

const keyOf = (context: readonly string[]) => context.join(' ');

/**
 * The context Pip looks back on after `said`, padded with the start. A piece is the same piece
 * wherever it stands, so "~lock" at the end of "unlock" looks back like "lock" does; only what
 * comes next keeps the mark that joins it on.
 */
export function contextOf(said: readonly string[], memory: 1 | 2): string[] {
  const padded = [...Array<string>(memory).fill(START), ...said.map((t) => t.replace(/^~/, ''))];
  return padded.slice(padded.length - memory);
}

export function emptyModel(memory: 1 | 2): Model {
  return { memory, counts: new Map() };
}

/** Pip hears a sentence `times` times. */
export function hear(model: Model, sentence: string, times = 1): void {
  const list = [...tokens(sentence), END];
  for (let i = 0; i < list.length; i++) {
    const key = keyOf(contextOf(list.slice(0, i), model.memory));
    const next = model.counts.get(key) ?? new Map<string, number>();
    next.set(list[i]!, (next.get(list[i]!) ?? 0) + times);
    model.counts.set(key, next);
  }
}

/** What has come next after `said`, most often first (ties in the order first heard). */
export function nextCounts(model: Model, said: readonly string[]): Array<[string, number]> {
  const next = model.counts.get(keyOf(contextOf(said, model.memory)));
  return next ? [...next.entries()].sort((a, b) => b[1] - a[1]) : [];
}

/**
 * The odds of each next token at a temperature: counts raised to 1/T, so a low temperature
 * favours the favourite and a high one evens things out. At 0 the favourite always wins, and a
 * tie is a coin toss.
 */
export function oddsOf(
  counts: Array<[string, number]>,
  temperature: number,
): Array<[string, number]> {
  if (!counts.length) return [];
  if (temperature <= 0) {
    const top = counts[0]![1];
    const tied = counts.filter(([, c]) => c === top);
    return counts.map(([t, c]) => [t, c === top ? 1 / tied.length : 0]);
  }
  const weights = counts.map(([t, c]) => [t, c ** (1 / temperature)] as [string, number]);
  const total = weights.reduce((s, [, w]) => s + w, 0);
  return weights.map(([t, w]) => [t, w / total]);
}

export function modelFor(spec: LevelSpec, reads: readonly number[]): Model {
  const model = emptyModel(spec.memory);
  for (const s of spec.heard) hear(model, s);
  for (const i of reads) hear(model, spec.shelf[i]!);
  return model;
}

// ── Pip talks ────────────────────────────────────────────────────────────

/** What Pip says taking the favourite each time; `tie` is the first step where two were level. */
export function favourite(model: Model): { said: string[]; tie: number | null; ended: boolean } {
  const said: string[] = [];
  let tie: number | null = null;
  while (said.length < MAX_WORDS) {
    const next = nextCounts(model, said);
    if (!next.length) return { said, tie, ended: false };
    if (tie === null && next.length > 1 && next[1]![1] === next[0]![1]) tie = said.length;
    if (next[0]![0] === END) return { said, tie, ended: true };
    said.push(next[0]![0]);
  }
  return { said, tie, ended: false };
}

/** The odds that Pip says exactly this line, carrying on after the first `from` tokens. */
export function oddsOfSaying(model: Model, line: string, temperature: number, from = 0): number {
  const target = [...tokens(line), END];
  let p = 1;
  for (let i = from; i < target.length && p > 0; i++) {
    const odds = oddsOf(nextCounts(model, target.slice(0, i)), temperature);
    p *= odds.find(([t]) => t === target[i])?.[1] ?? 0;
  }
  return p;
}

/** One line, rolled at a temperature after a prompt; `ended` is false when Pip rambled on. */
export function speak(
  model: Model,
  temperature: number,
  rng: () => number,
  prompt = '',
): { said: string[]; ended: boolean } {
  const said: string[] = tokens(prompt);
  while (said.length < MAX_WORDS) {
    const odds = oddsOf(nextCounts(model, said), temperature);
    if (!odds.length) return { said, ended: false };
    let roll = rng();
    let pick = odds[odds.length - 1]![0];
    for (const [t, p] of odds) {
      if (roll < p) {
        pick = t;
        break;
      }
      roll -= p;
    }
    if (pick === END) return { said, ended: true };
    said.push(pick);
  }
  return { said, ended: false };
}

/**
 * How Pip's lines fall at a temperature after a prompt: how often it rambles past MAX_WORDS, and
 * how often it says something it has never heard (a finished line that isn't one of `heard`).
 */
export function outcomes(
  model: Model,
  temperature: number,
  heard: readonly string[],
  prompt = '',
): { ramble: number; fresh: number } {
  // Spread the odds word by word over contexts; what is left after MAX_WORDS rambles.
  const start = tokens(prompt);
  let layer = new Map<string, { said: string[]; p: number }>([['', { said: start, p: 1 }]]);
  let ended = 0;
  for (let step = start.length; step < MAX_WORDS && layer.size; step++) {
    const next = new Map<string, { said: string[]; p: number }>();
    for (const { said, p } of layer.values()) {
      for (const [t, q] of oddsOf(nextCounts(model, said), temperature)) {
        if (q === 0) continue;
        if (t === END) {
          ended += p * q;
          continue;
        }
        const longer = [...said, t];
        // Only the context matters from here on, so paths that share one merge.
        const key = `${step}|${keyOf(contextOf(longer, model.memory))}`;
        const seen = next.get(key);
        if (seen) seen.p += p * q;
        else next.set(key, { said: longer, p: p * q });
      }
    }
    layer = next;
  }
  // Lines Pip has heard that start with the prompt are the ones it could repeat.
  const lead = start.join(' ');
  const known = [...new Set(heard.map((s) => tokens(s).join(' ')))].filter(
    (line) => !lead || line === lead || line.startsWith(`${lead} `),
  );
  const old = known.reduce(
    (sum, line) => sum + oddsOfSaying(model, line.replace(/ ~/g, '|'), temperature, start.length),
    0,
  );
  return { ramble: Math.max(0, 1 - ended), fresh: Math.max(0, ended - old) };
}

// ── Judging a level ──────────────────────────────────────────────────────

export interface Verdict {
  pass: boolean;
  /** The odds the goal is measured by: of saying the target, or each task's own. */
  odds: number[];
  said: string[];
}

/** How a task goes at a temperature: the odds it is measured by, and whether that's enough. */
export function tryTask(model: Model, task: Task, temperature: number, heard: readonly string[]) {
  const odds =
    task.want === 'exact'
      ? oddsOfSaying(model, task.line, temperature, tokens(task.prompt).length)
      : outcomes(model, temperature, heard, task.prompt).fresh;
  return { odds, pass: odds >= task.odds - 1e-9 };
}

/** A level's verdict for the reads given and, in a tune level, each task's temperature. */
export function judge(
  spec: LevelSpec,
  reads: readonly number[],
  temperatures: readonly number[] = [],
): Verdict {
  const model = modelFor(spec, reads);
  const goal = spec.goal;
  if (goal.kind === 'say') {
    const { said, tie, ended } = favourite(model);
    const pass = ended && tie === null && said.join(' ') === tokens(spec.target!).join(' ');
    return { pass, odds: [pass ? 1 : 0], said };
  }
  if (goal.kind === 'odds') {
    const odds = oddsOfSaying(model, spec.target!, goal.temperature);
    return { pass: odds >= goal.odds - 1e-9, odds: [odds], said: [] };
  }
  const heard = [...spec.heard, ...reads.map((i) => spec.shelf[i]!)];
  const tries = goal.tasks.map((task, i) => tryTask(model, task, temperatures[i] ?? 0, heard));
  return { pass: tries.every((t) => t.pass), odds: tries.map((t) => t.odds), said: [] };
}

/** Every way to spend up to `reads` reads on the shelf, fewest reads first. */
export function readings(shelf: number, reads: number): number[][] {
  const out: number[][] = [[]];
  const grow = (from: number, picked: number[]) => {
    if (picked.length === reads) return;
    for (let i = from; i < shelf; i++) {
      const next = [...picked, i];
      out.push(next);
      grow(i, next);
    }
  };
  grow(0, []);
  return out.sort((a, b) => a.length - b.length);
}

/** The fewest reads that pass a level, at the best temperatures the player can pick; or null. */
export function fewestReads(spec: LevelSpec): number | null {
  const goal = spec.goal;
  for (const reads of readings(spec.shelf.length, spec.reads)) {
    if (goal.kind !== 'tune') {
      if (judge(spec, reads).pass) return reads.length;
      continue;
    }
    const model = modelFor(spec, reads);
    const heard = [...spec.heard, ...reads.map((i) => spec.shelf[i]!)];
    if (goal.tasks.every((task) => TEMPERATURES.some((t) => tryTask(model, task, t, heard).pass)))
      return reads.length;
  }
  return null;
}

/** Stars for a pass: three at the fewest reads possible, two with one more, else one. */
export function starsFor(used: number, fewest: number): 1 | 2 | 3 {
  return used <= fewest ? 3 : used === fewest + 1 ? 2 : 1;
}

export type Rng = () => number;

/** A seeded random source (mulberry32), so Pip's lines can be replayed in tests. */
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
