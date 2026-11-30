'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { dbOn, sb } from './db';
import { useAuth } from './auth';

/**
 * Рекламные блоки на главной. Заводит и меняет администратор (раздел «Реклама»).
 * Пустой слот показывается заглушкой «Место для рекламы».
 * Демо: хранятся в этом браузере; после Supabase — таблица ads (миграция 004).
 */
export interface AdSlot {
  id: string;
  /** Пусто — показываем заглушку */
  title?: string;
  note?: string;
  /** Картинка: idb:<id> (загружена в админке) или путь /ads/… */
  image?: string;
  /** Ссылка рекламодателя (откроется в новой вкладке) */
  href?: string;
  /** Рекламодатель и срок — для администратора, гостям не показываются */
  advertiser?: string;
  until?: string;
  /** Выключен — показываем заглушку, данные сохраняются */
  paused?: boolean;
}

const KEY = 'solnce-ads-v1';
export const MAX_ADS = 6;
export const DEFAULT_ADS: AdSlot[] = [{ id: 'home-1' }, { id: 'home-2' }, { id: 'home-3' }];

/** Объявление показывается гостям: заполнено, не на паузе и срок не истёк */
export function adIsLive(ad: AdSlot, today = new Date().toISOString().slice(0, 10)): boolean {
  return !!(ad.title?.trim() && ad.href && !ad.paused && (!ad.until || ad.until >= today));
}

/** Ссылка рекламодателя: только http(s) */
export function safeAdHref(v: string): string | null {
  try {
    const u = new URL(v.trim().startsWith('http') ? v.trim() : `https://${v.trim()}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

function read(): AdSlot[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as AdSlot[]) : null;
    return Array.isArray(list) && list.length ? list : DEFAULT_ADS;
  } catch {
    return DEFAULT_ADS;
  }
}

/** Рекламные слоты + сохранение; изменения в соседней вкладке подхватываются */
type AdRow = { id: string; position: number; title: string | null; note: string | null; image: string | null; href: string | null; advertiser?: string | null; until?: string | null; paused?: boolean };
const fromRow = (r: AdRow): AdSlot => ({
  id: r.id,
  title: r.title ?? undefined,
  note: r.note ?? undefined,
  image: r.image ?? undefined,
  href: r.href ?? undefined,
  advertiser: r.advertiser ?? undefined,
  until: r.until ?? undefined,
  paused: r.paused ?? false,
});

export function useAds(): { ads: AdSlot[]; ready: boolean; saveAds: (next: AdSlot[]) => void } {
  const [ads, setAds] = useState<AdSlot[]>(DEFAULT_ADS);
  const [ready, setReady] = useState(false);
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const current = useRef<AdSlot[]>(DEFAULT_ADS);
  current.current = ads;
  useEffect(() => {
    // боевая версия: гостям — только действующая реклама (ads_public), администратору — все места
    if (dbOn()) {
      const c = sb();
      let alive = true;
      void (isAdmin ? c?.from('ads').select('*').order('position') : c?.from('ads_public').select('*'))?.then(({ data }) => {
        if (!alive) return;
        const list = ((data ?? []) as AdRow[]).map(fromRow);
        // свободные места до трёх — заглушки «Место для рекламы»
        const filled = isAdmin && list.length ? list : [...list, ...DEFAULT_ADS].slice(0, Math.max(3, list.length));
        setAds(filled);
        setReady(true);
      });
      return () => {
        alive = false;
      };
    }
    setAds(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === KEY && setAds(read());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const saveAds = useCallback((next: AdSlot[]) => {
    if (dbOn()) {
      const c = sb();
      const keep = new Set(next.map((a) => a.id));
      const removed = current.current.filter((a) => !keep.has(a.id)).map((a) => a.id);
      setAds(next);
      void c
        ?.from('ads')
        .upsert(
          next.map((a, i) => ({
            id: a.id,
            position: i,
            title: a.title?.trim() || null,
            note: a.note?.trim() || null,
            image: a.image ?? null,
            href: a.href ?? null,
            advertiser: a.advertiser?.trim() || null,
            until: a.until || null,
            paused: !!a.paused,
          })),
        )
        .then(({ error }) => error && console.warn('[db] реклама:', error.message));
      if (removed.length) void c?.from('ads').delete().in('id', removed);
      return;
    }
    setAds(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* хранилище недоступно */
    }
  }, []);
  return { ads, ready, saveAds };
}
