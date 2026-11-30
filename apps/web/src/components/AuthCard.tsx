import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { LogoMark } from '@/components/Logo';
import { BRAND } from '@/lib/brand';
import { asset } from '@/lib/routes';

/**
 * Обычная страница входа и регистрации — без Капи (помощник появляется только после регистрации,
 * на шагах «Добро пожаловать»). Фон с морем, крупный логотип, заголовок, ошибка и форма в карточке.
 */
export function AuthCard({
  title,
  subtitle,
  error,
  onBack,
  homeHref = '/',
  children,
}: {
  /** Без заголовка — на главном экране входа (и так понятно) */
  title?: string;
  subtitle?: ReactNode;
  error?: string | null;
  onBack?: () => void;
  homeHref?: string;
  children: ReactNode;
}) {
  return (
    // -mb-32: здесь нет нижнего меню, убираем отступ под него из общего макета
    <div className="relative -mb-32 min-h-[100dvh] overflow-hidden md:mb-0">
      <Image
        src={asset('/login-bg.jpg')}
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-[50%_55%]"
      />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(250,247,242,0.94)_0%,rgba(250,247,242,0.8)_40%,rgba(250,247,242,0.35)_70%,rgba(10,47,53,0.2)_100%)]" />

      <div className="relative mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 pb-5 pt-4 short:pb-3 short:pt-2">
        <div className="flex h-11 items-center">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Назад"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/80 backdrop-blur"
            >
              <Icon name="back" size={20} />
            </button>
          )}
        </div>

        <Link
          href={homeHref}
          aria-label={`${BRAND.name} — на главную`}
          className="-mt-6 flex flex-col items-center self-center text-center short:-mt-8"
        >
          <span className="short:hidden">
            <LogoMark size={128} />
          </span>
          <span className="hidden short:block">
            <LogoMark size={84} />
          </span>
          <span className="mt-3 font-display text-[44px] font-bold leading-none tracking-tight text-ink short:mt-2 short:text-[34px]">
            {BRAND.name}
          </span>
          <span className="mt-2.5 text-sm font-bold tracking-[0.25em] text-teal-text short:text-xs">
            {BRAND.tagline}
          </span>
        </Link>

        {/* на телефоне блок входа прижат к низу экрана, на компьютере — под логотипом */}
        <div className="mt-auto pt-6 md:mt-10 md:pt-0">
          {title && (
            <div>
              <h1 className="font-display text-2xl font-bold">{title}</h1>
              {subtitle && (
                <p className="mt-1 text-sm text-ink/80">{subtitle}</p>
              )}
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-btn bg-coral-soft px-4 py-3 text-sm font-semibold text-coral-text"
            >
              {error}
            </p>
          )}

          <div
            className={`${title || error ? 'mt-4 short:mt-3' : ''} rounded-sheet border border-white/50 bg-white/60 p-5 shadow-soft backdrop-blur-md short:p-4`}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
