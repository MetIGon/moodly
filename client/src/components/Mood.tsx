import type { CSSProperties } from 'react';
import { cn } from '../lib/cn';
import { MOODS, moodColor, moodLabel } from '../lib/moods';
import type { Mood } from '../types';

const MOUTH: Record<Mood, string> = {
  1: 'M13 28 Q20 21.5 27 28',
  2: 'M13.5 27 Q20 23.2 26.5 27',
  3: 'M14 25.2 H26',
  4: 'M13 23.3 Q20 28.6 27 23.3',
  5: 'M12 22 Q20 30.5 28 22',
};

export function MoodFace({
  mood,
  size,
  className,
}: {
  mood: Mood | number;
  size?: number;
  className?: string;
}) {
  const safe = Math.min(Math.max(Math.round(mood), 1), 5) as Mood;
  return (
    <svg
      viewBox="0 0 40 40"
      style={size ? { width: size, height: size } : undefined}
      className={cn(size ? 'shrink-0' : 'h-full w-full', className)}
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="20" fill={moodColor(safe)} />
      <circle cx="14.2" cy="16.2" r="1.7" fill="#3B2F4A" opacity="0.78" />
      <circle cx="25.8" cy="16.2" r="1.7" fill="#3B2F4A" opacity="0.78" />
      <path
        d={MOUTH[safe]}
        fill="none"
        stroke="#3B2F4A"
        strokeOpacity="0.78"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Шкала из 5 крупных скруглённых точек: от приглушённого Sage к тёплому Peach */
export function MoodScale({
  value,
  onChange,
  size = 'md',
  showLabels = true,
  label = 'Как ты сегодня?',
}: {
  value: Mood | null;
  onChange: (mood: Mood) => void;
  size?: 'sm' | 'md' | 'lg';
  showLabels?: boolean;
  label?: string;
}) {
  const dot = size === 'lg' ? 68 : size === 'md' ? 56 : 42;
  return (
    <div role="radiogroup" aria-label={label} className="flex items-end justify-between gap-1.5 sm:gap-3">
      {MOODS.map((m) => {
        const active = value === m.value;
        return (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${m.value} из 5 — ${m.label}`}
            onClick={() => onChange(m.value)}
            className="group flex min-w-0 flex-1 flex-col items-center gap-2 rounded-2xl focus-visible:outline-none"
          >
            <span
              style={{ '--dot': `${dot}px` } as CSSProperties}
              className={cn(
                'flex aspect-square w-full max-w-[var(--dot)] items-center justify-center rounded-full transition-all duration-200 group-active:scale-95 group-focus-visible:ring-4 group-focus-visible:ring-brand/40',
                active
                  ? 'scale-105 ring-4 ring-brand/50 ring-offset-[3px] ring-offset-surface'
                  : 'group-hover:scale-105'
              )}
            >
              <MoodFace mood={m.value} />
            </span>
            {showLabels && (
              <span
                className={cn(
                  'text-center text-caption font-semibold transition-colors',
                  active ? 'text-ink' : 'text-soft'
                )}
              >
                {m.label}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function MoodLegend({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-x-3 gap-y-2', className)}>
      {MOODS.map((m) => (
        <span key={m.value} className="inline-flex items-center gap-1.5 text-caption font-medium text-soft">
          <MoodFace mood={m.value} size={20} />
          {m.label}
        </span>
      ))}
    </div>
  );
}

export function MoodBadge({ mood, className }: { mood: Mood | number; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-semibold text-plum',
        className
      )}
      style={{ backgroundColor: moodColor(mood) }}
    >
      {moodLabel(mood)}
    </span>
  );
}
