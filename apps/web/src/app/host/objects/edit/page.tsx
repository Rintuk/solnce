'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { HostShell } from '@/components/host/HostShell';
import { ListingEditor } from '@/components/host/ListingEditor';
import { Kapi } from '@/components/kapi/Kapi';
import { useEditableListing } from '@/lib/useOwnListings';
import { AfterPause } from '@/components/AfterPause';

/** Редактор объявления по шагам: /host/objects/edit?id=…&step=place|photos|about|… */
export default function EditListingPage() {
  return (
    <Suspense fallback={<p className="py-20 text-center text-muted">Загружаем…</p>}>
      <EditListing />
    </Suspense>
  );
}

function EditListing() {
  const id = useSearchParams().get('id') ?? '';
  const listing = useEditableListing(id);
  return (
    <HostShell bare>
      {listing === undefined ? (
        <p className="py-20 text-center text-muted">Загружаем…</p>
      ) : listing === null ? (
        <AfterPause>
          <NotFound />
        </AfterPause>
      ) : (
        <Suspense>
          {/* key: при смене объявления редактор начинает с чистого состояния */}
          <ListingEditor key={listing.id} initial={listing} />
        </Suspense>
      )}
    </HostShell>
  );
}

function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
      <Kapi pose="empty" height={140} />
      <h1 className="mt-4 font-display text-2xl font-bold">Объявление не найдено</h1>
      <p className="mt-2 text-muted">Возможно, оно удалено или принадлежит другому хозяину.</p>
      <Link href="/host/objects" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
        Мои объекты
      </Link>
    </div>
  );
}
