'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KapiStage } from '@/components/kapi/KapiStage';
import { TactileButton } from '@/components/TactileButton';
import type { KapiPose } from '@/components/kapi/Kapi';
import { homeFor, useAuth } from '@/lib/auth';
import { PasswordField, passwordProblems } from '@/components/PasswordField';
import { BRAND } from '@/lib/brand';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { SUPABASE_ANON_KEY, SUPABASE_URL, TELEGRAM_BOT_ID, safeNext } from '@/lib/supabase/config';
import { BASE_PATH } from '@/lib/routes';
import { ONBOARDING_TOTAL } from '@/app/welcome/steps';

/**
 * Вход и регистрация с помощником Капи.
 * Порядок способов: 1) почта и пароль (классический вход; нет аккаунта — регистрация с паролем,
 * забыли — код из письма и новый пароль), 2) Google, 3) Telegram.
 * Без настроек Supabase — демо-режим (аккаунты в этом браузере).
 */
type Step = 'hello' | 'choose' | 'register' | 'confirm' | 'forgot' | 'reset';
const CODE_LEN = 6;
const RESEND_SEC = 60;

declare global {
  interface Window {
    Telegram?: { Login?: { auth: (opts: { bot_id: string; request_access?: 'write' | boolean; lang?: string }, cb: (data: Record<string, unknown> | false) => void) => void } };
  }
}

/** Скрипт окна входа Telegram подгружаем только по нажатию кнопки */
function loadTelegramScript(): Promise<void> {
  if (window.Telegram?.Login) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://telegram.org/js/telegram-widget.js?22';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('script'));
    document.head.appendChild(s);
  });
}

const INPUT = 'mt-1.5 h-13 w-full short:h-11 rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-teal';
const PRIMARY = 'btn-3d h-13 short:h-11 w-full rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50';
const LINK = 'h-10 rounded-full px-2 text-sm font-semibold text-teal-text underline-offset-4 hover:underline disabled:opacity-50';
/** Отметка «уже входил в этом браузере» — тогда сразу форма входа, без приветствия Капи */
const KNOWN_KEY = 'solnce-known-user';
const isKnown = () => {
  try {
    return localStorage.getItem(KNOWN_KEY) === '1';
  } catch {
    return false;
  }
};

export function LoginScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { configured, signedIn, profile, loading, demoSignIn, signInWithPassword, signUpWithPassword, verifyEmailCode, requestPasswordReset, resendSignupCode, setPassword } =
    useAuth();
  // вернувшийся (уже входил здесь) или пришёл с ошибкой — сразу форма входа
  const [step, setStep] = useState<Step>(() => (params.get('error') || (typeof window !== 'undefined' && isKnown()) ? 'choose' : 'hello'));
  const [known] = useState(() => typeof window !== 'undefined' && isKnown());
  const [agree, setAgree] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPw] = useState('');
  const [code, setCode] = useState<string[]>(Array(CODE_LEN).fill(''));
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState<null | 'google' | 'telegram' | 'login' | 'register' | 'verify' | 'send' | 'reset'>(null);
  const [error, setError] = useState<string | null>(params.get('error'));
  const [exists, setExists] = useState(false);
  // после смены пароля при восстановлении — не уводить со страницы, пока не сохранили новый
  const [resetting, setResetting] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  // служебные адреса Telegram (@telegram.invalid) для входа по почте не принимаем
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && !/\.invalid$/i.test(email.trim());
  const telegramReady = !configured || Boolean(TELEGRAM_BOT_ID);
  const fullCode = code.join('');

  // Уже вошли — сразу дальше (кроме середины восстановления пароля)
  useEffect(() => {
    if (loading || !signedIn || resetting) return;
    try {
      localStorage.setItem(KNOWN_KEY, '1');
    } catch {
      /* без хранилища — просто покажем приветствие в следующий раз */
    }
    router.replace(profile?.onboarded ? homeFor(profile.role, next) : `/welcome?next=${encodeURIComponent(next)}`);
  }, [loading, signedIn, profile?.onboarded, profile?.role, next, router, resetting]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const go = (s: Step) => {
    setError(null);
    setExists(false);
    setCode(Array(CODE_LEN).fill(''));
    setStep(s);
  };
  const goAfterLogin = () => router.replace(`/welcome?next=${encodeURIComponent(next)}`);

  /* ---------- 1. Почта и пароль ---------- */
  const login = async () => {
    if (!emailValid || !password || busy) return;
    setError(null);
    setBusy('login');
    const r = await signInWithPassword(email, password);
    setBusy(null);
    if (r.unconfirmed) {
      // почта не подтверждена — код отправлен заново
      setResendIn(RESEND_SEC);
      setStep('confirm');
      return setError(null);
    }
    if (r.error) return setError(r.error);
    // дальше переведёт useEffect, когда подгрузится профиль
  };

  const register = async () => {
    if (!emailValid || passwordProblems(password).length || !agree || busy) return;
    setError(null);
    setExists(false);
    setBusy('register');
    const r = await signUpWithPassword(email, password);
    setBusy(null);
    if (r.exists) {
      setExists(true);
      return setError('Аккаунт с этой почтой уже есть — войдите или восстановите пароль');
    }
    if (r.error) return setError(r.error);
    if (r.needsCode) {
      setCode(Array(CODE_LEN).fill(''));
      setResendIn(RESEND_SEC);
      setStep('confirm');
      return;
    }
    if (!configured) goAfterLogin();
  };

  const confirm = async (token: string) => {
    setError(null);
    setBusy('verify');
    const r = await verifyEmailCode(email, token, 'signup');
    setBusy(null);
    if (r.error) {
      setCode(Array(CODE_LEN).fill(''));
      refs.current[0]?.focus();
      return setError(r.error);
    }
    if (!configured) goAfterLogin();
  };

  const sendReset = async () => {
    if (!emailValid || busy) return;
    setError(null);
    setBusy('send');
    const r = await requestPasswordReset(email);
    setBusy(null);
    if (r.error) return setError(r.error);
    setCode(Array(CODE_LEN).fill(''));
    setPw('');
    setResendIn(RESEND_SEC);
    setStep('reset');
  };

  const saveNewPassword = async () => {
    if (fullCode.length !== CODE_LEN || passwordProblems(password).length || busy) return;
    setError(null);
    setBusy('reset');
    setResetting(true);
    const v = await verifyEmailCode(email, fullCode, 'recovery');
    if (v.error) {
      setBusy(null);
      setResetting(false);
      return setError(v.error);
    }
    const p = await setPassword(password);
    setBusy(null);
    setResetting(false);
    if (p.error) return setError(p.error);
    // вошли с новым паролем — useEffect уведёт дальше
  };

  const resend = async () => {
    setError(null);
    const r = step === 'reset' ? await requestPasswordReset(email) : await resendSignupCode(email);
    if (r.error) return setError(r.error);
    setResendIn(RESEND_SEC);
  };

  /* ---------- 2. Google ---------- */
  const google = async () => {
    if (!agree) return setError('Отметь согласие внизу — и можно входить');
    setError(null);
    setBusy('google');
    const sb = getSupabaseBrowser();
    if (!sb) {
      demoSignIn('google');
      return goAfterLogin();
    }
    const { error: e } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${BASE_PATH}/auth/callback/?next=${encodeURIComponent(next)}`, queryParams: { prompt: 'select_account' } },
    });
    if (e) {
      setBusy(null);
      setError('Не получилось открыть Google. Попробуем ещё раз?');
    }
  };

  /* ---------- 3. Telegram ---------- */
  const telegram = async () => {
    if (!agree) return setError('Отметь согласие внизу — и можно входить');
    setError(null);
    if (!configured) {
      demoSignIn('telegram');
      return goAfterLogin();
    }
    setBusy('telegram');
    try {
      await loadTelegramScript();
    } catch {
      setBusy(null);
      return setError('Не загрузился Telegram. Проверь интернет');
    }
    window.Telegram!.Login!.auth({ bot_id: TELEGRAM_BOT_ID, request_access: 'write', lang: 'ru' }, async (data) => {
      if (!data) {
        setBusy(null);
        return setError('Вход через Telegram отменён. Можно выбрать другой способ');
      }
      // подпись Telegram проверяет функция Supabase (telegram-login) и выдаёт одноразовый ключ входа
      const res = await fetch(`${SUPABASE_URL}/functions/v1/telegram-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        body: JSON.stringify(data),
      }).catch(() => null);
      const body = res ? await res.json().catch(() => ({})) : {};
      if (!res?.ok || !body.token_hash) {
        setBusy(null);
        return setError(body.error ?? 'Не получилось войти через Telegram');
      }
      const { error: otpError } = await getSupabaseBrowser()!.auth.verifyOtp({ token_hash: body.token_hash, type: 'email' });
      if (otpError) {
        setBusy(null);
        return setError('Не получилось войти через Telegram. Попробуйте ещё раз');
      }
      router.replace(`/welcome?next=${encodeURIComponent(next)}`);
    });
  };

  const setDigit = (i: number, v: string) => {
    const digits = v.replace(/\D/g, '');
    const nextCode = [...code];
    if (digits.length > 1) digits.slice(0, CODE_LEN - i).split('').forEach((d, k) => (nextCode[i + k] = d));
    else nextCode[i] = digits;
    setCode(nextCode);
    const firstEmpty = nextCode.findIndex((d) => !d);
    // при регистрации код проверяем сразу; при восстановлении — вместе с новым паролем
    if (firstEmpty === -1 && step === 'confirm') void confirm(nextCode.join(''));
    else if (digits) refs.current[Math.min(firstEmpty === -1 ? CODE_LEN - 1 : firstEmpty, CODE_LEN - 1)]?.focus();
  };

  // Реплика и поза Капи на каждом шаге; при ошибке Капи растерян и подсказывает, что делать
  const scene: Record<Step, { pose: KapiPose; say: ReactNode }> = {
    hello: {
      pose: 'welcome',
      say: `Привет! Я ${BRAND.assistant} 👋 Помогу найти или сдать жильё на Иссык-Куле, в горах и в городе. Регистрация — меньше минуты`,
    },
    choose: { pose: known ? 'happy' : 'phone', say: busy === 'login' ? 'Проверяю…' : known ? 'С возвращением! Входи' : 'Входи по почте и паролю — или через Google и Telegram' },
    register: { pose: 'pointing', say: busy === 'register' ? 'Создаю аккаунт…' : 'Придумай пароль — и аккаунт готов. Пришлю код, чтобы подтвердить почту' },
    confirm: { pose: 'running', say: busy === 'verify' ? 'Проверяю код…' : 'Уже бегу с письмом! Введи код — и почта подтверждена' },
    forgot: { pose: 'search', say: 'Не беда! Напиши почту — пришлю код, и придумаешь новый пароль' },
    reset: { pose: 'verify', say: busy === 'reset' ? 'Сохраняю…' : 'Введи код из письма и новый пароль' },
  };
  const { pose, say } = error ? { pose: 'empty' as KapiPose, say: error } : scene[step];
  const back =
    step === 'choose' ? (known ? undefined : () => go('hello')) : step === 'register' || step === 'forgot' ? () => go('choose') : step === 'confirm' ? () => go('register') : step === 'reset' ? () => go('forgot') : undefined;

  const codeInputs = (
    <div className="flex justify-center gap-2" aria-busy={busy === 'verify'}>
      {code.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={busy === 'verify'}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => e.key === 'Backspace' && !d && i > 0 && refs.current[i - 1]?.focus()}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Цифра ${i + 1} из ${CODE_LEN}`}
          autoFocus={i === 0}
          className="h-13 w-11 rounded-btn border border-line bg-white text-center text-2xl font-bold outline-none focus:border-teal disabled:opacity-60 short:h-11"
        />
      ))}
    </div>
  );
  const resendRow = (
    <div className="mt-3 text-center text-sm">
      {resendIn > 0 ? (
        <span className="text-ink/80">Отправить код ещё раз через 0:{String(resendIn).padStart(2, '0')}</span>
      ) : (
        <button type="button" onClick={resend} className={LINK}>
          Отправить код ещё раз
        </button>
      )}
    </div>
  );
  const consent = (
    <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs font-medium text-ink">
      <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-teal" />
      <span>
        Я принимаю{' '}
        <a href={`${BASE_PATH}/terms/`} target="_blank" rel="noopener" className="underline underline-offset-2">
          условия сервиса
        </a>{' '}
        и даю согласие на{' '}
        <a href={`${BASE_PATH}/privacy/`} target="_blank" rel="noopener" className="underline underline-offset-2">
          обработку персональных данных
        </a>
      </span>
    </label>
  );

  return (
    <KapiStage pose={pose} say={say} step={step === 'hello' ? 1 : 2} total={ONBOARDING_TOTAL} onBack={back} skipHref={next} showBrand={step === 'hello'} compact={known && step === 'choose'}>
      {!configured && step !== 'hello' && (
        <p className="mb-3 rounded-btn bg-sand-soft px-3 py-2 text-xs text-ink short:hidden">Демо-режим: аккаунты хранятся в этом браузере, письма не отправляются.</p>
      )}

      {step === 'hello' && (
        <div className="flex flex-col gap-3 short:gap-2">
          <TactileButton onClick={() => go('choose')} className="short:h-[50px]">
            Начнём
          </TactileButton>
          <p className="text-center text-xs text-ink/80">Уже есть аккаунт? Нажми «Начнём» и войди</p>
        </div>
      )}

      {step === 'choose' && (
        <div>
          {/* 1. Почта и пароль */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void login();
            }}
          >
            <label htmlFor="email" className="block text-sm font-semibold">
              Почта
            </label>
            <input id="email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" autoComplete="username" autoFocus={known} placeholder="name@mail.com" className={INPUT} />
            <div className="mt-3">
              <PasswordField id="password" value={password} onChange={setPw} mode="current" />
            </div>
            <button type="submit" disabled={!emailValid || !password || !!busy} className={`${PRIMARY} mt-4`}>
              {busy === 'login' ? 'Входим…' : 'Войти'}
            </button>
          </form>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2">
            <button type="button" onClick={() => go('forgot')} className={LINK}>
              Забыли пароль?
            </button>
            <button type="button" onClick={() => go('register')} className={LINK}>
              Нет аккаунта? Регистрация
            </button>
          </div>

          <div className="my-3 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-ink/60" aria-hidden="true">
            <span className="h-px flex-1 bg-ink/15" />
            или
            <span className="h-px flex-1 bg-ink/15" />
          </div>

          {/* 2. Google, 3. Telegram */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={!!busy}
              onClick={google}
              className="flex h-12 items-center justify-center gap-3 rounded-full border border-[#DADCE0] bg-white text-base font-semibold text-[#1F1F1F] shadow-sm transition hover:bg-[#F8F9FA] disabled:opacity-50 short:h-11"
            >
              <GoogleLogo />
              {busy === 'google' ? 'Открываем Google…' : 'Войти через Google'}
            </button>
            {telegramReady && (
              <button
                type="button"
                disabled={!!busy}
                onClick={telegram}
                className="flex h-12 items-center justify-center gap-3 rounded-full bg-[#229ED9] text-base font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50 short:h-11"
              >
                <TelegramLogo />
                {busy === 'telegram' ? 'Ждём подтверждения…' : 'Войти через Telegram'}
              </button>
            )}
          </div>
          {consent}
          <p className="mt-1 pl-6 text-[11px] text-ink/70">Нужно для регистрации и входа через Google и Telegram</p>
        </div>
      )}

      {step === 'register' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void register();
          }}
        >
          <label htmlFor="reg-email" className="block text-sm font-semibold">
            Почта
          </label>
          <input id="reg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" autoComplete="email" autoFocus placeholder="name@mail.com" className={INPUT} />
          <div className="mt-3">
            <PasswordField id="reg-password" value={password} onChange={setPw} mode="new" />
          </div>
          {consent}
          <button type="submit" disabled={!emailValid || passwordProblems(password).length > 0 || !agree || !!busy} className={`${PRIMARY} mt-4`}>
            {busy === 'register' ? 'Создаём…' : 'Зарегистрироваться'}
          </button>
          {exists ? (
            <div className="mt-2 flex flex-wrap justify-between">
              <button type="button" onClick={() => go('choose')} className={LINK}>
                Войти
              </button>
              <button type="button" onClick={() => go('forgot')} className={LINK}>
                Восстановить пароль
              </button>
            </div>
          ) : (
            <p className="mt-2 text-center text-sm">
              Уже есть аккаунт?{' '}
              <button type="button" onClick={() => go('choose')} className={LINK}>
                Войти
              </button>
            </p>
          )}
        </form>
      )}

      {step === 'confirm' && (
        <div>
          <p className="mb-3 text-center text-sm text-ink/80">
            Код отправлен на <b className="text-ink">{email.trim()}</b>. Введи его — или нажми кнопку в письме на этом устройстве. Нет письма — загляни в «Спам».
          </p>
          {codeInputs}
          {resendRow}
        </div>
      )}

      {step === 'forgot' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendReset();
          }}
        >
          <label htmlFor="forgot-email" className="block text-sm font-semibold">
            Почта
          </label>
          <input id="forgot-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" autoComplete="email" autoFocus placeholder="name@mail.com" className={INPUT} />
          <button type="submit" disabled={!emailValid || !!busy} className={`${PRIMARY} mt-4`}>
            {busy === 'send' ? 'Отправляем…' : 'Отправить код'}
          </button>
        </form>
      )}

      {step === 'reset' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void saveNewPassword();
          }}
        >
          <p className="mb-3 text-center text-sm text-ink/80">
            Если аккаунт с почтой <b className="text-ink">{email.trim()}</b> есть — мы отправили на неё код.
          </p>
          {codeInputs}
          {resendRow}
          <div className="mt-3">
            <PasswordField id="new-password" value={password} onChange={setPw} mode="new" />
          </div>
          <button type="submit" disabled={fullCode.length !== CODE_LEN || passwordProblems(password).length > 0 || !!busy} className={`${PRIMARY} mt-4`}>
            {busy === 'reset' ? 'Сохраняем…' : 'Сохранить пароль и войти'}
          </button>
        </form>
      )}
    </KapiStage>
  );
}

function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function TelegramLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
      <path d="M21.9 4.3 18.7 19.5c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.2 1.4 11.7c-1-.3-1-1 .2-1.5L20.5 3c.9-.3 1.6.2 1.4 1.3z" />
    </svg>
  );
}
