'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import type { Property } from '@solnce/types';
import { approxLocation, placeDistance, formatPrice, formatPricePin } from '@solnce/api-client';
import { BrandMap, type MapPin } from './BrandMap';
import { PropertyPhoto } from './PropertyPhoto';
import { Rating } from './PropertyCard';
import { routes } from '@/lib/routes';

/** Карта поиска: метки с ценами в районе объекта (точный адрес хозяин пришлёт после подтверждения брони) */
export function MapView({
  items,
  selected,
  onSelect,
  className = '',
  mapClassName = 'h-[60vh]',
}: {
  items: Property[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  className?: string;
  /** Высота самой карты — карточка под ней её не уменьшает */
  mapClassName?: string;
}) {
  const pins = useMemo<MapPin[]>(
    () =>
      items.map((p) => {
        const loc = approxLocation(p);
        return { id: p.id, lat: loc.lat, lng: loc.lng, label: formatPricePin(p.pricePerNight), top: !!p.frame, ariaLabel: `${p.title}, ${formatPrice(p.pricePerNight)} за сутки` };
      }),
    [items],
  );
  const current = items.find((p) => p.id === selected);

  return (
    // На телефоне карточка выбранного варианта — под картой (карта не перекрывается), на большом экране — поверх в углу
    <div className={`relative flex flex-col ${className}`}>
      <div className={`relative ${mapClassName}`}>
        <BrandMap pins={pins} selected={selected} onSelect={onSelect} className="absolute inset-0" ariaLabel="Карта вариантов" />
      </div>
      {current && (
        <Link
          href={routes.property(current.id)}
          className="mt-3 flex shrink-0 gap-3 rounded-card bg-white p-2.5 shadow-soft lg:absolute lg:bottom-8 lg:right-4 lg:z-20 lg:mt-0 lg:w-80"
        >
          <PropertyPhoto src={current.images?.[0]} tone={current.photos[0]} variant={current.title.length} className="h-24 w-28 shrink-0 rounded-xl" />
          <div className="flex min-w-0 flex-col justify-center gap-1">
            <span className="truncate font-display font-semibold">{current.title}</span>
            <span className="text-xs text-muted">
              {current.city} · {placeDistance(current)}
            </span>
            <Rating value={current.rating} count={current.reviewsCount} />
            <span className="font-bold">
              {formatPrice(current.pricePerNight)} <span className="text-xs font-normal text-muted">/ сутки</span>
            </span>
          </div>
        </Link>
      )}
    </div>
  );
}
