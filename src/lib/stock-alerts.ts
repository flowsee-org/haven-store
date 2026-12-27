/** Shape shared by the stock-alert API, admin panel and browser fallback. */
export interface StockAlertDto {
  id: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  size: string;
  colorName: string | null;
  phone: string;
  accountPhone: string | null;
  notified: boolean;
  notifiedAt: string | null;
  createdAt: string;
}

export const STOCK_ALERTS_STORAGE_KEY = 'haven-stock-alerts';
export const STOCK_ALERTS_EVENT = 'haven-stock-alerts';
export const STOCK_ALERTS_PREVIEW_EVENT = 'haven-stock-alerts-preview';
