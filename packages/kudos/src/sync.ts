/**
 * How the games' local Kudos meet the wallet's.
 *
 * Play keeps working without a wallet: every award and hint still lands in the local ledger
 * (@skaddosh/play-core). Beside it the device keeps `pending`, the Kudos earned minus spent since
 * the last sync. Syncing claims a gain (within today's limit) or spends a loss, then takes off
 * what actually went through. Only awards and spends move `pending`, so starting over or pulling
 * a signed-in player's progress never burns anything in the wallet.
 *
 * A device that has never synced starts with its whole local balance pending, so a player's
 * existing Kudos, starter grant included, can be brought over, a day's limit at a time.
 */

export interface SyncInput {
  /** Kudos earned minus spent on this device since the last sync. */
  pending: number;
  /** Kudos in the wallet. */
  chainBalance: number;
  /** What the wallet may still claim today. */
  claimableToday: number;
}

export type SyncPlan =
  | { kind: 'none' }
  | {
      kind: 'claim';
      amount: number;
      /** Earned but over today's limit, left for another day. */
      waiting: number;
    }
  | { kind: 'spend'; amount: number };

export function planSync(input: SyncInput): SyncPlan {
  const { pending } = input;
  if (pending > 0) {
    const amount = Math.min(pending, Math.max(0, input.claimableToday));
    return amount > 0 ? { kind: 'claim', amount, waiting: pending - amount } : { kind: 'none' };
  }
  if (pending < 0) {
    const amount = Math.min(-pending, Math.max(0, input.chainBalance));
    return amount > 0 ? { kind: 'spend', amount } : { kind: 'none' };
  }
  return { kind: 'none' };
}

/** What is still pending once `plan` has gone through on chain. */
export function pendingAfter(pending: number, plan: SyncPlan): number {
  if (plan.kind === 'claim') return pending - plan.amount;
  if (plan.kind === 'spend') return pending + plan.amount;
  return pending;
}

/** What to show as the player's Kudos while a wallet is connected. */
export function shownBalance({ pending, chainBalance }: Omit<SyncInput, 'claimableToday'>): number {
  return Math.max(0, chainBalance + pending);
}

// ── Storage ──────────────────────────────────────────────────────────────────

export const SYNC_KEY = 'skaddosh.kudos-chain.v1';

export interface SyncRecord {
  version: 1;
  pending: number;
  /** The wallet last connected on this device, so the games reconnect to it without asking. */
  wallet: string | null;
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

/** The saved record, or a new one with `startingBalance` pending. */
export function loadSync(store: KeyValueStore | undefined, startingBalance: number): SyncRecord {
  try {
    const raw = store?.getItem(SYNC_KEY);
    if (raw) {
      const v = JSON.parse(raw) as Partial<SyncRecord>;
      if (v.version === 1 && Number.isSafeInteger(v.pending)) {
        return {
          version: 1,
          pending: v.pending!,
          wallet: typeof v.wallet === 'string' ? v.wallet : null,
        };
      }
    }
  } catch {
    // Unreadable or blocked storage: start again from the local balance.
  }
  return { version: 1, pending: Math.max(0, Math.floor(startingBalance)), wallet: null };
}

export function saveSync(store: KeyValueStore | undefined, record: SyncRecord): void {
  try {
    store?.setItem(SYNC_KEY, JSON.stringify(record));
  } catch {
    // Private mode: pending Kudos live for this visit only.
  }
}

/** Adds an award (positive) or a spend (negative) to what's pending. */
export function addPending(record: SyncRecord, kudos: number): SyncRecord {
  if (!Number.isSafeInteger(kudos) || kudos === 0) return record;
  return { ...record, pending: record.pending + kudos };
}
