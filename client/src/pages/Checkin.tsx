import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { todayISO } from '../lib/dates';
import { isMood, moodLabel, moodMeta } from '../lib/moods';
import { useFactors } from '../lib/useFactors';
import { useResource } from '../lib/useResource';
import type { CheckinToday, Mood } from '../types';
import { Button, Card, Textarea } from '../components/ui';
import { MoodFace, MoodScale } from '../components/Mood';
import { FactorChipsSkeleton, FactorPicker } from '../components/FactorPicker';
import { CrisisLink, ErrorState, InlineError, SuccessCheck } from '../components/States';
import { IconChevronLeft, IconSparkle } from '../components/icons';

export default function Checkin() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const today = todayISO();

  const rawMood = Number(params.get('mood'));
  const queryMood: Mood | null = isMood(rawMood) ? rawMood : null;

  const existing = useResource(() => api.get<CheckinToday>(`/checkin/today?date=${today}`), [today]);
  const factorState = useFactors();

  const [ready, setReady] = useState(false);
  const [step, setStep] = useState<'mood' | 'details' | 'success'>('mood');
  const [mood, setMood] = useState<Mood | null>(queryMood);
  const [selected, setSelected] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const [wasExisting, setWasExisting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current || existing.loading) return;
    initialized.current = true;
    const entry = existing.data?.entry;
    if (entry) {
      setWasExisting(true);
      setMood(queryMood ?? entry.mood);
      setSelected(entry.factors.map((factor) => factor.id));
      setNote(entry.note);
      setStep('details');
    } else if (queryMood) {
      setMood(queryMood);
      setStep('details');
    }
    setReady(true);
  }, [existing.loading, existing.data, queryMood]);

  const toggleFactor = (id: number) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const save = async () => {
    if (!mood) {
      setStep('mood');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await api.post('/checkin', { date: today, mood, factorIds: selected, note: note.trim() });
      setStep('success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setSaveError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  if (!ready) {
    return (
      <div className="space-y-4">
        <Card className="space-y-4 py-7">
          <p className="text-center text-caption font-bold uppercase tracking-wide text-brand-deep">Чек-ин дня</p>
          <div className="mx-auto h-8 w-56 animate-pulse rounded-full bg-line/60" />
          <div className="mx-auto h-4 w-64 animate-pulse rounded-full bg-line/50" />
          <div className="mt-6 flex justify-between gap-3 px-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-square w-full max-w-[64px] animate-pulse rounded-full bg-line/60" />
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (step === 'success') {
    const chosenFactors = factorState.factors.filter((factor) => selected.includes(factor.id));
    return (
      <div className="animate-rise flex flex-col items-center pt-4 text-center">
        <SuccessCheck size={118} />
        <p className="mt-8 inline-flex items-center gap-1.5 rounded-full bg-good/20 px-3 py-1 text-caption font-bold uppercase tracking-wide text-ink">
          <IconSparkle size={13} /> Чек-ин сохранён
        </p>
        <h1 className="mt-3 text-balance font-display text-h2 font-bold text-brand">
          Спасибо, что заглянул(а) к себе
        </h1>
        <p className="mt-2.5 max-w-xs text-body-m text-soft">
          {mood ? `Сегодня — «${moodLabel(mood)}». ` : ''}
          Это заняло меньше минуты, а уже помогает замечать себя.
        </p>

        {mood && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-line/70 bg-surface px-3.5 py-2 text-body-m font-semibold text-ink shadow-soft">
              <MoodFace mood={mood} size={22} /> {moodLabel(mood)}
            </span>
            {chosenFactors.slice(0, 6).map((factor) => (
              <span
                key={factor.id}
                className="rounded-full border border-line/70 bg-surface px-3 py-2 text-body-m font-medium text-ink shadow-soft"
              >
                {factor.emoji} {factor.label}
              </span>
            ))}
          </div>
        )}

        <div className="mt-8 flex w-full max-w-xs flex-col gap-2.5">
          <Button variant="accent" size="lg" onClick={() => navigate('/')}>
            На главную
          </Button>
          <Button variant="outline" size="lg" onClick={() => navigate('/diary')}>
            Открыть дневник
          </Button>
          <Button variant="ghost" onClick={() => setStep('details')}>
            Изменить отметку
          </Button>
        </div>
        <CrisisLink center className="mt-8 max-w-xs" />
      </div>
    );
  }

  if (step === 'mood') {
    return (
      <div className="space-y-4">
        <Card className="px-5 py-8 sm:px-7">
          <p className="text-center text-caption font-bold uppercase tracking-wide text-brand-deep">Чек-ин дня</p>
          <h1 className="mt-2 text-center font-display text-h1 font-bold text-brand">Как ты сегодня?</h1>
          <p className="mx-auto mt-2 max-w-xs text-center text-body-m text-soft">
            Выбери точку, которая ближе всего. Правильных ответов нет.
          </p>
          <div className="mt-8">
            <MoodScale
              size="lg"
              value={mood}
              onChange={(next) => {
                setMood(next);
                window.setTimeout(() => setStep('details'), 260);
              }}
            />
          </div>
          <p className="mt-7 text-center text-caption text-soft">
            Дальше можно отметить, что повлияло на день, и добавить пару слов.
          </p>
        </Card>
        <CrisisLink center className="pt-1" />
      </div>
    );
  }

  const meta = mood ? moodMeta(mood) : null;

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => setStep('mood')}
        className="inline-flex items-center gap-1 rounded-full py-1 pl-1 pr-3 text-body-m font-semibold text-soft transition hover:bg-surface2 hover:text-ink"
      >
        <IconChevronLeft size={18} /> Назад
      </button>

      <div>
        <p className="text-caption font-bold uppercase tracking-wide text-brand-deep">
          Чек-ин дня{wasExisting ? ' · можно изменить' : ''}
        </p>
        <h1 className="mt-1 text-balance font-display text-h1 font-bold text-brand">
          {meta ? meta.label : 'Как ты сегодня?'}
        </h1>
        {meta && <p className="mt-1 text-body-l text-soft">{meta.hint}</p>}
      </div>

      <Card>
        <MoodScale value={mood} onChange={setMood} />
      </Card>

      <Card>
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="font-display text-h3 font-semibold text-brand">Что повлияло на день?</h2>
          <span className="shrink-0 text-caption text-soft">можно несколько</span>
        </div>
        {factorState.loading ? (
          <FactorChipsSkeleton />
        ) : factorState.error ? (
          <ErrorState compact error={factorState.error} onRetry={factorState.reload} />
        ) : (
          <FactorPicker
            factors={factorState.factors}
            selected={selected}
            onToggle={toggleFactor}
            addCustom={factorState.addCustom}
          />
        )}
      </Card>

      <Card>
        <label htmlFor="checkin-note" className="mb-2 block font-display text-h3 font-semibold text-brand">
          Что хочешь записать?
        </label>
        <Textarea
          id="checkin-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Пара слов о дне — если хочется"
          maxLength={1000}
        />
        <div className="mt-1.5 flex items-center justify-between text-caption text-soft">
          <span>Заметка необязательна</span>
          <span>{note.length}/1000</span>
        </div>
      </Card>

      {saveError && (
        <InlineError
          title="Не получилось сохранить"
          text={saveError}
          onRetry={save}
          retryLabel="Сохранить ещё раз"
        />
      )}

      <Button variant="accent" size="lg" className="w-full" loading={saving} onClick={save}>
        {saving ? 'Сохраняем…' : wasExisting ? 'Обновить чек-ин' : 'Сохранить'}
      </Button>
      <p className="text-center text-caption leading-snug text-soft">
        Запись увидишь только ты. Moodly не оценивает и не ставит диагнозов.
      </p>
    </div>
  );
}
