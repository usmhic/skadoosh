import type { GameInfo } from "@skaddosh/play-core";
import { mow } from "./constellation";
import { frames } from "./frames";
import { bigFish } from "./nova";
import { bumble } from "./orbit";
import { postRoomGame } from "./postroom";
import { seatingGame } from "./seating";
import { croak } from "./pulsar";
import type { GameModule } from "./types";
import { magnetGolf } from "./wormhole";

/**
 * Every game in the gallery, in the order a new player sees them. To add a game, give it a
 * folder with an index.tsx that exports a GameModule, and list it here.
 */
export const GAME_MODULES: GameModule[] = [
  bigFish,
  croak,
  bumble,
  postRoomGame,
  frames,
  seatingGame,
  mow,
  magnetGolf,
];

export const GAMES: GameInfo[] = GAME_MODULES.map((game) => game.info);

export function moduleOf(id: string): GameModule | undefined {
  return GAME_MODULES.find((game) => game.info.id === id);
}
