'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { useAuth } from '@/lib/auth';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { SUPABASE_URL } from '@/lib/supabase/config';

/**
 * Подтверждение номера через Telegram (миграция 039, функция telegram-bot).
 * Без подтверждённого номера нельзя писать хозяевам, бронировать и публиковать объявления —
 * так мошенник не заведёт десяток аккаунтов на чужие номера.
 */

/** Ключ живёт 30 минут на сервере — берём новый чуть раньше */
const KEY_REFRESH_MS = 25 * 60 * 1000;

export const isPhoneVerified = (p: { phone_verified_at?: string | null } | null | undefined) => Boolean(p?.phone_verified_at);

function TelegramLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
      <path d="M21.9 4.3 18.7 19.5c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.2 1.4 11.7c-1-.3-1-1 .2-1.5L20.5 3c.9-.3 1.6.2 1.4 1.3z" />
    </svg>
  );
}

function WhatsAppLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
    </svg>
  );
}

/** Карточка подтверждения номера. onDone — номер подтверждён (в том числе если уже был) */
export function PhoneVerify({ onDone, intro }: { onDone?: () => void; intro?: ReactNode }) {
  const { configured, profile, reloadProfile, demoVerifyPhone } = useAuth();
  const verified = isPhoneVerified(profile);
  const [link, setLink] = useState<string | null>(null);
  const [linkError, setLinkError] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const doneRef = useRef(false);

  const newLink = useCallback(async () => {
    const sb = getSupabaseBrowser();
    if (!sb) return;
    setLinkError(false);
    const { data, error } = await sb.rpc('phone_verify_start');
    if (error || typeof data !== 'string') {
      setLinkError(true);
      return;
    }
    setLink(`${SUPABASE_URL}/functions/v1/telegram-bot?go=${data}`);
  }, []);

  // ключ готовим заранее — кнопка остаётся обычной ссылкой (браузер не блокирует переход)
  useEffect(() => {
    if (!configured || verified) return;
    void newLink();
    const t = setInterval(() => void newLink(), KEY_REFRESH_MS);
    return () => clearInterval(t);
  }, [configured, verified, newLink]);

  // пока человек в боте — проверяем профиль; при возврате на вкладку — сразу
  useEffect(() => {
    if (!waiting || verified) return;
    const check = () => void reloadProfile();
    const t = setInterval(check, 3000);
    const onVis = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', check);
    };
  }, [waiting, verified, reloadProfile]);

  useEffect(() => {
    if (verified && !doneRef.current) {
      doneRef.current = true;
      onDone?.();
    }
  }, [verified, onDone]);

  if (verified)
    return (
      <p className="flex items-center gap-2 rounded-btn bg-teal-soft px-4 py-3 font-semibold text-teal-text">
        <Icon name="check" size={18} /> Номер {profile?.phone} подтверждён
      </p>
    );

  return (
    <div>
      {intro}
      <div className="flex flex-col gap-2.5">
        {configured ? (
          <a
            href={link ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={!link}
            onClick={(e) => {
              if (!link) return e.preventDefault();
              setWaiting(true);
            }}
            className={`flex h-12 items-center justify-center gap-3 rounded-full bg-[#229ED9] text-base font-semibold text-[#fff] shadow-sm transition hover:brightness-105 ${link ? '' : 'pointer-events-none opacity-60'}`}
          >
            <TelegramLogo />
            {link ? 'Подтвердить через Telegram' : 'Готовим ссылку…'}
          </a>
        ) : (
          <button
            type="button"
            onClick={() => demoVerifyPhone('+996555000000')}
            className="flex h-12 items-center justify-center gap-3 rounded-full bg-[#229ED9] text-base font-semibold text-[#fff] shadow-sm transition hover:brightness-105"
          >
            <TelegramLogo /> Демо: подтвердить номер
          </button>
        )}
        <button type="button" disabled className="flex h-12 items-center justify-center gap-3 rounded-full border border-line text-base font-semibold text-muted">
          <WhatsAppLogo /> WhatsApp — скоро
        </button>
      </div>
      {linkError && (
        <p className="mt-2 text-sm text-coral-text">
          Не удалось подготовить ссылку.{' '}
          <button type="button" onClick={() => void newLink()} className="font-semibold underline">
            Попробовать ещё раз
          </button>
        </p>
      )}
      {waiting ? (
        <p className="mt-3 text-center text-sm text-muted">
          В Telegram нажмите <b>«📱 Поделиться номером»</b>. Как только бот ответит «Готово» — эта страница обновится сама.
        </p>
      ) : (
        <p className="mt-3 text-center text-xs text-muted">Telegram передаст номер, привязанный к вашему аккаунту. Другим пользователям номер не показывается.</p>
      )}
    </div>
  );
}

/**
 * Проверка перед действием: guard(() => отправить()) — если номер подтверждён, действие выполняется сразу,
 * иначе открывается окно подтверждения, а после подтверждения действие выполняется само.
 */
export function usePhoneGate(reason: string) {
  const { profile } = useAuth();
  const verified = isPhoneVerified(profile);
  const [open, setOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  // свежее значение для отложенного действия: оно вызывается из старого замыкания
  const verifiedRef = useRef(verified);
  verifiedRef.current = verified;

  const guard = (action: () => void) => {
    if (verifiedRef.current) return action();
    pending.current = action;
    setOpen(true);
  };

  const dialog = open ? (
    <PhoneDialog
      reason={reason}
      onClose={() => {
        pending.current = null;
        setOpen(false);
      }}
      onDone={() => {
        setOpen(false);
        const a = pending.current;
        pending.current = null;
        a?.();
      }}
    />
  ) : null;

  return { verified, guard, dialog };
}

function PhoneDialog({ reason, onClose, onDone }: { reason: string; onClose: () => void; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    box.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[rgba(10,15,30,0.55)] p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="phone-dialog-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[28px] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl outline-none sm:rounded-[28px]"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="phone-dialog-title" className="flex items-center gap-2 text-lg font-bold">
            <Icon name="shield" size={20} className="text-teal-text" /> Подтвердите номер
          </h2>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="-mr-1 -mt-1 flex h-10 w-10 items-center justify-center rounded-full hover:bg-cream">
            <Icon name="close" size={18} />
          </button>
        </div>
        <p className="mb-4 mt-1.5 text-sm text-ink/80">
          {reason} Это защищает гостей и хозяев от мошенников: за каждым аккаунтом — настоящий номер. Нужно один раз, займёт полминуты.
        </p>
        <PhoneVerify onDone={onDone} />
      </div>
    </div>
  );
}
