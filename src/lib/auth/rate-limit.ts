/**
 * Simple in-memory rate limiter for auth endpoints.
 *
 * Tracks failed attempts by identifier (e.g., IP address or username).
 * After MAX_ATTEMPTS failures within a window, blocks further attempts
 * for BLOCK_DURATION_MS.
 *
 * Suitable for single-node deployments. For multi-instance, replace
 * with Redis-backed rate limiting.
 */

interface RateLimitRecord {
  count: number;
  firstAttempt: number;
  blockedUntil: number;
}

const globalForRateLimit = globalThis as unknown as {
  havenRateLimitStore?: Map<string, RateLimitRecord>;
};
const rateLimitStore =
  globalForRateLimit.havenRateLimitStore ??
  (globalForRateLimit.havenRateLimitStore = new Map<string, RateLimitRecord>());

export const RATE_LIMIT_MAX_ATTEMPTS = 5;
export const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
export const RATE_LIMIT_BLOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export function checkRateLimit(identifier: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const record = rateLimitStore.get(identifier);

  if (record) {
    if (now < record.blockedUntil) {
      return { allowed: false, retryAfter: Math.ceil((record.blockedUntil - now) / 1000) };
    }

    // Window has expired, reset
    if (now - record.firstAttempt > RATE_LIMIT_WINDOW_MS) {
      rateLimitStore.set(identifier, { count: 1, firstAttempt: now, blockedUntil: 0 });
      return { allowed: true };
    }

    // Within window, increment
    record.count += 1;
    if (record.count >= RATE_LIMIT_MAX_ATTEMPTS) {
      record.blockedUntil = now + RATE_LIMIT_BLOCK_DURATION_MS;
      return { allowed: false, retryAfter: Math.ceil(RATE_LIMIT_BLOCK_DURATION_MS / 1000) };
    }

    rateLimitStore.set(identifier, record);
    return { allowed: true };
  }

  // First attempt
  rateLimitStore.set(identifier, { count: 1, firstAttempt: now, blockedUntil: 0 });
  return { allowed: true };
}

export function recordFailedAttempt(identifier: string): void {
  const now = Date.now();
  const record = rateLimitStore.get(identifier);

  if (record) {
    record.count += 1;
    if (record.count >= RATE_LIMIT_MAX_ATTEMPTS) {
      record.blockedUntil = now + RATE_LIMIT_BLOCK_DURATION_MS;
    }
    rateLimitStore.set(identifier, record);
  } else {
    rateLimitStore.set(identifier, { count: 1, firstAttempt: now, blockedUntil: 0 });
  }
}

export function clearRateLimit(identifier: string): void {
  rateLimitStore.delete(identifier);
}
