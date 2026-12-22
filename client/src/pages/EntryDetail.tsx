import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { formatDateWithWeekday, formatDateTime } from '../lib/dates';
import { moodLabel } from '../lib/moods';
import { useResource } from '../lib/useResource';
import type { Entry } from '../types';
import { Button, Card } from '../components/ui';
import { MoodFace } from '../components/Mood';
import { EmptyState, ErrorState, ConfirmDialog, CardSkeleton } from '../components/States';
import { EntryForm } from '../components/EntryForm';
import { IconChevronLeft, IconLink, IconPencil, IconTrash } from '../components/icons';
import { useToast } from '../context/ToastContext';

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export default function EntryDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const resource = useResource(() => api.get<{ entry: Entry }>(`/entries/${id}`), [id]);

  const [entry, setEntry] = useState<Entry | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (resource.data?.entry) setEntry(resource.data.entry);
  }, [resource.data]);

  const remove = async () => {
    if (!entry) return;
    setDeleting(true);
    try {
      await api.delete(`/entries/${entry.id}`);
      setConfirmOpen(false);
      toast('Запись удалена', 'info');
      navigate('/diary', { replace: true });
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (resource.loading && !entry) {
    return (
      <div className="space-y-4">
        <CardSkeleton lines={2} />
        <CardSkeleton lines={5} />
      </div>
    );
  }

  if (resource.error && !entry) {
    if (resource.error.status === 404) {
      return (
        <EmptyState
          icon={<IconPencil size={26} />}
          title="Запись не найдена"
          text="Возможно, она уже удалена. Загляни в дневник — там все остальные записи на месте."
          action={
            <Button variant="accent" onClick={() => navigate('/diary')}>
              К дневнику
            </Button>
          }
        />
      );
    }
    return <ErrorState error={resource.error} onRetry={resource.reload} title="Не получилось открыть запись" />;
  }

  if (!entry) return null;

  if (editing) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="mb-3 inline-flex items-center gap-1 rounded-full py-1 pl-1 pr-3 text-body-m font-semibold text-soft transition hover:bg-surface2 hover:text-ink"
        >
          <IconChevronLeft size={18} /> К записи
        </button>
        <h1 className="mb-5 font-display text-h1 font-bold text-brand">Редактирование</h1>
        <EntryForm
          initial={{
            date: entry.date,
            mood: entry.mood,
            factorIds: entry.factors.map((factor) => factor.id),
            note: entry.note,
            photoUrl: entry.photoUrl,
            photoLabel: entry.photoLabel,
          }}
          submitLabel="Сохранить изменения"
          onCancel={() => setEditing(false)}
          onSubmit={async (payload) => {
            const result = await api.patch<{ entry: Entry }>(`/entries/${entry.id}`, {
              date: payload.date,
              mood: payload.mood,
              factorIds: payload.factorIds,
              note: payload.note,
              photoUrl: payload.photoUrl ?? '',
              photoLabel: payload.photoLabel ?? '',
            });
            setEntry(result.entry);
            setEditing(false);
            toast('Изменения сохранены', 'success');
          }}
        />
      </div>
    );
  }

  const updated = entry.updatedAt && entry.updatedAt !== entry.createdAt;

  return (
    <div>
      <button
        type="button"
        onClick={() => navigate('/diary')}
        className="mb-3 inline-flex items-center gap-1 rounded-full py-1 pl-1 pr-3 text-body-m font-semibold text-soft transition hover:bg-surface2 hover:text-ink"
      >
        <IconChevronLeft size={18} /> Дневник
      </button>

      <div className="mb-4 flex items-center gap-4">
        <div className="shrink-0 rounded-full ring-4 ring-surface2/70">
          <MoodFace mood={entry.mood} size={64} />
        </div>
        <div className="min-w-0">
          <p className="text-body-m font-semibold capitalize text-soft">{formatDateWithWeekday(entry.date)}</p>
          <h1 className="text-balance font-display text-h1 font-bold text-brand">
            {moodLabel(entry.mood)}
          </h1>
          <p className="mt-0.5 text-caption font-semibold uppercase tracking-wide text-brand-deep">
            {entry.kind === 'checkin' ? 'Чек-ин дня' : 'Заметка в дневнике'}
          </p>
        </div>
      </div>

      <Card className="space-y-5">
        {entry.factors.length > 0 && (
          <div>
            <p className="mb-2 text-caption font-bold uppercase tracking-wide text-soft">Что повлияло</p>
            <div className="flex flex-wrap gap-2">
              {entry.factors.map((factor) => (
                <span
                  key={factor.id}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-surface2 px-3 py-1.5 text-body-m font-medium text-ink/85"
                >
                  <span aria-hidden="true">{factor.emoji}</span> {factor.label}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="mb-2 text-caption font-bold uppercase tracking-wide text-soft">Заметка</p>
          {entry.note ? (
            <p className="whitespace-pre-wrap break-words text-body-l text-ink/90">{entry.note}</p>
          ) : (
            <p className="text-body-m italic text-soft">
              Без заметки. Иногда достаточно просто отметить настроение.
            </p>
          )}
        </div>

        {entry.photoUrl && (
          <a
            href={entry.photoUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface2/60 p-3.5 transition hover:border-brand/50"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface text-brand-deep">
              <IconLink size={19} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-body-m font-semibold text-ink">{entry.photoLabel || 'Фото по ссылке'}</span>
              <span className="block truncate text-caption text-soft">{hostOf(entry.photoUrl)}</span>
            </span>
          </a>
        )}

        <div className="border-t border-line/60 pt-4 text-caption text-soft">
          <p>Создано: {formatDateTime(entry.createdAt)}</p>
          {updated && <p>Изменено: {formatDateTime(entry.updatedAt)}</p>}
        </div>
      </Card>

      <div className="mt-5 flex gap-2.5">
        <Button variant="soft" size="lg" className="flex-1" onClick={() => setEditing(true)}>
          <IconPencil size={18} /> Редактировать
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="flex-1 border-danger/40 text-danger hover:bg-danger/10"
          onClick={() => setConfirmOpen(true)}
        >
          <IconTrash size={18} /> Удалить
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Удалить запись?"
        text={`Запись от ${formatDateWithWeekday(entry.date)} исчезнет из дневника и аналитики. Это действие нельзя отменить.`}
        confirmLabel="Удалить"
        cancelLabel="Оставить"
        danger
        loading={deleting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={remove}
      />
    </div>
  );
}
