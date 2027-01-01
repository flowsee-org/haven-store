'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Headset,
  Heart,
  Home,
  LayoutGrid,
  ShoppingBag,
  UserRound,
} from '@/components/ui/hugeicons';
import { useCart, useSaved, useStoreCategories } from './retail-client';
import { Button as VibeButton } from '@/components/ui/button';
import { AuthModalProvider, useAuthModal, useSession, type AuthMode } from './auth-modal';
import { VibeSiteHeader, VibeCartToast } from '@/components/vibe/site-header';
import { categoryHref, storeCategories as serverCategories } from '@/lib/storefront';

const supportEmail = 'info@havenwear.ir';

const trustPoints = [
  { icon: Headset, title: 'پشتیبانی از طریق ایمیل', href: `mailto:${supportEmail}` },
  { icon: CreditCard, title: 'پرداخت کارت‌به‌کارت', href: '/cart' },
  { icon: ShoppingBag, title: 'مشاهده محصولات', href: '/products' },
  { icon: UserRound, title: 'سفارش‌های من', href: '/account' },
];

const fallbackCategories = serverCategories;

function Count({ value }: { value: number }) {
  if (!value) return null;
  return <b className="count-badge">{value.toLocaleString('fa-IR')}</b>;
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
      <p>سفارش‌هایت را ببین و وضعیت هر سفارش را پیگیری کن.</p>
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
          <Link href="/account">سفارش‌های من</Link>
          <Link href="/about#shipping">ارسال، پرداخت و تعویض</Link>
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

export function LuxuryButton({ children, href = '/products' }: { children: React.ReactNode; href?: string }) {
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
      <VibeSiteHeader />
      {children}
      <SiteFooter />
      <MobileTabBar />
      <VibeCartToast />
    </AuthModalProvider>
  );
}
