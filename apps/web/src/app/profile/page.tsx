'use client';

import { startRadarPushTest } from '@/components/RadarPushTest';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import type { Currency } from '@solnce/types';
import { KGS_PER_USD, formatNumber } from '@solnce/api-client';
import { Icon, type IconName } from '@/components/Icon';
import { BRAND } from '@/lib/brand';
import { THEME_OPTIONS, useTheme } from '@/lib/theme';
import { InstallApp } from '@/components/InstallApp';
import { useApp } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import { pointsWord, useBonus } from '@/lib/bonus';
import { PasswordField, passwordReady } from '@/components/PasswordField';
import { PushCard } from '@/components/PushCard';
import { DemandNotifyToggle } from '@/components/host/DemandNotifyToggle';
import { AvatarPicker, DeleteAccount, ProfileDetails, AudienceSection, SecuritySection } from '@/components/profile/ProfileSections';

const CURRENCIES: { id: Currency; label: string }[] = [
  { id: 'KGS', label: 'Сом' },
  { id: 'USD', label: 'Доллар' },
];

export default function ProfilePage() {
  const { favorites, currency, setCurrency } = useApp();
  const { signedIn, profile, loading, signOut, configured } = useAuth();
  const router = useRouter();
  const { bonus } = useBonus();
  // после выхода — на страницу входа
  const logout = async () => {
    await signOut();
    router.replace('/login');
  };
  const via =
    profile?.auth_provider === 'telegram'
      ? `Telegram${profile.telegram_username ? ` · @${profile.telegram_username}` : ''}`
      : profile?.auth_provider === 'google'
        ? `Google${profile.email ? ` · ${profile.email}` : ''}`
        : `почта${profile?.email ? ` · ${profile.email}` : ''}`;

  const role = profile?.role;
  const balance = bonus?.balance ?? 0;

  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 md:px-8">
      {loading ? (
        <div className="h-40 animate-pulse rounded-card bg-white/60" aria-label="Загружаем профиль" />
      ) : signedIn ? (
        <section className="relative rounded-card bg-gradient-to-br from-[#F4E6CC] via-[#F8EEDC] to-[#FCF6EA] p-5 text-[#0A2F35] shadow-soft md:p-6 dark:from-[#0A2F35] dark:via-[#134850] dark:to-[#1F6268] dark:text-[#fff]">
          {/* солнце и волна на фоне */}
          {/* обрезаем только фон — меню и ошибки фото должны выходить за плашку */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-card">
            <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-14 h-48 w-48 rounded-full bg-white/45 ring-[18px] ring-white/30 dark:bg-[rgb(255_255_255/0.07)] dark:ring-[rgb(255_255_255/0.05)]" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-[130%] rounded-[50%] bg-white/35 dark:bg-[rgb(255_255_255/0.06)]" />
          </div>
          <div className="relative z-10 flex items-center gap-4">
            <AvatarPicker />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-2xl font-bold leading-tight md:text-3xl">Привет{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}!</h1>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="rounded-full bg-[#0A2F35]/10 px-2.5 py-0.5 font-semibold dark:bg-[rgb(255_255_255/0.2)]">{role === 'host' ? 'Хозяин' : role === 'admin' ? 'Администратор' : 'Гость'}</span>
                <span className="truncate text-[#0A2F35]/70 dark:text-[rgb(255_255_255/0.8)]">вход: {via}</span>
              </p>
              {!profile?.onboarded && (
                <Link href="/welcome?next=/profile" className="mt-1 inline-block text-sm font-semibold underline underline-offset-4">
                  Завершить регистрацию
                </Link>
              )}
            </div>
          </div>
          {bonus?.on && (
            <Link
              href="/bonus"
              className="relative mt-4 flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 text-ink shadow-sm transition hover:bg-white"
              aria-label={`Мои баллы: ${balance} ${pointsWord(balance)}`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F7B733] text-xl" aria-hidden="true">
                ★
              </span>
              <span className="min-w-0 flex-1">
                <span className="block whitespace-nowrap text-xs font-semibold text-muted">Мои баллы{bonus.test ? ' · тест' : ''}</span>
                <span className="whitespace-nowrap font-display text-2xl font-bold leading-none">
                  {balance} <span className="text-sm font-semibold text-muted">{pointsWord(balance)}</span>
                </span>
              </span>
              <span className="hidden text-sm font-semibold text-teal-text sm:inline">Как заработать</span>
              <Icon name="chevron" size={18} />
            </Link>
          )}
        </section>
      ) : (
        <div className="rounded-card bg-white p-5 shadow-soft">
          <h1 className="font-display text-3xl font-bold">Профиль</h1>
          <p className="mt-2 text-sm text-muted">
            Войдите через Google, Telegram или почту, чтобы отправлять запросы на бронь, писать хозяевам и сдавать своё жильё. Пароль не нужен.
          </p>
          <Link href="/login?next=/profile" className="btn-3d mt-4 flex h-12 items-center justify-center rounded-btn bg-coral font-semibold text-white">
            Войти или зарегистрироваться
          </Link>
        </div>
      )}

      {signedIn && (
        <nav aria-label="Быстрые разделы" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {role === 'host' && <Tile href="/host" icon="panel" tone="teal" label="Панель хозяина" note="Запросы и объекты" />}
          {role === 'admin' && <Tile href="/admin" icon="panel" tone="teal" label="Админка" note="Объявления и люди" />}
          {role === 'guest' && <Tile href="/radar" icon="radar" tone="teal" label="Радар" note="Подходящее жильё" />}
          {role === 'guest' && <Tile href="/favorites" icon="heart" tone="coral" label="Избранное" note={`${favorites.length} в списке`} />}
          {role !== 'admin' && <Tile href="/reviews" icon="star" tone="sand" label="Отзывы" note={role === 'host' ? 'Гости и ответы' : 'Мои поездки'} />}
          {role !== 'admin' && <Tile href="/coupons" icon="gift" tone="coral" label="Мои купоны" note="Скидки партнёров" />}
          <Tile href="/notifications" icon="bell" tone="violet" label="Уведомления" note="Брони и сообщения" />
        </nav>
      )}

      {signedIn && (
        <div className="mt-4 space-y-3 empty:hidden">
          <PushCard />
          <DemandNotifyToggle />
        </div>
      )}

      {signedIn && profile && (
        <>
          <GroupTitle>Аккаунт</GroupTitle>
          <ul className="divide-y divide-line overflow-hidden rounded-card bg-white shadow-soft">
            <Fold icon="user" tone="teal" label="Личные данные" note="Телефон и пара слов о себе">
              <ProfileDetails key={profile.id} />
            </Fold>
            <Fold icon="users" tone="sand" label="Возраст и пол" note={profile.age_range || profile.gender ? 'Указано · видите только вы' : 'По желанию — для подходящих акций'}>
              <AudienceSection />
            </Fold>
            {profile.auth_provider === 'email' && (
              <Fold icon="shield" tone="sand" label="Пароль для входа" note="Задать или сменить">
                <PasswordSection email={profile.email ?? ''} />
              </Fold>
            )}
            {configured && (
              <Fold icon="door" tone="coral" label="Безопасность" note="Выйти на всех устройствах">
                <SecuritySection />
              </Fold>
            )}
          </ul>
        </>
      )}

      <GroupTitle>Настройки</GroupTitle>
      <ul className="divide-y divide-line overflow-hidden rounded-card bg-white shadow-soft">
        <li className="flex min-h-16 flex-wrap items-center gap-3 px-4 py-3">
          <Bubble icon="card" tone="sand" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Валюта цен</span>
            <span className="text-xs text-muted">Курс ~{formatNumber(KGS_PER_USD)} сом за $1</span>
          </span>
          <span role="group" aria-label="Валюта" className="flex rounded-full bg-[#EFE9DF] p-1 dark:bg-black/30">
            {CURRENCIES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={currency === c.id}
                onClick={() => setCurrency(c.id)}
                className={`h-9 rounded-full px-3.5 text-sm font-semibold transition ${currency === c.id ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
              >
                {c.id === 'KGS' ? 'сом' : '$'}
              </button>
            ))}
          </span>
        </li>
        <ThemeRow />
        <Row icon="globe" tone="teal" label="Язык" note="Русский" />
      </ul>

      <div className="mt-4 lg:hidden">
        <InstallApp inSettings />
      </div>

      <GroupTitle>Ещё</GroupTitle>
      <ul className="divide-y divide-line overflow-hidden rounded-card bg-white shadow-soft">
        <Row icon="help" tone="teal" label="Помощь и поддержка" note="Чат, телефон, e-mail" />
        <Row href={BRAND.instagramUrl} icon="instagram" tone="coral" label="Мы в Instagram" note={`@${BRAND.instagram} — новости, акции, Капи`} />
        <Row href="/business" icon="megaphone" tone="coral" label="Рекламодателям" note="Реклама кафе, проката, пансионата" />
        <Row href="/terms" icon="file" tone="violet" label="Условия использования" note="Правила сервиса" />
        <Row href="/privacy" icon="file" tone="violet" label="Политика конфиденциальности" note="Как мы обрабатываем данные" />
        {/* ВРЕМЕННО: визуальные проверки — убрать перед запуском вместе с GiftTest и RadarPushTest */}
        <Row href="/gift-boxes" icon="gift" tone="sand" label="Тест: подарок на шариках" note="12 коробок — нажми любую, ничего не начисляется" />
        <Row icon="radar" tone="sand" label="Тест: уведомления радара" note="3 примера: новое жильё, скидка, свободные даты" onClick={startRadarPushTest} />
      </ul>

      {signedIn && (
        <button type="button" onClick={() => void logout()} className="btn-3d-light mt-6 h-12 w-full rounded-btn border border-line font-semibold text-coral-text">
          Выйти из аккаунта
        </button>
      )}
      {signedIn && <DeleteAccount />}
      {!configured && <p className="mt-3 text-center text-xs text-muted">Демо-режим: вход имитируется в этом браузере</p>}
    </div>
  );
}

/** Пароль для входа по почте: необязателен, без него входят по коду из письма */
function PasswordSection({ email }: { email: string }) {
  const { hasPassword, setPassword } = useAuth();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const save = async () => {
    if (!passwordReady(pw, pw2) || busy) return;
    setBusy(true);
    setMsg(null);
    const { error } = await setPassword(pw);
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error });
    setPw('');
    setPw2('');
    setOpen(false);
    setMsg({ ok: true, text: 'Пароль сохранён' });
  };
  return (
    <section aria-labelledby="pw-title" className="mt-6 rounded-card bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="pw-title" className="font-semibold">
            Пароль для входа
          </h2>
          <p className="text-xs text-muted">{hasPassword ? 'Сменить пароль для входа по почте. Забыли — восстановите через «Забыли пароль?» на странице входа' : 'Задайте пароль, чтобы входить по почте и паролю'}</p>
        </div>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className="h-10 rounded-full border border-line px-4 text-sm font-semibold hover:border-ink">
            {hasPassword ? 'Сменить пароль' : 'Задать пароль'}
          </button>
        )}
      </div>
      {msg && <p className={`mt-3 text-sm font-medium ${msg.ok ? 'text-teal-text' : 'text-coral-text'}`}>{msg.ok ? '✓ ' : ''}{msg.text}</p>}
      {open && (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
          <PasswordField id="profile-password" value={pw} onChange={setPw} mode="new" autoFocus label="Новый пароль" repeat={pw2} onRepeat={setPw2} />
          <div className="mt-3 flex gap-2">
            <button type="submit" disabled={!passwordReady(pw, pw2) || busy} className="btn-3d h-11 flex-1 rounded-btn bg-coral font-semibold text-white disabled:opacity-50">
              {busy ? 'Сохраняем…' : 'Сохранить'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setPw('');
                setPw2('');
                setMsg(null);
              }}
              className="btn-3d-light h-11 rounded-btn border border-line px-4 font-semibold"
            >
              Отмена
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

type Tone = 'teal' | 'coral' | 'sand' | 'violet';
const TONE: Record<Tone, string> = {
  teal: 'bg-teal-soft text-teal-text',
  coral: 'bg-coral-soft text-coral-text',
  sand: 'bg-sand-soft text-[#9A6A12] dark:text-[#E9C46A]',
  violet: 'bg-[#EEEAFB] text-[#5B4BB7] dark:bg-[#26213F] dark:text-[#B4A8F5]',
};

/** Тема оформления: авто (как на устройстве), светлая, ночная */
function ThemeRow() {
  const { choice, setTheme } = useTheme();
  return (
    <li className="flex min-h-16 flex-wrap items-center gap-3 px-4 py-3">
      <Bubble icon="moon" tone="violet" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">Тема</span>
        <span className="text-xs text-muted">{choice === 'auto' ? 'Как на устройстве' : choice === 'dark' ? 'Бережёт глаза вечером' : 'Всегда светлая'}</span>
      </span>
      <span role="group" aria-label="Тема" className="flex w-full rounded-full bg-[#EFE9DF] p-1 sm:w-auto dark:bg-black/30">
        {THEME_OPTIONS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={choice === t.id}
            onClick={() => setTheme(t.id)}
            className={`h-9 flex-1 rounded-full px-3 text-sm font-semibold transition sm:flex-none ${choice === t.id ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
          >
            {t.label}
          </button>
        ))}
      </span>
    </li>
  );
}

function Bubble({ icon, tone }: { icon: IconName; tone: Tone }) {
  return (
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${TONE[tone]}`} aria-hidden="true">
      <Icon name={icon} size={20} />
    </span>
  );
}

function GroupTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-2 mt-7 px-1 text-xs font-bold uppercase tracking-[0.12em] text-muted">{children}</h2>;
}

/** Плитка быстрого раздела */
function Tile({ href, icon, tone, label, note }: { href: string; icon: IconName; tone: Tone; label: string; note: string }) {
  return (
    <Link href={href} className="group flex flex-col gap-2 rounded-card bg-white p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-md">
      <Bubble icon={icon} tone={tone} />
      <span>
        <span className="block font-semibold leading-tight">{label}</span>
        <span className="text-xs text-muted">{note}</span>
      </span>
    </Link>
  );
}

/** Строка, которая раскрывается: внутри — обычный блок настроек без своей карточки */
function Fold({ icon, tone, label, note, children }: { icon: IconName; tone: Tone; label: string; note: string; children: ReactNode }) {
  return (
    <li>
      <details className="group/fold">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-cream [&::-webkit-details-marker]:hidden">
          <Bubble icon={icon} tone={tone} />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{label}</span>
            <span className="text-xs text-muted">{note}</span>
          </span>
          <Icon name="down" size={18} className="transition-transform group-open/fold:rotate-180" />
        </summary>
        <div className="px-4 pb-4 [&>section]:mt-0 [&>section]:bg-cream [&>section]:shadow-none [&>section>h2:first-child]:sr-only">{children}</div>
      </details>
    </li>
  );
}

function Row({ href, icon, tone, label, note, onClick }: { href?: string; icon: IconName; tone: Tone; label: string; note: string; onClick?: () => void }) {
  const body = (
    <>
      <Bubble icon={icon} tone={tone} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        <span className="text-xs text-muted">{note}</span>
      </span>
      <Icon name="chevron" size={18} />
    </>
  );
  return (
    <li>
      {href?.startsWith('http') ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-cream">
          {body}
        </a>
      ) : href ? (
        <Link href={href} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-cream">
          {body}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-cream">
          {body}
        </button>
      )}
    </li>
  );
}
