/**
 * Rate limiting for the chat API.
 *
 * In-memory sliding window: 20 requests per 10 minutes per key (client IP).
 * Each serverless instance keeps its own counters, so on Vercel this is
 * best-effort (a determined client hitting several cold instances gets more).
 *
 * The exported `limit()` has the same shape as Upstash Ratelimit's
 * `ratelimit.limit(identifier)`, so swapping in a durable store later only
 * means replacing the body of this file:
 *
 *   const ratelimit = new Ratelimit({ redis: Redis.fromEnv(),
 *     limiter: Ratelimit.slidingWindow(20, "10 m") });
 *   export const limit = (key: string) => ratelimit.limit(key);
 */

export const RATE_LIMIT = { max: 20, windowMs: 10 * 60 * 1000 };

export type LimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  /** Unix ms when the oldest counted request leaves the window. */
  reset: number;
};

const hits = new Map<string, number[]>();
let lastSweep = Date.now();

export async function limit(key: string): Promise<LimitResult> {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT.windowMs;

  // Drop stale keys occasionally so memory stays bounded.
  if (now - lastSweep > RATE_LIMIT.windowMs) {
    for (const [k, times] of hits) {
      if (times[times.length - 1] <= windowStart) hits.delete(k);
    }
    lastSweep = now;
  }

  const times = (hits.get(key) ?? []).filter((t) => t > windowStart);
  const success = times.length < RATE_LIMIT.max;
  if (success) times.push(now);
  hits.set(key, times);

  return {
    success,
    limit: RATE_LIMIT.max,
    remaining: Math.max(0, RATE_LIMIT.max - times.length),
    reset: (times[0] ?? now) + RATE_LIMIT.windowMs,
  };
}
