import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminCredentials } from '@/lib/auth/admin-credentials';
import { ADMIN_SESSION_COOKIE, adminSessionCookieOptions, createAdminSessionToken } from '@/lib/auth/session';
import { adminLoginSchema } from '@/lib/validation/auth';
import { checkRateLimitAsync, recordFailedAttempt, clearRateLimit } from '@/lib/auth/rate-limit';
import { toPersianDigits } from '@/lib/iranian/currency';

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

  const rateLimit = await checkRateLimitAsync(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: `بیش از حد تلاش کرده‌ای. ${toPersianDigits(String(rateLimit.retryAfter))} ثانیه دیگر دوباره تلاش کن.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'ورود انجام نشد. صفحه را تازه کن و دوباره تلاش کن.' }, { status: 400 });
  }

  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات ورود کامل نیست. نام کاربری و رمز عبورت را کامل کن.' },
      { status: 400 }
    );
  }

  if (!(await verifyAdminCredentials(parsed.data.username, parsed.data.password))) {
    await recordFailedAttempt(clientIp);
    return NextResponse.json(
      { error: 'نام کاربری یا رمز عبورت اشتباه است. دوباره بررسی کن.' },
      { status: 401 }
    );
  }

  // Successful login clears any prior rate limit for this IP
  await clearRateLimit(clientIp);

  const response = NextResponse.json({ ok: true, username: parsed.data.username.trim() });
  response.cookies.set(
    ADMIN_SESSION_COOKIE,
    await createAdminSessionToken(parsed.data.username.trim()),
    adminSessionCookieOptions()
  );
  return response;
}
