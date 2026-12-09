import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import {
  CANONICAL_ORDER_STATUSES,
  PAID_ORDER_STATUS_VALUES,
  isPaidOrderStatus,
  normalizeOrderStatus,
  orderStatusLabel,
  paymentMethodLabel,
  statusFilterValues,
} from '@/lib/admin/order-status';
import { formatDateTime } from '@/lib/admin/format';

export const dynamic = 'force-dynamic';

const PAGE_SIZES = [10, 20, 50];

function clampInt(value: string | null, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

export async function GET(request: NextRequest) {
  const authError = await requireAdminAuth(request);
  if (authError) return authError;

  const params = request.nextUrl.searchParams;
  const q = (params.get('q') ?? '').trim().slice(0, 100);
  const statusParam = (params.get('status') ?? 'ALL').trim();
  const paidOnly = params.get('paid') === 'true';
  const page = clampInt(params.get('page'), 1, 1, 10_000);
  const requestedPageSize = clampInt(params.get('pageSize'), 10, 1, 100);
  const pageSize = PAGE_SIZES.includes(requestedPageSize) ? requestedPageSize : 10;

  if (statusParam !== 'ALL' && !normalizeOrderStatus(statusParam)) {
    return NextResponse.json({ error: 'فیلتر وضعیت سفارش معتبر نیست.' }, { status: 400 });
  }

  const filters: Prisma.OrderWhereInput[] = [];

  if (q) {
    filters.push({
      OR: [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { customerPhone: { contains: q } },
        { items: { some: { title: { contains: q, mode: 'insensitive' } } } },
      ],
    });
  }

  if (statusParam !== 'ALL') {
    filters.push({ status: { in: statusFilterValues(statusParam) } });
  }

  if (paidOnly) {
    filters.push({ status: { in: [...PAID_ORDER_STATUS_VALUES] } });
  }

  const where: Prisma.OrderWhereInput = filters.length ? { AND: filters } : {};

  try {
    const [orders, total, statusGroups, aggregate, paidAggregate] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          orderNumber: true,
          customerName: true,
          customerPhone: true,
          totalAmount: true,
          status: true,
          paymentMethod: true,
          paidAt: true,
          createdAt: true,
          items: {
            select: {
              title: true,
              colorName: true,
              size: true,
              quantity: true,
              unitPrice: true,
            },
          },
        },
      }),
      prisma.order.count({ where }),
      prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.order.aggregate({ where, _sum: { totalAmount: true }, _count: { _all: true } }),
      prisma.order.aggregate({
        where: { AND: [where, { status: { in: [...PAID_ORDER_STATUS_VALUES] } }] },
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
    ]);

    const statusCounts = Object.fromEntries(
      CANONICAL_ORDER_STATUSES.map((status) => [status, 0])
    ) as Record<string, number>;

    for (const group of statusGroups) {
      const normalized = normalizeOrderStatus(group.status);
      if (normalized) {
        statusCounts[normalized] = (statusCounts[normalized] ?? 0) + group._count._all;
      }
    }

    const mappedOrders = orders.map((order) => {
      const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
      return {
        id: order.orderNumber,
        customer: order.customerName.trim() || order.customerPhone,
        phone: order.customerPhone,
        item: order.items[0]?.title ?? 'سفارش بدون قلم',
        itemCount,
        amount: order.totalAmount,
        status: orderStatusLabel(order.status),
        statusCode: order.status,
        paymentStatus: isPaidOrderStatus(order.status) ? 'PAID' : 'PENDING',
        paymentMethod: paymentMethodLabel(order.paymentMethod),
        paymentMethodCode: order.paymentMethod,
        paidAt: order.paidAt ? formatDateTime(order.paidAt) : null,
        date: formatDateTime(order.createdAt),
        createdAt: order.createdAt.toISOString(),
        items: order.items,
      };
    });

    return NextResponse.json(
      {
        orders: mappedOrders,
        total,
        page,
        pageSize,
        pageCount: Math.max(1, Math.ceil(total / pageSize)),
        statusCounts,
        summary: {
          count: aggregate._count._all,
          totalAmount: aggregate._sum.totalAmount ?? 0,
          paidCount: paidAggregate._count._all,
          paidAmount: paidAggregate._sum.totalAmount ?? 0,
        },
      },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('Admin orders GET failed:', error);
    return NextResponse.json({ error: 'خطا در دریافت لیست سفارش‌ها.' }, { status: 500 });
  }
}
