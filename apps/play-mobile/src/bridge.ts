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
  | { type: "signed-out" };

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
      return { type: m.type };
    default:
      return null;
  }
}

/** The script run before the page loads, which tells it that it is inside the app. */
export function shellScript(token: string | null, platform: string): string {
  const app = JSON.stringify({ token, platform });
  return `window.__SKADOOSH_APP__ = ${app}; true;`;
}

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
