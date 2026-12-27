import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, BadgeCheck, RotateCcw, ShieldCheck, Truck } from '@/components/ui/hugeicons';
import { VibeProductCard } from '@/components/vibe/product-card';
import { VibeProductGallery } from '@/components/vibe/product-gallery';
import { VibeFavoriteButton, VibeCompareButton, VibeProductPurchase } from '@/components/vibe/product-buy';
import { VibeProductReviews, VibeRatingBadge } from '@/components/vibe/product-reviews';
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
    <main id="main" className="vk-pd-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />

      <div className="section-shell">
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

          <section className="vk-pd-info" aria-label="مشخصات و خرید محصول">
            <span className="vk-pd-kicker">
              <i aria-hidden="true" />
              هاون · {badgeLabel}
            </span>
            <h1>{product.name}</h1>

            <div className="vk-pd-meta">
              <span className="vk-pd-category">{product.category} زنانه</span>
              <VibeRatingBadge key={product.slug} productSlug={product.slug} />
              <VibeFavoriteButton slug={product.slug} className="vk-pd-fav" />
              <VibeCompareButton slug={product.slug} className="vk-pd-compare" />
            </div>

            <p className="vk-pd-desc">{product.description}</p>

            <div className={`vk-pd-stock ${hasPrice && stockTotal > 0 ? 'is-in' : hasPrice ? 'is-out' : 'is-soon'}`}>
              {hasPrice && stockTotal > 0 ? (
                <>
                  <strong>
                    <BadgeCheck size={16} aria-hidden="true" /> موجود در انبار
                  </strong>
                  <p>
                    {stockTotal <= 5
                      ? 'تعداد محدود؛ ممکن است زود تمام شود.'
                      : 'آماده ارسال در ۲۴ ساعت کاری.'}
                  </p>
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

            <div className="vk-pd-buy">
              <VibeProductPurchase key={product.slug} product={product} />
            </div>

            <ul className="vk-pd-trust" aria-label="خدمات هاون">
              <li>
                <Truck size={18} aria-hidden="true" />
                <span>
                  <strong>ارسال سریع</strong>
                  ۲۴ ساعت کاری
                </span>
              </li>
              <li>
                <RotateCcw size={18} aria-hidden="true" />
                <span>
                  <strong>تعویض آسان</strong>
                  تا ۷ روز
                </span>
              </li>
              <li>
                <ShieldCheck size={18} aria-hidden="true" />
                <span>
                  <strong>خرید امن</strong>
                  پرداخت مطمئن
                </span>
              </li>
            </ul>

            <div className="vk-pd-accordions">
              <details open>
                <summary>راهنمای انتخاب سایز</summary>
                <p>{sizeAdvice}</p>
              </details>
              <details>
                <summary>جنس و نگهداری</summary>
                <p>
                  پارچه‌های نرم و سبک برای استفاده روزمره. شستشو با آب سرد و خشک کردن در سایه، عمر لباس را
                  بیشتر می‌کند.
                </p>
              </details>
              <details>
                <summary>ارسال و مرجوعی</summary>
                <p>
                  سفارش‌ها در ۲۴ ساعت کاری ارسال می‌شوند. تا ۷ روز بعد از دریافت، اگر لباس استفاده نشده باشد،
                  می‌توانی سایز را عوض کنی.
                </p>
              </details>
            </div>
          </section>
        </div>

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
      </div>
    </main>
  );
}
