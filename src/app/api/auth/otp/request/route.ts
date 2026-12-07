import { NextRequest, NextResponse } from 'next/server';
import { issueOtp, OTP_TTL_SECONDS } from '@/lib/auth/otp';
import { otpRequestSchema } from '@/lib/validation/auth';

export const dynamic = 'force-dynamic';

/** Sends (or, in preview mode, returns) a one-time login code. */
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

  const result = issueOtp(parsed.data.phone);
  if (!result.ok) {
    return NextResponse.json(
      { error: 'کد قبلاً ارسال شده است. لطفاً چند ثانیه صبر کنید.' },
      { status: 429 }
    );
  }

  // No SMS gateway is configured: the code is shown in the UI for preview mode.
  const preview = !process.env.SMS_DEFAULT_PROVIDER;
  return NextResponse.json({
    ok: true,
    phone: parsed.data.phone,
    expiresIn: OTP_TTL_SECONDS,
    preview,
    ...(preview ? { devCode: result.code } : {}),
  });
}
