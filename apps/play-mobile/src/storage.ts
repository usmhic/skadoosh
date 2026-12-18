/**
 * Where the app keeps things between launches. This file is the web version, used by the
 * browser preview; storage.native.ts is the one on phones. Both offer the same calls.
 */
export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function local(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Small values read at once: progress, the guest's name. */
export const kv: KeyValue = {
  getItem: (key) => local()?.getItem(key) ?? null,
  setItem: (key, value) => local()?.setItem(key, value),
  removeItem: (key) => local()?.removeItem(key),
};

/** Secrets, like the sign-in token. The preview has no keychain, so it uses the same store. */
export const secret = {
  get: async (key: string) => kv.getItem(key),
  set: async (key: string, value: string) => kv.setItem(key, value),
  delete: async (key: string) => kv.removeItem(key),
};
