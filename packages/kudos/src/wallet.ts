import { decodeUint, encode, isAddress } from './abi.ts';

/** The part of an EIP-1193 wallet provider (window.ethereum and the like) the games use. */
export interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>;
  on?(event: string, listener: (...args: unknown[]) => void): void;
  removeListener?(event: string, listener: (...args: unknown[]) => void): void;
}

export interface Chain {
  id: number;
  name: string;
  rpcUrl: string;
  explorerUrl: string;
}

/**
 * Base, an Ethereum layer 2 where a claim costs a fraction of a cent, and its test network.
 * Any other EVM chain works too: pass its details to the build (see the package README).
 */
export const CHAINS: Record<number, Chain> = {
  8453: {
    id: 8453,
    name: 'Base',
    rpcUrl: 'https://mainnet.base.org',
    explorerUrl: 'https://basescan.org',
  },
  84532: {
    id: 84532,
    name: 'Base Sepolia',
    rpcUrl: 'https://sepolia.base.org',
    explorerUrl: 'https://sepolia.basescan.org',
  },
};

export interface KudosConfig {
  chain: Chain;
  token: `0x${string}`;
}

/** The build's Kudos settings, or null when the token isn't set up and the wallet stays hidden. */
export function configFrom(env: {
  token?: string;
  chainId?: string;
  rpcUrl?: string;
  explorerUrl?: string;
  chainName?: string;
}): KudosConfig | null {
  const id = Number(env.chainId || 84532);
  if (!isAddress(env.token) || !Number.isSafeInteger(id) || id <= 0) return null;
  const known = CHAINS[id];
  const rpcUrl = env.rpcUrl || known?.rpcUrl;
  const explorerUrl = env.explorerUrl || known?.explorerUrl;
  if (!rpcUrl || !explorerUrl) return null;
  return {
    token: env.token,
    chain: { id, name: env.chainName || known?.name || `Chain ${id}`, rpcUrl, explorerUrl },
  };
}

const hexChain = (id: number) => `0x${id.toString(16)}`;

/** Asks the wallet for an account. Resolves to the first one the player shares. */
export async function requestAccount(provider: Eip1193Provider): Promise<`0x${string}`> {
  const accounts = await provider.request({ method: 'eth_requestAccounts' });
  const first = Array.isArray(accounts) ? accounts[0] : undefined;
  if (!isAddress(first)) throw new Error('The wallet shared no account.');
  return first;
}

/** The account the wallet already shares with this site, without asking. */
export async function currentAccount(provider: Eip1193Provider): Promise<`0x${string}` | null> {
  const accounts = await provider.request({ method: 'eth_accounts' });
  const first = Array.isArray(accounts) ? accounts[0] : undefined;
  return isAddress(first) ? first : null;
}

/** Moves the wallet to `chain`, adding it first when the wallet doesn't know it. */
export async function ensureChain(provider: Eip1193Provider, chain: Chain): Promise<void> {
  const current = await provider.request({ method: 'eth_chainId' });
  if (typeof current === 'string' && Number(current) === chain.id) return;
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: hexChain(chain.id) }],
    });
  } catch (error) {
    // 4902: the wallet hasn't heard of this chain.
    if ((error as { code?: number })?.code !== 4902) throw error;
    await provider.request({
      method: 'wallet_addEthereumChain',
      params: [
        {
          chainId: hexChain(chain.id),
          chainName: chain.name,
          nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
          rpcUrls: [chain.rpcUrl],
          blockExplorerUrls: [chain.explorerUrl],
        },
      ],
    });
  }
}

async function call(provider: Eip1193Provider, to: string, data: string): Promise<number> {
  const result = await provider.request({ method: 'eth_call', params: [{ to, data }, 'latest'] });
  if (typeof result !== 'string') throw new Error('The wallet gave no answer.');
  return decodeUint(result);
}

export interface WalletKudos {
  balance: number;
  claimableToday: number;
}

export async function readKudos(
  provider: Eip1193Provider,
  config: KudosConfig,
  player: string,
): Promise<WalletKudos> {
  const [balance, claimableToday] = await Promise.all([
    call(provider, config.token, encode.balanceOf(player)),
    call(provider, config.token, encode.claimableToday(player)),
  ]);
  return { balance, claimableToday };
}

async function send(provider: Eip1193Provider, from: string, to: string, data: string) {
  const hash = await provider.request({
    method: 'eth_sendTransaction',
    params: [{ from, to, data }],
  });
  if (typeof hash !== 'string') throw new Error('The wallet sent nothing.');
  return hash as `0x${string}`;
}

export const claimKudos = (p: Eip1193Provider, c: KudosConfig, from: string, kudos: number) =>
  send(p, from, c.token, encode.claim(kudos));

export const spendKudos = (p: Eip1193Provider, c: KudosConfig, from: string, kudos: number) =>
  send(p, from, c.token, encode.spend(kudos));

/** Waits for a transaction to land. Resolves true when it went through, false when it reverted. */
export async function waitForReceipt(
  provider: Eip1193Provider,
  hash: string,
  { intervalMs = 1500, timeoutMs = 120_000, sleep = defaultSleep } = {},
): Promise<boolean> {
  const started = Date.now();
  for (;;) {
    const receipt = (await provider.request({
      method: 'eth_getTransactionReceipt',
      params: [hash],
    })) as { status?: string } | null;
    if (receipt && typeof receipt.status === 'string') return Number(receipt.status) === 1;
    if (Date.now() - started > timeoutMs) throw new Error('The transaction is taking too long.');
    await sleep(intervalMs);
  }
}

function defaultSleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/** True when the player closed the wallet's prompt rather than something going wrong. */
export function declined(error: unknown): boolean {
  return (error as { code?: number })?.code === 4001;
}
