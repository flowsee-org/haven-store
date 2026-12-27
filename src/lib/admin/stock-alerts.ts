import type { StockAlertDto } from '@/lib/stock-alerts';

export interface StockAlertRowWithProduct {
  id: string;
  productId: string;
  size: string;
  colorName: string | null;
  phone: string;
  accountPhone: string | null;
  notifiedAt: Date | null;
  createdAt: Date;
  product: {
    slug: string;
    title: string;
  };
}

export function serializeStockAlert(row: StockAlertRowWithProduct): StockAlertDto {
  return {
    id: row.id,
    productId: row.productId,
    productSlug: row.product.slug,
    productTitle: row.product.title,
    size: row.size,
    colorName: row.colorName,
    phone: row.phone,
    accountPhone: row.accountPhone,
    notified: Boolean(row.notifiedAt),
    notifiedAt: row.notifiedAt ? row.notifiedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}
