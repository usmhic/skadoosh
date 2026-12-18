/**
 * Ranks for skadoosh play, worked out from saved progress. No account, no server: the rank is
 * recomputed from the browser's progress record, so it can never drift from it.
 *
 * Every stage a player has cleared is a star, and its type comes from the best stars earned
 * there: one star makes a red dwarf, two a yellow sun, three a blue giant. A finished group of
 * three-star stages (a Frames wing, or five stages in a row of an action game) goes supernova.
 * Rank points add up the stars by type, plus a little for each game's best score. Each rank
 * asks for enough points and, from Moon up, for enough stars of the right type, so grinding
 * one easy stage can't carry a player up the ladder.
 *
 * A shared leaderboard can plug in later through `LeaderboardSource`; `rankEntry` builds the
 * row a player would submit.
 */
import type { PlayState } from "./progress";

export type StarType = "red-dwarf" | "yellow-sun" | "blue-giant" | "supernova";

export const STAR_TYPES: Array<{
  id: StarType;
  name: string;
  /** Rank points each star of this type is worth. */
  worth: number;
  colour: string;
  /** How a player earns one. */
  how: string;
}> = [
  {
    id: "red-dwarf",
    name: "Red dwarf",
    worth: 5,
    colour: "#ff7a6b",
    how: "Clear a stage with one star",
  },
  {
    id: "yellow-sun",
    name: "Yellow sun",
    worth: 15,
    colour: "#ffd36b",
    how: "Clear a stage with two stars",
  },
  {
    id: "blue-giant",
    name: "Blue giant",
    worth: 30,
    colour: "#6bb8ff",
    how: "Clear a stage with three stars",
  },
  {
    id: "supernova",
    name: "Supernova",
    worth: 100,
    colour: "#c79bff",
    how: "Three-star a whole group of stages",
  },
];

export type StarCensus = Record<StarType, number>;

export interface Rank {
  id: string;
  name: string;
  /** Rank points needed. */
  points: number;
  /** Stars of one type needed as well, if any. */
  needs?: { type: StarType; count: number };
  colour: string;
}

export const RANKS: Rank[] = [
  { id: "stardust", name: "Stardust", points: 0, colour: "#9aa3b8" },
  { id: "comet", name: "Comet", points: 50, colour: "#7cf5c8" },
  {
    id: "moon",
    name: "Moon",
    points: 150,
    needs: { type: "blue-giant", count: 1 },
    colour: "#d9dde8",
  },
  {
    id: "planet",
    name: "Planet",
    points: 400,
    needs: { type: "blue-giant", count: 5 },
    colour: "#5ad1c8",
  },
  {
    id: "sun",
    name: "Sun",
    points: 900,
    needs: { type: "blue-giant", count: 12 },
    colour: "#ffd36b",
  },
  {
    id: "nova",
    name: "Nova",
    points: 1800,
    needs: { type: "supernova", count: 1 },
    colour: "#ff9e7a",
  },
  {
    id: "neutron-star",
    name: "Neutron star",
    points: 3500,
    needs: { type: "supernova", count: 3 },
    colour: "#6bb8ff",
  },
  {
    id: "quasar",
    name: "Quasar",
    points: 6000,
    needs: { type: "supernova", count: 6 },
    colour: "#c79bff",
  },
  {
    id: "black-hole",
    name: "Black hole",
    points: 10000,
    needs: { type: "supernova", count: 12 },
    colour: "#ff6bd6",
  },
];

/** A star's type from the best stars earned on its stage. */
export function starTypeFor(stars: number): StarType | null {
  if (stars >= 3) return "blue-giant";
  if (stars === 2) return "yellow-sun";
  if (stars === 1) return "red-dwarf";
  return null;
}

/** How many stars of each type the player holds, in one game or across all of them. */
export function starCensus(state: PlayState, gameId?: string): StarCensus {
  const census: StarCensus = {
    "red-dwarf": 0,
    "yellow-sun": 0,
    "blue-giant": 0,
    supernova: 0,
  };
  const games = gameId
    ? [state.games[gameId]].filter((g) => !!g)
    : Object.values(state.games);
  for (const game of games) {
    for (const room of Object.values(game.rooms)) {
      const type = starTypeFor(room.stars);
      if (type) census[type] += 1;
    }
    census.supernova += game.supernovas.length;
  }
  return census;
}

/** Rank points a best score adds: its square root, so every game's scale counts about the same. */
export function scorePoints(score: number): number {
  return score > 0 ? Math.floor(Math.sqrt(score)) : 0;
}

export function rankPoints(state: PlayState): number {
  const census = starCensus(state);
  let points = 0;
  for (const type of STAR_TYPES) points += census[type.id] * type.worth;
  for (const game of Object.values(state.games)) {
    points += scorePoints(game.best?.score ?? 0);
  }
  return points;
}

function meets(rank: Rank, points: number, census: StarCensus): boolean {
  if (points < rank.points) return false;
  return !rank.needs || census[rank.needs.type] >= rank.needs.count;
}

export interface RankInfo {
  rank: Rank;
  /** Position on the ladder, from 1. */
  level: number;
  next: Rank | null;
  points: number;
  census: StarCensus;
  /** How far toward the next rank, from 0 to 1, counting the slower of points and stars. */
  progress: number;
  /** What the next rank still asks for. */
  missing: { points: number; stars: { type: StarType; count: number } | null };
}

export function rankOf(state: PlayState): RankInfo {
  const points = rankPoints(state);
  const census = starCensus(state);
  let index = 0;
  for (let i = 1; i < RANKS.length; i++) {
    if (meets(RANKS[i]!, points, census)) index = i;
    else break;
  }
  const rank = RANKS[index]!;
  const next = RANKS[index + 1] ?? null;
  let progress = 1;
  let missing: RankInfo["missing"] = { points: 0, stars: null };
  if (next) {
    const span = next.points - rank.points;
    const pointShare = Math.min(1, Math.max(0, (points - rank.points) / span));
    let starShare = 1;
    let starsMissing: RankInfo["missing"]["stars"] = null;
    if (next.needs) {
      const have = census[next.needs.type];
      starShare = Math.min(1, have / next.needs.count);
      if (have < next.needs.count) {
        starsMissing = {
          type: next.needs.type,
          count: next.needs.count - have,
        };
      }
    }
    progress = Math.min(pointShare, starShare);
    missing = {
      points: Math.max(0, next.points - points),
      stars: starsMissing,
    };
  }
  return { rank, level: index + 1, next, points, census, progress, missing };
}

// ── Leaderboard ──────────────────────────────────────────────────────────────

/** One player's row on a leaderboard. */
export interface RankEntry {
  /** A name the player picks; there are no accounts yet. */
  name: string;
  rank: string;
  points: number;
  census: StarCensus;
  bests: Record<string, number>;
  at: string;
}

/**
 * Where ranks are shared. Today the only source is this device; a server-backed source can
 * implement the same two calls once accounts exist.
 */
export interface LeaderboardSource {
  submit(entry: RankEntry): Promise<void>;
  top(limit: number): Promise<RankEntry[]>;
}

export function rankEntry(
  state: PlayState,
  name: string,
  now: Date = new Date(),
): RankEntry {
  const info = rankOf(state);
  const bests: Record<string, number> = {};
  for (const [id, game] of Object.entries(state.games)) {
    if (game.best) bests[id] = game.best.score;
  }
  return {
    name,
    rank: info.rank.id,
    points: info.points,
    census: info.census,
    bests,
    at: now.toISOString(),
  };
}

/** A leaderboard of one: this device's own entry, kept in the given store. */
export function localLeaderboard(
  store: Pick<Storage, "getItem" | "setItem"> | undefined,
  key = "skaddosh.play.board",
): LeaderboardSource {
  const read = (): RankEntry[] => {
    try {
      const raw = store?.getItem(key);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as RankEntry[]) : [];
    } catch {
      return [];
    }
  };
  return {
    async submit(entry) {
      const rows = read().filter((row) => row.name !== entry.name);
      rows.push(entry);
      try {
        store?.setItem(key, JSON.stringify(rows));
      } catch {
        // Storage blocked: the board lasts for this visit only.
      }
    },
    async top(limit) {
      return read()
        .sort((a, b) => b.points - a.points)
        .slice(0, limit);
    },
  };
}
