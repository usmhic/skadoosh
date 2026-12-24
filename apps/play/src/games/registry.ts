import type { GameInfo } from '@skaddosh/play-core';
import { conveyorGame } from './conveyor';
import { flockGame } from './flock';
import { hunchGame } from './hunch';
import { lostfoundGame } from './lostfound';
import { parrotGame } from './parrot';
import { valleyGame } from './valley';
import type { GameModule } from './types';

/**
 * Every game in the gallery, in the order a new player sees them. To add a game, give it a
 * folder with an index.tsx that exports a GameModule, and list it here.
 */
export const GAME_MODULES: GameModule[] = [
  flockGame,
  parrotGame,
  lostfoundGame,
  valleyGame,
  hunchGame,
  conveyorGame,
];

export const GAMES: GameInfo[] = GAME_MODULES.map((game) => game.info);

export function moduleOf(id: string): GameModule | undefined {
  return GAME_MODULES.find((game) => game.info.id === id);
}
