'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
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
import { Input } from '@/components/ui/input';
import { Button as VibeButton } from '@/components/ui/button';
import { AuthModalProvider, useAuthModal, useSession, type AuthMode } from './auth-modal';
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
  { icon: Headset, title: 'پشتیبانی از طریق ایمیل', href: `mailto:${supportEmail}` },
  { icon: CreditCard, title: 'پرداخت کارت‌به‌کارت', href: '/cart' },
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
function NavLinks({ items, activeCategory, activePattern = null, saved = false }: { items: NavItem[]; activeCategory: string | null; activePattern?: string | null; saved?: boolean }) {
  const pathname = usePathname();
  return (
    <>
      {items.map((item) => {
        const pattern = item.href.startsWith('/products?pattern=')
          ? decodeURIComponent(item.href.slice('/products?pattern='.length))
          : null;
        const active = item.category
          ? pathname === '/products' && activeCategory === item.category
          : pattern
            ? pathname === '/products' && activePattern === pattern
            : item.href === '/products'
              ? (pathname === '/products' && !activeCategory && !activePattern && !saved) || pathname === '/'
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
      activePattern={searchParams.get('pattern')}
      saved={searchParams.get('saved') === '1'}
    />
  );
}

function SiteHeader() {
  const pathname = usePathname();
  const { items } = useCart();
  const { saved } = useSaved();
  const { categories } = useStoreCategories();
  const { user } = useSession();
  const { openAuth } = useAuthModal();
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
    ...storePatterns.map((pattern) => ({ label: pattern, href: patternHref(pattern) })),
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
          <VibeButton
            variant="ghost"
            size="icon"
            className="icon-button mobile-only"
            aria-label="باز کردن منو"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={22} />
          </VibeButton>

          <Link href="/" className="wordmark" aria-label="هاون، صفحه اصلی">
            هاون
            <span>لباس روزمره، به سبک خودت</span>
          </Link>

          <div className="header-search desktop-only">
            <LiveSearchBox placeholder="نام محصول، رنگ یا طرح را جستجو کن…" />
          </div>

          <div className="header-actions">
            <VibeButton
              variant="ghost"
              size="icon"
              className="icon-button mobile-only"
              aria-label="جستجو"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={21} />
            </VibeButton>

            <Link className="header-action desktop-only" href="/products?saved=1" aria-label="علاقه‌مندی‌ها">
              <span className="action-icon">
                <Heart size={21} />
                <Count value={saved.length} />
              </span>
              <span>علاقه‌مندی‌ها</span>
            </Link>

            {user ? (
              <Link className="header-action" href="/account" aria-label="حساب من">
                <span className="action-icon">
                  <UserRound size={21} />
                </span>
                <span className="desktop-only">حساب من</span>
              </Link>
            ) : (
              <VibeButton
                variant="ghost"
                size="sm"
                className="header-action"
                aria-label="ورود به حساب"
                onClick={() => openAuth('login')}
              >
                <span className="action-icon">
                  <UserRound size={21} />
                </span>
                <span className="desktop-only">ورود / ثبت‌نام</span>
              </VibeButton>
            )}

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
          <LiveSearchBox placeholder="جستجو در هاون" />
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
            <VibeButton variant="ghost" size="icon" className="icon-button" aria-label="بستن جستجو" onClick={() => setSearchOpen(false)}>
              <X size={21} />
            </VibeButton>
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
              <VibeButton variant="ghost" size="icon" className="icon-button" aria-label="بستن منو" onClick={() => setMenuOpen(false)}>
                <X size={21} />
              </VibeButton>
            </div>

            <form className="menu-search" action="/products" method="get" role="search">
              <Search size={17} aria-hidden="true" />
              <Input name="q" type="search" placeholder="جستجو در هاون" aria-label="جستجو در هاون" />
              <VibeButton variant="ghost" size="sm" type="submit" aria-label="جستجو">برو</VibeButton>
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
                {user ? (
                  <Link href="/account" onClick={() => setMenuOpen(false)}><UserRound size={18} /> حساب من</Link>
                ) : (
                  <VibeButton
                    variant="ghost"
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      openAuth('login');
                    }}
                  >
                    <UserRound size={18} /> ورود / ثبت‌نام
                  </VibeButton>
                )}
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
        <VibeButton
          variant="ghost"
          type="button"
          className="site-footer-toggle h-auto rounded-none px-0 hover:bg-transparent active:scale-100"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((value) => !value)}
        >
          <span>{title}</span>
          <ChevronDown size={18} aria-hidden="true" />
        </VibeButton>
      </h2>
      <div id={id} className="site-footer-body">
        {children}
      </div>
    </section>
  );
}

function FooterNewsletter() {
  const { user } = useSession();
  const { openAuth } = useAuthModal();
  return (
    <div className="site-footer-newsletter">
      <p>با ساخت حساب کاربری، خرید و پیگیری سفارش‌ها ساده‌تر می‌شود.</p>
      {user ? (
        <Link className="site-footer-account-link" href="/account">حساب کاربری من <ArrowLeft size={15} aria-hidden="true" /></Link>
      ) : (
        <VibeButton
          variant="ghost"
          type="button"
          className="site-footer-account-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100"
          onClick={() => openAuth('signup')}
        >
          ساخت حساب کاربری <ArrowLeft size={15} aria-hidden="true" />
        </VibeButton>
      )}
    </div>
  );
}

/** Footer auth links open the modal; a signed-in visitor goes to their account instead. */
function FooterAuthLink({ mode, label }: { mode: AuthMode; label: string }) {
  const { user } = useSession();
  const { openAuth } = useAuthModal();
  if (user) return <Link href="/account">حساب من</Link>;
  return (
    <VibeButton
      variant="ghost"
      type="button"
      className="h-auto rounded-none px-0 py-1 hover:bg-transparent active:scale-100"
      onClick={() => openAuth(mode)}
    >
      {label}
    </VibeButton>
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
        <VibeButton
          variant="ghost"
          type="button"
          className="site-footer-totop h-auto"
          onClick={scrollToTop}
        >
          <ChevronUp size={16} aria-hidden="true" /> بازگشت به بالا
        </VibeButton>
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
            <strong>پشتیبانی هاون</strong>
            <span>پاسخگو از طریق ایمیل</span>
          </div>
          <a className="site-footer-pill" href={`mailto:${supportEmail}`}>ارسال ایمیل</a>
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
          <FooterAuthLink mode="signup" label="ثبت‌نام" />
          <FooterAuthLink mode="login" label="ورود به حساب" />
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
  const { items } = useCart();
  const { saved: savedProducts } = useSaved();
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      {tabBarItems.map(({ label, href, icon: Icon }) => {
        const active = tabIsActive(href, pathname, saved);
        const count = href === '/cart' ? cartCount : href === '/products?saved=1' ? savedProducts.length : 0;
        return (
          <Link key={href} href={href} className={active ? 'is-active' : ''} aria-current={active ? 'page' : undefined}>
            <span className="mobile-tabbar-icon">
              <Icon size={21} aria-hidden="true" />
              <Count value={count} />
            </span>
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

/**
 * Snackbar that confirms an add-to-cart and links straight to the cart, so the
 * shopper never has to hunt for the cart icon after picking a size.
 */
function CartToast() {
  const [addedName, setAddedName] = useState<string | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const onAdded = (event: Event) => {
      const detail = (event as CustomEvent<{ name?: string }>).detail;
      setAddedName(detail?.name ?? '');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAddedName(null), 5000);
    };
    window.addEventListener('haven-cart-added', onAdded);
    return () => {
      window.removeEventListener('haven-cart-added', onAdded);
      window.clearTimeout(timer);
    };
  }, []);

  if (addedName === null) return null;

  return (
    <div className="cart-toast" role="status" aria-live="polite">
      <CheckCircle2 size={18} aria-hidden="true" />
      <span className="cart-toast-copy">
        <strong>به سبد خرید اضافه شد</strong>
        {addedName ? <small>{addedName}</small> : null}
      </span>
      <Link href="/cart" className="cart-toast-link" onClick={() => setAddedName(null)}>
        مشاهده سبد <ArrowLeft size={14} aria-hidden="true" />
      </Link>
    </div>
  );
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
    <AuthModalProvider>
      <a href="#main" className="skip-link">رفتن به محتوای صفحه</a>
      <SiteHeader />
      {children}
      <SiteFooter />
      <MobileTabBar />
      <CartToast />
    </AuthModalProvider>
  );
}
