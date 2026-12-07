/**
 * Passwordless OTP session store.
 *
 * In-memory implementation suitable for a single-node preview deployment.
 * The API layer is deliberately isolated from this store, so it can be
 * replaced with Redis / a database without touching request handlers.
 */

import { randomInt } from 'node:crypto';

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

export interface OtpRecord {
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

const globalForOtp = globalThis as unknown as { havenOtpStore?: Map<string, OtpRecord> };
const store = globalForOtp.havenOtpStore ?? (globalForOtp.havenOtpStore = new Map<string, OtpRecord>());

/** Clears the store (used by tests). */
export function resetOtpStore(): void {
  store.clear();
}

function generateCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/** Issues a fresh 6-digit code for a phone number, honoring the resend cooldown. */
export function issueOtp(phone: string): OtpIssueResult {
  const now = Date.now();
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

/** Verifies a code, consuming it on success and tracking failed attempts. */
export function verifyOtp(phone: string, code: string): OtpVerifyResult {
  const record = store.get(phone);
  if (!record) return { ok: false, reason: 'NOT_FOUND' };

  const now = Date.now();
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
