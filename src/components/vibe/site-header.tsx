'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bell,
  CheckCircle2,
  Heart,
  Menu,
  ShoppingBag,
  UserRound,
  X,
} from '@/components/ui/hugeicons';
import { VibeSearchBox } from '@/components/vibe/search-box';
import { Magnetic } from '@/components/vibe/primitives';
import { useCart, useSaved, useStoreCategories } from '@/components/ui/retail-client';
import { useAuthModal, useSession } from '@/components/ui/auth-modal';
import { useCompare } from '@/lib/client/compare';
import { useNotifications } from '@/lib/client/notifications';
import {
  categoryHref,
  categoryImage,
  patternHref,
  patternImage,
  storeCategories as serverCategories,
  storePatterns,
} from '@/lib/storefront';

const fallbackCategories = serverCategories;
const supportEmail = 'info@havenwear.ir';

type NavItem = { label: string; href: string; category?: string; pattern?: string };

function NavLinks({
  items,
  activeCategory,
  activePattern,
  saved,
}: {
  items: NavItem[];
  activeCategory: string | null;
  activePattern: string | null;
  saved: boolean;
}) {
  const pathname = usePathname();
  return (
    <>
      {items.map((item) => {
        const active = item.category
          ? pathname === '/products' && activeCategory === item.category
          : item.pattern
            ? pathname === '/products' && activePattern === item.pattern
            : item.href === '/products'
              ? (pathname === '/products' && !activeCategory && !activePattern && !saved) || pathname === '/'
              : pathname === item.href;
        return (
          <Link
            key={`${item.href}-${item.label}`}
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

/**
 * Storefront header rebuilt on the VibeKit base: glass sticky chrome, pill
 * navigation, magnetic cart pill, the new pill search box and the mobile card
 * drawer. All existing routes, auth modal and favourite/cart counts are kept.
 */
export function VibeSiteHeader() {
  const pathname = usePathname();
  const { items } = useCart();
  const { saved } = useSaved();
  const { count: compareCount } = useCompare();
  const { categories } = useStoreCategories();
  const { user } = useSession();
  const { openAuth } = useAuthModal();
  const { unreadCount } = useNotifications();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navSource = categories.length > 0 ? categories : fallbackCategories;
  const categoryLinks = navSource
    .filter((category) => category.isActive)
    .map((category) => ({
      label: category.title,
      href: categoryHref(category.slug),
      category: category.slug,
    }));
  const navItems: NavItem[] = [
    { label: 'همه محصولات', href: '/products' },
    ...categoryLinks,
    ...storePatterns.map((pattern) => ({ label: pattern, href: patternHref(pattern), pattern })),
    { label: 'درباره هاون', href: '/about' },
  ];
  const drawerCategories = [
    ...navSource
      .filter((category) => category.isActive)
      .map((category) => ({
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

      <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="section-shell header-main">
          <button
            type="button"
            className="icon-button mobile-only"
            aria-label="باز کردن منو"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={21} />
          </button>

          <Link href="/" className="wordmark" aria-label="هاون، صفحه اصلی">
            هاون
            <span>لباس روزمره، به سبک خودت</span>
          </Link>

          <div className="header-search desktop-only">
            <VibeSearchBox placeholder="نام محصول، رنگ یا طرح را جستجو کن…" showShortcut />
          </div>

          <div className="header-actions">
            <Link className="header-action desktop-only" href="/products?saved=1" aria-label="علاقه‌مندی‌ها">
              <span className="action-icon">
                <Heart size={20} />
                {saved.length > 0 ? <b key={saved.length} className="count-badge">{saved.length.toLocaleString('fa-IR')}</b> : null}
              </span>
              <span>علاقه‌مندی‌ها</span>
            </Link>

            <Link className="header-action desktop-only compare-action" href="/compare" aria-label="مقایسهٔ محصولات">
              <span className="action-icon">
                <ArrowLeftRight size={19} />
                {compareCount > 0 ? <b key={compareCount} className="count-badge">{compareCount.toLocaleString('fa-IR')}</b> : null}
              </span>
              <span>مقایسه</span>
            </Link>

            {user ? (
              <Link
                className="header-action notification-action"
                href="/account/notifications"
                aria-label={
                  unreadCount > 0
                    ? `اعلان‌ها، ${unreadCount.toLocaleString('fa-IR')} خوانده‌نشده`
                    : 'اعلان‌ها'
                }
              >
                <span className="action-icon">
                  <Bell size={20} />
                  {unreadCount > 0 ? (
                    <b key={unreadCount} className="count-badge">
                      {unreadCount.toLocaleString('fa-IR')}
                    </b>
                  ) : null}
                </span>
                <span>اعلان‌ها</span>
              </Link>
            ) : null}

            {user ? (
              <Link className="header-action desktop-only" href="/account" aria-label="حساب من">
                <span className="action-icon">
                  <UserRound size={20} />
                </span>
                <span>حساب من</span>
              </Link>
            ) : (
              <button
                type="button"
                className="header-action desktop-only"
                aria-label="ورود به حساب"
                onClick={() => openAuth('login')}
              >
                <span className="action-icon">
                  <UserRound size={20} />
                </span>
                <span>ورود / ثبت‌نام</span>
              </button>
            )}

            <Magnetic strength={0.22}>
              <Link className="header-action cart-action" href="/cart" aria-label="سبد خرید">
                <span className="action-icon">
                  <ShoppingBag size={19} />
                  {cartCount > 0 ? <b key={cartCount} className="count-badge">{cartCount.toLocaleString('fa-IR')}</b> : null}
                </span>
                <span className="desktop-only">سبد خرید</span>
              </Link>
            </Magnetic>
          </div>
        </div>

        <div className="mobile-store-search">
          <VibeSearchBox placeholder="جستجو در هاون" />
        </div>

        <nav className="section-shell retail-nav" aria-label="دسته‌بندی محصولات">
          <Suspense fallback={<NavLinks items={navItems} activeCategory={null} activePattern={null} saved={false} />}>
            <ActiveNavLinks items={navItems} />
          </Suspense>
        </nav>
      </header>

      {menuOpen ? (
        <div className="menu-overlay" role="dialog" aria-modal="true" aria-label="منوی اصلی">
          <button type="button" className="menu-backdrop" aria-label="بستن منو" onClick={() => setMenuOpen(false)} />
          <aside className="mobile-menu">
            <div className="mobile-menu-head">
              <span className="mobile-menu-brand">
                هاون
                <small>لباس روزمره، به سبک خودت</small>
              </span>
              <button
                type="button"
                className="icon-button"
                aria-label="بستن منو"
                onClick={() => setMenuOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="menu-scroll">
              <p className="menu-title">دسته‌بندی‌ها</p>
              <div className="menu-cats">
                {drawerCategories.map((category) => (
                  <Link
                    key={category.href}
                    href={category.href}
                    className="menu-cat"
                    onClick={() => setMenuOpen(false)}
                  >
                    <span className="menu-cat-img">
                      {category.image ? <Image src={category.image} alt="" fill sizes="56px" /> : null}
                    </span>
                    <span>{category.label}</span>
                  </Link>
                ))}
              </div>

              <p className="menu-title">هاون</p>
              <nav className="menu-links" aria-label="منوی موبایل">
                {navItems
                  .filter((item) => !item.category && !item.pattern)
                  .map((item) => (
                    <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
                      {item.label}
                      <ArrowLeft size={15} aria-hidden="true" />
                    </Link>
                  ))}
              </nav>

              <div className="mobile-menu-actions">
                {user ? (
                  <Link href="/account" onClick={() => setMenuOpen(false)}>
                    <UserRound size={18} /> حساب من
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      openAuth('login');
                    }}
                  >
                    <UserRound size={18} /> ورود / ثبت‌نام
                  </button>
                )}
                <Link href="/products?saved=1" onClick={() => setMenuOpen(false)}>
                  <Heart size={18} /> علاقه‌مندی‌ها
                  {saved.length > 0 ? <b className="menu-count">{saved.length.toLocaleString('fa-IR')}</b> : null}
                </Link>
                <Link href="/compare" onClick={() => setMenuOpen(false)}>
                  <ArrowLeftRight size={18} /> مقایسهٔ محصولات
                  {compareCount > 0 ? <b className="menu-count">{compareCount.toLocaleString('fa-IR')}</b> : null}
                </Link>
                <Link href="/cart" onClick={() => setMenuOpen(false)}>
                  <ShoppingBag size={18} /> سبد خرید
                  {cartCount > 0 ? <b className="menu-count">{cartCount.toLocaleString('fa-IR')}</b> : null}
                </Link>
              </div>
            </div>

            <p className="mobile-menu-note">
              پاسخ پرسش‌هایت را از <a href={`mailto:${supportEmail}`}>ایمیل پشتیبانی</a> بگیر.
            </p>
          </aside>
        </div>
      ) : null}
    </>
  );
}

/** Snackbar that confirms an add-to-cart from the homepage quick-add sheet. */
export function VibeCartToast() {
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
