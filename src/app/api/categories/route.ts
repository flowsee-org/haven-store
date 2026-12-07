import { NextResponse } from 'next/server';
import { getCategories } from '@/lib/storefront';

export const dynamic = 'force-dynamic';

/**
 * Public category catalogue. Backed by the managed Category taxonomy, with a
 * preview fallback so the storefront still renders before a DB seed.
 */
export async function GET() {
  try {
    const categories = await getCategories();
    return NextResponse.json(
      { categories, count: categories.length },
      { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' } }
    );
  } catch (error) {
    console.error('Public categories GET failed:', error);
    return NextResponse.json(
      { error: 'خطا در دریافت دسته‌بندی‌های محصولات.' },
      { status: 500 }
    );
  }
}
