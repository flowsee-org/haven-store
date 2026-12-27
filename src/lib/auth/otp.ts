/**
 * Passwordless OTP session store.
 *
 * Database-backed implementation using Prisma's OtpSession model so OTP
 * codes work across server instances. Falls back to an in-memory store
 * only when DATABASE_URL is not configured (preview mode).
 *
 * Uses Web Crypto API (crypto.getRandomValues, HMAC-SHA256) so it works
 * on Cloudflare Workers and Node.js.
 */

import { hmacSha256Base64urlAsync, randomInt } from '../crypto.ts';

let prismaModule: typeof import('@/lib/prisma') | null = null;

async function getPrisma() {
  if (!prismaModule) {
    prismaModule = (await import('@/lib/prisma')) as typeof import('@/lib/prisma');
  }
  return prismaModule.prisma;
}

export const OTP_TTL_SECONDS = 120;
export const OTP_COOLDOWN_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 5;

export type OtpFailureReason =
  | 'NOT_FOUND'
  | 'COOLDOWN'
  | 'EXPIRED'
  | 'CONSUMED'
  | 'INVALID'
  | 'TOO_MANY_ATTEMPTS';

export interface OtpMemoryRecord {
  code: string;
  createdAt: number;
  lastSentAt: number;
  expiresAt: number;
  attempts: number;
  consumed: boolean;
}

export type OtpIssueResult =
  | { ok: true; code: string; expiresAt: number }
  | { ok: false; reason: OtpFailureReason };

export type OtpVerifyResult = { ok: true } | { ok: false; reason: OtpFailureReason };

async function hashCode(code: string): Promise<string> {
  const secret = process.env.OTP_HASH_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';
  if (secret && (!isProduction || secret.length >= 32)) return hmacSha256Base64urlAsync(secret, code);
  if (isProduction) {
    throw new Error('OTP_HASH_SECRET must be at least 32 characters in production.');
  }
  return hmacSha256Base64urlAsync('otp-hash-secret-change-me', code);
}

const globalForOtp = globalThis as unknown as { havenOtpStore?: Map<string, OtpMemoryRecord> };
const useMemoryStore = !process.env.DATABASE_URL;
const store = useMemoryStore
  ? (globalForOtp.havenOtpStore ?? (globalForOtp.havenOtpStore = new Map<string, OtpMemoryRecord>()))
  : null;

/** Clears the store (used by tests). */
export function resetOtpStore(): void {
  if (store) store.clear();
}

function generateCode(): string {
  return randomInt(1_000_000).toString().padStart(6, '0');
}

/** Issues a fresh 6-digit code for a phone number, honoring the resend cooldown. */
export async function issueOtp(phone: string): Promise<OtpIssueResult> {
  const now = Date.now();

  if (useMemoryStore && store) {
    const existing = store.get(phone);
    if (existing && now - existing.lastSentAt < OTP_COOLDOWN_SECONDS * 1000) {
      return { ok: false, reason: 'COOLDOWN' };
    }

    const code = generateCode();
    store.set(phone, {
      code,
      createdAt: now,
      lastSentAt: now,
      expiresAt: now + OTP_TTL_SECONDS * 1000,
      attempts: 0,
      consumed: false,
    });

    return { ok: true, code, expiresAt: now + OTP_TTL_SECONDS * 1000 };
  }

  // Database-backed path
  const db = await getPrisma();
  const existing = await db.otpSession.findFirst({ where: { phoneNumber: phone } });

  if (existing && !existing.isConsumed && now < existing.expiresAt.getTime()) {
    const cooldownExpiry = existing.createdAt.getTime() + OTP_COOLDOWN_SECONDS * 1000;
    if (now < cooldownExpiry) {
      return { ok: false, reason: 'COOLDOWN' };
    }
  }

  const code = generateCode();
  const codeHash = await hashCode(code);
  const expiresAt = new Date(now + OTP_TTL_SECONDS * 1000);

  if (existing) {
    await db.otpSession.update({
      where: { id: existing.id },
      data: {
        codeHash,
        attempts: 0,
        isConsumed: false,
        expiresAt,
        createdAt: new Date(now),
      },
    });
  } else {
    await db.otpSession.create({
      data: {
        phoneNumber: phone,
        codeHash,
        token: '',
        attempts: 0,
        isConsumed: false,
        expiresAt,
      },
    });
  }

  return { ok: true, code, expiresAt: now + OTP_TTL_SECONDS * 1000 };
}

/** Verifies a code, consuming it on success and tracking failed attempts. */
export async function verifyOtp(phone: string, code: string): Promise<OtpVerifyResult> {
  const now = Date.now();

  if (useMemoryStore && store) {
    const record = store.get(phone);
    if (!record) return { ok: false, reason: 'NOT_FOUND' };

    if (now > record.expiresAt) {
      store.delete(phone);
      return { ok: false, reason: 'EXPIRED' };
    }

    if (record.consumed) return { ok: false, reason: 'CONSUMED' };

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      store.delete(phone);
      return { ok: false, reason: 'TOO_MANY_ATTEMPTS' };
    }

    record.attempts += 1;
    if (record.code !== code) return { ok: false, reason: 'INVALID' };

    record.consumed = true;
    return { ok: true };
  }

  // Database-backed path
  const db = await getPrisma();
  const record = await db.otpSession.findFirst({ where: { phoneNumber: phone } });
  if (!record) return { ok: false, reason: 'NOT_FOUND' };

  if (now > record.expiresAt.getTime()) {
    await db.otpSession.delete({ where: { id: record.id } });
    return { ok: false, reason: 'EXPIRED' };
  }

  if (record.isConsumed) return { ok: false, reason: 'CONSUMED' };

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await db.otpSession.delete({ where: { id: record.id } });
    return { ok: false, reason: 'TOO_MANY_ATTEMPTS' };
  }

  const codeHash = await hashCode(code);
  if (codeHash !== record.codeHash) {
    await db.otpSession.update({
      where: { id: record.id },
      data: { attempts: record.attempts + 1 },
    });
    return { ok: false, reason: 'INVALID' };
  }

  await db.otpSession.update({
    where: { id: record.id },
    data: { isConsumed: true },
  });

  return { ok: true };
}
