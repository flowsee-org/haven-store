'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Headset,
  Heart,
  LayoutDashboard,
  Menu,
  RotateCcw,
  Search,
  ShoppingBag,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import { ProductCard, useCart, useSaved, useStoreCategories } from './retail-client';
import { LiveSearchBox } from './live-search';

export { ProductCard };
export { photo, products } from '@/lib/mock-products';
export { LiveSearchBox };

const supportEmail = 'info@havenwear.ir';

const trustPoints = [
  { icon: Truck, title: 'ارسال سریع', href: '/about' },
  { icon: CreditCard, title: 'پرداخت امن', href: '/cart' },
  { icon: Headset, title: 'پاسخگویی سریع', href: `mailto:${supportEmail}` },
  { icon: RotateCcw, title: '۷ روز مهلت تعویض', href: '/about' },
  { icon: BadgeCheck, title: 'ضمانت اصالت کالا', href: '/about' },
];

const fallbackCategories = [
  { slug: 'شلوار', title: 'شلوار', description: 'راحت و روزمره', image: '/images/products/pink-edited.webp', isActive: true, sortOrder: 1 },
  { slug: 'تیشرت', title: 'تیشرت', description: 'ساده و خنک', image: '/images/products/7557.webp', isActive: true, sortOrder: 2 },
  { slug: 'بلوز', title: 'بلوز', description: 'سبک و آزاد', image: '/images/products/7561.webp', isActive: true, sortOrder: 3 },
  { slug: 'چهارخانه', title: 'چهارخانه', description: 'طرح همیشگی', image: '/images/products/plaid-edited.webp', isActive: true, sortOrder: 4 },
  { slug: 'راه‌راه', title: 'راه‌راه', description: 'خط‌های دوست‌داشتنی', image: '/images/products/yellow-edited.webp', isActive: true, sortOrder: 5 },
];
function Count({ value }: { value: number }) {
  if (!value) return null;
  return <b className="count-badge">{value.toLocaleString('fa-IR')}</b>;
}

type NavItem = { label: string; href: string; category?: string };

/** Renders the store nav; `activeCategory` comes from the URL so the current section is marked. */
function NavLinks({ items, activeCategory, saved = false, mobile = false }: { items: NavItem[]; activeCategory: string | null; saved?: boolean; mobile?: boolean }) {
  const pathname = usePathname();
  return (
    <>
      {items.map((item) => {
        const active = item.category
          ? pathname === '/products' && activeCategory === item.category
          : item.href === '/products'
            ? pathname === '/products' && !activeCategory && !saved
            : pathname === item.href;
        const className = active ? 'is-active' : '';
        const current = active ? ('page' as const) : undefined;
        return mobile ? (
          <Link key={item.href} href={item.href} className={className} aria-current={current}>
            {item.label}
            <ArrowLeft size={15} />
          </Link>
        ) : (
          <Link key={item.href} href={item.href} className={className} aria-current={current}>
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

/** Reads the query string in an effect-safe way so static pages can render the nav without a suspense error. */
function ActiveNavLinks({ items, mobile = false }: { items: NavItem[]; mobile?: boolean }) {
  const searchParams = useSearchParams();
  return (
    <NavLinks
      items={items}
      activeCategory={searchParams.get('category')}
      saved={searchParams.get('saved') === '1'}
      mobile={mobile}
    />
  );
}

function SiteHeader() {
  const pathname = usePathname();
  const { items } = useCart();
  const { saved } = useSaved();
  const { categories } = useStoreCategories();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const navSource = categories.length > 0 ? categories : fallbackCategories;
  const navItems: NavItem[] = [
    { label: 'همه محصولات', href: '/products' },
    ...navSource
      .filter((category) => category.isActive)
      .map((category) => ({
        label: category.title,
        href: `/products?category=${encodeURIComponent(category.slug)}`,
        category: category.slug,
      })),
    { label: 'درباره هاون', href: '/about' },
  ];

  return (
    <>
      <div className="announcement">
        <span>ارسال رایگان برای سفارش‌های بالای ۲ میلیون تومان</span>
        <span className="announcement-en">HAVEN EVERYDAY</span>
      </div>

      <header className="site-header">
        <div className="section-shell header-main">
          <button
            type="button"
            className="icon-button mobile-only"
            aria-label="باز کردن منو"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={22} />
          </button>

          <Link href="/" className="wordmark" aria-label="haven، هاون، لباس روزمره، به سبک خودت، صفحه اصلی">
            haven
            <span>لباس روزمره، به سبک خودت</span>
          </Link>

          <div className="header-search desktop-only">
            <LiveSearchBox placeholder="نام محصول، رنگ یا طرح را جستجو کن…" />
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="icon-button mobile-only"
              aria-label="جستجو"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={21} />
            </button>

            <Link className="header-action desktop-only" href="/products?saved=1" aria-label="علاقه‌مندی‌ها">
              <span className="action-icon">
                <Heart size={21} />
                <Count value={saved.length} />
              </span>
              <span>علاقه‌مندی‌ها</span>
            </Link>

            <Link className="header-action" href="/account" aria-label="حساب من">
              <span className="action-icon">
                <UserRound size={21} />
              </span>
              <span className="desktop-only">حساب من</span>
            </Link>

            <Link className="header-action cart-action" href="/cart" aria-label="سبد خرید">
              <span className="action-icon">
                <ShoppingBag size={21} />
                <Count value={items.reduce((sum, item) => sum + item.quantity, 0)} />
              </span>
              <span className="desktop-only">سبد خرید</span>
            </Link>
          </div>
        </div>

        <nav className="section-shell retail-nav" aria-label="دسته‌بندی محصولات">
          <Suspense fallback={<NavLinks items={navItems} activeCategory={null} />}>
            <ActiveNavLinks items={navItems} />
          </Suspense>
        </nav>
      </header>

      {searchOpen && (
        <div className="search-modal" role="dialog" aria-modal="true" aria-label="جستجوی محصولات">
          <div className="search-modal-head">
            <LiveSearchBox placeholder="نام محصول، رنگ یا طرح را جستجو کن…" autoFocus />
            <button type="button" className="icon-button" aria-label="بستن جستجو" onClick={() => setSearchOpen(false)}>
              <X size={21} />
            </button>
          </div>
          <div className="search-suggestions">
            <span>جستجوهای پرطرفدار</span>
            <div>
              {['شلوار راحتی', 'راه‌راه', 'چهارخانه', 'تیشرت'].map((term) => (
                <Link key={term} href={`/products?q=${encodeURIComponent(term)}`}>
                  {term}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {menuOpen && (
        <div className="menu-overlay" role="dialog" aria-modal="true" aria-label="منوی اصلی">
          <button type="button" className="menu-backdrop" aria-label="بستن منو" onClick={() => setMenuOpen(false)} />
          <aside className="mobile-menu">
            <div className="mobile-menu-head">
              <span className="wordmark">haven</span>
              <button type="button" className="icon-button" aria-label="بستن منو" onClick={() => setMenuOpen(false)}>
                <X size={21} />
              </button>
            </div>
            <nav aria-label="منوی موبایل">
              <Suspense fallback={<NavLinks items={navItems} activeCategory={null} mobile />}>
                <ActiveNavLinks items={navItems} mobile />
              </Suspense>
            </nav>
            <div className="mobile-menu-actions">
              <Link href="/account"><UserRound size={18} /> حساب من</Link>
              <Link href="/products?saved=1"><Heart size={18} /> علاقه‌مندی‌ها</Link>
              <Link href="/cart"><ShoppingBag size={18} /> سبد خرید</Link>
            </div>
            <p className="mobile-menu-note">ارسال رایگان برای سفارش‌های بالای ۲ میلیون تومان</p>
          </aside>
        </div>
      )}
    </>
  );
}

/** One footer column: a heading that becomes an accordion on mobile (open on desktop). */
function FooterGroup({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="site-footer-col" data-open={open}>
      <h2 className="site-footer-title">
        <button
          type="button"
          className="site-footer-toggle"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((value) => !value)}
        >
          <span>{title}</span>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
      </h2>
      <div id={id} className="site-footer-body">
        {children}
      </div>
    </section>
  );
}

function FooterNewsletter() {
  return (
    <div className="site-footer-newsletter">
      <p>با ثبت ایمیل، از جدیدترین تخفیف‌ها باخبر شو</p>
      <div className="site-footer-newsletter-row">
        <label className="sr-only" htmlFor="footer-email">ایمیل شما</label>
        <input id="footer-email" type="email" placeholder="ایمیل شما" autoComplete="email" />
        <Link className="site-footer-submit" href="/signup">ثبت</Link>
      </div>
    </div>
  );
}

function SiteFooter() {
  const { categories } = useStoreCategories();
  const navSource = categories.length > 0 ? categories : fallbackCategories;
  const shopLinks = [
    { label: 'همه محصولات', href: '/products' },
    ...navSource
      .filter((category) => category.isActive)
      .map((category) => ({
        label: category.title,
        href: `/products?category=${encodeURIComponent(category.slug)}`,
      })),
  ];

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  return (
    <footer className="site-footer">
      <div className="section-shell site-footer-top">
        <Link className="wordmark site-footer-logo" href="/">haven</Link>
        <button type="button" className="site-footer-totop" onClick={scrollToTop}>
          <ChevronUp size={16} aria-hidden="true" /> بازگشت به بالا
        </button>
      </div>

      <div className="section-shell">
        <p className="site-footer-support site-footer-desktop-support">
          <span>پاسخگوی شما هستیم</span>
          <span className="site-footer-sep" aria-hidden="true">|</span>
          <span>
            ایمیل پشتیبانی: <a dir="ltr" href={`mailto:${supportEmail}`}>{supportEmail}</a>
          </span>
        </p>
        <div className="site-footer-mobile-support">
          <span className="site-footer-support-icon"><Headset size={20} aria-hidden="true" /></span>
          <div>
            <strong>تماس با پشتیبانی</strong>
            <span>پاسخگوی شما هستیم</span>
          </div>
          <a className="site-footer-pill" href={`mailto:${supportEmail}`}>ایمیل</a>
        </div>
      </div>

      <div className="section-shell site-footer-features">
        {trustPoints.map(({ icon: Icon, title, href }) => (
          <Link key={title} href={href} className="site-footer-feature">
            <span className="site-footer-feature-icon"><Icon size={22} aria-hidden="true" /></span>
            <span>{title}</span>
          </Link>
        ))}
      </div>

      <div className="section-shell site-footer-cols">
        <FooterGroup id="footer-shop" title="خرید از هاون">
          {shopLinks.map((item) => (
            <Link key={item.href} href={item.href}>{item.label}</Link>
          ))}
        </FooterGroup>

        <FooterGroup id="footer-help" title="خدمات مشتریان">
          <Link href="/about">درباره هاون</Link>
          <Link href="/account">حساب من</Link>
          <Link href="/products?saved=1">علاقه‌مندی‌ها</Link>
          <Link href="/cart">سبد خرید</Link>
        </FooterGroup>

        <FooterGroup id="footer-guide" title="راهنمای خرید">
          <Link href="/signup">ثبت‌نام</Link>
          <Link href="/login">ورود به حساب</Link>
          <Link href="/account">پیگیری سفارش</Link>
          <Link href="/about">ارسال و تحویل</Link>
        </FooterGroup>

        <FooterGroup id="footer-newsletter" title="همراه ما باشید!">
          <FooterNewsletter />
        </FooterGroup>
      </div>

      <div className="section-shell site-footer-bottom">
        <p>© {new Date().toLocaleDateString('fa-IR', { year: 'numeric' })} هاون · همه حقوق محفوظ است.</p>
        <Link href="/admin" className="admin-link"><LayoutDashboard size={14} /> ورود مدیریت</Link>
      </div>
    </footer>
  );
}

export function LuxuryButton({ children, href = '/products' }: { children: React.ReactNode; href?: string; dark?: boolean }) {
  return (
    <Link className="primary-button" href={href}>
      {children}
      <ArrowLeft size={16} />
    </Link>
  );
}

export function StoreShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isAdmin = pathname.startsWith('/admin');

  if (isAdmin) return <>{children}</>;

  return (
    <>
      <a href="#main" className="skip-link">رفتن به محتوای صفحه</a>
      <SiteHeader />
      {children}
      <SiteFooter />
    </>
  );
}
