import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from '@/components/ui/hugeicons';
import { VibeProductCard } from '@/components/vibe/product-card';
import { VibeProductGallery } from '@/components/vibe/product-gallery';
import { VibeProductDetail } from '@/components/vibe/product-buy';
import { VibeProductGuides } from '@/components/vibe/product-guides';
import { VibeProductReviews } from '@/components/vibe/product-reviews';
import { getProductBySlug, getRelatedProducts } from '@/lib/storefront';

export const revalidate = 600; // ISR: regenerate every 10 minutes

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return {
      title: 'این محصول پیدا نشد',
      description: 'این محصول در هاون پیدا نشد. از فروشگاه مدل‌های مشابه را ببین.',
      robots: { index: false, follow: false },
    };
  }

  const siteOrigin = process.env.APP_URL ?? 'http://localhost:3000';
  const productUrl = new URL(`/products/${product.slug}`, siteOrigin).toString();

  return {
    title: product.name,
    description: product.description,
    keywords: [product.category, product.badge, product.name],
    authors: [{ name: 'هاون' }],
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      type: 'website',
      locale: 'fa_IR',
      siteName: 'هاون',
      title: product.name,
      description: product.description,
      url: productUrl,
      images: [{ url: product.image, width: 940, height: 1674, alt: product.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title: product.name,
      description: product.description,
      images: [product.image],
    },
  };
}

export default async function ProductDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const related = await getRelatedProducts(product.slug, 4);
  const stockTotal = product.variants?.reduce((sum, variant) => sum + (variant.stock ?? 0), 0) ?? 0;
  const hasPrice = (product.price ?? 0) > 0;
  const sizeAdvice =
    product.category === 'شلوار'
      ? 'دور کمر و باسنت را بدون کشش اندازه بگیر. اگر بین دو سایز هستی، سایز بزرگ‌تر را انتخاب کن.'
      : 'دور سینه و شانه‌هایت را بدون کشش اندازه بگیر. اگر بین دو سایز هستی، سایز بزرگ‌تر را انتخاب کن.';
  const siteOrigin = process.env.APP_URL ?? 'http://localhost:3000';
  const badgeLabel = product.badge === 'New' ? 'جدید' : product.badge;

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    category: product.category,
    image: [product.image],
    offers: {
      '@type': 'Offer',
      priceCurrency: 'IRT',
      price: String(product.price ?? 0),
      availability: hasPrice && stockTotal > 0 ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
    },
  };
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'هاون', item: new URL('/', siteOrigin).toString() },
      { '@type': 'ListItem', position: 2, name: 'فروشگاه', item: new URL('/products', siteOrigin).toString() },
      { '@type': 'ListItem', position: 3, name: product.name, item: new URL(`/products/${product.slug}`, siteOrigin).toString() },
    ],
  };

  return (
    <main id="main" className="section-shell vk-pd-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />

      <nav className="vk-crumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link>
        <span aria-hidden="true">/</span>
        <Link href="/products">فروشگاه</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/products?category=${encodeURIComponent(product.categorySlug ?? product.category)}`}>
          {product.category}
        </Link>
        <span aria-hidden="true">/</span>
        <span>{product.name}</span>
      </nav>

      <div className="vk-pd-layout">
        <VibeProductGallery key={product.slug} product={product} />
        <VibeProductDetail key={`detail-${product.slug}`} product={product} badgeLabel={badgeLabel} />
      </div>

      <VibeProductGuides sizeAdvice={sizeAdvice} />

      {related.length > 0 ? (
        <section className="vk-pd-related" aria-labelledby="related-title">
          <header className="vk-section-head">
            <div>
              <span className="vk-kicker">ادامه کالکشن</span>
              <h2 id="related-title">این مدل‌ها را هم ببین</h2>
            </div>
            <Link href="/products" className="vk-more">
              دیدن همه محصولات <ArrowLeft size={15} aria-hidden="true" />
            </Link>
          </header>
          <div className="vk-grid vk-pd-related-grid">
            {related.map((item) => (
              <VibeProductCard key={item.slug} product={item} />
            ))}
          </div>
        </section>
      ) : null}

      <VibeProductReviews key={product.slug} productSlug={product.slug} />
    </main>
  );
}
