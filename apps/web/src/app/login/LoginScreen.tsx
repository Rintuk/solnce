'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AuthCard } from '@/components/AuthCard';
import { homeFor, useAuth } from '@/lib/auth';
import { PasswordField, passwordReady } from '@/components/PasswordField';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { SUPABASE_ANON_KEY, SUPABASE_URL, TELEGRAM_BOT_ID, safeNext } from '@/lib/supabase/config';
import { BASE_PATH } from '@/lib/routes';

/**
 * Вход и регистрация с помощником Капи.
 * Порядок способов: 1) почта и пароль (классический вход; нет аккаунта — регистрация с паролем,
 * забыли — код из письма и новый пароль), 2) Google, 3) Telegram.
 * Без настроек Supabase — демо-режим (аккаунты в этом браузере).
 */
type Step = 'choose' | 'register' | 'confirm' | 'forgot' | 'reset';
/** Зачем просим войти (?why=): человек нажал кнопку на сайте — говорим, что будет после входа */
const WHY: Record<string, string> = {
  book: 'Войдите, чтобы отправить запрос на бронь',
  chat: 'Войдите, чтобы написать хозяину',
  fav: 'Войдите, чтобы сохранить в избранное',
  report: 'Войдите, чтобы пожаловаться на объявление',
  host: 'Войдите, чтобы разместить жильё',
};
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
const BTN_LIGHT =
  'flex h-12 w-full items-center justify-center gap-3 rounded-full border border-[#DADCE0] bg-white text-base font-semibold text-[#1F1F1F] shadow-sm transition hover:bg-[#F8F9FA] disabled:opacity-50 short:h-11';
const LINK = 'h-10 rounded-full px-2 text-sm font-semibold text-teal-text underline-offset-4 hover:underline disabled:opacity-50';

export function LoginScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { configured, signedIn, profile, loading, demoSignIn, signInWithPassword, signUpWithPassword, verifyEmailCode, requestPasswordReset, resendSignupCode, setPassword } =
    useAuth();
  // ?mode=register — сразу регистрация (кнопки «Зарегистрироваться» на сайте)
  const [step, setStep] = useState<Step>(() => (params.get('mode') === 'register' ? 'register' : 'choose'));
  // вход по почте всегда свёрнут в кнопку; по нажатию браузер подставит сохранённый пароль
  const [emailOpen, setEmailOpen] = useState(false);
  const [agree, setAgree] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPw] = useState('');
  const [password2, setPw2] = useState('');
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
  const login = async (mail = email, pw = password) => {
    if (busy) return;
    const m = mail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m) || /\.invalid$/i.test(m)) return setError('Введите почту, например name@mail.com');
    if (!pw) return setError('Введите пароль');
    setError(null);
    setBusy('login');
    const r = await signInWithPassword(m, pw);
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
    if (!emailValid || !passwordReady(password, password2) || !agree || busy) return;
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
    setPw2('');
    setResendIn(RESEND_SEC);
    setStep('reset');
  };

  const saveNewPassword = async () => {
    if (fullCode.length !== CODE_LEN || !passwordReady(password, password2) || busy) return;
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

  // Заголовок и подсказка на каждом шаге
  const heads: Record<Step, { title?: string; subtitle?: ReactNode }> = {
    choose: {},
    register: { title: 'Регистрация', subtitle: 'Почта и пароль. Пришлём код, чтобы подтвердить почту' },
    confirm: { title: 'Подтвердите почту', subtitle: busy === 'verify' ? 'Проверяем код…' : `Мы отправили 6-значный код на ${email.trim()}` },
    forgot: { title: 'Восстановление пароля', subtitle: 'Пришлём на почту код — и придумаете новый пароль' },
    reset: { title: 'Новый пароль', subtitle: 'Введите код из письма и новый пароль' },
  };
  const back =
    // с первого экрана — обратно к жилью (на сайт можно и без входа)
    step === 'choose' ? () => (window.history.length > 1 ? router.back() : router.replace('/')) : step === 'register' || step === 'forgot' ? () => go('choose') : step === 'confirm' ? () => go('register') : step === 'reset' ? () => go('forgot') : undefined;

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
    <>
      <label className="mt-3 block cursor-pointer text-center text-xs font-medium leading-5 text-ink">
      {/* галочка — в начале строки, весь блок по центру */}
      <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mr-2 inline-block h-5 w-5 cursor-pointer align-middle accent-teal" />
      <span className="align-middle">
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
      {/* для бизнеса: портал рекламодателей, без входа */}
      <p className="mt-2 text-center">
        <Link href="/business" className="text-sm font-semibold text-ink underline underline-offset-2 hover:text-coral-text md:text-xs">
          Реклама на сайте
        </Link>
      </p>
    </>
  );

  return (
    <AuthCard title={heads[step].title} subtitle={heads[step].subtitle} error={error} onBack={back}>
      {!configured && (
        <p className="mb-3 rounded-btn bg-sand-soft px-3 py-2 text-xs text-ink short:hidden">Демо-режим: аккаунты хранятся в этом браузере, письма не отправляются.</p>
      )}

      {step === 'choose' && (
        <div>
          {/* зачем вход: в карточке, а не над ней — на светлом фоне озера заголовок не читался */}
          {WHY[params.get('why') ?? ''] && (
            <div className="mb-4 text-center">
              <p className="font-display text-lg font-bold leading-snug text-ink">{WHY[params.get('why') ?? '']}</p>
              <p className="mt-0.5 text-sm text-ink/80">Это бесплатно. После входа вернём вас сюда же</p>
            </div>
          )}
          {/* 1. Почта и пароль — по нажатию */}
          {emailOpen ? (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  // Chrome на компьютере подставляет сохранённые почту и пароль, не сообщая об этом странице, —
                  // берём значения прямо из полей
                  const f = e.currentTarget;
                  const m = f.querySelector<HTMLInputElement>('#email')?.value ?? email;
                  const p = f.querySelector<HTMLInputElement>('#password')?.value ?? password;
                  if (m !== email) setEmail(m);
                  if (p !== password) setPw(p);
                  void login(m, p);
                }}
              >
                <label htmlFor="email" className="block text-sm font-semibold">
                  Почта
                </label>
                <input id="email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" autoComplete="username" autoFocus placeholder="name@mail.com" className={INPUT} />
                <div className="mt-3">
                  <PasswordField id="password" value={password} onChange={setPw} mode="current" />
                </div>
                <button type="submit" disabled={!!busy} className={`${PRIMARY} mt-4`}>
                  {busy === 'login' ? 'Входим…' : 'Войти'}
                </button>
              </form>
              <div className="mt-1 flex flex-wrap items-center gap-x-2">
                <button type="button" onClick={() => go('forgot')} className={LINK}>
                  Забыли пароль?
                </button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setEmailOpen(true)} className={BTN_LIGHT}>
              <MailIcon />
              Войти по почте
            </button>
          )}

          {emailOpen ? (
            <div className="my-3 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-ink/60" aria-hidden="true">
              <span className="h-px flex-1 bg-ink/15" />
              или
              <span className="h-px flex-1 bg-ink/15" />
            </div>
          ) : (
            <div className="h-2.5" />
          )}

          {/* 2. Google, 3. Telegram */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={!!busy}
              onClick={google}
              className={BTN_LIGHT}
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
          <p className="mt-3 text-center text-sm text-ink/80">
            Нет аккаунта?{' '}
            <button type="button" onClick={() => go('register')} className="font-semibold text-teal-text underline underline-offset-4 hover:text-ink">
              Зарегистрироваться
            </button>
          </p>
          {consent}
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
            <PasswordField id="reg-password" value={password} onChange={setPw} mode="new" repeat={password2} onRepeat={setPw2} />
          </div>
          {consent}
          <button type="submit" disabled={!emailValid || !passwordReady(password, password2) || !agree || !!busy} className={`${PRIMARY} mt-4`}>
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
            <PasswordField id="new-password" value={password} onChange={setPw} mode="new" repeat={password2} onRepeat={setPw2} />
          </div>
          <button type="submit" disabled={fullCode.length !== CODE_LEN || !passwordReady(password, password2) || !!busy} className={`${PRIMARY} mt-4`}>
            {busy === 'reset' ? 'Сохраняем…' : 'Сохранить пароль и войти'}
          </button>
        </form>
      )}
    </AuthCard>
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
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}
