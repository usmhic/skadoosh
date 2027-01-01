import {
  loadState,
  scoreFeats,
  recordOpen,
  recordRun,
  recordSolve,
  saveState,
  spendOnHint,
  type Award,
  type GameBadge,
  type PlayState,
  type RunAward,
  type RunInput,
  type SolveInput,
} from '@skaddosh/play-core';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface PlayStore {
  state: PlayState;
  solve(input: SolveInput): Award;
  /** Records a finished run of an action game. */
  finishRun(input: RunInput): RunAward;
  /** False when there aren't enough Kudos. */
  spendHint(gameId: string, ref: string): boolean;
  /** Notes that a game was opened, for the gallery's recently-opened order. */
  open(gameId: string): void;
  /** Swaps in progress saved elsewhere, such as a signed-in player's from the server. */
  replace(state: PlayState): void;
}

const Context = createContext<PlayStore | null>(null);

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function PlayProvider({
  children,
  onRun,
  badgesOf,
  onKudos,
}: {
  children: ReactNode;
  /** Told about every finished run, after it is saved here. */
  onRun?: (input: RunInput, state: PlayState) => void;
  /** A game's own badges, so a score that earns one is noticed. */
  badgesOf?: (gameId: string) => GameBadge[] | undefined;
  /** Told how many Kudos play just earned (positive) or spent (negative). */
  onKudos?: (delta: number) => void;
}) {
  const [state, setState] = useState<PlayState>(() => {
    const loaded = loadState(storage());
    saveState(storage(), loaded);
    return loaded;
  });

  const commit = useCallback((next: PlayState) => {
    saveState(storage(), next);
    setState(next);
  }, []);

  const solve = useCallback(
    (input: SolveInput) => {
      // Read the latest saved state so two tabs don't pay the same stars twice.
      const before = loadState(storage());
      const { state: next, award } = recordSolve(before, input);
      commit(next);
      onKudos?.(next.kudos - before.kudos);
      return award;
    },
    [commit, onKudos],
  );

  const spendHint = useCallback(
    (gameId: string, ref: string) => {
      const before = loadState(storage());
      const next = spendOnHint(before, gameId, ref);
      if (!next) return false;
      commit(next);
      onKudos?.(next.kudos - before.kudos);
      return true;
    },
    [commit, onKudos],
  );

  const finishRun = useCallback(
    (run: RunInput) => {
      const input: RunInput = {
        ...run,
        feats: [...(run.feats ?? []), ...scoreFeats(run.gameId, badgesOf?.(run.gameId), run.score)],
      };
      const before = loadState(storage());
      const { state: next, award } = recordRun(before, input);
      commit(next);
      onKudos?.(next.kudos - before.kudos);
      onRun?.(input, next);
      return award;
    },
    [commit, onRun, badgesOf, onKudos],
  );

  const open = useCallback(
    (gameId: string) => {
      commit(recordOpen(loadState(storage()), gameId));
    },
    [commit],
  );

  const value = useMemo(
    () => ({ state, solve, spendHint, finishRun, open, replace: commit }),
    [state, solve, spendHint, finishRun, open, commit],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePlay(): PlayStore {
  const store = useContext(Context);
  if (!store) throw new Error('usePlay needs a PlayProvider.');
  return store;
}
