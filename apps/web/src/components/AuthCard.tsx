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
  title: string;
  subtitle?: ReactNode;
  error?: string | null;
  onBack?: () => void;
  homeHref?: string;
  children: ReactNode;
}) {
  return (
    // -mb-32: здесь нет нижнего меню, убираем отступ под него из общего макета
    <div className="relative -mb-32 min-h-[100dvh] overflow-hidden md:mb-0">
      <Image src={asset('/login-bg.jpg')} alt="" fill priority sizes="100vw" className="object-cover object-[50%_55%]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(250,247,242,0.94)_0%,rgba(250,247,242,0.8)_40%,rgba(250,247,242,0.35)_70%,rgba(10,47,53,0.2)_100%)]" />

      <div className="relative mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 pb-8 pt-4 short:pb-4 short:pt-2">
        <div className="flex h-11 items-center">
          {onBack && (
            <button type="button" onClick={onBack} aria-label="Назад" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/80 backdrop-blur">
              <Icon name="back" size={20} />
            </button>
          )}
        </div>

        <Link href={homeHref} aria-label={`${BRAND.name} — на главную`} className="-mt-6 flex flex-col items-center self-center text-center short:-mt-8">
          <span className="short:hidden">
            <LogoMark size={88} />
          </span>
          <span className="hidden short:block">
            <LogoMark size={56} />
          </span>
          <span className="mt-2 font-display text-[34px] font-bold leading-none tracking-tight text-ink short:text-[26px]">{BRAND.name}</span>
          <span className="mt-2 text-xs font-bold tracking-[0.25em] text-teal-text">{BRAND.tagline}</span>
        </Link>

        <div className="mt-8 short:mt-4">
          <h1 className="font-display text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink/80">{subtitle}</p>}
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-btn bg-coral-soft px-4 py-3 text-sm font-semibold text-coral-text">
            {error}
          </p>
        )}

        <div className="mt-4 rounded-sheet border border-white/50 bg-white/60 p-5 shadow-soft backdrop-blur-md short:mt-3 short:p-4">{children}</div>
      </div>
    </div>
  );
}
