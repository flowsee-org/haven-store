/**
 * Stateless signed session cookies for the customer panel.
 *
 * Uses HMAC-SHA256 via the Web Crypto API (works on Cloudflare Workers and
 * Node.js). The payload is signed — not encrypted — so it must only contain
 * non-sensitive claims.
 */

import { hmacSha256Base64urlAsync, safeEqual } from '../crypto.ts';

export const SESSION_COOKIE = 'haven-session';
/** Shoppers stay signed in for 30 days by default; every account check slides it forward. */
export const SESSION_MAX_AGE_SECONDS = Number(process.env.SESSION_MAX_AGE_SECONDS ?? 60 * 60 * 24 * 30);
export const ADMIN_SESSION_COOKIE = 'haven-admin-session';
export const ADMIN_SESSION_MAX_AGE_SECONDS = Number(process.env.ADMIN_SESSION_EXPIRATION_SECONDS ?? 28800);

export interface SessionClaims {
  phone: string;
  name: string;
  iat: number;
  exp: number;
}

let warnedAboutSecret = false;

function getSecret(): string {
  const secret = process.env.JWT_ACCESS_SECRET || process.env.SESSION_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';
  if (secret && (!isProduction || secret.length >= 32)) return secret;
  if (isProduction) {
    throw new Error('JWT_ACCESS_SECRET or SESSION_SECRET must be at least 32 characters in production.');
  }
  if (!warnedAboutSecret) {
    warnedAboutSecret = true;
    console.warn('JWT_ACCESS_SECRET is not set; using the development-only session secret.');
  }
  return 'haven-preview-session-secret-change-me';
}

async function sign(payload: string): Promise<string> {
  return hmacSha256Base64urlAsync(getSecret(), payload);
}

export async function createSessionToken(
  input: { phone: string; name?: string },
  maxAgeSeconds: number = SESSION_MAX_AGE_SECONDS
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const claims: SessionClaims = {
    phone: input.phone,
    name: input.name ?? '',
    iat: now,
    exp: now + maxAgeSeconds,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signature = await sign(payload);
  return `${payload}.${signature}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<SessionClaims | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  const expected = await sign(payload);
  if (!safeEqual(expected, signature)) return null;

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
export async function createAdminSessionToken(
  username: string,
  maxAgeSeconds: number = ADMIN_SESSION_MAX_AGE_SECONDS
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const claims: AdminSessionClaims = {
    kind: 'admin',
    username,
    iat: now,
    exp: now + maxAgeSeconds,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signature = await sign(payload);
  return `${payload}.${signature}`;
}

export async function verifyAdminSessionToken(token: string | undefined | null): Promise<AdminSessionClaims | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  const expected = await sign(payload);
  if (!safeEqual(expected, signature)) return null;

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
