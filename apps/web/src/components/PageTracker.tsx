'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { track } from '@/lib/track';

/** Учёт открытых страниц для панели администратора (обезличенно, см. lib/track.ts) */
export function PageTracker() {
  const path = usePathname();
  useEffect(() => {
    if (path) track('page', { path });
  }, [path]);
  return null;
}
