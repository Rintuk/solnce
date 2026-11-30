'use client';

import { useMemo } from 'react';
import type { HostListing } from '@solnce/types';
import { getProperty, hostPropertyIds } from '@solnce/api-client';
import { useApp } from './store';
import { useAuth } from './auth';
import { fromProperty, ownItems } from './listings';
import { useViews } from './views';

/** Объекты текущего хозяина и действия с ними */
export function useOwnListings() {
  const { listings, ready, saveListing, removeListing, bookings } = useApp();
  const { profile, loading } = useAuth();
  const views = useViews();
  const ownerId = profile?.id;
  // настоящие просмотры и запросы, а не придуманные цифры
  const items = useMemo(
    () =>
      ownItems(listings, ownerId).map((i) => ({
        ...i,
        views: views[i.id]?.length ?? 0,
        requests: bookings.filter((b) => b.propertyId === i.id).length,
      })),
    [listings, ownerId, views, bookings],
  );
  return { items, ready: ready && !loading, ownerId, hostName: profile?.full_name ?? '', listings, saveListing, removeListing };
}

/**
 * Объявление для редактирования: сохранённое в браузере или копия объекта-примера.
 * undefined — ещё загружается, null — не найдено или не принадлежит хозяину.
 */
export function useEditableListing(id: string): HostListing | null | undefined {
  const { listings, ready, ownerId, hostName } = useOwnListings();
  return useMemo(() => {
    if (!ready) return undefined;
    if (!ownerId) return null;
    const saved = listings.find((l) => l.id === id && l.ownerId === ownerId && l.status !== 'deleted');
    if (saved) return saved;
    // объекты-примеры принадлежат только демо-хозяину (id «demo»), другим хозяевам их не редактировать
    if (ownerId === 'demo' && hostPropertyIds.includes(id) && !listings.some((l) => l.id === id)) {
      const p = getProperty(id);
      return p ? fromProperty(p, ownerId, hostName) : null;
    }
    return null;
  }, [ready, ownerId, hostName, listings, id]);
}
