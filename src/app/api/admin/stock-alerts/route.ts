import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { serializeStockAlert } from '@/lib/admin/stock-alerts';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' };

/**
 * GET /api/admin/stock-alerts
 *
 * Lists every "notify me" request with its product, newest first. In preview
 * mode the browser's local list is the source of truth, so the response is
 * flagged with `preview: true`.
 */
export async function GET(req: NextRequest) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ alerts: [], preview: true }, { headers: NO_STORE });
  }

  try {
    const alerts = await prisma.stockAlert.findMany({
      orderBy: { createdAt: 'desc' },
      include: { product: { select: { slug: true, title: true } } },
    });
    return NextResponse.json(
      { alerts: alerts.map(serializeStockAlert) },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error('Admin stock alerts GET failed:', error);
    return NextResponse.json(
      { error: 'دریافت درخواست‌های خبرم کن انجام نشد.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
