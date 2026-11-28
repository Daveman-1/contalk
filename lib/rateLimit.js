import { getRedis, readLocalStore, writeLocalStore } from '@/lib/db';

/**
 * Extract the best-effort client IP from request headers.
 * Behind Vercel/proxies, `x-forwarded-for` holds the original client IP.
 */
export function getClientIp(request) {
  const cf = request.headers.get('cf-connecting-ip') || '';
  if (cf) return cf;
  const real = request.headers.get('x-real-ip') || '';
  if (real) return real;
  const forwarded = request.headers.get('x-forwarded-for') || '';
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown';
  return 'unknown';
}

/**
 * Build a rate-limit key scoped to IP + session so limits are per-person
 * (even behind a shared NAT) and per-IP.
 */
export function getRateLimitKey(request, sessionId) {
  return `ip:${getClientIp(request)}:session:${sessionId || 'anon'}`;
}

/**
 * Fixed-window counter rate limiter.
 * - Upstash Redis (atomic INCR + EXPIRE) when available.
 * - Local JSON fallback for single-instance / dev deployments.
 *
 * Returns { allowed, remaining, reset } where `reset` is an epoch-ms timestamp.
 */
export async function rateLimit(key, { max = 30, windowMs = 60000 } = {}) {
  const now = Date.now();
  const resetAt = now + windowMs;
  const redis = getRedis();

  if (redis) {
    const fullKey = `ct:rl:${key}`;
    const count = await redis.incr(fullKey);
    if (count === 1) {
      await redis.expire(fullKey, Math.ceil(windowMs / 1000));
    }
    return {
      allowed: count <= max,
      remaining: Math.max(0, max - count),
      reset: resetAt,
    };
  }

  // Local JSON fallback (single-instance / dev)
  const store = readLocalStore();
  const map = store.rateLimit || {};

  // Prune expired entries so the store doesn't grow unboundedly.
  let pruned = false;
  for (const k of Object.keys(map)) {
    if (map[k] && now >= map[k].resetAt) {
      delete map[k];
      pruned = true;
    }
  }

  const entry = map[key];
  const count = (entry && now < entry.resetAt ? entry.count : 0) + 1;
  map[key] = { count, resetAt };
  store.rateLimit = map;
  writeLocalStore(store);

  return {
    allowed: count <= max,
    remaining: Math.max(0, max - count),
    reset: resetAt,
  };
}
