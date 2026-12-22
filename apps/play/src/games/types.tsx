import type { GameInfo } from '@skaddosh/play-core';
import type { ComponentType, ReactNode } from 'react';

/**
 * Everything the app needs to know about one game. Each game's folder exports one of these from
 * its index.tsx, and games/registry.ts lists them: that list is the only place a new game is
 * added. The rules of a game live in a package of its own (like @skaddosh/frames), so other
 * platforms can play the same game.
 */
export interface GameModule {
  info: GameInfo;
  /** The gallery card: a background colour and the cover art drawn over it. */
  card: { background: string; Cover: ComponentType };
  /** The page for a path under /<id>, or null when the game has no such page. */
  page: (path: string) => ReactNode | null;
  /** True where a round is being played, so the page may go full screen. */
  isRound: (path: string) => boolean;
}

/** A game that is one page at /<id>, like every arcade and brain game. */
export function onePageGame(
  info: GameInfo,
  card: GameModule['card'],
  Page: ComponentType,
): GameModule {
  const path = `/${info.id}`;
  return {
    info,
    card,
    page: (p) => (p === path ? <Page /> : null),
    isRound: (p) => p === path,
  };
}
