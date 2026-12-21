'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { initialsOf, type Profile } from '@/lib/auth';
import { useUsers } from '@/lib/useUsers';
import { dbOn } from '@/lib/db';
import { Avatar } from '@/components/Avatar';
import { UserActiveBookings } from '@/components/admin/UserActiveBookings';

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
  const [menu, setMenu] = useState<string | null>(null);

  // меню действий закрывается кликом мимо и Esc
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as HTMLElement).closest('[role=menu],[aria-haspopup=menu]')) setMenu(null);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', close);
    };
  }, [menu]);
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
        <ul className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2">
          {shown.map(({ key, u }) => {
            const name = u.full_name || 'Без имени';
            const contact = u.email ?? (u.telegram_username ? `@${u.telegram_username}` : '');
            const seen = u.lastSeen ? new Date(u.lastSeen).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '';
            const canManage = key !== me;
            const plain = u.role !== 'admin';
            return (
              <li key={key} className="relative rounded-2xl bg-white px-3 py-2.5 shadow-soft">
                <div className="flex items-center gap-3">
                  {u.avatar_url ? (
                    <button
                      type="button"
                      onClick={() => setPhoto({ src: u.avatar_url!, name })}
                      className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-sand focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal"
                      aria-label={`Открыть фото: ${name}`}
                    >
                      <Avatar src={u.avatar_url} name={u.full_name} fallbackName={u.email ?? u.telegram_username} className="h-full w-full font-display text-base font-bold" />
                    </button>
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand font-display text-base font-bold">
                      {initialsOf(u.full_name || u.email || u.telegram_username)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-[15px] font-semibold leading-tight">
                      <span className="truncate">{name}</span>
                      {key === me && <span className="shrink-0 text-xs font-normal text-muted">(это вы)</span>}
                      {u.blocked && <span className="shrink-0 rounded-full bg-coral-soft px-1.5 py-px text-[11px] font-semibold text-coral-text">Заблокирован</span>}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted" title={contact}>
                      {ROLE[u.role]} · {VIA[u.auth_provider]}
                      {contact ? ` · ${contact}` : ''}
                      {seen ? ` · вход ${seen}` : ''}
                    </p>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setMenu(menu === key ? null : key)}
                      aria-label={`Действия: ${name}`}
                      aria-haspopup="menu"
                      aria-expanded={menu === key}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-cream hover:text-ink ${menu === key ? 'bg-cream text-ink' : ''}`}
                    >
                      <GearIcon />
                    </button>
                  )}
                </div>

                {menu === key && (
                  <div role="menu" aria-label={`Действия: ${name}`} className="absolute right-3 top-12 z-20 w-60 overflow-hidden rounded-2xl bg-white py-1 shadow-2xl ring-1 ring-line">
                    {u.role === 'admin' ? (
                      <MenuItem disabled={admins <= 1} onClick={() => (setAdmin(key, false), setMenu(null))}>
                        Снять права администратора
                      </MenuItem>
                    ) : (
                      !u.blocked && <MenuItem onClick={() => (setAdmin(key, true), setMenu(null))}>Сделать администратором</MenuItem>
                    )}
                    {plain &&
                      (u.blocked ? (
                        <MenuItem onClick={() => (setBlocked(key, false), setMenu(null))}>Разблокировать</MenuItem>
                      ) : (
                        <MenuItem danger onClick={() => (setConfirm(key), setDel(null), setMenu(null))}>
                          Заблокировать…
                        </MenuItem>
                      ))}
                    {plain && (
                      <MenuItem danger onClick={() => (setDel({ key }), setConfirm(null), setMenu(null))}>
                        Удалить пользователя…
                      </MenuItem>
                    )}
                  </div>
                )}

                {confirm === key && (
                  <div className="mt-2 rounded-xl bg-coral-soft p-2.5">
                    <p className="text-sm font-semibold">Заблокировать? Человек не сможет пользоваться сайтом, пока вы не разблокируете.</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => setBlocked(key, true)} className="btn-3d-danger h-9 flex-1 rounded-btn bg-coral-text text-sm font-semibold text-white">
                        Заблокировать
                      </button>
                      <button type="button" onClick={() => setConfirm(null)} className="btn-3d-light h-9 rounded-btn border border-line px-4 text-sm font-semibold">
                        Отмена
                      </button>
                    </div>
                  </div>
                )}

                {del?.key === key && (
                  <div role="alertdialog" aria-label={`Удалить ${name}?`} className="mt-2 rounded-xl bg-coral-soft p-2.5">
                    <p className="text-sm font-semibold">Удалить {name} навсегда? Пропадут профиль, объявления, брони, переписка и фото. Вернуть будет нельзя.</p>
                    <UserActiveBookings userId={key} />
                    {del.error && <p className="mt-1 text-sm text-coral-text">{del.error}</p>}
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={del.busy} onClick={() => void doDelete(key)} className="btn-3d-danger h-9 flex-1 rounded-btn bg-coral-text text-sm font-semibold text-white disabled:opacity-60">
                        {del.busy ? 'Удаляем…' : 'Удалить навсегда'}
                      </button>
                      <button type="button" disabled={del.busy} onClick={() => setDel(null)} className="btn-3d-light h-9 rounded-btn border border-line px-4 text-sm font-semibold disabled:opacity-60">
                        Отмена
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!dbOn() && <p className="mt-6 text-xs text-muted">Демо-режим: здесь те, кто входил в этом браузере. После подключения Supabase — все зарегистрированные.</p>}
      {photo && <PhotoView src={photo.src} name={photo.name} onClose={() => setPhoto(null)} />}
    </AdminShell>
  );
}

/** Пункт меню действий */
function MenuItem({ children, onClick, danger, disabled }: { children: React.ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={`block w-full px-4 py-2.5 text-left text-sm font-semibold transition hover:bg-cream disabled:opacity-40 disabled:hover:bg-transparent ${danger ? 'text-coral-text' : ''}`}
    >
      {children}
    </button>
  );
}

function GearIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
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
