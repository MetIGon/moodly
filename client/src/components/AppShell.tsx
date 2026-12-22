import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { todayISO } from '../lib/dates';
import { useResource } from '../lib/useResource';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { AppNotification } from '../types';
import { Logo } from './Logos';
import { CrisisLink, OfflineBanner } from './States';
import {
  IconBell,
  IconBook,
  IconChart,
  IconCheck,
  IconFlame,
  IconHome,
  IconMoon,
  IconPlus,
  IconSliders,
  IconSun,
  IconUsers,
  IconUser,
} from './icons';

const NAV = [
  { to: '/', label: 'Сегодня', icon: IconHome, end: true },
  { to: '/diary', label: 'Дневник', icon: IconBook, end: false },
  { to: '/analytics', label: 'Аналитика', icon: IconChart, end: false },
  { to: '/profile', label: 'Профиль', icon: IconUser, end: false },
];

const READ_KEY = 'moodly.readNotifications';

function ThemeToggle() {
  const { resolved, setPref } = useTheme();
  const { user, updateUser } = useAuth();
  const next = resolved === 'dark' ? 'light' : 'dark';
  const onClick = () => {
    setPref(next);
    if (user) updateUser({ theme: next }).catch(() => undefined);
  };
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={resolved === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
      title={resolved === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
      className="flex h-11 w-11 items-center justify-center rounded-full text-sand/90 transition hover:bg-sand/15 hover:text-sand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sand/40"
    >
      {resolved === 'dark' ? <IconSun size={21} /> : <IconMoon size={21} />}
    </button>
  );
}

function notificationIcon(kind: string) {
  if (kind === 'weekly') return <IconChart size={18} />;
  if (kind === 'streak') return <IconFlame size={18} />;
  if (kind === 'done') return <IconCheck size={18} />;
  return <IconBell size={18} />;
}

function NotificationBell() {
  const today = todayISO();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(READ_KEY) || '[]');
      return Array.isArray(parsed) ? (parsed as string[]) : [];
    } catch {
      return [];
    }
  });
  const resource = useResource(
    () => api.get<{ today: string; items: AppNotification[] }>(`/notifications?today=${today}`),
    [today]
  );
  const items = resource.data?.items ?? [];
  const unread = items.filter((item) => !readIds.includes(item.id)).length;
  const lastPath = useRef(location.pathname);

  useEffect(() => {
    setOpen(false);
    // После перехода (например, с экрана успешного чек-ина) обновляем список и счётчик непрочитанных
    if (lastPath.current !== location.pathname) {
      lastPath.current = location.pathname;
      resource.reload();
    }
  }, [location.pathname, resource.reload]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      resource.reload();
      const ids = items.map((item) => item.id);
      const merged = [...new Set([...readIds, ...ids])].slice(-60);
      setReadIds(merged);
      try {
        localStorage.setItem(READ_KEY, JSON.stringify(merged));
      } catch {
        /* ignore */
      }
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread ? `Уведомления, новых: ${unread}` : 'Уведомления'}
        aria-expanded={open}
        className="relative flex h-11 w-11 items-center justify-center rounded-full text-sand/90 transition hover:bg-sand/15 hover:text-sand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sand/40"
      >
        <IconBell size={21} />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-caption font-bold leading-none text-plum ring-2 ring-structure">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="animate-fade-up absolute right-0 top-12 z-50 w-[min(88vw,340px)] rounded-card border border-line/70 bg-surface p-4 text-ink shadow-lift">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-display text-h3 font-semibold text-brand">Уведомления</h3>
              <span className="text-caption text-soft">внутри приложения</span>
            </div>
            {resource.loading && !resource.data ? (
              <div className="space-y-2">
                <div className="h-16 animate-pulse rounded-2xl bg-surface2" />
                <div className="h-16 animate-pulse rounded-2xl bg-surface2" />
              </div>
            ) : resource.error && !resource.data ? (
              <div className="rounded-2xl bg-surface2 px-4 py-4 text-body-m text-soft">
                Не получилось загрузить уведомления. Попробуй чуть позже.
                <button type="button" onClick={resource.reload} className="ml-1 font-semibold text-brand-deep underline">
                  Обновить
                </button>
              </div>
            ) : items.length === 0 ? (
              <p className="rounded-2xl bg-surface2 px-4 py-4 text-body-m text-soft">Пока тихо. Здесь появятся мягкие напоминания.</p>
            ) : (
              <ul className="max-h-[60vh] space-y-2 overflow-y-auto pr-0.5">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={item.action}
                      onClick={() => setOpen(false)}
                      className={cn(
                        'flex items-start gap-3 rounded-2xl px-3 py-3 transition hover:brightness-[0.98] dark:hover:brightness-110',
                        item.kind === 'checkin' || item.kind === 'streak' ? 'bg-accent/15' : 'bg-surface2/80'
                      )}
                    >
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-brand-deep">
                        {notificationIcon(item.kind)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-body-m font-bold leading-snug text-ink">{item.title}</span>
                        <span className="mt-0.5 block text-caption text-soft">{item.text}</span>
                        <span className="mt-1.5 inline-block text-caption font-semibold text-brand-deep">{item.actionLabel} →</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-caption text-soft">
              Сюда приходят напоминания о чек-ине и итоги недели. Push-уведомления включаются в настройках.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

function TopBar() {
  return (
    <header className="sticky top-0 z-30 bg-structure text-on-structure shadow-soft">
      <div className="mx-auto flex h-16 max-w-[820px] items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center rounded-2xl bg-sand px-2.5 py-1.5 shadow-soft lg:hidden"
          aria-label="Moodly — на главную"
        >
          <Logo size={26} tone="primary" wordClassName="text-plum" />
        </Link>
        <span className="hidden text-body-m font-medium text-sand/90 lg:block">10 секунд заботы о себе</span>
        <div className="flex items-center gap-0.5">
          <ThemeToggle />
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}

function Sidebar() {
  const { user } = useAuth();
  const navClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center gap-3 rounded-2xl px-3.5 py-3 text-body-m font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sand/40',
      isActive ? 'bg-sand text-plum shadow-soft' : 'text-sand/90 hover:bg-sand/15 hover:text-sand'
    );
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col overflow-y-auto bg-structure px-5 py-6 text-on-structure shadow-soft lg:flex">
      <Link
        to="/"
        className="mb-8 inline-flex w-fit items-center gap-2 rounded-2xl bg-sand px-3 py-2 shadow-soft"
        aria-label="Moodly — на главную"
      >
        <Logo size={30} tone="primary" wordClassName="text-plum" />
      </Link>
      <nav className="flex flex-col gap-1.5" aria-label="Основная навигация">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
            <item.icon size={21} />
            {item.label}
          </NavLink>
        ))}
        <div className="my-3 h-px bg-sand/25" />
        <NavLink to="/settings" className={navClass}>
          <IconSliders size={21} />
          Настройки
        </NavLink>
        {user?.role === 'admin' && (
          <NavLink to="/admin" className={navClass}>
            <IconUsers size={21} />
            Справочник
          </NavLink>
        )}
      </nav>

      <div className="mt-auto space-y-4 pt-6">
        <CrisisLink onStructure />
        {user && (
          <Link
            to="/profile"
            className="flex items-center gap-3 rounded-2xl bg-sand/15 px-3 py-2.5 transition hover:bg-sand/25"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sand font-display text-body-m font-bold text-plum">
              {(user.name || user.email).slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-body-m font-semibold text-sand">{user.name || 'Без имени'}</span>
              <span className="block truncate text-caption text-sand/75">{user.email}</span>
            </span>
          </Link>
        )}
      </div>
    </aside>
  );
}

function BottomTab({ to, label, icon: Icon, end }: { to: string; label: string; icon: typeof IconHome; end: boolean }) {
  const { pathname } = useLocation();
  const active = end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className="flex min-w-[60px] flex-col items-center gap-0.5 rounded-xl py-1 text-caption font-semibold focus-visible:outline-none"
    >
      <span
        className={cn(
          'flex h-8 w-14 items-center justify-center rounded-full transition',
          active ? 'bg-sand text-plum shadow-soft' : 'text-sand/80'
        )}
      >
        <Icon size={21} />
      </span>
      <span className={active ? 'text-sand' : 'text-sand/75'}>{label}</span>
    </Link>
  );
}

function BottomNav() {
  const { pathname } = useLocation();
  const checkinActive = pathname === '/checkin';
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 lg:hidden" aria-label="Навигация">
      <div className="safe-bottom border-t border-sand/15 bg-structure text-on-structure shadow-lift">
        <div className="mx-auto flex max-w-xl items-end justify-around px-2 pb-1.5 pt-2">
          {NAV.slice(0, 2).map((item) => (
            <BottomTab key={item.to} {...item} />
          ))}
          <Link
            to="/checkin"
            aria-label="Чек-ин настроения"
            aria-current={checkinActive ? 'page' : undefined}
            className="flex min-w-[72px] flex-col items-center gap-1 focus-visible:outline-none"
          >
            <span
              className={cn(
                '-mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-plum shadow-lift ring-4 ring-structure transition active:scale-95',
                checkinActive && 'scale-105'
              )}
            >
              <IconPlus size={26} strokeWidth={2.2} />
            </span>
            <span className={cn('text-caption font-semibold', checkinActive ? 'text-sand' : 'text-sand/75')}>Чек-ин</span>
          </Link>
          {NAV.slice(2).map((item) => (
            <BottomTab key={item.to} {...item} />
          ))}
        </div>
      </div>
    </nav>
  );
}

export default function AppShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { online } = useAuth();
  return (
    <div className="min-h-dvh bg-bg">
      <OfflineBanner online={online} />
      <Sidebar />
      <div className="lg:pl-64">
        <TopBar />
        <main
          className={cn(
            'mx-auto w-full px-4 pb-32 pt-4 sm:px-6 lg:pb-12 lg:pt-8',
            wide ? 'max-w-[820px]' : 'max-w-[600px]'
          )}
        >
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
