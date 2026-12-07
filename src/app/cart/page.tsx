import type { Metadata } from 'next';
import { CartView } from '@/components/ui/cart-view';

export const metadata: Metadata = {
  title: 'سبد خرید',
  description: 'سبد خرید شما در هاون؛ تنها زمانی فعال است که قیمت و موجودی محصولات آماده باشد.',
};

export default function Cart() {
  return (
    <main id="main">
      <CartView />
    </main>
  );
}
