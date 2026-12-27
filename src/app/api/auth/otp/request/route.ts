import { NextRequest, NextResponse } from 'next/server';
import { issueOtp, OTP_TTL_SECONDS } from '@/lib/auth/otp';
import { otpRequestSchema } from '@/lib/validation/auth';
import { sendSms, otpSmsMessage } from '@/lib/sms';

export const dynamic = 'force-dynamic';

/** Sends a one-time login code via SMS; development-only fallback is isolated from production. */
export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === 'production') {
    const sessionSecret = process.env.JWT_ACCESS_SECRET || process.env.SESSION_SECRET || '';
    const productionAuthReady = Boolean(
      process.env.DATABASE_URL &&
      sessionSecret.length >= 32 &&
      process.env.OTP_HASH_SECRET &&
      process.env.OTP_HASH_SECRET.length >= 32 &&
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_PHONE_NUMBER
    );
    if (!productionAuthReady) {
      return NextResponse.json(
        { error: 'ورود پیامکی فعلاً برای این فروشگاه پیکربندی نشده است.' },
        { status: 503 }
      );
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const parsed = otpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'شماره موبایل معتبر نیست.' },
      { status: 400 }
    );
  }

  const result = await issueOtp(parsed.data.phone);
  if (!result.ok) {
    return NextResponse.json(
      { error: 'کد قبلاً ارسال شده. چند ثانیه صبر کن و دوباره تلاش کن.' },
      { status: 429 }
    );
  }

  // Send SMS with the OTP code
  const smsResult = await sendSms({
    to: parsed.data.phone,
    message: otpSmsMessage({ code: result.code, phone: parsed.data.phone }),
  });

  if (!smsResult.success) {
    return NextResponse.json(
      { error: 'ارسال پیامک انجام نشد. کمی بعد دوباره تلاش کن.' },
      { status: process.env.NODE_ENV === 'production' ? 503 : 502 }
    );
  }

  const smsConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER
  );
  const devCode = process.env.NODE_ENV !== 'production' && !smsConfigured
    ? (smsResult.devCode ?? result.code)
    : undefined;

  return NextResponse.json({
    ok: true,
    phone: parsed.data.phone,
    expiresIn: OTP_TTL_SECONDS,
    smsSent: smsConfigured && smsResult.success,
    ...(devCode ? { devCode } : {}),
  });
}
