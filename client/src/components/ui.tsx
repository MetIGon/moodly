import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '../lib/cn';
import { IconChevronDown } from './icons';

type ButtonVariant = 'primary' | 'accent' | 'soft' | 'outline' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-onbrand shadow-soft hover:brightness-105',
  accent: 'bg-accent text-plum shadow-soft hover:brightness-[1.04]',
  soft: 'bg-brand-soft text-ink hover:brightness-[0.97] dark:hover:brightness-110',
  outline: 'border border-line bg-surface text-ink hover:bg-surface2',
  ghost: 'text-ink/75 hover:bg-surface2 hover:text-ink',
  danger: 'bg-danger text-ondanger shadow-soft hover:brightness-105',
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-9 gap-1.5 px-3.5 text-caption font-semibold',
  md: 'h-11 gap-2 px-5 text-body-m font-semibold',
  lg: 'h-[52px] gap-2 px-6 text-body-l font-semibold',
  icon: 'h-11 w-11 p-0',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-full font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...rest}
    >
      {loading && (
        <span
          className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

export function Card({
  children,
  className,
  as: Tag = 'section',
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article' | 'aside';
}) {
  return (
    <Tag className={cn('rounded-card border border-line/70 bg-surface p-5 shadow-soft', className)}>{children}</Tag>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        <h1 className="text-balance font-display text-h1 font-bold text-brand">{title}</h1>
        {subtitle && <p className="mt-1.5 text-body-m text-soft">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid, ...rest },
  ref
) {
  return (
    <input
      ref={ref}
      className={cn(
        'h-12 w-full rounded-2xl border bg-surface px-4 text-body-m text-ink placeholder:text-soft/70 transition focus:outline-none focus:ring-4',
        invalid
          ? 'border-danger/70 focus:border-danger focus:ring-danger/15'
          : 'border-line focus:border-brand focus:ring-brand/20',
        className
      )}
      {...rest}
    />
  );
});

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid, ...rest },
  ref
) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'min-h-[104px] w-full resize-y rounded-2xl border bg-surface px-4 py-3 text-body-m text-ink placeholder:text-soft/70 transition focus:outline-none focus:ring-4',
        invalid
          ? 'border-danger/70 focus:border-danger focus:ring-danger/15'
          : 'border-line focus:border-brand focus:ring-brand/20',
        className
      )}
      {...rest}
    />
  );
});

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-body-m font-semibold text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-caption font-semibold text-danger">{error}</p>
      ) : hint ? (
        <p className="text-caption text-soft">{hint}</p>
      ) : null}
    </div>
  );
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn('relative', className)}>
      <select
        {...rest}
        className="h-11 w-full appearance-none rounded-2xl border border-line bg-surface pl-4 pr-9 text-body-m font-medium text-ink focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/20"
      >
        {children}
      </select>
      <IconChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-soft" />
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
  ariaLabel,
}: {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn('grid gap-1 rounded-2xl bg-surface2 p-1', className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-body-m font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40',
              active ? 'bg-surface text-ink shadow-soft' : 'text-soft hover:text-ink'
            )}
          >
            {option.icon}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-55"
    >
      <span className="min-w-0">
        <span className="block text-body-m font-semibold text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-caption text-soft">{description}</span>}
      </span>
      <span
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-good' : 'bg-line'
        )}
      >
        <span
          className={cn(
            'absolute top-1 h-5 w-5 rounded-full bg-bg shadow-soft transition-all',
            checked ? 'left-6' : 'left-1'
          )}
        />
      </span>
    </button>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-2xl bg-line/60', className)} aria-hidden="true" />;
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-line/80', className)} />;
}

export function Notice({
  tone = 'info',
  children,
  className,
}: {
  tone?: 'info' | 'error' | 'success';
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cn(
        'flex items-start gap-2.5 rounded-2xl px-4 py-3 text-body-m',
        tone === 'error' && 'bg-danger/10 text-danger',
        tone === 'info' && 'bg-brand-soft text-ink',
        tone === 'success' && 'bg-good/20 text-ink',
        className
      )}
    >
      {children}
    </div>
  );
}
