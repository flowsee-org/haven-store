/**
 * Neon Auth (Managed Better Auth) server instance.
 *
 * Proxies browser auth calls to the branch's Managed Auth host and keeps a
 * signed, short-lived copy of the session in an httpOnly cookie.
 */
import { createNeonAuth } from '@neon/auth/next/server';

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
});
