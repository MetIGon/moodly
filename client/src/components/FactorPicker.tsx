import { useState, type FormEvent } from 'react';
import { errorMessage } from '../lib/api';
import { cn } from '../lib/cn';
import type { Factor } from '../types';
import { Button, Input, Skeleton } from './ui';
import { IconPlus } from './icons';

export function FactorChip({
  factor,
  selected,
  onClick,
  size = 'md',
}: {
  factor: Factor;
  selected?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md';
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-2xl border font-medium transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40',
        size === 'sm' ? 'px-2.5 py-1 text-caption' : 'px-3.5 py-2 text-body-m',
        selected
          ? 'border-brand bg-brand text-onbrand shadow-soft'
          : 'border-line bg-surface text-ink hover:border-brand/50 hover:bg-surface2/60'
      )}
    >
      <span aria-hidden="true">{factor.emoji}</span>
      <span>{factor.label}</span>
    </button>
  );
}

export function FactorPicker({
  factors,
  selected,
  onToggle,
  addCustom,
}: {
  factors: Factor[];
  selected: number[];
  onToggle: (id: number) => void;
  addCustom: (label: string) => Promise<Factor>;
}) {
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    const trimmed = label.trim();
    if (trimmed.length < 2) {
      setError('Название тега — хотя бы 2 символа.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const factor = await addCustom(trimmed);
      onToggle(factor.id);
      setLabel('');
      setAdding(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {factors.map((factor) => (
          <FactorChip
            key={factor.id}
            factor={factor}
            selected={selected.includes(factor.id)}
            onClick={() => onToggle(factor.id)}
          />
        ))}
        {!adding && (
          <button
            type="button"
            onClick={() => {
              setAdding(true);
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-dashed border-brand/60 px-3.5 py-2 text-body-m font-semibold text-brand-deep transition hover:bg-brand-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <IconPlus size={16} /> Свой тег
          </button>
        )}
      </div>

      {adding && (
        <form onSubmit={submit} className="animate-fade-up mt-3 rounded-2xl bg-surface2/70 p-3">
          <div className="flex gap-2">
            <Input
              autoFocus
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Например, «кофе» или «йога»"
              maxLength={24}
              aria-label="Название своего тега"
              invalid={Boolean(error)}
              className="h-11 flex-1 bg-surface"
            />
            <Button type="submit" size="md" loading={saving} className="shrink-0">
              Добавить
            </Button>
          </div>
          {error ? (
            <p className="mt-2 text-caption font-semibold text-danger">{error}</p>
          ) : (
            <p className="mt-2 text-caption text-soft">Тег появится в твоём списке и будет доступен в фильтрах.</p>
          )}
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setError(null);
              setLabel('');
            }}
            className="mt-2 text-caption font-semibold text-soft hover:text-ink"
          >
            Отмена
          </button>
        </form>
      )}
    </div>
  );
}

export function FactorChipsSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="flex flex-wrap gap-2" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton key={index} className={cn('h-9 rounded-2xl', index % 3 === 0 ? 'w-24' : index % 3 === 1 ? 'w-20' : 'w-28')} />
      ))}
    </div>
  );
}
