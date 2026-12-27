import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const sessionSecret = process.env.JWT_ACCESS_SECRET || process.env.SESSION_SECRET || '';
  const checks = {
    database: Boolean(process.env.DATABASE_URL),
    sessionSecret: sessionSecret.length >= 32,
    otpHashSecret: Boolean(process.env.OTP_HASH_SECRET && process.env.OTP_HASH_SECRET.length >= 32),
    adminCredentials: Boolean(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD_HASH),
    smsProvider: Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_PHONE_NUMBER
    ),
  };
  const ready = process.env.NODE_ENV !== 'production' || Object.values(checks).every(Boolean);

  return NextResponse.json(
    {
      ok: ready,
      status: ready ? 'healthy' : 'not_ready',
      timestamp: new Date().toISOString(),
      dbConfigured: checks.database,
      checks,
    },
    {
      status: ready ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  );
}
