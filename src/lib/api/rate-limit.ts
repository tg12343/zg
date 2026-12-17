import "server-only";

/**
 * Simple in-memory rate limit (single Node process).
 * For multi-instance production, swap to Redis / Upstash.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function hitRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cur = buckets.get(key);
  if (!cur || cur.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (cur.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((cur.resetAt - now) / 1000),
    };
  }
  cur.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
