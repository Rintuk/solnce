import Link from 'next/link';
import type { Property } from '@solnce/types';
import { formatMeters, formatNumber, formatPrice, getHost, hasRooms, placeDistance, plural, roomsSummary } from '@solnce/api-client';
import type { PropertyType } from '@solnce/types';
import { CardPhotos } from './CardPhotos';
import { FavoriteButton } from './FavoriteButton';
import { Icon } from './Icon';
import { ShowcaseBadge } from './ShowcaseBadge';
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

/** Карточка объекта: фото и подпись (название, оценка, цена) — вид задаёт CARD_INFO ниже */
/** linkQuery — даты и гости из поиска, чтобы объявление открылось с ними */
export function PropertyCard(props: { property: Property; compact?: boolean; linkQuery?: string }) {
  const frame = props.property.frame;
  if (!frame) return <CardBody {...props} />;
  // Платное выделение: узорная полоса вокруг карточки и подпись «Спецпредложение» на нижнем краю (честно: выделил хозяин, а не «лучший» по нашей оценке)
  return (
    <div className="relative h-full rounded-[30px] p-[7px] shadow-[0_8px_22px_rgba(10,47,53,0.22)] ring-1 ring-black/10" style={frameStyle(frame)}>
      {/* в рамке места меньше — расстояние не показываем, чтобы не обрезалось («5…») */}
      {/* тонкий светлый зазор (~1 мм) между узором и фото — как паспарту у картины */}
      <div className="h-full rounded-[23px] bg-[#FFFDF8] p-[3px] [&>article]:rounded-[20px] [&>article]:shadow-none">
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

/**
 * Где подпись карточки (название, оценка, цена):
 * 'below' — под фото на светлой подложке, фото ниже по высоте и ничем не закрыто (с 17.12.2026);
 * 'overlay' — прежний вид: стеклянная плашка поверх фото. Откат — поменять значение на 'overlay'.
 */
const CARD_INFO: 'below' | 'overlay' = 'below';

function CardBody(props: { property: Property; compact?: boolean; linkQuery?: string; noDistance?: boolean }) {
  return CARD_INFO === 'below' ? <CardBodyBelow {...props} /> : <CardBodyOverlay {...props} />;
}

/** Значок «Суперхозяин» в левом верхнем углу фото */
function SuperhostBadge() {
  return (
    <span className={`absolute left-3 top-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-white ${GLASS}`}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="9" r="5.5" />
        <path d="M9.5 9l1.7 1.7L14.8 7.2M8.5 13.8L7 21l5-2.5 5 2.5-1.5-7.2" />
      </svg>
      Суперхозяин
    </span>
  );
}

/** Тип жилья по-русски для подписи под названием */
const TYPE_LABEL: Record<PropertyType, string> = {
  apartment: 'Квартира',
  townhouse: 'Таунхаус',
  house: 'Коттедж',
  yurt: 'Юрта',
  tent: 'Палатка',
  hotel: 'Гостиница',
  guesthouse: 'Гостевой дом',
  aparthotel: 'Апарт-отель',
  pension: 'Пансионат',
  recreation: 'Зона отдыха',
  hostel: 'Хостел',
};
const typeLabel = (t: PropertyType) => TYPE_LABEL[t] ?? 'Жильё';

/** Новый вид: фото сверху (ниже по высоте), подпись под ним — фото ничем не перекрыто */
function CardBodyBelow({ property, compact = false, linkQuery = '' }: { property: Property; compact?: boolean; linkQuery?: string; noDistance?: boolean }) {
  const host = getHost(property.hostId);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[24px] bg-white shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(10,47,53,0.16)]">
      <Link href={routes.property(property.id, linkQuery)} className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-teal">
        <div className={`relative shrink-0 overflow-hidden ${compact ? 'aspect-[16/10]' : 'aspect-[4/3]'}`}>
          <CardPhotos listingId={property.id} images={property.images} tones={property.photos} variant={property.title.length} title={property.title} />
          <ShowcaseBadge id={property.id} glass={GLASS}>{host?.superhost && <SuperhostBadge />}</ShowcaseBadge>
        </div>
        <div className="flex flex-1 flex-col px-3.5 pb-3 pt-2.5">
          <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-ink">{property.title}</h3>
          <p className="mt-0.5 truncate text-[13px] leading-snug text-muted">
            {typeLabel(property.type)} · {property.city}
          </p>
          <p className="truncate text-[13px] leading-snug text-muted">
            {[property.areaM2 > 0 && `${property.areaM2} м²`, hasRooms(property) ? roomsSummary(property, false) : property.guestsMax > 0 && `до ${property.guestsMax} ${plural(property.guestsMax, ['гостя', 'гостей', 'гостей'])}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[13px] leading-snug text-muted">
            <Icon name="star" size={14} filled className="shrink-0 text-[#F4BE4B]" />
            {property.rating > 0 ? (
              <>
                <span className="font-semibold text-ink">{property.rating.toFixed(1).replace('.', ',')}</span>
                {property.reviewsCount > 0 && <span>· {property.reviewsCount} {plural(property.reviewsCount, ['отзыв', 'отзыва', 'отзывов'])}</span>}
              </>
            ) : (
              <span className="font-semibold text-ink">Новое</span>
            )}
          </p>
          {/* цена прижата к низу — у карточек в ряду она на одной линии */}
          <div className="mt-auto pt-2.5">
            <div className="border-t border-line" />
            <p className="mt-2 text-right text-[13px] leading-tight text-ink">
              от <span className="text-[20px] font-bold">{formatNumber(property.pricePerNight)}</span> сом
            </p>
            <p className="text-right text-[12px] text-muted">сутки</p>
          </div>
        </div>
        <span className="sr-only">{placeDistance(property)}</span>
        <span className="sr-only">
          {property.city}, {property.country}. {property.tags.join(', ')}.
        </span>
      </Link>
      <FavoriteButton id={property.id} glass className="absolute right-3 top-3" />
    </article>
  );
}

/** Прежний вид (до 17.12.2026): фото на всю карточку и стеклянная инфо-панель поверх */
function CardBodyOverlay({ property, compact = false, linkQuery = '', noDistance = false }: { property: Property; compact?: boolean; linkQuery?: string; noDistance?: boolean }) {
  const host = getHost(property.hostId);
  return (
    <article className="group relative overflow-hidden rounded-[24px] shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(10,47,53,0.16)]">
      <Link href={routes.property(property.id, linkQuery)} className="block focus-visible:outline-2 focus-visible:outline-teal">
        <div className={`relative ${compact ? 'aspect-[4/3]' : 'aspect-[10/9]'}`}>
          <CardPhotos listingId={property.id} images={property.images} tones={property.photos} variant={property.title.length} title={property.title}>
            <div className={`flex w-full flex-col gap-2 rounded-[18px] px-4 py-3 text-white ${GLASS}`}>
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
                <span className="shrink-0 whitespace-nowrap rounded-full bg-[linear-gradient(var(--act-dir),var(--act-from)_0%,var(--act-to)_100%)] px-3 py-1.5 text-[15px] font-bold shadow-[0_6px_14px_var(--act-glow)]">
                  {(property.rooms?.length ?? 0) > 0 && <span className="text-[12px] font-medium text-white/90">от </span>}
                  {formatPrice(property.pricePerNight)} <span className="text-[12px] font-medium text-white/90">/ сутки</span>
                </span>
              </div>
            </div>
          </CardPhotos>

          <ShowcaseBadge id={property.id} glass={GLASS}>{host?.superhost && <SuperhostBadge />}</ShowcaseBadge>
        </div>
        <span className="sr-only">
          {property.city}, {property.country}. {property.tags.join(', ')}.
        </span>
      </Link>
      <FavoriteButton id={property.id} glass className="absolute right-3 top-3" />
    </article>
  );
}
