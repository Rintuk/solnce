'use client';

import { useCallback, useEffect, useState } from 'react';
import { demoUserKey, readDemoUsers, useAuth, writeDemoUsers, type DemoUsers, type Profile } from './auth';
import { dbOn, sb } from './db';

/**
 * Пользователи для админки: в боевой версии — таблица profiles (видна только администратору),
 * в демо — те, кто входил в этом браузере. Ключ — id (база) или почта/Telegram (демо).
 */
export function useUsers() {
  const { profile } = useAuth();
  const [users, setUsers] = useState<DemoUsers>({});
  const [ready, setReady] = useState(false);
  const db = dbOn();
  const me = profile ? (db ? profile.id : demoUserKey(profile)) : '';

  const load = useCallback(async () => {
    if (!db) {
      setUsers(readDemoUsers());
      setReady(true);
      return;
    }
    const { data, error } = await sb()!.from('profiles').select('*').order('created_at', { ascending: false }).limit(5000);
    if (error) console.warn('[db] profiles:', error.message);
    const out: DemoUsers = {};
    for (const r of (data ?? []) as (Profile & { created_at?: string; updated_at?: string })[]) out[r.id] = { ...r, lastSeen: r.updated_at ?? r.created_at };
    setUsers(out);
    setReady(true);
  }, [db]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Изменить пользователя (роль или блокировку); база проверит, что это делает администратор */
  const patch = useCallback(
    async (key: string, change: Partial<Pick<Profile, 'role' | 'blocked' | 'bonus_tester'>>) => {
      if (!db) {
        const next = { ...readDemoUsers() };
        if (!next[key]) return;
        next[key] = { ...next[key], ...change };
        writeDemoUsers(next);
        setUsers(next);
        return;
      }
      setUsers((u) => (u[key] ? { ...u, [key]: { ...u[key], ...change } } : u));
      const { error } = await sb()!.from('profiles').update(change).eq('id', key);
      if (error) {
        console.warn('[db] профиль:', error.message);
        void load();
      }
    },
    [db, load],
  );

  /** Удалить пользователя навсегда (со всеми объявлениями, бронями, сообщениями и фото) */
  const remove = useCallback(
    async (key: string): Promise<{ error?: string }> => {
      if (!db) {
        const next = { ...readDemoUsers() };
        delete next[key];
        writeDemoUsers(next);
        setUsers(next);
        return {};
      }
      const c = sb()!;
      const { error } = await c.rpc('admin_delete_user', { p_user: key });
      if (error) {
        console.warn('[db] удаление пользователя:', error.message);
        const known = ['Сначала снимите', 'Себя удалить', 'не найден'].some((s) => error.message.includes(s));
        return { error: known ? error.message : 'Не удалось удалить. Попробуйте ещё раз' };
      }
      // фото человека (папка = id пользователя) — только после удаления: не удалось удалить — фото целы
      for (const bucket of ['avatars', 'listing-photos']) {
        try {
          const { data } = await c.storage.from(bucket).list(key, { limit: 1000 });
          const paths = (data ?? []).map((f) => `${key}/${f.name}`);
          if (paths.length) await c.storage.from(bucket).remove(paths);
        } catch {
          /* не мешает удалению */
        }
      }
      setUsers((u) => {
        const next = { ...u };
        delete next[key];
        return next;
      });
      return {};
    },
    [db],
  );

  return { users, ready, me, patch, remove };
}
