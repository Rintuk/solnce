'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { initialsOf, type Profile } from '@/lib/auth';
import { useUsers } from '@/lib/useUsers';
import { dbOn } from '@/lib/db';
import { Avatar } from '@/components/Avatar';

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

/** Люди: кто зарегистрирован, роль, способ входа; блокировка и удаление */
function AdminUsers() {
  const params = useSearchParams();
  const router = useRouter();
  const f = params.get('f') ?? 'all';
  const [q, setQ] = useState('');
  const { users, me, patch, remove } = useUsers();
  const [confirm, setConfirm] = useState<string | null>(null);
  const [del, setDel] = useState<{ key: string; busy?: boolean; error?: string } | null>(null);
  const [photo, setPhoto] = useState<{ src: string; name: string } | null>(null);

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

  /** Удалить навсегда: после подтверждения; пока идёт — кнопки неактивны */
  const doDelete = async (key: string) => {
    setDel({ key, busy: true });
    const { error } = await remove(key);
    setDel(error ? { key, error } : null);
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
              {key !== me && u.role !== 'admin' && (
                <div className="mt-2">
                  {del?.key === key ? (
                    <div role="alertdialog" aria-label={`Удалить ${u.full_name || 'пользователя'}?`} className="rounded-btn bg-coral-soft p-3">
                      <p className="text-sm font-semibold">
                        Удалить {u.full_name || 'пользователя'} навсегда? Пропадут профиль, объявления, брони, переписка и фото. Вернуть будет нельзя.
                      </p>
                      {del.error && <p className="mt-1 text-sm text-coral-text">{del.error}</p>}
                      <div className="mt-2 flex gap-2">
                        <button type="button" disabled={del.busy} onClick={() => void doDelete(key)} className="btn-3d-danger h-10 flex-1 rounded-btn bg-coral-text text-sm font-semibold text-white disabled:opacity-60">
                          {del.busy ? 'Удаляем…' : 'Удалить навсегда'}
                        </button>
                        <button type="button" disabled={del.busy} onClick={() => setDel(null)} className="btn-3d-light h-10 rounded-btn border border-line px-4 text-sm font-semibold disabled:opacity-60">
                          Отмена
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setDel({ key })} className="h-10 px-1 text-sm font-semibold text-coral-text underline-offset-2 hover:underline">
                      Удалить пользователя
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
