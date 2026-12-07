import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminCredentials } from '@/lib/auth/admin-credentials';
import { ADMIN_SESSION_COOKIE, adminSessionCookieOptions, createAdminSessionToken } from '@/lib/auth/session';
import { adminLoginSchema } from '@/lib/validation/auth';

export const dynamic = 'force-dynamic';

/** Exchanges admin username/password for a signed httpOnly session cookie. */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات ورود نامعتبر است.' },
      { status: 400 }
    );
  }

  if (!verifyAdminCredentials(parsed.data.username, parsed.data.password)) {
    return NextResponse.json(
      { error: 'نام کاربری یا رمز عبور اشتباه است.' },
      { status: 401 }
    );
  }

  const response = NextResponse.json({ ok: true, username: parsed.data.username.trim() });
  response.cookies.set(
    ADMIN_SESSION_COOKIE,
    createAdminSessionToken(parsed.data.username.trim()),
    adminSessionCookieOptions()
  );
  return response;
}
