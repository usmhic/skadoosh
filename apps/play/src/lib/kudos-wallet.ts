import {
  addPending,
  claimKudos,
  configFrom,
  currentAccount,
  declined,
  ensureChain,
  loadSync,
  pendingAfter,
  planSync,
  readKudos,
  requestAccount,
  saveSync,
  spendKudos,
  waitForReceipt,
  type Eip1193Provider,
  type SyncPlan,
  type WalletKudos,
} from '@skaddosh/kudos';
import { loadState } from '@skaddosh/play-core';
import { useSyncExternalStore } from 'react';

/**
 * Kudos in the player's own wallet (packages/kudos). Set up at build time with VITE_KUDOS_TOKEN
 * and VITE_KUDOS_CHAIN_ID; without them there is no wallet anywhere in the games. Every call goes
 * through the player's wallet, so the site itself talks to no server or node.
 */
export const KUDOS_CHAIN = configFrom({
  token: import.meta.env.VITE_KUDOS_TOKEN,
  chainId: import.meta.env.VITE_KUDOS_CHAIN_ID,
  rpcUrl: import.meta.env.VITE_KUDOS_RPC_URL,
  explorerUrl: import.meta.env.VITE_KUDOS_EXPLORER_URL,
  chainName: import.meta.env.VITE_KUDOS_CHAIN_NAME,
});

export interface WalletOption {
  id: string;
  name: string;
  icon?: string;
  provider: Eip1193Provider;
}

export interface WalletSnapshot {
  /** Wallets this browser offers. */
  options: WalletOption[];
  account: `0x${string}` | null;
  /** True when the wallet sits on another chain, so its Kudos can't be read. */
  wrongChain: boolean;
  chain: WalletKudos | null;
  /** Earned minus spent here since the last sync. */
  pending: number;
  busy: 'connecting' | 'syncing' | null;
  problem: string | null;
  /** What the last sync did, to say so. */
  done: SyncPlan | null;
}

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** The record, created on first read with the whole local balance pending. */
function record() {
  const store = storage();
  const value = loadSync(store, loadState(store).kudos);
  saveSync(store, value);
  return value;
}

let snapshot: WalletSnapshot = {
  options: [],
  account: null,
  wrongChain: false,
  chain: null,
  pending: 0,
  busy: null,
  problem: null,
  done: null,
};
let active: WalletOption | null = null;
const listeners = new Set<() => void>();

function set(patch: Partial<WalletSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useWallet(): WalletSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot);
}

/** Notes Kudos just earned (positive) or spent (negative) in play. */
export function notePlayKudos(delta: number) {
  if (!KUDOS_CHAIN) return;
  const next = addPending(record(), delta);
  saveSync(storage(), next);
  set({ pending: next.pending, done: null });
}

function explain(error: unknown): string | null {
  if (declined(error)) return null;
  const message = (error as { message?: unknown })?.message;
  if (typeof message === 'string' && /insufficient funds/i.test(message))
    return `Your wallet needs a little ETH on ${KUDOS_CHAIN?.chain.name} to pay for this.`;
  return "The wallet didn't manage that. Try again in a moment.";
}

async function refresh() {
  if (!KUDOS_CHAIN || !active || !snapshot.account) return;
  try {
    const id = await active.provider.request({ method: 'eth_chainId' });
    if (Number(id) !== KUDOS_CHAIN.chain.id) {
      set({ wrongChain: true, chain: null });
      return;
    }
    const chain = await readKudos(active.provider, KUDOS_CHAIN, snapshot.account);
    set({ wrongChain: false, chain, pending: record().pending });
  } catch (error) {
    set({ problem: explain(error) });
  }
}

const watched = new WeakSet<Eip1193Provider>();

function watch(option: WalletOption) {
  if (watched.has(option.provider)) return;
  watched.add(option.provider);
  option.provider.on?.('accountsChanged', (accounts) => {
    if (active !== option) return;
    const first = Array.isArray(accounts) ? accounts[0] : null;
    set({ account: typeof first === 'string' ? (first as `0x${string}`) : null, chain: null });
    if (typeof first === 'string') saveSync(storage(), { ...record(), wallet: option.id });
    void refresh();
  });
  option.provider.on?.('chainChanged', () => {
    if (active === option) void refresh();
  });
}

export async function connectWallet(option: WalletOption) {
  if (!KUDOS_CHAIN) return;
  set({ busy: 'connecting', problem: null });
  try {
    const account = await requestAccount(option.provider);
    active = option;
    watch(option);
    set({ account });
    saveSync(storage(), { ...record(), wallet: option.id });
    await ensureChain(option.provider, KUDOS_CHAIN.chain);
    await refresh();
  } catch (error) {
    set({ problem: explain(error) });
  } finally {
    set({ busy: null });
  }
}

export async function switchChain() {
  if (!KUDOS_CHAIN || !active) return;
  try {
    await ensureChain(active.provider, KUDOS_CHAIN.chain);
    await refresh();
  } catch (error) {
    set({ problem: explain(error) });
  }
}

/** Forgets the wallet on this device. Kudos stay in it, and pending ones stay here. */
export function forgetWallet() {
  active = null;
  saveSync(storage(), { ...record(), wallet: null });
  set({ account: null, chain: null, wrongChain: false, problem: null, done: null });
}

/** Claims what was earned here, or spends what was spent, in one wallet approval. */
export async function syncKudos() {
  if (!KUDOS_CHAIN || !active || !snapshot.account || snapshot.busy) return;
  const provider = active.provider;
  const account = snapshot.account;
  set({ busy: 'syncing', problem: null, done: null });
  try {
    await ensureChain(provider, KUDOS_CHAIN.chain);
    const chain = await readKudos(provider, KUDOS_CHAIN, account);
    const plan = planSync({
      pending: record().pending,
      chainBalance: chain.balance,
      claimableToday: chain.claimableToday,
    });
    if (plan.kind === 'none') return;
    const hash =
      plan.kind === 'claim'
        ? await claimKudos(provider, KUDOS_CHAIN, account, plan.amount)
        : await spendKudos(provider, KUDOS_CHAIN, account, plan.amount);
    if (!(await waitForReceipt(provider, hash))) {
      set({ problem: "The wallet couldn't add them this time. Nothing changed." });
      return;
    }
    // Read again now: another tab may have earned more while this one waited.
    const latest = record();
    saveSync(storage(), { ...latest, pending: pendingAfter(latest.pending, plan) });
    set({ done: plan });
    await refresh();
  } catch (error) {
    set({ problem: explain(error) });
  } finally {
    set({ busy: null });
  }
}

// ── Finding wallets ──────────────────────────────────────────────────────────

interface Announcement {
  info: { uuid: string; name: string; icon?: string; rdns?: string };
  provider: Eip1193Provider;
}

/**
 * Lists the wallets this browser has: EIP-6963 announces each extension by name, and older ones
 * only set window.ethereum. Reconnects without asking when the wallet used last time is there
 * and still shares an account.
 */
let looking = false;

export function findWallets() {
  if (!KUDOS_CHAIN || typeof window === 'undefined' || looking) return;
  looking = true;
  set({ pending: record().pending });
  const add = (option: WalletOption) => {
    if (snapshot.options.some((o) => o.id === option.id)) return;
    set({ options: [...snapshot.options, option] });
    if (!active && record().wallet === option.id) void resume(option);
  };
  window.addEventListener('eip6963:announceProvider', (event) => {
    const detail = (event as CustomEvent<Announcement>).detail;
    if (!detail?.provider || !detail.info) return;
    add({
      id: detail.info.rdns || detail.info.uuid,
      name: detail.info.name,
      icon: detail.info.icon,
      provider: detail.provider,
    });
  });
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  // Give extensions a moment to announce themselves before falling back to window.ethereum.
  setTimeout(() => {
    const injected = (window as { ethereum?: Eip1193Provider }).ethereum;
    if (injected && snapshot.options.length === 0)
      add({ id: 'injected', name: 'Browser wallet', provider: injected });
  }, 400);
}

async function resume(option: WalletOption) {
  try {
    const account = await currentAccount(option.provider);
    if (!account || active) return;
    active = option;
    watch(option);
    set({ account });
    await refresh();
  } catch {
    // The wallet is locked or gone: the player can connect again by hand.
  }
}

export function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}
