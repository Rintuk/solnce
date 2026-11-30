'use client';

import { useMemo } from 'react';
import type { HostListing } from '@solnce/types';
import { getProperty, hostPropertyIds } from '@solnce/api-client';
import { useApp } from './store';
import { useAuth } from './auth';
import { fromProperty, ownItems } from './listings';

/** Объекты текущего хозяина и действия с ними */
export function useOwnListings() {
  const { listings, ready, saveListing, removeListing } = useApp();
  const { profile, loading } = useAuth();
  const ownerId = profile?.id;
  const items = useMemo(() => ownItems(listings, ownerId), [listings, ownerId]);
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
    if (hostPropertyIds.includes(id) && !listings.some((l) => l.id === id)) {
      const p = getProperty(id);
      return p ? fromProperty(p, ownerId, hostName) : null;
    }
    return null;
  }, [ready, ownerId, hostName, listings, id]);
}
