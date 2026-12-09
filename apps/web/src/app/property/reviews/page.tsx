'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { getProperty } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { ListingReviews } from '@/components/reviews/ListingReviews';
import { useAuth } from '@/lib/auth';
import { useApp } from '@/lib/store';
import { isOwn } from '@/lib/listings';
import { routes } from '@/lib/routes';
import { AfterPause } from '@/components/AfterPause';

/** Все отзывы объявления: /property/reviews?id=… */
export default function AllReviewsPage() {
  return (
    <Suspense fallback={<p className="py-24 text-center text-muted">Загружаем…</p>}>
      <AllReviews />
    </Suspense>
  );
}

function AllReviews() {
  const sp = useSearchParams();
  const raw = sp.get('id') ?? '';
  const id = /^[a-z0-9-]{2,64}$/.test(raw) ? raw : '';
  const { listings, ready } = useApp();
  const { profile } = useAuth();
  const p = id ? getProperty(id) : undefined;

  if (!ready) return <div className="mx-auto mt-10 h-40 max-w-[900px] animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;
  if (!p)
    return (
      <AfterPause>
        <div className="mx-auto max-w-[900px] px-4 py-16 text-center">
          <p className="font-display text-2xl font-bold">Объявление не найдено</p>
          <Link href="/" className="mt-4 inline-block font-semibold text-teal-text underline underline-offset-2">
            К поиску
          </Link>
        </div>
      </AfterPause>
    );

  return (
    <div className="mx-auto max-w-[900px] px-4 pb-16 pt-4 md:px-8">
      <Link href={routes.property(p.id)} className="inline-flex h-11 items-center gap-1.5 rounded-full pr-3 text-sm font-semibold hover:bg-white">
        <Icon name="back" size={20} /> К объявлению
      </Link>
      <Link href={routes.property(p.id)} className="mt-2 flex items-center gap-3 rounded-card bg-white p-3 shadow-soft">
        <PropertyPhoto src={p.images?.[0]} tone={p.photos[0]} variant={2} className="h-14 w-16 shrink-0 rounded-xl" />
        <span className="min-w-0">
          <span className="block truncate font-display font-semibold">{p.title}</span>
          <span className="block text-sm text-muted">{p.city}</span>
        </span>
      </Link>
      <div className="mt-6">
        <ListingReviews p={p} mine={isOwn(listings, profile?.id, p.id)} />
      </div>
    </div>
  );
}
