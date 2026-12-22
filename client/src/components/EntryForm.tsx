import { useState, type FormEvent } from 'react';
import { errorMessage } from '../lib/api';
import { todayISO } from '../lib/dates';
import { isMood } from '../lib/moods';
import { useFactors } from '../lib/useFactors';
import type { Mood } from '../types';
import { Button, Card, Field, Input, Textarea } from './ui';
import { FactorChipsSkeleton, FactorPicker } from './FactorPicker';
import { ErrorState, InlineError } from './States';
import { MoodScale } from './Mood';
import { IconLink } from './icons';

export interface EntryFormPayload {
  date: string;
  mood: Mood;
  factorIds: number[];
  note: string;
  photoUrl: string | null;
  photoLabel: string | null;
}

export interface EntryFormInitial {
  date?: string;
  mood?: Mood;
  factorIds?: number[];
  note?: string;
  photoUrl?: string | null;
  photoLabel?: string | null;
}

export function EntryForm({
  initial,
  submitLabel = 'Сохранить',
  onSubmit,
  onCancel,
}: {
  initial: EntryFormInitial;
  submitLabel?: string;
  onSubmit: (payload: EntryFormPayload) => Promise<void>;
  onCancel?: () => void;
}) {
  const today = todayISO();
  const factorState = useFactors();
  const [date, setDate] = useState(initial.date ?? today);
  const [mood, setMood] = useState<Mood | null>(initial.mood ?? null);
  const [selected, setSelected] = useState<number[]>(initial.factorIds ?? []);
  const [note, setNote] = useState(initial.note ?? '');
  const [photoOpen, setPhotoOpen] = useState(Boolean(initial.photoUrl));
  const [photoUrl, setPhotoUrl] = useState(initial.photoUrl ?? '');
  const [photoLabel, setPhotoLabel] = useState(initial.photoLabel ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleFactor = (id: number) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const save = async () => {
    if (!mood || !isMood(mood)) {
      setError('Выбери настроение — один из пяти уровней. Это займёт секунду.');
      return;
    }
    if (date > today) {
      setError('Дата не может быть в будущем — выбери сегодняшний день или раньше.');
      return;
    }
    const trimmedPhoto = photoUrl.trim();
    if (photoOpen && trimmedPhoto && !/^https?:\/\//i.test(trimmedPhoto)) {
      setError('Ссылка на фото должна начинаться с http:// или https://');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        date,
        mood,
        factorIds: selected,
        note: note.trim(),
        photoUrl: photoOpen && trimmedPhoto ? trimmedPhoto : null,
        photoLabel: photoOpen && photoLabel.trim() ? photoLabel.trim() : null,
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void save();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Card>
        <h3 className="mb-4 font-display text-h3 font-semibold text-brand">Как ты в этот день?</h3>
        <MoodScale value={mood} onChange={setMood} size="lg" />
      </Card>

      <Card>
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h3 className="font-display text-h3 font-semibold text-brand">Что повлияло?</h3>
          <span className="text-caption text-soft">можно выбрать несколько</span>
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
        <label htmlFor="entry-note" className="mb-2 block font-display text-h3 font-semibold text-brand">
          Заметка
        </label>
        <Textarea
          id="entry-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Что хочется записать?"
          maxLength={2000}
        />
        <div className="mt-1.5 flex items-center justify-between text-caption text-soft">
          <span>Пара слов о дне — если хочется</span>
          <span>{note.length}/2000</span>
        </div>
      </Card>

      <Card className="space-y-4">
        <Field label="Дата" htmlFor="entry-date" className="max-w-[220px]">
          <Input
            id="entry-date"
            type="date"
            value={date}
            max={today}
            onChange={(event) => setDate(event.target.value || today)}
          />
        </Field>

        {photoOpen ? (
          <div className="space-y-3 rounded-2xl bg-surface2/60 p-4">
            <Field
              label="Ссылка на фото"
              htmlFor="entry-photo-url"
              hint="В MVP храним только ссылку и подпись — без загрузки файлов."
            >
              <Input
                id="entry-photo-url"
                type="url"
                inputMode="url"
                placeholder="https://..."
                value={photoUrl}
                onChange={(event) => setPhotoUrl(event.target.value)}
              />
            </Field>
            <Field label="Подпись к фото" htmlFor="entry-photo-label">
              <Input
                id="entry-photo-label"
                placeholder="Например, «закат по пути домой»"
                maxLength={80}
                value={photoLabel}
                onChange={(event) => setPhotoLabel(event.target.value)}
              />
            </Field>
            <button
              type="button"
              className="text-body-m font-semibold text-soft transition hover:text-ink"
              onClick={() => {
                setPhotoOpen(false);
                setPhotoUrl('');
                setPhotoLabel('');
              }}
            >
              Убрать фото
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPhotoOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl text-body-m font-semibold text-brand-deep transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <IconLink size={17} /> Добавить ссылку на фото
          </button>
        )}
      </Card>

      {error && <InlineError title="Не получилось сохранить" text={error} onRetry={save} retryLabel="Повторить" />}

      <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button variant="ghost" size="lg" onClick={onCancel} disabled={saving}>
            Отмена
          </Button>
        )}
        <Button type="submit" variant="accent" size="lg" loading={saving}>
          {saving ? 'Сохраняем…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
