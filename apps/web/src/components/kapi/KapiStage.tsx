'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { BRAND } from '@/lib/brand';
import { LogoMark, Wordmark } from '@/components/Logo';
import { Kapi, type KapiPose } from './Kapi';
import { asset } from '@/lib/routes';

/**
 * Сцена пошаговой регистрации: Капи с репликой в облачке и карточка с одним действием.
 * Один вопрос на экран — так регистрация воспринимается как короткий разговор.
 */
export function KapiStage({
  pose,
  say,
  step,
  total,
  onBack,
  skipHref,
  showBrand = false,
  compact = false,
  children,
}: {
  pose: KapiPose;
  say: ReactNode;
  /** Номер шага с 1 */
  step: number;
  total: number;
  onBack?: () => void;
  skipHref?: string;
  /** Крупный логотип и название (первый экран) */
  showBrand?: boolean;
  /** Маленький Капи и без шагов — для вернувшихся: форма входа видна сразу */
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    // -mb-32: здесь нет нижнего меню, убираем отступ под него из общего макета
    <div className="stay-light relative -mb-32 min-h-[100dvh] overflow-hidden md:mb-0">
      <Image src={asset('/login-bg.jpg')} alt="" fill priority sizes="100vw" className="object-cover object-[50%_55%]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(250,247,242,0.94)_0%,rgba(250,247,242,0.8)_40%,rgba(250,247,242,0.35)_70%,rgba(10,47,53,0.2)_100%)]" />

      <div className="relative mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 pb-6 pt-4 short:pb-3 short:pt-2">
        {/* Верхняя панель: назад · прогресс · пропустить */}
        <div className="flex h-11 items-center gap-3">
          {onBack ? (
            <button type="button" onClick={onBack} aria-label="Назад" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/80 backdrop-blur">
              <Icon name="back" size={20} />
            </button>
          ) : (
            <span className="w-11 shrink-0" />
          )}
          <div className={`flex flex-1 justify-center gap-1.5 ${compact ? 'invisible' : ''}`} role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step} aria-label={`Шаг ${step} из ${total}`}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i < step ? 'w-6 bg-teal' : 'w-1.5 bg-ink/20'}`} />
            ))}
          </div>
          {skipHref ? (
            <Link href={skipHref} className="flex h-11 shrink-0 items-center rounded-full bg-white/80 px-4 text-sm font-semibold backdrop-blur">
              Пропустить
            </Link>
          ) : (
            <span className="w-11 shrink-0" />
          )}
        </div>

        {showBrand && (
          <div className="mt-6 flex flex-col items-center text-center short:mt-2">
            <span className="short:hidden"><LogoMark size={88} /></span>
            <span className="hidden short:block"><LogoMark size={56} /></span>
            <h1 className="mt-1"><Wordmark className="text-[40px] leading-none short:text-[30px]" /></h1>
            <p className="mt-1.5 text-[13px] font-medium leading-snug text-ink/80">{BRAND.taglineLines.map((l) => (<span key={l} className="block">{l}</span>))}</p>
          </div>
        )}

        {/* Капи и облачко */}
        <div className="mt-4 flex flex-1 flex-col items-center justify-end short:mt-1">
          <div key={`say-${step}-${pose}`} className="bubble-in relative mb-3 max-w-[22rem] rounded-[22px] border border-white/70 bg-white px-5 py-3.5 text-center text-[17px] short:mb-2 short:px-4 short:py-2 short:text-[15px] font-medium leading-snug shadow-soft">
            <span className="mb-0.5 block text-[11px] font-bold tracking-[0.15em] text-teal-text">{BRAND.assistant.toUpperCase()}</span>
            <span aria-live="polite">{say}</span>
            <span aria-hidden="true" className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b border-r border-white/70 bg-white" />
          </div>
          <div key={`pose-${pose}`} className="kapi-in">
            {/* на невысоких экранах Капи меньше, чтобы облачко и кнопки помещались без прокрутки */}
            <Kapi
              pose={pose}
              height={190}
              priority
              className={compact ? 'h-[90px] w-auto short:h-[64px]' : 'h-[190px] w-auto [@media(max-height:820px)]:h-[150px] short:h-[96px] [@media(max-height:600px)]:h-[72px]'}
            />
          </div>
        </div>

        {/* Действие шага */}
        <div className="mt-3 rounded-sheet border border-white/50 bg-white/55 p-5 shadow-soft backdrop-blur-md short:mt-2 short:p-4">{children}</div>
      </div>
    </div>
  );
}
