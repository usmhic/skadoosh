import type { GameBadge } from './achievements';
/** The shelves of the gallery. */
export type GameCategory = 'quick' | 'action' | 'puzzle' | 'brain';

export const CATEGORIES: Array<{ id: GameCategory; name: string }> = [
  { id: 'quick', name: 'Quick' },
  { id: 'action', name: 'Action' },
  { id: 'puzzle', name: 'Puzzle' },
  { id: 'brain', name: 'Brain' },
];

/** Where a game can be played. */
export type Platform = 'web' | 'ios' | 'android' | 'macos' | 'windows';

export const PLATFORMS: Array<{ id: Platform; name: string }> = [
  { id: 'web', name: 'Web' },
  { id: 'ios', name: 'iOS' },
  { id: 'android', name: 'Android' },
  { id: 'macos', name: 'macOS' },
  { id: 'windows', name: 'Windows' },
];

/** What the gallery needs to know to hang a game on its wall. */
export interface GameInfo {
  /** Stable id: used in URLs and saved progress. */
  id: string;
  name: string;
  /** One line under the name. */
  tagline: string;
  /** A sentence on how it plays. */
  description: string;
  status: 'live' | 'soon';
  category: GameCategory;
  /** Typical length of one round, for the card. */
  minutes: string;
  /** Where it plays today. Leave out for the web only. */
  platforms?: Platform[];
  /** The card's plate colour, as hex, for apps that draw the card themselves. */
  plate?: string;
  /** False for games with no score to rank. */
  leaderboard?: boolean;
  /** The game's own achievement badges. */
  badges?: GameBadge[];
}

export function platformsOf(game: GameInfo): Platform[] {
  return game.platforms ?? ['web'];
}
