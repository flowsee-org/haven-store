'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Receipt,
  Trash2,
  Upload,
} from 'lucide-react';
import { LoadingButton } from '@/components/ui/loading-button';
import { Input } from '@/components/ui/input';
import { Button as VibeButton } from '@/components/ui/button';
import {
  FieldError,
  FormAlert,
  focusFirstInvalid,
  useFieldErrors,
} from '@/components/ui/form-feedback';
import { formatToman } from '@/lib/iranian/currency';
import { toAsciiDigits } from '@/lib/iranian/national-code';

interface ReceiptUploadProps {
  orderNumber: string;
  amountToman: number;
  merchantCardPan?: string;
  paymentExpiredAt?: string;
  onUploaded?: () => void;
}

type ReceiptField = 'image' | 'receiptReference';

/** The upload endpoint refuses anything larger; keep the client in step. */
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
/** Small photos in a web format are sent untouched so the receipt stays crisp. */
const KEEP_ORIGINAL_BYTES = 600 * 1024;
const KEEP_ORIGINAL_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

class ReceiptImageError extends Error {}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new ReceiptImageError('این فایل عکس نیست یا مرورگرت نتوانست بازش کند. یک عکس دیگر انتخاب کن.'));
    };
    img.src = url;
  });
}

function encodeJpeg(source: HTMLImageElement, maxSide: number, quality: number): Promise<Blob> {
  const width = source.naturalWidth || source.width;
  const height = source.naturalHeight || source.height;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const outWidth = Math.max(1, Math.round(width * scale));
  const outHeight = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new ReceiptImageError('مرورگرت نتوانست عکس را آماده کند. دوباره تلاش کن.');
  }
  // JPEG has no transparency: paint white first so PNG/WebP receipts stay readable.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, outWidth, outHeight);
  context.drawImage(source, 0, 0, outWidth, outHeight);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new ReceiptImageError('مرورگرت نتوانست عکس را آماده کند. دوباره تلاش کن.')),
      'image/jpeg',
      quality
    );
  });
}

/** Shrinks and re-encodes large photos so they upload quickly on mobile data. */
async function prepareReceiptImage(file: File): Promise<Blob> {
  if (file.size <= 0) {
    throw new ReceiptImageError('فایل انتخابی خالی است. یک عکس دیگر انتخاب کن.');
  }
  if (KEEP_ORIGINAL_TYPES.includes(file.type) && file.size <= KEEP_ORIGINAL_BYTES) {
    return file;
  }

  const source = await loadImage(file);
  const attempts: Array<[number, number]> = [
    [1600, 0.85],
    [1280, 0.72],
    [1024, 0.6],
  ];
  for (const [maxSide, quality] of attempts) {
    const blob = await encodeJpeg(source, maxSide, quality);
    if (blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  throw new ReceiptImageError('حجم عکس زیاد است. یک عکس دیگر انتخاب یا بگیر.');
}

export function ReceiptUpload({
  orderNumber,
  amountToman,
  merchantCardPan,
  paymentExpiredAt,
  onUploaded,
}: ReceiptUploadProps) {
  const idPrefix = useId();
  const galleryId = `${idPrefix}-gallery`;
  const cameraId = `${idPrefix}-camera`;
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [image, setImage] = useState<{ blob: Blob; previewUrl: string } | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [receiptReference, setReceiptReference] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [uploaded, setUploaded] = useState(false);
  const { errors, setAll, clearError } = useFieldErrors<ReceiptField>();

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    },
    []
  );

  const busy = preparing || submitting;

  const releasePreview = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
  };

  const chooseImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset so the same photo can be picked again after removing it.
    event.target.value = '';
    if (!file) return;

    setError('');
    clearError('image');
    setPreparing(true);
    try {
      const blob = await prepareReceiptImage(file);
      const previewUrl = URL.createObjectURL(blob);
      releasePreview();
      previewUrlRef.current = previewUrl;
      setImage({ blob, previewUrl });
      setUploadedUrl(null);
    } catch (err) {
      setError(
        err instanceof ReceiptImageError
          ? err.message
          : 'خواندن عکس انجام نشد. یک عکس دیگر انتخاب یا بگیر.'
      );
    } finally {
      setPreparing(false);
    }
  };

  const removeImage = () => {
    if (busy) return;
    releasePreview();
    setImage(null);
    setUploadedUrl(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setError('');

    const next: Partial<Record<ReceiptField, string>> = {};
    const reference = toAsciiDigits(receiptReference).replace(/\D/g, '');

    if (!image) next.image = 'عکس فیش را از گالری یا دوربین گوشی انتخاب یا بگیر.';
    if (!reference) next.receiptReference = 'شماره پیگیری بانکی را وارد کن.';
    else if (reference.length < 6) next.receiptReference = 'شماره پیگیری باید دست‌کم ۶ رقم باشد.';
    else if (reference.length > 24) next.receiptReference = 'شماره پیگیری حداکثر ۲۴ رقم است.';

    if (Object.keys(next).length > 0) {
      setAll(next);
      focusFirstInvalid(form);
      return;
    }

    setAll({});
    setSubmitting(true);

    try {
      let receiptUrl = uploadedUrl;
      if (!receiptUrl && image) {
        const extension =
          image.blob.type === 'image/png' ? 'png' : image.blob.type === 'image/webp' ? 'webp' : 'jpg';
        const payload = new FormData();
        payload.append('orderNumber', orderNumber);
        payload.append('receipt', image.blob, `receipt.${extension}`);

        const upload = await fetch('/api/payments/receipt/upload', { method: 'POST', body: payload });
        const uploadBody = await upload.json().catch(() => ({}));
        if (!upload.ok) {
          setError(uploadBody.error || 'آپلود عکس فیش انجام نشد. دوباره تلاش کن.');
          return;
        }
        receiptUrl = typeof uploadBody.receiptUrl === 'string' ? uploadBody.receiptUrl : null;
        if (!receiptUrl) {
          setError('آپلود عکس فیش انجام نشد. دوباره تلاش کن.');
          return;
        }
        setUploadedUrl(receiptUrl);
      }

      const res = await fetch('/api/payments/receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, receiptUrl, receiptReference: reference }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error || 'فیش پرداختت ثبت نشد. دوباره تلاش کن.');
        return;
      }
      setUploaded(true);
      onUploaded?.();
    } catch {
      setError('نتوانستیم به سرور وصل شویم. اتصالت را بررسی کن و دوباره تلاش کن.');
    } finally {
      setSubmitting(false);
    }
  };

  const expiryLabel = paymentExpiredAt
    ? `مهلت پرداخت تا ${new Date(paymentExpiredAt).toLocaleString('fa-IR', {
        timeZone: 'Asia/Tehran',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })}`
    : '';

  if (uploaded) {
    return (
      <div className="receipt-done" role="status">
        <CheckCircle2 size={30} aria-hidden="true" />
        <h3>فیش پرداخت ثبت شد</h3>
        <p>فیشت دریافت شد؛ بعد از بررسی تیم هاون، سفارشت تأیید می‌شود.</p>
      </div>
    );
  }

  const sizeLabel = image
    ? `${Math.max(1, Math.round(image.blob.size / 1024)).toLocaleString('fa-IR')} کیلوبایت`
    : '';

  return (
    <div className="receipt-card">
      <div className="pay-card-head">
        <span className="pay-card-icon"><Upload size={18} aria-hidden="true" /></span>
        <div>
          <h2>ثبت فیش پرداخت</h2>
          <p>بعد از واریز، عکس فیش را انتخاب یا بگیر و شماره پیگیری بانکی را وارد کن.</p>
        </div>
      </div>

      <div className="pay-amount">
        <span>مبلغ قابل پرداخت</span>
        <strong>{formatToman(amountToman)}</strong>
      </div>

      {merchantCardPan && (
        <div className="pay-destination">
          <h3><Receipt size={14} aria-hidden="true" /> شماره کارت مقصد</h3>
          <p className="pay-pan">{merchantCardPan}</p>
        </div>
      )}

      {expiryLabel && (
        <p className="pay-expiry">
          <Clock size={12} aria-hidden="true" />
          {expiryLabel}
        </p>
      )}

      <form className="pay-form" onSubmit={handleSubmit} noValidate>
        <div className="pay-field">
          <span className="pay-label">عکس فیش پرداخت</span>

          {image ? (
            <div className="receipt-picked">
              {/* Local preview of the photo that will be uploaded. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="receipt-picked-img"
                src={image.previewUrl}
                alt="پیش‌نمایش عکس فیش پرداخت"
              />
              <div className="receipt-picked-copy">
                <strong>عکس فیش آماده است</strong>
                <small>{sizeLabel}</small>
              </div>
              <VibeButton
                variant="ghost"
                size="icon"
                className="icon-button"
                aria-label="حذف عکس فیش"
                onClick={removeImage}
                disabled={busy}
              >
                <Trash2 size={16} />
              </VibeButton>
            </div>
          ) : null}

          <div className="receipt-pick-actions" role="group" aria-label="انتخاب عکس فیش پرداخت">
            <VibeButton
              variant="outline"
              className="receipt-pick-btn"
              onClick={() => galleryRef.current?.click()}
              disabled={busy}
              aria-invalid={errors.image ? true : undefined}
              aria-describedby={errors.image ? 'receipt-image-error' : undefined}
            >
              <ImageIcon size={18} aria-hidden="true" />
              <span>{preparing ? 'در حال آماده‌سازی عکس…' : image ? 'انتخاب دوباره از گالری' : 'انتخاب از گالری'}</span>
            </VibeButton>
            <VibeButton
              variant="outline"
              className="receipt-pick-btn"
              onClick={() => cameraRef.current?.click()}
              disabled={busy}
            >
              <Camera size={18} aria-hidden="true" />
              <span>{image ? 'گرفتن عکس دوباره' : 'گرفتن عکس'}</span>
            </VibeButton>
          </div>
          <FieldError id="receipt-image-error">{errors.image}</FieldError>
        </div>

        <input
          ref={galleryRef}
          id={galleryId}
          className="sr-only"
          type="file"
          accept="image/*"
          tabIndex={-1}
          onChange={chooseImage}
          disabled={busy}
          aria-label="انتخاب عکس فیش پرداخت از گالری"
        />
        <input
          ref={cameraRef}
          id={cameraId}
          className="sr-only"
          type="file"
          accept="image/*"
          capture="environment"
          tabIndex={-1}
          onChange={chooseImage}
          disabled={busy}
          aria-label="گرفتن عکس فیش پرداخت با دوربین"
        />

        <div className="pay-field">
          <label htmlFor="receipt-reference">شماره پیگیری بانکی</label>
          <Input
            id="receipt-reference"
            inputMode="numeric"
            dir="ltr"
            value={receiptReference}
            onChange={(event) => {
              setReceiptReference(event.target.value);
              clearError('receiptReference');
            }}
            placeholder="شماره پیگیری روی فیش"
            aria-invalid={Boolean(errors.receiptReference) || undefined}
            aria-describedby={errors.receiptReference ? 'receipt-reference-error' : undefined}
          />
          <FieldError id="receipt-reference-error">{errors.receiptReference}</FieldError>
        </div>

        <FormAlert>{error}</FormAlert>

        <LoadingButton
          fullWidth
          disabled={submitting || preparing}
          loading={submitting}
          loadingText="در حال ثبت فیش..."
          type="submit"
          rightIcon={<Upload size={16} />}
        >
          ثبت فیش و تأیید درخواست پرداخت
        </LoadingButton>
      </form>
    </div>
  );
}
