import type { Chapter, Field, Question } from "./types";

/**
 * Which chapters a player has had revealed, and when each chapter's question comes back. A
 * question answered right waits longer each time, 1, 3, 7 and then 21 days; one answered wrong
 * comes back the next day. Spacing like this keeps what was learned for longer than doing it all
 * at once.
 */

export const FIELDS_KEY = "skaddosh.fields.v1";
export const GAPS_DAYS = [1, 3, 7, 21] as const;
const DAY = 864e5;

export interface Card {
  /** Which gap it is waiting out, 0 to 3. */
  box: number;
  due: string;
  /** Recall questions asked so far, to take turns between them. */
  asked: number;
}

export interface FieldsState {
  version: 1;
  /** When each chapter was revealed, by "<game id>:<chapter>". */
  revealed: Record<string, string>;
  cards: Record<string, Card>;
  /** The numbers from the run that revealed each chapter, so its report reads the same later. */
  values?: Record<string, Record<string, string | number>>;
}

export function emptyFields(): FieldsState {
  return { version: 1, revealed: {}, cards: {} };
}

export const chapterKey = (gameId: string, chapter: number) =>
  `${gameId}:${chapter}`;

export function isRevealed(
  state: FieldsState,
  gameId: string,
  chapter: number,
): boolean {
  return chapterKey(gameId, chapter) in state.revealed;
}

const later = (now: Date, days: number) =>
  new Date(now.getTime() + days * DAY).toISOString();

/**
 * Marks a chapter revealed, keeping the numbers its report was filled from; its recall question
 * is due a day later.
 */
export function reveal(
  state: FieldsState,
  gameId: string,
  chapter: number,
  now: Date = new Date(),
  values: Record<string, string | number> = {},
): FieldsState {
  const key = chapterKey(gameId, chapter);
  if (key in state.revealed) return state;
  return {
    ...state,
    revealed: { ...state.revealed, [key]: now.toISOString() },
    values: { ...state.values, [key]: values },
    cards: {
      ...state.cards,
      [key]: { box: 0, due: later(now, GAPS_DAYS[0]), asked: 0 },
    },
  };
}

/** The chapter whose question has waited longest past its time, for one game, or null. */
export function dueChapter(
  state: FieldsState,
  gameId: string,
  now: Date = new Date(),
): number | null {
  let best: { n: number; due: number } | null = null;
  for (const [key, card] of Object.entries(state.cards)) {
    const [id, n] = key.split(":");
    if (id !== gameId) continue;
    const due = Date.parse(card.due);
    if (due > now.getTime()) continue;
    if (!best || due < best.due) best = { n: Number(n), due };
  }
  return best?.n ?? null;
}

/** The question a recall round asks for a chapter: its recall questions take turns. */
export function recallQuestion(chapter: Chapter, card: Card): Question {
  const rest = chapter.questions.slice(1);
  const pool = rest.length ? rest : chapter.questions;
  return pool[card.asked % pool.length]!;
}

/** Records an answer: right moves the question to a longer wait, wrong brings it back tomorrow. */
export function answer(
  state: FieldsState,
  gameId: string,
  chapter: number,
  right: boolean,
  now: Date = new Date(),
): FieldsState {
  const key = chapterKey(gameId, chapter);
  const card = state.cards[key];
  if (!card) return state;
  const box = right ? Math.min(card.box + 1, GAPS_DAYS.length - 1) : 0;
  return {
    ...state,
    cards: {
      ...state.cards,
      [key]: { box, due: later(now, GAPS_DAYS[box]!), asked: card.asked + 1 },
    },
  };
}

/** Puts a question off until tomorrow without counting it as answered. */
export function snooze(
  state: FieldsState,
  gameId: string,
  chapter: number,
  now: Date = new Date(),
): FieldsState {
  const key = chapterKey(gameId, chapter);
  const card = state.cards[key];
  if (!card) return state;
  return {
    ...state,
    cards: { ...state.cards, [key]: { ...card, due: later(now, 1) } },
  };
}

export function loadFields(store: Storage | undefined): FieldsState {
  try {
    const raw = store?.getItem(FIELDS_KEY);
    if (!raw) return emptyFields();
    const data = JSON.parse(raw) as Partial<FieldsState>;
    if (data.version !== 1) return emptyFields();
    return {
      version: 1,
      revealed: data.revealed ?? {},
      cards: data.cards ?? {},
      values: data.values ?? {},
    };
  } catch {
    return emptyFields();
  }
}

export function saveFields(
  store: Storage | undefined,
  state: FieldsState,
): void {
  try {
    store?.setItem(FIELDS_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the field still plays, it just isn't remembered.
  }
}

/** How many of a field's chapters a player has had revealed. */
export function chaptersRevealed(state: FieldsState, field: Field): number {
  return field.chapters.filter((c) => isRevealed(state, field.gameId, c.n))
    .length;
}

/** The numbers a chapter's report was filled from when it was revealed. */
export function revealedValues(
  state: FieldsState,
  gameId: string,
  chapter: number,
): Record<string, string | number> {
  return state.values?.[chapterKey(gameId, chapter)] ?? {};
}
