import { TRPCError } from '@trpc/server';

/**
 * Fixed-window rate limits that protect shared upstream quotas (OpenRouteService, translation)
 * from one busy account.
 *
 * With `REDIS_URL` set (Valkey or Redis), every web replica shares one window per key, so the
 * limit holds however many replicas run. Without it, or if that server can't be reached, each
 * replica keeps its own window in memory, which is exact for a single replica.
 */

function tooMany(retryInMs: number) {
  const seconds = Math.max(1, Math.ceil(retryInMs / 1000));
  return new TRPCError({
    code: 'TOO_MANY_REQUESTS',
    message: `Slow down a little. Try again in ${seconds} s.`,
  });
}

const windows = new Map<string, { count: number; resetAt: number }>();

/** One replica's window, in memory. Throws once `key` is over `limit` within `windowMs`. */
export function rateLimitLocal(key: string, limit: number, windowMs: number, now = Date.now()) {
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    if (windows.size > 10_000) {
      for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
    }
    return;
  }
  if (current.count >= limit) throw tooMany(current.resetAt - now);
  current.count += 1;
}

type SharedStore = {
  hit(key: string, windowMs: number): Promise<{ count: number; ttlMs: number }>;
};

let store: Promise<SharedStore | null> | undefined;
let warned = false;

function sharedStore(): Promise<SharedStore | null> {
  const url = process.env.REDIS_URL;
  if (!url) return Promise.resolve(null);
  store ??= import('ioredis').then(({ Redis }) => {
    const client = new Redis(url, {
      // Give up quickly and fall back to the in-memory window rather than hold the request.
      commandTimeout: 500,
      maxRetriesPerRequest: 1,
      connectTimeout: 2_000,
    });
    client.on('error', () => {});
    return {
      async hit(key, windowMs) {
        const name = `skaddosh:rate:${key}`;
        const replies = await client
          .multi()
          .incr(name)
          .pexpire(name, windowMs, 'NX')
          .pttl(name)
          .exec();
        const [incr, , ttl] = replies ?? [];
        if (!incr || incr[0] || !ttl || ttl[0])
          throw incr?.[0] ?? ttl?.[0] ?? new Error('no reply');
        return { count: Number(incr[1]), ttlMs: Number(ttl[1]) };
      },
    };
  });
  return store;
}

/** Throws `TOO_MANY_REQUESTS` once `key` is over `limit` within `windowMs`. */
export async function rateLimit(key: string, limit: number, windowMs: number) {
  const shared = await sharedStore().catch(() => null);
  if (shared) {
    try {
      const { count, ttlMs } = await shared.hit(key, windowMs);
      if (count > limit) throw tooMany(ttlMs > 0 ? ttlMs : windowMs);
      return;
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      if (!warned) {
        warned = true;
        console.warn(
          '[rate-limit] REDIS_URL unreachable, using per-replica limits:',
          error instanceof Error ? error.message : error,
        );
      }
    }
  }
  rateLimitLocal(key, limit, windowMs);
}
