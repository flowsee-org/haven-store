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
export async function requireAdminAuth(request: NextRequest): Promise<NextResponse | null> {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (token && (await verifyAdminSessionToken(token))) {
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
