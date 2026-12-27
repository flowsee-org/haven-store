'use client';

import { useState, useCallback, forwardRef } from 'react';
import { Loader2, Check, ShoppingBag, ArrowLeft, Heart, X } from '@/components/ui/hugeicons';
import { Button as VibeButton } from '@/components/ui/button';

export interface LoadingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingText?: string;
  successText?: string;
  successIcon?: React.ReactNode;
  variant?: 'primary' | 'ghost' | 'light' | 'icon';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  showSuccess?: boolean;
  successDuration?: number;
  onSuccess?: () => void;
}

const SPINNER_SIZES = {
  sm: 14,
  md: 18,
  lg: 22,
};

const ICON_SIZES = {
  sm: 14,
  md: 18,
  lg: 22,
};

export const LoadingButton = forwardRef<HTMLButtonElement, LoadingButtonProps>(
  (
    {
      loading = false,
      loadingText,
      successText,
      successIcon,
      variant = 'primary',
      size = 'md',
      fullWidth = false,
      leftIcon,
      rightIcon,
      showSuccess = false,
      successDuration = 1800,
      onSuccess,
      onClick,
      disabled,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    const [success, setSuccess] = useState(false);
    const [loadingState, setLoadingState] = useState(false);

    const triggerSuccess = useCallback(() => {
      setSuccess(true);
      setLoadingState(false);
      onSuccess?.();
      setTimeout(() => setSuccess(false), successDuration);
    }, [onSuccess, successDuration]);

    const handleClick = useCallback(
      (event: React.MouseEvent<HTMLButtonElement>) => {
        if (onClick) {
          const result = onClick(event) as unknown;
          if (result && typeof result === 'object' && result !== null && 'finally' in result) {
            setLoadingState(true);
            (result as Promise<unknown>).finally(() => setLoadingState(false));
          }
        }
      },
      [onClick]
    );

    const isLoading = loading || loadingState;
    const isDisabled = disabled || isLoading || success;

    const variantClasses = {
      primary: 'primary-button',
      ghost: 'ghost-button',
      light: 'light-button',
      icon: 'icon-button',
    };

    const vibeVariant = {
      primary: 'default',
      ghost: 'ghost',
      light: 'outline',
      icon: 'ghost',
    } as const;

    const sizeClasses = {
      sm: 'btn-sm',
      md: '',
      lg: 'btn-lg',
    };

    const spinnerSize = SPINNER_SIZES[size];
    const iconSize = ICON_SIZES[size];

    if (variant === 'icon') {
      return (
        <VibeButton
          ref={ref}
          variant="ghost"
          size="icon"
          type="button"
          className={`icon-button ${className}`}
          disabled={isDisabled}
          onClick={handleClick}
          aria-busy={isLoading}
          aria-disabled={isDisabled}
          {...props}
        >
          {isLoading ? (
            <Loader2 size={spinnerSize} className="spinner" aria-hidden="true" />
          ) : success ? (
            <Check size={iconSize} className="success-icon" aria-hidden="true" />
          ) : (
            children
          )}
        </VibeButton>
      );
    }

    return (
      <VibeButton
        ref={ref}
        variant={vibeVariant[variant]}
        size={size}
        type="button"
        className={`${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? 'w-full' : ''} ${className} relative overflow-hidden`}
        disabled={isDisabled}
        onClick={handleClick}
        aria-busy={isLoading}
        aria-disabled={isDisabled}
        {...props}
      >
        <span
          className="flex items-center justify-center gap-2 transition-all duration-200"
          style={{
            opacity: isLoading && !success ? 0 : success ? 0 : 1,
            transform: isLoading && !success ? 'translateY(-10px)' : success ? 'translateY(10px)' : 'translateY(0)',
          }}
        >
          {!success && leftIcon && <span className="flex-shrink-0">{leftIcon}</span>}
          <span>{children}</span>
          {!success && rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
        </span>

        {isLoading && !success && (
          <span
            className="absolute inset-0 flex items-center justify-center gap-2"
            style={{ opacity: 1, transform: 'translateY(0)' }}
            aria-live="polite"
          >
            <Loader2 size={spinnerSize} className="spinner" aria-hidden="true" />
            {loadingText && <span>{loadingText}</span>}
          </span>
        )}

        {success && (
          <span
            className="absolute inset-0 flex items-center justify-center gap-2 text-emerald-600"
            style={{ opacity: 1, transform: 'translateY(0)' }}
            aria-live="polite"
          >
            {successIcon || <Check size={iconSize} className="success-icon" aria-hidden="true" />}
            {successText && <span>{successText}</span>}
          </span>
        )}

        <style jsx>{`
          .spinner {
            animation: spin 0.8s linear infinite;
          }
          .success-icon {
            animation: pop-in 0.3s cubic-bezier(0.2, 0.75, 0.25, 1) forwards;
          }
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes pop-in {
            from { transform: scale(0) rotate(-45deg); opacity: 0; }
            to { transform: scale(1) rotate(0deg); opacity: 1; }
          }
          .btn-sm {
            min-height: 38px;
            padding: 0 16px;
            font-size: 12px;
          }
          .btn-lg {
            min-height: 54px;
            padding: 0 28px;
            font-size: 14.5px;
          }
          .w-full {
            width: 100%;
          }
        `}</style>
      </VibeButton>
    );
  }
);

LoadingButton.displayName = 'LoadingButton';

export function PrimaryButton({
  children,
  loading,
  loadingText = 'در حال پردازش...',
  successText = 'انجام شد',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="primary"
      loading={loading}
      loadingText={loadingText}
      successText={successText}
      rightIcon={<ArrowLeft size={16} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}

export function GhostButton({
  children,
  loading,
  loadingText = 'در حال پردازش...',
  successText = 'انجام شد',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="ghost"
      loading={loading}
      loadingText={loadingText}
      successText={successText}
      rightIcon={<ArrowLeft size={16} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}

export function LightButton({
  children,
  loading,
  loadingText = 'در حال پردازش...',
  successText = 'انجام شد',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="light"
      loading={loading}
      loadingText={loadingText}
      successText={successText}
      rightIcon={<ArrowLeft size={16} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}

export function AddToCartButton({
  children = 'افزودن به سبد خرید',
  loading,
  loadingText = 'در حال افزودن...',
  successText = 'افزوده شد',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="primary"
      loading={loading}
      loadingText={loadingText}
      successText={successText}
      leftIcon={<ShoppingBag size={17} />}
      rightIcon={<ArrowLeft size={16} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}

export function FavoriteButton({
  isActive,
  loading,
  onClick,
  ...props
}: LoadingButtonProps & { isActive: boolean }) {
  return (
    <LoadingButton
      variant="icon"
      loading={loading}
      size="md"
      onClick={onClick}
      aria-label={isActive ? 'حذف از علاقه‌مندی‌ها' : 'ذخیره در علاقه‌مندی‌ها'}
      aria-pressed={isActive}
      className={isActive ? 'is-saved' : ''}
      {...props}
    >
      <Heart size={18} fill={isActive ? 'currentColor' : 'none'} />
    </LoadingButton>
  );
}

export function QuickAddButton({
  loading,
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="icon"
      loading={loading}
      size="md"
      onClick={onClick}
      aria-label="افزودن به سبد خرید"
      {...props}
    >
      <ShoppingBag size={17} />
    </LoadingButton>
  );
}

export function SubmitOrderButton({
  children = 'ثبت سفارش و پرداخت',
  loading,
  loadingText = 'در حال ثبت سفارش...',
  successText = 'سفارش ثبت شد',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="primary"
      size="lg"
      fullWidth
      loading={loading}
      loadingText={loadingText}
      successText={successText}
      rightIcon={<ArrowLeft size={17} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}

export function LoginButton({
  children = 'دریافت کد تأیید',
  loading,
  loadingText = 'در حال ارسال...',
  successText = 'ارسال شد',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="primary"
      size="md"
      fullWidth
      loading={loading}
      loadingText={loadingText}
      successText={successText}
      rightIcon={<ArrowLeft size={16} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}

export function VerifyCodeButton({
  children = 'ورود به حساب',
  loading,
  loadingText = 'در حال تأیید...',
  successText = 'ورود موفق',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="primary"
      size="md"
      fullWidth
      loading={loading}
      loadingText={loadingText}
      successText={successText}
      rightIcon={<ArrowLeft size={16} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}

export function SaveProfileButton({
  children = 'ذخیره نمایه',
  loading,
  loadingText = 'در حال ذخیره...',
  successText = 'ذخیره شد',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="primary"
      size="md"
      loading={loading}
      loadingText={loadingText}
      successText={successText}
      rightIcon={<ArrowLeft size={16} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}

export function AddAddressButton({
  children = 'افزودن آدرس',
  loading,
  loadingText = 'در حال افزودن...',
  successText = 'افزوده شد',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="ghost"
      size="md"
      loading={loading}
      loadingText={loadingText}
      successText={successText}
      rightIcon={<ArrowLeft size={16} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}

export function RemoveButton({
  loading,
  loadingText = 'در حال حذف...',
  successText = 'حذف شد',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="ghost"
      size="sm"
      loading={loading}
      loadingText={loadingText}
      successText={successText}
      leftIcon={<X size={14} />}
      onClick={onClick}
      {...props}
    >
      حذف
    </LoadingButton>
  );
}

export function ContinueShoppingButton({
  children = 'ادامه خرید',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="ghost"
      size="md"
      rightIcon={<ArrowLeft size={16} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}

export function ViewAllButton({
  children = 'دیدن همه',
  onClick,
  ...props
}: LoadingButtonProps) {
  return (
    <LoadingButton
      variant="primary"
      size="sm"
      rightIcon={<ArrowLeft size={14} />}
      onClick={onClick}
      {...props}
    >
      {children}
    </LoadingButton>
  );
}