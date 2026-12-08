import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../lib/cn';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-line bg-surface text-ink hover:bg-surface-2',
  ghost: 'text-ink-muted hover:bg-surface-2 hover:text-ink',
  danger: 'bg-danger text-on-danger hover:opacity-90',
  inverse: 'text-on-brand hover:bg-on-brand/10',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 gap-1.5 px-3 text-small',
  md: 'h-10 gap-2 px-4 text-small',
  lg: 'h-12 gap-2 px-5 text-body',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leadingIcon?: IconName;
  trailingIcon?: IconName;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center rounded-control font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading ? (
        <Spinner />
      ) : leadingIcon ? (
        <Icon name={leadingIcon} size={size === 'sm' ? 15 : 17} />
      ) : null}
      <span>{children}</span>
      {!loading && trailingIcon ? (
        <Icon name={trailingIcon} size={size === 'sm' ? 15 : 17} />
      ) : null}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn('size-4 animate-spin', className)}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function IconButton({
  label,
  icon,
  className,
  ...props
}: { label: string; icon: IconName } & Omit<ButtonProps, 'children' | 'leadingIcon'>) {
  return (
    <Button
      aria-label={label}
      title={label}
      leadingIcon={icon}
      className={cn('px-0', className)}
      {...props}
    >
      <span className="sr-only">{label}</span>
    </Button>
  );
}
