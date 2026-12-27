import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import { parseOrderFilters } from '@/lib/admin/order-filters';
import { formatDateTime } from '@/lib/admin/format';
import { orderStatusLabel, paymentMethodLabel } from '@/lib/admin/order-status';

export const dynamic = 'force-dynamic';

const CSV_HEADERS = [
  'نام مشتری',
  'شماره تماس',
  'مبلغ (تومان)',
  'وضعیت',
  'روش پرداخت',
  'کد رهگیری',
  'تاریخ',
  'اقلام',
] as const;

/** Quotes one text field so commas, quotes and newlines survive Excel's CSV import. */
function csvText(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function csvAmount(value: number): string {
  return Number.isFinite(value) ? String(Math.trunc(value)) : '0';
}

function formatOrderItems(
  items: Array<{
    title: string;
    colorName: string;
    size: string;
    quantity: number;
  }>
): string {
  return items
    .map(
      (item) =>
        `${item.title} (${item.colorName}، سایز ${item.size}) × ${item.quantity}`
    )
    .join(' | ');
}

export async function GET(request: NextRequest) {
  const authError = await requireAdminAuth(request);
  if (authError) return authError;

  const parsedFilters = parseOrderFilters(request.nextUrl.searchParams);
  if (!parsedFilters.ok) {
    return NextResponse.json({ error: parsedFilters.error }, { status: 400 });
  }

  try {
    const orders = await prisma.order.findMany({
      where: parsedFilters.filters.where,
      orderBy: { createdAt: 'desc' },
      select: {
        customerName: true,
        customerPhone: true,
        totalAmount: true,
        status: true,
        paymentMethod: true,
        trackingNumber: true,
        createdAt: true,
        items: {
          select: {
            title: true,
            colorName: true,
            size: true,
            quantity: true,
          },
        },
      },
    });

    const rows = orders.map((order) => [
      csvText(order.customerName.trim() || order.customerPhone),
      csvText(order.customerPhone),
      csvAmount(order.totalAmount),
      csvText(orderStatusLabel(order.status)),
      csvText(paymentMethodLabel(order.paymentMethod)),
      csvText(order.trackingNumber ?? ''),
      csvText(formatDateTime(order.createdAt)),
      csvText(formatOrderItems(order.items)),
    ]);

    const csv = `\uFEFF${[CSV_HEADERS.map(csvText).join(','), ...rows.map((row) => row.join(','))].join('\r\n')}\r\n`;
    const dateStamp = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tehran',
    }).format(new Date());

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="haven-orders-${dateStamp}.csv"`,
        'Cache-Control': 'private, no-store, max-age=0',
      },
    });
  } catch (error) {
    console.error('Admin orders CSV export failed:', error);
    return NextResponse.json(
      { error: 'خروجی گرفتن از سفارش‌ها انجام نشد. دوباره تلاش کن.' },
      { status: 500 }
    );
  }
}
