import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { CRISIS_PHONE, CRISIS_PHONE_HREF, CRISIS_TEXT } from '../lib/moods';
import { isNetworkError, type ApiError } from '../lib/api';
import { Button, Card, Skeleton } from './ui';
import { IconAlert, IconHeart, IconPhone, IconRefresh, IconSparkle, IconWifiOff, IconX } from './icons';

/** Ненавязчивая ссылка на линию психологической помощи (п.20 ТЗ) */
export function CrisisLink({
  className,
  center = false,
  onStructure = false,
}: {
  className?: string;
  center?: boolean;
  onStructure?: boolean;
}) {
  return (
    <p
      className={cn(
        'text-caption',
        onStructure ? 'text-sand/85' : 'text-soft',
        center && 'text-center',
        className
      )}
    >
      <a
        href={CRISIS_PHONE_HREF}
        className={cn(
          'inline-flex items-start gap-1.5 underline decoration-2 underline-offset-4 transition',
          onStructure
            ? 'decoration-sand/50 hover:text-sand'
            : 'decoration-brand/50 hover:text-ink'
        )}
      >
        <IconHeart size={15} className={cn('mt-0.5 shrink-0', onStructure ? 'text-sand' : 'text-brand-deep')} />
        <span>
          {CRISIS_TEXT} —{' '}
          <span className={cn('font-semibold', onStructure ? 'text-sand' : 'text-ink')}>{CRISIS_PHONE}</span>
        </span>
      </a>
    </p>
  );
}

export function CrisisCard({ className }: { className?: string }) {
  return (
    <section className={cn('rounded-card border border-line/70 bg-surface p-5 shadow-soft', className)}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-ink">
          <IconHeart size={20} />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-h3 font-semibold text-brand">Если тебе тяжело</h3>
          <p className="mt-1 text-body-m text-ink/85">
            Это нормально — просить поддержку. Если становится совсем тяжело, позвони на линию психологической
            помощи.
          </p>
          <a
            href={CRISIS_PHONE_HREF}
            className="mt-3 inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-body-m font-semibold text-ink shadow-soft transition hover:bg-surface2"
          >
            <IconPhone size={17} className="text-brand-deep" />
            {CRISIS_PHONE}
          </a>
          <p className="mt-3 text-caption text-soft">
            Moodly — не медицинский сервис, не ставит диагнозов и не заменяет специалиста.
          </p>
        </div>
      </div>
    </section>
  );
}

export function EmptyState({
  title,
  text,
  icon,
  action,
  showCrisis = true,
  className,
}: {
  title: string;
  text: string;
  icon?: ReactNode;
  action?: ReactNode;
  showCrisis?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-card border border-dashed border-line bg-surface px-6 py-9 text-center shadow-soft',
        className
      )}
    >
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-ink">
        {icon ?? <IconSparkle size={26} />}
      </div>
      <h3 className="text-balance font-display text-h3 font-semibold text-brand">{title}</h3>
      <p className="mx-auto mt-2 max-w-xs text-balance text-body-m text-soft">{text}</p>
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{action}</div>}
      {showCrisis && <CrisisLink center className="mx-auto mt-6 max-w-xs" />}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  title,
  compact = false,
  className,
}: {
  error?: unknown;
  onRetry?: () => void;
  title?: string;
  compact?: boolean;
  className?: string;
}) {
  const network = error === undefined ? true : isNetworkError(error) || (error as ApiError)?.status === 503;
  const message = network
    ? 'Похоже, пропала связь. Проверь интернет — и попробуй ещё раз, данные никуда не денутся.'
    : (error as Error)?.message || 'Что-то пошло не так. Попробуй ещё раз.';

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center rounded-card border border-line/70 bg-surface px-5 text-center shadow-soft',
        compact ? 'py-6' : 'py-9',
        className
      )}
    >
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-accent/20 text-ink">
        {network ? <IconWifiOff size={24} /> : <IconAlert size={24} />}
      </div>
      <h3 className="font-display text-h3 font-semibold text-brand">
        {title || (network ? 'Нет связи с интернетом' : 'Не получилось загрузить')}
      </h3>
      <p className="mt-1.5 max-w-xs text-body-m text-soft">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <IconRefresh size={16} /> Попробовать снова
        </Button>
      )}
    </div>
  );
}

export function OfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[90] flex items-center justify-center gap-2 bg-plum px-4 py-1.5 text-caption font-semibold text-sand"
    >
      <IconWifiOff size={14} /> Нет сети — показываем сохранённое
    </div>
  );
}

/** Ошибка сохранения: мягкий баннер с повтором (п.17 ТЗ) */
export function InlineError({
  title = 'Не получилось сохранить',
  text,
  onRetry,
  retryLabel = 'Повторить',
  className,
}: {
  title?: string;
  text?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3',
        className
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <IconAlert size={18} className="mt-0.5 shrink-0 text-danger" />
        <div className="min-w-0">
          <p className="text-body-m font-bold text-ink">{title}</p>
          {text && <p className="mt-0.5 text-caption text-ink/75">{text}</p>}
        </div>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <IconRefresh size={15} /> {retryLabel}
        </Button>
      )}
    </div>
  );
}

const DRIFT_DOTS = [
  { dx: '-44px', dy: '-62px', color: '#FF9E7D', delay: '0.15s' },
  { dx: '40px', dy: '-70px', color: '#8E7CC3', delay: '0.25s' },
  { dx: '-68px', dy: '-18px', color: '#7FB6A4', delay: '0.2s' },
  { dx: '66px', dy: '-24px', color: '#FF9E7D', delay: '0.3s' },
  { dx: '-22px', dy: '-84px', color: '#D9D2E9', delay: '0.35s' },
  { dx: '24px', dy: '-88px', color: '#7FB6A4', delay: '0.1s' },
];

/** Успешное действие с тёплой анимацией (п.17 ТЗ) */
export function SuccessCheck({ size = 112, replayKey = 0 }: { size?: number; replayKey?: number }) {
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }} key={replayKey}>
      <span className="absolute inset-0 rounded-full bg-good/30 animate-ring" aria-hidden="true" />
      <div className="relative flex h-full w-full animate-pop-in items-center justify-center rounded-full bg-good shadow-soft">
        <svg viewBox="0 0 48 48" width={size * 0.58} height={size * 0.58} fill="none" aria-hidden="true">
          <path
            className="animate-draw"
            d="M11 25.5 20 34.5 37 15"
            stroke="#3B2F4A"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {DRIFT_DOTS.map((dot, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="animate-drift pointer-events-none absolute left-1/2 top-1/2 h-2.5 w-2.5 rounded-full"
          style={
            {
              background: dot.color,
              animationDelay: dot.delay,
              '--dx': dot.dx,
              '--dy': dot.dy,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel = 'Подтвердить',
  cancelLabel = 'Отмена',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  text?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-plum/45 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onCancel();
      }}
    >
      <div className="animate-rise w-full max-w-sm rounded-card border border-line/70 bg-surface p-6 shadow-lift">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-balance font-display text-h3 font-semibold text-brand">{title}</h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Закрыть"
            className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-soft transition hover:bg-surface2 hover:text-ink"
          >
            <IconX size={18} />
          </button>
        </div>
        {text && <p className="mt-2 text-body-m text-soft">{text}</p>}
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-5 flex gap-2.5">
          <Button variant="outline" className="flex-1" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} className="flex-1" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-card border border-line/70 bg-surface p-4 shadow-soft">
          <div className="flex gap-3">
            <Skeleton className="h-11 w-11 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <Card className={cn('space-y-3', className)} aria-hidden="true">
      <Skeleton className="h-5 w-40" />
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton key={index} className={cn('h-4', index === lines - 1 ? 'w-1/2' : 'w-full')} />
      ))}
    </Card>
  );
}

export function BootSkeleton() {
  return (
    <div className="min-h-dvh bg-bg px-4 py-6">
      <div className="mx-auto max-w-xl space-y-4">
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-64 w-full rounded-card" />
        <Skeleton className="h-40 w-full rounded-card" />
        <Skeleton className="h-24 w-full rounded-card" />
      </div>
    </div>
  );
}
