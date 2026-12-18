import CODES from "@skaddosh/play-core/countries.json";
import { rankOf, type PlayState, type RunInput } from "@skaddosh/play-core";
import { getLocales } from "expo-localization";
import { useSyncExternalStore } from "react";
import type { Provider } from "./bridge";
import { createSession } from "./session";
import { kv, secret } from "./storage";

/**
 * Who's playing on this phone, and the server that keeps the world leaderboard. The same
 * player as on the web: everyone starts as a guest with a name and a country, and can sign in
 * with Google or Apple to keep their runs and progress across devices. The server is the one
 * the web games use (apps/play-server), reached with a bearer token kept in the keychain.
 */
export interface Guest {
  name: string;
  country: string;
  /** Set once the server has met this guest. */
  id?: string;
}

export interface Account {
  providers: string[];
  email: string | null;
}

interface Snapshot {
  guest: Guest | null;
  account: Account | null;
  /** The sign-in options the server offers. */
  providers: Provider[];
  token: string | null;
  /** False until the saved token has been read. */
  ready: boolean;
}

const GUEST_KEY = "skadoosh.player";
const TOKEN_KEY = "skadoosh.token";

export const COUNTRY_CODES: readonly string[] = CODES;

let home: URL | null = null;
let session: ReturnType<typeof createSession> | null = null;
let snapshot: Snapshot = {
  guest: readGuest(),
  account: null,
  providers: [],
  token: null,
  ready: false,
};
const listeners = new Set<() => void>();

function readGuest(): Guest | null {
  try {
    const raw = kv.getItem(GUEST_KEY);
    const value = raw ? (JSON.parse(raw) as Guest) : null;
    return value &&
      typeof value.name === "string" &&
      typeof value.country === "string"
      ? value
      : null;
  } catch {
    return null;
  }
}

function set(next: Partial<Snapshot>): void {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((fn) => fn());
}

function saveGuest(guest: Guest | null): void {
  if (guest) kv.setItem(GUEST_KEY, JSON.stringify(guest));
  else kv.removeItem(GUEST_KEY);
  set({ guest });
}

async function saveToken(token: string | null): Promise<void> {
  if (token) await secret.set(TOKEN_KEY, token);
  else await secret.delete(TOKEN_KEY);
  set({ token });
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function usePlayer(): Snapshot {
  return useSyncExternalStore(subscribe, () => snapshot);
}

export function player(): Snapshot {
  return snapshot;
}

export function serverUrl(): URL | null {
  return home;
}

class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

async function call(
  path: string,
  init: { method?: string; body?: unknown; token?: string | null } = {},
) {
  if (!home) throw new ApiError("No server");
  const token = init.token === undefined ? snapshot.token : init.token;
  return fetch(`${home.origin}/api/${path}`, {
    method: init.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      Origin: home.origin,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

async function api<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const res = await call(path, init).catch(() => {
    throw new ApiError("The leaderboard can't be reached right now.");
  });
  const data = (await res.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (!res.ok || !data)
    throw new ApiError(
      data?.error ?? "The leaderboard can't be reached right now.",
      res.status,
    );
  return data;
}

interface ServerPlayer {
  id: string;
  guest: boolean;
  name: string | null;
  country: string | null;
  providers: string[];
  email: string | null;
}

function apply(found: ServerPlayer | null): void {
  if (!found) {
    set({ account: null });
    if (snapshot.guest?.id)
      saveGuest({ name: snapshot.guest.name, country: snapshot.guest.country });
    return;
  }
  set({
    account: found.guest
      ? null
      : { providers: found.providers, email: found.email },
  });
  if (found.name && found.country)
    saveGuest({ name: found.name, country: found.country, id: found.id });
}

/** Reads the saved token and catches up with the server. Called once at launch. */
export async function connect(url: URL): Promise<void> {
  home = url;
  session = createSession(url);
  const token = await secret.get(TOKEN_KEY).catch(() => null);
  set({ token, ready: true });
  try {
    const config = await api<{ providers: Provider[] }>("config");
    set({ providers: config.providers });
    if (token) apply((await api<{ player: ServerPlayer | null }>("me")).player);
  } catch {
    // Offline: the guest plays on, and runs reach the board next time.
  }
}

/** Makes a guest on the server if there isn't one, then gives it this name. */
async function register(force = false): Promise<void> {
  const guest = snapshot.guest;
  if (!guest || (guest.id && !force) || !home) return;
  try {
    if (!snapshot.token) {
      const res = await call("auth/sign-in/anonymous", {
        method: "POST",
        body: {},
        token: null,
      });
      const token = res.headers.get("set-auth-token");
      if (!res.ok || !token) return;
      await saveToken(token);
    }
    const { player: made } = await api<{ player: ServerPlayer }>("me", {
      method: "PUT",
      body: { name: guest.name, country: guest.country },
    });
    if (snapshot.guest === guest) saveGuest({ ...guest, id: made.id });
  } catch {
    // Offline: try again with the next run.
  }
}

/** A token a web game made for this player, kept only if the app has none of its own. */
export async function adoptToken(token: string): Promise<void> {
  if (snapshot.token) return;
  await saveToken(token);
}

/** The first launch's choice of name and country. */
export function welcome(name: string, country: string): void {
  saveGuest({ name, country });
  void register();
}

export async function rename(name: string, country: string): Promise<void> {
  const guest = snapshot.guest;
  if (!guest) return welcome(name, country);
  if (guest.id) await api("me", { method: "PUT", body: { name, country } });
  saveGuest({ ...guest, name, country });
}

/** Signs in with Google or Apple in the system browser; the guest's runs come along. */
export async function signIn(provider: Provider): Promise<boolean> {
  if (!session) return false;
  await register();
  try {
    const token = await session.signIn(provider, snapshot.token);
    await saveToken(token);
    apply((await api<{ player: ServerPlayer | null }>("me")).player);
    return true;
  } catch {
    return false;
  }
}

/** Signs out: progress stays on this phone, and the next launch asks who's playing. */
export async function signOut(): Promise<void> {
  await session?.signOut(snapshot.token);
  await saveToken(null);
  set({ account: null });
  saveGuest(null);
}

/** Starts over: leaves the board (deleting a signed-in account) and forgets this player. */
export async function startOver(): Promise<void> {
  if (snapshot.token) {
    const res = await call("me", { method: "DELETE" }).catch(() => null);
    if (snapshot.account && res && !res.ok && res.status !== 401)
      throw new ApiError("Your account couldn't be deleted just now.");
  }
  await session?.forget();
  await saveToken(null);
  set({ account: null });
  saveGuest(null);
}

/** A signed-in player's progress from the server, if it has any. */
export async function pullProgress(): Promise<PlayState | null> {
  if (!snapshot.account) return null;
  const { state } = await api<{ state: PlayState | null }>("me/progress");
  return state;
}

export function pushProgress(state: PlayState): void {
  if (!snapshot.account) return;
  api("me/progress", {
    method: "PUT",
    body: { state, points: rankOf(state).points },
  }).catch(() => undefined);
}

/** Sends a finished run to the board, quietly; a failed send costs the player nothing. */
export function reportRun(input: RunInput, state: PlayState): void {
  if (!snapshot.guest) return;
  const info = rankOf(state);
  const body = {
    game: input.gameId,
    score: Math.max(0, Math.round(input.score)),
    level: Math.max(0, Math.min(999, Math.round(input.galaxy ?? 0))),
    points: info.points,
    rank: info.rank.id,
  };
  void (async () => {
    if (!snapshot.guest?.id) await register();
    if (!snapshot.guest?.id) return;
    try {
      await api("runs", { method: "POST", body });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await register(true);
        await api("runs", { method: "POST", body }).catch(() => undefined);
      }
    }
  })();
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

export function fetchBoard(filters: {
  game: string;
  country: string;
  range: string;
}) {
  const query = Object.entries(filters)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return api<{ rows: BoardRow[]; total: number; me: BoardRow | null }>(
    `leaderboard?${query}`,
  );
}

/** A first guess at the player's country, from the phone's region setting. */
export function guessCountry(): string {
  for (const locale of getLocales()) {
    if (locale.regionCode && COUNTRY_CODES.includes(locale.regionCode))
      return locale.regionCode;
  }
  return "US";
}

/** The country's flag, from its two letters. */
export function flag(code: string): string {
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65),
  );
}

let regionNames: Intl.DisplayNames | null | undefined;
export function countryName(code: string): string {
  if (regionNames === undefined) {
    try {
      regionNames = new Intl.DisplayNames(undefined, { type: "region" });
    } catch {
      regionNames = null;
    }
  }
  return regionNames?.of(code) ?? code;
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
