'use client';

import { useMemo } from 'react';
import { HostShell } from '@/components/host/HostShell';
import { OccupancyBoard } from '@/components/host/OccupancyBoard';
import { useApp } from '@/lib/store';
import { useOwnListings } from '@/lib/useOwnListings';

/** «Занятость»: все объекты хозяина на одном экране — сегодня и шахматка на две недели */
export default function OccupancyPage() {
  const { bookings } = useApp();
  const { items, ready, saveListing } = useOwnListings();
  const all = useMemo(() => items.flatMap((i) => (i.listing && (i.status === 'published' || i.status === 'hidden') ? [i.listing] : [])), [items]);
  return (
    <HostShell title="Занятость" subtitle="Все объекты на одном экране">
      <OccupancyBoard all={all} bookings={bookings} ready={ready} saveListing={saveListing} />
    </HostShell>
  );
}
