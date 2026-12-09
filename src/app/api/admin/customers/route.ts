import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import {
  isPaidOrderStatus,
  orderStatusLabel,
  paymentMethodLabel,
} from '@/lib/admin/order-status';
import { formatDateTime } from '@/lib/admin/format';

export const dynamic = 'force-dynamic';

type CustomerRow = {
  phone: string;
  name: string;
  orderCount: number;
  paidOrderCount: number;
  totalSpent: number;
  lastOrderAt: Date;
  firstOrderAt: Date;
  lastStatusCode: string;
  lastStatusLabel: string;
  lastOrderNumber: string;
  lastAddress: string;
  lastPaymentMethod: string;
};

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
  const page = clampInt(params.get('page'), 1, 1, 10_000);
  const requestedPageSize = clampInt(params.get('pageSize'), 10, 1, 100);
  const pageSize = [10, 20, 50].includes(requestedPageSize) ? requestedPageSize : 10;

  try {
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        address: true,
        totalAmount: true,
        status: true,
        paymentMethod: true,
        createdAt: true,
      },
    });

    const byPhone = new Map<string, CustomerRow>();

    for (const order of orders) {
      const phone = order.customerPhone.trim();
      if (!phone) continue;
      const existing = byPhone.get(phone);
      const paid = isPaidOrderStatus(order.status);

      if (!existing) {
        byPhone.set(phone, {
          phone,
          name: order.customerName.trim() || phone,
          orderCount: 1,
          paidOrderCount: paid ? 1 : 0,
          totalSpent: paid ? order.totalAmount : 0,
          lastOrderAt: order.createdAt,
          firstOrderAt: order.createdAt,
          lastStatusCode: order.status,
          lastStatusLabel: orderStatusLabel(order.status),
          lastOrderNumber: order.orderNumber,
          lastAddress: order.address,
          lastPaymentMethod: paymentMethodLabel(order.paymentMethod),
        });
        continue;
      }

      existing.orderCount += 1;
      if (paid) {
        existing.paidOrderCount += 1;
        existing.totalSpent += order.totalAmount;
      }
      // Orders are sorted newest-first, so the first row is always the latest.
      existing.firstOrderAt = order.createdAt;
    }

    const allCustomers = [...byPhone.values()].sort(
      (a, b) => b.lastOrderAt.getTime() - a.lastOrderAt.getTime()
    );

    const normalizedQuery = q.toLowerCase();
    const filtered = normalizedQuery
      ? allCustomers.filter(
          (customer) =>
            customer.name.toLowerCase().includes(normalizedQuery) ||
            customer.phone.includes(normalizedQuery) ||
            customer.lastOrderNumber.toLowerCase().includes(normalizedQuery)
        )
      : allCustomers;

    const total = filtered.length;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, pageCount);
    const customers = filtered.slice((safePage - 1) * pageSize, safePage * pageSize).map((customer) => ({
      ...customer,
      lastOrderAt: customer.lastOrderAt.toISOString(),
      firstOrderAt: customer.firstOrderAt.toISOString(),
      lastOrderDate: formatDateTime(customer.lastOrderAt),
      firstOrderDate: formatDateTime(customer.firstOrderAt),
      averageOrder: customer.paidOrderCount
        ? Math.round(customer.totalSpent / customer.paidOrderCount)
        : 0,
    }));

    return NextResponse.json(
      {
        customers,
        total,
        page: safePage,
        pageSize,
        pageCount,
        summary: {
          totalCustomers: allCustomers.length,
          repeatCustomers: allCustomers.filter((customer) => customer.orderCount > 1).length,
          totalSpent: allCustomers.reduce((sum, customer) => sum + customer.totalSpent, 0),
          totalOrders: allCustomers.reduce((sum, customer) => sum + customer.orderCount, 0),
        },
      },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('Admin customers GET failed:', error);
    return NextResponse.json({ error: 'خطا در دریافت لیست مشتریان.' }, { status: 500 });
  }
}
