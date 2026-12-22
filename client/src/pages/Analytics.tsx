import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { formatDateWithWeekday, formatDayMonth, monthTitle, shiftMonth, startOfWeek, todayISO } from '../lib/dates';
import { moodLabel } from '../lib/moods';
import { useFactors } from '../lib/useFactors';
import { useResource } from '../lib/useResource';
import type { Analytics as AnalyticsData, FactorStat } from '../types';
import { Button, Card, PageHeader, Segmented, Skeleton } from '../components/ui';
import { FactorHeatGrid, MonthHeatmap, MoodDistribution, WeekChart } from '../components/Charts';
import { MoodFace, MoodLegend } from '../components/Mood';
import { CrisisLink, EmptyState, ErrorState } from '../components/States';
import { IconChevronLeft, IconChevronRight, IconSparkle } from '../components/icons';

function formatDelta(delta: number): string {
  const abs = Math.abs(delta);
  const text = String(abs).replace('.', ',');
  const word = abs === 1 ? 'уровень' : abs > 1 && abs < 2 ? 'уровня' : 'уровня';
  return `${text} ${word}`;
}

function weekSummary(data: AnalyticsData): string {
  if (data.weekFilled === 0) {
    return 'На этой неделе пока нет отметок. Один короткий чек-ин — и здесь появится твоя динамика.';
  }
  const avg = data.weekAvg ?? 0;
  if (avg >= 4) {
    return `Неделя получилась тёплой: в среднем ${String(avg).replace('.', ',')} из 5. Запомни, что помогало, — это твоя опора.`;
  }
  if (avg >= 3) {
    return `Ровная неделя: в среднем ${String(avg).replace('.', ',')} из 5. Такие спокойные дни — тоже хорошая опора.`;
  }
  return `Неделя выдалась непростой: в среднем ${String(avg).replace('.', ',')} из 5. Ты честно отметил(а) свои дни — и это уже поддержка.`;
}

function Insights({ good, bad }: { good: FactorStat[]; bad: FactorStat[] }) {
  if (!good.length && !bad.length) {
    return (
      <Card>
        <h2 className="font-display text-h3 font-semibold text-brand">Что замечено</h2>
        <p className="mt-2 text-body-m text-soft">
          Пока мало данных для наблюдений. Отмечай факторы почаще — и здесь появятся твои личные закономерности.
          Без выводов «плохо» или «хорошо»: только то, что ты заметил(а) сам(а).
        </p>
      </Card>
    );
  }
  return (
    <Card className="space-y-5">
      <div>
        <h2 className="font-display text-h3 font-semibold text-brand">Что замечено</h2>
        <p className="mt-0.5 text-caption leading-snug text-soft">
          Топ-3 фактора, рядом с которыми настроение обычно выше или ниже. Это наблюдения, а не оценки.
        </p>
      </div>

      {good.length > 0 && (
        <div>
          <h3 className="mb-2 inline-flex items-center gap-1.5 text-caption font-bold uppercase tracking-wide text-brand-deep">
            <IconSparkle size={14} className="text-good" /> Поддерживает
          </h3>
          <ul className="space-y-2.5">
            {good.map((stat) => (
              <li key={stat.id} className="flex items-start gap-3 rounded-2xl bg-good/10 px-4 py-3">
                <span className="text-h3 leading-none" aria-hidden="true">
                  {stat.emoji}
                </span>
                <p className="text-body-m text-ink/90">
                  В дни с тегом «{stat.label}» настроение в среднем{' '}
                  <b className="font-bold">выше на {formatDelta(stat.delta)}</b>. Здорово, что это есть в твоей жизни.
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {bad.length > 0 && (
        <div>
          <h3 className="mb-2 text-caption font-bold uppercase tracking-wide text-soft">Бывает тяжелее</h3>
          <ul className="space-y-2.5">
            {bad.map((stat) => (
              <li key={stat.id} className="flex items-start gap-3 rounded-2xl bg-surface2/70 px-4 py-3">
                <span className="text-h3 leading-none" aria-hidden="true">
                  {stat.emoji}
                </span>
                <p className="text-body-m text-ink/90">
                  В дни с тегом «{stat.label}» настроение в среднем{' '}
                  <b className="font-bold">ниже на {formatDelta(stat.delta)}</b>. Это не приговор — просто повод
                  бережнее относиться к таким дням.
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-caption text-soft">
        Moodly сравнивает только твои собственные отметки. Это не диагноз и не рекомендация лечения.
      </p>
    </Card>
  );
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton className="h-11 w-full rounded-2xl" />
      <Card className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-2/3" />
      </Card>
      <Card className="space-y-3">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-36 w-full" />
      </Card>
      <Card className="space-y-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-32 w-full" />
      </Card>
    </div>
  );
}

export default function Analytics() {
  const navigate = useNavigate();
  const today = todayISO();
  const weekStart = startOfWeek(today);
  const currentMonth = today.slice(0, 7);
  const [tab, setTab] = useState<'week' | 'month'>('week');
  const [month, setMonth] = useState(currentMonth);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const factorState = useFactors();

  const resource = useResource(
    () =>
      api.get<AnalyticsData>(
        `/analytics?today=${today}&weekStart=${weekStart}&month=${encodeURIComponent(month)}`
      ),
    [today, weekStart, month]
  );
  const data = resource.data;

  const factorLabels = useMemo(() => {
    const map = new Map<string, { label: string; emoji: string }>();
    for (const factor of data?.factorUsage ?? []) {
      if (factor.slug) map.set(factor.slug, { label: factor.label, emoji: factor.emoji });
    }
    for (const factor of factorState.factors) {
      map.set(factor.slug, { label: factor.label, emoji: factor.emoji });
    }
    return map;
  }, [data?.factorUsage, factorState.factors]);

  const selectedDay = data?.monthDays.find((day) => day.date === selectedDate) || null;

  return (
    <div>
      <PageHeader title="Аналитика" subtitle="Мягкие наблюдения за твоим настроением — без оценок и диагнозов." />

      {resource.loading && !data ? (
        <AnalyticsSkeleton />
      ) : resource.error && !data ? (
        <ErrorState error={resource.error} onRetry={resource.reload} title="Не получилось загрузить аналитику" />
      ) : data && data.totals.totalEntries === 0 ? (
        <EmptyState
          title="Пока нечего показывать"
          text="Сделай первый чек-ин — и здесь появятся график недели, календарь месяца и твои личные наблюдения."
          action={
            <Button variant="accent" onClick={() => navigate('/checkin')}>
              Отметить настроение
            </Button>
          }
        />
      ) : data ? (
        <div className="space-y-5">
          <Segmented
            ariaLabel="Период аналитики"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'week', label: 'Неделя' },
              { value: 'month', label: 'Месяц' },
            ]}
          />

          {resource.error && (
            <div className="rounded-2xl bg-surface2 px-4 py-2.5 text-caption text-soft">
              Не получилось обновить данные — показываем последние загруженные.
            </div>
          )}

          {tab === 'week' ? (
            <div className="animate-fade-up space-y-5">
              <Card className="border-transparent bg-brand-soft text-ink">
                <p className="text-caption font-bold uppercase tracking-wide text-ink/75">Итог недели</p>
                <p className="mt-1.5 text-body-l text-ink">{weekSummary(data)}</p>
                <p className="mt-2 text-caption font-medium text-ink/75">
                  {formatDayMonth(data.week[0].date)} — {formatDayMonth(data.week[6].date)} · отмечено {data.weekFilled} из 7
                </p>
              </Card>

              <Card>
                <div className="mb-4 flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-h3 font-semibold text-brand">Настроение по дням</h2>
                  <span className="text-caption text-soft">чем выше столбик, тем теплее день</span>
                </div>
                <WeekChart days={data.week} />
              </Card>

              <Card>
                <h2 className="font-display text-h3 font-semibold text-brand">Факторы на неделе</h2>
                <p className="mb-4 mt-0.5 text-caption leading-snug text-soft">
                  Цвет клетки — настроение дня, когда ты отмечал(а) этот фактор.
                </p>
                <FactorHeatGrid week={data.week} labels={factorLabels} />
                {data.factorUsage.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line/60 pt-3.5">
                    {data.factorUsage.slice(0, 6).map((stat) => (
                      <span
                        key={stat.id}
                        className="rounded-full bg-surface2 px-2.5 py-1 text-caption font-medium text-ink/80"
                      >
                        {stat.emoji} {stat.label} · {stat.count}
                      </span>
                    ))}
                  </div>
                )}
              </Card>

              <Insights good={data.topGood} bad={data.topBad} />
            </div>
          ) : (
            <div className="animate-fade-up space-y-5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMonth(shiftMonth(month, -1));
                    setSelectedDate(null);
                  }}
                  aria-label="Предыдущий месяц"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink/75 shadow-soft transition hover:bg-surface2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25"
                >
                  <IconChevronLeft size={20} />
                </button>
                <h2 className="font-display text-h2 font-bold capitalize text-brand">{monthTitle(month)}</h2>
                <button
                  type="button"
                  disabled={month >= currentMonth}
                  onClick={() => {
                    setMonth(shiftMonth(month, 1));
                    setSelectedDate(null);
                  }}
                  aria-label="Следующий месяц"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink/75 shadow-soft transition hover:bg-surface2 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25"
                >
                  <IconChevronRight size={20} />
                </button>
              </div>

              <Card>
                <MonthHeatmap
                  days={data.monthDays}
                  monthKey={month}
                  today={today}
                  selectedDate={selectedDate}
                  onSelect={(day) => setSelectedDate((prev) => (prev === day.date ? null : day.date))}
                />
                <div className="mt-4 border-t border-line/60 pt-4">
                  <MoodLegend />
                </div>
                {selectedDay && (
                  <div className="animate-fade-up mt-4 rounded-2xl bg-surface2/70 px-4 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {selectedDay.mood ? (
                          <MoodFace mood={selectedDay.mood} size={28} />
                        ) : (
                          <span className="h-7 w-7 shrink-0 rounded-full bg-line" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-body-m font-bold capitalize text-ink">
                            {formatDateWithWeekday(selectedDay.date)}
                          </p>
                          <p className="text-caption text-soft">
                            {selectedDay.mood
                              ? `Настроение: ${moodLabel(selectedDay.mood)}`
                              : selectedDay.date > today
                                ? 'Этот день ещё впереди'
                                : 'Отметки за этот день нет'}
                          </p>
                        </div>
                      </div>
                      {selectedDay.date <= today && (
                        <Link
                          to={`/diary/new?date=${selectedDay.date}`}
                          className="shrink-0 rounded-full px-2 py-1 text-caption font-semibold text-brand-deep transition hover:underline"
                        >
                          Записать
                        </Link>
                      )}
                    </div>
                  </div>
                )}
                <p className="mt-3 text-caption leading-snug text-soft">
                  Нажми на любой день, чтобы увидеть настроение или добавить запись за прошлый день.
                </p>
              </Card>

              <Card>
                <h2 className="font-display text-h3 font-semibold text-brand">Настроение за 30 дней</h2>
                <p className="mb-4 mt-0.5 text-caption text-soft">Как чаще всего звучали твои дни.</p>
                <MoodDistribution counts={data.moodCounts} />
              </Card>

              <Insights good={data.topGood} bad={data.topBad} />
            </div>
          )}

          <div className="space-y-3 pt-1">
            <p className="text-center text-caption text-soft">
              Moodly помогает замечать, а не оценивать. Приложение не ставит диагнозов и не заменяет специалиста.
            </p>
            <CrisisLink center />
          </div>
        </div>
      ) : null}
    </div>
  );
}
