import {
  answer,
  loadFields,
  reveal,
  saveFields,
  snooze,
  type FieldsState,
} from "@skaddosh/fields";
import { useCallback, useSyncExternalStore } from "react";

/**
 * The fields a player has had revealed and when each recall question comes back, kept on this
 * device beside the rest of their progress.
 */

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

let current: FieldsState | null = null;
const listeners = new Set<() => void>();

function read(): FieldsState {
  current ??= loadFields(storage());
  return current;
}

function write(next: FieldsState): void {
  current = next;
  saveFields(storage(), next);
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useFields() {
  const state = useSyncExternalStore(subscribe, read, read);
  return {
    state,
    reveal: useCallback(
      (
        gameId: string,
        chapter: number,
        values: Record<string, string | number>,
      ) => write(reveal(read(), gameId, chapter, new Date(), values)),
      [],
    ),
    answer: useCallback(
      (gameId: string, chapter: number, right: boolean) =>
        write(answer(read(), gameId, chapter, right)),
      [],
    ),
    snooze: useCallback(
      (gameId: string, chapter: number) =>
        write(snooze(read(), gameId, chapter)),
      [],
    ),
  };
}
