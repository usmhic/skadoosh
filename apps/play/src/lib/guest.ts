import { rankOf, type PlayState, type RunInput } from "@skaddosh/play-core";
import { useSyncExternalStore } from "react";
import { appShell } from "./app-shell";

/**
 * Who's playing on this device. Everyone starts as a guest: a name and a country, no sign-up.
 * The server keeps the guest in a cookie (or, inside the phone app, a token the app holds), so
 * their runs reach the world leaderboard. Signing in with Google or Apple keeps the same name,
 * runs and progress, and lets progress follow them to another device. Without a server (a local
 * preview, or offline) the guest still plays here, and their runs stay off the board.
 */
export interface Guest {
  name: string;
  country: string;
  /** Set once the server has met this guest. */
  id?: string;
}

/** A signed-in player's account; null for guests. */
export interface Account {
  providers: string[];
  email: string | null;
}

export type Provider = "google" | "apple";

interface Snapshot {
  guest: Guest | null;
  account: Account | null;
  /** The sign-in options this server offers. */
  providers: Provider[];
}

const KEY = "skaddosh.play.player";
/** Where the first leaderboard kept the guest; its name and country carry over. */
const OLD_KEY = "skaddosh.play.guest";

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function read(): Guest | null {
  for (const key of [KEY, OLD_KEY]) {
    try {
      const raw = storage()?.getItem(key);
      const value: unknown = raw ? JSON.parse(raw) : null;
      if (
        value &&
        typeof value === "object" &&
        typeof (value as Guest).name === "string" &&
        typeof (value as Guest).country === "string"
      ) {
        const { name, country, id } = value as Guest;
        // An id from the first leaderboard means nothing to this one.
        return key === KEY && typeof id === "string"
          ? { name, country, id }
          : { name, country };
      }
    } catch {
      // Treat broken storage as no guest yet.
    }
  }
  return null;
}

let snapshot: Snapshot = { guest: read(), account: null, providers: [] };
const listeners = new Set<() => void>();

function set(next: Partial<Snapshot>): void {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((fn) => fn());
}

function save(guest: Guest | null): void {
  try {
    if (guest) storage()?.setItem(KEY, JSON.stringify(guest));
    else storage()?.removeItem(KEY);
    storage()?.removeItem(OLD_KEY);
  } catch {
    // Kept for this visit only.
  }
  set({ guest });
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useGuest(): Guest | null {
  return useSyncExternalStore(subscribe, () => snapshot.guest);
}

export function useAccount(): Pick<Snapshot, "account" | "providers"> {
  const account = useSyncExternalStore(subscribe, () => snapshot.account);
  const providers = useSyncExternalStore(subscribe, () => snapshot.providers);
  return { account, providers };
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

const UNREACHABLE = "The leaderboard can't be reached right now.";

async function call(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<Response> {
  const shell = appShell();
  const token = shell?.token;
  try {
    return await fetch(`/api/${path}`, {
      method: init.method ?? "GET",
      // Inside the phone app the token is the only sign-in; the web view's cookies aren't used.
      credentials: shell ? "omit" : "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(UNREACHABLE);
  }
}

async function api<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const res = await call(path, init);
  const type = res.headers.get("content-type") ?? "";
  const data: unknown = type.includes("json")
    ? await res.json().catch(() => null)
    : null;
  if (!res.ok || !data) {
    const problem = data as { error?: string; message?: string } | null;
    throw new ApiError(
      problem?.error ?? problem?.message ?? UNREACHABLE,
      res.status,
    );
  }
  return data as T;
}

interface Player {
  id: string;
  guest: boolean;
  name: string | null;
  country: string | null;
  providers: string[];
  email: string | null;
}

function apply(player: Player | null): void {
  if (!player) {
    set({ account: null });
    // The server no longer knows this guest: meet it again when it next plays.
    if (snapshot.guest?.id)
      save({ name: snapshot.guest.name, country: snapshot.guest.country });
    return;
  }
  set({
    account: player.guest
      ? null
      : { providers: player.providers, email: player.email },
  });
  if (player.name && player.country)
    save({ name: player.name, country: player.country, id: player.id });
  else if (snapshot.guest) void register(true);
}

/**
 * Catches up with the server: who this device is signed in as, and which sign-in options it
 * offers. Called once when the page opens, and again on the way back from Google or Apple.
 */
export async function connect(): Promise<void> {
  try {
    const config = await api<{ providers: Provider[] }>("config");
    set({ providers: config.providers });
    const { player } = await api<{ player: Player | null }>("me");
    apply(player);
  } catch {
    // No server here: the guest plays on, off the board.
  }
}

/** Meets the server, if there is one: makes a guest there, then gives it this name. */
async function register(force = false): Promise<void> {
  const guest = snapshot.guest;
  if (!guest || (guest.id && !force)) return;
  try {
    if (!snapshot.account) {
      const res = await call("auth/sign-in/anonymous", {
        method: "POST",
        body: {},
      });
      // "Already signed in as a guest" is fine; anything else means no server.
      if (!res.ok && res.status !== 400) return;
      const token = res.headers.get("set-auth-token");
      if (token) appShell()?.send({ type: "token", token });
    }
    const { player } = await api<{ player: Player }>("me", {
      method: "PUT",
      body: { name: guest.name, country: guest.country },
    });
    if (snapshot.guest === guest) save({ ...guest, id: player.id });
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
  const guest = snapshot.guest;
  if (!guest) return welcome(name, country);
  if (guest.id) {
    try {
      await api("me", { method: "PUT", body: { name, country } });
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) throw error;
      // The server lost this guest: meet it again under the new name.
      return welcome(name, country);
    }
  }
  save({ ...guest, name, country });
}

function clear(progressKeys: string[]): void {
  for (const key of progressKeys) {
    try {
      storage()?.removeItem(key);
    } catch {
      // Nothing to clear.
    }
  }
}

/**
 * Starts over: the player leaves the board (and, if signed in, their account is deleted), this
 * device forgets them and all its progress, and the next visit asks for a name again.
 */
export async function startOver(progressKeys: string[]): Promise<void> {
  if (snapshot.guest?.id || snapshot.account) {
    const res = await call("me", { method: "DELETE" });
    if (!res.ok && res.status !== 401 && snapshot.account)
      throw new ApiError("Your account couldn't be deleted just now.");
    appShell()?.send({ type: "signed-out" });
  }
  clear(progressKeys);
  set({ account: null });
  save(null);
}

/**
 * Signs in with Google or Apple. A guest's name, runs and rank come along. In the browser this
 * leaves the page and comes back; in the phone app, the app does it.
 */
export async function signIn(provider: Provider): Promise<void> {
  const shell = appShell();
  if (shell) {
    shell.send({ type: "sign-in", provider });
    return;
  }
  await register();
  const { url } = await api<{ url: string }>("auth/sign-in/social", {
    method: "POST",
    body: {
      provider,
      callbackURL: window.location.href,
      errorCallbackURL: window.location.href,
    },
  });
  window.location.assign(url);
}

/**
 * Signs out. Progress stays on this device, and the next visit asks who's playing; signing in
 * again brings everything back.
 */
export async function signOut(): Promise<void> {
  const shell = appShell();
  if (shell) shell.send({ type: "sign-out" });
  else await call("auth/sign-out", { method: "POST", body: {} });
  set({ account: null });
  save(null);
}

/** A signed-in player's progress from the server, if it has any. */
export async function pullProgress(): Promise<PlayState | null> {
  if (!snapshot.account) return null;
  const { state } = await api<{ state: PlayState | null }>("me/progress");
  return state;
}

/** Saves a signed-in player's progress on the server, quietly. */
export function pushProgress(state: PlayState): void {
  if (!snapshot.account) return;
  api("me/progress", {
    method: "PUT",
    body: { state, points: rankOf(state).points },
  }).catch(() => undefined);
}

/** Sends a finished run to the board, quietly; a failed send costs the player nothing. */
export function reportRun(input: RunInput, state: PlayState): void {
  const guest = snapshot.guest;
  if (!guest) return;
  const info = rankOf(state);
  const body = {
    game: input.gameId,
    score: Math.max(0, Math.round(input.score)),
    level: Math.max(0, Math.min(999, Math.round(input.galaxy ?? 0))),
    points: info.points,
    rank: info.rank.id,
  };
  const send = async (again: boolean): Promise<void> => {
    if (!snapshot.guest?.id) await register();
    if (!snapshot.guest?.id) return;
    try {
      await api("runs", { method: "POST", body });
    } catch (error) {
      // The server forgot this guest: meet it again and try once more.
      if (again && error instanceof ApiError && error.status === 401) {
        await register(true);
        return send(false);
      }
    }
  };
  void send(true);
  pushProgress(state);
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
  return api<Board>(`leaderboard?${query}`);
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
