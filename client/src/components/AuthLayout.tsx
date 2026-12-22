import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from './Logos';
import { CrisisLink } from './States';

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-bg px-4 py-6 sm:px-6">
      <header className="relative mx-auto flex w-full max-w-md items-center justify-between">
        <Logo size={34} />
        <Link
          to="/onboarding"
          className="rounded-full px-3 py-1.5 text-caption font-semibold text-brand-deep transition hover:bg-surface2 hover:text-ink"
        >
          О Moodly
        </Link>
      </header>
      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
        <div className="rounded-card border border-line/70 bg-surface p-6 shadow-lift sm:p-8">
          <h1 className="text-balance font-display text-h1 font-bold text-brand">{title}</h1>
          <p className="mt-2 text-body-m text-soft">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </main>
      <footer className="relative mx-auto w-full max-w-md pt-2">
        <CrisisLink center />
      </footer>
    </div>
  );
}
