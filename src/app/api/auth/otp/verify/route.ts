import { NextRequest, NextResponse } from 'next/server';
import { verifyOtp, type OtpFailureReason } from '@/lib/auth/otp';
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from '@/lib/auth/session';
import { otpVerifySchema } from '@/lib/validation/auth';

export const dynamic = 'force-dynamic';

const failureMessages: Record<OtpFailureReason, string> = {
  NOT_FOUND: 'اول کد تأیید را بگیر، بعد واردش کن.',
  COOLDOWN: 'چند ثانیه صبر کن و دوباره تلاش کن.',
  EXPIRED: 'کد تأیید منقضی شد. یک کد تازه بگیر.',
  CONSUMED: 'این کد قبلاً استفاده شده. یک کد تازه بگیر.',
  INVALID: 'کد تأیید درست نیست. دوباره بررسی کن.',
  TOO_MANY_ATTEMPTS: 'تلاش‌های زیاد شد. یک کد تازه بگیر.',
};

/** Verifies the code and issues an httpOnly session cookie. */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const parsed = otpVerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات تأیید معتبر نیست. کد را دوباره بررسی کن.' },
      { status: 400 }
    );
  }

  const result = await verifyOtp(parsed.data.phone, parsed.data.code);
  if (!result.ok) {
    return NextResponse.json({ error: failureMessages[result.reason] }, { status: 400 });
  }

  const token = await createSessionToken({ phone: parsed.data.phone });
  const response = NextResponse.json({
    user: { phone: parsed.data.phone, name: '' },
  });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return response;
}
