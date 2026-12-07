import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminCredentials } from '@/lib/auth/admin-credentials';
import { ADMIN_SESSION_COOKIE, adminSessionCookieOptions, createAdminSessionToken } from '@/lib/auth/session';
import { adminLoginSchema } from '@/lib/validation/auth';
import { checkRateLimit, recordFailedAttempt } from '@/lib/auth/rate-limit';

export const dynamic = 'force-dynamic';

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

/** Exchanges admin username/password for a signed httpOnly session cookie. */
export async function POST(req: NextRequest) {
  const clientIp = getClientIp(req);

  const rateLimit = checkRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: `بیش از حد تلاش किए است. لطفاً ${rateLimit.retryAfter} ثانیه دیگر امتحان کنید.` },
      { status: 429 }
    );
  }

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
    recordFailedAttempt(clientIp);
    return NextResponse.json(
      { error: 'نام کاربری یا رمز عبور اشتباه است.' },
      { status: 401 }
    );
  }

  // Successful login clears any prior rate limit for this IP
  const { clearRateLimit } = await import('@/lib/auth/rate-limit');
  clearRateLimit(clientIp);

  const response = NextResponse.json({ ok: true, username: parsed.data.username.trim() });
  response.cookies.set(
    ADMIN_SESSION_COOKIE,
    createAdminSessionToken(parsed.data.username.trim()),
    adminSessionCookieOptions()
  );
  return response;
}
