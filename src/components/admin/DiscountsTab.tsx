'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Pencil,
  Percent,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from '@/components/ui/hugeicons';
import type { AdminDiscount, DiscountFormData, DiscountStatus } from '@/components/admin/types';
import {
  AdminErrorState,
  ConfirmDialog,
  EmptyState,
  Spinner,
  TableSkeleton,
} from '@/components/admin/admin-primitives';
import { formatDateTime, formatNumber, formatPercent } from '@/lib/admin/format';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button as VibeButton } from '@/components/ui/button';
import { discountCodeCreateSchema, discountCodeUpdateSchema } from '@/lib/validation/discount';
import { toast } from '@/components/vibe/toast';

const EMPTY_FORM: DiscountFormData = {
  code: '',
  percent: '10',
  maxUses: '',
  expiresAt: '',
  isActive: true,
};

const STATUS_TONES: Record<DiscountStatus, string> = {
  active: 'green',
  expired: 'amber',
  'used-up': 'pink',
  inactive: 'gray',
};

/** Converts a stored ISO expiry into the value a datetime-local input expects. */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function DiscountsTab({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [discounts, setDiscounts] = useState<AdminDiscount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminDiscount | null>(null);
  const [form, setForm] = useState<DiscountFormData>(EMPTY_FORM);
  const [resetUsedCount, setResetUsedCount] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminDiscount | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadDiscounts = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const response = await fetch('/api/admin/discounts', { cache: 'no-store', signal });
        if (response.status === 401) {
          onUnauthorized();
          return;
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(body.error ?? 'کدهای تخفیف دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.');
        }
        setDiscounts(Array.isArray(body.discounts) ? body.discounts : []);
        setPreview(Boolean(body.preview));
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(
          err instanceof Error
            ? err.message
            : 'کدهای تخفیف دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.'
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [onUnauthorized]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDiscounts(controller.signal);
    return () => controller.abort();
  }, [loadDiscounts]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setResetUsedCount(false);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (discount: AdminDiscount) => {
    setEditing(discount);
    setForm({
      code: discount.code,
      percent: String(discount.percent),
      maxUses: discount.maxUses === null ? '' : String(discount.maxUses),
      expiresAt: toLocalInput(discount.expiresAt),
      isActive: discount.isActive,
    });
    setResetUsedCount(false);
    setFormError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setFormError('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');

    const expiresAt = form.expiresAt.trim();
    const payload = {
      code: form.code,
      percent: Number(form.percent),
      maxUses: form.maxUses.trim() === '' ? null : Number(form.maxUses),
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      isActive: form.isActive,
      resetUsedCount,
    };
    const parsed = editing
      ? discountCodeUpdateSchema.safeParse(payload)
      : discountCodeCreateSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'اطلاعات کد تخفیف را بررسی کن.');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(
        editing ? `/api/admin/discounts/${encodeURIComponent(editing.id)}` : '/api/admin/discounts',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed.data),
        }
      );
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = body.error ?? 'ذخیرهٔ کد تخفیف انجام نشد. دوباره تلاش کن.';
        setFormError(message);
        toast({ tone: 'error', title: 'ذخیرهٔ کد تخفیف انجام نشد', description: message });
        return;
      }
      const savedCode = body.discount?.code ?? form.code;
      const message = editing ? `کد ${savedCode} ذخیره شد.` : `کد ${savedCode} ساخته شد.`;
      setNotice(message);
      toast({
        tone: 'success',
        title: editing ? 'کد تخفیف ذخیره شد' : 'کد تخفیف ساخته شد',
        description: message,
      });
      setFormOpen(false);
      setEditing(null);
      await loadDiscounts();
    } catch {
      const message = 'ارتباط با سرور برقرار نشد. دوباره تلاش کن.';
      setFormError(message);
      toast({ tone: 'error', title: 'ذخیرهٔ کد تخفیف انجام نشد', description: message });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (discount: AdminDiscount) => {
    setTogglingId(discount.id);
    setNotice('');
    try {
      const response = await fetch(`/api/admin/discounts/${encodeURIComponent(discount.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: discount.code,
          percent: discount.percent,
          maxUses: discount.maxUses,
          expiresAt: discount.expiresAt,
          isActive: !discount.isActive,
        }),
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = body.error ?? 'تغییر وضعیت کد تخفیف انجام نشد. دوباره تلاش کن.';
        setError(message);
        toast({ tone: 'error', title: 'تغییر وضعیت انجام نشد', description: message });
        return;
      }
      const message = `کد ${discount.code} ${discount.isActive ? 'غیرفعال' : 'فعال'} شد.`;
      setNotice(message);
      toast({
        tone: 'success',
        title: discount.isActive ? 'کد تخفیف غیرفعال شد' : 'کد تخفیف فعال شد',
        description: message,
      });
      await loadDiscounts();
    } catch {
      const message = 'ارتباط با سرور برقرار نشد. دوباره تلاش کن.';
      setError(message);
      toast({ tone: 'error', title: 'تغییر وضعیت انجام نشد', description: message });
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setNotice('');
    setError('');
    try {
      const response = await fetch(`/api/admin/discounts/${encodeURIComponent(deleting.id)}`, {
        method: 'DELETE',
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = body.error ?? 'حذف کد تخفیف انجام نشد. دوباره تلاش کن.';
        setError(message);
        toast({ tone: 'error', title: 'حذف کد تخفیف انجام نشد', description: message });
        return;
      }
      const message = `کد ${deleting.code} حذف شد.`;
      setNotice(message);
      toast({ tone: 'success', title: 'کد تخفیف حذف شد', description: message });
      setDeleting(null);
      await loadDiscounts();
    } catch {
      const message = 'ارتباط با سرور برقرار نشد. دوباره تلاش کن.';
      setError(message);
      toast({ tone: 'error', title: 'حذف کد تخفیف انجام نشد', description: message });
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="admin-discounts-tab">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">کدهای تخفیف</span>
          <h1>کدهای تخفیف</h1>
          <p>
            کد تخفیف بساز، ویرایش کن یا غیرفعالش کن. کدهای اینجا قبل از کدهای تنظیمات فروشگاه بررسی
            می‌شوند.
          </p>
        </div>
        <div className="admin-toolbar">
          <VibeButton
            variant="ghost"
            className="admin-button admin-button-ghost"
            onClick={() => void loadDiscounts()}
            disabled={loading}
          >
            {loading ? <Spinner size={15} /> : <RefreshCw size={15} />}
            به‌روزرسانی
          </VibeButton>
          <VibeButton
            variant="default"
            className="admin-button admin-button-primary"
            onClick={openCreate}
            disabled={saving}
          >
            <Plus size={16} /> کد تخفیف جدید
          </VibeButton>
        </div>
      </div>

      {notice && (
        <div className="admin-notice" role="status">
          <span>
            <CheckCircle2 size={15} /> {notice}
          </span>
          <VibeButton variant="ghost" size="sm" onClick={() => setNotice('')}>
            بستن
          </VibeButton>
        </div>
      )}
      {preview && (
        <div className="admin-demo-note">
          پیش‌نمایش بدون پایگاه‌داده است؛ برای ساخت کد تخفیف روی پایگاه‌داده فعال باید استقرار دهد.
        </div>
      )}

      {formOpen && (
        <form className="admin-form-section" onSubmit={submit} noValidate>
          <div className="admin-form-section-head">
            <h3>{editing ? `ویرایش کد ${editing.code}` : 'کد تخفیف جدید'}</h3>
            <p>درصد تخفیف روی جمع کالاهای سبد خرید اعمال می‌شود.</p>
          </div>

          {formError && (
            <div className="admin-form-error" role="alert">
              <AlertCircle size={16} />
              <span>{formError}</span>
              <VibeButton variant="ghost" size="icon" onClick={() => setFormError('')} aria-label="بستن خطا">
                <X size={14} />
              </VibeButton>
            </div>
          )}

          <div className="admin-form-grid">
            <label className="admin-field">
              <span>کد تخفیف</span>
              <Input
                value={form.code}
                onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
                dir="ltr"
                autoComplete="off"
                placeholder="مثل HAVEN10"
                disabled={saving}
              />
            </label>
            <label className="admin-field">
              <span>درصد تخفیف (۱ تا ۹۰)</span>
              <Input
                value={form.percent}
                onChange={(event) => setForm({ ...form, percent: event.target.value.replace(/\D/g, '') })}
                dir="ltr"
                inputMode="numeric"
                placeholder="10"
                disabled={saving}
              />
            </label>
            <label className="admin-field">
              <span>سقف استفاده (اختیاری)</span>
              <Input
                value={form.maxUses}
                onChange={(event) => setForm({ ...form, maxUses: event.target.value.replace(/\D/g, '') })}
                dir="ltr"
                inputMode="numeric"
                placeholder="بدون محدودیت"
                disabled={saving}
              />
            </label>
            <label className="admin-field">
              <span>تاریخ انقضا (اختیاری)</span>
              <Input
                type="datetime-local"
                value={form.expiresAt}
                onChange={(event) => setForm({ ...form, expiresAt: event.target.value })}
                dir="ltr"
                disabled={saving}
              />
            </label>
            <label className="admin-field admin-field-wide">
              <span>وضعیت</span>
              <Select
                value={form.isActive ? 'active' : 'inactive'}
                onChange={(event) => setForm({ ...form, isActive: event.target.value === 'active' })}
                disabled={saving}
                options={[
                  { value: 'active', label: 'فعال' },
                  { value: 'inactive', label: 'غیرفعال' },
                ]}
              />
            </label>
          </div>

          {editing && editing.usedCount > 0 && (
            <label className="admin-toggle-field">
              <input
                type="checkbox"
                checked={resetUsedCount}
                onChange={(event) => setResetUsedCount(event.target.checked)}
                disabled={saving}
              />
              <span className="admin-toggle-copy">
                <strong>شمارندهٔ مصرف صفر شود</strong>
                <small>تا حالا {formatNumber(editing.usedCount)} بار استفاده شده است.</small>
              </span>
              <span className={`admin-switch ${resetUsedCount ? 'on' : ''}`} aria-hidden="true">
                <span />
              </span>
            </label>
          )}

          <div className="admin-toolbar">
            <VibeButton
              variant="ghost"
              className="admin-button admin-button-ghost"
              onClick={closeForm}
              disabled={saving}
            >
              انصراف
            </VibeButton>
            <VibeButton
              type="submit"
              variant="default"
              className="admin-button admin-button-primary"
              disabled={saving}
              aria-busy={saving}
            >
              {saving ? <Spinner size={15} /> : <CheckCircle2 size={15} />}
              {saving ? 'در حال ذخیره…' : editing ? 'ذخیره تغییرات' : 'ساخت کد تخفیف'}
            </VibeButton>
          </div>
        </form>
      )}

      <section className="admin-panel">
        <div className="admin-panel-head">
          <div>
            <h2>کدهای تخفیف فروشگاه</h2>
            <p>{formatNumber(discounts.length)} کد ثبت شده است.</p>
          </div>
        </div>

        {error ? (
          <AdminErrorState message={error} onRetry={() => void loadDiscounts()} compact />
        ) : (
          <div className="admin-table-wrap" aria-busy={loading}>
            <table className="admin-orders-table">
              <thead>
                <tr>
                  <th>کد</th>
                  <th>درصد</th>
                  <th>استفاده</th>
                  <th>انقضا</th>
                  <th>وضعیت</th>
                  <th>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {loading && discounts.length === 0 ? (
                  <TableSkeleton rows={4} cols={6} />
                ) : discounts.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        icon={Percent}
                        title="هنوز کد تخفیفی نساخته‌ای"
                        description="با «کد تخفیف جدید» اولین کد را بساز تا مشتری‌ها بتوانند استفاده کنند."
                      />
                    </td>
                  </tr>
                ) : (
                  discounts.map((discount) => (
                    <tr key={discount.id}>
                      <td className="order-id">{discount.code}</td>
                      <td>{formatPercent(discount.percent)}</td>
                      <td>
                        {formatNumber(discount.usedCount)}
                        {discount.maxUses === null
                          ? ' (نامحدود)'
                          : ` از ${formatNumber(discount.maxUses)}`}
                      </td>
                      <td>
                        {discount.expiresAt ? formatDateTime(discount.expiresAt) : 'بدون انقضا'}
                      </td>
                      <td>
                        <span className={`order-status ${STATUS_TONES[discount.status]}`}>
                          <i aria-hidden="true" />
                          {discount.statusLabel}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                          <VibeButton
                            variant="ghost"
                            className="admin-button admin-button-ghost"
                            onClick={() => openEdit(discount)}
                            disabled={saving}
                          >
                            <Pencil size={13} /> ویرایش
                          </VibeButton>
                          <VibeButton
                            variant="ghost"
                            className="admin-button admin-button-ghost"
                            onClick={() => void toggleActive(discount)}
                            disabled={togglingId === discount.id}
                          >
                            {togglingId === discount.id ? (
                              <Spinner size={13} />
                            ) : (
                              <CheckCircle2 size={13} />
                            )}
                            {discount.isActive ? 'غیرفعال کن' : 'فعال کن'}
                          </VibeButton>
                          <VibeButton
                            variant="destructive"
                            className="admin-button admin-button-danger"
                            onClick={() => setDeleting(discount)}
                            disabled={deleteBusy}
                          >
                            <Trash2 size={13} /> حذف
                          </VibeButton>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={deleting ? `حذف کد ${deleting.code}` : 'حذف کد تخفیف'}
        description="این کد از فروشگاه حذف می‌شود و مشتری‌ها دیگر نمی‌توانند از آن استفاده کنند."
        confirmLabel={deleteBusy ? 'در حال حذف…' : 'حذف کد تخفیف'}
        loading={deleteBusy}
        onCancel={() => {
          if (!deleteBusy) setDeleting(null);
        }}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
