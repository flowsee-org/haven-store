'use client';

import { motion } from 'framer-motion';

export function Skeleton({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <motion.div
      className={`skeleton ${className}`}
      style={{
        background: 'linear-gradient(90deg, var(--surface-muted) 25%, var(--line) 50%, var(--surface-muted) 75%)',
        backgroundSize: '200% 100%',
        borderRadius: 'var(--radius-sm)',
        ...style,
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <style jsx>{`
        .skeleton {
          animation: shimmer 1.4s ease-in-out infinite;
        }
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
    </motion.div>
  );
}

export function ProductCardSkeleton({ style }: { style?: React.CSSProperties }) {
  return (
    <article className="product-card skeleton-card" style={style}>
      <div className="product-image">
        <Skeleton className="aspect-[3/4] w-full" />
      </div>
      <div className="product-info p-2">
        <Skeleton className="h-3 w-3/4 mb-2 rounded" />
        <Skeleton className="h-4 w-5/6 mb-3 rounded" />
        <Skeleton className="h-3 w-1/3 mb-3 rounded" />
        <div className="product-bottom">
          <Skeleton className="h-5 w-24 rounded" />
          <div className="swatches">
            <Skeleton className="w-3 h-3 rounded-full" />
            <Skeleton className="w-3 h-3 rounded-full" />
            <Skeleton className="w-3 h-3 rounded-full" />
          </div>
        </div>
      </div>
      <style jsx>{`
        .skeleton-card {
          animation: card-arrive 0.5s var(--ease-soft) both;
        }
        @keyframes card-arrive {
          from { opacity: 0.6; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </article>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="product-grid catalog-grid">
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} style={{ animationDelay: `${i * 0.06}s` }} />
      ))}
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="detail-page">
      <nav className="breadcrumb" aria-label="مسیر صفحه">
        <Skeleton className="h-4 w-48 inline-block rounded" />
      </nav>
      <div className="detail-layout">
        <div className="gallery">
          <div className="gallery-stage">
            <Skeleton className="aspect-[3/4] w-full" />
          </div>
          <div className="gallery-thumbs">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="w-[66px] h-[82px] flex-shrink-0 rounded" />
            ))}
          </div>
        </div>
        <div className="detail-copy">
          <Skeleton className="h-8 w-3/4 mb-4 rounded" />
          <Skeleton className="h-4 w-1/2 mb-6 rounded" />
          <Skeleton className="h-20 w-full mb-6 rounded" />
          <div className="purchase-row">
            <div className="purchase-options">
              <div className="option-group">
                <Skeleton className="h-3 w-16 mb-2 rounded" />
                <div className="color-options">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="w-9 h-9 rounded-full" />
                  ))}
                </div>
              </div>
              <div className="option-group">
                <Skeleton className="h-3 w-16 mb-2 rounded" />
                <div className="size-options">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="w-12 h-10 rounded" />
                  ))}
                </div>
              </div>
              <div className="purchase-price">
                <Skeleton className="h-10 w-32 rounded" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
              <div className="purchase-actions">
                <Skeleton className="h-12 flex-1 rounded-full" />
                <Skeleton className="h-12 w-12 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CartSkeleton() {
  return (
    <div className="section-shell page-shell cart-page">
      <nav className="breadcrumb" aria-label="مسیر صفحه">
        <Skeleton className="h-4 w-48 inline-block rounded" />
      </nav>
      <header className="cart-header">
        <div>
          <Skeleton className="h-3 w-32 mb-2 rounded" />
          <Skeleton className="h-8 w-1/3 mb-1 rounded" />
          <Skeleton className="h-4 w-2/3 rounded" />
        </div>
      </header>
      <div className="cart-layout">
        <div className="cart-main">
          <section className="cart-items" aria-label="اقلام سبد خرید">
            {[1, 2].map((i) => (
              <article key={i} className="cart-item">
                <Skeleton className="cart-item-image aspect-[3/4] w-[92px]" />
                <div className="cart-item-info">
                  <Skeleton className="h-5 w-5/6 mb-2 rounded" />
                  <div className="cart-item-meta">
                    <Skeleton className="h-3 w-24 rounded" />
                    <Skeleton className="h-3 w-20 rounded" />
                  </div>
                  <Skeleton className="h-4 w-16 mt-2 rounded" />
                </div>
                <div className="cart-item-side">
                  <Skeleton className="h-10 w-24 rounded-full" />
                  <Skeleton className="h-5 w-20 rounded" />
                </div>
              </article>
            ))}
          </section>
          <form className="checkout-card">
            <div className="checkout-head">
              <Skeleton className="h-5 w-32 rounded" />
            </div>
            <div className="form-grid">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-12 w-full rounded" />
              ))}
            </div>
          </form>
        </div>
        <aside className="order-summary">
          <Skeleton className="h-5 w-32 mb-6 rounded" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="summary-row">
              <Skeleton className="h-4 w-32 rounded" />
              <Skeleton className="h-4 w-24 rounded" />
            </div>
          ))}
          <div className="summary-total">
            <Skeleton className="h-4 w-32 rounded" />
            <Skeleton className="h-6 w-28 rounded" />
          </div>
          <Skeleton className="h-12 w-full rounded-full mt-4" />
        </aside>
      </div>
    </div>
  );
}

export function CategoryCardsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="category-cards">
      {Array.from({ length: count }, (_, i) => (
        <Link key={i} href="#" className="category-card">
          <Skeleton className="aspect-[4/5] w-full" />
          <div className="category-card-overlay" />
          <div className="category-card-copy">
            <Skeleton className="h-5 w-3/4 rounded" />
            <Skeleton className="h-3 w-1/2 rounded" />
          </div>
        </Link>
      ))}
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <section className="section-shell hero">
      <div className="hero-copy">
        <Skeleton className="h-3 w-40 mb-4 rounded" />
        <Skeleton className="h-12 w-3/4 mb-4 rounded" />
        <Skeleton className="h-5 w-5/6 mb-6 rounded" />
        <div className="hero-actions">
          <Skeleton className="h-12 w-40 rounded-full" />
          <Skeleton className="h-12 w-36 rounded-full" />
        </div>
        <ul className="hero-benefits">
          {[1, 2, 3].map((i) => (
            <li key={i}>
              <Skeleton className="w-5 h-5 rounded-full" />
              <div>
                <Skeleton className="h-4 w-20 rounded" />
                <Skeleton className="h-3 w-16 rounded" />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="hero-media">
        <div className="hero-main-image">
          <Skeleton className="w-full h-full" />
        </div>
        <div className="hero-small-image">
          <Skeleton className="w-full aspect-[3/4]" />
        </div>
      </div>
    </section>
  );
}

export function PromoBannerSkeleton() {
  return (
    <section className="section-shell promo-banner">
      <div className="promo-copy">
        <Skeleton className="h-3 w-32 mb-3 rounded" />
        <Skeleton className="h-8 w-3/4 mb-3 rounded" />
        <Skeleton className="h-5 w-5/6 mb-6 rounded" />
        <Skeleton className="h-12 w-32 rounded-full" />
      </div>
      <div className="promo-image">
        <Skeleton className="w-full h-[300px]" />
      </div>
    </section>
  );
}

export function HomePageSkeleton() {
  return (
    <main id="main" className="home">
      <HeroSkeleton />
      <CategoryCardsSkeleton />
      <section className="section-shell product-section">
        <div className="section-heading">
          <div>
            <Skeleton className="h-3 w-32 mb-2 rounded" />
            <Skeleton className="h-7 w-3/4 mb-2 rounded" />
            <Skeleton className="h-4 w-1/2 rounded" />
          </div>
          <Skeleton className="h-5 w-28 rounded" />
        </div>
        <ProductGridSkeleton count={4} />
      </section>
      <PromoBannerSkeleton />
      <section className="section-shell product-section">
        <div className="section-heading">
          <div>
            <Skeleton className="h-3 w-32 mb-2 rounded" />
            <Skeleton className="h-7 w-3/4 mb-2 rounded" />
            <Skeleton className="h-4 w-1/2 rounded" />
          </div>
          <Skeleton className="h-5 w-28 rounded" />
        </div>
        <ProductGridSkeleton count={4} />
      </section>
      <section className="section-shell home-cta">
        <div>
          <Skeleton className="h-3 w-32 mb-2 rounded" />
          <Skeleton className="h-7 w-3/4 mb-2 rounded" />
          <Skeleton className="h-4 w-5/6 rounded" />
        </div>
        <Skeleton className="h-12 w-40 rounded-full" />
      </section>
    </main>
  );
}

export function AuthFormSkeleton() {
  return (
    <main className="section-shell auth-page">
      <div className="auth-card">
        <Skeleton className="w-14 h-14 rounded-full mx-auto mb-4" />
        <Skeleton className="h-7 w-40 mx-auto mb-2 rounded" />
        <Skeleton className="h-5 w-5/6 mx-auto mb-6 rounded text-center" />
        <div className="auth-form">
          <Skeleton className="h-12 w-full rounded" />
          <Skeleton className="h-12 w-full rounded-full mt-4" />
        </div>
      </div>
      <aside className="auth-aside">
        <Skeleton className="h-3 w-24 mb-4 rounded" />
        <Skeleton className="h-8 w-3/4 mb-6 rounded" />
        <ul>
          {[1, 2, 3, 4].map((i) => (
            <li key={i}>
              <Skeleton className="w-6 h-6 rounded-full" />
              <div>
                <Skeleton className="h-4 w-24 rounded" />
                <Skeleton className="h-3 w-4/5 rounded" />
              </div>
            </li>
          ))}
        </ul>
      </aside>
    </main>
  );
}

export function AccountPageSkeleton() {
  return (
    <main className="section-shell account-page">
      <header className="account-welcome">
        <Skeleton className="w-14 h-14 rounded-full" />
        <div>
          <Skeleton className="h-3 w-24 mb-1 rounded" />
          <Skeleton className="h-6 w-1/3 rounded" />
          <Skeleton className="h-4 w-2/3 rounded" />
        </div>
      </header>
      <nav className="account-nav">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-10 w-24 rounded-full" />
        ))}
      </nav>
      <div className="account-grid">
        {[1, 2, 3, 4].map((i) => (
          <section key={i} className="account-card">
            <div className="account-card-head">
              <Skeleton className="h-5 w-32 rounded" />
              <Skeleton className="h-3 w-20 rounded" />
            </div>
            <div className="account-form">
              {[1, 2, 3].map((j) => (
                <Skeleton key={j} className="h-12 w-full rounded" />
              ))}
              <Skeleton className="h-12 w-36 rounded-full mt-2" />
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}

export function AboutPageSkeleton() {
  return (
    <main className="about-page">
      <div className="about-hero">
        <div className="about-copy">
          <Skeleton className="h-10 w-3/4 mb-4 rounded" />
          <Skeleton className="h-5 w-5/6 mb-6 rounded" />
          <div className="about-actions">
            <Skeleton className="h-12 w-36 rounded-full" />
            <Skeleton className="h-12 w-32 rounded-full" />
          </div>
          <div className="about-stats">
            {[1, 2, 3].map((i) => (
              <div key={i}>
                <Skeleton className="h-8 w-16 rounded" />
                <Skeleton className="h-3 w-20 rounded" />
              </div>
            ))}
          </div>
        </div>
        <div className="about-media">
          <Skeleton className="aspect-[4/5] w-full" />
        </div>
      </div>
      <div className="about-values">
        <div className="section-heading">
          <Skeleton className="h-3 w-24 mb-2 rounded" />
          <Skeleton className="h-7 w-1/3 rounded" />
        </div>
        <div className="about-value-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="about-value-card">
              <Skeleton className="w-12 h-12 rounded mx-auto mb-4" />
              <Skeleton className="h-5 w-3/4 mx-auto text-center rounded" />
              <Skeleton className="h-10 w-full mx-auto text-center rounded mt-2" />
            </div>
          ))}
        </div>
      </div>
      <div className="about-cta">
        <div>
          <Skeleton className="h-7 w-2/3 rounded mb-2" />
          <Skeleton className="h-4 w-full rounded" />
        </div>
        <Skeleton className="h-12 w-40 rounded-full" />
      </div>
    </main>
  );
}

export function FilterDrawerSkeleton() {
  return (
    <aside className="filters is-open">
      <div className="filters-head">
        <Skeleton className="h-5 w-20 rounded" />
        <Skeleton className="w-10 h-10 rounded-full" />
      </div>
      <div>
        <Skeleton className="h-3 w-24 mb-2 rounded" />
        <Skeleton className="h-12 w-full rounded" />
      </div>
      <fieldset>
        <Skeleton className="h-3 w-16 mb-4 rounded" />
        <div className="filter-chips">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-9 w-20 rounded-full" />
          ))}
        </div>
      </fieldset>
      <fieldset>
        <Skeleton className="h-3 w-16 mb-4 rounded" />
        <div className="filter-chips">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-9 w-20 rounded-full" />
          ))}
        </div>
      </fieldset>
      <Skeleton className="h-12 w-full rounded-full mt-6" />
    </aside>
  );
}

import Link from 'next/link';