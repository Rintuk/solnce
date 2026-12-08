'use client';

import { startRadarPushTest } from '@/components/RadarPushTest';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Currency } from '@solnce/types';
import { KGS_PER_USD, formatNumber } from '@solnce/api-client';
import { Icon, type IconName } from '@/components/Icon';
import { InstallApp } from '@/components/InstallApp';
import { useApp } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import { pointsWord, useBonus } from '@/lib/bonus';
import { PasswordField, passwordProblems } from '@/components/PasswordField';
import { PushCard } from '@/components/PushCard';
import { DemandNotifyToggle } from '@/components/host/DemandNotifyToggle';
import { AvatarPicker, DeleteAccount, ProfileDetails, SecuritySection } from '@/components/profile/ProfileSections';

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

  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 md:px-8">
      {loading ? (
        <div className="h-16 animate-pulse rounded-card bg-white/60" aria-label="Загружаем профиль" />
      ) : signedIn ? (
        <div className="flex items-center gap-4">
          <AvatarPicker />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-bold">Привет{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}!</h1>
            <p className="truncate text-sm text-muted">
              {profile?.role === 'host' ? 'Хозяин' : profile?.role === 'admin' ? 'Администратор' : 'Гость'} · вход: {via}
            </p>
            {!profile?.onboarded && (
              <Link href="/welcome?next=/profile" className="text-sm font-semibold text-teal-text underline underline-offset-4">
                Завершить регистрацию
              </Link>
            )}
          </div>
        </div>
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

      {signedIn && profile && <ProfileDetails key={profile.id} />}

      <section aria-labelledby="currency-title" className="mt-6 rounded-card bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="currency-title" className="font-semibold">
              Валюта цен
            </h2>
            <p className="text-xs text-muted">
              Хозяева указывают цены в сомах. В долларах — пересчёт по курсу ~{formatNumber(KGS_PER_USD)} сом за $1
            </p>
          </div>
          <div role="group" aria-label="Валюта" className="flex rounded-full bg-[#EFE9DF] p-1">
            {CURRENCIES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={currency === c.id}
                onClick={() => setCurrency(c.id)}
                className={`h-10 rounded-full px-4 text-sm font-semibold transition ${currency === c.id ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
              >
                {c.label} {c.id === 'KGS' ? '(сом)' : '($)'}
              </button>
            ))}
          </div>
        </div>
      </section>

      {signedIn && profile?.auth_provider === 'email' && <PasswordSection email={profile.email ?? ''} />}
      {signedIn && <SecuritySection />}

      {signedIn && (
        <div className="mt-6 space-y-3">
          <PushCard />
          <DemandNotifyToggle />
        </div>
      )}

      <div className="mt-6">
        <InstallApp inSettings />
      </div>

      <ul className="mt-6 divide-y divide-line overflow-hidden rounded-card bg-white shadow-soft">
        {signedIn && profile?.role === 'host' && <Row href="/host" icon="panel" label="Панель хозяина" note="Запросы, объекты и статистика" />}
        {signedIn && profile?.role === 'admin' && <Row href="/admin" icon="panel" label="Панель администратора" note="Объявления, люди и реклама" />}
        {signedIn && profile?.role === 'guest' && <Row href="/radar" icon="radar" label="Радар" note="Сообщу о подходящем жилье, свободных датах и скидках" />}
        {signedIn && bonus?.on && (
          <Row href="/bonus" icon="gift" label={`Мои баллы: ${bonus.balance ?? 0}`} note={bonus.test ? `Тестовый режим · ${pointsWord(bonus.balance ?? 0)} не настоящие` : 'Как заработать и история'} />
        )}
        {signedIn && <Row href="/notifications" icon="bell" label="Уведомления" note="Брони, сообщения, радар" />}
        {/* ВРЕМЕННО: визуальная проверка «подарка на шариках» — убрать вместе с GiftTest */}
        <Row href="/gift-boxes" icon="gift" label="Тест: подарок на шариках" note="12 коробок — нажми любую, ничего не начисляется" />
        <Row icon="radar" label="Тест: уведомления радара" note="3 примера: новое жильё, скидка, свободные даты" onClick={startRadarPushTest} />
        {signedIn && profile?.role !== 'admin' && <Row href="/reviews" icon="star" label="Отзывы" note={profile?.role === 'host' ? 'Оценить гостей и ответить на отзывы' : 'Оценить поездки и посмотреть свои отзывы'} />}
        {signedIn && profile?.role === 'guest' && <Row href="/favorites" icon="heart" label="Избранные места" note={`${favorites.length} в списке`} />}
        <Row icon="globe" label="Язык" note="Русский" />
        <Row icon="help" label="Помощь и поддержка" note="Чат, телефон, e-mail" />
        <Row href="/terms" icon="file" label="Условия использования" note="Правила сервиса" />
        <Row href="/privacy" icon="file" label="Политика конфиденциальности" note="Как мы обрабатываем данные" />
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
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const save = async () => {
    if (passwordProblems(pw).length || busy) return;
    setBusy(true);
    setMsg(null);
    const { error } = await setPassword(pw);
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error });
    setPw('');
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
          <PasswordField id="profile-password" value={pw} onChange={setPw} mode="new" autoFocus label="Новый пароль" />
          <div className="mt-3 flex gap-2">
            <button type="submit" disabled={passwordProblems(pw).length > 0 || busy} className="btn-3d h-11 flex-1 rounded-btn bg-coral font-semibold text-white disabled:opacity-50">
              {busy ? 'Сохраняем…' : 'Сохранить'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setPw('');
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

function Row({ href, icon, label, note, onClick }: { href?: string; icon: IconName; label: string; note: string; onClick?: () => void }) {
  const body = (
    <>
      <Icon name={icon} className="text-teal-text" />
      <span className="flex-1">
        <span className="block font-medium">{label}</span>
        <span className="text-xs text-muted">{note}</span>
      </span>
      <Icon name="chevron" size={18} />
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="flex min-h-16 items-center gap-3 px-5 py-3 hover:bg-cream">
          {body}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-3 px-5 py-3 text-left hover:bg-cream">
          {body}
        </button>
      )}
    </li>
  );
}
