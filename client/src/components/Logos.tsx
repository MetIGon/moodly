import { cn } from '../lib/cn';

/**
 * Знак бренда: мягкое сердце-капля с волной.
 * На светлом — основная версия (лавандовый знак на кремовом), на тёмном — светлый знак.
 * Внутри кремовой «плашки» (tone="primary") всегда основная версия.
 */
export function LogoMark({
  size = 36,
  className,
  tone = 'auto',
}: {
  size?: number;
  className?: string;
  tone?: 'auto' | 'primary';
}) {
  const primary = tone === 'primary';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M24 4C24 4 8.5 20.5 8.5 30a15.5 15.5 0 0 0 31 0C39.5 20.5 24 4 24 4z"
        className={primary ? 'fill-lavender' : 'fill-lavender dark:fill-sand'}
      />
      <path
        d="M14.5 30.5c3.2-2.8 6.4-2.8 9.5 0s6.3 2.8 9.5 0"
        fill="none"
        className={primary ? 'stroke-sand' : 'stroke-sand dark:stroke-plum'}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({
  size = 34,
  className,
  wordClassName,
  tone = 'auto',
}: {
  size?: number;
  className?: string;
  wordClassName?: string;
  tone?: 'auto' | 'primary';
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark size={size} tone={tone} />
      <span
        className={cn(
          'font-display text-h3 font-semibold leading-none tracking-tight text-ink',
          wordClassName
        )}
      >
        Moodly
      </span>
    </span>
  );
}
