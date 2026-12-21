'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { PROMO_ALWAYS_KEY, PROMO_SESSION_KEY, promoAlwaysFor } from './promoBoot';
import type { User } from '@supabase/supabase-js';
import { getSupabaseBrowser } from './supabase/client';
import { supabaseConfigured } from './supabase/config';
import { STAFF_KEY } from './track';
import type { AgeRange, Gender } from './audience';

/** Профиль из таблицы public.profiles (см. supabase/migrations/001_profiles.sql) */
export interface Profile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  email: string | null;
  telegram_username: string | null;
  auth_provider: 'google' | 'telegram' | 'email';
  /** admin назначается только вручную (SQL), сам пользователь выбрать не может */
  role: 'guest' | 'host' | 'admin';
  /** Заблокирован администратором (миграция 004) */
  blocked?: boolean;
  currency: 'KGS' | 'USD';
  onboarded: boolean;
  /** Где любит отдыхать / где жильё (миграция 002) */
  travel_style: 'beach' | 'mountains' | 'city' | null;
  /** Хозяину: уведомлять о новом «Спросе рядом» (миграция 015) */
  notify_demand?: boolean;
  /** Телефон и «о себе» (миграция 016) — видит только сам пользователь */
  phone?: string | null;
  /** Когда номер подтверждён через Telegram (миграция 039). Без него нельзя писать, бронировать и публиковать */
  phone_verified_at?: string | null;
  about?: string | null;
  /** Тестирует бонусные баллы — ставит администратор (миграция 023) */
  bonus_tester?: boolean;
  /** По желанию, для подходящей рекламы (миграция 027) — видят только сам человек и администратор */
  age_range?: AgeRange | null;
  gender?: Gender | null;
}

interface AuthState {
  /** Подключён ли настоящий вход (Supabase). false — демо-режим */
  configured: boolean;
  loading: boolean;
  /** Роль с прошлого визита (из браузера) — пока вход проверяется, чтобы не мелькало чужое меню */
  roleHint: Profile['role'] | null;
  user: User | null;
  profile: Profile | null;
  signedIn: boolean;
  /** Сохранить изменения профиля (имя, роль, валюта, регистрация завершена) */
  updateProfile: (patch: Partial<Pick<Profile, 'full_name' | 'role' | 'currency' | 'onboarded' | 'travel_style' | 'notify_demand' | 'avatar_url' | 'phone' | 'about' | 'age_range' | 'gender'>>) => Promise<{ error?: string }>;
  /** Перечитать профиль с сервера (например, после подтверждения номера в боте) */
  reloadProfile: () => Promise<void>;
  /** Демо-режим: отметить номер подтверждённым (без бота) */
  demoVerifyPhone: (phone: string) => void;
  signOut: () => Promise<void>;
  /** Выйти на всех устройствах */
  signOutEverywhere: () => Promise<void>;
  /** Удалить аккаунт навсегда (со всеми объявлениями, бронями и сообщениями) */
  deleteAccount: () => Promise<{ error?: string }>;
  /** Почему аккаунт сейчас не удалить (действует бронь, миграция 058); null — можно */
  deleteBlock: () => Promise<string | null>;
  /** Задан ли пароль (у входа по почте пароль необязателен — можно входить по коду) */
  hasPassword: boolean;
  /** Вход по почте и паролю */
  signInWithPassword: (email: string, password: string) => Promise<{ error?: string; unconfirmed?: boolean }>;
  /** Регистрация по почте и паролю. exists — аккаунт уже есть; needsCode — надо ввести код из письма */
  signUpWithPassword: (email: string, password: string) => Promise<{ error?: string; exists?: boolean; needsCode?: boolean }>;
  /** Код из письма: подтверждение регистрации (signup) или восстановление пароля (recovery) */
  verifyEmailCode: (email: string, code: string, type: 'signup' | 'recovery') => Promise<{ error?: string }>;
  /** Письмо с кодом для восстановления пароля */
  requestPasswordReset: (email: string) => Promise<{ error?: string }>;
  /** Отправить код подтверждения почты ещё раз */
  resendSignupCode: (email: string) => Promise<{ error?: string }>;
  /** Задать или сменить пароль текущему пользователю */
  setPassword: (password: string) => Promise<{ error?: string }>;
  /** Демо-режим: имитация входа без сервера */
  demoSignIn: (provider: Profile['auth_provider'], email?: string) => void;
  /** Демо-режим: войти отдельным аккаунтом администратора */
  demoAdminSignIn: () => void;
}

const DEMO_KEY = 'solnce-demo-profile';
/** Роль с прошлого визита — только для вида меню, права решает база */
const ROLE_HINT_KEY = 'uplace-role-hint';
/** Демо-режим: все, кто входил в этом браузере (для раздела «Люди» в админке) — ключ: почта или @telegram */
export const DEMO_USERS_KEY = 'solnce-demo-users';
export type DemoUsers = Record<string, Profile & { lastSeen?: string }>;
export function demoUserKey(p: Pick<Profile, 'email' | 'telegram_username' | 'id'>): string {
  return p.email ?? (p.telegram_username ? `@${p.telegram_username}` : p.id);
}
export function readDemoUsers(): DemoUsers {
  try {
    return JSON.parse(localStorage.getItem(DEMO_USERS_KEY) ?? '{}') as DemoUsers;
  } catch {
    return {};
  }
}
export function writeDemoUsers(u: DemoUsers) {
  try {
    localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(u));
  } catch {
    /* игнорируем */
  }
}
/**
 * Демо: у каждого аккаунта свой постоянный id (по почте или Telegram),
 * иначе разные люди в одном браузере видели бы объявления и брони друг друга.
 * Аккаунт, который уже есть в списке (в том числе старый с id «demo»), сохраняет свой id.
 */
function demoIdFor(key: string): string {
  const known = readDemoUsers()[key]?.id;
  if (known) return known;
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h << 5) + h + key.charCodeAt(i)) >>> 0;
  return `u-${h.toString(36)}`;
}

/** Демо: почта, для которой только что подтвердили код восстановления (профиль в состоянии обновится позже) */
let demoResetEmail: string | null = null;

/** Демо-администратор: отдельный аккаунт, чтобы не трогать профили гостя и хозяина */
const DEMO_ADMIN: Profile = {
  id: 'demo-admin',
  full_name: 'Администратор',
  avatar_url: null,
  email: 'admin@demo.local',
  telegram_username: null,
  auth_provider: 'email',
  role: 'admin',
  currency: 'KGS',
  onboarded: true,
  travel_style: null,
};
/** Демо-режим: «аккаунты» с паролем в этом браузере (почта → хэш пароля и профиль) */
const DEMO_ACCOUNTS_KEY = 'solnce-demo-accounts';
type DemoAccounts = Record<string, { hash: string; profile: Profile }>;

/** Минимальная длина пароля (такую же ставим в настройках Supabase) */
export const PASSWORD_MIN = 8;

function readDemoAccounts(): DemoAccounts {
  try {
    return JSON.parse(localStorage.getItem(DEMO_ACCOUNTS_KEY) ?? '{}') as DemoAccounts;
  } catch {
    return {};
  }
}
function writeDemoAccounts(a: DemoAccounts) {
  try {
    localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(a));
  } catch {
    /* игнорируем */
  }
}
async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Понятные сообщения вместо английских ошибок Supabase */
function passwordError(e: { message?: string; code?: string; status?: number }): string {
  const code = e.code ?? '';
  const msg = (e.message ?? '').toLowerCase();
  if (e.status === 429 || code === 'over_request_rate_limit') return 'Слишком много попыток. Подождите минуту';
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) return 'Неверная почта или пароль';
  if (code === 'email_not_confirmed') return 'Почта ещё не подтверждена — отправили код ещё раз';
  if (code === 'user_already_exists' || msg.includes('already registered')) return 'Аккаунт с этой почтой уже есть — войдите или восстановите пароль';
  if (code === 'otp_expired' || msg.includes('expired') || msg.includes('invalid')) return 'Код не подошёл или устарел. Проверьте письмо или запросите новый';
  if (code === 'weak_password' || msg.includes('weak') || msg.includes('at least')) return `Пароль слишком простой: нужно не меньше ${PASSWORD_MIN} символов, буквы и цифры`;
  if (code === 'same_password') return 'Это ваш текущий пароль — придумайте новый';
  if (code === 'reauthentication_needed') return 'Чтобы сменить пароль, выйдите и войдите заново по коду';
  return 'Не получилось. Попробуйте ещё раз';
}
const Ctx = createContext<AuthState | null>(null);

/** Почему аккаунт сейчас не удалить: действует бронь (миграция 058). null — можно. Не ответила база — лучше не удалять */
async function deleteBlock(): Promise<string | null> {
  const sb = getSupabaseBrowser();
  if (!sb) return null;
  const { data, error } = await sb.rpc('my_delete_block');
  if (error) return 'Не удалось проверить ваши брони. Попробуйте ещё раз';
  return (data as string | null) || null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(async (u: User | null) => {
    const sb = getSupabaseBrowser();
    if (!sb || !u) {
      setProfile(null);
      return;
    }
    // select * — чтобы вход работал и до применения миграций с новыми колонками (blocked)
    const { data, error } = await sb.from('profiles').select('*').eq('id', u.id).maybeSingle();
    if (error) console.warn('[auth] профиль:', error.message);
    setProfile((data as Profile | null) ?? null);
  }, []);

  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (!sb) {
      // Демо-режим: профиль хранится в браузере
      try {
        const raw = localStorage.getItem(DEMO_KEY);
        if (raw) {
          const p = JSON.parse(raw) as Profile;
          // решения администратора (блокировка) хранятся в общем списке пользователей
          const users = readDemoUsers();
          const key = demoUserKey(p);
          // вошедшие до появления списка — тоже в нём (для раздела «Люди»)
          if (!users[key]) {
            users[key] = { ...p, blocked: false, lastSeen: new Date().toISOString() };
            writeDemoUsers(users);
          }
          // решения администратора: блокировка и роль
          setProfile({ ...p, blocked: users[key].blocked ?? false, role: users[key].role ?? p.role });
        }
      } catch {
        /* нет доступа к хранилищу */
      }
      setLoading(false);
      return;
    }
    let active = true;
    sb.auth.getUser().then(async ({ data }) => {
      if (!active) return;
      setUser(data.user);
      await loadProfile(data.user);
      if (active) setLoading(false);
    });
    let currentId: string | null = null;
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      // Профиль перечитываем только при смене пользователя (вход/выход), не при продлении токена.
      // Пока профиль грузится — loading, чтобы не уводить вернувшегося человека на «Как тебя зовут?»
      if ((u?.id ?? null) === currentId) return;
      currentId = u?.id ?? null;
      setLoading(true);
      // запросы к Supabase внутри этого колбэка могут зависнуть — откладываем
      setTimeout(() => {
        void loadProfile(u).finally(() => {
          if (active) setLoading(false);
        });
      }, 0);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const saveDemo = (input: Profile | null) => {
    // блокировку берём из общего списка — иначе повторный вход снимал бы её
    const reg = input ? readDemoUsers()[demoUserKey(input)] : undefined;
    const p = input && reg ? { ...input, blocked: reg.blocked ?? false } : input;
    setProfile(p);
    try {
      if (p) localStorage.setItem(DEMO_KEY, JSON.stringify(p));
      else localStorage.removeItem(DEMO_KEY);
    } catch {
      /* игнорируем */
    }
    if (p) {
      const users = readDemoUsers();
      const key = demoUserKey(p);
      users[key] = { ...p, blocked: users[key]?.blocked ?? p.blocked ?? false, lastSeen: new Date().toISOString() };
      writeDemoUsers(users);
    }
    // держим профиль демо-аккаунта с паролем в актуальном виде
    if (p?.email) {
      const acc = readDemoAccounts();
      if (acc[p.email]) {
        acc[p.email].profile = p;
        writeDemoAccounts(acc);
      }
    }
  };

  const hasPassword = supabaseConfigured
    ? user?.user_metadata?.has_password === true
    : Boolean(profile?.email && typeof window !== 'undefined' && readDemoAccounts()[profile.email]);

  // Роль с прошлого визита: читаем после гидрации (иначе HTML сборки не совпал бы), запоминаем при каждом входе
  const [roleHint, setRoleHint] = useState<Profile['role'] | null>(null);
  useEffect(() => {
    try {
      const r = localStorage.getItem(ROLE_HINT_KEY);
      if (r === 'host' || r === 'admin' || r === 'guest') setRoleHint(r);
    } catch {
      /* нет доступа к хранилищу */
    }
  }, []);
  useEffect(() => {
    if (loading) return;
    try {
      if (profile?.role) localStorage.setItem(ROLE_HINT_KEY, profile.role);
      // администратора не считаем в статистике в этом браузере и после выхода из аккаунта
      if (profile?.role === 'admin') localStorage.setItem(STAFF_KEY, '1');
      else localStorage.removeItem(ROLE_HINT_KEY);
    } catch {
      /* нет доступа к хранилищу */
    }
    setRoleHint(profile?.role ?? null);
  }, [loading, profile?.role]);
  // ВРЕМЕННО: аккаунту для проверки промо показываем при каждом заходе (см. lib/promoBoot)
  useEffect(() => {
    if (loading) return;
    try {
      const on = promoAlwaysFor(profile?.full_name);
      const was = localStorage.getItem(PROMO_ALWAYS_KEY) === '1';
      if (on) localStorage.setItem(PROMO_ALWAYS_KEY, '1');
      else localStorage.removeItem(PROMO_ALWAYS_KEY);
      // в первый раз скрипт в <head> ещё не знал об аккаунте — перекидываем сами
      if (on && !was && location.pathname === '/' && !sessionStorage.getItem(PROMO_SESSION_KEY)) location.replace('/otkrytie/');
    } catch {
      /* нет доступа к хранилищу */
    }
  }, [loading, profile?.full_name]);

  // Заблокированный: перечитываем профиль — после разблокировки экран снимается сам, без обновления страницы
  const blocked = Boolean(profile?.blocked);
  useEffect(() => {
    if (!blocked || !user) return;
    const check = () => void loadProfile(user);
    const t = setInterval(check, 20_000);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [blocked, user, loadProfile]);

  const value = useMemo<AuthState>(
    () => ({
      configured: supabaseConfigured,
      loading,
      roleHint,
      user,
      profile,
      signedIn: supabaseConfigured ? !!user : !!profile,
      updateProfile: async (patch) => {
        const sb = getSupabaseBrowser();
        if (!sb) {
          if (profile) saveDemo({ ...profile, ...patch });
          return {};
        }
        if (!user) return { error: 'Нужно войти' };
        const { error } = await sb.from('profiles').update(patch).eq('id', user.id);
        if (error) return { error: 'Не удалось сохранить. Попробуйте ещё раз' };
        setProfile((p) => (p ? { ...p, ...patch } : p));
        return {};
      },
      reloadProfile: async () => {
        if (user) await loadProfile(user);
      },
      demoVerifyPhone: (phone) => {
        if (!getSupabaseBrowser() && profile) saveDemo({ ...profile, phone, phone_verified_at: new Date().toISOString() });
      },
      signOut: async () => {
        const sb = getSupabaseBrowser();
        if (sb) await sb.auth.signOut();
        saveDemo(null);
        setUser(null);
      },
      signOutEverywhere: async () => {
        const sb = getSupabaseBrowser();
        if (sb) await sb.auth.signOut({ scope: 'global' });
        saveDemo(null);
        setUser(null);
      },
      deleteBlock,
      deleteAccount: async () => {
        const sb = getSupabaseBrowser();
        if (!sb) {
          // демо: убираем аккаунт из списка этого браузера
          if (profile) {
            const users = readDemoUsers();
            delete users[demoUserKey(profile)];
            writeDemoUsers(users);
          }
          saveDemo(null);
          return {};
        }
        if (!user) return { error: 'Нужно войти' };
        // сначала — можно ли: иначе аккаунт остался бы, а фото уже стёрты
        const block = await deleteBlock();
        if (block) return { error: block };
        // свои фото в хранилище (аватар, фото объявлений) — убираем, пока ещё есть доступ
        for (const bucket of ['avatars', 'listing-photos']) {
          try {
            const { data } = await sb.storage.from(bucket).list(user.id, { limit: 1000 });
            const paths = (data ?? []).map((f) => `${user.id}/${f.name}`);
            if (paths.length) await sb.storage.from(bucket).remove(paths);
          } catch {
            /* не мешает удалению аккаунта */
          }
        }
        const { error } = await sb.rpc('delete_my_account');
        if (error) return { error: /администратор|действующая бронь/.test(error.message) ? error.message : 'Не удалось удалить аккаунт. Попробуйте ещё раз' };
        await sb.auth.signOut().catch(() => undefined);
        setUser(null);
        setProfile(null);
        return {};
      },
      hasPassword,
      signInWithPassword: async (email, password) => {
        const sb = getSupabaseBrowser();
        const mail = email.trim().toLowerCase();
        if (!sb) {
          const acc = readDemoAccounts()[mail];
          if (!acc || acc.hash !== (await sha256(password))) return { error: 'Неверная почта или пароль' };
          // роль и блокировку мог поменять администратор — берём из общего списка
          const reg = readDemoUsers()[demoUserKey(acc.profile)];
          saveDemo(reg ? { ...acc.profile, role: reg.role, full_name: reg.full_name, onboarded: reg.onboarded } : acc.profile);
          return {};
        }
        const { error } = await sb.auth.signInWithPassword({ email: mail, password });
        if (error?.code === 'email_not_confirmed') {
          await sb.auth.resend({ type: 'signup', email: mail });
          return { error: passwordError(error), unconfirmed: true };
        }
        return error ? { error: passwordError(error) } : {};
      },
      signUpWithPassword: async (email, password) => {
        const mail = email.trim().toLowerCase();
        if (password.length < PASSWORD_MIN) return { error: `Нужно не меньше ${PASSWORD_MIN} символов` };
        const sb = getSupabaseBrowser();
        if (!sb) {
          // демо: аккаунт в этом браузере, почту не подтверждаем
          if (readDemoAccounts()[mail]) return { exists: true };
          const known = readDemoUsers()[mail];
          const p: Profile = known ?? {
            id: demoIdFor(mail),
            full_name: '',
            avatar_url: null,
            email: mail,
            telegram_username: null,
            auth_provider: 'email',
            role: 'guest',
            currency: 'KGS',
            onboarded: false,
            travel_style: null,
          };
          const acc = readDemoAccounts();
          acc[mail] = { hash: await sha256(password), profile: p };
          writeDemoAccounts(acc);
          saveDemo(p);
          return {};
        }
        const { data, error } = await sb.auth.signUp({
          email: mail,
          password,
          options: { data: { has_password: true }, emailRedirectTo: `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/auth/callback/` },
        });
        if (error) {
          const text = passwordError(error);
          return text.startsWith('Аккаунт с этой почтой') ? { exists: true } : { error: text };
        }
        // Supabase не говорит прямо, что почта занята: у такого «нового» пользователя нет способов входа
        if (data.user && (data.user.identities?.length ?? 0) === 0) return { exists: true };
        return data.session ? {} : { needsCode: true };
      },
      verifyEmailCode: async (email, code, type) => {
        const mail = email.trim().toLowerCase();
        const sb = getSupabaseBrowser();
        if (!sb) {
          // демо: подходит любой код; при восстановлении — входим в аккаунт, дальше новый пароль
          const acc = readDemoAccounts()[mail];
          if (type === 'recovery') {
            if (!acc) return { error: 'Аккаунт не найден' };
            demoResetEmail = mail;
            saveDemo(acc.profile);
          }
          return {};
        }
        const { error } = await sb.auth.verifyOtp({ email: mail, token: code, type });
        return error ? { error: passwordError(error) } : {};
      },
      requestPasswordReset: async (email) => {
        const mail = email.trim().toLowerCase();
        const sb = getSupabaseBrowser();
        if (!sb) return readDemoAccounts()[mail] ? {} : { error: 'Аккаунт с этой почтой не найден' };
        const { error } = await sb.auth.resetPasswordForEmail(mail, {
          redirectTo: `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/auth/callback/?next=${encodeURIComponent('/profile?password=1')}`,
        });
        return error ? { error: passwordError(error) } : {};
      },
      resendSignupCode: async (email) => {
        const sb = getSupabaseBrowser();
        if (!sb) return {};
        const { error } = await sb.auth.resend({ type: 'signup', email: email.trim().toLowerCase() });
        return error ? { error: passwordError(error) } : {};
      },
      setPassword: async (password) => {
        if (password.length < PASSWORD_MIN) return { error: `Нужно не меньше ${PASSWORD_MIN} символов` };
        const sb = getSupabaseBrowser();
        if (!sb) {
          const mail = (profile?.email ?? demoResetEmail)?.toLowerCase();
          if (!mail) return { error: 'Пароль нужен только для входа по почте' };
          const acc = readDemoAccounts();
          const p = profile ?? acc[mail]?.profile;
          if (!p) return { error: 'Аккаунт не найден' };
          acc[mail] = { hash: await sha256(password), profile: p };
          writeDemoAccounts(acc);
          demoResetEmail = null;
          setProfile({ ...p }); // перерисовать hasPassword
          return {};
        }
        if (!user) return { error: 'Нужно войти' };
        // has_password — только для интерфейса («Сменить пароль» вместо «Задать»)
        const { data, error } = await sb.auth.updateUser({ password, data: { has_password: true } });
        if (error) return { error: passwordError(error) };
        if (data.user) setUser(data.user);
        return {};
      },
      demoAdminSignIn: () => saveDemo({ ...DEMO_ADMIN }),
      demoSignIn: (provider, email) => {
        // демо: тот же человек (почта или Telegram) — тот же аккаунт; общий список пользователей свежее,
        // чем копия профиля у пароля (в нём изменения администратора)
        const existing = provider === 'email' && email ? readDemoAccounts()[email.trim().toLowerCase()] : undefined;
        const mail = provider === 'telegram' ? null : (email ?? 'demo@example.com').trim().toLowerCase();
        const tg = provider === 'telegram' ? 'demo_user' : null;
        const key = mail ?? `@${tg}`;
        const known = readDemoUsers()[key];
        // уже входил — тот же профиль (имя, роль, регистрация), только с актуальной блокировкой
        if (known) return saveDemo({ ...known, blocked: known.blocked ?? false });
        if (existing) return saveDemo(existing.profile);
        saveDemo({
          id: demoIdFor(key),
          full_name: '',
          avatar_url: null,
          email: mail,
          telegram_username: tg,
          auth_provider: provider,
          role: 'guest',
          currency: 'KGS',
          onboarded: false,
          travel_style: null,
        });
      },
    }),
    [loading, roleHint, user, profile, hasPassword, loadProfile],
  );

  return (
    <Ctx.Provider value={value}>
      {profile?.blocked ? <BlockedNotice onSignOut={() => void value.signOut()} /> : children}
    </Ctx.Provider>
  );
}

/** Аккаунт заблокирован администратором: сайт недоступен, можно только выйти */
function BlockedNotice({ onSignOut }: { onSignOut: () => void }) {
  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md flex-col items-center justify-center px-5 text-center">
      <h1 className="font-display text-3xl font-bold">Аккаунт заблокирован</h1>
      <p className="mt-3 text-muted">Администратор ограничил доступ к этому аккаунту. Если это ошибка — напишите в поддержку.</p>
      <button type="button" onClick={onSignOut} className="btn-3d-light mt-6 h-12 rounded-btn border border-line px-6 font-semibold">
        Выйти из аккаунта
      </button>
    </div>
  );
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth вызван вне AuthProvider');
  return v;
}

/**
 * Роль пользователя: выбирается один раз при регистрации и не переключается.
 * Не вошёл — считаем гостем (ищет жильё).
 */
export function useRole(): Profile['role'] {
  const { signedIn, profile, loading, roleHint } = useAuth();
  // пока вход проверяется — роль с прошлого визита (хозяин сразу видит своё меню, а не гостевое)
  // и пока после входа догружается профиль — иначе на миг «гость» (логотип вёл бы на гостевую главную)
  if ((loading || (signedIn && !profile)) && roleHint) return roleHint;
  return signedIn && (profile?.role === 'host' || profile?.role === 'admin') ? profile.role : 'guest';
}

/** Куда вести после входа: хозяина с главной — в его панель, администратора — в админку */
export function homeFor(role: Profile['role'] | undefined, next: string): string {
  if (next !== '/') return next;
  return role === 'host' ? '/host' : role === 'admin' ? '/admin' : next;
}

/** Инициалы для аватара */
export function initialsOf(name: string | null | undefined, fallback = '?'): string {
  // первая буква имени (или почты/логина): «Айгуль Осмонова» → «А», «@ivan» → «I»
  const ch = (name ?? '').replace(/^[@\s]+/, '').trim()[0];
  return ch ? ch.toUpperCase() : fallback;
}
