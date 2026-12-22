import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useResource } from '../lib/useResource';
import { useAuth } from '../context/AuthContext';
import { daysWord, formatDateWithWeekday, greeting, startOfWeek, todayISO } from '../lib/dates';
import { moodLabel } from '../lib/moods';
import type { Analytics, CheckinToday, Mood } from '../types';
import { Button, Card } from '../components/ui';
import { MoodFace, MoodScale } from '../components/Mood';
import { WeekChart } from '../components/Charts';
import { CardSkeleton, CrisisLink, EmptyState, ErrorState } from '../components/States';
import { IconChart, IconFlame, IconPencil, IconSparkle } from '../components/icons';

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const today = todayISO();
  const weekStart = startOfWeek(today);
  const month = today.slice(0, 7);

  const checkinRes = useResource(() => api.get<CheckinToday>(`/checkin/today?date=${today}`), [today]);
  const analyticsRes = useResource(
    () => api.get<Analytics>(`/analytics?today=${today}&weekStart=${weekStart}&month=${month}`),
    [today, weekStart, month]
  );

  const entry = checkinRes.data?.entry ?? null;
  const analytics = analyticsRes.data;
  const firstName = (user?.name || '').trim().split(/\s+/)[0];

  return (
    <div className="space-y-5">
      <header className="pt-1">
        <p className="text-caption font-medium capitalize text-soft">{formatDateWithWeekday(today)}</p>
        <h1 className="mt-1 text-balance font-display text-h1 font-bold text-brand">
          {greeting()}
          {firstName ? `, ${firstName}` : ''}!
        </h1>
      </header>

      {/* Блок «Как ты сегодня?» / карточка «Сегодня» */}
      {checkinRes.loading && !checkinRes.data ? (
        <CardSkeleton lines={4} className="min-h-[220px]" />
      ) : checkinRes.error && !checkinRes.data ? (
        <ErrorState compact error={checkinRes.error} onRetry={checkinRes.reload} title="Не получилось загрузить день" />
      ) : entry ? (
        <Card className="relative overflow-hidden">
          <div className="flex items-start gap-4">
            <div className="shrink-0 rounded-full ring-4 ring-surface2/70">
              <MoodFace mood={entry.mood} size={64} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="inline-flex rounded-full bg-good/25 px-2.5 py-0.5 text-caption font-bold uppercase tracking-wide text-ink">
                Сегодня отмечено
              </p>
              <h2 className="mt-1.5 text-balance font-display text-h3 font-semibold text-brand">
                Сегодня: {moodLabel(entry.mood)}
              </h2>
              {entry.factors.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {entry.factors.map((factor) => (
                    <span
                      key={factor.id}
                      className="rounded-full bg-surface2 px-2.5 py-1 text-caption font-medium text-ink"
                    >
                      {factor.emoji} {factor.label}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-caption text-soft">Без факторов — тоже нормально.</p>
              )}
            </div>
          </div>
          {entry.note && (
            <p className="relative mt-4 line-clamp-3 rounded-2xl bg-surface2/60 px-4 py-3 text-body-l text-ink/90">
              «{entry.note}»
            </p>
          )}
          <div className="relative mt-4 flex flex-wrap gap-2">
            <Button variant="soft" size="sm" onClick={() => navigate('/checkin')}>
              <IconPencil size={15} /> Изменить чек-ин
            </Button>
            <Link
              to={`/diary/${entry.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-body-m font-semibold text-ink/75 transition hover:bg-surface2 hover:text-ink"
            >
              Открыть в дневнике
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="relative overflow-hidden">
          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <p className="text-caption font-bold uppercase tracking-wide text-brand-deep">Чек-ин дня</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-caption font-semibold text-ink">
                <IconSparkle size={13} /> 10 секунд
              </span>
            </div>
            <h2 className="mt-2 font-display text-h2 font-bold text-brand">Как ты сегодня?</h2>
            <p className="mt-1.5 text-body-m text-soft">
              Удели себе 10 секунд. Выбери точку, которая ближе всего, — дальше отметишь, что повлияло.
            </p>
            <div className="mt-5">
              <MoodScale value={null} onChange={(mood: Mood) => navigate(`/checkin?mood=${mood}`)} />
            </div>
          </div>
        </Card>
      )}

      {/* Мини-график недели или тёплое пустое состояние */}
      {analyticsRes.loading && !analytics ? (
        <CardSkeleton lines={2} />
      ) : analyticsRes.error && !analytics ? (
        <ErrorState
          compact
          error={analyticsRes.error}
          onRetry={analyticsRes.reload}
          title="Не получилось загрузить динамику"
        />
      ) : analytics && analytics.totals.totalEntries === 0 ? (
        <EmptyState
          icon={<IconSparkle size={26} />}
          title="Здесь появится твоя динамика"
          text="Сделай первый чек-ин или запиши мысль — и мы бережно соберём твою неделю и месяц. Без оценок и давления."
          action={
            <>
              <Button variant="accent" onClick={() => navigate('/checkin')}>
                Отметить настроение
              </Button>
              <Button variant="outline" onClick={() => navigate('/diary/new')}>
                Записать мысль
              </Button>
            </>
          }
        />
      ) : analytics ? (
        <Card>
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-h3 font-semibold text-brand">Твоя неделя</h2>
              <p className="mt-0.5 text-caption text-soft">
                {analytics.weekFilled > 0
                  ? `Отмечено ${analytics.weekFilled} ${daysWord(analytics.weekFilled)} из 7 · среднее — ${String(analytics.weekAvg ?? 0).replace('.', ',')} из 5`
                  : 'На этой неделе пока нет отметок — всё впереди'}
              </p>
            </div>
            <Link
              to="/analytics"
              className="shrink-0 rounded-full px-2 py-1 text-caption font-semibold text-brand-deep transition hover:underline"
            >
              Подробнее
            </Link>
          </div>
          <WeekChart days={analytics.week} compact />
          {analytics.streak > 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-surface2/70 px-3.5 py-2.5 text-caption font-medium text-ink/80">
              <IconFlame size={17} className="shrink-0 text-accent" />
              <span>
                {analytics.streak} {daysWord(analytics.streak)} заботы о себе подряд.{' '}
                {entry ? 'Сегодня уже в копилке — здорово!' : 'Отметь сегодня, чтобы продлить серию.'}
              </span>
            </div>
          )}
        </Card>
      ) : null}

      {/* Быстрые действия */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => navigate('/diary/new')}
          className="flex flex-col items-start gap-2.5 rounded-card border border-line/70 bg-surface p-4 text-left shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-soft text-ink">
            <IconPencil size={19} />
          </span>
          <span>
            <span className="block font-display text-body-l font-bold leading-snug text-ink">Записать мысль</span>
            <span className="mt-0.5 block text-caption text-soft">в дневник</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/analytics')}
          className="flex flex-col items-start gap-2.5 rounded-card border border-line/70 bg-surface p-4 text-left shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent/25 text-plum">
            <IconChart size={19} />
          </span>
          <span>
            <span className="block font-display text-body-l font-bold leading-snug text-ink">Посмотреть динамику</span>
            <span className="mt-0.5 block text-caption text-soft">неделя и месяц</span>
          </span>
        </button>
      </div>

      <CrisisLink center className="pt-1" />
    </div>
  );
}
