import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { todayISO } from '../lib/dates';
import { disablePush, enablePush, getPushState, reminderSupportedText, type PushState } from '../lib/push';
import { useInstallPrompt } from '../lib/useInstallPrompt';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import type { ThemePref } from '../types';
import { Button, Card, Field, Input, PageHeader, Segmented, Switch } from '../components/ui';
import { ConfirmDialog, CrisisCard, InlineError } from '../components/States';
import {
  IconAlert,
  IconBell,
  IconChevronRight,
  IconClock,
  IconDownload,
  IconInstall,
  IconMonitor,
  IconMoon,
  IconSend,
  IconShield,
  IconSparkle,
  IconSun,
  IconTrash,
  IconUsers,
} from '../components/icons';

function PushControls() {
  const { toast } = useToast();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState<'enable' | 'disable' | 'test' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const supportNote = reminderSupportedText();

  useEffect(() => {
    let alive = true;
    getPushState().then((value) => {
      if (alive) setState(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  const onEnable = async () => {
    setBusy('enable');
    setError(null);
    const result = await enablePush();
    if (result.ok) {
      setState('subscribed');
      toast('Уведомления включены — одно мягкое напоминание в день');
    } else {
      setError(result.error || 'Не получилось включить уведомления.');
      const fresh = await getPushState();
      setState(fresh);
    }
    setBusy(null);
  };

  const onDisable = async () => {
    setBusy('disable');
    setError(null);
    const result = await disablePush();
    if (result.ok) {
      setState('off');
      toast('Уведомления отключены', 'info');
    } else {
      setError(result.error || 'Не получилось отключить уведомления.');
    }
    setBusy(null);
  };

  const onTest = async () => {
    setBusy('test');
    setError(null);
    try {
      await api.post('/push/test');
      toast('Тестовое уведомление отправлено — оно придёт в течение нескольких секунд');
    } catch (err) {
      setError(errorMessage(err));
      setState(await getPushState());
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3 border-t border-line/60 pt-4">
      <div className="flex items-center gap-2">
        <IconBell size={17} className="text-brand" />
        <h3 className="font-display text-body-l font-bold text-ink">Push-напоминания на устройстве</h3>
      </div>

      {state === null ? (
        <div className="h-11 w-full animate-pulse rounded-full bg-line/50" aria-hidden="true" />
      ) : state === 'subscribed' ? (
        <>
          <p className="flex items-center gap-2 text-body-m text-ink/85">
            <span className="h-2 w-2 rounded-full bg-good" aria-hidden="true" />
            Уведомления включены на этом устройстве
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" size="sm" loading={busy === 'test'} onClick={onTest}>
              <IconSend size={15} /> Отправить тестовое
            </Button>
            <Button variant="outline" size="sm" loading={busy === 'disable'} onClick={onDisable}>
              Отключить
            </Button>
          </div>
        </>
      ) : state === 'denied' ? (
        <p className="rounded-2xl bg-surface2/70 px-4 py-3 text-body-m text-soft">
          Уведомления запрещены в настройках браузера. Включить их можно там же — мы не настаиваем.
        </p>
      ) : (
        <Button variant="accent" loading={busy === 'enable'} onClick={onEnable} disabled={state === 'unsupported'}>
          <IconBell size={17} /> Включить уведомления
        </Button>
      )}

      {supportNote && (
        <p className="rounded-2xl bg-surface2/70 px-4 py-3 text-body-m text-soft">{supportNote}</p>
      )}

      {error && <InlineError title="Уведомления" text={error} />}

      <p className="text-caption leading-snug text-soft">
        Одно мягкое напоминание в день: «Удели 10 секунд себе». Без повторов и давления — если в этот день ты уже
        отметил(а) настроение, мы не побеспокоим.
      </p>
    </div>
  );
}

export default function Settings() {
  const { user, updateUser, logout } = useAuth();
  const { pref, resolved, setPref } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { canInstall, installed, install } = useInstallPrompt();

  const [time, setTime] = useState(user?.reminderTime ?? '21:00');
  const [savingTime, setSavingTime] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user?.reminderTime) setTime(user.reminderTime);
  }, [user?.reminderTime]);

  if (!user) return null;

  const patch = async (key: string, body: Record<string, unknown>, successMessage: string) => {
    setSaving(key);
    try {
      await updateUser(body);
      if (successMessage) toast(successMessage);
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setSaving(null);
    }
  };

  const changeTheme = (next: ThemePref) => {
    setPref(next);
    updateUser({ theme: next }).catch(() => undefined);
  };

  const saveTime = async () => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      toast('Выбери время в формате ЧЧ:ММ', 'error');
      return;
    }
    setSavingTime(true);
    try {
      await updateUser({ reminderTime: time });
      toast('Время напоминания сохранено');
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setSavingTime(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      await api.download('/me/export.csv', `moodly-diary-${todayISO()}.csv`);
      toast('Файл с дневником сохранён');
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setExporting(false);
    }
  };

  const onInstall = async () => {
    try {
      const accepted = await install();
      if (accepted) toast('Moodly установлен — ищи иконку на экране «Домой»');
    } catch {
      toast('Не получилось установить приложение. Попробуй через меню браузера «Установить приложение».', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deletePassword) {
      setDeleteError('Введи пароль, чтобы подтвердить удаление.');
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete('/me', { password: deletePassword });
      setDeleteOpen(false);
      logout();
      navigate('/login', { replace: true });
      toast('Аккаунт удалён. Береги себя.', 'info');
    } catch (error) {
      setDeleteError(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Настройки" subtitle="Всё по-твоему: тема, напоминания и данные." />

      {/* Тема */}
      <Card>
        <h2 className="font-display text-h3 font-semibold text-brand">Тема оформления</h2>
        <p className="mb-3 mt-0.5 text-body-m text-soft">
          Сейчас:{' '}
          {resolved === 'dark' ? 'тёмная' : 'светлая'}
          {pref === 'system' ? ' (как в системе)' : ''}. Тема сохраняется на устройстве и в аккаунте.
        </p>
        <Segmented<ThemePref>
          ariaLabel="Тема оформления"
          value={pref}
          onChange={changeTheme}
          options={[
            { value: 'light', label: 'Светлая', icon: <IconSun size={16} /> },
            { value: 'dark', label: 'Тёмная', icon: <IconMoon size={16} /> },
            { value: 'system', label: 'Системная', icon: <IconMonitor size={16} /> },
          ]}
        />
      </Card>

      {/* Напоминания */}
      <Card className="space-y-4">
        <div>
          <h2 className="font-display text-h3 font-semibold text-brand">Напоминания</h2>
          <p className="mt-0.5 text-body-m text-soft">
            Мягкое напоминание в выбранное время — чтобы уделить себе 10 секунд.
          </p>
        </div>

        <Switch
          checked={user.remindersEnabled}
          disabled={saving !== null}
          onChange={(next) => patch('enabled', { remindersEnabled: next }, next ? 'Напоминания включены' : 'Напоминания выключены')}
          label="Напоминать о чек-ине"
          description="Одно напоминание в день, не чаще"
        />

        <div className="flex flex-wrap items-end gap-2.5">
          <Field label="Время напоминания" htmlFor="reminder-time" className="w-[168px]">
            <div className="relative">
              <Input
                id="reminder-time"
                type="time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
                className="pr-10"
              />
              <IconClock size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-soft" />
            </div>
          </Field>
          <Button
            variant="primary"
            onClick={saveTime}
            loading={savingTime}
            disabled={time === user.reminderTime}
            className="mb-[1px]"
          >
            Сохранить время
          </Button>
        </div>
        <p className="-mt-2 text-caption leading-snug text-soft">
          Сейчас: {user.remindersEnabled ? `каждый день в ${user.reminderTime}` : 'напоминания выключены'}
          {user.dnd ? ' · включён режим «не беспокоить»' : ''}
        </p>

        <Switch
          checked={user.dnd}
          disabled={saving !== null}
          onChange={(next) => patch('dnd', { dnd: next }, next ? 'Тихий режим включён' : 'Тихий режим выключен')}
          label="Не беспокоить"
          description="Тихий режим: push-напоминания не приходят, пока включено"
        />

        <PushControls />
      </Card>

      {/* Данные */}
      <Card className="space-y-3">
        <h2 className="font-display text-h3 font-semibold text-brand">Твои данные</h2>
        <p className="text-body-m text-soft">
          Дневник и чек-ины принадлежат только тебе. Экспорт — это таблица CSV с датами, настроением, факторами и
          заметками, её можно открыть в Excel или Google Таблицах.
        </p>
        <Button variant="outline" className="w-full sm:w-auto" loading={exporting} onClick={exportCsv}>
          <IconDownload size={18} /> Экспорт дневника (CSV)
        </Button>

        <div className="space-y-1.5 border-t border-line/60 pt-3">
          <Link
            to="/states"
            className="flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-body-m font-semibold text-ink/85 transition hover:bg-surface2"
          >
            <span className="inline-flex items-center gap-2.5">
              <IconSparkle size={17} className="text-brand" /> Состояния интерфейса — как это выглядит
            </span>
            <IconChevronRight size={17} className="shrink-0 text-soft" />
          </Link>
          {user.role === 'admin' && (
            <Link
              to="/admin"
              className="flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-body-m font-semibold text-ink/85 transition hover:bg-surface2"
            >
              <span className="inline-flex items-center gap-2.5">
                <IconUsers size={17} className="text-brand" /> Справочник факторов и статистика
              </span>
              <IconChevronRight size={17} className="shrink-0 text-soft" />
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
          <p className="text-caption text-soft">Moodly · версия 1.0 · PWA</p>
          {installed ? (
            <span className="inline-flex items-center gap-1.5 text-caption font-semibold text-ink">
              <IconShield size={15} className="text-good" /> Установлен как приложение
            </span>
          ) : canInstall ? (
            <Button variant="soft" size="sm" onClick={onInstall}>
              <IconInstall size={16} /> Установить на устройство
            </Button>
          ) : (
            <span className="text-caption leading-snug text-soft">
              Установка: меню браузера → «Установить приложение» или «На экран „Домой“»
            </span>
          )}
        </div>
      </Card>

      <CrisisCard />

      {/* Аккаунт */}
      <Card className="space-y-3">
        <h2 className="font-display text-h3 font-semibold text-brand">Аккаунт</h2>
        <p className="text-body-m text-soft">
          Удаление аккаунта необратимо: исчезнут все записи, чек-ины, свои теги и подписка на напоминания.
        </p>
        <Button
          variant="outline"
          className="w-full border-danger/40 text-danger hover:bg-danger/10 sm:w-auto"
          onClick={() => {
            setDeletePassword('');
            setDeleteError(null);
            setDeleteOpen(true);
          }}
        >
          <IconTrash size={17} /> Удалить аккаунт
        </Button>
        <p className="flex items-start gap-2 text-caption leading-snug text-soft">
          <IconAlert size={14} className="mt-0.5 shrink-0" />
          Если хочется просто сделать паузу — можно выйти из аккаунта на странице профиля. Данные останутся на месте.
        </p>
      </Card>

      <ConfirmDialog
        open={deleteOpen}
        title="Удалить аккаунт?"
        text="Все записи, чек-ины и настройки будут удалены без возможности восстановления."
        confirmLabel="Удалить навсегда"
        cancelLabel="Оставить"
        danger
        loading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={confirmDelete}
      >
        <Field label="Подтверди пароль" htmlFor="delete-password" error={deleteError || undefined}>
          <Input
            id="delete-password"
            type="password"
            autoComplete="current-password"
            placeholder="Твой пароль"
            value={deletePassword}
            onChange={(event) => {
              setDeletePassword(event.target.value);
              if (deleteError) setDeleteError(null);
            }}
            invalid={Boolean(deleteError)}
          />
        </Field>
      </ConfirmDialog>
    </div>
  );
}
