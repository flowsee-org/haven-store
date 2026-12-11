/**
 * Neon Auth (Managed Better Auth) server instance.
 *
 * Proxies browser auth calls to the branch's Managed Auth host and keeps a
 * signed, short-lived copy of the session in an httpOnly cookie.
 */
import { createNeonAuth } from '@neon/auth/next/server';

type AuthInstance = ReturnType<typeof createNeonAuth>;
type AuthHandlers = ReturnType<AuthInstance['handler']>;

let instance: AuthInstance | null = null;

/**
 * Handlers used while Neon Auth is not configured (no NEON_AUTH_BASE_URL /
 * NEON_AUTH_COOKIE_SECRET). They must exist without throwing so that `next
 * build` can import this module while collecting page data, and so the
 * storefront keeps working without the managed auth backend.
 */
function notConfiguredHandlers(): AuthHandlers {
  const unavailable = async (_request?: Request, _context?: unknown) =>
    new Response(
      JSON.stringify({
        error: 'Neon Auth is not configured. Set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET.',
      }),
      { status: 503, headers: { 'content-type': 'application/json' } },
    );
  // The stubs do not match the real handler signature exactly, so the cast
  // goes through `unknown` on purpose.
  return {
    GET: unavailable,
    POST: unavailable,
    PUT: unavailable,
    PATCH: unavailable,
    DELETE: unavailable,
  } as unknown as AuthHandlers;
}

export const auth = {
  handler(): AuthHandlers {
    const baseUrl = process.env.NEON_AUTH_BASE_URL;
    const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET;
    if (!baseUrl || !cookieSecret) return notConfiguredHandlers();
    if (!instance) {
      instance = createNeonAuth({ baseUrl, cookies: { secret: cookieSecret } });
    }
    return instance.handler();
  },
};
