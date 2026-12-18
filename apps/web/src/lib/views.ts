'use client';

import { useEffect, useState } from 'react';
import { addViewDb, dbOn, fetchViews } from './db';
import { isStaffBrowser, track } from './track';

/**
 * Просмотры объявлений для статистики хозяина: даты просмотров по объявлению.
 * Демо: в этом браузере; после Supabase — таблица событий.
 */
const KEY = 'solnce-views-v1';
type Views = Record<string, string[]>;

function read(): Views {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as Views) : {};
  } catch {
    return {};
  }
}

/** Засчитать просмотр (не чаще раза в 30 минут на объявление в этой вкладке) */
export function recordView(propertyId: string) {
  try {
    if (isStaffBrowser()) return; // администратор — не посетитель
    const mark = `solnce-viewed-${propertyId}`;
    const last = Number(sessionStorage.getItem(mark) ?? 0);
    if (Date.now() - last < 30 * 60 * 1000) return;
    sessionStorage.setItem(mark, String(Date.now()));
    track('listing_view', { listingId: propertyId });
    if (dbOn()) {
      void addViewDb(propertyId);
      return;
    }
    const v = read();
    v[propertyId] = [...(v[propertyId] ?? []), new Date().toISOString()].slice(-5000);
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* хранилище недоступно — просмотр не считаем */
  }
}

export function useViews(): Views {
  const [v, setV] = useState<Views>({});
  useEffect(() => {
    // боевая версия: база отдаёт просмотры только объявлений этого хозяина
    if (dbOn()) {
      let alive = true;
      void fetchViews().then((x) => alive && setV(x));
      return () => {
        alive = false;
      };
    }
    setV(read());
    const on = (e: StorageEvent) => e.key === KEY && setV(read());
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);
  return v;
}
