import { NextRequest, NextResponse } from 'next/server';
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions, verifySessionToken } from '@/lib/auth/session';
import { profileSchema } from '@/lib/validation/auth';

export const dynamic = 'force-dynamic';

/** Validates and stores (in the signed session) the customer's display profile. */
export async function PUT(req: NextRequest) {
  const claims = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!claims) {
    return NextResponse.json({ error: 'برای ویرایش نمایه، اول وارد حساب شو.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات نمایه معتبر نیست. فیلدها را بررسی کن.' },
      { status: 400 }
    );
  }

  const response = NextResponse.json({ profile: parsed.data });
  response.cookies.set(
    SESSION_COOKIE,
    await createSessionToken({ phone: claims.phone, name: parsed.data.name }),
    sessionCookieOptions()
  );
  return response;
}
