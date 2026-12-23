import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Which sign-in methods this deployment can complete.
 *
 * Phone OTP always works (it keeps an in-memory store when no database is
 * configured). Email and password sign-up goes through the managed Neon Auth
 * backend, so it is only offered when that backend is configured.
 */
export async function GET() {
  const email = Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET);
  return NextResponse.json({ phone: true, email });
}
