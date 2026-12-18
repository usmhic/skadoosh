import { rankOf, type PlayState, type RunInput } from "@skaddosh/play-core";
import { useSyncExternalStore } from "react";

/**
 * The guest playing on this device: a name and a country, and once the server has met them, an
 * id and a token that let their runs reach the shared leaderboard. No account and no password:
 * the token lives in this browser only. Without a server (a local preview, or offline) the guest
 * still works here, and their runs simply stay off the board.
 */
export interface Guest {
  name: string;
  country: string;
  id?: string;
  token?: string;
}

const KEY = "skaddosh.play.guest";

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function read(): Guest | null {
  try {
    const raw = storage()?.getItem(KEY);
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (
      value &&
      typeof value === "object" &&
      typeof (value as Guest).name === "string" &&
      typeof (value as Guest).country === "string"
    )
      return value as Guest;
  } catch {
    // Treat broken storage as no guest yet.
  }
  return null;
}

let current = read();
const listeners = new Set<() => void>();

function save(next: Guest | null): void {
  current = next;
  try {
    if (next) storage()?.setItem(KEY, JSON.stringify(next));
    else storage()?.removeItem(KEY);
  } catch {
    // Kept for this visit only.
  }
  listeners.forEach((fn) => fn());
}

export function useGuest(): Guest | null {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
  );
}

export class ApiError extends Error {}

async function api<T>(
  path: string,
  init: { method?: string; body?: unknown; token?: string } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method: init.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError("The leaderboard can't be reached right now.");
  }
  const type = res.headers.get("content-type") ?? "";
  const data: unknown = type.includes("json") ? await res.json() : null;
  if (!res.ok || !data) {
    const message = (data as { error?: string } | null)?.error;
    throw new ApiError(
      message ?? "The leaderboard can't be reached right now.",
    );
  }
  return data as T;
}

/** Meets the server, if there is one. Safe to call again: it does nothing once met. */
async function register(): Promise<void> {
  const guest = current;
  if (!guest || guest.token) return;
  try {
    const made = await api<Required<Guest>>("guests", {
      method: "POST",
      body: { name: guest.name, country: guest.country },
    });
    if (current === guest) save({ ...guest, id: made.id, token: made.token });
  } catch {
    // No server here: the guest plays on, off the board.
  }
}

/** The first visit's choice of name and country. */
export function welcome(name: string, country: string): void {
  save({ name, country });
  void register();
}

/** A new name or country. Kept here at once, then sent on. */
export async function rename(name: string, country: string): Promise<void> {
  const guest = current;
  if (!guest) return welcome(name, country);
  try {
    if (guest.token)
      await api("guests/me", {
        method: "PUT",
        token: guest.token,
        body: { name, country },
      });
  } catch (error) {
    if (!forgotten(error)) throw error;
    // The server lost this guest (a fresh volume): meet it again under the new name.
    return welcome(name, country);
  }
  save({ ...guest, name, country });
}

function forgotten(error: unknown): boolean {
  return error instanceof ApiError && /unknown guest/i.test(error.message);
}

/**
 * Starts over: the guest leaves the board, this device forgets them and all its progress, and
 * the next visit asks for a name again.
 */
export async function startOver(progressKeys: string[]): Promise<void> {
  const guest = current;
  if (guest?.token)
    await api("guests/me", { method: "DELETE", token: guest.token }).catch(
      () => undefined,
    );
  for (const key of progressKeys) {
    try {
      storage()?.removeItem(key);
    } catch {
      // Nothing to clear.
    }
  }
  save(null);
}

/** Sends a finished run to the board, quietly; a failed send costs the player nothing. */
export function reportRun(input: RunInput, state: PlayState): void {
  const guest = current;
  if (!guest) return;
  const send = async () => {
    if (!current?.token) await register();
    const token = current?.token;
    if (!token) return;
    const info = rankOf(state);
    await api("runs", {
      method: "POST",
      token,
      body: {
        game: input.gameId,
        score: Math.max(0, Math.round(input.score)),
        level: Math.max(0, Math.min(999, Math.round(input.galaxy ?? 0))),
        points: info.points,
        rank: info.rank.id,
      },
    });
  };
  send().catch((error: unknown) => {
    // The server forgot this guest (a fresh volume): meet it again next time.
    if (forgotten(error) && current === guest)
      save({ name: guest.name, country: guest.country });
  });
}

export interface BoardRow {
  place: number;
  name: string;
  country: string;
  rank: string | null;
  value: number;
  me: boolean;
}

export interface Board {
  rows: BoardRow[];
  total: number;
  me: BoardRow | null;
}

export function fetchBoard(filters: {
  game: string;
  country: string;
  range: string;
}): Promise<Board> {
  const query = new URLSearchParams(filters).toString();
  return api<Board>(`leaderboard?${query}`, { token: current?.token });
}

const ADJECTIVES = [
  "Quiet",
  "Brave",
  "Lucky",
  "Swift",
  "Clever",
  "Sunny",
  "Gentle",
  "Bold",
  "Merry",
  "Nimble",
  "Plucky",
  "Witty",
  "Calm",
  "Daring",
  "Jolly",
  "Keen",
];
const ANIMALS = [
  "Otter",
  "Heron",
  "Fox",
  "Badger",
  "Wren",
  "Hare",
  "Puffin",
  "Newt",
  "Lynx",
  "Robin",
  "Marten",
  "Gecko",
  "Ibis",
  "Mole",
  "Stoat",
  "Finch",
];

/** A friendly name to start from, so nobody has to think of one. */
export function suggestName(): string {
  const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;
  return `${pick(ADJECTIVES)} ${pick(ANIMALS)}`;
}
