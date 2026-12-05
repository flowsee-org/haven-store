'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpLeft, Bell, Box, CalendarDays, ChevronDown, CircleHelp, CreditCard, LayoutDashboard, LogOut, Menu, MoreHorizontal, Package, Search, Settings2, ShoppingBag, ShoppingCart, Sparkles, Users, Wallet, Check, LockKeyhole, RefreshCw, Plus, Pencil, Trash2 } from 'lucide-react';
import { themes, useStoreTheme } from '@/components/ui/theme-provider';
import { products as mockProducts } from '@/lib/mock-products';
import ProductFormModal, { ProductFormData } from '@/components/admin/ProductFormModal';

const menu = [
  { title: 'داشبورد', icon: LayoutDashboard, active: true },
  { title: 'سفارش‌ها', icon: ShoppingCart },
  { title: 'محصولات', icon: Package },
  { title: 'مشتریان', icon: Users },
  { title: 'پرداخت‌ها', icon: CreditCard },
];

type DashboardData = {
  source?: 'database' | 'preview';
  stats: { revenue:number; revenueChange:number|null; orders:number; ordersChange:number|null; averageOrder:number; newCustomers:number };
  days: { label:string; revenue:number }[];
  paymentMethods: { name:string; count:number; amount:number; percent:number }[];
  recentOrders: { id:string; customer:string; item:string; amount:number; status:string; paymentStatus:string; date:string }[];
  inventory: { variants:number; availableUnits:number };
};

type AdminProductVariant = {
  id?: string;
  productId?: string;
  colorName: string;
  colorHex: string;
  size: string;
  stock: number;
  priceDiff?: number;
};

type AdminProduct = {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  category: string;
  pattern?: string | null;
  basePrice: number;
  images: string[];
  isActive: boolean;
  isMock?: boolean;
  variants: AdminProductVariant[];
};

const money = (amount:number) => new Intl.NumberFormat('fa-IR').format(Math.round(amount));
const toneForStatus = (status:string) => status.includes('ارسال') || status.includes('تحویل') ? 'green' : status.includes('آماده') ? 'amber' : status.includes('ناموفق') || status.includes('لغو') ? 'pink' : 'amber';

export default function AdminPage() {
  const { theme, setTheme } = useStoreTheme();
  const [tab, setTab] = useState('داشبورد');
  const range = '۷ روز گذشته';
  const [notice, setNotice] = useState('');
  const [token, setToken] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [data, setData] = useState<DashboardData|null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('همه');

  // استیت‌های مربوط به مدیریت محصولات واقعی در دیتابیس
  const [dbProducts, setDbProducts] = useState<AdminProduct[]>([]);
  const [editingProduct, setEditingProduct] = useState<ProductFormData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchProducts = async (key: string) => {
    try {
      const res = await fetch('/api/admin/products', {
        headers: { 'x-admin-token': key },
        cache: 'no-store',
      });
      if (res.ok) {
        const result = await res.json();
        setDbProducts(result.products || []);
      }
    } catch (err) {
      console.error('خطا در دریافت لیست محصولات:', err);
    }
  };

  const handleDeleteProduct = async (id: string, title: string) => {
    if (!confirm(`آیا از حذف محصول «${title}» مطمئن هستید؟`)) return;
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': accessToken },
      });
      if (res.ok) {
        setNotice(`محصول «${title}» با موفقیت حذف شد.`);
        void fetchProducts(accessToken);
      } else {
        const errBody = await res.json().catch(() => ({}));
        setNotice(errBody.error || 'خطا در حذف محصول.');
      }
    } catch {
      setNotice('خطا در حذف محصول.');
    }
  };

  const fetchDashboard = async (key:string) => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/dashboard', { headers: { Authorization: `Bearer ${key}` }, cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'دریافت اطلاعات فروشگاه ناموفق بود.');
      setData(body);
      setAccessToken(key);
      sessionStorage.setItem('haven-admin-key', key);
      void fetchProducts(key);
    } catch (e) { setData(null); setError(e instanceof Error ? e.message : 'ارتباط با پایگاه داده برقرار نشد.'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    const saved = sessionStorage.getItem('haven-admin-key');
    if (saved) void fetchDashboard(saved);
  }, []);

  const chartPoints = data?.days.map((day,index) => `${index*100},${180 - Math.round(day.revenue / Math.max(1,...data.days.map((item)=>item.revenue)) * 155)}`).join(' ') ?? '';
  const chartArea = data?.days.length ? `0,190 ${chartPoints} 640,190` : '';
  const paymentColors = ['var(--admin-accent)','#9bc8bb','#e8c77f','#b5a2dd','#dc8e9e'];
  let paymentOffset = 0;
  const paymentGradient = data?.paymentMethods.map((item,index)=>{const from=paymentOffset;paymentOffset+=item.percent;return `${paymentColors[index%paymentColors.length]} ${from}% ${paymentOffset}%`;}).join(', ') ?? '';
  const changeLabel = (value:number|null) => value===null ? 'داده‌ای برای مقایسه نیست' : `${value>0?'+':''}${money(value)}٪`;

  // اگر دیتابیس محصول داشت همان‌ها نمایش داده شوند، در غیر این صورت محصولات نمونه قبلی
  const usingDbProducts = dbProducts.length > 0;
  const displayedProducts: AdminProduct[] = usingDbProducts
    ? dbProducts
    : mockProducts.map((p) => ({
        id: p.slug,
        slug: p.slug,
        title: p.name,
        category: p.category,
        pattern: p.badge,
        basePrice: p.price || 0,
        images: [p.image],
        isActive: true,
        isMock: true,
        variants: p.color.map((hex) => ({ colorHex: hex, colorName: '', size: 'M', stock: 0, priceDiff: 0 })),
      }));

  if (!data) return <main className="admin-gate"><form className="admin-gate-card" onSubmit={(event)=>{event.preventDefault();void fetchDashboard(token);}}><span className="admin-brand-icon"><LockKeyhole size={23}/></span><span className="mini-label">HAVEN STORE</span><h1>ورود امن به داشبورد</h1><p>برای دیدن آمار واقعی فروشگاه، کلید مدیریتی سرور را وارد کن.</p><label htmlFor="admin-token">کلید دسترسی مدیریت</label><input id="admin-token" type="password" autoComplete="current-password" required value={token} onChange={(event)=>setToken(event.target.value)} placeholder="کلید تعریف‌شده در تنظیمات سرور"/><button className="primary-button" disabled={loading}>{loading?'در حال اتصال…':'اتصال به فروشگاه'} <ArrowDownLeft size={16}/></button>{error&&<div className="admin-gate-error">{error}</div>}<small>اگر هنوز کلیدی تنظیم نشده، مقدار ADMIN_DASHBOARD_TOKEN را در فایل محیطی سرور تعریف کن.</small><Link href="/">بازگشت به فروشگاه</Link></form></main>;

  return <main id="main" className="admin-shell">
    <aside className="admin-sidebar">
      <Link href="/" className="admin-brand"><span className="admin-brand-icon">h</span><span>هاون<small>پنل فروشگاه</small></span></Link>
      <div className="admin-store-switch"><span className="store-avatar">H</span><span>فروشگاه هاون<small>havenwear.ir</small></span><ChevronDown size={16}/></div>
      <p className="admin-overline">مدیریت فروشگاه</p>
      <nav className="admin-menu">{menu.map(({title,icon:Icon})=><button type="button" key={title} className={tab===title?'active':''} onClick={()=>{setTab(title);setNotice('');}}><Icon size={18}/><span>{title}</span></button>)}</nav>
      <p className="admin-overline admin-design-title">ظاهر فروشگاه</p>
      <button className="admin-theme-shortcut" onClick={()=>document.getElementById('theme-picker')?.scrollIntoView({behavior:'smooth'})}><Sparkles size={18}/><span>قالب و رنگ‌ها</span><ArrowDownLeft size={15}/></button>
      <div className="admin-sidebar-bottom"><button onClick={()=>setNotice('راهنمای پنل فروشگاه هاون')}><CircleHelp size={18}/>راهنما</button><button onClick={()=>setNotice('تنظیمات پنل فروشگاه')}><Settings2 size={18}/>تنظیمات</button><Link href="/"><LogOut size={18}/>بازگشت به فروشگاه</Link><div className="admin-profile"><span className="profile-avatar">ه</span><span>مدیر هاون<small>مدیر فروشگاه</small></span><MoreHorizontal size={18}/></div></div>
    </aside>
    <section className="admin-main">
      <header className="admin-topbar"><button className="admin-mobile-menu" aria-label="باز کردن فهرست"><Menu size={20}/></button><div className="admin-breadcrumb">پنل مدیریت <span>/</span> <strong>{tab}</strong></div><div className="admin-top-actions"><button aria-label="به‌روزرسانی اطلاعات" onClick={()=>void fetchDashboard(accessToken)}><RefreshCw size={17}/></button><button aria-label="جستجو"><Search size={18}/></button><button aria-label="اعلان‌ها" className="admin-bell"><Bell size={18}/><i/></button><button aria-label="خروج امن" className="profile-avatar" onClick={()=>{sessionStorage.removeItem('haven-admin-key');setData(null);setAccessToken('')}}>ه</button></div></header>
      <div className="admin-content">
        <div className="admin-page-heading"><div><span className="admin-eyebrow">{new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'full'}).format(new Date())}</span><h1>سلام، مدیر هاون <span>☀️</span></h1><p>نمای کلی فروشگاهت را اینجا ببین.</p></div><span className="admin-date-button"><CalendarDays size={17}/>{range}<ChevronDown size={15}/></span></div>
        {notice&&<div className="admin-notice"><span>{notice}</span><button onClick={()=>setNotice('')}>متوجه شدم</button></div>}
        <div className="admin-demo-note">{usingDbProducts ? `متصل به پایگاه داده محصولات (${money(dbProducts.length)} محصول فعال در دیتابیس ثبت شده است).` : (data.source === 'preview' ? 'حالت پیش‌نمایش فعال است؛ برای شروع ثبت محصولات واقعی در دیتابیس، از تب محصولات روی «افزودن محصول جدید» کلیک کنید.' : 'داده‌ها مستقیم از سفارش‌ها، پرداخت‌ها، مشتریان و موجودی پایگاه داده خوانده می‌شوند.')}</div>

        {tab === 'محصولات' && (
          <section className="admin-panel admin-orders-panel">
            <div className="admin-panel-head">
              <div>
                <h2>لیست محصولات فروشگاه ({money(displayedProducts.length)})</h2>
                <p>{usingDbProducts ? 'مدیریت مستقیم محصولات، رنگ‌بندی، سایز و موجودی انبار' : 'کاتالوگ پیش‌فرض (با افزودن اولین محصول، دیتابیس فعال می‌شود)'}</p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="search"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="جستجوی محصول..."
                  style={{ padding: '0.45rem 0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-subtle, #e5e7eb)', fontSize: '0.875rem' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setIsModalOpen(true);
                  }}
                  className="primary-button"
                  style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Plus size={16} /> افزودن محصول جدید
                </button>
                <Link href="/products" className="admin-view-all">مشاهده فروشگاه</Link>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-orders-table">
                <thead>
                  <tr>
                    <th>تصویر</th>
                    <th>نام محصول</th>
                    <th>دسته‌بندی</th>
                    <th>طرح</th>
                    <th>رنگ‌ها و سایز</th>
                    <th>قیمت</th>
                    <th>عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedProducts
                    .filter((p) => !productQuery.trim() || `${p.title} ${p.category} ${p.pattern}`.includes(productQuery.trim()))
                    .map((p) => {
                      const uniqueColors = Array.from(new Set(p.variants?.map((v) => v.colorHex) || []));
                      const totalStock = p.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0;
                      return (
                        <tr key={p.id}>
                          <td>
                            <img
                              src={p.images?.[0] || '/placeholder.png'}
                              alt={p.title}
                              style={{ width: 42, height: 52, objectFit: 'cover', borderRadius: 6 }}
                            />
                          </td>
                          <td>
                            <strong>{p.title}</strong>
                            {!p.isMock && (
                              <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: 2 }}>
                                موجودی کل: {money(totalStock)} عدد ({p.variants?.length || 0} تنوع)
                              </div>
                            )}
                          </td>
                          <td>{p.category}</td>
                          <td><span className="order-status green"><i />{p.pattern || 'ساده'}</span></td>
                          <td>
                            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                              {uniqueColors.map((c) => (
                                <span
                                  key={c}
                                  style={{ width: 14, height: 14, borderRadius: '50%', background: c, border: '1px solid rgba(0,0,0,0.15)', display: 'inline-block' }}
                                />
                              ))}
                            </div>
                          </td>
                          <td>{p.basePrice ? `${money(p.basePrice)} تومان` : 'به‌زودی'}</td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct({
                                    id: p.isMock ? undefined : p.id,
                                    title: p.title,
                                    description: p.description || '',
                                    category: p.category,
                                    pattern: p.pattern || 'ساده',
                                    basePrice: p.basePrice || 0,
                                    images: p.images || [],
                                    isActive: p.isActive ?? true,
                                    variants: p.variants?.length
                                      ? p.variants.map((v) => ({
                                          ...v,
                                          priceDiff: v.priceDiff ?? 0,
                                        }))
                                      : [{ colorName: 'مشکی', colorHex: '#1f2937', size: 'M', stock: 10, priceDiff: 0 }],
                                  });
                                  setIsModalOpen(true);
                                }}
                                className="admin-view-all"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}
                                title={p.isMock ? 'انتقال به دیتابیس و ویرایش' : 'ویرایش محصول'}
                              >
                                <Pencil size={13} /> {p.isMock ? 'ثبت و ویرایش' : 'ویرایش'}
                              </button>

                              {!p.isMock && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteProduct(p.id, p.title)}
                                  className="admin-view-all"
                                  style={{ color: '#e11d48', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}
                                  title="حذف محصول"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}

                              <Link href={`/products/${p.slug}`} className="admin-view-all">مشاهده</Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'سفارش‌ها' && (
          <section className="admin-panel admin-orders-panel">
            <div className="admin-panel-head">
              <div>
                <h2>مدیریت سفارش‌ها ({money(data.recentOrders.length)})</h2>
                <p>لیست سفارش‌های ثبت‌شده و وضعیت پرداخت</p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  style={{ padding: '0.45rem 0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-subtle, #e5e7eb)', fontSize: '0.875rem' }}
                >
                  <option value="همه">همه وضعیت‌ها</option>
                  <option value="ارسال شده">ارسال شده</option>
                  <option value="در حال آماده‌سازی">در حال آماده‌سازی</option>
                  <option value="تحویل شده">تحویل شده</option>
                  <option value="در انتظار پرداخت">در انتظار پرداخت</option>
                </select>
                <button className="admin-view-all" onClick={() => void fetchDashboard(accessToken)}>به‌روزرسانی <RefreshCw size={14} /></button>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-orders-table">
                <thead><tr><th>شماره سفارش</th><th>مشتری</th><th>محصول</th><th>مبلغ</th><th>وضعیت</th><th>ثبت</th></tr></thead>
                <tbody>
                  {data.recentOrders
                    .filter((o) => orderStatusFilter === 'همه' || o.status === orderStatusFilter)
                    .map((order) => (
                      <tr key={order.id}>
                        <td className="order-id">{order.id}</td>
                        <td><span className="order-customer-avatar">{order.customer[0]}</span>{order.customer}</td>
                        <td>{order.item}</td>
                        <td>{money(order.amount)} <small>تومان</small></td>
                        <td><span className={`order-status ${toneForStatus(order.status)}`}><i />{order.status}</span></td>
                        <td>{order.date}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'مشتریان' && (
          <section className="admin-panel admin-orders-panel">
            <div className="admin-panel-head"><div><h2>مشتریان اخیر</h2><p>مشتریان ثبت‌شده در سفارش‌های اخیر</p></div></div>
            <div className="admin-table-wrap">
              <table className="admin-orders-table">
                <thead><tr><th>نام مشتری</th><th>آخرین سفارش</th><th>مبلغ</th><th>وضعیت</th></tr></thead>
                <tbody>
                  {data.recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td><span className="order-customer-avatar">{order.customer[0]}</span>{order.customer}</td>
                      <td>{order.item}</td>
                      <td>{money(order.amount)} <small>تومان</small></td>
                      <td><span className={`order-status ${toneForStatus(order.status)}`}><i />{order.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'پرداخت‌ها' && (
          <section className="admin-panel admin-orders-panel">
            <div className="admin-panel-head"><div><h2>تراکنش‌ها و درگاه‌های پرداخت</h2><p>گزارش روش‌های پرداخت موفق</p></div></div>
            <div className="admin-table-wrap">
              <table className="admin-orders-table">
                <thead><tr><th>درگاه پرداخت</th><th>تعداد تراکنش</th><th>مبلغ کل</th><th>سهم</th></tr></thead>
                <tbody>
                  {data.paymentMethods.map((m) => (
                    <tr key={m.name}>
                      <td><strong>{m.name}</strong></td>
                      <td>{money(m.count)}</td>
                      <td>{money(m.amount)} <small>تومان</small></td>
                      <td>{money(m.percent)}٪</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'داشبورد' && <>
        <div className="admin-stats-grid">{[
          {label:'فروش پرداخت‌شده',value:data.stats.revenue,delta:data.stats.revenueChange,icon:Wallet,tone:'pink',up:(data.stats.revenueChange??0)>=0,money:true},
          {label:'سفارش‌های ۷ روز',value:data.stats.orders,delta:data.stats.ordersChange,icon:ShoppingBag,tone:'violet',up:(data.stats.ordersChange??0)>=0},
          {label:'میانگین خرید پرداخت‌شده',value:data.stats.averageOrder,icon:Box,tone:'blue',money:true},
          {label:'مشتری‌های تازه',value:data.stats.newCustomers,icon:Users,tone:'gold'},
        ].map(({label,value,delta,icon:Icon,tone,up,money:showMoney})=><article key={label} className="admin-stat-card"><div className="admin-stat-top"><span>{label}</span><span className={`admin-stat-icon ${tone}`}><Icon size={18}/></span></div><div className="admin-stat-value">{money(value)}{showMoney&&<small>تومان</small>}</div><div className="admin-stat-foot">{delta===undefined?<span>براساس سفارش پرداخت‌شده</span>:<><span className={`admin-delta ${up?'positive':'negative'}`}>{up?<ArrowUpLeft size={14}/>:<ArrowDownLeft size={14}/>} {changeLabel(delta)}</span><span>نسبت به هفته قبل</span></>}</div></article>)}</div>
        <div className="admin-panels"><article className="admin-panel admin-sales-panel"><div className="admin-panel-head"><div><h2>گزارش فروش</h2><p>مبلغ پرداخت‌های موفق در {range}</p></div><button className="admin-dots" aria-label="به‌روزرسانی اطلاعات" onClick={()=>void fetchDashboard(accessToken)}><RefreshCw size={16}/></button></div><div className="admin-chart-summary"><strong>{money(data.stats.revenue)} <small>تومان</small></strong><span className="admin-delta">{changeLabel(data.stats.revenueChange)}</span></div><div className="admin-chart"><div className="chart-y"><span>{money(Math.round(Math.max(0,...data.days.map((day)=>day.revenue))/1000))}k</span><span>{money(Math.round(Math.max(0,...data.days.map((day)=>day.revenue))/2000))}k</span><span>۰</span></div><div className="chart-lines"><i/><i/><i/><svg viewBox="0 0 640 190" preserveAspectRatio="none" aria-label="نمودار واقعی فروش هفتگی"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--admin-accent)" stopOpacity=".24"/><stop offset="100%" stopColor="var(--admin-accent)" stopOpacity=".01"/></linearGradient></defs>{data.days.some(day=>day.revenue>0)&&<><polygon className="chart-area" points={chartArea}/><polyline className="chart-stroke" points={chartPoints}/></>}</svg><div className="chart-x">{data.days.map((day,index)=><span key={index}>{day.label}</span>)}</div></div></div></article>
          <article className="admin-panel admin-channel-panel"><div className="admin-panel-head"><div><h2>روش‌های پرداخت</h2><p>تراکنش‌های موفق ۷ روز گذشته</p></div><button className="admin-dots" aria-label="به‌روزرسانی اطلاعات" onClick={()=>void fetchDashboard(accessToken)}><RefreshCw size={16}/></button></div><div className="channel-donut" style={{background:data.paymentMethods.length?`conic-gradient(${paymentGradient})`:'var(--surface-muted)'}}><div><strong>{money(data.paymentMethods.reduce((sum,item)=>sum+item.count,0))}</strong><small>پرداخت موفق</small></div></div><div className="channel-legend">{data.paymentMethods.length?data.paymentMethods.slice(0,4).map((method,index)=><span key={method.name}><i style={{background:paymentColors[index%paymentColors.length]}}/>{method.name}<b>{money(method.percent)}٪</b></span>):<span>در این بازه پرداخت موفق ثبت نشده است.</span>}</div></article></div>
        <section className="admin-panel admin-orders-panel"><div className="admin-panel-head"><div><h2>سفارش‌های اخیر</h2><p>آخرین سفارش‌های ثبت‌شده</p></div><button className="admin-view-all" onClick={()=>void fetchDashboard(accessToken)}>به‌روزرسانی <RefreshCw size={14}/></button></div><div className="admin-table-wrap"><table className="admin-orders-table"><thead><tr><th>شماره سفارش</th><th>مشتری</th><th>محصول</th><th>مبلغ</th><th>وضعیت</th><th>ثبت</th></tr></thead><tbody>{data.recentOrders.length?data.recentOrders.map((order)=><tr key={order.id}><td className="order-id">{order.id}</td><td><span className="order-customer-avatar">{order.customer[0]}</span>{order.customer}</td><td>{order.item}</td><td>{money(order.amount)} <small>تومان</small></td><td><span className={`order-status ${toneForStatus(order.status)}`}><i/>{order.status}</span></td><td>{order.date}</td></tr>):<tr><td colSpan={6} className="admin-empty-orders">هنوز سفارشی در پایگاه داده ثبت نشده است.</td></tr>}</tbody></table></div><p className="admin-inventory-note">موجودی متغیرهای فعال: {money(data.inventory.availableUnits)} عدد · {money(data.inventory.variants)} تنوع محصول</p></section>
        <section id="theme-picker" className="admin-panel theme-panel"><div className="admin-panel-head"><div><h2>قالب و رنگ فروشگاه</h2><p>با انتخاب هر تم، ظاهر فروشگاه در همان لحظه به‌روز می‌شود.</p></div><span className="theme-sync"><Check size={14}/>ذخیره خودکار</span></div><div className="admin-themes">{themes.map((item)=><button key={item.id} onClick={()=>setTheme(item.id)} className={`admin-theme-card ${theme===item.id?'selected':''}`} aria-pressed={theme===item.id}><span className="theme-preview" style={{'--swatch':item.color} as React.CSSProperties}><i/><i/><i/></span><span className="theme-card-copy"><strong>{item.name}</strong><small>{item.note}</small></span><span className="theme-check">{theme===item.id&&<Check size={14}/>}</span></button>)}</div><div className="theme-source-note"><Sparkles size={15}/> تم‌ها بر اساس سیستم طراحی وایب فارسی برای فروشگاه هاون آماده شده‌اند.</div></section>
        </>}
      </div>
    </section>

    {/* مودال افزودن و ویرایش محصول */}
    {isModalOpen && (
      <ProductFormModal
        initialData={editingProduct}
        adminToken={accessToken}
        onClose={() => setIsModalOpen(false)}
        onSaved={() => {
          void fetchProducts(accessToken);
          setNotice(editingProduct?.id ? 'تغییرات محصول با موفقیت ذخیره شد.' : 'محصول جدید با موفقیت به دیتابیس اضافه شد.');
        }}
      />
    )}
  </main>;
}