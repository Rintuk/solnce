'use client';

import { useEffect, useState } from 'react';
import { isIos, isStandalone, promptInstall, useInstallPrompt } from '@/lib/pwa';
import { Icon } from './Icon';
import { BRAND } from '@/lib/brand';
import { asset } from '@/lib/routes';

const HIDE_KEY = 'solnce_install_hidden';

/**
 * Карточка «Установить приложение» (по образцу Манзи).
 * Android / Chrome — одна кнопка. iPhone — в Safari нет кнопки установки, поэтому шаги.
 * Уже открыто как приложение — в профиле отметка, на главной ничего.
 */
type Env = { standalone: boolean; ios: boolean; hidden: boolean };
let knownEnv: Env | null = null;

export function InstallApp({ inSettings = false }: { inSettings?: boolean }) {
  const prompt = useInstallPrompt();
  // Режим и платформа известны только в браузере — до этого ничего не показываем (без мигания)
  // при повторном показе (смена валюты перерисовывает страницу) — сразу из памяти, без пропадания блока
  const [env, setEnv] = useState<Env | null>(() => knownEnv);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let hidden = false;
    try {
      hidden = localStorage.getItem(HIDE_KEY) === '1';
    } catch {
      /* хранилище недоступно */
    }
    knownEnv = { standalone: isStandalone(), ios: isIos(), hidden };
    setEnv(knownEnv);
  }, []);

  if (!env) return null;

  if (env.standalone) {
    return inSettings ? (
      <Card inSettings>
        <strong className="block">Приложение «{BRAND.name}»</strong>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-teal-text">
          <Icon name="check" size={16} /> Установлено — вы сейчас в нём.
        </p>
      </Card>
    ) : null;
  }
  if (env.hidden && !inSettings) return null;

  const hide = () => {
    if (knownEnv) knownEnv = { ...knownEnv, hidden: true };
    setEnv((e) => (e ? { ...e, hidden: true } : e));
    try {
      localStorage.setItem(HIDE_KEY, '1');
    } catch {
      /* игнорируем */
    }
  };

  return (
    <Card inSettings={inSettings} onClose={inSettings ? undefined : hide}>
      <strong className="flex items-center gap-1.5">
        <Icon name="smartphone" size={16} className="text-teal-text" /> Приложение на телефон
      </strong>
      {done ? (
        <p className="mt-1 flex items-center gap-1.5 text-sm text-teal-text">
          <Icon name="check" size={16} /> Готово! Значок «{BRAND.name}» появился на экране телефона.
        </p>
      ) : env.ios ? (
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          <li>
            Откройте сайт в <b>Safari</b>.
          </li>
          <li>
            Нажмите <Icon name="share" size={15} className="inline align-[-2px]" aria-label="Поделиться" /> «Поделиться» внизу экрана.
          </li>
          <li>
            Выберите <b>«На экран „Домой“»</b> и нажмите «Добавить».
          </li>
        </ol>
      ) : prompt ? (
        <>
          <p className="mt-0.5 text-sm text-ink/80 md:mt-1">Поиск и чат с хозяином в одно касание.</p>
          <button
            type="button"
            onClick={async () => setDone(await promptInstall())}
            className="btn-3d-teal mt-2 flex h-10 items-center gap-2 whitespace-nowrap rounded-full bg-teal-text px-4 text-sm font-semibold text-white hover:brightness-110 md:mt-3 md:h-11 md:px-5"
          >
            <Icon name="download" size={18} /> Установить
          </button>
        </>
      ) : (
        <p className="mt-1 text-sm text-ink/80">
          Откройте сайт в <b>Chrome</b>, нажмите меню <b>⋮</b> вверху справа → «Установить приложение» или «Добавить на главный экран».
        </p>
      )}
    </Card>
  );
}

function Card({ children, inSettings, onClose }: { children: React.ReactNode; inSettings?: boolean; onClose?: () => void }) {
  return (
    <div className={`relative flex gap-3 rounded-card bg-white p-3 pr-11 shadow-soft md:gap-4 md:p-4 md:pr-12 ${inSettings ? '' : 'border border-teal/30'}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset('/icons/icon-192.png')} alt="" width={52} height={52} className="h-11 w-11 shrink-0 rounded-[12px] md:h-13 md:w-13 md:rounded-[14px]" />
      <div className="min-w-0 flex-1">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Скрыть" className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-cream">
          <Icon name="close" size={18} />
        </button>
      )}
    </div>
  );
}
