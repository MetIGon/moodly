import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Button, Divider, Field, Input, Notice } from '../components/ui';
import { IconAlert, IconEye, IconEyeOff, IconSparkle } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';

export default function Login() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const from = location.state?.from || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && user) return <Navigate to={from} replace />;

  const doLogin = async (nextEmail: string, nextPassword: string) => {
    const logged = await login(nextEmail, nextPassword);
    navigate(logged.onboarded ? from : '/onboarding', { replace: true });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Заполни e-mail и пароль — и всё получится.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await doLogin(email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const demoLogin = async () => {
    setDemoLoading(true);
    setError(null);
    try {
      await doLogin('demo@moodly.app', 'demo1234');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <AuthLayout title="С возвращением" subtitle="Мы скучали. Как ты сегодня?">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="E-mail" htmlFor="login-email">
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            invalid={Boolean(error)}
          />
        </Field>
        <Field label="Пароль" htmlFor="login-password">
          <div className="relative">
            <Input
              id="login-password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="pr-12"
              invalid={Boolean(error)}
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

        {error && (
          <Notice tone="error">
            <IconAlert size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </Notice>
        )}

        <Button type="submit" variant="accent" size="lg" className="w-full" loading={submitting}>
          Войти
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-caption font-medium text-soft">
        <span className="h-px flex-1 bg-line/70" />
        или
        <span className="h-px flex-1 bg-line/70" />
      </div>

      <Button variant="soft" size="lg" className="w-full" loading={demoLoading} onClick={demoLogin}>
        <IconSparkle size={18} /> Войти в демо-аккаунт
      </Button>
      <p className="mt-2 text-center text-caption leading-snug text-soft">
        demo@moodly.app · demo1234 — с готовым дневником и аналитикой
      </p>

      <Divider className="my-6" />

      <div className="space-y-2 text-center text-body-m">
        <p className="text-soft">
          Впервые здесь?{' '}
          <Link to="/register" className="font-semibold text-brand-deep hover:underline">
            Создать аккаунт
          </Link>
        </p>
        <p>
          <Link
            to="/onboarding"
            className="text-caption font-medium text-soft underline decoration-line underline-offset-4 transition hover:text-ink"
          >
            Что такое Moodly? Познакомиться
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
