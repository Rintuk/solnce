import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';

/**
 * Обычная страница входа и регистрации — без Капи (помощник появляется только после регистрации,
 * на шагах «Добро пожаловать»). Логотип, заголовок, ошибка и форма в карточке.
 */
export function AuthCard({
  title,
  subtitle,
  error,
  onBack,
  homeHref = '/',
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  error?: string | null;
  onBack?: () => void;
  homeHref?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-[100dvh] bg-cream">
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 pb-8 pt-4">
        <div className="flex h-12 items-center justify-between">
          {onBack ? (
            <button type="button" onClick={onBack} aria-label="Назад" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white">
              <Icon name="back" size={20} />
            </button>
          ) : (
            <span className="w-11" />
          )}
          <Link href={homeHref} aria-label="На главную">
            <Logo compact />
          </Link>
          <span className="w-11" />
        </div>

        <div className="mt-6 short:mt-3">
          <h1 className="font-display text-3xl font-bold short:text-2xl">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-ink/80">{subtitle}</p>}
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-btn bg-coral-soft px-4 py-3 text-sm font-semibold text-coral-text">
            {error}
          </p>
        )}

        <div className="mt-5 rounded-sheet bg-white p-5 shadow-soft short:mt-3 short:p-4">{children}</div>
      </div>
    </div>
  );
}
