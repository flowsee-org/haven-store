'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Info,
  Keyboard,
  Loader2,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { products as mockProducts } from '@/lib/mock-products';
import type {
  AdminCustomer,
  AdminOrderSummary,
  AdminProduct,
  DashboardData,
  ProductFormData,
  TabId,
} from '@/components/admin/types';
import { AdminLogin } from '@/components/admin/AdminLogin';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminTopbar } from '@/components/admin/AdminTopbar';
import { OverviewTab } from '@/components/admin/OverviewTab';
import { OrdersTab } from '@/components/admin/OrdersTab';
import { ProductsTab } from '@/components/admin/ProductsTab';
import { CustomersTab } from '@/components/admin/CustomersTab';
import { PaymentsTab } from '@/components/admin/PaymentsTab';
import { DiscountsTab } from '@/components/admin/DiscountsTab';
import { ProductFormModal } from '@/components/admin/ProductFormModal';
import {
  AdminErrorState,
  ConfirmDialog,
  EmptyState,
  ProductThumb,
  Spinner,
  StatusBadge,
} from '@/components/admin/admin-primitives';
import {
  RANGE_OPTIONS,
  parseRangeDays,
  type RangeDays,
} from '@/lib/admin/order-status';
import { formatNumber, formatToman } from '@/lib/admin/format';
import { Input } from '@/components/ui/input';
import { Button as VibeButton } from '@/components/ui/button';

const TAB_IDS: TabId[] = ['overview', 'orders', 'products', 'customers', 'payments', 'discounts'];
const isTabId = (value: string): value is TabId => TAB_IDS.includes(value as TabId);

const MOCK_ADMIN_PRODUCTS: AdminProduct[] = mockProducts.map((product) => ({
  id: product.slug,
  slug: product.slug,
  title: product.name,
  description: product.description,
  category: product.category,
  categorySlug: product.categorySlug ?? product.category,
  pattern: product.badge,
  basePrice: product.price || 0,
  images: [product.image, ...product.gallery],
  isActive: true,
  isMock: true,
  variants: product.color.flatMap((hex) =>
    ['S', 'M', 'L', 'XL'].map((size) => ({
      colorHex: hex,
      colorName: '',
      size,
      stock: 0,
      priceDiff: 0,
    }))
  ),
}));

type Toast = { id: number; message: string; type: 'success' | 'error' | 'info' };
type AuthState = 'checking' | 'authenticated' | 'anonymous' | 'error';

export default function AdminPage() {
  const [authState, setAuthState] = useState<AuthState>('checking');
  const [sessionRetryKey, setSessionRetryKey] = useState(0);
  const [adminUsername, setAdminUsername] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [data, setData] = useState<DashboardData | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [range, setRange] = useState<RangeDays>(7);

  const [dbProducts, setDbProducts] = useState<AdminProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);

  const [tab, setTab] = useState<TabId>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [orderQuery, setOrderQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [productQuery, setProductQuery] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductFormData | null>(null);

  const [toast, setToast] = useState<Toast | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchOrders, setSearchOrders] = useState<AdminOrderSummary[]>([]);
  const [searchCustomers, setSearchCustomers] = useState<AdminCustomer[]>([]);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const hashReady = useRef(false);
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback((message: string, type: Toast['type'] = 'success') => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, [toast]);

  const handleSessionExpired = useCallback(() => {
    setAuthState('anonymous');
    setAdminUsername('');
    setData(null);
    setDbProducts([]);
    setSidebarOpen(false);
    setSearchOpen(false);
    notify('نشست مدیریتت تمام شده. دوباره وارد شو.', 'error');
  }, [notify]);

  const loadDashboard = useCallback(
    async (days: RangeDays) => {
      setDashboardLoading(true);
      setDashboardError('');
      try {
        const response = await fetch(`/api/admin/dashboard?range=${days}`, { cache: 'no-store' });
        if (response.status === 401) {
          handleSessionExpired();
          return;
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error ?? 'اطلاعات فروشگاه دریافت نشد. اتصال را بررسی کن و دوباره تلاش کن.');
        setData(body);
        setLastUpdated(new Date(body.updatedAt ?? Date.now()));
      } catch (err) {
        setDashboardError(err instanceof Error ? err.message : 'ارتباط با پایگاه داده برقرار نشد.');
      } finally {
        setDashboardLoading(false);
      }
    },
    [handleSessionExpired]
  );

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    try {
      const response = await fetch('/api/admin/products', { cache: 'no-store' });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? 'محصولات دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.');
      setDbProducts(body.products ?? []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'محصولات دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.', 'error');
    } finally {
      setProductsLoading(false);
    }
  }, [handleSessionExpired, notify]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/admin/session', { cache: 'no-store' });
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (body.authenticated) {
          setAdminUsername(body.username ?? '');
          setAuthState('authenticated');
          void loadDashboard(7);
          void loadProducts();
        } else {
          setAuthState('anonymous');
        }
      } catch {
        if (!cancelled) setAuthState('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadDashboard, loadProducts, sessionRetryKey]);

  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash.slice(1);
      if (isTabId(hash)) setTab(hash);
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  useEffect(() => {
    if (!hashReady.current) {
      hashReady.current = true;
      return;
    }
    const next = `#${tab}`;
    if (window.location.hash !== next) {
      window.history.replaceState(null, '', next);
    }
  }, [tab]);

  useEffect(() => {
    const shouldLock = sidebarOpen || searchOpen;
    if (!shouldLock) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [sidebarOpen, searchOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === 'Escape') {
        setSearchOpen(false);
        setSidebarOpen(false);
        setHelpOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchOrders([]);
      setSearchCustomers([]);
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      try {
        const [ordersResponse, customersResponse] = await Promise.all([
          fetch(`/api/admin/orders?q=${encodeURIComponent(query)}&pageSize=5`, {
            cache: 'no-store',
            signal: controller.signal,
          }),
          fetch(`/api/admin/customers?q=${encodeURIComponent(query)}&pageSize=5`, {
            cache: 'no-store',
            signal: controller.signal,
          }),
        ]);

        if (ordersResponse.status === 401 || customersResponse.status === 401) {
          handleSessionExpired();
          return;
        }

        const [ordersBody, customersBody] = await Promise.all([
          ordersResponse.json().catch(() => ({})),
          customersResponse.json().catch(() => ({})),
        ]);
        setSearchOrders(ordersBody.orders ?? []);
        setSearchCustomers(customersBody.customers ?? []);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setSearchOrders([]);
          setSearchCustomers([]);
        }
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, searchOpen, handleSessionExpired]);

  const handleLogin = async (username: string, password: string) => {
    setLoginLoading(true);
    setLoginError('');
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? 'ورود به پنل انجام نشد. نام کاربری و رمز عبورت را بررسی کن و دوباره تلاش کن.');
      setAdminUsername(body.username ?? username);
      setAuthState('authenticated');
      await loadDashboard(range);
      void loadProducts();
      notify('خوش آمدی؛ به داشبورد مدیریت منتقل شدی.');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'ورود به پنل انجام نشد. نام کاربری و رمز عبورت را بررسی کن و دوباره تلاش کن.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch {
      /* the local session is cleared even if the request fails */
    } finally {
      setLoggingOut(false);
      setLogoutConfirmOpen(false);
      setAuthState('anonymous');
      setAdminUsername('');
      setData(null);
      setDbProducts([]);
      setTab('overview');
      notify('از حساب مدیریت خارج شدی.', 'info');
    }
  };

  const handleTabChange = (nextTab: TabId) => {
    setTab(nextTab);
    setSidebarOpen(false);
  };

  const handleRangeChange = (nextRange: RangeDays) => {
    setRange(nextRange);
    void loadDashboard(nextRange);
  };

  const handleRefresh = () => {
    void loadDashboard(range);
    void loadProducts();
  };

  const openTheme = () => {
    setTab('overview');
    setSidebarOpen(false);
    window.setTimeout(() => {
      document.getElementById('theme-picker')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const openOrder = (orderId: string) => {
    setOrderQuery(orderId);
    setOrderStatusFilter('ALL');
    handleTabChange('orders');
  };

  const openProductModal = (product: AdminProduct | null) => {
    if (!product) {
      setEditingProduct(null);
    } else {
      setEditingProduct({
        id: product.isMock ? undefined : product.id,
        slug: product.isMock ? undefined : product.slug,
        title: product.title,
        description: product.description ?? '',
        category: product.categorySlug ?? product.category,
        pattern: product.pattern ?? 'ساده',
        basePrice: product.basePrice || 0,
        images: product.images?.length ? product.images : [''],
        isActive: product.isActive ?? true,
        variants: product.variants?.length
          ? product.variants.map((variant) => ({
              colorName: variant.colorName,
              colorHex: variant.colorHex,
              size: variant.size,
              stock: variant.stock ?? 0,
              priceDiff: variant.priceDiff ?? 0,
            }))
          : [
              {
                colorName: 'مشکی',
                colorHex: '#1f2937',
                size: 'M',
                stock: 10,
                priceDiff: 0,
              },
            ],
      });
    }
    setProductModalOpen(true);
  };

  const handleProductSaved = (message: string) => {
    notify(message);
    void loadProducts();
    void loadDashboard(range);
  };

  const handleDeleteProduct = async (product: AdminProduct) => {
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, { method: 'DELETE' });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? 'حذف محصول انجام نشد. دوباره تلاش کن.');
      notify(`محصول «${product.title}» حذف شد.`);
      await loadProducts();
      void loadDashboard(range);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'حذف محصول انجام نشد. دوباره تلاش کن.', 'error');
      throw err;
    }
  };

  const handleToggleActive = async (product: AdminProduct, next: boolean) => {
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: next }),
      });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? 'وضعیت محصول تغییر نکرد. دوباره تلاش کن.');
      setDbProducts((current) =>
        current.map((item) => (item.id === product.id ? { ...item, isActive: next } : item))
      );
      notify(next ? 'محصول در فروشگاه فعال شد.' : 'محصول از فروشگاه غیرفعال شد.');
      void loadDashboard(range);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'وضعیت محصول تغییر نکرد. دوباره تلاش کن.', 'error');
    }
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery('');
    setSearchOrders([]);
    setSearchCustomers([]);
  };

  const searchProductResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (query.length < 2) return [];
    const source = dbProducts.length ? dbProducts : MOCK_ADMIN_PRODUCTS;
    return source
      .filter((product) =>
        `${product.title} ${product.category} ${product.categorySlug ?? ''} ${product.pattern ?? ''} ${product.slug}`
          .toLowerCase()
          .includes(query)
      )
      .slice(0, 5);
  }, [searchQuery, dbProducts]);

  const displayedProducts = dbProducts.length ? dbProducts : MOCK_ADMIN_PRODUCTS;
  const pendingOrders = data?.stats.pendingOrders ?? 0;
  const lowStockCount = data?.inventory.lowStockCount ?? 0;

  if (authState === 'checking') {
    return (
      <main className="admin-boot">
        <span className="admin-brand-icon" aria-hidden="true">
          h
        </span>
        <Loader2 size={22} className="admin-spin" aria-hidden="true" />
        <strong>در حال بررسی نشست مدیریت…</strong>
        <p>چند لحظه صبر کن.</p>
      </main>
    );
  }

  if (authState === 'error') {
    return (
      <main className="admin-boot">
        <span className="admin-error-icon">
          <AlertCircle size={24} />
        </span>
        <strong>ارتباط با پنل مدیریت برقرار نشد</strong>
        <p>اتصال شبکه یا وضعیت سرور را بررسی کن و دوباره تلاش کن.</p>
        <VibeButton
          variant="default"
          type="button"
          className="admin-button admin-button-primary"
          onClick={() => {
            setAuthState('checking');
            setSessionRetryKey((key) => key + 1);
          }}
        >
          <RefreshCw size={15} /> تلاش دوباره
        </VibeButton>
      </main>
    );
  }

  if (authState === 'anonymous') {
    return <AdminLogin onSubmit={handleLogin} loading={loginLoading} error={loginError} />;
  }

  return (
    <main id="main" className="admin-shell">
      <AdminSidebar
        tab={tab}
        onTabChange={handleTabChange}
        username={adminUsername}
        pendingOrders={pendingOrders}
        lowStockCount={lowStockCount}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenTheme={openTheme}
        onLogout={() => setLogoutConfirmOpen(true)}
      />

      <section className="admin-main">
        <AdminTopbar
          tab={tab}
          username={adminUsername}
          refreshing={dashboardLoading}
          lastUpdated={lastUpdated}
          pendingOrders={pendingOrders}
          lowStockCount={lowStockCount}
          onMenu={() => setSidebarOpen(true)}
          onRefresh={handleRefresh}
          onOpenSearch={() => setSearchOpen(true)}
          onNavigate={handleTabChange}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenTheme={openTheme}
          onRequestLogout={() => setLogoutConfirmOpen(true)}
        />

        <div className="admin-content">
          {dashboardError && data && (
            <div className="admin-demo-note admin-inline-error" role="alert">
              <AlertCircle size={15} /> {dashboardError} — نمایش آخرین داده‌های دریافت‌شده.
            </div>
          )}

          {tab === 'overview' &&
            (data ? (
              <OverviewTab
                data={data}
                range={range}
                onRangeChange={handleRangeChange}
                onRefresh={handleRefresh}
                refreshing={dashboardLoading}
                onNavigate={handleTabChange}
                onOpenOrder={openOrder}
                onAddProduct={() => openProductModal(null)}
              />
            ) : dashboardLoading ? (
              <AdminOverviewSkeleton />
            ) : (
              <AdminErrorState
                message={dashboardError || 'اطلاعات داشبورد در دسترس نیست. اتصال را بررسی کن و دوباره تلاش کن.'}
                onRetry={() => void loadDashboard(range)}
              />
            ))}

          {tab === 'orders' && (
            <OrdersTab
              query={orderQuery}
              onQueryChange={setOrderQuery}
              statusFilter={orderStatusFilter}
              onStatusFilterChange={setOrderStatusFilter}
              onUnauthorized={handleSessionExpired}
              notify={notify}
              onOrderUpdated={() => void loadDashboard(range)}
            />
          )}

          {tab === 'products' && (
            <ProductsTab
              products={displayedProducts}
              loading={productsLoading}
              query={productQuery}
              onQueryChange={setProductQuery}
              onRefresh={() => void loadProducts()}
              onAdd={() => openProductModal(null)}
              onEdit={(product) => openProductModal(product)}
              onDelete={handleDeleteProduct}
              onToggleActive={handleToggleActive}
            />
          )}

          {tab === 'customers' && (
            <CustomersTab
              query={customerQuery}
              onQueryChange={setCustomerQuery}
              onUnauthorized={handleSessionExpired}
              onViewOrders={(phone) => {
                setOrderQuery(phone);
                setOrderStatusFilter('ALL');
                handleTabChange('orders');
              }}
            />
          )}

          {tab === 'payments' && (
            <PaymentsTab
              paymentMethods={data?.paymentMethods ?? []}
              rangeLabel={data?.rangeLabel ?? '۷ روز گذشته'}
              onUnauthorized={handleSessionExpired}
              onPaymentVerified={() => void loadDashboard(range)}
            />
          )}

          {tab === 'discounts' && <DiscountsTab onUnauthorized={handleSessionExpired} />}
        </div>
      </section>

      {productModalOpen && (
        <ProductFormModal
          initialData={editingProduct}
          onClose={() => {
            setProductModalOpen(false);
            setEditingProduct(null);
          }}
          onSaved={handleProductSaved}
          onUnauthorized={handleSessionExpired}
        />
      )}

      <ConfirmDialog
        open={logoutConfirmOpen}
        title="خروج از حساب مدیریت"
        description="برای ادامه باید دوباره نام کاربری و رمز عبور را وارد کنی."
        confirmLabel="خروج از حساب"
        loading={loggingOut}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => void handleLogout()}
      />

      {searchOpen && (
        <div
          className="admin-search-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeSearch();
          }}
        >
          <div className="admin-search-modal" role="dialog" aria-modal="true" aria-label="جستجوی سراسری">
            <div className="admin-search-input-row">
              <Search size={19} aria-hidden="true" />
              <Input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="جستجوی سفارش، مشتری یا محصول…"
                aria-label="جستجوی سراسری"
              />
              {searchLoading ? <Spinner size={16} /> : <kbd>Esc</kbd>}
              <VibeButton variant="ghost" size="icon" className="admin-icon-button" onClick={closeSearch} aria-label="بستن جستجو">
                <X size={17} />
              </VibeButton>
            </div>

            <div className="admin-search-results">
              {searchQuery.trim().length < 2 ? (
                <div className="admin-search-hint">
                  <Keyboard size={20} />
                  <strong>جستجوی سریع در پنل</strong>
                  <p>حداقل دو حرف از شماره سفارش، نام مشتری یا نام محصول را بنویس.</p>
                  <span>میانبر: Ctrl + K</span>
                </div>
              ) : searchLoading && !searchOrders.length && !searchCustomers.length ? (
                <div className="admin-search-loading">
                  <Spinner size={18} /> در حال جستجو…
                </div>
              ) : searchOrders.length || searchCustomers.length || searchProductResults.length ? (
                <>
                  {searchOrders.length > 0 && (
                    <div className="admin-search-group">
                      <p>
                        <ShoppingCart size={14} /> سفارش‌ها
                      </p>
                      {searchOrders.map((order) => (
                        <VibeButton
                          variant="ghost"
                          type="button"
                          key={order.id}
                          className="admin-search-result h-auto"
                          onClick={() => {
                            setOrderQuery(order.id);
                            setOrderStatusFilter('ALL');
                            handleTabChange('orders');
                            closeSearch();
                          }}
                        >
                          <span className="admin-search-result-icon">
                            <ShoppingCart size={16} />
                          </span>
                          <span>
                            <strong dir="ltr">{order.id}</strong>
                            <small>
                              {order.customer} · {formatToman(order.amount)}
                            </small>
                          </span>
                          <StatusBadge status={order.statusCode} label={order.status} />
                        </VibeButton>
                      ))}
                    </div>
                  )}

                  {searchCustomers.length > 0 && (
                    <div className="admin-search-group">
                      <p>
                        <UserRound size={14} /> مشتری‌ها
                      </p>
                      {searchCustomers.map((customer) => (
                        <VibeButton
                          variant="ghost"
                          type="button"
                          key={customer.phone}
                          className="admin-search-result h-auto"
                          onClick={() => {
                            setOrderQuery(customer.phone);
                            setOrderStatusFilter('ALL');
                            handleTabChange('orders');
                            closeSearch();
                          }}
                        >
                          <span className="admin-search-result-icon">
                            <UserRound size={16} />
                          </span>
                          <span>
                            <strong>{customer.name}</strong>
                            <small dir="ltr">{customer.phone}</small>
                          </span>
                          <small>{formatNumber(customer.orderCount)} سفارش</small>
                        </VibeButton>
                      ))}
                    </div>
                  )}

                  {searchProductResults.length > 0 && (
                    <div className="admin-search-group">
                      <p>
                        <Package size={14} /> محصول‌ها
                      </p>
                      {searchProductResults.map((product) => (
                        <VibeButton
                          variant="ghost"
                          type="button"
                          key={product.id}
                          className="admin-search-result h-auto"
                          onClick={() => {
                            setProductQuery(product.title);
                            handleTabChange('products');
                            closeSearch();
                          }}
                        >
                          <ProductThumb src={product.images?.[0]} alt={product.title} />
                          <span>
                            <strong>{product.title}</strong>
                            <small>
                              {product.category} · {formatToman(product.basePrice)}
                            </small>
                          </span>
                          {product.isMock ? <small>پیش‌فرض</small> : <small>{formatNumber(product.variants.length)} تنوع</small>}
                        </VibeButton>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <EmptyState
                  icon={Search}
                  title="نتیجه‌ای پیدا نشد"
                  description="عبارت دیگری را امتحان کن؛ می‌توانی شماره سفارش یا موبایل مشتری را هم جستجو کنی."
                />
              )}
            </div>

            <div className="admin-search-foot">
              <span>
                <Sparkles size={13} /> جستجو در سفارش‌ها، مشتریان و محصولات
              </span>
              <span>
                <kbd>Ctrl K</kbd> باز کردن · <kbd>Esc</kbd> بستن
              </span>
            </div>
          </div>
        </div>
      )}

      {helpOpen && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setHelpOpen(false);
          }}
        >
          <div className="admin-modal admin-help-modal" role="dialog" aria-modal="true" aria-labelledby="admin-help-title">
            <header className="admin-modal-head">
              <div>
                <span className="admin-eyebrow">راهنمای سریع</span>
                <h2 id="admin-help-title">مدیریت فروشگاه هاون</h2>
              </div>
              <VibeButton variant="ghost" size="icon" type="button" className="admin-icon-button" onClick={() => setHelpOpen(false)} aria-label="بستن راهنما">
                <X size={18} />
              </VibeButton>
            </header>
            <div className="admin-modal-body">
              <div className="admin-help-list">
                <div>
                  <span className="admin-help-icon">
                    <ShoppingCart size={17} />
                  </span>
                  <div>
                    <strong>وضعیت سفارش‌ها</strong>
                    <p>فقط مسیرهای مجاز در فهرست هر سفارش نمایش داده می‌شوند. لغو یا مرجوع کردن سفارش، موجودی اقلام را به انبار برمی‌گرداند.</p>
                  </div>
                </div>
                <div>
                  <span className="admin-help-icon">
                    <Package size={17} />
                  </span>
                  <div>
                    <strong>محصولات و موجودی</strong>
                    <p>هر ترکیب رنگ و سایز یک تنوع مستقل است. محصول غیرفعال در ویترین فروشگاه دیده نمی‌شود.</p>
                  </div>
                </div>
                <div>
                  <span className="admin-help-icon">
                    <CreditCard size={17} />
                  </span>
                  <div>
                    <strong>پرداخت‌ها</strong>
                    <p>مبلغ فروش فقط از سفارش‌های پرداخت‌شده محاسبه می‌شود. روش پرداخت و زمان پرداخت برای هر تراکنش ثبت می‌شود.</p>
                  </div>
                </div>
                <div>
                  <span className="admin-help-icon">
                    <ShieldCheck size={17} />
                  </span>
                  <div>
                    <strong>نشست امن</strong>
                    <p>نشست مدیریت امن نگه داشته می‌شود؛ وقتی مدتش تمام شود، به صفحه ورود برمی‌گردی.</p>
                  </div>
                </div>
              </div>
              <div className="admin-help-shortcuts">
                <strong>میانبرهای صفحه</strong>
                <span>
                  <kbd>Ctrl K</kbd> جستجوی سراسری
                </span>
                <span>
                  <kbd>Esc</kbd> بستن پنجره‌ها
                </span>
              </div>
            </div>
            <footer className="admin-modal-foot">
              <VibeButton variant="default" type="button" className="admin-button admin-button-primary" onClick={() => setHelpOpen(false)}>
                متوجه شدم
              </VibeButton>
            </footer>
          </div>
        </div>
      )}

      {toast && (
        <div className="admin-toast-region" aria-live="polite" aria-atomic="true">
          <div className={`admin-toast ${toast.type}`} key={toast.id}>
            <span className="admin-toast-icon">
              {toast.type === 'success' ? <CheckCircle2 size={18} /> : toast.type === 'error' ? <AlertCircle size={18} /> : <Info size={18} />}
            </span>
            <span>{toast.message}</span>
            <VibeButton variant="ghost" size="icon" type="button" onClick={() => setToast(null)} aria-label="بستن پیام">
              <X size={14} />
            </VibeButton>
          </div>
        </div>
      )}
    </main>
  );
}

function AdminOverviewSkeleton() {
  return (
    <div className="admin-overview admin-overview-skeleton" aria-busy="true" aria-label="در حال دریافت داشبورد">
      <div className="admin-page-heading">
        <div>
          <span className="admin-skeleton-line short" />
          <span className="admin-skeleton-line title" />
          <span className="admin-skeleton-line medium" />
        </div>
        <span className="admin-skeleton-line button" />
      </div>
      <div className="admin-stats-grid">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="admin-stat-card admin-skeleton-card">
            <span className="admin-skeleton-line medium" />
            <span className="admin-skeleton-line title" />
            <span className="admin-skeleton-line short" />
          </div>
        ))}
      </div>
      <div className="admin-panels">
        <div className="admin-panel admin-skeleton-panel" />
        <div className="admin-panel admin-skeleton-panel" />
      </div>
      <div className="admin-panel admin-skeleton-panel tall" />
    </div>
  );
}
