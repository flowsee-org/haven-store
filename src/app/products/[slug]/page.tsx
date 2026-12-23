import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, BadgeCheck, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { Favorite, ProductCard, ProductGallery } from '@/components/ui/retail-client';
import { ProductPurchase } from '@/components/ui/product-purchase';
import { AverageRatingBadge, ProductReviews } from '@/components/ui/product-reviews';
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
    <main id="main" className="detail-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />

      <div className="section-shell">
        <nav className="breadcrumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link>
          <span>/</span>
          <Link href="/products">فروشگاه</Link>
          <span>/</span>
          <Link href={`/products?category=${encodeURIComponent(product.categorySlug ?? product.category)}`}>{product.category}</Link>
          <span>/</span>
          <span>{product.name}</span>
        </nav>

        <div className="detail-layout">
          <ProductGallery key={product.slug} product={product} />

          <section className="detail-copy">
            <span className="eyebrow">هاون · {product.badge === 'New' ? 'جدید' : product.badge}</span>
            <h1>{product.name}</h1>

            <div className="detail-meta">
              <span>{product.category} زنانه</span>
              <span className="meta-dot" />
              <AverageRatingBadge productSlug={product.slug} />
              <span className="detail-favorite"><Favorite slug={product.slug} /></span>
            </div>

            <p className="detail-description">{product.description}</p>

            <div className={`availability ${hasPrice && stockTotal > 0 ? 'in-stock' : ''}`}>
              {hasPrice && stockTotal > 0 ? (
                <>
                  <strong><BadgeCheck size={16} /> موجود در انبار</strong>
                  <p>{stockTotal <= 5 ? 'تعداد محدود؛ ممکن است زود تمام شود.' : 'آماده ارسال در ۲۴ ساعت کاری.'}</p>
                </>
              ) : hasPrice ? (
                <>
                  <strong>این محصول فعلاً ناموجود است</strong>
                  <p>مدل‌های مشابه را پایین‌تر ببین یا بعداً دوباره برگرد.</p>
                </>
              ) : (
                <>
                  <strong>به‌زودی قابل سفارش</strong>
                  <p>قیمت و موجودی‌اش هنوز مشخص نیست؛ بعداً دوباره سر بزن.</p>
                </>
              )}
            </div>

            <div className="purchase-row">
              <ProductPurchase product={product} />
            </div>

            <ul className="detail-trust">
              <li><Truck size={17} /><span><strong>ارسال سریع</strong>۲۴ ساعت کاری</span></li>
              <li><RotateCcw size={17} /><span><strong>تعویض آسان</strong>تا ۷ روز</span></li>
              <li><ShieldCheck size={17} /><span><strong>خرید امن</strong>پرداخت مطمئن</span></li>
            </ul>

            <div className="detail-accordions">
              <details open>
                <summary>راهنمای انتخاب سایز</summary>
                <p>{sizeAdvice}</p>
              </details>
              <details>
                <summary>جنس و نگهداری</summary>
                <p>پارچه‌های نرم و سبک برای استفاده روزمره. شستشو با آب سرد و خشک کردن در سایه، عمر لباس را بیشتر می‌کند.</p>
              </details>
              <details>
                <summary>ارسال و مرجوعی</summary>
                <p>سفارش‌ها در ۲۴ ساعت کاری ارسال می‌شوند. تا ۷ روز بعد از دریافت، اگر لباس استفاده نشده باشد، می‌توانی سایز را عوض کنی.</p>
              </details>
            </div>
          </section>
        </div>

        {related.length > 0 && (
          <section className="product-section related-section" aria-labelledby="related-title">
            <div className="section-heading">
              <div>
                <span className="eyebrow">ادامه کالکشن</span>
                <h2 id="related-title">این مدل‌ها را هم ببین</h2>
              </div>
              <Link href="/products">دیدن همه محصولات <ArrowLeft size={15} /></Link>
            </div>
            <div className="product-grid">
              {related.map((item) => (
                <ProductCard key={item.slug} product={item} />
              ))}
            </div>
          </section>
        )}

        <ProductReviews productSlug={product.slug} />
      </div>
    </main>
  );
}
