import type { IncomingMessage } from "node:http";
import { fromNodeHeaders } from "better-auth/node";
import COUNTRY_LIST from "@skaddosh/play-core/countries.json";
import type { Auth } from "./auth";
import type { Sql } from "./db";
import { mergePlayer } from "./players";

const COUNTRIES = new Set<string>(COUNTRY_LIST);

export const LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 20,
  SCORE_MAX: 2_000_000,
  LEVEL_MAX: 999,
  POINTS_MAX: 50_000_000,
  /** Rank points can't climb more than this in one run on the board. */
  POINTS_STEP: 25_000,
  /** Seconds between two runs from one player. */
  RUN_GAP: 2,
  BODY_MAX: 2048,
  /** Saved progress is small JSON; this is far more than a long-time player needs. */
  PROGRESS_MAX: 256 * 1024,
  BOARD_ROWS: 50,
};

const DAY = 24 * 60 * 60 * 1000;
const GAME_ID = /^[a-z][a-z0-9-]{1,23}$/;

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** A tidy display name: letters, digits, spaces and a few marks, 2 to 20 long. */
export function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} .'_-]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return name.length >= LIMITS.NAME_MIN && name.length <= LIMITS.NAME_MAX
    ? name
    : null;
}

export function cleanCountry(value: unknown): string | null {
  return typeof value === "string" && COUNTRIES.has(value.toUpperCase())
    ? value.toUpperCase()
    : null;
}

const wholeIn = (value: unknown, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;

interface Player {
  id: string;
  isAnonymous: boolean;
  nickname: string | null;
  country: string | null;
  points: number;
  rank: string | null;
  email: string;
}

export function createApi(auth: Auth, sql: Sql, now = () => Date.now()) {
  async function player(req: IncomingMessage): Promise<Player | null> {
    const found = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!found) return null;
    const [row] = await sql<Player[]>`
      select id, is_anonymous as "isAnonymous", nickname, country, points, rank, email
      from "user" where id = ${found.user.id}`;
    return row ?? null;
  }

  async function signedIn(req: IncomingMessage): Promise<Player> {
    const me = await player(req);
    if (!me) throw new HttpError(401, "Not signed in");
    return me;
  }

  async function providers(id: string): Promise<string[]> {
    const rows = await sql<{ providerId: string }[]>`
      select provider_id as "providerId" from account where user_id = ${id}`;
    return rows.map((r) => r.providerId);
  }

  const view = async (p: Player) => ({
    id: p.id,
    guest: p.isAnonymous,
    name: p.nickname,
    country: p.country,
    providers: p.isAnonymous ? [] : await providers(p.id),
    email: p.isAnonymous ? null : p.email,
  });

  /** Who's playing, or null before the first visit makes a guest. */
  async function me(req: IncomingMessage) {
    const p = await player(req);
    return { player: p ? await view(p) : null };
  }

  async function updateMe(req: IncomingMessage, body: Record<string, unknown>) {
    const p = await signedIn(req);
    const name = body.name === undefined ? p.nickname : cleanName(body.name);
    const country =
      body.country === undefined ? p.country : cleanCountry(body.country);
    if (!name) throw new HttpError(400, "Names are 2 to 20 letters or digits");
    if (!country) throw new HttpError(400, "Pick a country from the list");
    await sql`update "user" set nickname = ${name}, country = ${country}, updated_at = now()
              where id = ${p.id}`;
    return { player: await view({ ...p, nickname: name, country }) };
  }

  /** Removes the player, their runs and saved progress for good. */
  async function deleteMe(req: IncomingMessage) {
    const p = await signedIn(req);
    await sql`delete from "user" where id = ${p.id}`;
    return { ok: true };
  }

  /**
   * The app's way to keep a guest's runs after signing in: it sends the guest's old session
   * token, which proves the guest was theirs. Browsers don't need this; it happens on the way
   * back from Google or Apple.
   */
  async function claim(req: IncomingMessage, body: Record<string, unknown>) {
    const p = await signedIn(req);
    if (p.isAnonymous)
      throw new HttpError(400, "Sign in with Google or Apple first");
    const token =
      typeof body.guestToken === "string" ? body.guestToken.split(".")[0] : "";
    if (!token) throw new HttpError(400, "Send the guest's token");
    const [guest] = await sql<{ id: string }[]>`
      select u.id from session s join "user" u on u.id = s.user_id
      where s.token = ${token} and u.is_anonymous and s.expires_at > now()`;
    if (!guest) return { player: await view(p), merged: false };
    await mergePlayer(sql, guest.id, p.id);
    await sql`delete from "user" where id = ${guest.id}`;
    const [after] = await sql<Player[]>`
      select id, is_anonymous as "isAnonymous", nickname, country, points, rank, email
      from "user" where id = ${p.id}`;
    return { player: await view(after!), merged: true };
  }

  async function addRun(req: IncomingMessage, body: Record<string, unknown>) {
    const p = await signedIn(req);
    const { game, score, level, points, rank } = body;
    if (typeof game !== "string" || !GAME_ID.test(game))
      throw new HttpError(400, "Unknown game");
    if (!wholeIn(score, LIMITS.SCORE_MAX))
      throw new HttpError(400, "Bad score");
    if (!wholeIn(level, LIMITS.LEVEL_MAX))
      throw new HttpError(400, "Bad level");
    if (!wholeIn(points, LIMITS.POINTS_MAX))
      throw new HttpError(400, "Bad points");
    if (!p.nickname) throw new HttpError(400, "Pick a name first");
    const at = new Date(now());
    // Drizzle's driver hands timestamps back as text, so read them through Date.
    const [last] = await sql<{ at: string | null }[]>`
      select max(at) as at from run where user_id = ${p.id}`;
    if (
      last?.at &&
      at.getTime() - new Date(last.at).getTime() < LIMITS.RUN_GAP * 1000
    )
      throw new HttpError(429, "Slow down a little");
    await sql`insert into run (user_id, game, score, level, at)
              values (${p.id}, ${game}, ${score}, ${level}, ${at.toISOString()})`;
    // Rank points only go up, and only so far per run, however much the device claims.
    const nextPoints = Math.max(
      p.points,
      Math.min(points, p.points + LIMITS.POINTS_STEP),
    );
    await sql`update "user" set points = ${nextPoints},
              rank = ${typeof rank === "string" ? rank.slice(0, 24) : p.rank},
              active_at = ${at.toISOString()} where id = ${p.id}`;
    const [best] = await sql<{ best: number }[]>`
      select max(score) as best from run where user_id = ${p.id} and game = ${game}`;
    return { ok: true, best: best?.best ?? score };
  }

  async function board(url: URL, req: IncomingMessage) {
    const game = url.searchParams.get("game") ?? "all";
    const country = url.searchParams.get("country") ?? "all";
    const range = url.searchParams.get("range") ?? "all";
    if (game !== "all" && !GAME_ID.test(game))
      throw new HttpError(400, "Unknown game");
    let cc: string | null = null;
    if (country !== "all") {
      cc = cleanCountry(country);
      if (!cc) throw new HttpError(400, "Unknown country");
    }
    const since = new Date(
      range === "day" ? now() - DAY : range === "week" ? now() - 7 * DAY : 0,
    );
    const me = await player(req).catch(() => null);

    // One row per player: their best score in the game, or their rank points overall.
    const base =
      game === "all"
        ? sql`select u.id, u.nickname as name, u.country, u.rank, u.points as value
              from "user" u
              where u.points > 0 and u.nickname is not null and u.active_at >= ${since.toISOString()}
              ${cc ? sql`and u.country = ${cc}` : sql``}`
        : sql`select u.id, u.nickname as name, u.country, u.rank, max(r.score)::int as value
              from run r join "user" u on u.id = r.user_id
              where r.game = ${game} and r.at >= ${since.toISOString()} and u.nickname is not null
              ${cc ? sql`and u.country = ${cc}` : sql``}
              group by u.id`;
    type Row = {
      id: string;
      name: string;
      country: string;
      rank: string | null;
      value: number;
      place: number;
    };
    const ranked = sql`select *, (rank() over (order by value desc))::int as place from (${base}) b`;
    const rows = await sql<Row[]>`
      select * from (${ranked}) x order by place, name limit ${LIMITS.BOARD_ROWS}`;
    const [{ total } = { total: 0 }] = await sql<{ total: number }[]>`
      select count(*)::int as total from (${base}) b`;
    const [mine] = me
      ? await sql<Row[]>`select * from (${ranked}) x where id = ${me.id}`
      : [];
    const shape = (r: Row) => ({
      place: r.place,
      name: r.name,
      country: r.country,
      rank: r.rank,
      value: r.value,
      me: me ? r.id === me.id : false,
    });
    return { rows: rows.map(shape), total, me: mine ? shape(mine) : null };
  }

  /** A signed-in player's saved progress, so it follows them to another device. */
  async function getProgress(req: IncomingMessage) {
    const p = await signedIn(req);
    if (p.isAnonymous) return { state: null };
    const [row] = await sql<{ state: string; updatedAt: string }[]>`
      select state, updated_at as "updatedAt" from progress where user_id = ${p.id}`;
    return row
      ? { state: JSON.parse(row.state) as unknown, updatedAt: row.updatedAt }
      : { state: null };
  }

  async function putProgress(req: IncomingMessage, raw: string) {
    const p = await signedIn(req);
    if (p.isAnonymous)
      throw new HttpError(400, "Guests keep progress on their device");
    let body: { state?: unknown; points?: unknown };
    try {
      body = JSON.parse(raw) as typeof body;
    } catch {
      throw new HttpError(400, "Send JSON");
    }
    if (!body.state || typeof body.state !== "object")
      throw new HttpError(400, "Send the progress as state");
    const points = wholeIn(body.points, LIMITS.POINTS_MAX) ? body.points : 0;
    const state = JSON.stringify(body.state);
    await sql`insert into progress (user_id, state, points, updated_at)
              values (${p.id}, ${state}, ${points}, now())
              on conflict (user_id) do update
              set state = excluded.state, points = excluded.points, updated_at = now()`;
    return { ok: true };
  }

  return {
    me,
    updateMe,
    deleteMe,
    claim,
    addRun,
    board,
    getProgress,
    putProgress,
  };
}
