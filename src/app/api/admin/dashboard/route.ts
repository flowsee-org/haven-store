import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import { products } from '@/lib/mock-products';
import {
  CANONICAL_ORDER_STATUSES,
  PAID_ORDER_STATUS_VALUES,
  getDashboardRange,
  normalizeOrderStatus,
  orderStatusLabel,
  parseRangeDays,
  paymentMethodLabel,
  rangeLabel,
  tehranDayKey,
} from '@/lib/admin/order-status';
import { formatDateTime } from '@/lib/admin/format';

export const dynamic = 'force-dynamic';

type PaidOrderRow = {
  totalAmount: number;
  createdAt: Date;
  paymentMethod: string | null;
};

type RecentOrderRow = {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalAmount: number;
  status: string;
  paymentMethod: string | null;
  createdAt: Date;
  items: Array<{ title: string; quantity: number }>;
};

export async function GET(request: NextRequest) {
  const authError = await requireAdminAuth(request);
  if (authError) return authError;

  const rangeDays = parseRangeDays(request.nextUrl.searchParams.get('range'));
  const now = new Date();
  const range = getDashboardRange(now, rangeDays);

  try {
    const [
      currentOrders,
      previousOrders,
      currentPaid,
      previousPaid,
      customerFirstOrders,
      recentOrders,
      inventory,
      lowStockCount,
      statusGroups,
    ] = await Promise.all([
      prisma.order.count({ where: { createdAt: { gte: range.start } } }),
      prisma.order.count({
        where: { createdAt: { gte: range.previousStart, lt: range.start } },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: range.start },
          status: { in: [...PAID_ORDER_STATUS_VALUES] },
        },
        select: { totalAmount: true, createdAt: true, paymentMethod: true },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: range.previousStart, lt: range.start },
          status: { in: [...PAID_ORDER_STATUS_VALUES] },
        },
        select: { totalAmount: true, createdAt: true, paymentMethod: true },
      }),
      prisma.order.groupBy({
        by: ['customerPhone'],
        _min: { createdAt: true },
      }),
      prisma.order.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        select: {
          orderNumber: true,
          customerName: true,
          customerPhone: true,
          totalAmount: true,
          status: true,
          paymentMethod: true,
          createdAt: true,
          items: { select: { title: true, quantity: true } },
        },
      }),
      prisma.productVariant.aggregate({
        where: { product: { isActive: true } },
        _sum: { stock: true },
        _count: { _all: true },
      }),
      prisma.productVariant.count({
        where: { product: { isActive: true }, stock: { lte: 5 } },
      }),
      prisma.order.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
    ]);

    const revenue = currentPaid.reduce(
      (sum: number, order: PaidOrderRow) => sum + order.totalAmount,
      0
    );
    const previousRevenue = previousPaid.reduce(
      (sum: number, order: PaidOrderRow) => sum + order.totalAmount,
      0
    );
    const change = (current: number, previous: number): number | null =>
      previous === 0 ? null : Math.round(((current - previous) / previous) * 1000) / 10;

    const revenueByDay = new Map<string, number>(range.dayKeys.map((key) => [key, 0]));
    for (const order of currentPaid) {
      const key = tehranDayKey(order.createdAt);
      if (revenueByDay.has(key)) {
        revenueByDay.set(key, (revenueByDay.get(key) ?? 0) + order.totalAmount);
      }
    }
    const days = range.dayKeys.map((key, index) => ({
      key,
      label: range.labels[index],
      revenue: revenueByDay.get(key) ?? 0,
    }));

    const paymentBuckets = new Map<string, { name: string; count: number; amount: number }>();
    for (const order of currentPaid) {
      const key = order.paymentMethod || 'CARD_TO_CARD';
      const bucket = paymentBuckets.get(key) ?? {
        name: paymentMethodLabel(key),
        count: 0,
        amount: 0,
      };
      bucket.count += 1;
      bucket.amount += order.totalAmount;
      paymentBuckets.set(key, bucket);
    }
    const paymentMethods = [...paymentBuckets.entries()]
      .map(([key, bucket]) => ({
        key,
        name: bucket.name,
        count: bucket.count,
        amount: bucket.amount,
        percent: revenue > 0 ? Math.round((bucket.amount / revenue) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const statusCounts = Object.fromEntries(
      CANONICAL_ORDER_STATUSES.map((status) => [status, 0])
    ) as Record<string, number>;

    for (const group of statusGroups) {
      const normalized = normalizeOrderStatus(group.status);
      if (normalized) {
        statusCounts[normalized] = (statusCounts[normalized] ?? 0) + group._count._all;
      }
    }

    const newCustomers = customerFirstOrders.filter(
      (customer) => customer._min.createdAt && customer._min.createdAt >= range.start
    ).length;

    return NextResponse.json(
      {
        source: 'database',
        updatedAt: now.toISOString(),
        rangeDays,
        rangeLabel: rangeLabel(rangeDays),
        stats: {
          revenue,
          revenueChange: change(revenue, previousRevenue),
          orders: currentOrders,
          ordersChange: change(currentOrders, previousOrders),
          averageOrder: currentPaid.length ? Math.round(revenue / currentPaid.length) : 0,
          newCustomers,
          paidOrders: currentPaid.length,
          pendingOrders: statusCounts.PENDING_PAYMENT ?? 0,
        },
        days,
        paymentMethods,
        recentOrders: (recentOrders as RecentOrderRow[]).map((order) => ({
          id: order.orderNumber,
          customer: order.customerName.trim() || order.customerPhone,
          phone: order.customerPhone,
          item: order.items[0]?.title ?? 'سفارش بدون قلم',
          itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
          amount: order.totalAmount,
          status: orderStatusLabel(order.status),
          statusCode: order.status,
          paymentStatus: PAID_ORDER_STATUS_VALUES.includes(order.status) ? 'PAID' : 'PENDING',
          paymentMethod: paymentMethodLabel(order.paymentMethod),
          date: formatDateTime(order.createdAt),
        })),
        inventory: {
          variants: inventory._count._all,
          availableUnits: inventory._sum.stock ?? 0,
          lowStockCount,
        },
        statusCounts,
      },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
    );
  } catch (error) {
    console.warn('Admin dashboard database unavailable, serving preview data:', error);

    const sampleRevenues = range.dayKeys.map((_, index) =>
      Math.round((1_450_000 + ((index * 37) % 9) * 190_000) * (1 + Math.sin(index / 2.7) * 0.16))
    );
    const previewRevenue = sampleRevenues.reduce((sum, value) => sum + value, 0);
    const previewOrders = rangeDays * 3;

    return NextResponse.json(
      {
        source: 'preview',
        updatedAt: now.toISOString(),
        rangeDays,
        rangeLabel: rangeLabel(rangeDays),
        stats: {
          revenue: previewRevenue,
          revenueChange: 14.5,
          orders: previewOrders,
          ordersChange: 12.5,
          averageOrder: Math.round(previewRevenue / previewOrders),
          newCustomers: Math.max(1, Math.round(rangeDays / 2)),
          paidOrders: previewOrders - 2,
          pendingOrders: 2,
        },
        days: range.dayKeys.map((key, index) => ({
          key,
          label: range.labels[index],
          revenue: sampleRevenues[index] ?? 0,
        })),
        paymentMethods: [
          {
            key: 'CARD_TO_CARD',
            name: 'کارت به کارت',
            count: Math.max(1, previewOrders - 6),
            amount: Math.round(previewRevenue * 0.72),
            percent: 72,
          },
          {
            key: 'ONLINE_GATEWAY',
            name: 'درگاه آنلاین',
            count: 4,
            amount: Math.round(previewRevenue * 0.2),
            percent: 20,
          },
          {
            key: 'WALLET',
            name: 'کیف پول',
            count: 2,
            amount: Math.round(previewRevenue * 0.08),
            percent: 8,
          },
        ],
        recentOrders: [
          {
            id: 'HVN-1405-108',
            customer: 'سارا محمدی',
            phone: '09120000000',
            item: products[0]?.name ?? 'شلوار راحتی راه‌راه صورتی',
            itemCount: 1,
            amount: 1280000,
            status: 'ارسال شده',
            statusCode: 'SHIPPED',
            paymentStatus: 'PAID',
            paymentMethod: 'کارت به کارت',
            date: '۱۴۰۵/۰۹/۱۲، ۱۴:۲۰',
          },
          {
            id: 'HVN-1405-107',
            customer: 'نیلوفر کریمی',
            phone: '09120000001',
            item: products[1]?.name ?? 'شلوار چهارخانه زرد',
            itemCount: 1,
            amount: 1150000,
            status: 'در حال آماده‌سازی',
            statusCode: 'PROCESSING',
            paymentStatus: 'PAID',
            paymentMethod: 'کارت به کارت',
            date: '۱۴۰۵/۰۹/۱۲، ۱۱:۰۵',
          },
          {
            id: 'HVN-1405-106',
            customer: 'مهسا رضایی',
            phone: '09120000002',
            item: products[5]?.name ?? 'تیشرت آجری با گلدوزی کوچک',
            itemCount: 2,
            amount: 790000,
            status: 'تحویل شده',
            statusCode: 'DELIVERED',
            paymentStatus: 'PAID',
            paymentMethod: 'درگاه آنلاین',
            date: '۱۴۰۵/۰۹/۱۱، ۱۸:۴۰',
          },
        ],
        inventory: {
          variants: products.length,
          availableUnits: products.length * 12,
          lowStockCount: 2,
        },
        statusCounts: {
          PENDING_PAYMENT: 2,
          PAYMENT_FAILED: 0,
          PAID: 0,
          PROCESSING: 4,
          SHIPPED: 3,
          DELIVERED: 6,
          CANCELLED: 1,
          REFUNDED: 0,
        },
      },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
    );
  }
}
