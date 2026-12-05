import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import { products } from '@/lib/mock-products';

export const dynamic = 'force-dynamic';

const faNumber = new Intl.NumberFormat('fa-IR');

const PAID_STATUSES = [
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'در حال آماده‌سازی',
  'ارسال شده',
  'تحویل شده',
];

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'در انتظار پرداخت',
  PENDING_PAYMENT: 'در انتظار پرداخت',
  PAYMENT_FAILED: 'پرداخت ناموفق',
  PROCESSING: 'در حال آماده‌سازی',
  SHIPPED: 'ارسال شده',
  DELIVERED: 'تحویل شده',
  CANCELLED: 'لغو شده',
  REFUNDED: 'مرجوع شده',
};

type PaidOrderSummary = { totalAmount: number; createdAt: Date };
type PreviousPaidOrderSummary = { totalAmount: number };
type RecentOrderRecord = {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalAmount: number;
  status: string;
  createdAt: Date;
  items: Array<{ title: string }>;
};

export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    const previousStart = new Date(start);
    previousStart.setDate(previousStart.getDate() - 7);

    const [
      currentOrders,
      previousOrders,
      currentPaid,
      previousPaid,
      distinctCustomers,
      recentOrders,
      lowStock,
    ] = await Promise.all([
      prisma.order.count({ where: { createdAt: { gte: start } } }),
      prisma.order.count({ where: { createdAt: { gte: previousStart, lt: start } } }),
      prisma.order.findMany({
        where: { createdAt: { gte: start }, status: { in: PAID_STATUSES } },
        select: { totalAmount: true, createdAt: true },
      }),
      prisma.order.findMany({
        where: { createdAt: { gte: previousStart, lt: start }, status: { in: PAID_STATUSES } },
        select: { totalAmount: true },
      }),
      prisma.order.findMany({
        where: { createdAt: { gte: start } },
        distinct: ['customerPhone'],
        select: { customerPhone: true },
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
          createdAt: true,
          items: { take: 1, select: { title: true } },
        },
      }),
      prisma.productVariant.aggregate({
        where: { product: { isActive: true } },
        _sum: { stock: true },
        _count: { _all: true },
      }),
    ]);

    const revenue = currentPaid.reduce(
      (sum: number, order: PaidOrderSummary) => sum + order.totalAmount,
      0
    );
    const previousRevenue = previousPaid.reduce(
      (sum: number, order: PreviousPaidOrderSummary) => sum + order.totalAmount,
      0
    );
    const change = (current: number, previous: number): number | null =>
      previous === 0 ? null : Math.round(((current - previous) / previous) * 1000) / 10;

    const days = Array.from({ length: 7 }, (_, index: number) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const label = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'short' }).format(date);
      const dayRevenue = currentPaid
        .filter((order: PaidOrderSummary) => order.createdAt.toDateString() === date.toDateString())
        .reduce((sum: number, order: PaidOrderSummary) => sum + order.totalAmount, 0);
      return { label, revenue: dayRevenue };
    });

    return NextResponse.json(
      {
        source: 'database',
        updatedAt: now.toISOString(),
        stats: {
          revenue,
          revenueChange: change(revenue, previousRevenue),
          orders: currentOrders,
          ordersChange: change(currentOrders, previousOrders),
          averageOrder: currentPaid.length ? Math.round(revenue / currentPaid.length) : 0,
          newCustomers: distinctCustomers.length,
        },
        days,
        paymentMethods: [],
        recentOrders: recentOrders.map((order: RecentOrderRecord) => ({
          id: order.orderNumber,
          customer: order.customerName.trim() || order.customerPhone,
          item: order.items[0]?.title ?? 'سفارش بدون قلم',
          amount: order.totalAmount,
          status: ORDER_STATUS_LABELS[order.status] ?? order.status,
          paymentStatus: PAID_STATUSES.includes(order.status) ? 'PAID' : 'PENDING',
          date: new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
            dateStyle: 'short',
            timeStyle: 'short',
          }).format(order.createdAt),
        })),
        inventory: {
          variants: lowStock._count._all,
          availableUnits: lowStock._sum.stock ?? 0,
        },
        numberLocale: faNumber.resolvedOptions().locale,
      },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
    );
  } catch (error) {
    console.warn('Admin dashboard database unavailable, serving preview data:', error);
    const now = new Date();
    const sampleRevenues = [1850000, 2400000, 1950000, 3200000, 2850000, 4100000, 3650000];
    const days = Array.from({ length: 7 }, (_, index: number) => {
      const date = new Date(now);
      date.setDate(now.getDate() - (6 - index));
      const label = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'short' }).format(date);
      return { label, revenue: sampleRevenues[index] ?? 0 };
    });
    return NextResponse.json(
      {
        source: 'preview',
        updatedAt: now.toISOString(),
        stats: {
          revenue: 20000000,
          revenueChange: 14.5,
          orders: 18,
          ordersChange: 12.5,
          averageOrder: 1111000,
          newCustomers: 9,
        },
        days,
        paymentMethods: [
          { name: 'زرین‌پال', count: 12, amount: 13800000, percent: 67 },
          { name: 'به‌پرداخت ملت', count: 4, amount: 4200000, percent: 22 },
          { name: 'کیف پول', count: 2, amount: 2000000, percent: 11 },
        ],
        recentOrders: [
          { id: 'HVN-1405-108', customer: 'سارا محمدی', item: products[0]?.name ?? 'شلوار راحتی راه‌راه صورتی', amount: 1280000, status: 'ارسال شده', paymentStatus: 'PAID', date: '۱۴۰۵/۰۹/۱۲، ۱۴:۲۰' },
          { id: 'HVN-1405-107', customer: 'نیلوفر کریمی', item: products[1]?.name ?? 'شلوار چهارخانه زرد', amount: 1150000, status: 'در حال آماده‌سازی', paymentStatus: 'PAID', date: '۱۴۰۵/۰۹/۱۲، ۱۱:۰۵' },
          { id: 'HVN-1405-106', customer: 'مهسا رضایی', item: products[5]?.name ?? 'تیشرت آجری با گلدوزی کوچک', amount: 790000, status: 'تحویل شده', paymentStatus: 'PAID', date: '۱۴۰۵/۰۹/۱۱، ۱۸:۴۰' },
          { id: 'HVN-1405-105', customer: 'الناز حسینی', item: products[2]?.name ?? 'شلوار چهارخانه مشکی و سفید', amount: 1340000, status: 'در انتظار پرداخت', paymentStatus: 'PENDING', date: '۱۴۰۵/۰۹/۱۱، ۱۶:۱۵' },
          { id: 'HVN-1405-104', customer: 'پریسا احمدی', item: products[7]?.name ?? 'بلوز آزاد کرم', amount: 980000, status: 'ارسال شده', paymentStatus: 'PAID', date: '۱۴۰۵/۰۹/۱۰، ۱۳:۵۰' },
        ],
        inventory: { variants: products.length, availableUnits: products.length * 12 },
        numberLocale: faNumber.resolvedOptions().locale,
      },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
    );
  }
}
