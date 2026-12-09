import { NextRequest, NextResponse } from 'next/server';
import { verifyOtp, type OtpFailureReason } from '@/lib/auth/otp';
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from '@/lib/auth/session';
import { otpVerifySchema } from '@/lib/validation/auth';

export const dynamic = 'force-dynamic';

const failureMessages: Record<OtpFailureReason, string> = {
  NOT_FOUND: 'لطفاً ابتدا کد تأیید را درخواست کنید.',
  COOLDOWN: 'لطفاً چند ثانیه صبر کنید.',
  EXPIRED: 'کد تأیید منقضی شده است. دوباره درخواست بدهید.',
  CONSUMED: 'این کد قبلاً استفاده شده است.',
  INVALID: 'کد تأیید اشتباه است.',
  TOO_MANY_ATTEMPTS: 'تعداد تلاش‌ها زیاد است. دوباره درخواست بدهید.',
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
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات تأیید نامعتبر است.' },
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
