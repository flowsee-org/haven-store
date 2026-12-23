import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { cancelExpiredOrders } from '@/lib/orders/expire';

/**
 * Warm-up endpoint to keep Vercel functions warm.
 * Called by Vercel cron every 5 minutes to prevent cold starts.
 *
 * It also releases stock reserved by card-to-card orders whose payment
 * deadline has passed, so abandoned checkouts never hold inventory.
 */
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    let cancelledOrders: string[] = [];

    if (isDatabaseConfigured()) {
      // Warm up database connection
      await prisma.$queryRaw`SELECT 1`;

      // Release stock held by unpaid, expired card-to-card orders
      cancelledOrders = await cancelExpiredOrders().catch((error) => {
        console.error('Expired order cleanup failed:', error);
        return [] as string[];
      });
    }

    // Warm up critical API endpoints
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://havenwear.ir';
    const endpoints = [
      '/api/health',
      '/api/products',
      '/api/categories',
    ];

    // Fire and forget warm-up requests
    endpoints.forEach((endpoint) => {
      fetch(`${baseUrl}${endpoint}`, {
        method: 'GET',
        headers: { 'x-warmup': 'true' }
      }).catch(() => {}); // Fire and forget
    });

    return NextResponse.json({
      status: 'warmed',
      cancelledOrders: cancelledOrders.length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Warmup failed:', error);
    return NextResponse.json({
      status: 'error',
      error: String(error),
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
