import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { products } from '@/lib/mock-products';

export const dynamic = 'force-dynamic';

function isAuthorized(request: NextRequest) {
  const expected = process.env.ADMIN_DASHBOARD_TOKEN;
  const provided = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!expected || !provided) return false;
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);
  return expectedBuffer.length === providedBuffer.length && timingSafeEqual(expectedBuffer, providedBuffer);
}

const toNumber = (value: bigint | number | null | undefined) => Number(value ?? 0);
const faNumber = new Intl.NumberFormat('fa-IR');

export async function GET(request: NextRequest) {
  if (!process.env.ADMIN_DASHBOARD_TOKEN) {
    return NextResponse.json({ error: 'برای دسترسی امن، ADMIN_DASHBOARD_TOKEN را در تنظیمات سرور تعریف کنید.' }, { status: 503 });
  }
  if (!isAuthorized(request)) return NextResponse.json({ error: 'کلید دسترسی معتبر نیست.' }, { status: 401 });

  try {
    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    const previousStart = new Date(start);
    previousStart.setDate(previousStart.getDate() - 7);
    const [currentOrders, previousOrders, currentPaid, previousPaid, newCustomers, recentOrders, paymentMethods, lowStock] = await Promise.all([
      prisma.order.count({ where: { createdAt: { gte: start } } }),
      prisma.order.count({ where: { createdAt: { gte: previousStart, lt: start } } }),
      prisma.order.findMany({ where: { paymentStatus: 'PAID', paidAt: { gte: start } }, select: { finalPayableToman: true, paidAt: true } }),
      prisma.order.findMany({ where: { paymentStatus: 'PAID', paidAt: { gte: previousStart, lt: start } }, select: { finalPayableToman: true } }),
      prisma.user.count({ where: { createdAt: { gte: start }, deletedAt: null } }),
      prisma.order.findMany({ take: 6, orderBy: { createdAt: 'desc' }, select: { orderNumber: true, status: true, paymentStatus: true, finalPayableToman: true, createdAt: true, user: { select: { firstName: true, lastName: true, phoneNumber: true } }, items: { take: 1, select: { titleSnapshotFa: true } } } }),
      prisma.paymentTransaction.groupBy({ by: ['gateway'], where: { status: 'VERIFIED_SUCCESS', createdAt: { gte: start } }, _count: { _all: true }, _sum: { amountToman: true } }),
      prisma.productVariant.aggregate({ where: { isActive: true, product: { status: 'PUBLISHED', deletedAt: null } }, _sum: { stockQuantity: true }, _count: { _all: true } }),
    ]);

    const revenue = currentPaid.reduce((sum, order) => sum + toNumber(order.finalPayableToman), 0);
    const previousRevenue = previousPaid.reduce((sum, order) => sum + toNumber(order.finalPayableToman), 0);
    const change = (current: number, previous: number) => previous === 0 ? null : Math.round(((current - previous) / previous) * 1000) / 10;
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const label = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'short' }).format(date);
      const dayRevenue = currentPaid.filter((order) => order.paidAt && order.paidAt.toDateString() === date.toDateString()).reduce((sum, order) => sum + toNumber(order.finalPayableToman), 0);
      return { label, revenue: dayRevenue };
    });
    const totalTransactions = paymentMethods.reduce((sum, item) => sum + item._count._all, 0);
    const orderStatus: Record<string, string> = { PENDING_PAYMENT: 'در انتظار پرداخت', PAYMENT_FAILED: 'پرداخت ناموفق', PROCESSING: 'در حال آماده‌سازی', SHIPPED: 'ارسال شده', DELIVERED: 'تحویل شده', CANCELLED: 'لغو شده', REFUNDED: 'مرجوع شده' };
    const paymentNames: Record<string, string> = { ZARINPAL: 'زرین‌پال', SADAD: 'سداد', MELLAT_BEHPARDAKHT: 'به‌پرداخت ملت', SAMAN_SEP: 'سامان', PARSIAN: 'پارسیان', WALLET: 'کیف پول' };

    return NextResponse.json({
      source: 'database',
      updatedAt: now.toISOString(),
      stats: {
        revenue, revenueChange: change(revenue, previousRevenue),
        orders: currentOrders, ordersChange: change(currentOrders, previousOrders),
        averageOrder: currentPaid.length ? Math.round(revenue / currentPaid.length) : 0,
        newCustomers,
      },
      days,
      paymentMethods: paymentMethods.map((item) => ({ name: paymentNames[item.gateway] ?? item.gateway, count: item._count._all, amount: toNumber(item._sum.amountToman), percent: totalTransactions ? Math.round(item._count._all / totalTransactions * 100) : 0 })),
      recentOrders: recentOrders.map((order) => ({ id: order.orderNumber, customer: [order.user.firstName, order.user.lastName].filter(Boolean).join(' ') || order.user.phoneNumber, item: order.items[0]?.titleSnapshotFa ?? 'سفارش بدون قلم', amount: toNumber(order.finalPayableToman), status: orderStatus[order.status] ?? order.status, paymentStatus: order.paymentStatus, date: new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'short', timeStyle: 'short' }).format(order.createdAt) })),
      inventory: { variants: lowStock._count._all || products.length, availableUnits: lowStock._sum.stockQuantity ?? 0 },
      numberLocale: faNumber.resolvedOptions().locale,
    }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  } catch (error) {
    console.warn('Admin dashboard database unavailable, serving preview data:', error);
    const now = new Date();
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now);
      date.setDate(now.getDate() - (6 - index));
      const label = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'short' }).format(date);
      const sampleRevenues = [1850000, 2400000, 1950000, 3200000, 2850000, 4100000, 3650000];
      return { label, revenue: sampleRevenues[index] ?? 0 };
    });
    return NextResponse.json({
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
    }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  }
}
