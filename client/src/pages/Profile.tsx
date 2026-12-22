import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { cn } from '../lib/cn';
import { daysBetween, formatLong, localISODate, plural, todayISO } from '../lib/dates';
import { AVATAR_COLORS, avatarMeta, GOALS, initials } from '../lib/moods';
import { useResource } from '../lib/useResource';
import type { Analytics, Goal } from '../types';
import { Button, Card, Field, Input, Notice, PageHeader } from '../components/ui';
import { IconAlert, IconCheck, IconChevronRight, IconEye, IconEyeOff, IconFlame, IconLock, IconLogout, IconSliders, IconSparkle } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const today = todayISO();

  const statsRes = useResource(() => api.get<Analytics>(`/analytics?today=${today}`), [today]);

  const [name, setName] = useState(user?.name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [savingColor, setSavingColor] = useState<string | null>(null);
  const [savingGoal, setSavingGoal] = useState<Goal | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  useEffect(() => {
    setName(user?.name ?? '');
  }, [user?.name]);

  if (!user) return null;

  const avatar = avatarMeta(user.avatarColor);
  const stats = statsRes.data;
  // Дата регистрации в локальном часовом поясе пользователя (created_at хранится в UTC)
  const startDate = localISODate(user.createdAt) || user.startDate;
  const daysTogether = Math.max(1, daysBetween(startDate, today) + 1);

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast('Имя не может быть пустым — напиши, как к тебе обращаться.', 'error');
      return;
    }
    if (trimmed === user.name) return;
    setSavingName(true);
    try {
      await updateUser({ name: trimmed });
      toast('Имя сохранено');
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setSavingName(false);
    }
  };

  const chooseColor = async (key: string) => {
    if (key === user.avatarColor) return;
    setSavingColor(key);
    try {
      await updateUser({ avatarColor: key });
      toast('Цвет аватара обновлён');
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setSavingColor(null);
    }
  };

  const chooseGoal = async (goal: Goal) => {
    if (goal === user.goal || savingGoal) return;
    setSavingGoal(goal);
    try {
      await updateUser({ goal });
      toast('Цель обновлена');
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setSavingGoal(null);
    }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPwError(null);
    if (!currentPassword) {
      setPwError('Введи текущий пароль.');
      return;
    }
    if (newPassword.length < 6) {
      setPwError('Новый пароль должен быть не короче 6 символов.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Новые пароли пока не совпадают.');
      return;
    }
    setPwSaving(true);
    try {
      await api.post('/me/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('Пароль обновлён');
    } catch (error) {
      setPwError(errorMessage(error));
    } finally {
      setPwSaving(false);
    }
  };

  const doLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Профиль"
        subtitle="Немного о тебе — чтобы Moodly был ближе."
        action={
          <Button variant="outline" size="sm" onClick={() => navigate('/settings')}>
            <IconSliders size={16} /> Настройки
          </Button>
        }
      />

      <Card>
        <div className="flex items-center gap-4">
          <span
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full font-display text-h2 font-bold shadow-soft"
            style={{ backgroundColor: avatar.bg, color: avatar.fg }}
            aria-hidden="true"
          >
            {initials(user.name, user.email)}
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-display text-h3 font-semibold text-brand">
              {user.name || 'Без имени'}
            </h2>
            <p className="truncate text-body-m text-soft">{user.email}</p>
            <p className="mt-1 text-caption text-soft">
              С Moodly с {formatLong(startDate)}
              {user.role === 'admin' && (
                <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-caption font-semibold text-ink">
                  администратор
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <p className="mb-2 text-caption font-bold uppercase tracking-wide text-soft">Цвет аватара</p>
          <div className="flex items-center gap-2.5">
            {AVATAR_COLORS.map((color) => {
              const active = color.key === user.avatarColor;
              return (
                <button
                  key={color.key}
                  type="button"
                  onClick={() => chooseColor(color.key)}
                  disabled={savingColor !== null}
                  aria-label={`Цвет аватара: ${color.label}`}
                  aria-pressed={active}
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30 disabled:opacity-60',
                    active && 'ring-2 ring-ink/70 ring-offset-2 ring-offset-surface'
                  )}
                  style={{ backgroundColor: color.bg, color: color.fg }}
                >
                  {active && <IconCheck size={17} strokeWidth={2.4} />}
                  {!active && savingColor === color.key && (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="font-display text-h3 font-semibold text-brand">Как к тебе обращаться</h2>
        <form onSubmit={saveName} className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <Field label="Имя" htmlFor="profile-name" className="flex-1">
            <Input
              id="profile-name"
              value={name}
              maxLength={60}
              placeholder="Например, Аня"
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            loading={savingName}
            disabled={name.trim() === user.name || !name.trim()}
            className="sm:mb-0"
          >
            Сохранить
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="font-display text-h3 font-semibold text-brand">Твоя цель</h2>
        <p className="mt-0.5 text-caption text-soft">Можно менять сколько угодно — цель не обязательство.</p>
        <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Цель использования Moodly">
          {GOALS.map((goal) => {
            const active = user.goal === goal.value;
            return (
              <button
                key={goal.value}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={savingGoal !== null}
                onClick={() => chooseGoal(goal.value)}
                className={cn(
                  'flex w-full items-center gap-3.5 rounded-2xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30 disabled:opacity-70',
                  active ? 'border-brand bg-brand-soft shadow-soft' : 'border-line bg-surface hover:border-brand/40 hover:bg-surface2/50'
                )}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-h3 leading-none shadow-soft" aria-hidden="true">
                  {goal.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-body-l font-bold leading-snug text-ink">{goal.label}</span>
                  <span
                    className={cn(
                      'mt-0.5 block text-caption leading-snug',
                      active ? 'text-ink/75' : 'text-soft'
                    )}
                  >
                    {goal.text}
                  </span>
                </span>
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition',
                    active ? 'border-brand bg-brand text-onbrand' : 'border-line text-transparent'
                  )}
                >
                  {savingGoal === goal.value ? (
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand border-t-transparent" />
                  ) : (
                    <IconCheck size={14} strokeWidth={2.6} />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            key: 'streak',
            label: `${plural(stats?.streak ?? 0, 'день', 'дня', 'дней')} подряд`,
            value: stats?.streak,
            icon: <IconFlame size={18} className="text-accent" />,
          },
          {
            key: 'checkins',
            label: plural(stats?.totals.totalCheckins ?? 0, 'чек-ин', 'чек-ина', 'чек-инов'),
            value: stats?.totals.totalCheckins,
            icon: <IconCheck size={18} className="text-good" />,
          },
          {
            key: 'entries',
            label: plural(stats?.totals.totalEntries ?? 0, 'запись', 'записи', 'записей'),
            value: stats?.totals.totalEntries,
            icon: <IconChevronRight size={18} className="text-brand" />,
          },
          {
            key: 'days',
            label: `${plural(daysTogether, 'день', 'дня', 'дней')} с Moodly`,
            value: daysTogether,
            icon: <IconSparkle size={18} className="text-brand" />,
          },
        ].map((tile) => (
          <div key={tile.key} className="rounded-card border border-line/70 bg-surface p-4 shadow-soft">
            <div className="flex items-center gap-1.5 text-soft">{tile.icon}</div>
            {statsRes.loading && !stats ? (
              <div className="mt-2 h-8 w-10 animate-pulse rounded-lg bg-line/60" />
            ) : (
              <p className="mt-1.5 font-display text-h2 font-bold leading-none text-brand">
                {tile.value ?? '—'}
              </p>
            )}
            <p className="mt-1 text-caption leading-snug text-soft">{tile.label}</p>
          </div>
        ))}
      </div>
      {statsRes.error && !stats && (
        <p className="text-center text-caption text-soft">
          Статистика сейчас недоступна — покажем, как только появится связь.
        </p>
      )}

      <Card>
        <div className="flex items-center gap-2">
          <IconLock size={19} className="text-brand" />
          <h2 className="font-display text-h3 font-semibold text-brand">Смена пароля</h2>
        </div>
        <form onSubmit={changePassword} className="mt-4 space-y-3.5" noValidate>
          <Field label="Текущий пароль" htmlFor="pw-current">
            <Input
              id="pw-current"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              invalid={Boolean(pwError)}
            />
          </Field>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Новый пароль" htmlFor="pw-new" hint="Минимум 6 символов">
              <div className="relative">
                <Input
                  id="pw-new"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="pr-12"
                  invalid={Boolean(pwError)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Скрыть пароли' : 'Показать пароли'}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-soft hover:bg-surface2 hover:text-ink"
                >
                  {showPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                </button>
              </div>
            </Field>
            <Field label="Повтори новый пароль" htmlFor="pw-confirm">
              <Input
                id="pw-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                invalid={Boolean(pwError)}
              />
            </Field>
          </div>
          {pwError && (
            <Notice tone="error">
              <IconAlert size={17} className="mt-0.5 shrink-0" />
              <span>{pwError}</span>
            </Notice>
          )}
          <Button type="submit" variant="primary" loading={pwSaving}>
            Обновить пароль
          </Button>
        </form>
      </Card>

      <Button variant="outline" size="lg" className="w-full" onClick={doLogout}>
        <IconLogout size={18} /> Выйти из аккаунта
      </Button>
    </div>
  );
}
