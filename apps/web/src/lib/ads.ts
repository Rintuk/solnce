'use client';

import { useCallback, useEffect, useState } from 'react';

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
export function useAds(): { ads: AdSlot[]; ready: boolean; saveAds: (next: AdSlot[]) => void } {
  const [ads, setAds] = useState<AdSlot[]>(DEFAULT_ADS);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setAds(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === KEY && setAds(read());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const saveAds = useCallback((next: AdSlot[]) => {
    setAds(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* хранилище недоступно */
    }
  }, []);
  return { ads, ready, saveAds };
}
