import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BootSkeleton, CrisisLink } from '../components/States';
import { Logo } from '../components/Logos';
import { Button } from '../components/ui';
import { MoodFace } from '../components/Mood';
import { IconCheck, IconChevronLeft, IconSparkle } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { errorMessage } from '../lib/api';
import { cn } from '../lib/cn';
import { GOALS, MOODS } from '../lib/moods';
import type { Goal } from '../types';

const SLIDES = [
  {
    title: 'Отмечай настроение за 10 секунд',
    text: 'Как ты сегодня? Один тап по шкале — и готово. Без правильных ответов и без оценок.',
    visual: 'mood' as const,
  },
  {
    title: 'Видишь, что влияет на день',
    text: 'Сон, общение, прогулка, работа — отмечай, что повлияло, и замечай, что поддерживает именно тебя.',
    visual: 'factors' as const,
  },
  {
    title: 'Замечаешь закономерности',
    text: 'Мягкие графики за неделю и месяц показывают динамику без давления и лишних цифр.',
    visual: 'chart' as const,
  },
];

const CHART_BARS = [3, 4, 2, 4, 5, 4, 5];

function SlideVisual({ visual }: { visual: 'mood' | 'factors' | 'chart' }) {
  if (visual === 'mood') {
    return (
      <div className="flex items-end justify-center gap-3 sm:gap-4">
        {MOODS.map((mood, index) => (
          <div
            key={mood.value}
            className={cn('flex flex-col items-center gap-2', index === 3 && 'animate-floaty')}
          >
            <div
              className={cn(
                'rounded-full p-1 transition',
                index === 3 && 'ring-4 ring-brand/35 ring-offset-2 ring-offset-surface'
              )}
            >
              <MoodFace mood={mood.value} size={index === 3 ? 62 : 46} />
            </div>
            <span className="text-caption font-semibold text-soft">{mood.label}</span>
          </div>
        ))}
      </div>
    );
  }

  if (visual === 'factors') {
    const chips = [
      { emoji: '😴', label: 'Сон' },
      { emoji: '🌿', label: 'Прогулка' },
      { emoji: '💬', label: 'Общение' },
      { emoji: '🎧', label: 'Музыка' },
      { emoji: '🎨', label: 'Творчество' },
      { emoji: '🏡', label: 'Семья' },
    ];
    return (
      <div className="flex flex-wrap justify-center gap-2.5">
        {chips.map((chip, index) => (
          <span
            key={chip.label}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-2xl border px-4 py-2.5 text-body-m font-semibold shadow-soft',
              index === 0 || index === 3
                ? 'border-brand bg-brand text-onbrand'
                : 'border-line bg-surface text-ink'
            )}
          >
            <span aria-hidden="true">{chip.emoji}</span>
            {chip.label}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[260px] rounded-card border border-line/70 bg-surface p-5 shadow-soft">
      <div className="flex h-28 items-end justify-between gap-2.5">
        {CHART_BARS.map((value, index) => (
          <div key={index} className="flex h-full flex-1 items-end">
            <div
              className="w-full rounded-full transition-all duration-700"
              style={{ height: `${(value / 5) * 100}%`, backgroundColor: MOODS[value - 1].color }}
            />
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between text-caption font-semibold uppercase text-soft">
        {['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
    </div>
  );
}

export default function Onboarding() {
  const { user, loading, updateUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <BootSkeleton />;
  if (user?.onboarded) return <Navigate to="/" replace />;

  const totalSteps = SLIDES.length + 1;
  const isGoalStep = step === SLIDES.length;

  const finish = async (chosenGoal: Goal | null, goTo: 'register' | 'login' = 'register') => {
    setSubmitting(true);
    try {
      if (user) {
        await updateUser({ goal: chosenGoal, onboarded: true });
        navigate('/', { replace: true });
      } else {
        try {
          localStorage.setItem('moodly.onboardingSeen', '1');
          if (chosenGoal) localStorage.setItem('moodly.goal', chosenGoal);
          else localStorage.removeItem('moodly.goal');
        } catch {
          /* ignore */
        }
        navigate(goTo === 'login' ? '/login' : '/register', { replace: true });
      }
    } catch (error) {
      if (user) {
        toast(errorMessage(error), 'error');
      } else {
        navigate(goTo === 'login' ? '/login' : '/register', { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-bg px-5 pb-8 pt-6 sm:px-6">
      <header className="relative mx-auto flex w-full max-w-md items-center justify-between">
        <Logo size={32} />
        {!isGoalStep ? (
          <button
            type="button"
            onClick={() => finish(null, 'login')}
            disabled={submitting}
            className="rounded-full px-3 py-1.5 text-body-m font-semibold text-soft transition hover:bg-surface2 hover:text-ink disabled:opacity-50"
          >
            Пропустить
          </button>
        ) : (
          <span className="w-16" />
        )}
      </header>

      <div className="relative mx-auto mt-6 flex w-full max-w-md items-center gap-2" aria-hidden="true">
        {Array.from({ length: totalSteps }).map((_, index) => (
          <span
            key={index}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-all duration-300',
              index === step ? 'bg-brand' : index < step ? 'bg-brand/50' : 'bg-line'
            )}
          />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        Шаг {step + 1} из {totalSteps}
      </p>

      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
        {!isGoalStep ? (
          <div key={step} className="animate-rise">
            <div className="mb-8">
              <SlideVisual visual={SLIDES[step].visual} />
            </div>
            <p className="text-caption font-bold uppercase tracking-wide text-brand-deep">
              Шаг {step + 1} из {totalSteps}
            </p>
            <h1 className="mt-2 text-balance font-display text-h1 font-bold text-brand">
              {SLIDES[step].title}
            </h1>
            <p className="mt-3 text-body-l text-soft">{SLIDES[step].text}</p>
          </div>
        ) : (
          <div className="animate-rise">
            <p className="text-caption font-bold uppercase tracking-wide text-brand-deep">Последний шаг</p>
            <h1 className="mt-2 text-balance font-display text-h1 font-bold text-brand">Зачем тебе Moodly?</h1>
            <p className="mt-3 text-body-l text-soft">
              Выбери, что откликается. Это поможет подобрать тон подсказок — изменить цель можно в любой момент.
            </p>
            <div className="mt-6 space-y-3" role="radiogroup" aria-label="Цель использования Moodly">
              {GOALS.map((item) => {
                const active = goal === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setGoal(item.value)}
                    className={cn(
                      'flex w-full items-center gap-4 rounded-card border p-4 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30',
                      active
                        ? 'border-brand bg-brand-soft shadow-soft'
                        : 'border-line bg-surface hover:border-brand/40 hover:bg-surface2/50'
                    )}
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface text-h3 leading-none shadow-soft">
                      <span aria-hidden="true">{item.emoji}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-body-l font-bold leading-snug text-ink">{item.label}</span>
                      <span className={cn('mt-0.5 block text-caption', active ? 'text-ink/75' : 'text-soft')}>
                        {item.text}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition',
                        active ? 'border-brand bg-brand text-onbrand' : 'border-line text-transparent'
                      )}
                    >
                      <IconCheck size={14} strokeWidth={2.6} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <div className="relative mx-auto w-full max-w-md space-y-3">
        {!isGoalStep ? (
          <div className="flex items-center gap-2.5">
            {step > 0 && (
              <Button variant="outline" size="lg" className="shrink-0 px-5" onClick={() => setStep((s) => s - 1)} aria-label="Назад">
                <IconChevronLeft size={20} />
              </Button>
            )}
            <Button variant="accent" size="lg" className="flex-1" onClick={() => setStep((s) => s + 1)}>
              Далее
            </Button>
          </div>
        ) : (
          <>
            <Button
              variant="accent"
              size="lg"
              className="w-full"
              disabled={!goal}
              loading={submitting}
              onClick={() => finish(goal)}
            >
              <IconSparkle size={18} /> Начать
            </Button>
            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="text-body-m font-semibold text-soft hover:text-ink"
              >
                ← Назад
              </button>
              <button
                type="button"
                onClick={() => finish(null)}
                disabled={submitting}
                className="text-body-m font-semibold text-soft hover:text-ink disabled:opacity-50"
              >
                Пропустить шаг
              </button>
            </div>
          </>
        )}
        <CrisisLink center className="pt-2" />
      </div>
    </div>
  );
}
