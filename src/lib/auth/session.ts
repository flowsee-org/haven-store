/**
 * Stateless signed session cookies for the customer panel.
 *
 * Uses Node's built-in HMAC-SHA256 (no external JWT dependency). The payload
 * is signed — not encrypted — so it must only contain non-sensitive claims.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'haven-session';
export const SESSION_MAX_AGE_SECONDS = Number(process.env.JWT_ACCESS_EXPIRATION_SECONDS ?? 900);
export const ADMIN_SESSION_COOKIE = 'haven-admin-session';
export const ADMIN_SESSION_MAX_AGE_SECONDS = Number(process.env.ADMIN_SESSION_EXPIRATION_SECONDS ?? 28800);

export interface SessionClaims {
  phone: string;
  name: string;
  iat: number;
  exp: number;
}

function getSecret(): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_ACCESS_SECRET must be set in production');
    }
    // Preview/development fallback — never use in production
    return 'haven-preview-session-secret-change-me';
  }
  return secret;
}

function sign(payload: string): string {
  return createHmac('sha256', getSecret()).update(payload).digest('base64url');
}

export function createSessionToken(
  input: { phone: string; name?: string },
  maxAgeSeconds: number = SESSION_MAX_AGE_SECONDS
): string {
  const now = Math.floor(Date.now() / 1000);
  const claims: SessionClaims = {
    phone: input.phone,
    name: input.name ?? '',
    iat: now,
    exp: now + maxAgeSeconds,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined | null): SessionClaims | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  const expected = Buffer.from(sign(payload));
  const provided = Buffer.from(signature);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;

  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionClaims;
    if (!claims.phone || typeof claims.exp !== 'number' || claims.exp <= Date.now() / 1000) return null;
    return claims;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(maxAge: number = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

export interface AdminSessionClaims {
  kind: 'admin';
  username: string;
  iat: number;
  exp: number;
}

/** Creates an admin session token (8 hours by default). */
export function createAdminSessionToken(
  username: string,
  maxAgeSeconds: number = ADMIN_SESSION_MAX_AGE_SECONDS
): string {
  const now = Math.floor(Date.now() / 1000);
  const claims: AdminSessionClaims = {
    kind: 'admin',
    username,
    iat: now,
    exp: now + maxAgeSeconds,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifyAdminSessionToken(token: string | undefined | null): AdminSessionClaims | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  const expected = Buffer.from(sign(payload));
  const provided = Buffer.from(signature);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;

  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AdminSessionClaims;
    if (
      claims.kind !== 'admin' ||
      !claims.username ||
      typeof claims.exp !== 'number' ||
      claims.exp <= Date.now() / 1000
    ) return null;
    return claims;
  } catch {
    return null;
  }
}

export function adminSessionCookieOptions() {
  return sessionCookieOptions(ADMIN_SESSION_MAX_AGE_SECONDS);
}
