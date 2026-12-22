/**
 * A field is what a game secretly teaches. It comes in chapters, one idea each, and each chapter
 * ends in a Field Report: the line that names the field, what the player did beside what it's
 * called, where the idea is used, what the game simplified, a question, and the sources that
 * back every line.
 */

/** A question answered with one tap; `answer` is the index of the right choice. */
export interface Question {
  ask: string;
  choices: string[];
  answer: number;
  /** One or two sentences on why, shown after answering. */
  why: string;
}

/**
 * One row of a report: something the player did, beside what the field calls it. `did` may hold
 * {placeholders} that the game fills from the player's own run.
 */
export interface Term {
  did: string;
  called: string;
  means: string;
}

export interface Source {
  title: string;
  url: string;
}

export interface Chapter {
  /** 1-based, in the order the game reveals them. */
  n: number;
  title: string;
  /** The one sentence that names the field. */
  line: string;
  terms: Term[];
  uses: string[];
  simplified: string;
  /** The first is asked in the report; the rest come back in recall rounds. */
  questions: Question[];
  sources: Source[];
}

export interface Field {
  /** The game that teaches it, by catalogue id, or a key of its own when the game changed field. */
  gameId: string;
  name: string;
  /** Shown once every chapter has been revealed. */
  summary: string;
  chapters: Chapter[];
}

/** Fills a line's {placeholders} from a run's numbers; unknown ones stay as they are. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in values ? String(values[key]) : whole,
  );
}
