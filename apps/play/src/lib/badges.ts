import {
  badgeKey,
  GALLERY_BADGES,
  hasBadge,
  type Badge,
  type PlayState,
} from "@skaddosh/play-core";
import { GAME_MODULES } from "../games/registry";

export interface BadgeView extends Badge {
  key: string;
  /** The game it belongs to, or undefined for the gallery's own. */
  game?: string;
}

/** Every badge there is: the gallery's first, then each game's in gallery order. */
export function allBadges(): BadgeView[] {
  return [
    ...GALLERY_BADGES.map(({ id, name, hint }) => ({
      key: id,
      id,
      name,
      hint,
    })),
    ...GAME_MODULES.flatMap((m) =>
      (m.info.badges ?? []).map((b) => ({
        key: badgeKey(b.id, m.info.id),
        id: b.id,
        name: b.name,
        hint: b.hint,
        game: m.info.name,
      })),
    ),
  ];
}

export function badgeView(key: string): BadgeView | undefined {
  return allBadges().find((b) => b.key === key);
}

export function heldBadges(state: PlayState): BadgeView[] {
  return allBadges().filter((b) => hasBadge(state, b.key));
}
