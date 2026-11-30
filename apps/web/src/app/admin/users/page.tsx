'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { initialsOf, readDemoUsers, useAuth, writeDemoUsers, demoUserKey, type DemoUsers, type Profile } from '@/lib/auth';

const FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'guest', label: 'Гости' },
  { id: 'host', label: 'Хозяева' },
  { id: 'admin', label: 'Администраторы' },
  { id: 'blocked', label: 'Заблокированы' },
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
  const { profile } = useAuth();
  const f = params.get('f') ?? 'all';
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<DemoUsers>({});
  const [confirm, setConfirm] = useState<string | null>(null);
  useEffect(() => setUsers(readDemoUsers()), []);

  const list = useMemo(
    () =>
      Object.entries(users)
        .map(([key, u]) => ({ key, u }))
        .sort((a, b) => (b.u.lastSeen ?? '').localeCompare(a.u.lastSeen ?? '')),
    [users],
  );
  const shown = list.filter(({ u }) => {
    if (f === 'blocked' ? !u.blocked : f !== 'all' && u.role !== f) return false;
    const s = q.trim().toLowerCase();
    return !s || `${u.full_name} ${u.email ?? ''} ${u.telegram_username ?? ''}`.toLowerCase().includes(s);
  });
  const me = profile ? demoUserKey(profile) : '';

  const admins = list.filter(({ u }) => u.role === 'admin' && !u.blocked).length;
  /** Назначить или снять администратора (себя — нельзя; последнего администратора — нельзя) */
  const setAdmin = (key: string, on: boolean) => {
    const next = { ...readDemoUsers() };
    const u = next[key];
    if (!u || key === me || (!on && admins <= 1)) return;
    // снятый администратор становится гостем; прежнюю роль хозяина восстановить нельзя автоматически
    next[key] = { ...u, role: on ? 'admin' : 'guest' };
    writeDemoUsers(next);
    setUsers(next);
  };

  const setBlocked = (key: string, blocked: boolean) => {
    const next = { ...readDemoUsers() };
    if (!next[key]) return;
    next[key] = { ...next[key], blocked };
    writeDemoUsers(next);
    setUsers(next);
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
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sand font-display text-lg font-bold">{initialsOf(u.full_name, '☺')}</span>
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
      <p className="mt-6 text-xs text-muted">Демо-режим: здесь те, кто входил в этом браузере. После подключения Supabase — все зарегистрированные.</p>
    </AdminShell>
  );
}
