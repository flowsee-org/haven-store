import { Prisma } from '@prisma/client';
import {
  PAID_ORDER_STATUS_VALUES,
  normalizeOrderStatus,
  statusFilterValues,
} from '@/lib/admin/order-status';

export interface ParsedOrderFilters {
  q: string;
  statusParam: string;
  paidOnly: boolean;
  where: Prisma.OrderWhereInput;
}

/**
 * Builds the Prisma filter shared by the admin order list and its CSV export,
 * so an export always contains exactly the orders the current search/status
 * filter shows on screen.
 */
export function parseOrderFilters(
  params: URLSearchParams
): { ok: true; filters: ParsedOrderFilters } | { ok: false; error: string } {
  const q = (params.get('q') ?? '').trim().slice(0, 100);
  const statusParam = (params.get('status') ?? 'ALL').trim();
  const paidOnly = params.get('paid') === 'true';

  if (statusParam !== 'ALL' && !normalizeOrderStatus(statusParam)) {
    return { ok: false, error: 'فیلتر وضعیت سفارش معتبر نیست.' };
  }

  const filters: Prisma.OrderWhereInput[] = [];

  if (q) {
    filters.push({
      OR: [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { customerPhone: { contains: q } },
        { items: { some: { title: { contains: q, mode: 'insensitive' } } } },
      ],
    });
  }

  if (statusParam !== 'ALL') {
    filters.push({ status: { in: statusFilterValues(statusParam) } });
  }

  if (paidOnly) {
    filters.push({ status: { in: [...PAID_ORDER_STATUS_VALUES] } });
  }

  return {
    ok: true,
    filters: {
      q,
      statusParam,
      paidOnly,
      where: filters.length ? { AND: filters } : {},
    },
  };
}
