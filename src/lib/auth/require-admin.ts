import { NextRequest, NextResponse } from 'next/server';
import { extractAdminToken, isAdminTokenValid } from './admin-token';

/**
 * Enforces ADMIN_DASHBOARD_TOKEN authentication on admin API routes.
 * Returns a 503 or 401 NextResponse when unauthorized, or null when valid.
 */
export function requireAdminAuth(request: NextRequest): NextResponse | null {
  const expected = process.env.ADMIN_DASHBOARD_TOKEN;
  if (!expected) {
    return NextResponse.json(
      { error: 'برای دسترسی امن، ADMIN_DASHBOARD_TOKEN را در تنظیمات سرور تعریف کنید.' },
      { status: 503 }
    );
  }

  const provided = extractAdminToken(request.headers);
  if (!isAdminTokenValid(provided, expected)) {
    return NextResponse.json({ error: 'کلید دسترسی معتبر نیست.' }, { status: 401 });
  }

  return null;
}
