import type { GameInfo } from '@skaddosh/play-core';
import { balanceGame } from './balance';
import { bloomGame } from './bloom';
import { mow } from './constellation';
import { bluffGame } from './bluff';
import { conveyorGame } from './conveyor';
import { cutterGame } from './cutter';
import { fizzGame } from './fizz';
import { flockGame } from './flock';
import { hunchGame } from './hunch';
import { lostfoundGame } from './lostfound';
import { parrotGame } from './parrot';
import { valleyGame } from './valley';
import { frames } from './frames';
import { glueGame } from './glue';
import { lastDropGame } from './lastdrop';
import { moonBase } from './moonbase';
import { bigFish } from './nova';
import { bumble } from './orbit';
import { pantryGame } from './pantry';
import { postRoomGame } from './postroom';
import { seatingGame } from './seating';
import { croak } from './pulsar';
import { rallyGame } from './rally';
import type { GameModule } from './types';
import { magnetGolf } from './wormhole';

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
  bloomGame,
  fizzGame,
  bigFish,
  croak,
  bumble,
  moonBase,
  conveyorGame,
  lastDropGame,
  rallyGame,
  bluffGame,
  postRoomGame,
  frames,
  seatingGame,
  mow,
  pantryGame,
  cutterGame,
  balanceGame,
  glueGame,
  magnetGolf,
];

export const GAMES: GameInfo[] = GAME_MODULES.map((game) => game.info);

export function moduleOf(id: string): GameModule | undefined {
  return GAME_MODULES.find((game) => game.info.id === id);
}
