'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  ImagePlus,
  Package,
  Plus,
  Sparkles,
  Trash2,
  X,
} from '@/components/ui/hugeicons';
import type { ProductFormData, VariantInput } from '@/components/admin/types';
import { ProductThumb, Spinner } from '@/components/admin/admin-primitives';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Button as VibeButton } from '@/components/ui/button';
import { formatMoney, formatNumber } from '@/lib/admin/format';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'فری‌سایز'];
const PATTERNS = ['ساده', 'راه‌راه', 'چهارخانه', 'طرح‌دار'];

interface CategoryOption {
  value: string;
  title: string;
}

const DEFAULT_CATEGORY_OPTIONS: CategoryOption[] = [
  { value: 'شلوار', title: 'شلوار' },
  { value: 'تیشرت', title: 'تیشرت' },
  { value: 'بلوز', title: 'بلوز' },
];

const DEFAULT_VARIANT: VariantInput = {
  colorName: 'صورتی',
  colorHex: '#e9a8b8',
  size: 'M',
  stock: 10,
  priceDiff: 0,
};

function uniqueValues(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

export function ProductFormModal({
  initialData,
  onClose,
  onSaved,
  onUnauthorized,
}: {
  initialData?: ProductFormData | null;
  onClose: () => void;
  onSaved: (message: string) => void;
  onUnauthorized: () => void;
}) {
  const isEdit = Boolean(initialData?.id);

  const [title, setTitle] = useState(initialData?.title ?? '');
  const [slug, setSlug] = useState(initialData?.slug ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [category, setCategory] = useState(initialData?.categorySlug ?? initialData?.category ?? 'شلوار');
  const [pattern, setPattern] = useState(initialData?.pattern ?? 'ساده');
  const [categories, setCategories] = useState<CategoryOption[]>(DEFAULT_CATEGORY_OPTIONS);
  const [basePrice, setBasePrice] = useState(initialData?.basePrice ? String(initialData.basePrice) : '');
  const [images, setImages] = useState<string[]>(
    initialData?.images?.length ? initialData.images : ['']
  );
  const [isActive, setIsActive] = useState(initialData?.isActive ?? true);
  const [variants, setVariants] = useState<VariantInput[]>(
    initialData?.variants?.length
      ? initialData.variants.map((variant) => ({
          colorName: variant.colorName,
          colorHex: variant.colorHex,
          size: variant.size,
          stock: variant.stock,
          priceDiff: variant.priceDiff ?? 0,
        }))
      : [DEFAULT_VARIANT]
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  const categoryOptions = useMemo(() => {
    const options = [...categories.map((item) => ({ value: item.value, title: item.title }))];
    const hasCategory = options.some((item) => item.value === category);
    if (!hasCategory) options.unshift({ value: category, title: category });
    return options;
  }, [categories, category]);
  const patternOptions = useMemo(() => uniqueValues([pattern, ...PATTERNS]), [pattern]);

  const totalStock = variants.reduce((sum, variant) => sum + (Number(variant.stock) || 0), 0);
  const priceDiffs = variants.map((variant) => Number(variant.priceDiff) || 0);
  const minPrice = (Number(basePrice) || 0) + Math.min(...priceDiffs, 0);
  const maxPrice = (Number(basePrice) || 0) + Math.max(...priceDiffs, 0);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    titleRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadCategories = async () => {
      try {
        const response = await fetch('/api/admin/categories', { cache: 'no-store' });
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        const list: Array<{ slug: string; title: string }> = Array.isArray(body.categories) ? body.categories : [];
        const next = list.map((item) => ({ value: item.slug, title: item.title }));
        if (next.length) setCategories(next);
      } catch {
        /* keep the fallback taxonomy */
      }
    };
    void loadCategories();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) requestClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const markDirty = () => setDirty(true);

  const requestClose = () => {
    if (loading) return;
    if (saved || !dirty || window.confirm('تغییرات ذخیره نشده‌اند. پنجره را ببندی؟')) {
      onClose();
    }
  };

  const updateVariant = <K extends keyof VariantInput>(index: number, field: K, value: VariantInput[K]) => {
    setVariants((current) =>
      current.map((variant, itemIndex) =>
        itemIndex === index ? { ...variant, [field]: value } : variant
      )
    );
    markDirty();
  };

  const addVariant = () => {
    const last = variants[variants.length - 1];
    setVariants((current) => [
      ...current,
      {
        ...DEFAULT_VARIANT,
        colorHex: last?.colorHex ?? DEFAULT_VARIANT.colorHex,
        size: 'L',
      },
    ]);
    markDirty();
  };

  const removeVariant = (index: number) => {
    if (variants.length === 1) return;
    setVariants((current) => current.filter((_, itemIndex) => itemIndex !== index));
    markDirty();
  };

  const updateImage = (index: number, value: string) => {
    setImages((current) => current.map((image, itemIndex) => (itemIndex === index ? value : image)));
    markDirty();
  };

  const addImage = () => {
    setImages((current) => [...current, '']);
    markDirty();
  };

  const removeImage = (index: number) => {
    if (images.length === 1) {
      setImages(['']);
    } else {
      setImages((current) => current.filter((_, itemIndex) => itemIndex !== index));
    }
    markDirty();
  };

  const makeMainImage = (index: number) => {
    if (index === 0) return;
    setImages((current) => {
      const next = [...current];
      [next[0], next[index]] = [next[index], next[0]];
      return next;
    });
    markDirty();
  };

  const validate = (): string | null => {
    if (!title.trim()) return 'نام محصول را وارد کن.';
    const price = Number(basePrice);
    if (!Number.isFinite(price) || price < 1000) {
      return 'قیمت پایه باید حداقل ۱٬۰۰۰ تومان باشد.';
    }
    if (!variants.length) return 'حداقل یک تنوع رنگ و سایز لازم است.';
    const seen = new Set<string>();
    for (const [index, variant] of variants.entries()) {
      if (!variant.colorName.trim()) return `نام رنگ ردیف ${formatNumber(index + 1)} را وارد کن.`;
      if (!/^#[0-9a-fA-F]{3,8}$/.test(variant.colorHex)) {
        return `کد رنگ ردیف ${formatNumber(index + 1)} معتبر نیست.`;
      }
      if (!variant.size.trim()) return `سایز ردیف ${formatNumber(index + 1)} را انتخاب کن.`;
      if (!Number.isInteger(Number(variant.stock)) || Number(variant.stock) < 0) {
        return `موجودی ردیف ${formatNumber(index + 1)} باید عدد صحیح و غیرمنفی باشد.`;
      }
      const key = `${variant.colorHex.toLowerCase()}::${variant.size.toLowerCase()}`;
      if (seen.has(key)) {
        return `ترکیب رنگ «${variant.colorName}» و سایز «${variant.size}» تکراری است.`;
      }
      seen.add(key);
    }
    return null;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (loading) return;
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const url = isEdit ? `/api/admin/products/${initialData!.id}` : '/api/admin/products';
      const method = isEdit ? 'PUT' : 'POST';
      const cleanedImages = images.map((image) => image.trim()).filter(Boolean);

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          ...(slug.trim() ? { slug: slug.trim() } : {}),
          description: description.trim(),
          category,
          pattern,
          basePrice: Number(basePrice),
          images: cleanedImages,
          isActive,
          variants: variants.map((variant) => ({
            colorName: variant.colorName.trim(),
            colorHex: variant.colorHex,
            size: variant.size,
            stock: Number(variant.stock),
            priceDiff: Number(variant.priceDiff) || 0,
          })),
        }),
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? 'محصول ذخیره نشد. فیلدها را بررسی کن و دوباره تلاش کن.');

      setSaved(true);
      onSaved(isEdit ? 'تغییرات محصول با موفقیت ذخیره شد.' : 'محصول جدید با موفقیت به دیتابیس اضافه شد.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'محصول ذخیره نشد. فیلدها را بررسی کن و دوباره تلاش کن.');
    } finally {
      setLoading(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="admin-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        className="admin-modal admin-modal-lg admin-product-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-product-modal-title"
      >
        <header className="admin-modal-head">
          <div>
            <span className="admin-eyebrow">{isEdit ? 'ویرایش محصول' : 'محصول جدید'}</span>
            <h2 id="admin-product-modal-title">
              {isEdit ? initialData?.title : 'افزودن محصول جدید به هاون'}
            </h2>
          </div>
          <VibeButton variant="ghost" size="icon" className="admin-icon-button" onClick={requestClose} aria-label="بستن" disabled={loading}>
            <X size={18} />
          </VibeButton>
        </header>

        <form onSubmit={handleSubmit} className="admin-product-form">
          <div className="admin-modal-body">
            {error && (
              <div className="admin-form-error" role="alert">
                <AlertCircle size={16} />
                <span>{error}</span>
                <VibeButton variant="ghost" size="icon" onClick={() => setError('')} aria-label="بستن خطا">
                  <X size={14} />
                </VibeButton>
              </div>
            )}

            <section className="admin-form-section">
              <div className="admin-form-section-head">
                <h3>اطلاعات اصلی</h3>
                <p>نام، دسته‌بندی و قیمت پایه محصول را مشخص کن.</p>
              </div>
              <div className="admin-form-grid">
                <label className="admin-field admin-field-wide">
                  <span>نام محصول *</span>
                  <Input
                    ref={titleRef}
                    required
                    value={title}
                    onChange={(event) => {
                      setTitle(event.target.value);
                      markDirty();
                    }}
                    placeholder="مثلاً: شلوار راحتی راه‌راه صورتی"
                    maxLength={200}
                  />
                </label>

                <label className="admin-field">
                  <span>شناسه یکتا (اسلاگ)</span>
                  <Input
                    dir="ltr"
                    value={slug}
                    onChange={(event) => {
                      setSlug(event.target.value);
                      markDirty();
                    }}
                    placeholder="خودکار از نام محصول"
                    maxLength={200}
                  />
                  <small>اگر خالی بماند، از نام محصول ساخته می‌شود.</small>
                </label>

                <label className="admin-field">
                  <span>قیمت پایه (تومان) *</span>
                  <Input
                    type="number"
                    required
                    min={1000}
                    step={1000}
                    value={basePrice}
                    onChange={(event) => {
                      setBasePrice(event.target.value);
                      markDirty();
                    }}
                    placeholder="مثلاً 680000"
                    dir="ltr"
                  />
                </label>

                <label className="admin-field">
                  <span>دسته‌بندی</span>
                  <Select
                    value={category}
                    onChange={(event) => {
                      setCategory(event.target.value);
                      markDirty();
                    }}
                    options={categoryOptions.map((item) => ({ value: item.value, label: item.title }))}
                  />
                </label>

                <label className="admin-field">
                  <span>طرح پارچه</span>
                  <Select
                    value={pattern}
                    onChange={(event) => {
                      setPattern(event.target.value);
                      markDirty();
                    }}
                    options={patternOptions.map((item) => ({ value: item, label: item }))}
                  />
                </label>

                <label className="admin-field admin-field-wide">
                  <span>توضیحات جنس و تن‌خور</span>
                  <Textarea
                    rows={3}
                    value={description}
                    onChange={(event) => {
                      setDescription(event.target.value);
                      markDirty();
                    }}
                    placeholder="نخی، سبک، مناسب استفاده روزمره…"
                    maxLength={4000}
                  />
                </label>
              </div>
            </section>

            <section className="admin-form-section">
              <div className="admin-form-section-head">
                <h3>تصاویر محصول</h3>
                <p>تصویر اول در ویترین فروشگاه به‌عنوان تصویر اصلی نمایش داده می‌شود.</p>
              </div>
              <div className="admin-image-list">
                {images.map((image, index) => (
                  <div className="admin-image-row" key={index}>
                    <ProductThumb src={image.trim()} alt={title || 'پیش‌نمایش محصول'} />
                    <Input
                      dir="ltr"
                      value={image}
                      onChange={(event) => updateImage(index, event.target.value)}
                      placeholder="/images/products/pink-pants.jpg"
                      aria-label={`آدرس تصویر ${formatNumber(index + 1)}`}
                    />
                    {index === 0 ? (
                      <span className="admin-image-main">
                        <Check size={12} /> تصویر اصلی
                      </span>
                    ) : (
                      <VibeButton variant="ghost" className="admin-button admin-button-ghost admin-button-sm" onClick={() => makeMainImage(index)}>
                        اصلی کن
                      </VibeButton>
                    )}
                    <VibeButton
                      variant="ghost"
                      size="icon"
                      className="admin-icon-button danger"
                      onClick={() => removeImage(index)}
                      aria-label="حذف تصویر"
                    >
                      <Trash2 size={14} />
                    </VibeButton>
                  </div>
                ))}
                <VibeButton variant="ghost" className="admin-button admin-button-ghost admin-add-image" onClick={addImage}>
                  <ImagePlus size={15} /> افزودن تصویر
                </VibeButton>
              </div>
            </section>

            <section className="admin-form-section">
              <div className="admin-form-section-head">
                <h3>رنگ‌بندی، سایز و موجودی انبار</h3>
                <p>هر ترکیب رنگ و سایز یک تنوع مستقل با موجودی و اختلاف قیمت خودش است.</p>
              </div>

              <div className="admin-variant-head" aria-hidden="true">
                <span>رنگ</span>
                <span>نام رنگ</span>
                <span>سایز</span>
                <span>موجودی</span>
                <span>اختلاف قیمت</span>
                <span />
              </div>

              <div className="admin-variant-list">
                {variants.map((variant, index) => (
                  <div className="admin-variant-row" key={index}>
                    <label className="admin-color-input">
                      <input
                        type="color"
                        value={variant.colorHex}
                        onChange={(event) => updateVariant(index, 'colorHex', event.target.value)}
                        aria-label={`کد رنگ ردیف ${formatNumber(index + 1)}`}
                      />
                      <span dir="ltr">{variant.colorHex}</span>
                    </label>
                    <Input
                      required
                      value={variant.colorName}
                      onChange={(event) => updateVariant(index, 'colorName', event.target.value)}
                      placeholder="نام رنگ"
                      aria-label={`نام رنگ ردیف ${formatNumber(index + 1)}`}
                    />
                    <Select
                      value={variant.size}
                      onChange={(event) => updateVariant(index, 'size', event.target.value)}
                      aria-label={`سایز ردیف ${formatNumber(index + 1)}`}
                      options={SIZES.map((size) => ({ value: size, label: size }))}
                    />
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      value={variant.stock}
                      onChange={(event) => updateVariant(index, 'stock', Number(event.target.value))}
                      placeholder="موجودی"
                      aria-label={`موجودی ردیف ${formatNumber(index + 1)}`}
                      dir="ltr"
                    />
                    <Input
                      type="number"
                      step={1000}
                      value={variant.priceDiff}
                      onChange={(event) => updateVariant(index, 'priceDiff', Number(event.target.value))}
                      placeholder="۰"
                      aria-label={`اختلاف قیمت ردیف ${formatNumber(index + 1)}`}
                      dir="ltr"
                    />
                    <VibeButton
                      variant="ghost"
                      size="icon"
                      className="admin-icon-button danger"
                      onClick={() => removeVariant(index)}
                      disabled={variants.length === 1}
                      title="حذف این تنوع"
                      aria-label={`حذف تنوع ${formatNumber(index + 1)}`}
                    >
                      <Trash2 size={14} />
                    </VibeButton>
                  </div>
                ))}
              </div>

              <div className="admin-variant-footer">
                <VibeButton variant="ghost" className="admin-button admin-button-ghost" onClick={addVariant}>
                  <Plus size={15} /> افزودن رنگ / سایز
                </VibeButton>
                <div className="admin-variant-summary">
                  <span>
                    <Package size={14} /> {formatNumber(variants.length)} تنوع · {formatNumber(totalStock)} عدد موجودی
                  </span>
                  <span>
                    <Sparkles size={14} /> قیمت نهایی: {formatMoney(minPrice)} تا {formatMoney(maxPrice)} تومان
                  </span>
                </div>
              </div>
            </section>

            <label className="admin-toggle-field">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => {
                  setIsActive(event.target.checked);
                  markDirty();
                }}
              />
              <span className="admin-toggle-copy">
                <strong>نمایش محصول در فروشگاه</strong>
                <small>اگر غیرفعال شود، محصول در ویترین و جستجوی فروشگاه نمایش داده نمی‌شود.</small>
              </span>
              <span className={`admin-switch ${isActive ? 'on' : ''}`} aria-hidden="true">
                <span />
              </span>
            </label>
          </div>

          <footer className="admin-modal-foot">
            <VibeButton variant="ghost" className="admin-button admin-button-ghost" onClick={requestClose} disabled={loading}>
              انصراف
            </VibeButton>
            <VibeButton type="submit" variant="default" className="admin-button admin-button-primary" disabled={loading} aria-busy={loading}>
              {loading ? <Spinner size={15} /> : <Check size={15} />}
              {loading ? 'در حال ذخیره…' : isEdit ? 'ذخیره تغییرات' : 'ثبت محصول'}
            </VibeButton>
          </footer>
        </form>
      </div>
    </div>,
    document.body
  );
}
