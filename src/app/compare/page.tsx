import type { Metadata } from 'next';
import { CompareView } from '@/components/vibe/compare-view';
import { getCatalogProducts } from '@/lib/storefront';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'مقایسهٔ محصولات',
  description: 'ویژگی‌های مهم محصولات هاون را کنار هم ببین و راحت‌تر انتخاب کن.',
  alternates: { canonical: '/compare' },
};

export default async function ComparePage() {
  const catalogProducts = await getCatalogProducts();
  return <CompareView catalogProducts={catalogProducts} />;
}
