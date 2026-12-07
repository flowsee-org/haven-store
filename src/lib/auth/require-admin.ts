import { NextRequest, NextResponse } from 'next/server';
import { extractAdminToken, isAdminTokenValid } from './admin-token';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from './session';

/**
 * Enforces admin authentication on admin API routes.
 *
 * Accepts either the signed admin session cookie issued by /api/admin/login
 * or the legacy ADMIN_DASHBOARD_TOKEN header (Bearer / x-admin-token).
 * Returns a 401 NextResponse when unauthorized, or null when valid.
 */
export function requireAdminAuth(request: NextRequest): NextResponse | null {
  if (verifyAdminSessionToken(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)) {
    return null;
  }

  const expected = process.env.ADMIN_DASHBOARD_TOKEN;
  if (expected && isAdminTokenValid(extractAdminToken(request.headers), expected)) {
    return null;
  }

  return NextResponse.json(
    { error: 'دسترسی مدیریتی معتبر نیست. لطفاً با نام کاربری و رمز عبور وارد شوید.' },
    { status: 401 }
  );
}
