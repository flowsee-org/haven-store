export type TabId = 'overview' | 'orders' | 'products' | 'customers' | 'payments' | 'discounts';

export type PaymentStatus = 'PAID' | 'PENDING';

export interface AdminOrderSummary {
  id: string;
  customer: string;
  phone: string;
  item: string;
  itemCount: number;
  amount: number;
  status: string;
  statusCode: string;
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  paymentMethodCode?: string | null;
  paidAt?: string | null;
  date: string;
  createdAt?: string;
  items?: AdminOrderItem[];
}

export interface AdminOrderItem {
  title: string;
  colorName: string;
  size: string;
  quantity: number;
  unitPrice: number;
}

export interface AdminOrderDetail {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  address: string;
  postalCode: string | null;
  deliverySlot?: string | null;
  discountCode?: string | null;
  discountAmount?: number;
  totalAmount: number;
  status: string;
  statusLabel: string;
  paymentMethod: string | null;
  paymentMethodLabel: string;
  paid: boolean;
  paidAt: string | null;
  createdAt: string;
  items: AdminOrderItem[];
  // Card-to-card payment details
  paymentReference: string | null;
  merchantCardPan: string | null;
  receiptUrl: string | null;
  receiptReference: string | null;
  paymentExpiredAt: string | null;
  paymentVerifiedAt: string | null;
  trackingNumber: string | null;
  shippingCarrier: string | null;
}

export interface DashboardData {
  source: 'database' | 'preview';
  updatedAt: string;
  rangeDays: 7 | 30 | 90;
  rangeLabel: string;
  stats: {
    revenue: number;
    revenueChange: number | null;
    orders: number;
    ordersChange: number | null;
    averageOrder: number;
    newCustomers: number;
    paidOrders: number;
    pendingOrders: number;
  };
  days: Array<{ key: string; label: string; revenue: number }>;
  paymentMethods: Array<{
    key: string;
    name: string;
    count: number;
    amount: number;
    percent: number;
  }>;
  recentOrders: AdminOrderSummary[];
  inventory: {
    variants: number;
    availableUnits: number;
    lowStockCount: number;
  };
  statusCounts: Record<string, number>;
}

export interface AdminProductVariant {
  id?: string;
  productId?: string;
  colorName: string;
  colorHex: string;
  size: string;
  stock: number;
  priceDiff?: number;
}

export interface AdminProduct {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  category: string;
  categorySlug?: string | null;
  pattern?: string | null;
  basePrice: number;
  images: string[];
  isActive: boolean;
  isMock?: boolean;
  variants: AdminProductVariant[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminCustomer {
  phone: string;
  name: string;
  orderCount: number;
  paidOrderCount: number;
  totalSpent: number;
  lastOrderAt: string;
  firstOrderAt: string;
  lastStatusCode: string;
  lastStatusLabel: string;
  lastOrderNumber: string;
  lastAddress: string;
  lastPaymentMethod: string;
  lastOrderDate: string;
  firstOrderDate: string;
  averageOrder: number;
}

export interface OrderListResponse {
  orders: AdminOrderSummary[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  statusCounts: Record<string, number>;
  summary: {
    count: number;
    totalAmount: number;
    paidCount: number;
    paidAmount: number;
  };
}

export interface CustomerListResponse {
  customers: AdminCustomer[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  summary: {
    totalCustomers: number;
    repeatCustomers: number;
    totalSpent: number;
    totalOrders: number;
  };
}

export interface VariantInput {
  colorName: string;
  colorHex: string;
  size: string;
  stock: number;
  priceDiff: number;
}

export interface ProductFormData {
  id?: string;
  slug?: string;
  title: string;
  description: string;
  category: string;
  categorySlug?: string;
  pattern: string;
  basePrice: number;
  images: string[];
  isActive: boolean;
  variants: VariantInput[];
}

export type DiscountStatus = 'active' | 'expired' | 'used-up' | 'inactive';

export interface AdminDiscount {
  id: string;
  code: string;
  percent: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  status: DiscountStatus;
  statusLabel: string;
  createdAt: string;
}

export interface DiscountFormData {
  code: string;
  percent: string;
  maxUses: string;
  expiresAt: string;
  isActive: boolean;
}
