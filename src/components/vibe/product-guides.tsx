'use client';

import { useState } from 'react';
import { Leaf, Ruler, Truck } from '@/components/ui/hugeicons';
import { VibeExpandCard } from '@/components/vibe/expandable';

type GuideKey = 'size' | 'care' | 'shipping';

/**
 * VibeKit shopping guides for the product page: three expandable cards built
 * on the shared VibeExpandCard so the size, fabric and delivery notes stay
 * tucked away until the shopper asks for them.
 */
export function VibeProductGuides({ sizeAdvice }: { sizeAdvice: string }) {
  const [open, setOpen] = useState<GuideKey | null>('size');

  const guides: Array<{
    key: GuideKey;
    icon: typeof Ruler;
    title: string;
    summary: string;
    body: string;
  }> = [
    {
      key: 'size',
      icon: Ruler,
      title: 'راهنمای انتخاب سایز',
      summary: 'اندازه‌گیری بدون کشش',
      body: sizeAdvice,
    },
    {
      key: 'care',
      icon: Leaf,
      title: 'جنس و نگهداری',
      summary: 'شستشو با آب سرد',
      body: 'پارچه‌های نرم و سبک برای استفاده روزمره. شستشو با آب سرد و خشک کردن در سایه، عمر لباس را بیشتر می‌کند.',
    },
    {
      key: 'shipping',
      icon: Truck,
      title: 'ارسال و مرجوعی',
      summary: '۲۴ ساعت کاری · ۷ روز تعویض',
      body: 'سفارش‌ها در ۲۴ ساعت کاری ارسال می‌شوند. تا ۷ روز بعد از دریافت، اگر لباس استفاده نشده باشد، می‌توانی سایز را عوض کنی.',
    },
  ];

  return (
    <section className="vk-pd-guides" aria-label="راهنمای خرید">
      {guides.map(({ key, icon: Icon, title, summary, body }) => (
        <VibeExpandCard
          key={key}
          id={`vk-pd-guide-${key}`}
          step={<Icon size={17} aria-hidden="true" />}
          title={title}
          summary={summary}
          open={open === key}
          onToggle={() => setOpen((current) => (current === key ? null : key))}
        >
          <p className="vk-pd-guide-copy">{body}</p>
        </VibeExpandCard>
      ))}
    </section>
  );
}
