import type { ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import AppShell from './components/AppShell';
import { BootSkeleton, CrisisLink } from './components/States';
import { Logo } from './components/Logos';
import { Button } from './components/ui';
import { IconHome, IconSparkle } from './components/icons';
import Onboarding from './pages/Onboarding';
import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import Checkin from './pages/Checkin';
import Diary from './pages/Diary';
import EntryNew from './pages/EntryNew';
import EntryDetail from './pages/EntryDetail';
import Analytics from './pages/Analytics';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Admin from './pages/Admin';
import StatesGallery from './pages/StatesGallery';

/** Закрытые разделы: без сессии — на онбординг или вход, без пройденного онбординга — на онбординг. */
function Protected({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <BootSkeleton />;

  if (!user) {
    let seenOnboarding = false;
    try {
      seenOnboarding = localStorage.getItem('moodly.onboardingSeen') === '1';
    } catch {
      /* ignore */
    }
    if (!seenOnboarding) return <Navigate to="/onboarding" replace />;
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (!user.onboarded) return <Navigate to="/onboarding" replace />;

  return <AppShell wide={wide}>{children}</AppShell>;
}

function NotFound() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const target = user && !loading ? '/' : '/login';

  return (
    <div className="relative flex min-h-dvh flex-col bg-bg px-5 py-6">
      <header className="relative mx-auto flex w-full max-w-md items-center">
        <Link to={target} aria-label="Moodly — на главную">
          <Logo size={32} />
        </Link>
      </header>
      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center py-10 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-soft text-ink">
          <IconSparkle size={32} />
        </div>
        <p className="mt-5 text-caption font-bold uppercase tracking-widest text-brand-deep">Страница 404</p>
        <h1 className="mt-2 text-balance font-display text-h1 font-bold text-brand">
          Кажется, мы свернули не туда
        </h1>
        <p className="mt-3 max-w-xs text-balance text-body-l text-soft">
          Такой страницы нет — возможно, ссылка устарела. Это не страшно: давай вернёмся туда, где уютно.
        </p>
        <Button variant="accent" size="lg" className="mt-6" onClick={() => navigate(target)}>
          <IconHome size={18} /> {user ? 'На главную' : 'Ко входу'}
        </Button>
        <CrisisLink center className="mt-10 max-w-xs" />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Публичные экраны */}
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Приложение */}
      <Route
        path="/"
        element={
          <Protected>
            <Home />
          </Protected>
        }
      />
      <Route
        path="/checkin"
        element={
          <Protected>
            <Checkin />
          </Protected>
        }
      />
      <Route
        path="/diary"
        element={
          <Protected>
            <Diary />
          </Protected>
        }
      />
      <Route
        path="/diary/new"
        element={
          <Protected>
            <EntryNew />
          </Protected>
        }
      />
      <Route
        path="/diary/:id"
        element={
          <Protected>
            <EntryDetail />
          </Protected>
        }
      />
      <Route
        path="/analytics"
        element={
          <Protected wide>
            <Analytics />
          </Protected>
        }
      />
      <Route
        path="/profile"
        element={
          <Protected>
            <Profile />
          </Protected>
        }
      />
      <Route
        path="/settings"
        element={
          <Protected>
            <Settings />
          </Protected>
        }
      />
      <Route
        path="/admin"
        element={
          <Protected wide>
            <Admin />
          </Protected>
        }
      />
      <Route
        path="/states"
        element={
          <Protected>
            <StatesGallery />
          </Protected>
        }
      />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
