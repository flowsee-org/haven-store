'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Inbox,
  Loader2,
  PackageOpen,
  RefreshCw,
  X,
  type HugeIconComponent,
} from '@/components/ui/hugeicons';
import { orderStatusLabel, orderStatusTone } from '@/lib/admin/order-status';
import { formatNumber } from '@/lib/admin/format';
import { Button as VibeButton } from '@/components/ui/button';

export function Spinner({ size = 16, className = '' }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={`admin-spin ${className}`} aria-hidden="true" />;
}

export function StatusBadge({
  status,
  label,
  className = '',
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const tone = orderStatusTone(status);
  return (
    <span className={`order-status ${tone} ${className}`.trim()}>
      <i aria-hidden="true" />
      {label ?? orderStatusLabel(status)}
    </span>
  );
}

export function PaymentStatusBadge({ paid }: { paid: boolean }) {
  return (
    <span className={`admin-payment-badge ${paid ? 'paid' : 'pending'}`}>
      {paid ? <CheckCircle2 size={12} aria-hidden="true" /> : <AlertCircle size={12} aria-hidden="true" />}
      {paid ? 'پرداخت‌شده' : 'در انتظار پرداخت'}
    </span>
  );
}

export function Pagination({
  page,
  pageCount,
  total,
  pageSize,
  onPageChange,
  disabled = false,
}: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}) {
  if (total === 0) return null;

  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  const pages: number[] = [];
  const start = Math.max(1, Math.min(page - 2, pageCount - 4));
  const end = Math.min(pageCount, start + 4);
  for (let index = start; index <= end; index += 1) pages.push(index);

  return (
    <div className="admin-pagination">
      <span className="admin-pagination-summary">
        نمایش {formatNumber(first)} تا {formatNumber(last)} از {formatNumber(total)}
      </span>
      <div className="admin-pagination-pages">
        <VibeButton
          variant="ghost"
          size="sm"
          type="button"
          className="admin-page-button"
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="صفحه قبل"
        >
          <ChevronRight size={15} />
        </VibeButton>
        {pages.map((item) => (
          <VibeButton
            variant="ghost"
            size="sm"
            type="button"
            key={item}
            className={`admin-page-button ${item === page ? 'active' : ''}`}
            onClick={() => onPageChange(item)}
            disabled={disabled}
            aria-current={item === page ? 'page' : undefined}
          >
            {formatNumber(item)}
          </VibeButton>
        ))}
        <VibeButton
          variant="ghost"
          size="sm"
          type="button"
          className="admin-page-button"
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= pageCount}
          aria-label="صفحه بعد"
        >
          <ChevronLeft size={15} />
        </VibeButton>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
}: {
  icon?: HugeIconComponent;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="admin-empty">
      <span className="admin-empty-icon">
        <Icon size={24} aria-hidden="true" />
      </span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr key={rowIndex} className="admin-skeleton-row">
          {Array.from({ length: cols }).map((__, colIndex) => (
            <td key={colIndex}>
              <span
                className="admin-skeleton-line"
                style={{ width: `${55 + ((rowIndex + colIndex) % 4) * 12}%` }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function AdminErrorState({
  message,
  onRetry,
  compact = false,
}: {
  message: string;
  onRetry: () => void;
  compact?: boolean;
}) {
  return (
    <div className={`admin-error-state ${compact ? 'compact' : ''}`.trim()}>
      <span className="admin-error-icon">
        <AlertTriangle size={22} aria-hidden="true" />
      </span>
      <div>
        <strong>ارتباط برقرار نشد</strong>
        <p>{message}</p>
      </div>
      <VibeButton type="button" variant="ghost" className="admin-button admin-button-ghost" onClick={onRetry}>
        <RefreshCw size={14} /> تلاش دوباره
      </VibeButton>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'تأیید',
  cancelLabel = 'انصراف',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onCancel]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="admin-modal-backdrop admin-confirm-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onCancel();
      }}
    >
      <div className="admin-confirm" role="dialog" aria-modal="true" aria-labelledby="admin-confirm-title">
        <span className={`admin-confirm-icon ${tone}`}>
          <AlertTriangle size={22} aria-hidden="true" />
        </span>
        <h3 id="admin-confirm-title">{title}</h3>
        {description && <p>{description}</p>}
        <div className="admin-confirm-actions">
          <VibeButton type="button" variant="ghost" className="admin-button admin-button-ghost" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </VibeButton>
          <VibeButton
            type="button"
            variant={tone === 'danger' ? 'destructive' : 'default'}
            className={`admin-button ${tone === 'danger' ? 'admin-button-danger' : 'admin-button-primary'}`}
            onClick={onConfirm}
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? <Spinner size={15} /> : null}
            {confirmLabel}
          </VibeButton>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function ProductThumb({
  src,
  alt,
  className = '',
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className={`admin-product-thumb admin-product-thumb-empty ${className}`.trim()} aria-label={alt}>
        <PackageOpen size={18} aria-hidden="true" />
      </span>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={42}
      height={52}
      className={`admin-product-thumb ${className}`.trim()}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export function CopyButton({ value, onCopied }: { value: string; onCopied: () => void }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied();
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onCopied();
    }
  };

  return (
    <VibeButton variant="ghost" size="icon" type="button" className="admin-icon-button" onClick={copy} aria-label="کپی شماره سفارش" title="کپی">
      {copied ? <Check size={14} /> : <Copy size={14} />}
    </VibeButton>
  );
}
