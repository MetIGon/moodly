import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { cn } from '../lib/cn';
import { addDays, formatDayMonth, todayISO } from '../lib/dates';
import { MOODS } from '../lib/moods';
import { useResource } from '../lib/useResource';
import type { AdminFactor, AdminStats } from '../types';
import { Button, Card, Field, Input, Notice, PageHeader } from '../components/ui';
import { CardSkeleton, ErrorState } from '../components/States';
import {
  IconAlert,
  IconBook,
  IconCheck,
  IconDownload,
  IconHeart,
  IconPencil,
  IconPlus,
  IconRefresh,
  IconSparkle,
  IconTrash,
  IconUsers,
  IconX,
} from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function ruNumber(value: number | null | undefined, digits = 1): string {
  if (value == null) return '—';
  return value.toFixed(digits).replace('.', ',');
}

function StatTile({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: ReactNode;
}) {
  return (
    <div className="rounded-card border border-line/70 bg-surface p-4 shadow-soft">
      <div className="flex items-center gap-1.5 text-soft">{icon}</div>
      <p className="mt-1.5 font-display text-h2 font-bold leading-none text-brand">{value}</p>
      <p className="mt-1 text-caption leading-snug text-soft">{label}</p>
      {hint && <p className="mt-0.5 text-caption leading-snug text-soft/80">{hint}</p>}
    </div>
  );
}

function FactorRow({
  factor,
  editing,
  busy,
  draft,
  onDraft,
  onEdit,
  onCancel,
  onSave,
  onToggleActive,
}: {
  factor: AdminFactor;
  editing: boolean;
  busy: boolean;
  draft: { label: string; emoji: string };
  onDraft: (next: { label: string; emoji: string }) => void;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  onToggleActive: () => void;
}) {
  const saveDisabled = draft.label.trim().length < 2 || busy;

  return (
    <li
      className={cn(
        'flex flex-col gap-3 rounded-2xl border border-line/50 bg-surface2/40 px-3.5 py-3 sm:flex-row sm:items-center',
        !factor.active && 'opacity-70'
      )}
    >
      {editing ? (
        <form
          className="flex flex-1 flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!saveDisabled) onSave();
          }}
        >
          <input
            aria-label="Эмодзи фактора"
            value={draft.emoji}
            onChange={(event) => onDraft({ ...draft, emoji: event.target.value })}
            maxLength={4}
            className="h-10 w-14 rounded-xl border border-line bg-surface text-center text-h3 text-ink focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15"
          />
          <input
            aria-label="Название фактора"
            value={draft.label}
            onChange={(event) => onDraft({ ...draft, label: event.target.value })}
            maxLength={24}
            className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-body-m font-semibold text-ink focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15"
          />
          <div className="flex items-center gap-1.5">
            <Button type="submit" size="sm" variant="primary" loading={busy} disabled={saveDisabled}>
              <IconCheck size={15} /> Сохранить
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={busy} aria-label="Отменить редактирование">
              <IconX size={15} />
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface text-h3 leading-none shadow-soft"
            >
              {factor.emoji}
            </span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-1.5 text-body-m font-bold leading-snug text-ink">
                <span className="break-words">{factor.label}</span>
                {factor.custom && (
                  <span className="rounded-full bg-accent/25 px-2 py-0.5 text-caption font-semibold text-ink/80">свой тег</span>
                )}
                {!factor.active && (
                  <span className="rounded-full bg-line/70 px-2 py-0.5 text-caption font-semibold text-soft">выключен</span>
                )}
              </p>
              <p className="mt-0.5 text-caption leading-snug text-soft">
                {factor.isDefault ? 'Справочник' : 'Пользовательский'} · использований: {factor.uses} · среднее
                настроение: {ruNumber(factor.avgMood)}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:justify-end">
            <Button size="sm" variant="outline" onClick={onEdit} disabled={busy} aria-label={`Редактировать ${factor.label}`}>
              <IconPencil size={15} />
            </Button>
            <Button size="sm" variant="outline" onClick={onToggleActive} loading={busy}>
              {factor.active ? (
                <>
                  <IconTrash size={15} /> Отключить
                </>
              ) : (
                <>
                  <IconRefresh size={15} /> Вернуть
                </>
              )}
            </Button>
          </div>
        </>
      )}
    </li>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'admin';
  const res = useResource<AdminStats>(() => api.get<AdminStats>('/admin/stats'), [], { skip: !isAdmin });

  const [newLabel, setNewLabel] = useState('');
  const [newEmoji, setNewEmoji] = useState('');
  const [adding, setAdding] = useState(false);
  const [addingError, setAddingError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState({ label: '', emoji: '' });
  const [busyId, setBusyId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  const today = todayISO();
  const stats = res.data;
  const daily = useMemo(() => {
    const byDate = new Map((stats?.daily ?? []).map((d) => [d.date, d]));
    return Array.from({ length: 14 }, (_, index) => {
      const date = addDays(today, index - 13);
      const item = byDate.get(date);
      return { date, count: item?.count ?? 0, avgMood: item?.avgMood ?? null };
    });
  }, [stats?.daily, today]);
  const maxDaily = Math.max(1, ...daily.map((d) => d.count));
  const moodMax = Math.max(1, ...(stats?.moodCounts ?? [0]));

  if (user && !isAdmin) return <Navigate to="/" replace />;

  const startEdit = (factor: AdminFactor) => {
    setEditingId(factor.id);
    setDraft({ label: factor.label, emoji: factor.emoji });
  };

  const saveEdit = async () => {
    if (editingId == null) return;
    const label = draft.label.trim();
    const emoji = draft.emoji.trim();
    if (label.length < 2) {
      toast('Название фактора — хотя бы 2 символа.', 'error');
      return;
    }
    setBusyId(editingId);
    try {
      await api.patch(`/admin/factors/${editingId}`, { label, ...(emoji ? { emoji } : {}) });
      setEditingId(null);
      res.reload();
      toast('Фактор обновлён');
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (factor: AdminFactor) => {
    setBusyId(factor.id);
    try {
      if (factor.active) {
        await api.delete(`/admin/factors/${factor.id}`);
        toast(`«${factor.label}» скрыт из подсказок. История записей сохранена.`, 'info');
      } else {
        await api.patch(`/admin/factors/${factor.id}`, { active: true });
        toast(`«${factor.label}» снова доступен`);
      }
      res.reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const addFactor = async (event: FormEvent) => {
    event.preventDefault();
    setAddingError(null);
    const label = newLabel.trim();
    if (label.length < 2) {
      setAddingError('Название фактора — хотя бы 2 символа.');
      return;
    }
    setAdding(true);
    try {
      await api.post('/admin/factors', { label, ...(newEmoji.trim() ? { emoji: newEmoji.trim() } : {}) });
      setNewLabel('');
      setNewEmoji('');
      res.reload();
      toast(`Фактор «${label}» добавлен в справочник`);
    } catch (error) {
      setAddingError(errorMessage(error));
    } finally {
      setAdding(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      await api.download('/admin/export.csv', 'moodly-aggregated.csv');
      toast('Агрегированная выгрузка сохранена');
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Справочник и статистика"
        subtitle="Только анонимные агрегированные данные — без заметок, e-mail и имён."
        action={
          <Button variant="outline" size="sm" onClick={exportCsv} loading={exporting}>
            <IconDownload size={16} /> CSV
          </Button>
        }
      />

      <Notice tone="info">
        <IconSparkle size={17} className="mt-0.5 shrink-0 text-ink" />
        <span>
          Раздел администратора. Здесь видны только общие цифры: сколько людей пользуется Moodly, какие факторы
          отмечают чаще и как они связаны с настроением. Личные записи остаются приватными.
        </span>
      </Notice>

      {res.loading && !stats ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-[116px] animate-pulse rounded-card border border-line/70 bg-surface" />
            ))}
          </div>
          <CardSkeleton lines={4} />
          <CardSkeleton lines={5} />
        </div>
      ) : res.error && !stats ? (
        <ErrorState error={res.error} onRetry={res.reload} title="Не получилось загрузить статистику" />
      ) : stats ? (
        <>
          {/* Сводка */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label="пользователей" value={stats.totals.users} icon={<IconUsers size={18} className="text-brand" />} />
            <StatTile
              label="прошли онбординг"
              value={stats.totals.onboarded}
              icon={<IconCheck size={18} className="text-good" />}
            />
            <StatTile
              label="активны за 7 дней"
              value={stats.totals.active7}
              icon={<IconSparkle size={18} className="text-accent" />}
            />
            <StatTile label="всего записей" value={stats.totals.entries} icon={<IconBook size={18} className="text-brand" />} />
            <StatTile
              label="чек-инов настроения"
              value={stats.totals.checkins}
              icon={<IconHeart size={18} className="text-accent" />}
            />
            <StatTile
              label="среднее настроение"
              hint="по шкале от 1 до 5"
              value={ruNumber(stats.totals.avgMood)}
              icon={<IconSparkle size={18} className="text-good" />}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Распределение настроений */}
            <Card>
              <h2 className="font-display text-h3 font-semibold text-brand">Распределение настроений</h2>
              <p className="mt-0.5 text-caption leading-snug text-soft">Сколько записей с каждым настроением за всё время.</p>
              <ul className="mt-4 space-y-2.5">
                {MOODS.map((mood) => {
                  const count = stats.moodCounts[mood.value - 1] ?? 0;
                  const width = Math.round((count / moodMax) * 100);
                  return (
                    <li key={mood.value} className="flex items-center gap-3">
                      <span className="w-[104px] shrink-0 text-caption font-semibold text-ink/85">
                        {mood.value} · {mood.label}
                      </span>
                      <span className="h-3 flex-1 overflow-hidden rounded-full bg-surface2" aria-hidden="true">
                        <span
                          className="block h-full rounded-full transition-all duration-500"
                          style={{ width: `${count > 0 ? Math.max(width, 4) : 0}%`, backgroundColor: mood.color }}
                        />
                      </span>
                      <span className="w-8 shrink-0 text-right text-caption font-bold tabular-nums text-ink">{count}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>

            {/* Активность за 14 дней */}
            <Card>
              <h2 className="font-display text-h3 font-semibold text-brand">Записи за 14 дней</h2>
              <p className="mt-0.5 text-caption leading-snug text-soft">Общее число записей по дням — без разбивки по людям.</p>
              <div className="mt-4 flex h-32 items-end gap-1.5" role="img" aria-label="График записей за последние 14 дней">
                {daily.map((day) => (
                  <div key={day.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="text-caption font-semibold tabular-nums text-soft">{day.count > 0 ? day.count : ''}</span>
                    <div
                      title={`${formatDayMonth(day.date)}: ${day.count} записей${day.avgMood != null ? `, среднее ${ruNumber(day.avgMood)}` : ''}`}
                      className={cn(
                        'w-full rounded-full transition-all',
                        day.count > 0 ? 'bg-brand/80' : 'bg-surface2'
                      )}
                      style={{ height: `${day.count > 0 ? Math.max(8, (day.count / maxDaily) * 82) : 4}%` }}
                    />
                    <span className="text-caption font-medium tabular-nums text-soft">{day.date.slice(8, 10)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Справочник факторов */}
          <Card>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-h3 font-semibold text-brand">Справочник факторов</h2>
                <p className="mt-0.5 text-caption leading-snug text-soft">
                  Общие теги для всех пользователей. Отключённые факторы исчезают из подсказок, но остаются в старых
                  записях. Название и эмодзи можно поправить.
                </p>
              </div>
              <span className="rounded-full bg-surface2 px-3 py-1 text-caption font-semibold text-soft">
                {stats.factors.length} шт. · активных {stats.factors.filter((f) => f.active).length}
              </span>
            </div>

            <form onSubmit={addFactor} className="mt-4 rounded-2xl border border-dashed border-line bg-surface2/40 p-3.5" noValidate>
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <Field label="Эмодзи" htmlFor="admin-emoji" className="w-[92px] shrink-0">
                  <Input
                    id="admin-emoji"
                    value={newEmoji}
                    onChange={(event) => setNewEmoji(event.target.value)}
                    maxLength={4}
                    placeholder="🏷️"
                    className="px-0 text-center"
                  />
                </Field>
                <Field label="Новый фактор" htmlFor="admin-label" className="flex-1">
                  <Input
                    id="admin-label"
                    value={newLabel}
                    onChange={(event) => setNewLabel(event.target.value)}
                    maxLength={24}
                    placeholder="Например, Йога"
                  />
                </Field>
                <Button type="submit" variant="primary" loading={adding} disabled={newLabel.trim().length < 2}>
                  <IconPlus size={17} /> Добавить
                </Button>
              </div>
              {addingError && (
                <Notice tone="error" className="mt-3">
                  <IconAlert size={17} className="mt-0.5 shrink-0" />
                  <span>{addingError}</span>
                </Notice>
              )}
            </form>

            <ul className="mt-4 space-y-2">
              {stats.factors.map((factor) => (
                <FactorRow
                  key={factor.id}
                  factor={factor}
                  editing={editingId === factor.id}
                  busy={busyId === factor.id}
                  draft={draft}
                  onDraft={setDraft}
                  onEdit={() => startEdit(factor)}
                  onCancel={() => setEditingId(null)}
                  onSave={saveEdit}
                  onToggleActive={() => toggleActive(factor)}
                />
              ))}
            </ul>
            {stats.factors.length === 0 && (
              <p className="mt-4 rounded-2xl bg-surface2/60 px-4 py-4 text-center text-body-m text-soft">
                Справочник пока пуст — добавь первый фактор выше.
              </p>
            )}
          </Card>

          <p className="px-1 text-caption leading-snug text-soft">
            Выгрузка CSV содержит только агрегаты: количество записей по настроениям, число пользователей, использований
            факторов и средние значения. Заметки, даты отдельных записей и контакты в неё не попадают.
          </p>
        </>
      ) : null}
    </div>
  );
}
