/**
 * The calls the games make to the Kudos contract, encoded by hand: there are five of them, all
 * taking at most one word, so a full ABI library would be a large dependency for a few lines.
 * The selectors are checked against the contract in contracts/test/KudosPoints.t.sol.
 */
export const SELECTORS = {
  claim: '0x379607f5',
  spend: '0x1dbf3bc7',
  balanceOf: '0x70a08231',
  claimableToday: '0xabce9950',
  dailyLimit: '0x67eeba0c',
} as const;

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export function isAddress(value: unknown): value is `0x${string}` {
  return typeof value === 'string' && ADDRESS.test(value);
}

/** One 32-byte word: a whole, non-negative number of Kudos. */
function word(value: bigint): string {
  if (value < 0n || value >= 1n << 256n) throw new RangeError('Out of range for uint256');
  return value.toString(16).padStart(64, '0');
}

function addressWord(address: string): string {
  if (!isAddress(address)) throw new TypeError(`Not an address: ${address}`);
  return address.slice(2).toLowerCase().padStart(64, '0');
}

function amount(value: number): bigint {
  if (!Number.isSafeInteger(value) || value <= 0)
    throw new RangeError('Kudos come in whole numbers above 0');
  return BigInt(value);
}

export const encode = {
  claim: (kudos: number) => `${SELECTORS.claim}${word(amount(kudos))}`,
  spend: (kudos: number) => `${SELECTORS.spend}${word(amount(kudos))}`,
  balanceOf: (player: string) => `${SELECTORS.balanceOf}${addressWord(player)}`,
  claimableToday: (player: string) => `${SELECTORS.claimableToday}${addressWord(player)}`,
  dailyLimit: () => SELECTORS.dailyLimit,
};

/** Reads a uint256 answer as a number of Kudos. Balances never come near 2^53. */
export function decodeUint(hex: string): number {
  if (!/^0x[0-9a-fA-F]*$/.test(hex)) throw new TypeError('Not hex');
  const value = hex === '0x' ? 0n : BigInt(hex.slice(0, 66));
  return value > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(value);
}
