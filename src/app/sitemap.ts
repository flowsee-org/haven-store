import type { MetadataRoute } from 'next';
import { products } from '@/lib/mock-products';

const siteUrl = process.env.APP_URL ?? 'http://localhost:3000';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: new URL('/', siteUrl).toString(), lastModified, changeFrequency: 'daily', priority: 1 },
    { url: new URL('/about', siteUrl).toString(), lastModified, changeFrequency: 'monthly', priority: 0.3 },
    { url: new URL('/products', siteUrl).toString(), lastModified, changeFrequency: 'daily', priority: 0.9 },
  ];

  const productEntries = products.map((product) => ({
    url: new URL(`/products/${product.slug}`, siteUrl).toString(),
    lastModified,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  return [...staticEntries, ...productEntries];
}
