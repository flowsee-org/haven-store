import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/** Lets the admin UI restore a session after a page reload. */
export async function GET(req: NextRequest) {
  const claims = await verifyAdminSessionToken(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  return NextResponse.json({
    authenticated: Boolean(claims),
    username: claims?.username ?? null,
  });
}
