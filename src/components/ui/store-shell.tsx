'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Headset,
  Heart,
  Home,
  LayoutGrid,
  Menu,
  Search,
  ShoppingBag,
  UserRound,
  X,
} from 'lucide-react';
import { ProductCard, useCart, useSaved, useStoreCategories } from './retail-client';
import { LiveSearchBox } from './live-search';
import {
  categoryHref,
  categoryImage,
  patternHref,
  patternImage,
  storeCategories as serverCategories,
  storePatterns,
} from '@/lib/storefront';

export { ProductCard };
export { photo, products } from '@/lib/mock-products';
export { LiveSearchBox };

const supportEmail = 'info@havenwear.ir';

const trustPoints = [
  { icon: Headset, title: 'ارتباط با پشتیبانی', href: `mailto:${supportEmail}` },
  { icon: ShoppingBag, title: 'مشاهده محصولات', href: '/products' },
  { icon: UserRound, title: 'پیگیری سفارش', href: '/account' },
];

const fallbackCategories = serverCategories;
function Count({ value }: { value: number }) {
  if (!value) return null;
  return <b className="count-badge">{value.toLocaleString('fa-IR')}</b>;
}

type NavItem = { label: string; href: string; category?: string };

/** Renders the store nav; `activeCategory` comes from the URL so the current section is marked. */
function NavLinks({ items, activeCategory, saved = false }: { items: NavItem[]; activeCategory: string | null; saved?: boolean }) {
  const pathname = usePathname();
  return (
    <>
      {items.map((item) => {
        const active = item.category
          ? pathname === '/products' && activeCategory === item.category
          : item.href === '/products'
            ? pathname === '/products' && !activeCategory && !saved
            : pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={active ? 'is-active' : ''}
            aria-current={active ? ('page' as const) : undefined}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

/** Reads the query string in an effect-safe way so static pages can render the nav without a suspense error. */
function ActiveNavLinks({ items }: { items: NavItem[] }) {
  const searchParams = useSearchParams();
  return (
    <NavLinks
      items={items}
      activeCategory={searchParams.get('category')}
      saved={searchParams.get('saved') === '1'}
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
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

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

  // The drawer covers the page, so the page behind it must not scroll.
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  const navSource = categories.length > 0 ? categories : fallbackCategories;
  const categoryLinks = navSource
    .filter((category) => category.isActive)
    .map((category) => ({ label: category.title, href: categoryHref(category.slug), category: category.slug }));
  const navItems: NavItem[] = [
    { label: 'همه محصولات', href: '/products' },
    ...categoryLinks,
    { label: 'درباره هاون', href: '/about' },
  ];
  const drawerCategories = [
    ...navSource.filter((category) => category.isActive).map((category) => ({
      label: category.title,
      href: categoryHref(category.slug),
      image: category.image || categoryImage(category.slug, category.title),
    })),
    ...storePatterns.map((pattern) => ({
      label: pattern,
      href: patternHref(pattern),
      image: patternImage(pattern),
    })),
  ];

  return (
    <>
      <div className="announcement">
        <span>هاون؛ لباس روزمره، به سبک خودت</span>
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

          <Link href="/" className="wordmark" aria-label="هاون، صفحه اصلی">
            هاون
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
                <Count value={cartCount} />
              </span>
              <span className="desktop-only">سبد خرید</span>
            </Link>
          </div>
        </div>

        <div className="mobile-store-search mobile-only">
          <button type="button" onClick={() => setSearchOpen(true)}><Search size={19} aria-hidden="true" /><span>جستجو در هاون</span></button>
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
            <span>جستجوهای رایج</span>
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
              <span className="mobile-menu-brand">
                هاون
                <small>لباس روزمره، به سبک خودت</small>
              </span>
              <button type="button" className="icon-button" aria-label="بستن منو" onClick={() => setMenuOpen(false)}>
                <X size={21} />
              </button>
            </div>

            <form className="menu-search" action="/products" method="get" role="search">
              <Search size={17} aria-hidden="true" />
              <input name="q" type="search" placeholder="جستجو در هاون" aria-label="جستجو در هاون" />
              <button type="submit" aria-label="جستجو">برو</button>
            </form>

            <div className="menu-scroll">
              <p className="menu-title">دسته‌بندی‌ها</p>
              <div className="menu-cats">
                {drawerCategories.map((category) => (
                  <Link key={category.href} href={category.href} className="menu-cat" onClick={() => setMenuOpen(false)}>
                    <span className="menu-cat-img">
                      {category.image ? <Image src={category.image} alt="" fill sizes="56px" /> : null}
                    </span>
                    <span>{category.label}</span>
                  </Link>
                ))}
              </div>

              <p className="menu-title">هاون</p>
              <nav className="menu-links" aria-label="منوی موبایل">
                {navItems.filter((item) => !item.category).map((item) => (
                  <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
                    {item.label}
                    <ArrowLeft size={15} aria-hidden="true" />
                  </Link>
                ))}
              </nav>

              <div className="mobile-menu-actions">
                <Link href="/account" onClick={() => setMenuOpen(false)}><UserRound size={18} /> حساب من</Link>
                <Link href="/products?saved=1" onClick={() => setMenuOpen(false)}><Heart size={18} /> علاقه‌مندی‌ها<Count value={saved.length} /></Link>
                <Link href="/cart" onClick={() => setMenuOpen(false)}><ShoppingBag size={18} /> سبد خرید<Count value={cartCount} /></Link>
              </div>
            </div>

            <p className="mobile-menu-note">پاسخ پرسش‌هایت را از <a href={`mailto:${supportEmail}`}>ایمیل پشتیبانی</a> بگیر.</p>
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
      <p>با ساخت حساب کاربری، خرید و پیگیری سفارش‌ها ساده‌تر می‌شود.</p>
      <Link className="site-footer-account-link" href="/signup">ساخت حساب کاربری <ArrowLeft size={15} aria-hidden="true" /></Link>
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
      .map((category) => ({ label: category.title, href: categoryHref(category.slug) })),
  ];

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  return (
    <footer className="site-footer">
      <div className="section-shell site-footer-top">
        <Link className="wordmark site-footer-logo" href="/">هاون</Link>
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

        <FooterGroup id="footer-newsletter" title="حساب کاربری">
          <FooterNewsletter />
        </FooterGroup>
      </div>

      <div className="section-shell site-footer-bottom">
        <p>© {new Date().toLocaleDateString('fa-IR', { year: 'numeric' })} هاون · لباس روزمره، به سبک خودت.</p>
      </div>
    </footer>
  );
}

const tabBarItems = [
  { label: 'خانه', href: '/', icon: Home },
  { label: 'دسته‌بندی‌ها', href: '/products', icon: LayoutGrid },
  { label: 'سبد خرید', href: '/cart', icon: ShoppingBag },
  { label: 'علاقه‌مندی', href: '/products?saved=1', icon: Heart },
  { label: 'حساب کاربری', href: '/account', icon: UserRound },
];

/** Tabs that share a path (categories and favourites both live on /products) are told apart by ?saved=1. */
function tabIsActive(href: string, pathname: string, saved: boolean | null): boolean {
  if (href === '/products') return pathname === '/products' && saved === false;
  if (href === '/products?saved=1') return pathname === '/products' && saved === true;
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function TabBarLinks({ pathname, saved }: { pathname: string; saved: boolean | null }) {
  return (
    <>
      {tabBarItems.map(({ label, href, icon: Icon }) => {
        const active = tabIsActive(href, pathname, saved);
        return (
          <Link key={href} href={href} className={active ? 'is-active' : ''} aria-current={active ? 'page' : undefined}>
            <Icon size={21} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </>
  );
}

function TabBarSearchAware({ pathname }: { pathname: string }) {
  const saved = useSearchParams().get('saved') === '1';
  return <TabBarLinks pathname={pathname} saved={saved} />;
}

/** Mobile bottom tab bar. Hidden on product pages, which have their own buy bar. */
function MobileTabBar() {
  const pathname = usePathname() || '/';
  if (pathname.startsWith('/products/') || pathname.startsWith('/payment/')) return null;
  return (
    <nav className="mobile-tabbar" aria-label="منوی پایین صفحه">
      <Suspense fallback={<TabBarLinks pathname={pathname} saved={null} />}>
        <TabBarSearchAware pathname={pathname} />
      </Suspense>
    </nav>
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
      <MobileTabBar />
    </>
  );
}
