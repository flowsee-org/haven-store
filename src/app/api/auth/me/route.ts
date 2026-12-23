import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifySessionToken,
} from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/** Returns the currently signed-in customer, or 401. Refreshes the cookie so active shoppers stay signed in. */
export async function GET(req: NextRequest) {
  const claims = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!claims) {
    return NextResponse.json({ error: 'وارد نشدهاید.' }, { status: 401 });
  }

  const user = { phone: claims.phone, name: claims.name };
  const response = NextResponse.json({ user });
  response.cookies.set(
    SESSION_COOKIE,
    await createSessionToken(user),
    sessionCookieOptions()
  );
  return response;
}
