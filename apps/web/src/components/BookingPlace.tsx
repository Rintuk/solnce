'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { fetchBookingPlace, routeLinks, type BookingPlace as Place } from '@/lib/contact';

/** Место после подтверждения брони: адрес, «Как добраться» и маршрут в навигаторе */
export function BookingPlace({ bookingId }: { bookingId: string }) {
  const [place, setPlace] = useState<Place | null>(null);
  useEffect(() => {
    let alive = true;
    void fetchBookingPlace(bookingId).then((p) => alive && setPlace(p));
    return () => {
      alive = false;
    };
  }, [bookingId]);
  if (!place || (!place.address && !place.directions && !place.pinned)) return null;
  return <PlaceDetails place={place} />;
}

export function PlaceDetails({ place }: { place: Place }) {
  return (
    <div className="mt-2 space-y-1.5 text-sm">
      {place.address && (
        <p className="flex items-start gap-1.5">
          <Icon name="pin" size={15} className="mt-0.5 shrink-0 text-teal-text" />
          <span>{place.address}</span>
        </p>
      )}
      {place.directions && (
        <p className="whitespace-pre-line rounded-xl bg-cream px-3 py-2 leading-snug">
          <span className="block text-xs font-semibold text-muted">Как добраться</span>
          {place.directions}
        </p>
      )}
      {place.pinned && place.lat != null && place.lng != null && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted">Маршрут:</span>
          {routeLinks(place.lat, place.lng).map((r) => (
            <a key={r.label} href={r.href} target="_blank" rel="noopener noreferrer" className="rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-semibold text-teal-text hover:brightness-95">
              {r.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
