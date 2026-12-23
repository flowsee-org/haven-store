import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function envToman(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : fallback;
}

/**
 * Public checkout settings the cart reads so the amount it shows is exactly
 * the amount the order endpoint charges (shipping fee, free-shipping threshold).
 */
export function GET() {
  return NextResponse.json({
    shippingFeeToman: envToman(process.env.DEFAULT_SHIPPING_FEE_TOMAN, 50000),
    freeShippingThresholdToman: envToman(process.env.FREE_SHIPPING_THRESHOLD_TOMAN, 0),
    vatPercent: 10,
  });
}
