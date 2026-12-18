import { grantBadges } from "./achievements";
import { rankOf, type Rank } from "./rank";

/**
 * Progress for skadoosh play, kept on the player's device. No account, no server.
 *
 * Hot Kudos here are play Kudos: they look and behave like the Hot Kudos in docs/KUDOS.md (a
 * starter grant, earned by doing, spent on help), and every change writes a ledger row, but
 * they never touch the account wallet. Bridging them to real Kudos would go through
 * packages/api/src/lib/kudos-ledger.ts, as AGENTS.md requires.
 *
 * Supernova stars: every room awards up to three stars. When every room in a group (a wing of
 * the gallery) holds three stars, the group goes supernova and pays a one-time bonus. Action
 * games group their stages in fives: three-star stages 1 to 5 of one game and they go supernova.
 *
 * Every function here is pure: it takes a state and returns a new one.
 */

export const PLAY_KUDOS = {
  /** Same as the account signup grant in kudos-economy.ts. */
  STARTER_GRANT: 25,
  /** Paid once per star the first time it's earned, so replays only pay for improvement. */
  PER_STAR: 2,
  DAILY_BONUS: 5,
  /** Extra Kudos per day of streak, capped. */
  STREAK_BONUS_PER_DAY: 1,
  STREAK_BONUS_MAX: 7,
  HINT_COST: 2,
  SUPERNOVA_BONUS: 25,
  /** Action games: stages per supernova group. */
  RUN_GROUP: 5,
  /** Action games: one Kudos per this many points in a run, capped per run. */
  RUN_POINTS_PER_KUDOS: 600,
  RUN_KUDOS_MAX: 10,
  /** Paid once for each achievement badge. */
  BADGE_KUDOS: 10,
  /** The ledger keeps this many recent rows. */
  LEDGER_LIMIT: 200,
} as const;

export type Stars = 0 | 1 | 2 | 3;

export type LedgerReason =
  | "starter"
  | "stars"
  | "daily"
  | "streak"
  | "supernova"
  | "hint"
  | "run"
  | "badge";

export interface LedgerEntry {
  at: string;
  /** Positive when earned, negative when spent. */
  amount: number;
  reason: LedgerReason;
  gameId?: string;
  ref?: string;
}

export interface RoomRecord {
  stars: Stars;
  bestChecks: number;
  solvedAt: string;
}

export interface DailyRecord {
  stars: Stars;
  checks: number;
  hints: number;
  solvedAt: string;
}

export interface GameProgress {
  rooms: Record<string, RoomRecord>;
  /** Groups (wings) that went supernova. */
  supernovas: string[];
  daily: Record<string, DailyRecord>;
  streak: { count: number; lastDate: string | null; best: number };
  /** Action games: the best run so far. Missing in older saves. */
  best?: { score: number; galaxy: number; at: string };
  /** When the player last opened the game, for the gallery's order. Missing in older saves. */
  openedAt?: string;
}

export interface PlayState {
  version: 1;
  kudos: number;
  ledger: LedgerEntry[];
  games: Record<string, GameProgress>;
  /** Achievement badges held, by key, with when each was earned. Missing in older saves. */
  badges?: Record<string, string>;
}

export function createState(now: Date = new Date()): PlayState {
  return {
    version: 1,
    kudos: PLAY_KUDOS.STARTER_GRANT,
    ledger: [
      {
        at: now.toISOString(),
        amount: PLAY_KUDOS.STARTER_GRANT,
        reason: "starter",
      },
    ],
    games: {},
  };
}

export function emptyGame(): GameProgress {
  return {
    rooms: {},
    supernovas: [],
    daily: {},
    streak: { count: 0, lastDate: null, best: 0 },
  };
}

export function gameOf(state: PlayState, gameId: string): GameProgress {
  return state.games[gameId] ?? emptyGame();
}

/** Three stars for a first-try solve with no hints, two for a quick one, one for any solve. */
export function starsFor({
  checks,
  hints,
}: {
  checks: number;
  hints: number;
}): Exclude<Stars, 0> {
  if (checks <= 1 && hints === 0) return 3;
  if (checks <= 3 && hints <= 1) return 2;
  return 1;
}

/** The calendar day before a YYYY-MM-DD key. */
export function previousDay(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** The streak as it stands today: it holds while the last daily solve was today or yesterday. */
export function currentStreak(game: GameProgress, today: string): number {
  const last = game.streak.lastDate;
  return last === today || last === previousDay(today) ? game.streak.count : 0;
}

export interface SolveInput {
  gameId: string;
  roomId: string;
  checks: number;
  hints: number;
  /** The group (wing) this room hangs in, with all its room ids, for supernovas. */
  group?: { id: string; roomIds: string[] };
  /** Set when this is a daily room, as YYYY-MM-DD. */
  dailyKey?: string;
  /** Keys of game badges this solve earned (see achievements.ts). */
  feats?: string[];
}

export interface Award {
  stars: Exclude<Stars, 0>;
  /** Stars this solve added beyond the room's best so far. */
  newStars: number;
  kudos: number;
  lines: Array<{ reason: LedgerReason; amount: number }>;
  supernova: string | null;
  streak: number | null;
  /** The new rank, when this solve moved the player up. */
  rankUp: Rank | null;
  /** Keys of the badges this solve earned. */
  badges: string[];
}

function write(state: PlayState, entry: LedgerEntry): PlayState {
  const ledger = [...state.ledger, entry].slice(-PLAY_KUDOS.LEDGER_LIMIT);
  return { ...state, kudos: state.kudos + entry.amount, ledger };
}

/** The new rank when `after` sits higher on the ladder than `before`, else null. */
export function rankUpBetween(
  before: PlayState,
  after: PlayState,
): Rank | null {
  const a = rankOf(before);
  const b = rankOf(after);
  return b.level > a.level ? b.rank : null;
}

export function recordSolve(
  state: PlayState,
  input: SolveInput,
  now: Date = new Date(),
): { state: PlayState; award: Award } {
  const at = now.toISOString();
  const stars = starsFor(input);
  let game = gameOf(state, input.gameId);
  let next = state;
  const lines: Award["lines"] = [];
  const pay = (reason: LedgerReason, amount: number, ref?: string) => {
    if (amount <= 0) return;
    next = write(next, { at, amount, reason, gameId: input.gameId, ref });
    lines.push({ reason, amount });
  };

  const before = game.rooms[input.roomId];
  const newStars = Math.max(0, stars - (before?.stars ?? 0));
  game = {
    ...game,
    rooms: {
      ...game.rooms,
      [input.roomId]: {
        stars: Math.max(stars, before?.stars ?? 0) as Stars,
        bestChecks: Math.min(input.checks, before?.bestChecks ?? Infinity),
        solvedAt: before?.solvedAt ?? at,
      },
    },
  };
  pay("stars", newStars * PLAY_KUDOS.PER_STAR, input.roomId);

  let streak: number | null = null;
  if (input.dailyKey && !game.daily[input.dailyKey]) {
    const continues = game.streak.lastDate === previousDay(input.dailyKey);
    const sameDay = game.streak.lastDate === input.dailyKey;
    const count = sameDay
      ? game.streak.count
      : continues
        ? game.streak.count + 1
        : 1;
    streak = count;
    game = {
      ...game,
      daily: {
        ...game.daily,
        [input.dailyKey]: {
          stars,
          checks: input.checks,
          hints: input.hints,
          solvedAt: at,
        },
      },
      streak: {
        count,
        lastDate: input.dailyKey,
        best: Math.max(game.streak.best, count),
      },
    };
    pay("daily", PLAY_KUDOS.DAILY_BONUS, input.dailyKey);
    pay(
      "streak",
      Math.min(count, PLAY_KUDOS.STREAK_BONUS_MAX) *
        PLAY_KUDOS.STREAK_BONUS_PER_DAY,
      input.dailyKey,
    );
  }

  let supernova: string | null = null;
  if (input.group && !game.supernovas.includes(input.group.id)) {
    const full = input.group.roomIds.every((id) => game.rooms[id]?.stars === 3);
    if (full) {
      supernova = input.group.id;
      game = { ...game, supernovas: [...game.supernovas, input.group.id] };
      pay("supernova", PLAY_KUDOS.SUPERNOVA_BONUS, input.group.id);
    }
  }

  next = { ...next, games: { ...next.games, [input.gameId]: game } };
  const earned = grantBadges(next, input.feats ?? [], at);
  for (const _ of earned.granted)
    lines.push({ reason: "badge", amount: PLAY_KUDOS.BADGE_KUDOS });
  next = earned.state;
  return {
    state: next,
    award: {
      stars,
      newStars,
      kudos: lines.reduce((s, l) => s + l.amount, 0),
      lines,
      supernova,
      streak,
      rankUp: rankUpBetween(state, next),
      badges: earned.granted,
    },
  };
}

export interface RunInput {
  gameId: string;
  score: number;
  /** The furthest stage reached (a galaxy in Nova Rush). */
  galaxy: number;
  /** Stages cleared this run, each with the stars it earned. */
  clears: Array<{ id: string; stars: Exclude<Stars, 0> }>;
  /** What the game calls its stages, plural, for supernova labels ("Fields"). */
  stageName?: string;
  /** Keys of game badges this run earned (see achievements.ts). */
  feats?: string[];
}

export interface RunAward {
  kudos: number;
  lines: Array<{ reason: LedgerReason; amount: number }>;
  newStars: number;
  /** True when this run beat the saved best score. */
  best: boolean;
  bestScore: number;
  /** Groups of stages that went supernova on this run, with a name to show. */
  supernovas: Array<{ id: string; label: string }>;
  /** The new rank, when this run moved the player up. */
  rankUp: Rank | null;
  /** Keys of the badges this run earned. */
  badges: string[];
}

/**
 * The group of five stages an action-game stage id belongs to, from ids like `sector-7`:
 * `{ id: "sector-6-10", label: "Sectors 6 to 10", ids: [...] }`. Null for other ids.
 */
export function runGroupOf(
  stageId: string,
  stageName?: string,
): { id: string; label: string; ids: string[] } | null {
  const match = /^([a-z]+)-(\d+)$/.exec(stageId);
  if (!match) return null;
  const prefix = match[1]!;
  const n = Number(match[2]);
  if (n < 1) return null;
  const size = PLAY_KUDOS.RUN_GROUP;
  const start = Math.floor((n - 1) / size) * size + 1;
  const end = start + size - 1;
  const ids = Array.from({ length: size }, (_, i) => `${prefix}-${start + i}`);
  const name = stageName ?? `${prefix[0]!.toUpperCase()}${prefix.slice(1)}s`;
  return {
    id: `${prefix}-${start}-${end}`,
    label: `${name} ${start} to ${end}`,
    ids,
  };
}

/**
 * Records a finished run of an action game. Kudos for the run's score (capped, so a long run
 * can't flood the balance), and stars for each stage the first time it's cleared at that level.
 */
export function recordRun(
  state: PlayState,
  input: RunInput,
  now: Date = new Date(),
): { state: PlayState; award: RunAward } {
  const at = now.toISOString();
  let game = gameOf(state, input.gameId);
  let next = state;
  const lines: RunAward["lines"] = [];
  const pay = (reason: LedgerReason, amount: number, ref?: string) => {
    if (amount <= 0) return;
    next = write(next, { at, amount, reason, gameId: input.gameId, ref });
    lines.push({ reason, amount });
  };

  let newStars = 0;
  const rooms = { ...game.rooms };
  for (const clear of input.clears) {
    const before = rooms[clear.id];
    const gained = Math.max(0, clear.stars - (before?.stars ?? 0));
    newStars += gained;
    rooms[clear.id] = {
      stars: Math.max(clear.stars, before?.stars ?? 0) as Stars,
      bestChecks: 1,
      solvedAt: before?.solvedAt ?? at,
    };
  }
  const previous = game.best?.score ?? 0;
  const isBest = input.score > previous;
  const supernovas: RunAward["supernovas"] = [];
  const known = new Set(game.supernovas);
  for (const clear of input.clears) {
    const group = runGroupOf(clear.id, input.stageName);
    if (!group || known.has(group.id)) continue;
    if (group.ids.every((id) => rooms[id]?.stars === 3)) {
      known.add(group.id);
      supernovas.push({ id: group.id, label: group.label });
    }
  }
  game = {
    ...game,
    rooms,
    supernovas: [...game.supernovas, ...supernovas.map((g) => g.id)],
    best: isBest ? { score: input.score, galaxy: input.galaxy, at } : game.best,
  };
  pay(
    "run",
    Math.min(
      PLAY_KUDOS.RUN_KUDOS_MAX,
      Math.floor(input.score / PLAY_KUDOS.RUN_POINTS_PER_KUDOS),
    ),
  );
  pay("stars", newStars * PLAY_KUDOS.PER_STAR);
  for (const group of supernovas) {
    pay("supernova", PLAY_KUDOS.SUPERNOVA_BONUS, group.id);
  }

  next = { ...next, games: { ...next.games, [input.gameId]: game } };
  const earned = grantBadges(next, input.feats ?? [], at);
  for (const _ of earned.granted)
    lines.push({ reason: "badge", amount: PLAY_KUDOS.BADGE_KUDOS });
  next = earned.state;
  return {
    state: next,
    award: {
      kudos: lines.reduce((s, l) => s + l.amount, 0),
      lines,
      newStars,
      best: isBest,
      bestScore: Math.max(previous, input.score),
      supernovas,
      rankUp: rankUpBetween(state, next),
      badges: earned.granted,
    },
  };
}

/** Notes that the player opened a game, so the gallery can show it first. */
export function recordOpen(
  state: PlayState,
  gameId: string,
  now: Date = new Date(),
): PlayState {
  const game = gameOf(state, gameId);
  return {
    ...state,
    games: {
      ...state.games,
      [gameId]: { ...game, openedAt: now.toISOString() },
    },
  };
}

/**
 * Orders games with the most recently opened first. Games never opened keep their order,
 * after the opened ones.
 */
export function byRecent<T extends { id: string }>(
  games: T[],
  state: PlayState,
): T[] {
  const opened = (id: string) => state.games[id]?.openedAt ?? "";
  return games
    .map((game, index) => ({ game, index }))
    .sort((a, b) => {
      const x = opened(a.game.id);
      const y = opened(b.game.id);
      if (x !== y) return x < y ? 1 : -1;
      return a.index - b.index;
    })
    .map(({ game }) => game);
}

/** Spends Kudos on a hint. Returns null when the balance is too low. */
export function spendOnHint(
  state: PlayState,
  gameId: string,
  ref: string,
  now: Date = new Date(),
): PlayState | null {
  if (state.kudos < PLAY_KUDOS.HINT_COST) return null;
  return write(state, {
    at: now.toISOString(),
    amount: -PLAY_KUDOS.HINT_COST,
    reason: "hint",
    gameId,
    ref,
  });
}

export function totalStars(state: PlayState, gameId?: string): number {
  const games = gameId ? [gameOf(state, gameId)] : Object.values(state.games);
  return games.reduce(
    (sum, g) => sum + Object.values(g.rooms).reduce((s, r) => s + r.stars, 0),
    0,
  );
}

export function supernovaCount(state: PlayState, gameId?: string): number {
  const games = gameId ? [gameOf(state, gameId)] : Object.values(state.games);
  return games.reduce((sum, g) => sum + g.supernovas.length, 0);
}

/** Recomputes the balance from the ledger's full history; true when they agree. */
export function ledgerBalances(state: PlayState): boolean {
  if (state.ledger.length >= PLAY_KUDOS.LEDGER_LIMIT) return true; // trimmed history can't be replayed
  return state.ledger.reduce((s, e) => s + e.amount, 0) === state.kudos;
}

// ── Storage ──────────────────────────────────────────────────────────────────

export const STORAGE_KEY = "skaddosh.play.v1";

export type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

function isState(value: unknown): value is PlayState {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<PlayState>;
  return (
    v.version === 1 &&
    typeof v.kudos === "number" &&
    Array.isArray(v.ledger) &&
    !!v.games &&
    typeof v.games === "object"
  );
}

/** Loads saved progress, or starts fresh (with the starter grant) when there's none or it's unreadable. */
export function loadState(
  store: KeyValueStore | undefined,
  now: Date = new Date(),
): PlayState {
  try {
    const raw = store?.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isState(parsed)) return parsed;
    }
  } catch {
    // Unreadable or blocked storage: start fresh rather than break the game.
  }
  return createState(now);
}

export function saveState(
  store: KeyValueStore | undefined,
  state: PlayState,
): void {
  try {
    store?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode or a full disk: progress lives for this visit only.
  }
}

/**
 * Games with a level map (Bloom and the other phone games) keep each level as a stage called
 * `level-<n>`. These read it back.
 */
export function levelStars(
  state: PlayState,
  gameId: string,
  level: number,
): Stars {
  return state.games[gameId]?.rooms[`level-${level}`]?.stars ?? 0;
}

/** The highest level open to play: one past the furthest level won. */
export function unlockedLevel(state: PlayState, gameId: string): number {
  let top = 0;
  for (const [id, room] of Object.entries(state.games[gameId]?.rooms ?? {})) {
    const m = /^level-(\d+)$/.exec(id);
    if (m && room.stars > 0) top = Math.max(top, Number(m[1]));
  }
  return top + 1;
}
