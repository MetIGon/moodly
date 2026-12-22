import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Button, Field, Input, Notice } from '../components/ui';
import { IconAlert, IconEye, IconEyeOff, IconSparkle } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';
import { GOALS, goalMeta } from '../lib/moods';
import type { Goal } from '../types';

function readPendingGoal(): Goal | null {
  try {
    const stored = localStorage.getItem('moodly.goal');
    return GOALS.some((goal) => goal.value === stored) ? (stored as Goal) : null;
  } catch {
    return null;
  }
}

/** Онбординг уже показывали в этом браузере (в т.ч. если его пропустили) — второй раз не навязываем */
function readOnboardingSeen(): boolean {
  try {
    return localStorage.getItem('moodly.onboardingSeen') === '1';
  } catch {
    return false;
  }
}

export default function Register() {
  const { user, loading, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string; confirm?: string }>({});
  const pendingGoal = readPendingGoal();
  const pendingGoalMeta = goalMeta(pendingGoal);

  if (!loading && user) return <Navigate to={user.onboarded ? '/' : '/onboarding'} replace />;

  const validate = () => {
    const next: { email?: string; password?: string; confirm?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      next.email = 'Проверь e-mail — кажется, в нём опечатка.';
    }
    if (password.length < 6) next.password = 'Пароль должен быть не короче 6 символов.';
    if (confirm !== password) next.confirm = 'Пароли пока не совпадают.';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!validate()) return;
    setSubmitting(true);
    try {
      const created = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        goal: pendingGoal,
        onboarded: readOnboardingSeen(),
      });
      try {
        localStorage.removeItem('moodly.goal');
        localStorage.setItem('moodly.onboardingSeen', '1');
      } catch {
        /* ignore */
      }
      navigate(created.onboarded ? '/' : '/onboarding', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Давай знакомиться" subtitle="Пара полей — и можно отмечать настроение.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {pendingGoalMeta && (
          <div className="flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3">
            <span className="text-h3 leading-none" aria-hidden="true">
              {pendingGoalMeta.emoji}
            </span>
            <p className="text-body-m text-ink/90">
              Твоя цель: <span className="font-bold">{pendingGoalMeta.label}</span>. Изменить её можно в профиле.
            </p>
          </div>
        )}

        <Field label="Как к тебе обращаться?" htmlFor="register-name" hint="Необязательно — можно оставить имя или ник">
          <Input
            id="register-name"
            autoComplete="nickname"
            placeholder="Например, Аня"
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>

        <Field label="E-mail" htmlFor="register-email" error={fieldErrors.email}>
          <Input
            id="register-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }}
            invalid={Boolean(fieldErrors.email)}
          />
        </Field>

        <Field label="Пароль" htmlFor="register-password" error={fieldErrors.password} hint={!fieldErrors.password ? 'Минимум 6 символов' : undefined}>
          <div className="relative">
            <Input
              id="register-password"
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }}
              className="pr-12"
              invalid={Boolean(fieldErrors.password)}
            />
            <button
              type="button"
              onClick={() => setShow((value) => !value)}
              aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-soft transition hover:bg-surface2 hover:text-ink"
            >
              {show ? <IconEyeOff size={19} /> : <IconEye size={19} />}
            </button>
          </div>
        </Field>

        <Field label="Повтори пароль" htmlFor="register-confirm" error={fieldErrors.confirm}>
          <Input
            id="register-confirm"
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="••••••••"
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              if (fieldErrors.confirm) setFieldErrors((prev) => ({ ...prev, confirm: undefined }));
            }}
            invalid={Boolean(fieldErrors.confirm)}
          />
        </Field>

        {error && (
          <Notice tone="error">
            <IconAlert size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </Notice>
        )}

        <Button type="submit" variant="accent" size="lg" className="w-full" loading={submitting}>
          <IconSparkle size={18} /> Создать аккаунт
        </Button>
        <p className="text-center text-caption leading-snug text-soft">
          Регистрируясь, ты соглашаешься бережно относиться к своим записям. Они видны только тебе.
        </p>
      </form>

      <div className="mt-6 text-center text-body-m text-soft">
        Уже с нами?{' '}
        <Link to="/login" className="font-semibold text-brand-deep hover:underline">
          Войти
        </Link>
      </div>
    </AuthLayout>
  );
}
