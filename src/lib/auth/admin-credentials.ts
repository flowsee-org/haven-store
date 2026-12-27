/**
 * Admin username/password credentials.
 *
 * Preferred configuration is ADMIN_PASSWORD_HASH (sha256.salt.hash).
 * ADMIN_PASSWORD is supported as a plain-text fallback for local previews.
 *
 * Uses Web Crypto API (SHA-256) so it works on Cloudflare Workers and Node.js.
 */

import { hmacSha256Base64urlAsync, randomBytesHex, safeEqual, sha256Hex } from '../crypto.ts';

const ENC = new TextEncoder();

export async function hashAdminPassword(password: string, salt?: string): Promise<string> {
  const actualSalt = salt ?? randomBytesHex(16);
  const hash = await sha256Hex(`${actualSalt}${password}`);
  return `sha256.${actualSalt}.${hash}`;
}

function safeEqualStr(a: string, b: string): boolean {
  return safeEqual(a, b);
}

export async function verifyAdminCredentials(username: string, password: string): Promise<boolean> {
  const expectedUser = process.env.ADMIN_USERNAME || (process.env.NODE_ENV === 'production' ? '' : 'admin');
  if (!expectedUser || !safeEqualStr(username.trim(), expectedUser)) return false;

  const stored = process.env.ADMIN_PASSWORD_HASH;
  if (process.env.NODE_ENV === 'production' && !stored) return false;
  if (stored) {
    const parts = stored.split('.');
    const scheme = parts.shift();
    const [salt, hash] = parts;
    if (scheme !== 'sha256' || !salt || !hash) return false;

    const expected = await sha256Hex(`${salt}${password}`);
    return safeEqualStr(expected, hash);
  }

  const plain = process.env.ADMIN_PASSWORD;
  if (!plain) return false;
  return safeEqualStr(password, plain);
}
