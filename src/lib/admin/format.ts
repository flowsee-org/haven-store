/** Formatting helpers shared by admin API responses and client components. */

const faNumber = new Intl.NumberFormat('fa-IR');

export function formatNumber(value: number | null | undefined): string {
  return faNumber.format(Number(value ?? 0));
}

export function formatMoney(value: number | null | undefined): string {
  return faNumber.format(Math.round(Number(value ?? 0)));
}

export function formatToman(value: number | null | undefined): string {
  return `${formatMoney(value)} تومان`;
}

export function formatPercent(value: number | null | undefined): string {
  const rounded = Math.round(Number(value ?? 0) * 10) / 10;
  return `${faNumber.format(rounded)}٪`;
}

export function formatCompactMoney(value: number): string {
  const amount = Math.abs(Math.round(value));
  if (amount >= 1_000_000_000) return `${faNumber.format(Math.round(amount / 100_000_000) / 10)} میلیارد`;
  if (amount >= 1_000_000) return `${faNumber.format(Math.round(amount / 100_000) / 10)} میلیون`;
  if (amount >= 1_000) return `${faNumber.format(Math.round(amount / 100) / 10)} هزار`;
  return faNumber.format(amount);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran',
  }).format(date);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    dateStyle: 'medium',
    timeZone: 'Asia/Tehran',
  }).format(date);
}

export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Tehran',
  }).format(date);
}
