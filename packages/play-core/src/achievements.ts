import {
  PLAY_KUDOS,
  supernovaCount,
  totalStars,
  type PlayState,
} from "./progress";
import { rankOf } from "./rank";

/**
 * Achievements: small badges for milestones, each paid once in Kudos. Some belong to the whole
 * gallery and are worked out from progress (stars, ranks, games tried). Others belong to one
 * game: the game lists them in its GameInfo and reports them as feats when a run earns one,
 * or names a score that earns it on its own.
 *
 * Earned badges are kept in PlayState.badges under a key: the badge id for gallery badges,
 * `<gameId>/<badgeId>` for a game's own.
 */

export interface Badge {
  id: string;
  name: string;
  /** How to earn it, shown before it's earned. */
  hint: string;
}

/** A game's own badge. With a score, any run reaching it earns the badge. */
export interface GameBadge extends Badge {
  score?: number;
}

/** Games played: any with a best score or a solved room. */
export function gamesPlayed(state: PlayState): number {
  return Object.values(state.games).filter(
    (g) => (g.best?.score ?? 0) > 0 || Object.keys(g.rooms).length > 0,
  ).length;
}

interface GalleryBadge extends Badge {
  earned(state: PlayState): boolean;
}

const rankAtLeast = (level: number) => (state: PlayState) =>
  rankOf(state).level >= level;

export const GALLERY_BADGES: GalleryBadge[] = [
  {
    id: "first-go",
    name: "First go",
    hint: "Finish a round of any game",
    earned: (s) => gamesPlayed(s) >= 1,
  },
  {
    id: "explorer",
    name: "Explorer",
    hint: "Play 5 different games",
    earned: (s) => gamesPlayed(s) >= 5,
  },
  {
    id: "full-house",
    name: "Full house",
    hint: "Play 12 different games",
    earned: (s) => gamesPlayed(s) >= 12,
  },
  {
    id: "star-catcher",
    name: "Star catcher",
    hint: "Earn 25 stars",
    earned: (s) => totalStars(s) >= 25,
  },
  {
    id: "star-hoard",
    name: "Star hoard",
    hint: "Earn 100 stars",
    earned: (s) => totalStars(s) >= 100,
  },
  {
    id: "supernova",
    name: "Supernova",
    hint: "Three-star a whole group of stages",
    earned: (s) => supernovaCount(s) >= 1,
  },
  {
    id: "comet",
    name: "Comet",
    hint: "Reach the Comet rank",
    earned: rankAtLeast(2),
  },
  {
    id: "planet",
    name: "Planet",
    hint: "Reach the Planet rank",
    earned: rankAtLeast(4),
  },
  {
    id: "regular",
    name: "Regular",
    hint: "Solve the daily room 7 days running",
    earned: (s) => Object.values(s.games).some((g) => g.streak.best >= 7),
  },
];

export function badgeKey(id: string, gameId?: string): string {
  return gameId ? `${gameId}/${id}` : id;
}

export function hasBadge(state: PlayState, key: string): boolean {
  return Boolean(state.badges?.[key]);
}

/**
 * Grants every badge now earned and not yet held: the gallery's, plus `feats`, keys of game
 * badges a run just earned. Each new badge pays PLAY_KUDOS.BADGE_KUDOS. Returns the new keys.
 */
export function grantBadges(
  state: PlayState,
  feats: string[],
  at: string,
): { state: PlayState; granted: string[] } {
  const keys = [
    ...GALLERY_BADGES.filter((b) => b.earned(state)).map((b) => b.id),
    ...feats,
  ];
  const granted = [...new Set(keys)].filter((k) => !hasBadge(state, k));
  if (granted.length === 0) return { state, granted };
  let kudos = state.kudos;
  const ledger = [...state.ledger];
  for (const key of granted) {
    kudos += PLAY_KUDOS.BADGE_KUDOS;
    ledger.push({
      at,
      amount: PLAY_KUDOS.BADGE_KUDOS,
      reason: "badge",
      ref: key,
    });
  }
  const badges = { ...state.badges };
  for (const key of granted) badges[key] = at;
  return {
    state: {
      ...state,
      kudos,
      ledger: ledger.slice(-PLAY_KUDOS.LEDGER_LIMIT),
      badges,
    },
    granted,
  };
}

/** Game badges a score reaches on its own. */
export function scoreFeats(
  gameId: string,
  badges: GameBadge[] | undefined,
  score: number,
): string[] {
  return (badges ?? [])
    .filter((b) => b.score !== undefined && score >= b.score)
    .map((b) => badgeKey(b.id, gameId));
}

/** For tests and the rank page: how many of a game's badges are held. */
export function heldCount(
  state: PlayState,
  gameId: string,
  badges: GameBadge[],
): number {
  return badges.filter((b) => hasBadge(state, badgeKey(b.id, gameId))).length;
}
