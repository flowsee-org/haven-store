/**
 * Admin username/password credentials.
 *
 * Preferred configuration is ADMIN_PASSWORD_HASH (scrypt$salt$hash).
 * ADMIN_PASSWORD is supported as a plain-text fallback for local previews.
 */

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function hashAdminPassword(password: string, salt = randomBytes(16).toString('hex')): string {
  return `scrypt.${salt}.${scryptSync(password, salt, 64).toString('hex')}`;
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const expectedUser = process.env.ADMIN_USERNAME || 'admin';
  if (!safeEqual(username.trim(), expectedUser)) return false;

  const stored = process.env.ADMIN_PASSWORD_HASH;
  if (stored) {
    const parts = stored.split('.');
    const scheme = parts.shift();
    const [salt, hash] = parts;
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    let actual: Buffer;
    try {
      actual = scryptSync(password, salt, 64);
    } catch {
      return false;
    }
    const expected = Buffer.from(hash, 'hex');
    return expected.length === actual.length && timingSafeEqual(actual, expected);
  }

  const plain = process.env.ADMIN_PASSWORD;
  if (!plain) return false;
  return safeEqual(password, plain);
}
