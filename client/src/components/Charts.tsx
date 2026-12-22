import { Fragment } from 'react';
import { cn } from '../lib/cn';
import { WEEKDAYS_SHORT, formatDateWithWeekday, weekdayIndex } from '../lib/dates';
import { MOODS, moodColor, moodLabel } from '../lib/moods';
import type { MonthDay, WeekDay } from '../types';
import { MoodFace } from './Mood';

/** Столбчатый график настроения за неделю: без «больничных» осей, в единой мягкой сетке */
export function WeekChart({ days, compact = false }: { days: WeekDay[]; compact?: boolean }) {
  return (
    <div
      className={cn('relative flex items-end justify-between gap-2', compact ? 'h-24' : 'h-40')}
      role="img"
      aria-label={`Настроение по дням: ${days
        .map((d) => `${WEEKDAYS_SHORT[weekdayIndex(d.date)]} — ${d.mood != null ? moodLabel(d.mood) : 'нет отметки'}`)
        .join(', ')}`}
    >
      {/* Мягкая единая сетка из линий Mist — без жёстких осей */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
        {[0, 1, 2, 3].map((line) => (
          <span key={line} className="h-px w-full bg-line/50" />
        ))}
      </div>
      {days.map((day) => {
        const mood = day.mood;
        const pct = mood != null ? Math.max(12, Math.min(100, (mood / 5) * 100)) : 0;
        return (
          <div
            key={day.date}
            className="relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-1.5"
            title={`${formatDateWithWeekday(day.date)}: ${mood != null ? moodLabel(mood) : 'нет отметки'}`}
          >
            <div className="relative flex w-full max-w-[34px] flex-1 items-end justify-center">
              <div className="flex h-full w-full items-end overflow-hidden rounded-full bg-surface2/80">
                {mood != null ? (
                  <div
                    className="w-full rounded-full transition-all duration-700 ease-out"
                    style={{ height: `${pct}%`, backgroundColor: moodColor(mood) }}
                  />
                ) : (
                  <div className="mx-auto mb-2 h-1.5 w-1.5 rounded-full bg-line" />
                )}
              </div>
            </div>
            <span
              className={cn(
                'text-caption font-semibold uppercase leading-none',
                day.isToday ? 'text-ink' : 'text-soft'
              )}
            >
              {WEEKDAYS_SHORT[weekdayIndex(day.date)]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Календарь-тепловая сетка за месяц: цвет клетки — настроение дня */
export function MonthHeatmap({
  days,
  monthKey,
  today,
  selectedDate,
  onSelect,
}: {
  days: MonthDay[];
  monthKey: string;
  today: string;
  selectedDate: string | null;
  onSelect: (day: MonthDay) => void;
}) {
  const offset = weekdayIndex(`${monthKey}-01`);
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-caption font-semibold uppercase text-soft">
        {WEEKDAYS_SHORT.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1.5">
        {Array.from({ length: offset }).map((_, index) => (
          <span key={`empty-${index}`} aria-hidden="true" />
        ))}
        {days.map((day) => {
          const mood = day.mood;
          const future = day.date > today;
          const selected = selectedDate === day.date;
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelect(day)}
              title={`${formatDateWithWeekday(day.date)}: ${mood != null ? moodLabel(mood) : 'нет отметки'}`}
              aria-label={`${formatDateWithWeekday(day.date)}: ${mood != null ? moodLabel(mood) : 'нет отметки'}`}
              aria-pressed={selected}
              className={cn(
                'relative flex aspect-square w-full items-center justify-center rounded-2xl text-body-m font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60',
                mood != null ? 'text-plum hover:scale-[1.05]' : 'bg-surface2 text-soft hover:bg-line/60',
                future && 'opacity-45',
                day.isToday && 'ring-2 ring-brand ring-offset-2 ring-offset-surface',
                selected && 'scale-[1.05] ring-2 ring-ink/60 ring-offset-2 ring-offset-surface'
              )}
              style={mood != null ? { backgroundColor: moodColor(mood) } : undefined}
            >
              {day.day}
              {day.hasCheckin && (
                <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-plum/50" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Тепловая сетка факторов за неделю: где отмечен фактор и каким было настроение дня */
export function FactorHeatGrid({
  week,
  labels,
}: {
  week: WeekDay[];
  labels: Map<string, { label: string; emoji: string }>;
}) {
  const counts = new Map<string, number>();
  week.forEach((day) => day.factors.forEach((slug) => counts.set(slug, (counts.get(slug) || 0) + 1)));
  const slugs = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([slug]) => slug);

  if (!slugs.length) {
    return (
      <p className="rounded-2xl bg-surface2/70 px-4 py-5 text-center text-body-m text-soft">
        Здесь появится тепловая сетка: какие факторы были в твои дни и каким было настроение.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-[86px_repeat(7,minmax(0,1fr))] items-center gap-1.5 sm:grid-cols-[124px_repeat(7,minmax(0,1fr))]">
      <span aria-hidden="true" />
      {week.map((day) => (
        <span
          key={day.date}
          className={cn(
            'text-center text-caption font-semibold uppercase',
            day.isToday ? 'text-ink' : 'text-soft'
          )}
        >
          {WEEKDAYS_SHORT[weekdayIndex(day.date)]}
        </span>
      ))}
      {slugs.map((slug) => {
        const meta = labels.get(slug);
        const label = meta?.label || slug;
        return (
          <Fragment key={slug}>
            <span className="flex min-w-0 items-center gap-1.5 text-caption font-medium text-ink">
              <span aria-hidden="true">{meta?.emoji || '🏷️'}</span>
              <span className="truncate">{label}</span>
            </span>
            {week.map((day) => {
              const active = day.factors.includes(slug);
              return (
                <span
                  key={day.date}
                  title={`${formatDateWithWeekday(day.date)} · ${label}${
                    active && day.mood != null ? ` · настроение: ${moodLabel(day.mood)}` : ''
                  }`}
                  className={cn(
                    'flex aspect-square items-center justify-center rounded-lg',
                    !active && 'bg-surface2/70'
                  )}
                  style={active && day.mood != null ? { backgroundColor: moodColor(day.mood) } : undefined}
                >
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-plum/55" aria-hidden="true" />}
                </span>
              );
            })}
          </Fragment>
        );
      })}
    </div>
  );
}

export function MoodDistribution({ counts }: { counts: number[] }) {
  const total = counts.reduce((sum, n) => sum + n, 0) || 1;
  return (
    <div className="space-y-2.5">
      {MOODS.map((mood) => {
        const count = counts[mood.value - 1] || 0;
        const pct = Math.round((count / total) * 100);
        return (
          <div key={mood.value} className="flex items-center gap-3">
            <MoodFace mood={mood.value} size={22} />
            <span className="w-[78px] shrink-0 text-caption font-medium text-ink">{mood.label}</span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface2">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${Math.max(count ? 4 : 0, pct)}%`, backgroundColor: mood.color }}
              />
            </div>
            <span className="w-8 shrink-0 text-right text-caption font-semibold text-soft">{count}</span>
          </div>
        );
      })}
    </div>
  );
}
