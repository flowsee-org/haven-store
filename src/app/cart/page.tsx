import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
export default function Cart(){return <main id="main" className="section-shell empty-state cart-page"><ShoppingBag size={40}/><h1>سبد خریدت هنوز خالی است</h1><p>فروش آنلاین پس از تکمیل قیمت و موجودی محصولات فعال می‌شود.<br/>تا آن زمان، مدل‌های دلخواهت را در علاقه‌مندی‌ها نگه دار.</p><Link className="primary-button" href="/products">دیدن محصولات</Link></main>}
