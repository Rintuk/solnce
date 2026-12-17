'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { initialsOf, type Profile } from '@/lib/auth';
import { useUsers } from '@/lib/useUsers';
import { adminBonusAdjust, adminBonusBalances, pointsWord } from '@/lib/bonus';
import { dbOn } from '@/lib/db';
import { Avatar } from '@/components/Avatar';

const FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'guest', label: 'Гости' },
  { id: 'host', label: 'Хозяева' },
  { id: 'admin', label: 'Администраторы' },
  { id: 'blocked', label: 'Заблокированы' },
  { id: 'bonus', label: 'Тестеры баллов' },
] as const;

const ROLE: Record<Profile['role'], string> = { guest: 'Гость', host: 'Хозяин', admin: 'Администратор' };
const VIA: Record<Profile['auth_provider'], string> = { google: 'Google', telegram: 'Telegram', email: 'почта' };

export default function AdminUsersPage() {
  return (
    <Suspense>
      <AdminUsers />
    </Suspense>
  );
}

/** Люди: кто зарегистрирован, роль, способ входа; блокировка */
function AdminUsers() {
  const params = useSearchParams();
  const router = useRouter();
  const f = params.get('f') ?? 'all';
  const [q, setQ] = useState('');
  const { users, me, patch } = useUsers();
  const [confirm, setConfirm] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ src: string; name: string } | null>(null);
  // бонусы (тестовый режим): балансы тестеров и окно начисления
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [adjust, setAdjust] = useState<string | null>(null);
  const loadBalances = useCallback(() => void adminBonusBalances().then(setBalances), []);
  useEffect(loadBalances, [loadBalances]);

  const list = useMemo(
    () =>
      Object.entries(users)
        .map(([key, u]) => ({ key, u }))
        .sort((a, b) => (b.u.lastSeen ?? '').localeCompare(a.u.lastSeen ?? '')),
    [users],
  );
  const shown = list.filter(({ u }) => {
    if (f === 'blocked' ? !u.blocked : f === 'bonus' ? !u.bonus_tester : f !== 'all' && u.role !== f) return false;
    const s = q.trim().toLowerCase();
    return !s || `${u.full_name} ${u.email ?? ''} ${u.telegram_username ?? ''}`.toLowerCase().includes(s);
  });

  const admins = list.filter(({ u }) => u.role === 'admin' && !u.blocked).length;
  /** Назначить или снять администратора (себя — нельзя; последнего администратора — нельзя) */
  const setAdmin = (key: string, on: boolean) => {
    const u = users[key];
    if (!u || key === me || (!on && admins <= 1)) return;
    // снятый администратор становится гостем; прежнюю роль хозяина восстановить нельзя автоматически
    void patch(key, { role: on ? 'admin' : 'guest' });
  };

  const setBlocked = (key: string, blocked: boolean) => {
    void patch(key, { blocked });
    setConfirm(null);
  };

  return (
    <AdminShell title={`Люди (${list.length})`}>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Поиск: имя, почта, Telegram"
        aria-label="Поиск людей"
        className="mt-4 h-12 w-full rounded-full border border-line bg-white px-5 outline-none focus:border-teal md:max-w-md"
      />
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Роль">
        {FILTERS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={f === x.id}
            onClick={() => router.replace(x.id === 'all' ? '/admin/users' : `/admin/users?f=${x.id}`, { scroll: false })}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${f === x.id ? 'bg-ink text-white' : 'border border-line bg-white hover:border-muted'}`}
          >
            {x.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="mt-8 text-center text-muted">Никого не найдено</p>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {shown.map(({ key, u }) => (
            <li key={key} className="rounded-card bg-white p-3 shadow-soft">
              <div className="flex items-center gap-3">
                {u.avatar_url ? (
                  <button
                    type="button"
                    onClick={() => setPhoto({ src: u.avatar_url!, name: u.full_name || 'Без имени' })}
                    className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-sand focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal"
                    aria-label={`Открыть фото: ${u.full_name || 'Без имени'}`}
                  >
                    <Avatar src={u.avatar_url} name={u.full_name} fallbackName={u.email ?? u.telegram_username} className="h-full w-full font-display text-lg font-bold" />
                  </button>
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sand font-display text-lg font-bold">
                    {initialsOf(u.full_name || u.email || u.telegram_username)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {u.full_name || 'Без имени'}
                    {key === me && <span className="ml-1.5 text-xs font-normal text-muted">(это вы)</span>}
                  </p>
                  <p className="truncate text-sm text-muted">
                    {ROLE[u.role]} · {VIA[u.auth_provider]}
                    {u.email ? ` · ${u.email}` : u.telegram_username ? ` · @${u.telegram_username}` : ''}
                  </p>
                  {u.lastSeen && <p className="text-xs text-muted">Последний вход: {new Date(u.lastSeen).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</p>}
                </div>
                {u.blocked && <span className="shrink-0 rounded-full bg-coral-soft px-2 py-0.5 text-xs font-semibold text-coral-text">Заблокирован</span>}
              </div>
              {dbOn() && (
                <BonusRow
                  tester={!!u.bonus_tester}
                  balance={balances[key] ?? 0}
                  open={adjust === key}
                  onToggle={() => void patch(key, { bonus_tester: !u.bonus_tester }).then(() => setTimeout(loadBalances, 800))}
                  onOpen={() => setAdjust(adjust === key ? null : key)}
                  onDone={() => {
                    setAdjust(null);
                    loadBalances();
                  }}
                  userId={key}
                />
              )}
              {key !== me && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {u.role === 'admin' ? (
                    <button type="button" disabled={admins <= 1} onClick={() => setAdmin(key, false)} className="btn-3d-light h-10 rounded-btn border border-line px-4 text-sm font-semibold disabled:opacity-50">
                      Снять права администратора
                    </button>
                  ) : (
                    !u.blocked && (
                      <button type="button" onClick={() => setAdmin(key, true)} className="btn-3d-light h-10 rounded-btn border border-line px-4 text-sm font-semibold">
                        Сделать администратором
                      </button>
                    )
                  )}
                </div>
              )}
              {key !== me && u.role !== 'admin' && (
                <div className="mt-2">
                  {confirm === key ? (
                    <div className="rounded-btn bg-coral-soft p-3">
                      <p className="text-sm font-semibold">Заблокировать? Человек не сможет пользоваться сайтом, пока вы не разблокируете.</p>
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => setBlocked(key, true)} className="btn-3d-danger h-10 flex-1 rounded-btn bg-coral-text text-sm font-semibold text-white">
                          Заблокировать
                        </button>
                        <button type="button" onClick={() => setConfirm(null)} className="btn-3d-light h-10 rounded-btn border border-line px-4 text-sm font-semibold">
                          Отмена
                        </button>
                      </div>
                    </div>
                  ) : u.blocked ? (
                    <button type="button" onClick={() => setBlocked(key, false)} className="btn-3d-teal h-10 rounded-btn bg-teal-text px-4 text-sm font-semibold text-white">
                      Разблокировать
                    </button>
                  ) : (
                    <button type="button" onClick={() => setConfirm(key)} className="btn-3d-light h-10 rounded-btn border border-line px-4 text-sm font-semibold text-coral-text">
                      Заблокировать
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {!dbOn() && <p className="mt-6 text-xs text-muted">Демо-режим: здесь те, кто входил в этом браузере. После подключения Supabase — все зарегистрированные.</p>}
      {photo && <PhotoView src={photo.src} name={photo.name} onClose={() => setPhoto(null)} />}
    </AdminShell>
  );
}

/** Бонусные баллы (тестовый режим): отметить тестера, баланс, начислить или списать */
function BonusRow({ tester, balance, open, onToggle, onOpen, onDone, userId }: { tester: boolean; balance: number; open: boolean; onToggle: () => void; onOpen: () => void; onDone: () => void; userId: string }) {
  const [amount, setAmount] = useState('50');
  const [note, setNote] = useState('');
  const [gift, setGift] = useState(true);
  const [minus, setMinus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const send = async () => {
    const n = Math.round(Number(amount));
    if (!Number.isFinite(n) || n <= 0) return setErr('Укажите количество');
    setBusy(true);
    setErr(null);
    const r = await adminBonusAdjust(userId, minus ? -n : n, note, !minus && gift);
    setBusy(false);
    if (r.error) return setErr(r.error);
    setNote('');
    onDone();
  };
  return (
    <div className="mt-3 rounded-btn bg-sand/60 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={tester} onChange={onToggle} className="h-5 w-5 accent-teal" />
          Тестер баллов
        </label>
        {tester && (
          <>
            <span className="text-sm text-muted">
              · {balance} {pointsWord(balance)}
            </span>
            <button type="button" onClick={onOpen} className="btn-3d-light ml-auto h-9 rounded-btn border border-line bg-white px-3 text-sm font-semibold">
              {open ? 'Закрыть' : 'Начислить / списать'}
            </button>
          </>
        )}
      </div>
      {tester && open && (
        <div className="mt-2 space-y-2">
          <div className="flex gap-2">
            <div role="group" aria-label="Начислить или списать" className="flex shrink-0 rounded-full bg-white p-1">
              {[false, true].map((m) => (
                <button key={String(m)} type="button" aria-pressed={minus === m} onClick={() => setMinus(m)} className={`h-8 rounded-full px-3 text-sm font-semibold ${minus === m ? 'bg-ink text-white' : 'text-muted'}`}>
                  {m ? 'Списать' : 'Начислить'}
                </button>
              ))}
            </div>
            <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric" aria-label="Сколько баллов" className="h-10 w-24 rounded-btn border border-line bg-white px-3 outline-none focus:border-teal" />
          </div>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={minus ? 'За что списываем' : 'За что (увидит человек): «Подарок к открытию сезона»'} aria-label="За что" className="h-10 w-full rounded-btn border border-line bg-white px-3 outline-none focus:border-teal" />
          {!minus && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} className="h-4 w-4 accent-teal" />
              Показать «подарок на шариках»
            </label>
          )}
          {err && <p role="alert" className="text-sm font-semibold text-coral-text">{err}</p>}
          <button type="button" disabled={busy} onClick={() => void send()} className="btn-3d-teal h-10 w-full rounded-btn bg-teal-text text-sm font-semibold text-white disabled:opacity-60">
            {busy ? 'Отправляем…' : minus ? 'Списать' : 'Начислить'}
          </button>
        </div>
      )}
    </div>
  );
}

/** Крупная версия аватара: у Google в адресе стоит размер (=s96-c) — просим побольше */
function fullSize(src: string) {
  return /googleusercontent\.com/.test(src) ? src.replace(/=s\d+(-c)?$/, '=s1024') : src;
}

/** Фото участника на весь экран; закрыть — клик, крестик или Esc */
function PhotoView({ src, name, onClose }: { src: string; name: string; onClose: () => void }) {
  const [big, setBig] = useState(fullSize(src));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Фото: ${name}`} className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-ink/80 p-4" onClick={onClose}>
      <button type="button" onClick={onClose} aria-label="Закрыть" className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25">
        ×
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={big}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => big !== src && setBig(src)}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[80vh] max-w-full rounded-card object-contain shadow-soft"
      />
      <p className="text-sm font-semibold text-white">{name}</p>
    </div>
  );
}
