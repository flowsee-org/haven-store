import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/** Returns the currently signed-in customer, or 401. */
export async function GET(req: NextRequest) {
  const claims = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!claims) {
    return NextResponse.json({ error: 'وارد نشدهاید.' }, { status: 401 });
  }

  return NextResponse.json({
    user: { phone: claims.phone, name: claims.name },
  });
}
