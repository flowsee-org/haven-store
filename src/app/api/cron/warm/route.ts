import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * Warm-up endpoint to keep Vercel functions warm.
 * Called by Vercel cron every 5 minutes to prevent cold starts.
 */
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    // Warm up database connection
    await prisma.$queryRaw`SELECT 1`;
    
    // Warm up critical API endpoints
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://havenwear.ir';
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