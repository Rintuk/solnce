'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './auth';
import { dbOn, isTestBooking, sb } from './db';

/**
 * Отменённые поездки, которые гость убрал из своего списка (миграция 052).
 * Бронь остаётся в базе — у хозяина и в статистике ничего не меняется.
 * Тестовые брони и демо без базы — в этом браузере.
 */
const KEY = 'solnce-trips-hidden-v1';
const readLocal = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const writeLocal = (ids: string[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* хранилище недоступно */
  }
};

export function useHiddenTrips() {
  const { signedIn, user, profile } = useAuth();
  const uid = signedIn ? (user?.id ?? profile?.id ?? null) : null;
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  /** Для кого список загружен: пока не загружен — карточки не показываем, чтобы убранные не мелькали */
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    void (async () => {
      const ids = readLocal();
      const c = dbOn() ? sb() : null;
      if (c) {
        const { data, error } = await c.from('booking_hidden').select('booking_id');
        if (error) console.warn('[db] убранные поездки:', error.message);
        for (const r of (data ?? []) as { booking_id: string }[]) ids.push(r.booking_id);
      }
      if (!alive) return;
      setHidden(new Set(ids));
      setLoadedFor(uid);
    })();
    return () => {
      alive = false;
    };
  }, [uid]);

  /** Убрать (on) или вернуть поездки; false — база не приняла, список остался прежним */
  const setTripsHidden = useCallback(async (ids: string[], on: boolean): Promise<boolean> => {
    const apply = (v: boolean) =>
      setHidden((prev) => {
        const next = new Set(prev);
        for (const id of ids) {
          if (v) next.add(id);
          else next.delete(id);
        }
        return next;
      });
    apply(on);
    const c = dbOn() ? sb() : null;
    const remote = c ? ids.filter((id) => !isTestBooking({ id })) : [];
    if (c && remote.length) {
      const { error } = on
        ? await c.from('booking_hidden').upsert(remote.map((booking_id) => ({ booking_id })), { onConflict: 'user_id,booking_id', ignoreDuplicates: true })
        : await c.from('booking_hidden').delete().in('booking_id', remote);
      if (error) {
        console.warn('[db] убрать поездку:', error.message);
        apply(!on);
        return false;
      }
    }
    const local = ids.filter((id) => !remote.includes(id));
    if (local.length) {
      const rest = readLocal().filter((id) => !local.includes(id));
      writeLocal(on ? [...rest, ...local] : rest);
    }
    return true;
  }, []);

  return { hidden, ready: !uid || loadedFor === uid, setTripsHidden };
}
