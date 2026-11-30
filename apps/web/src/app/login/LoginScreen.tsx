'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KapiStage } from '@/components/kapi/KapiStage';
import { TactileButton } from '@/components/TactileButton';
import type { KapiPose } from '@/components/kapi/Kapi';
import { homeFor, useAuth } from '@/lib/auth';
import { PasswordField } from '@/components/PasswordField';
import { BRAND } from '@/lib/brand';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { SUPABASE_ANON_KEY, SUPABASE_URL, TELEGRAM_BOT_ID, safeNext } from '@/lib/supabase/config';
import { BASE_PATH } from '@/lib/routes';
import { ONBOARDING_TOTAL } from '@/app/welcome/steps';

/**
 * Вход и регистрация с помощником Капи — шаги 1–2 из ONBOARDING_TOTAL.
 * Без пароля и SMS: Google, Telegram или код на почту. Первый вход создаёт аккаунт,
 * дальше /welcome (имя, роль, где отдыхать). Без настроек Supabase — демо-режим.
 */
type Step = 'hello' | 'choose' | 'email' | 'code' | 'password';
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

export function LoginScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { configured, signedIn, profile, loading, demoSignIn, signInWithPassword } = useAuth();
  const [step, setStep] = useState<Step>(params.get('error') ? 'choose' : 'hello');
  const [agree, setAgree] = useState(false);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState<string[]>(Array(CODE_LEN).fill(''));
  const [password, setPassword] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState<null | 'google' | 'telegram' | 'send' | 'verify' | 'password'>(null);
  const [error, setError] = useState<string | null>(params.get('error'));
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  // служебные адреса Telegram (@telegram.invalid) для входа по почте не принимаем
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && !/\.invalid$/i.test(email.trim());
  const telegramReady = !configured || Boolean(TELEGRAM_BOT_ID);

  // Уже вошли — сразу дальше
  useEffect(() => {
    if (loading || !signedIn) return;
    router.replace(profile?.onboarded ? homeFor(profile.role, next) : `/welcome?next=${encodeURIComponent(next)}`);
  }, [loading, signedIn, profile?.onboarded, profile?.role, next, router]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const go = (s: Step) => {
    setError(null);
    setStep(s);
  };
  const goAfterLogin = () => router.replace(`/welcome?next=${encodeURIComponent(next)}`);

  const google = async () => {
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
    // при успехе браузер уходит на страницу Google
  };

  const telegram = async () => {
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

  const sendCode = async () => {
    setError(null);
    const sb = getSupabaseBrowser();
    if (sb) {
      setBusy('send');
      // в письме — код и/или ссылка (зависит от шаблона письма); ссылка вернёт на этот же сайт
      const { error: e } = await sb.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}${BASE_PATH}/auth/callback/?next=${encodeURIComponent(next)}` },
      });
      setBusy(null);
      if (e) return setError(e.status === 429 ? 'Слишком много попыток. Давай подождём минутку' : 'Не получилось отправить код. Проверь адрес почты');
    }
    setCode(Array(CODE_LEN).fill(''));
    setResendIn(RESEND_SEC);
    setStep('code');
  };

  const verify = async (token: string) => {
    setError(null);
    const sb = getSupabaseBrowser();
    if (!sb) {
      demoSignIn('email', email.trim());
      return goAfterLogin();
    }
    setBusy('verify');
    const { error: e } = await sb.auth.verifyOtp({ email: email.trim(), token, type: 'email' });
    setBusy(null);
    if (e) {
      setCode(Array(CODE_LEN).fill(''));
      refs.current[0]?.focus();
      return setError('Код не подошёл или устарел. Проверь письмо или попроси новый');
    }
    // useEffect выше переведёт дальше, когда подгрузится профиль
  };

  const loginWithPassword = async () => {
    if (!password || busy) return;
    setError(null);
    setBusy('password');
    const { error: e } = await signInWithPassword(email, password);
    setBusy(null);
    if (e) {
      setPassword('');
      return setError(e);
    }
    // useEffect выше переведёт дальше, когда подгрузится профиль
  };

  const setDigit = (i: number, v: string) => {
    const digits = v.replace(/\D/g, '');
    const nextCode = [...code];
    if (digits.length > 1) digits.slice(0, CODE_LEN - i).split('').forEach((d, k) => (nextCode[i + k] = d));
    else nextCode[i] = digits;
    setCode(nextCode);
    const firstEmpty = nextCode.findIndex((d) => !d);
    if (firstEmpty === -1) void verify(nextCode.join(''));
    else if (digits) refs.current[Math.min(firstEmpty, CODE_LEN - 1)]?.focus();
  };

  // Реплика и поза Капи на каждом шаге; при ошибке Капи растерян и подсказывает, что делать
  const scene: Record<Step, { pose: KapiPose; say: ReactNode }> = {
    hello: {
      pose: 'welcome',
      say: `Привет! Я ${BRAND.assistant} 👋 Помогу найти или сдать жильё на Иссык-Куле, в горах и в городе. Регистрация — меньше минуты`,
    },
    choose: { pose: 'phone', say: 'Как тебе удобнее войти? Пароль придумывать не нужно' },
    email: { pose: 'pointing', say: 'Напиши свою почту — пришлю код из 6 цифр' },
    code: { pose: 'running', say: busy === 'verify' ? 'Проверяю код…' : 'Уже бегу с письмом! Введи код — и мы почти на месте' },
    password: { pose: 'verify', say: busy === 'password' ? 'Проверяю…' : 'С возвращением! Введи свой пароль' },
  };
  const { pose, say } = error ? { pose: 'empty' as KapiPose, say: error } : scene[step];
  const back = step === 'choose' ? () => go('hello') : step === 'email' ? () => go('choose') : step === 'code' || step === 'password' ? () => go('email') : undefined;
  const disabled = !agree || !!busy;

  return (
    <KapiStage pose={pose} say={say} step={step === 'hello' ? 1 : 2} total={step === 'email' || step === 'code' || step === 'password' ? ONBOARDING_TOTAL + 1 : ONBOARDING_TOTAL} onBack={back} skipHref={next} showBrand={step === 'hello'}>
      {!configured && step !== 'hello' && (
        <p className="mb-3 rounded-btn bg-sand-soft px-3 py-2 text-xs text-ink short:hidden">Демо-режим: вход имитируется. Настоящий вход заработает после подключения Supabase.</p>
      )}

      {step === 'hello' && (
        <div className="flex flex-col gap-3 short:gap-2">
          <TactileButton onClick={() => go('choose')} className="short:h-[50px]">
            Начнём
          </TactileButton>
          <p className="text-center text-xs text-ink/80">Уже есть аккаунт? Нажми «Начнём» и войди тем же способом</p>
        </div>
      )}

      {step === 'choose' && (
        <div className="flex flex-col gap-3 short:gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={google}
            className="flex h-13 short:h-11 items-center justify-center gap-3 rounded-full border border-[#DADCE0] bg-white py-3 text-base font-semibold text-[#1F1F1F] shadow-sm transition hover:bg-[#F8F9FA] disabled:opacity-50"
          >
            <GoogleLogo />
            {busy === 'google' ? 'Открываем Google…' : 'Войти через Google'}
          </button>

          {telegramReady && (
            <button
              type="button"
              disabled={disabled}
              onClick={telegram}
              className="flex h-13 short:h-11 items-center justify-center gap-3 rounded-full bg-[#229ED9] py-3 text-base font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
            >
              <TelegramLogo />
              {busy === 'telegram' ? 'Ждём подтверждения…' : 'Войти через Telegram'}
            </button>
          )}

          <button
            type="button"
            disabled={disabled}
            onClick={() => go('email')}
            className="flex h-13 short:h-11 items-center justify-center gap-3 rounded-full border border-line bg-white py-3 text-base font-semibold text-ink shadow-sm transition hover:border-ink disabled:opacity-50"
          >
            <MailIcon />
            Войти по почте
          </button>

          <label className="flex cursor-pointer mt-1 items-start gap-2 text-xs font-medium text-ink">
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
              {!agree && <span className="block font-semibold text-coral-text">Отметьте, чтобы продолжить</span>}
            </span>
          </label>
        </div>
      )}

      {step === 'email' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (emailValid && !busy) void sendCode();
          }}
        >
          <label htmlFor="email" className="block font-semibold">
            Почта
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            inputMode="email"
            autoComplete="email"
            autoFocus
            placeholder="name@mail.com"
            className="mt-2 h-14 w-full short:h-12 rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-teal"
          />
          <button type="submit" disabled={!emailValid || !!busy} className="btn-3d mt-4 h-13 short:h-11 w-full rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50">
            {busy === 'send' ? 'Отправляем…' : 'Получить код'}
          </button>
          <button
            type="button"
            disabled={!emailValid || !!busy}
            onClick={() => go('password')}
            className="mt-2 h-11 w-full rounded-full text-sm font-semibold text-teal-text transition hover:bg-white/60 disabled:opacity-50"
          >
            У меня есть пароль
          </button>
        </form>
      )}

      {step === 'password' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loginWithPassword();
          }}
        >
          {/* скрытое поле с почтой — чтобы менеджер паролей подставил нужный аккаунт */}
          <input type="email" name="username" autoComplete="username" value={email.trim()} readOnly hidden />
          <p className="mb-3 text-center text-sm text-ink/80">
            <b className="text-ink">{email.trim()}</b>
          </p>
          <PasswordField id="password" value={password} onChange={setPassword} mode="current" autoFocus />
          <button type="submit" disabled={!password || !!busy} className="btn-3d mt-4 h-13 short:h-11 w-full rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50">
            {busy === 'password' ? 'Входим…' : 'Войти'}
          </button>
          <button type="button" disabled={!!busy} onClick={sendCode} className="mt-2 h-11 w-full rounded-full text-sm font-semibold text-teal-text transition hover:bg-white/60 disabled:opacity-50">
            Забыли пароль? Войти по коду
          </button>
        </form>
      )}

      {step === 'code' && (
        <div>
          <p className="text-center text-sm text-ink/80">
            Письмо отправлено на <b className="text-ink">{email.trim()}</b>. Введи код из письма или нажми в нём ссылку на этом же устройстве. Нет письма — загляни в «Спам».
          </p>
          <div className="mt-4 flex justify-center gap-2" aria-busy={busy === 'verify'}>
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
                className="h-14 w-12 rounded-btn border border-line bg-white text-center text-2xl font-bold outline-none focus:border-teal disabled:opacity-60"
              />
            ))}
          </div>
          <div className="mt-4 text-center text-sm">
            {busy === 'verify' ? null : resendIn > 0 ? (
              <span className="text-ink/80">Отправить код ещё раз через 0:{String(resendIn).padStart(2, '0')}</span>
            ) : (
              <button type="button" onClick={sendCode} className="h-10 rounded-full px-3 font-semibold text-teal-text underline underline-offset-4">
                Отправить код ещё раз
              </button>
            )}
          </div>
          {!configured && <p className="mt-2 text-center text-xs text-ink/80">Демо: подойдёт любой код из {CODE_LEN} цифр</p>}
        </div>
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

function MailIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#00796B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  );
}
