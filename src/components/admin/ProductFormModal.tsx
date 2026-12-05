"use client";

import React, { useState } from "react";

export interface VariantInput {
  colorName: string;
  colorHex: string;
  size: string;
  stock: number;
  priceDiff: number;
}

export interface ProductFormData {
  id?: string;
  title: string;
  description: string;
  category: string;
  pattern: string;
  basePrice: number;
  images: string[];
  isActive: boolean;
  variants: VariantInput[];
}

interface Props {
  initialData?: ProductFormData | null;
  adminToken: string;
  onClose: () => void;
  onSaved: () => void;
}

const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "فری‌سایز"];
const CATEGORIES = ["شلوار", "تیشرت", "بلوز", "شومیز", "ست راحتی"];
const PATTERNS = ["ساده", "راه‌راه", "چهارخانه", "طرح‌دار"];

export default function ProductFormModal({
  initialData,
  adminToken,
  onClose,
  onSaved,
}: Props) {
  const isEdit = Boolean(initialData?.id);

  const [title, setTitle] = useState(initialData?.title || "");
  const [description, setDescription] = useState(initialData?.description || "");
  const [category, setCategory] = useState(initialData?.category || "شلوار");
  const [pattern, setPattern] = useState(initialData?.pattern || "ساده");
  const [basePrice, setBasePrice] = useState<number>(initialData?.basePrice || 0);
  const [imageUrl, setImageUrl] = useState(initialData?.images?.[0] || "");
  const [isActive, setIsActive] = useState(initialData?.isActive ?? true);

  const [variants, setVariants] = useState<VariantInput[]>(
    initialData?.variants?.length
      ? initialData.variants
      : [{ colorName: "صورتی", colorHex: "#e9a8b8", size: "M", stock: 10, priceDiff: 0 }]
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const addVariant = () => {
    setVariants([
      ...variants,
      { colorName: "مشکی", colorHex: "#1f2937", size: "L", stock: 5, priceDiff: 0 },
    ]);
  };

  const removeVariant = (index: number) => {
    if (variants.length === 1) return;
    setVariants(variants.filter((_, i) => i !== index));
  };

  const updateVariant = (index: number, field: keyof VariantInput, value: any) => {
    const updated = [...variants];
    updated[index] = { ...updated[index], [field]: value };
    setVariants(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const url = isEdit
        ? `/api/admin/products/${initialData!.id}`
        : "/api/admin/products";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": adminToken,
        },
        body: JSON.stringify({
          title,
          description,
          category,
          pattern,
          basePrice: Number(basePrice),
          images: imageUrl ? [imageUrl] : [],
          isActive,
          variants,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ذخیره‌سازی محصول");

      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" dir="rtl">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between border-b pb-3">
          <h2 className="text-lg font-bold text-gray-900">
            {isEdit ? `ویرایش محصول: ${initialData?.title}` : "افزودن محصول جدید به هاون"}
          </h2>
          <button onClick={onClose} className="text-sm text-gray-500 hover:text-gray-800">
            بستن ✕
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* اطلاعات اصلی */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">نام محصول *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: شلوار راحتی راه‌راه صورتی"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                قیمت پایه (تومان) *
              </label>
              <input
                type="number"
                required
                min={1000}
                value={basePrice}
                onChange={(e) => setBasePrice(Number(e.target.value))}
                placeholder="مثلاً: 680000"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">دسته‌بندی</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">طرح پارچه</label>
              <select
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
              >
                {PATTERNS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
              آدرس تصویر اصلی محصول (URL یا مسیر پوشه public)
            </label>
            <input
              dir="ltr"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="/images/products/pink-pants.jpg"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-left text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">توضیحات جنس و تن‌خور</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="نخی، سبک، مناسب استفاده روزمره..."
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
            />
          </div>

          {/* بخش رنگ‌بندی و سایزبندی */}
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-gray-800">
                تنوع رنگ‌بندی، سایز و موجودی انبار
              </span>
              <button
                type="button"
                onClick={addVariant}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
              >
                + افزودن رنگ / سایز
              </button>
            </div>

            <div className="space-y-2.5">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 items-center gap-2 rounded-xl bg-white p-2.5 shadow-sm"
                >
                  {/* انتخاب رنگ */}
                  <div className="col-span-2 flex items-center gap-1.5">
                    <input
                      type="color"
                      value={v.colorHex}
                      onChange={(e) => updateVariant(idx, "colorHex", e.target.value)}
                      className="h-8 w-8 cursor-pointer rounded border-0"
                    />
                  </div>

                  {/* نام رنگ */}
                  <div className="col-span-3">
                    <input
                      required
                      placeholder="نام رنگ"
                      value={v.colorName}
                      onChange={(e) => updateVariant(idx, "colorName", e.target.value)}
                      className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs"
                    />
                  </div>

                  {/* سایز */}
                  <div className="col-span-3">
                    <select
                      value={v.size}
                      onChange={(e) => updateVariant(idx, "size", e.target.value)}
                      className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs"
                    >
                      {SIZES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  {/* موجودی */}
                  <div className="col-span-3">
                    <input
                      type="number"
                      min={0}
                      placeholder="موجودی"
                      value={v.stock}
                      onChange={(e) => updateVariant(idx, "stock", Number(e.target.value))}
                      className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs"
                    />
                  </div>

                  {/* حذف سطر */}
                  <div className="col-span-1 text-center">
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      className="text-xs text-rose-500 hover:text-rose-700"
                      title="حذف این تنوع"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-xs text-gray-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded text-rose-600"
              />
              نمایش محصول در فروشگاه (فعال)
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={loading}
                className="rounded-xl bg-rose-700 px-6 py-2 text-sm font-medium text-white hover:bg-rose-800 disabled:opacity-50"
              >
                {loading ? "در حال ذخیره..." : isEdit ? "ذخیره تغییرات" : "ثبت محصول"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}