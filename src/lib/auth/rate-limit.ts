/**
 * Rate limiter for auth endpoints.
 *
 * Supports two backends:
 *  - Cloudflare KV (production / Workers) - shared across all isolates
 *  - In-memory Map (local dev / tests) - single instance only
 *
 * Tracks failed attempts by identifier (e.g., IP address or username).
 * After MAX_ATTEMPTS failures within a window, blocks further attempts
 * for BLOCK_DURATION_MS.
 */

interface RateLimitRecord {
  count: number;
  firstAttempt: number;
  blockedUntil: number;
}

const RATE_LIMIT_MAX_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_BLOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes

// KV namespace binding name for Workers
const KV_NAMESPACE_NAME = 'HAVEN_RATE_LIMIT_KV';

// In-memory fallback for local dev / tests
const globalForRateLimit = globalThis as unknown as {
  havenRateLimitStore?: Map<string, RateLimitRecord>;
};
const memoryStore =
  globalForRateLimit.havenRateLimitStore ??
  (globalForRateLimit.havenRateLimitStore = new Map<string, RateLimitRecord>());

// Try to get KV binding from environment (Workers)
type KvLike = {
  get: (key: string, type?: string) => Promise<unknown>;
  put: (key: string, value: string) => Promise<void>;
  delete: (key: string) => Promise<void>;
};

function getKvNamespace(): KvLike | undefined {
  if (typeof process !== 'undefined' && process.env) {
    const kv = (process.env as unknown as { [key: string]: unknown })[KV_NAMESPACE_NAME];
    if (kv && typeof (kv as any).get === 'function') {
      return kv as any;
    }
  }
  // Also check globalThis (Workers bindings may be attached there)
  const globalKv = (globalThis as unknown as { [key: string]: unknown })[KV_NAMESPACE_NAME];
  if (globalKv && typeof (globalKv as any).get === 'function') {
    return globalKv as any;
  }
  return undefined;
}

const kvNamespace = getKvNamespace();
const useKv = !!kvNamespace;

function kvKey(identifier: string): string {
  return `rate_limit:${identifier}`;
}

async function getFromKv(identifier: string): Promise<RateLimitRecord | null> {
  if (!kvNamespace) return null;
  try {
    const raw = await kvNamespace.get(kvKey(identifier), 'json');
    if (!raw) return null;
    return raw as RateLimitRecord;
  } catch {
    return null;
  }
}

async function setInKv(identifier: string, record: RateLimitRecord): Promise<void> {
  if (!kvNamespace) return;
  try {
    await kvNamespace.put(kvKey(identifier), JSON.stringify(record));
  } catch {
    /* best-effort */
  }
}

async function deleteFromKv(identifier: string): Promise<void> {
  if (!kvNamespace) return;
  try {
    await kvNamespace.delete(kvKey(identifier));
  } catch {
    /* best-effort */
  }
}

export { RATE_LIMIT_MAX_ATTEMPTS, RATE_LIMIT_WINDOW_MS, RATE_LIMIT_BLOCK_DURATION_MS };

export function checkRateLimit(identifier: string): { allowed: boolean; retryAfter?: number } {
  // KV path is async; for sync callers we use the memory store as a best-effort
  // fallback. Async callers should use checkRateLimitAsync.
  if (useKv) {
    // Best-effort sync check against memory store (may be stale across isolates)
    const record = memoryStore.get(identifier);
    if (record) {
      const now = Date.now();
      if (now < record.blockedUntil) {
        return { allowed: false, retryAfter: Math.ceil((record.blockedUntil - now) / 1000) };
      }
      if (now - record.firstAttempt > RATE_LIMIT_WINDOW_MS) {
        return { allowed: true };
      }
      if (record.count >= RATE_LIMIT_MAX_ATTEMPTS) {
        return { allowed: false, retryAfter: Math.ceil(RATE_LIMIT_BLOCK_DURATION_MS / 1000) };
      }
      return { allowed: true };
    }
    return { allowed: true };
  }

  const now = Date.now();
  const record = memoryStore.get(identifier);

  if (record) {
    if (now < record.blockedUntil) {
      return { allowed: false, retryAfter: Math.ceil((record.blockedUntil - now) / 1000) };
    }

    // Window has expired, reset
    if (now - record.firstAttempt > RATE_LIMIT_WINDOW_MS) {
      memoryStore.set(identifier, { count: 1, firstAttempt: now, blockedUntil: 0 });
      return { allowed: true };
    }

    // Within window, increment
    record.count += 1;
    if (record.count >= RATE_LIMIT_MAX_ATTEMPTS) {
      record.blockedUntil = now + RATE_LIMIT_BLOCK_DURATION_MS;
      return { allowed: false, retryAfter: Math.ceil(RATE_LIMIT_BLOCK_DURATION_MS / 1000) };
    }

    memoryStore.set(identifier, record);
    return { allowed: true };
  }

  // First attempt
  memoryStore.set(identifier, { count: 1, firstAttempt: now, blockedUntil: 0 });
  return { allowed: true };
}

/** Async rate limit check using KV (recommended for Workers). */
export async function checkRateLimitAsync(
  identifier: string
): Promise<{ allowed: boolean; retryAfter?: number }> {
  if (useKv) {
    const now = Date.now();
    const record = await getFromKv(identifier);

    if (record) {
      if (now < record.blockedUntil) {
        return { allowed: false, retryAfter: Math.ceil((record.blockedUntil - now) / 1000) };
      }

      if (now - record.firstAttempt > RATE_LIMIT_WINDOW_MS) {
        await setInKv(identifier, { count: 1, firstAttempt: now, blockedUntil: 0 });
        return { allowed: true };
      }

      record.count += 1;
      if (record.count >= RATE_LIMIT_MAX_ATTEMPTS) {
        record.blockedUntil = now + RATE_LIMIT_BLOCK_DURATION_MS;
        await setInKv(identifier, record);
        return { allowed: false, retryAfter: Math.ceil(RATE_LIMIT_BLOCK_DURATION_MS / 1000) };
      }

      await setInKv(identifier, record);
      return { allowed: true };
    }

    await setInKv(identifier, { count: 1, firstAttempt: now, blockedUntil: 0 });
    return { allowed: true };
  }

  return checkRateLimit(identifier);
}

export async function recordFailedAttempt(identifier: string): Promise<void> {
  if (useKv) {
    const now = Date.now();
    const record = await getFromKv(identifier);

    if (record) {
      record.count += 1;
      if (record.count >= RATE_LIMIT_MAX_ATTEMPTS) {
        record.blockedUntil = now + RATE_LIMIT_BLOCK_DURATION_MS;
      }
      await setInKv(identifier, record);
    } else {
      await setInKv(identifier, { count: 1, firstAttempt: now, blockedUntil: 0 });
    }
  } else {
    const now = Date.now();
    const record = memoryStore.get(identifier);

    if (record) {
      record.count += 1;
      if (record.count >= RATE_LIMIT_MAX_ATTEMPTS) {
        record.blockedUntil = now + RATE_LIMIT_BLOCK_DURATION_MS;
      }
      memoryStore.set(identifier, record);
    } else {
      memoryStore.set(identifier, { count: 1, firstAttempt: now, blockedUntil: 0 });
    }
  }
}

export async function clearRateLimit(identifier: string): Promise<void> {
  if (useKv) {
    await deleteFromKv(identifier);
  } else {
    memoryStore.delete(identifier);
  }
}

/** Clears the in-memory store (used by tests). */
export function resetRateLimitStore(): void {
  memoryStore.clear();
}
