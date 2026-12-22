import {
  gameInfo,
  loadState,
  recordOpen,
  recordRun,
  saveState,
  scoreFeats,
  levelStars as coreLevelStars,
  unlockedLevel as coreUnlockedLevel,
  spendOnHint,
  PLAY_KUDOS,
  type PlayState,
  type RunAward,
  type RunInput,
} from '@skaddosh/play-core';
import { useSyncExternalStore } from 'react';
import { pushProgress, reportRun } from './player';
import { kv } from './storage';

/**
 * The player's progress on this phone: Kudos, stars, bests and badges, in the same shape and
 * with the same rules as the web (@skaddosh/play-core). Native games and the web games in the
 * app's web view share it: the web view is handed it when a game opens and sends it back as it
 * changes (see web-game.tsx).
 */
let state: PlayState = loadState(kv);
saveState(kv, state);
const listeners = new Set<() => void>();

function commit(next: PlayState): void {
  state = next;
  saveState(kv, next);
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function usePlayState(): PlayState {
  return useSyncExternalStore(subscribe, () => state);
}

export function playState(): PlayState {
  return state;
}

/** Records a finished level or run, pays its Kudos and badges, and tells the leaderboard. */
export function finishRun(run: RunInput): RunAward {
  const input: RunInput = {
    ...run,
    feats: [
      ...(run.feats ?? []),
      ...scoreFeats(run.gameId, gameInfo(run.gameId).badges, run.score),
    ],
  };
  const { state: next, award } = recordRun(state, input);
  commit(next);
  reportRun(input, next);
  return award;
}

/** Spends a hint's worth of Kudos, as for extra moves. False when there aren't enough. */
export function spendKudos(gameId: string, ref: string): boolean {
  const next = spendOnHint(state, gameId, ref);
  if (!next) return false;
  commit(next);
  pushProgress(next);
  return true;
}

export const HELP_COST = PLAY_KUDOS.HINT_COST;

/** Notes that a game was opened, for the home screen's order. */
export function openGame(gameId: string): void {
  commit(recordOpen(state, gameId));
}

/** Swaps in progress saved elsewhere: a web game's, or a signed-in player's from the server. */
export function replaceState(next: PlayState, push = false): void {
  commit(next);
  if (push) pushProgress(next);
}

/** Stars earned on a level, 0 to 3. */
export function levelStars(gameId: string, level: number): number {
  return coreLevelStars(state, gameId, level);
}

/** The highest level a game has open: one past the furthest won. */
export function unlockedLevel(gameId: string): number {
  return coreUnlockedLevel(state, gameId);
}
