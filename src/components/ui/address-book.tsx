'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import { LoadingButton } from '@/components/ui/loading-button';
import { Input } from '@/components/ui/input';
import { Button as VibeButton } from '@/components/ui/button';
import { FieldError, FormAlert, focusFirstInvalid, useFieldErrors } from '@/components/ui/form-feedback';
import { toAsciiDigits } from '@/lib/iranian/national-code';
import { isValidIranianMobile } from '@/lib/iranian/phone-number';

/* ------------------------------------------------------------------ */
/* Shared address book. Addresses live in localStorage under the same  */
/* key the account page used before, so nothing a user saved is lost.  */
/* Every writer announces its change, so the account page and the      */
/* checkout page stay in sync.                                         */
/* ------------------------------------------------------------------ */

export interface SavedAddress {
  id: string;
  title: string;
  recipientName: string;
  recipientPhone: string;
  city: string;
  postalCode: string;
  addressLine: string;
  isDefault: boolean;
}

const ADDRESSES_KEY = 'haven-addresses';
const ADDRESSES_EVENT = 'haven:addresses-changed';

export function readAddresses(): SavedAddress[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(ADDRESSES_KEY) ?? 'null');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item) => ({
        id: String(item.id ?? crypto.randomUUID()),
        title: String(item.title ?? ''),
        recipientName: String(item.recipientName ?? ''),
        recipientPhone: String(item.recipientPhone ?? ''),
        city: String(item.city ?? ''),
        postalCode: String(item.postalCode ?? ''),
        addressLine: String(item.addressLine ?? ''),
        isDefault: Boolean(item.isDefault),
      }));
  } catch {
    return [];
  }
}

export function writeAddresses(list: SavedAddress[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ADDRESSES_KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent(ADDRESSES_EVENT));
}

export function useSavedAddresses() {
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setAddresses(readAddresses());
    sync();
    setReady(true);
    window.addEventListener(ADDRESSES_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ADDRESSES_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const save = useCallback((address: SavedAddress): SavedAddress => {
    const current = readAddresses();
    const exists = current.some((item) => item.id === address.id);
    let saved = address;
    if (!exists && !current.some((item) => item.isDefault)) {
      saved = { ...address, isDefault: true };
    }
    let next: SavedAddress[];
    if (saved.isDefault) {
      next = [saved, ...current.filter((item) => item.id !== saved.id).map((item) => ({ ...item, isDefault: false }))];
    } else {
      next = exists
        ? current.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...current];
    }
    writeAddresses(next);
    return saved;
  }, []);

  const remove = useCallback((id: string) => {
    const next = readAddresses().filter((item) => item.id !== id);
    if (next.length > 0 && !next.some((item) => item.isDefault)) {
      next[0] = { ...next[0], isDefault: true };
    }
    writeAddresses(next);
  }, []);

  const setDefault = useCallback((id: string) => {
    writeAddresses(readAddresses().map((item) => ({ ...item, isDefault: item.id === id })));
  }, []);

  return { addresses, ready, save, remove, setDefault };
}

/* ------------------------------------------------------------------ */
/* Validation and the form fields, shared by the account page and the  */
/* checkout "add address" modal.                                       */
/* ------------------------------------------------------------------ */

type AddressField = 'title' | 'recipientName' | 'recipientPhone' | 'city' | 'postalCode' | 'addressLine';

export type AddressDraft = Omit<SavedAddress, 'id' | 'isDefault'>;

export const emptyAddressDraft: AddressDraft = {
  title: '',
  recipientName: '',
  recipientPhone: '',
  city: '',
  postalCode: '',
  addressLine: '',
};

export function validateAddress(draft: AddressDraft): Partial<Record<AddressField, string>> {
  const next: Partial<Record<AddressField, string>> = {};
  const postalCode = toAsciiDigits(draft.postalCode).replace(/\D/g, '');

  if (!draft.title.trim()) next.title = 'عنوان آدرس را وارد کن؛ مثل خانه.';
  if (!draft.recipientName.trim()) next.recipientName = 'نام گیرنده را وارد کن.';
  if (!draft.recipientPhone.trim()) next.recipientPhone = 'شماره موبایل گیرنده را وارد کن.';
  else if (!isValidIranianMobile(draft.recipientPhone)) {
    next.recipientPhone = 'شماره موبایل گیرنده معتبر نیست؛ مثل 09121234567.';
  }
  if (!draft.city.trim()) next.city = 'شهر را وارد کن.';
  if (postalCode && postalCode.length !== 10) next.postalCode = 'کد پستی باید دقیقاً ۱۰ رقم باشد.';
  if (!draft.addressLine.trim()) next.addressLine = 'آدرس کامل را وارد کن؛ خیابان، کوچه و پلاک.';

  return next;
}

interface AddressFormFieldsProps {
  draft: AddressDraft;
  onChange: (draft: AddressDraft) => void;
  errors: Partial<Record<AddressField, string>>;
  clearError: (field: AddressField) => void;
  idPrefix: string;
}

function AddressFormFields({ draft, onChange, errors, clearError, idPrefix }: AddressFormFieldsProps) {
  const bind = (field: AddressField) => ({
    id: `${idPrefix}-${field}`,
    value: draft[field],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange({ ...draft, [field]: event.target.value });
      clearError(field);
    },
    'aria-invalid': Boolean(errors[field]) || undefined,
    'aria-describedby': errors[field] ? `${idPrefix}-${field}-error` : undefined,
  });

  return (
    <>
      <label>
        <span>عنوان آدرس</span>
        <Input {...bind('title')} placeholder="مثلاً خانه" />
        <FieldError id={`${idPrefix}-title-error`}>{errors.title}</FieldError>
      </label>
      <label>
        <span>نام گیرنده</span>
        <Input {...bind('recipientName')} placeholder="نام گیرنده" autoComplete="name" />
        <FieldError id={`${idPrefix}-recipientName-error`}>{errors.recipientName}</FieldError>
      </label>
      <label>
        <span>شماره موبایل گیرنده</span>
        <Input {...bind('recipientPhone')} dir="ltr" inputMode="tel" placeholder="09121234567" autoComplete="tel" />
        <FieldError id={`${idPrefix}-recipientPhone-error`}>{errors.recipientPhone}</FieldError>
      </label>
      <label>
        <span>شهر</span>
        <Input {...bind('city')} placeholder="مثلاً تهران" autoComplete="address-level2" />
        <FieldError id={`${idPrefix}-city-error`}>{errors.city}</FieldError>
      </label>
      <label>
        <span>کد پستی (اختیاری)</span>
        <Input
          {...bind('postalCode')}
          dir="ltr"
          inputMode="numeric"
          placeholder="1234567890"
          autoComplete="postal-code"
          value={toAsciiDigits(draft.postalCode).replace(/\D/g, '').slice(0, 10)}
        />
        <FieldError id={`${idPrefix}-postalCode-error`}>{errors.postalCode}</FieldError>
      </label>
      <label>
        <span>آدرس کامل</span>
        <Input {...bind('addressLine')} placeholder="خیابان، کوچه، پلاک و واحد" autoComplete="street-address" />
        <FieldError id={`${idPrefix}-addressLine-error`}>{errors.addressLine}</FieldError>
      </label>
    </>
  );
}

interface AddressFormModalProps {
  open: boolean;
  initial?: SavedAddress | null;
  onClose: () => void;
  onSaved?: (address: SavedAddress) => void;
}

/** Add/edit dialog, mounted by both the account manager and the checkout picker. */
export function AddressFormModal({ open, initial = null, onClose, onSaved }: AddressFormModalProps) {
  const { save } = useSavedAddresses();
  const [draft, setDraft] = useState<AddressDraft>(emptyAddressDraft);
  const { errors, setAll, clearError } = useFieldErrors<AddressField>();
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(initial ? { ...initial } : emptyAddressDraft);
    setAll({});
    setFormError('');
  }, [open, initial, setAll]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError('');

    const next = validateAddress(draft);
    if (Object.keys(next).length > 0) {
      setAll(next);
      focusFirstInvalid(form);
      return;
    }

    setAll({});
    setBusy(true);
    try {
      const postalCode = toAsciiDigits(draft.postalCode).replace(/\D/g, '');
      const saved = save({
        ...(initial ?? { id: crypto.randomUUID(), isDefault: false }),
        ...draft,
        postalCode,
      });
      onSaved?.(saved);
      onClose();
    } catch {
      setFormError('آدرس ذخیره نشد. دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="haven-modal-overlay" role="dialog" aria-modal="true" aria-label="آدرس تحویل">
      <button type="button" className="haven-modal-backdrop" aria-label="بستن پنجره" onClick={onClose} />
      <div className="haven-modal address-modal">
        <div className="haven-modal-head">
          <h2>{initial ? 'ویرایش آدرس' : 'افزودن آدرس'}</h2>
          <VibeButton variant="ghost" size="icon" type="button" className="haven-modal-close" aria-label="بستن پنجره" onClick={onClose}>
            <X size={18} />
          </VibeButton>
        </div>
        <form className="account-form address-form" onSubmit={submit} noValidate>
          <AddressFormFields
            draft={draft}
            onChange={setDraft}
            errors={errors}
            clearError={clearError}
            idPrefix="address-modal"
          />
          <FormAlert>{formError}</FormAlert>
          <div className="address-form-actions">
            <LoadingButton type="submit" loading={busy} loadingText="در حال ذخیره...">
              ذخیره آدرس
            </LoadingButton>
            <VibeButton variant="ghost" className="ghost-button" type="button" onClick={onClose}>
              انصراف
            </VibeButton>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Account page: full control over every saved address.                */
/* ------------------------------------------------------------------ */

function AddressDetails({ address }: { address: SavedAddress }) {
  return (
    <>
      <strong>
        {address.title}
        {address.isDefault && <span className="address-default-chip">پیش‌فرض</span>}
      </strong>
      <span>
        {address.recipientName} · <bdi dir="ltr">{address.recipientPhone}</bdi>
      </span>
      <span>
        {address.city}، {address.addressLine}
        {address.postalCode ? ` — کد پستی ${address.postalCode}` : ''}
      </span>
    </>
  );
}

export function AddressManager() {
  const { addresses, remove, setDefault } = useSavedAddresses();
  const [editing, setEditing] = useState<SavedAddress | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      {addresses.length === 0 ? (
        <div className="account-empty">
          <MapPin size={26} />
          <p>هنوز آدرسی ثبت نکرده‌ای. اولین آدرست را اضافه کن تا موقع خرید فقط انتخابش کنی.</p>
        </div>
      ) : (
        <ul className="address-list">
          {addresses.map((address) => (
            <li key={address.id} className={address.isDefault ? 'is-default' : ''}>
              <div className="address-details">
                <AddressDetails address={address} />
              </div>
              <div className="address-actions">
                {!address.isDefault && (
                  <VibeButton
                    variant="ghost"
                    size="sm"
                    type="button"
                    className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100"
                    onClick={() => setDefault(address.id)}
                  >
                    پیش‌فرض
                  </VibeButton>
                )}
                <VibeButton
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100"
                  onClick={() => {
                    setEditing(address);
                    setModalOpen(true);
                  }}
                >
                  <Pencil size={13} /> ویرایش
                </VibeButton>
                <VibeButton
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100"
                  onClick={() => remove(address.id)}
                >
                  <Trash2 size={13} /> حذف
                </VibeButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <VibeButton
        variant="ghost"
        type="button"
        className="ghost-button address-add-button"
        onClick={() => {
          setEditing(null);
          setModalOpen(true);
        }}
      >
        <Plus size={15} /> افزودن آدرس
      </VibeButton>

      <AddressFormModal
        open={modalOpen}
        initial={editing}
        onClose={() => setModalOpen(false)}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Checkout: pick one of the saved addresses instead of typing it.     */
/* ------------------------------------------------------------------ */

export function AddressPicker({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const { addresses } = useSavedAddresses();
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="address-picker" role="radiogroup" aria-label="آدرس تحویل سفارش">
      {addresses.length === 0 && (
        <div className="address-picker-empty">
          <MapPin size={20} aria-hidden="true" />
          <span>هنوز نشانی ذخیره‌شده‌ای نداری؛ یک آدرس اضافه کن تا برای سفارش انتخابش کنی.</span>
        </div>
      )}
      {addresses.map((address) => (
        <label key={address.id} className={`address-option${address.id === selectedId ? ' is-selected' : ''}`}>
          <input
            type="radio"
            name="delivery-address"
            checked={address.id === selectedId}
            onChange={() => onSelect(address.id)}
          />
          <span className="address-option-marker" aria-hidden="true" />
          <span className="address-option-body">
            <span className="address-option-title">
              <MapPin size={14} aria-hidden="true" />
              {address.title}
              {address.isDefault && <span className="address-default-chip">پیش‌فرض</span>}
            </span>
            <span className="address-option-meta">
              {address.recipientName} · <bdi dir="ltr">{address.recipientPhone}</bdi> · {address.city}
            </span>
            <small className="address-option-line">
              {address.addressLine}{address.postalCode ? ` · کد پستی ${address.postalCode}` : ''}
            </small>
          </span>
        </label>
      ))}

      <div className="address-picker-links">
        <VibeButton
          variant="ghost"
          size="sm"
          type="button"
          className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100"
          onClick={() => setModalOpen(true)}
        >
          <Plus size={14} /> افزودن آدرس جدید
        </VibeButton>
        <Link className="text-link" href="/account#addresses">
          مدیریت آدرس‌ها در حساب کاربری
        </Link>
      </div>

      <AddressFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={(saved) => onSelect(saved.id)}
      />
    </div>
  );
}
