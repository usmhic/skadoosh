import Storage from 'expo-sqlite/kv-store';
import * as SecureStore from 'expo-secure-store';
import type { KeyValue } from './storage';

export type { KeyValue } from './storage';

/** Small values read at once: progress, the guest's name. Kept in an on-device database. */
export const kv: KeyValue = {
  getItem: (key) => Storage.getItemSync(key),
  setItem: (key, value) => Storage.setItemSync(key, value),
  removeItem: (key) => void Storage.removeItemSync(key),
};

/** Secrets, like the sign-in token, kept in the phone's keychain. */
export const secret = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  delete: (key: string) => SecureStore.deleteItemAsync(key),
};
