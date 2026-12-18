'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { setBusyDates, setRoomBusy } from '@solnce/api-client';
import { dbOn, sb } from './db';

/*
 * Занятые ночи объявления из базы: закрытые хозяином + подтверждённые брони (миграция 034, listing_busy_dates).
 * Кладём их в api-client (getBlockedDates / rangeIsFree), а версия заставляет календарь и бронь перерисоваться.
 */
let version = 0;
const subs = new Set<() => void>();
const loaded = new Map<string, number>();
const FRESH_MS = 60_000;

function bump() {
  version++;
  subs.forEach((f) => f());
}

async function load(id: string) {
  const c = sb();
  if (!c) return;
  loaded.set(id, Date.now());
  const [{ data, error }, rooms] = await Promise.all([
    c.rpc('listing_busy_dates', { p_listing: id }),
    // номера пансионата: сколько номеров каждой категории занято по ночам (миграция 047)
    c.rpc('listing_room_busy', { p_listing: id }),
  ]);
  if (error) {
    // миграции 034 ещё нет — остаются даты, закрытые хозяином
    loaded.delete(id);
    return;
  }
  setBusyDates(id, ((data ?? []) as string[]).map((d) => String(d).slice(0, 10)));
  if (!rooms.error) {
    const busy: Record<string, Record<string, number>> = {};
    for (const r of (rooms.data ?? []) as { room_id: string; day: string; used: number }[]) {
      (busy[r.room_id] ??= {})[String(r.day).slice(0, 10)] = Number(r.used) || 0;
    }
    setRoomBusy(id, busy);
  }
  bump();
}

/** Подгрузить занятые ночи объявления; возвращает версию — меняется, когда даты пришли */
export function useBusyDates(id: string): number {
  const v = useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => version,
    () => 0,
  );
  useEffect(() => {
    if (!dbOn() || !id) return;
    const at = loaded.get(id);
    if (!at || Date.now() - at > FRESH_MS) void load(id);
  }, [id]);
  return v;
}
