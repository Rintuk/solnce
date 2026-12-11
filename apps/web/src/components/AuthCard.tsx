'use client';

import type { ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { LogoIntroMark, LogoIntroTagline, LogoIntroWord } from '@/components/LogoIntro';
import { LakeHero } from '@/components/promo/LakeHero';
import { useDayPhase } from '@/lib/dayPhase';
import { SEASON_CODE, newYearNow, seasonNow } from '@/lib/season';
import './auth-bg.css';
import { BRAND } from '@/lib/brand';
import { useAppReady } from '@/lib/store';

/**
 * Обычная страница входа и регистрации — без Капи (помощник появляется только после регистрации,
 * на шагах «Добро пожаловать»). Фон — живое озеро из промо «Лето» (WebGL): рассвет, ночью — звёзды и огни посёлков,
 * крупный логотип, заголовок, ошибка и форма в карточке.
 */
export function AuthCard({
  title,
  subtitle,
  error,
  onBack,
  children,
}: {
  /** Без заголовка — на главном экране входа (и так понятно) */
  title?: string;
  subtitle?: ReactNode;
  error?: string | null;
  onBack?: () => void;
  children: ReactNode;
}) {
  // живой фон — только после загрузки данных приложения (иначе он пропадает при перемонтировании и появляется снова)
  const appReady = useAppReady();
  const dayPhase = useDayPhase();
  const phase = appReady ? dayPhase : null;
  const night = phase === 'night';
  // время года — по календарю Бишкека (lib/season.ts); считаем в браузере, как и время суток
  const season = phase ? seasonNow() : 'summer';
  const tree = phase ? season === 'winter' && newYearNow() : false;
  return (
    // -mb-32: здесь нет нижнего меню, убираем отступ под него из общего макета
    <div className={`relative -mb-32 min-h-[100dvh] overflow-hidden bg-cream md:mb-0 ${phase ? 'auth-scene' : ''} ${night ? 'auth-night' : ''} ${phase ? `auth-${season}` : ''}`}>
      {phase && (
        <div className="auth-lake">
          <LakeHero
            key={`${night ? 'n' : 'd'}-${season}`}
            night={night}
            villages={night ? [0.14, 0.33, 0.68, 0.86] : []}
            reflect={null}
            season={SEASON_CODE[season]}
            tree={tree}
          />
        </div>
      )}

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

        <div className="mt-auto flex flex-col items-center self-center pt-4 text-center md:mt-[8vh] md:pt-0"
        >
          {/* одна копия знака: на низком экране — меньше (две копии на телефоне рисовались дважды) */}
          <LogoIntroMark size={128} className="short:h-[87px] short:w-[84px]" />
          <LogoIntroWord className="mt-2 text-[52px] leading-none short:mt-1 short:text-[40px]" />
          <LogoIntroTagline className="mt-2 text-[15px] font-medium leading-snug text-ink/80 short:text-[13px]">
            {BRAND.taglineLines.map((l) => (<span key={l} className="block">{l}</span>))}
          </LogoIntroTagline>
        </div>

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
            className={`${title || error ? 'mt-4 short:mt-3' : ''} auth-glass stay-light rounded-sheet p-5 short:p-4`}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
