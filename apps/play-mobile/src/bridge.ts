/**
 * What passes between the app and the web games inside it. The page (apps/play,
 * src/lib/app-shell.ts) reads window.__SKADOOSH_APP__ for the sign-in token and sends messages
 * through window.ReactNativeWebView.postMessage. Kept free of React Native so it can be tested.
 */
export type Provider = "google" | "apple";

export type PageMessage =
  | { type: "token"; token: string }
  | { type: "sign-in"; provider: Provider }
  | { type: "sign-out" }
  | { type: "signed-out" }
  /** The page's progress changed; the app keeps it as its own. */
  | { type: "progress"; state: unknown }
  /** The page's back button: close the game. */
  | { type: "close" };

/** Reads a message from the page, or null for anything else. */
export function readMessage(data: string): PageMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const m = value as Record<string, unknown>;
  switch (m.type) {
    case "token":
      return typeof m.token === "string" && /^[\w.+/=%-]{16,400}$/.test(m.token)
        ? { type: "token", token: m.token }
        : null;
    case "sign-in":
      return m.provider === "google" || m.provider === "apple"
        ? { type: "sign-in", provider: m.provider }
        : null;
    case "sign-out":
    case "signed-out":
    case "close":
      return { type: m.type };
    case "progress":
      return m.state && typeof m.state === "object"
        ? { type: "progress", state: m.state }
        : null;
    default:
      return null;
  }
}

/**
 * The script run before the page loads, which tells it that it is inside the app. With `seed`,
 * it also hands the page the app's player and progress, so a web game opened from the app's
 * home screen picks up the same name, Kudos and stars.
 */
export function shellScript(
  token: string | null,
  platform: string,
  seed?: { player: unknown; progress: unknown },
): string {
  const app = JSON.stringify({
    token,
    platform,
    ...(seed ? { embedded: true } : {}),
  });
  let script = `window.__SKADOOSH_APP__ = ${app};`;
  if (seed) {
    // JSON is valid JavaScript; escaping "<" keeps it from closing a script tag.
    const data = JSON.stringify(seed).replace(/</g, "\\u003c");
    script += ` try { var s = ${data}; if (s.player) localStorage.setItem(${JSON.stringify(PLAYER_KEY)}, JSON.stringify(s.player)); if (s.progress) localStorage.setItem(${JSON.stringify(PROGRESS_KEY)}, JSON.stringify(s.progress)); } catch (e) {}`;
  }
  return `${script} true;`;
}

/** Where the web keeps its player and progress (apps/play lib/guest.ts and play-core). */
export const PLAYER_KEY = "skaddosh.play.player";
export const PROGRESS_KEY = "skaddosh.play.v1";

/** The address the app shows, checked so that a typo can't point it somewhere unsafe. */
export function playUrl(raw: string | undefined): URL {
  if (!raw) throw new Error("EXPO_PUBLIC_PLAY_URL isn't set");
  const url = new URL(raw);
  const local = ["localhost", "127.0.0.1", "10.0.2.2"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:"))
    throw new Error("EXPO_PUBLIC_PLAY_URL must be https");
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  url.search = "";
  url.hash = "";
  return url;
}

/** Whether a page the WebView is about to open belongs to the games, or should go to the browser. */
export function isOwnPage(target: string, home: URL): boolean {
  try {
    const url = new URL(target);
    return url.origin === home.origin || url.protocol === "about:";
  } catch {
    return false;
  }
}
