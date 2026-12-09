import { NextRequest, NextResponse } from 'next/server';
import { issueOtp, OTP_TTL_SECONDS } from '@/lib/auth/otp';
import { otpRequestSchema } from '@/lib/validation/auth';
import { sendSms, otpSmsMessage } from '@/lib/sms';

export const dynamic = 'force-dynamic';

/** Sends a one-time login code via SMS. Falls back to dev console logging. */
export async function POST(req: NextRequest) {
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

  const smsConfigured = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
  const devCode = smsConfigured ? undefined : result.code;

  return NextResponse.json({
    ok: true,
    phone: parsed.data.phone,
    expiresIn: OTP_TTL_SECONDS,
    smsSent: smsResult.success,
    smsError: smsConfigured && !smsResult.success ? smsResult.error : undefined,
    ...(devCode ? { devCode } : {}),
  });
}
