import {
  loadState,
  recordOpen,
  recordRun,
  recordSolve,
  saveState,
  spendOnHint,
  type Award,
  type PlayState,
  type RunAward,
  type RunInput,
  type SolveInput,
} from "@skaddosh/play-core";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface PlayStore {
  state: PlayState;
  solve(input: SolveInput): Award;
  /** Records a finished run of an action game. */
  finishRun(input: RunInput): RunAward;
  /** False when there aren't enough Kudos. */
  spendHint(gameId: string, ref: string): boolean;
  /** Notes that a game was opened, for the gallery's recently-opened order. */
  open(gameId: string): void;
}

const Context = createContext<PlayStore | null>(null);

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function PlayProvider({ children }: { children: ReactNode }) {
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
      const { state: next, award } = recordSolve(loadState(storage()), input);
      commit(next);
      return award;
    },
    [commit],
  );

  const spendHint = useCallback(
    (gameId: string, ref: string) => {
      const next = spendOnHint(loadState(storage()), gameId, ref);
      if (!next) return false;
      commit(next);
      return true;
    },
    [commit],
  );

  const finishRun = useCallback(
    (input: RunInput) => {
      const { state: next, award } = recordRun(loadState(storage()), input);
      commit(next);
      return award;
    },
    [commit],
  );

  const open = useCallback(
    (gameId: string) => {
      commit(recordOpen(loadState(storage()), gameId));
    },
    [commit],
  );

  const value = useMemo(
    () => ({ state, solve, spendHint, finishRun, open }),
    [state, solve, spendHint, finishRun, open],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePlay(): PlayStore {
  const store = useContext(Context);
  if (!store) throw new Error("usePlay needs a PlayProvider.");
  return store;
}
