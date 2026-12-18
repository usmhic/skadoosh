import { expoClient } from "@better-auth/expo/client";
import { createAuthClient } from "better-auth/react";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import type { Provider } from "./bridge";

WebBrowser.maybeCompleteAuthSession();

const TOKEN_KEY = "skadoosh.token";

/**
 * Sign-in for the app. Everyone starts as a guest, made by the web page and kept here as a bearer
 * token. Google and Apple open in the system browser (Google doesn't allow sign-in inside an app's
 * web view), come back through the app's link scheme, and the guest's runs are then claimed by
 * the new account.
 */
export function createSession(base: URL) {
  const origin = base.origin;
  const scheme =
    process.env.EXPO_PUBLIC_APP_SCHEME ||
    (typeof Constants.expoConfig?.scheme === "string"
      ? Constants.expoConfig.scheme
      : "skadoosh");
  const auth = createAuthClient({
    baseURL: `${origin}/api/auth`,
    plugins: [
      expoClient({ scheme, storagePrefix: "skadoosh", storage: SecureStore }),
    ],
  });

  const call = (path: string, token: string | null, body?: unknown) =>
    fetch(`${origin}/api/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body ?? {}),
    });

  return {
    load: () => SecureStore.getItemAsync(TOKEN_KEY),
    save: (token: string) => SecureStore.setItemAsync(TOKEN_KEY, token),
    async forget() {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await auth.signOut().catch(() => undefined);
    },

    /**
     * Signs in with Google or Apple and returns the new token. The old guest token proves the
     * guest's runs are this player's, so the server moves them over.
     */
    async signIn(provider: Provider, guestToken: string | null) {
      const res = await auth.signIn.social({ provider, callbackURL: "/" });
      if (res.error)
        throw new Error(res.error.message ?? "Sign-in didn't finish");
      const session = await auth.getSession();
      const token = session.data?.session.token;
      if (!token) throw new Error("Sign-in didn't finish");
      if (guestToken)
        await call("me/claim", token, { guestToken }).catch(() => undefined);
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      return token;
    },

    async signOut(token: string | null) {
      if (token) await call("auth/sign-out", token).catch(() => undefined);
      await this.forget();
    },
  };
}
