'use client';
import { useState } from 'react';
import { Heart, Search, ShoppingBag, X, ArrowLeft } from '@/components/ui/hugeicons';
import Image from 'next/image';
import { formatToman } from '@/lib/iranian/currency';

export function HeaderActions() {
  const [cart, setCart] = useState(false);
  const [search, setSearch] = useState(false);
  return (
    <>
      <div className="flex items-center gap-4">
        <button aria-label="جستجو" onClick={() => setSearch(true)}><Search size={18} /></button>
        <button aria-label="علاقه‌مندی‌ها"><Heart size={18} /></button>
        <button aria-label="سبد خرید" onClick={() => setCart(true)}><ShoppingBag size={18} /></button>
        <span className="hidden border-r border-stone-300 pr-4 text-[10px] lg:block">FA / IR</span>
      </div>
      {(cart || search) && <div className="fixed inset-0 z-50 bg-black/40" onClick={() => { setCart(false); setSearch(false); }} />}
      {cart && (
        <aside role="dialog" aria-modal="true" aria-label="سبد خرید" className="fixed inset-y-0 left-0 z-[60] flex w-full max-w-md flex-col bg-haven-ivory p-6 shadow-2xl">
          <div className="flex items-center justify-between border-b border-stone-200 pb-4"><p className="text-sm">سبد خرید شما <span className="text-stone-400">(۱)</span></p><button onClick={() => setCart(false)} aria-label="بستن"><X size={19} /></button></div>
          <div className="flex flex-1 gap-4 py-6"><Image src="https://images.unsplash.com/photo-1539008835657-9e8e9680c956?auto=format&fit=crop&w=300&q=80" alt="پیراهن ابریشم آوید" className="h-36 w-28 object-cover" width={112} height={144} unoptimized /><div className="flex flex-col"><p className="text-sm">پیراهن ابریشم آوید</p><p className="mt-2 text-[10px] text-stone-500">سایز ۳۸ · رنگ شیری</p><p className="mt-auto text-xs">{formatToman(12800000)}</p></div></div>
          <div className="border-t border-stone-200 pt-4"><div className="flex justify-between text-xs"><span>جمع کل</span><span>{formatToman(12800000)}</span></div><button className="mt-5 w-full bg-haven-noir py-4 text-xs text-white">ادامه و ثبت سفارش <ArrowLeft className="mr-2 inline" size={14} /></button><p className="mt-3 text-center text-[10px] text-stone-500">هزینه ارسال در مرحله بعد محاسبه می‌شود</p></div>
        </aside>
      )}
      {search && (
        <div role="dialog" aria-modal="true" aria-label="جستجو" className="fixed inset-x-0 top-0 z-[60] bg-haven-ivory p-6 shadow-xl">
          <div className="section-shell flex items-center gap-4"><Search size={20} /><input autoFocus placeholder="جستجو در کالکشن هاون" className="flex-1 border-b border-stone-300 bg-transparent py-3 text-sm outline-none" /><button onClick={() => setSearch(false)} aria-label="بستن"><X size={19} /></button></div>
        </div>
      )}
    </>
  );
}
