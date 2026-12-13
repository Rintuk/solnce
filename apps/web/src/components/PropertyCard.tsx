import Link from 'next/link';
import type { Property } from '@solnce/types';
import { formatMeters, formatPrice, getHost, placeDistance } from '@solnce/api-client';
import { PropertyPhoto } from './PropertyPhoto';
import { FavoriteButton } from './FavoriteButton';
import { Icon } from './Icon';
import { routes } from '@/lib/routes';
import { FRAMES, frameStyle } from '@/lib/frames';

export function Rating({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold">
      <Icon name="star" size={15} filled className="text-[#E8A33D]" />
      {/* у нового объявления ещё нет отзывов */}
      {value > 0 ? value.toFixed(2).replace('.', ',') : 'Новое'}
      {count != null && count > 0 && <span className="font-normal text-muted">({count})</span>}
    </span>
  );
}

/** Короткая подпись расстояния до моря для тесной панели */
function shortDistance(p: { beachDistanceM: number; landmark?: string; landmarkM?: number }): string {
  if (p.landmark && p.landmarkM != null) return `${formatMeters(p.landmarkM)} до ${p.landmark}`;
  const m = p.beachDistanceM;
  if (m === 0) return 'у воды';
  return formatMeters(m);
}

/** Стекло поверх фото: тёмная полупрозрачная подложка с размытием — белый текст читается на любом снимке */
const GLASS = 'border border-white/35 bg-[rgba(10,47,53,0.38)] backdrop-blur-md';

/** Карточка объекта: фото на всю карточку и стеклянная инфо-панель поверх */
/** linkQuery — даты и гости из поиска, чтобы объявление открылось с ними */
export function PropertyCard(props: { property: Property; compact?: boolean; linkQuery?: string }) {
  const frame = props.property.frame;
  if (!frame) return <CardBody {...props} />;
  // Платное выделение: узорная полоса вокруг карточки и подпись «Спецпредложение» на нижнем краю (честно: выделил хозяин, а не «лучший» по нашей оценке)
  return (
    <div className="relative rounded-[30px] p-[7px] shadow-[0_8px_22px_rgba(10,47,53,0.22)] ring-1 ring-black/10" style={frameStyle(frame)}>
      {/* в рамке места меньше — расстояние не показываем, чтобы не обрезалось («5…») */}
      {/* тонкий светлый зазор (~1 мм) между узором и фото — как паспарту у картины */}
      <div className="rounded-[23px] bg-[#FFFDF8] p-[3px] [&>article]:rounded-[20px] [&>article]:shadow-none">
        <CardBody {...props} noDistance />
      </div>
      <span
        className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3.5 py-1 text-[13px] font-semibold text-[#fff] ring-2 ring-[rgb(255_255_255/0.85)]"
        style={{ backgroundColor: FRAMES[frame].bg }}
      >
        Спецпредложение!
      </span>
    </div>
  );
}

function CardBody({ property, compact = false, linkQuery = '', noDistance = false }: { property: Property; compact?: boolean; linkQuery?: string; noDistance?: boolean }) {
  const host = getHost(property.hostId);
  return (
    <article className="group relative overflow-hidden rounded-[24px] shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(10,47,53,0.16)]">
      <Link href={routes.property(property.id, linkQuery)} className="block focus-visible:outline-2 focus-visible:outline-teal">
        <div className={`relative ${compact ? 'aspect-[4/3]' : 'aspect-[10/9]'}`}>
          <PropertyPhoto
            src={property.images?.[0]}
            tone={property.photos[0]}
            variant={property.title.length}
            label={property.title}
            className="absolute inset-0 transition duration-500 group-hover:scale-[1.03]"
          />

          {host?.superhost && (
            <span className={`absolute left-3 top-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-white ${GLASS}`}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="9" r="5.5" />
                <path d="M9.5 9l1.7 1.7L14.8 7.2M8.5 13.8L7 21l5-2.5 5 2.5-1.5-7.2" />
              </svg>
              Суперхозяин
            </span>
          )}

          <div className={`absolute inset-x-3 bottom-3 flex flex-col gap-2 rounded-[18px] px-4 py-3 text-white ${GLASS}`}>
            <h3 className="truncate font-display text-[18px] font-semibold leading-snug [text-shadow:0_1px_2px_rgba(10,47,53,0.35)]">{property.title}</h3>
            <div className="flex items-center justify-between gap-2">
              {/* справа налево: оценка всегда видна; расстояние, которое не помещается целиком, уходит на скрытую вторую строку */}
              <p className="flex h-6 min-w-0 flex-1 flex-row-reverse flex-wrap items-center justify-end gap-x-1 overflow-hidden text-[13px] text-white/95" title={placeDistance(property)}>
                <span className="sr-only">{placeDistance(property)}</span>
                <span className="flex h-6 shrink-0 items-center gap-1">
                  <span className="text-[16px] font-semibold">{property.rating > 0 ? property.rating.toFixed(2).replace('.', ',') : 'новое'}</span>
                  <Icon name="star" size={17} filled className="shrink-0 text-[#F4BE4B]" />
                </span>
                {!noDistance && (
                  <span className="flex h-6 shrink-0 items-center gap-1 whitespace-nowrap" aria-hidden="true">
                    {property.landmark && property.landmarkM != null ? (
                      <Icon name="pin" size={15} className="shrink-0" />
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0">
                        <path d="M2 10c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.5 5 0M2 16c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.5 5 0" />
                      </svg>
                    )}
                    {shortDistance(property)} ·
                  </span>
                )}
              </p>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-[linear-gradient(180deg,#FF8466_0%,#F2573A_100%)] px-3 py-1.5 text-[15px] font-bold shadow-[0_6px_14px_rgba(242,87,58,0.35)]">
                {formatPrice(property.pricePerNight)} <span className="text-[12px] font-medium text-white/90">/ ночь</span>
              </span>
            </div>
          </div>
        </div>
        <span className="sr-only">
          {property.city}, {property.country}. {property.tags.join(', ')}.
        </span>
      </Link>
      <FavoriteButton id={property.id} glass className="absolute right-3 top-3" />
    </article>
  );
}
