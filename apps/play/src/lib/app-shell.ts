/**
 * The phone app shows this site inside its own window. It tells the page so by setting
 * window.__SKADOOSH_APP__ before the page loads, with the sign-in token it holds; the page
 * then sends that token with every request, and asks the app to do what only the app can,
 * like signing in with Google or Apple in the system browser.
 */
export type ShellMessage =
  | { type: 'token'; token: string }
  | { type: 'sign-in'; provider: 'google' | 'apple' }
  | { type: 'sign-out' }
  | { type: 'signed-out' }
  /** Inside the app's own home screen: the progress changed, keep it. */
  | { type: 'progress'; state: unknown }
  /** Inside the app's own home screen: leave this game. */
  | { type: 'close' };

export interface AppShell {
  token: string | null;
  /**
   * True when the app opened one game from its own home screen: the page then has no header,
   * its back buttons close the game, and its progress is sent back to the app.
   */
  embedded: boolean;
  send(message: ShellMessage): void;
}

interface ShellWindow {
  __SKADOOSH_APP__?: { token?: string | null; embedded?: boolean };
  ReactNativeWebView?: { postMessage(data: string): void };
}

export function appShell(): AppShell | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as ShellWindow;
  const app = w.__SKADOOSH_APP__;
  const bridge = w.ReactNativeWebView;
  if (!app || !bridge) return null;
  return {
    token: typeof app.token === 'string' && app.token ? app.token : null,
    embedded: app.embedded === true,
    send(message) {
      if (message.type === 'token') app.token = message.token;
      bridge.postMessage(JSON.stringify(message));
    },
  };
}
