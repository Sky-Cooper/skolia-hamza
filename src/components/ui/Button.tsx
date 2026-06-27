import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'gold' | 'navy' | 'danger' | 'outline' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  gold: 'text-white hover:opacity-90',
  navy: 'text-white hover:opacity-90',
  danger: 'text-white hover:opacity-90',
  outline: 't-surface border t-border t-text-2 t-hover',
  ghost: 't-text-2 t-hover',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-[12px] rounded-lg',
  md: 'h-10 px-4 text-[13px] rounded-xl',
  lg: 'h-11 px-5 text-[14px] rounded-xl',
};

export function Button({
  variant = 'gold',
  size = 'md',
  loading = false,
  fullWidth = false,
  icon,
  children,
  className = '',
  disabled,
  ...rest
}: ButtonProps) {
  const bg =
    variant === 'gold'
      ? { background: 'var(--gold)' }
      : variant === 'navy'
        ? { background: 'var(--accent)' }
        : variant === 'danger'
          ? { background: 'var(--rose)' }
          : undefined;

  return (
    <button
      className={`ring-focus inline-flex items-center justify-center gap-2 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      style={bg}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      )}
      {!loading && icon}
      {children}
    </button>
  );
}
