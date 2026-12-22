import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { addDays, daysInMonth, formatDateWithWeekday, todayISO } from '../lib/dates';
import { MOODS, moodLabel } from '../lib/moods';
import { useFactors } from '../lib/useFactors';
import { useResource } from '../lib/useResource';
import type { EntriesResponse, Entry, Mood } from '../types';
import { Button, Card, Input, PageHeader, Select } from '../components/ui';
import { MoodFace } from '../components/Mood';
import { EmptyState, ErrorState, ListSkeleton } from '../components/States';
import { IconChevronLeft, IconFilter, IconLink, IconPencil, IconSearch, IconX } from '../components/icons';

type Period = 'all' | '7' | '30' | 'month' | 'custom';

const PERIODS: Array<{ value: Period; label: string }> = [
  { value: 'all', label: 'За всё время' },
  { value: '7', label: 'Последние 7 дней' },
  { value: '30', label: 'Последние 30 дней' },
  { value: 'month', label: 'Этот месяц' },
  { value: 'custom', label: 'Свой период' },
];

function periodRange(period: Period, from: string, to: string, today: string): { from?: string; to?: string } {
  if (period === '7') return { from: addDays(today, -6), to: today };
  if (period === '30') return { from: addDays(today, -29), to: today };
  if (period === 'month') {
    const year = Number(today.slice(0, 4));
    const month = Number(today.slice(5, 7));
    const last = String(daysInMonth(year, month)).padStart(2, '0');
    return { from: `${today.slice(0, 7)}-01`, to: `${today.slice(0, 7)}-${last}` };
  }
  if (period === 'custom') {
    const validFrom = /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : undefined;
    const validTo = /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : undefined;
    if (validFrom && validTo && validFrom > validTo) return { from: validTo, to: validFrom };
    return { from: validFrom, to: validTo };
  }
  return {};
}

function EntryCard({ entry }: { entry: Entry }) {
  return (
    <Link
      to={`/diary/${entry.id}`}
      className="group block rounded-card border border-line/70 bg-surface p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0">
          <MoodFace mood={entry.mood} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-body-m font-bold text-ink">{formatDateWithWeekday(entry.date)}</span>
            <span className="shrink-0 text-caption font-semibold text-soft">{moodLabel(entry.mood)}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-caption font-semibold text-ink',
                entry.kind === 'checkin' ? 'bg-good/25' : 'bg-brand-soft'
              )}
            >
              {entry.kind === 'checkin' ? 'чек-ин' : 'заметка'}
            </span>
            {entry.factors.slice(0, 4).map((factor) => (
              <span
                key={factor.id}
                className="rounded-full bg-surface2 px-2 py-0.5 text-caption font-medium text-ink"
              >
                {factor.emoji} {factor.label}
              </span>
            ))}
            {entry.factors.length > 4 && (
              <span className="text-caption font-medium text-soft">+{entry.factors.length - 4}</span>
            )}
          </div>
          {entry.note ? (
            <p className="mt-2 line-clamp-2 whitespace-pre-line text-body-m text-ink/85">{entry.note}</p>
          ) : (
            <p className="mt-2 text-body-m italic text-soft">Без заметки — только настроение и факторы</p>
          )}
          {entry.photoUrl && (
            <p className="mt-2 inline-flex items-center gap-1 text-caption font-semibold text-brand-deep">
              <IconLink size={13} /> {entry.photoLabel || 'фото по ссылке'}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}

export default function Diary() {
  const navigate = useNavigate();
  const today = todayISO();
  const factorState = useFactors();

  const [mood, setMood] = useState<Mood | 'all'>('all');
  const [factor, setFactor] = useState<string>('all');
  const [period, setPeriod] = useState<Period>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Поиск идёт и по серверу (все записи, а не только загруженные 100), поэтому чуть ждём паузу в наборе
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const qs = useMemo(() => {
    const params = new URLSearchParams();
    if (mood !== 'all') params.set('mood', String(mood));
    if (factor !== 'all') params.set('factor', factor);
    const range = periodRange(period, from, to, today);
    if (range.from) params.set('from', range.from);
    if (range.to) params.set('to', range.to);
    if (debouncedSearch) params.set('q', debouncedSearch);
    params.set('limit', '100');
    return params.toString();
  }, [mood, factor, period, from, to, today, debouncedSearch]);

  const listRes = useResource(() => api.get<EntriesResponse>(`/entries?${qs}`), [qs]);
  const items = listRes.data?.items ?? [];
  const total = listRes.data?.total ?? 0;

  const query = search.trim().toLowerCase();
  const visible = useMemo(
    () =>
      query
        ? items.filter(
            (entry) =>
              entry.note.toLowerCase().includes(query) ||
              entry.factors.some((f) => f.label.toLowerCase().includes(query))
          )
        : items,
    [items, query]
  );

  const hasFilters = mood !== 'all' || factor !== 'all' || period !== 'all' || query !== '';

  const resetFilters = () => {
    setMood('all');
    setFactor('all');
    setPeriod('all');
    setFrom('');
    setTo('');
    setSearch('');
  };

  return (
    <div>
      <PageHeader
        title="Дневник"
        subtitle="Твои чек-ины и заметки — в одном месте. Только для тебя."
        action={
          <Button variant="accent" onClick={() => navigate('/diary/new')}>
            <IconPencil size={17} /> Записать
          </Button>
        }
      />

      <Card className="mb-5 space-y-3.5 p-4">
        <div className="relative">
          <IconSearch size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-soft" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Поиск по заметкам и факторам"
            aria-label="Поиск по дневнику"
            className="pl-11"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Очистить поиск"
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-soft hover:bg-surface2 hover:text-ink"
            >
              <IconX size={17} />
            </button>
          )}
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-caption font-bold uppercase tracking-wide text-soft">
            <IconFilter size={13} /> Настроение
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMood('all')}
              aria-pressed={mood === 'all'}
              className={cn(
                'h-10 rounded-2xl border px-3.5 text-body-m font-semibold transition',
                mood === 'all'
                  ? 'border-brand bg-brand text-onbrand shadow-soft'
                  : 'border-line bg-surface text-ink hover:bg-surface2/60'
              )}
            >
              Все
            </button>
            {MOODS.map((item) => {
              const active = mood === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  aria-pressed={active}
                  onClick={() => setMood(active ? 'all' : item.value)}
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50',
                    active
                      ? 'ring-2 ring-brand ring-offset-2 ring-offset-surface'
                      : 'opacity-80 hover:opacity-100'
                  )}
                >
                  <MoodFace mood={item.value} size={34} />
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Select
            value={factor}
            onChange={(event) => setFactor(event.target.value)}
            aria-label="Фильтр по фактору"
          >
            <option value="all">Все факторы</option>
            {factorState.factors.map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.emoji} {item.label}
              </option>
            ))}
          </Select>
          <Select
            value={period}
            onChange={(event) => setPeriod(event.target.value as Period)}
            aria-label="Фильтр по периоду"
          >
            {PERIODS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </div>

        {period === 'custom' && (
          <div className="animate-fade-up grid grid-cols-2 gap-2.5">
            <label className="text-caption font-semibold text-soft">
              С
              <Input
                type="date"
                value={from}
                max={to || today}
                onChange={(event) => setFrom(event.target.value)}
                className="mt-1 h-11"
              />
            </label>
            <label className="text-caption font-semibold text-soft">
              По
              <Input
                type="date"
                value={to}
                min={from || undefined}
                max={today}
                onChange={(event) => setTo(event.target.value)}
                className="mt-1 h-11"
              />
            </label>
          </div>
        )}

        {hasFilters && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-caption font-semibold text-brand-deep transition hover:underline"
            >
              <IconX size={14} /> Сбросить фильтры
            </button>
            {!listRes.loading && !listRes.error && (
              <span className="text-caption text-soft">Найдено: {total}</span>
            )}
          </div>
        )}
      </Card>

      {listRes.loading && !listRes.data ? (
        <ListSkeleton count={4} />
      ) : listRes.error && !listRes.data ? (
        <ErrorState error={listRes.error} onRetry={listRes.reload} title="Не получилось загрузить дневник" />
      ) : visible.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={<IconSearch size={26} />}
            title="Ничего не нашлось"
            text="Попробуй изменить фильтры или период — а может, просто сбросить их."
            action={
              <Button variant="accent" onClick={resetFilters}>
                Сбросить фильтры
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<IconPencil size={26} />}
            title="Здесь пока тихо — и это нормально"
            text="Твои чек-ины и заметки появятся здесь. Начни с короткой мысли о дне или отметь настроение — это займёт 10 секунд."
            action={
              <>
                <Button variant="accent" onClick={() => navigate('/diary/new')}>
                  Записать мысль
                </Button>
                <Button variant="outline" onClick={() => navigate('/checkin')}>
                  Чек-ин дня
                </Button>
              </>
            }
          />
        )
      ) : (
        <>
          {listRes.error && (
            <div className="mb-3 rounded-2xl bg-surface2 px-4 py-2.5 text-caption text-soft">
              Не получилось обновить список — показываем последние загруженные записи.
            </div>
          )}
          <div className="space-y-3">
            {visible.map((entry) => (
              <div key={entry.id} className="animate-rise">
                <EntryCard entry={entry} />
              </div>
            ))}
          </div>
          <p className="mt-5 text-center text-caption text-soft">
            Показано {visible.length} из {total}
            {total > items.length ? ' · загружены последние 100' : ''}
          </p>
        </>
      )}

      <div className="mt-6 flex justify-center">
        <Link
          to="/analytics"
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-caption font-semibold text-brand-deep transition hover:underline"
        >
          <IconChevronLeft size={15} className="rotate-180" /> Посмотреть динамику по записям
        </Link>
      </div>
    </div>
  );
}
