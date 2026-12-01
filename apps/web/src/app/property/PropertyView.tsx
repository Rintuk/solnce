'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { AmenityId, Property } from '@solnce/types';
import {
  APPROX_RADIUS_M,
  approxLocation,
  circlePolygon,
  houseRules,
  propertyExperiences,
  formatDistance,
  formatNumber,
  formatRange,
  formatPrice,
  getAmenity,
  getHost,
  getProperty,
  getReviews,
  guestsLabel,
  rangeIsFree,
  toISODate,
  startOfToday,
  getLocalListing,
  plural,
  quote,
  suggestDates,
} from '@solnce/api-client';
import { BrandMap } from '@/components/BrandMap';
import { Calendar, type Range } from '@/components/Calendar';
import { FavoriteButton } from '@/components/FavoriteButton';
import { ReportListing } from '@/components/ReportListing';
import { Icon, KitIcon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { Rating } from '@/components/PropertyCard';
import { TactileButton } from '@/components/TactileButton';
import { Stepper } from '@/components/Stepper';
import { Kapi, experiencePose, isKapiPose } from '@/components/kapi/Kapi';
import { useAuth, useRole } from '@/lib/auth';
import { useApp } from '@/lib/store';
import { isOwn } from '@/lib/listings';
import { routes } from '@/lib/routes';
import { chatId } from '@/lib/chats';
import { recordView, useViews } from '@/lib/views';
import { TEST_SHOWCASE_BOOKING, isShowcase } from '@/lib/db';
import { OfferBanner } from '@/components/OfferBanner';
import { BRAND } from '@/lib/brand';
import { ReviewCard, ScoreBars, Stars } from '@/components/reviews/Reviews';
import { formatRating, scoreAverages, useListingReviews } from '@/lib/reviews';

const AMENITY_ICON: Partial<Record<AmenityId, string>> = {
  private_pool: 'icon_pool',
  beach_first_line: 'icon_beachfront',
  surf_rental: 'icon_surf',
  outdoor_shower: 'icon_pool',
  fast_wifi: 'icon_chat',
  air_conditioning: 'icon_villa',
  kitchen: 'icon_villa',
  parking: 'icon_bungalow',
};

/**
 * Страница объекта. Объявления, созданные хозяином в приложении, живут пока в браузере —
 * поэтому сначала ждём загрузки данных, а черновики и скрытые показываем только владельцу.
 */
/** Даты и гости из поиска (ссылка с карточки) */
export interface SearchContext {
  checkIn?: string | null;
  checkOut?: string | null;
  guests?: number | null;
}

export function PropertyView({ id, search, offerId }: { id: string; search?: SearchContext; offerId?: string | null }) {
  const { ready, listings } = useApp();
  const { profile } = useAuth();
  const p = getProperty(id);
  const local = getLocalListing(id);
  const mine = isOwn(listings, profile?.id, id);
  if (!p || local?.status === 'deleted') {
    if (!ready) return <p className="py-24 text-center text-muted">Загружаем…</p>;
    return <Gone title="Объявление не найдено" text="Возможно, хозяин его удалил." />;
  }
  // администратор видит любое объявление (в том числе снятое) — для модерации
  if (local && local.status !== 'published' && !mine && profile?.role !== 'admin') return <Gone title="Объявление снято с публикации" text="Хозяин временно убрал его из поиска." />;
  return <PropertyContent id={id} mine={mine} search={search} offerId={offerId} />;
}

function Gone({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-5 py-16 text-center">
      <Kapi pose="empty" height={140} />
      <h1 className="mt-4 font-display text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-muted">{text}</p>
      <Link href="/" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
        К поиску жилья
      </Link>
    </div>
  );
}

function PropertyContent({ id, mine, search, offerId }: { id: string; mine: boolean; search?: SearchContext; offerId?: string | null }) {
  const p = getProperty(id)!;
  const { profile } = useAuth();
  const { bookings } = useApp();
  const host = getHost(p.hostId)!;
  const reviews = getReviews(p.id);
  const [photo, setPhoto] = useState(0);
  const [tourOpen, setTourOpen] = useState(false);
  // даты из поиска, если они свободны, в будущем и не короче минимума; иначе — ближайшие свободные
  const [range, setRange] = useState<Range>(() => {
    const ci = search?.checkIn;
    const co = search?.checkOut;
    const minN = p.minNights ?? 1;
    if (ci && co && ci >= toISODate(startOfToday()) && co > ci && rangeIsFree(p.id, ci, co) && diffNights(ci, co) >= minN) return { checkIn: ci, checkOut: co };
    return suggestDates(p.id, Math.max(6, minN));
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [guests, setGuests] = useState(() => ({ adults: Math.max(1, Math.min(search?.guests ?? 2, p.guestsMax)), children: 0, pets: 0 }));
  // Хозяин не бронирует: своё объявление он смотрит «глазами гостя», чужое — только для просмотра
  const isHost = useRole() !== 'guest'; // хозяин и администратор смотрят без брони
  // пример из витрины (боевая версия): только просмотр
  const showcase = isShowcase(p.id);
  // пример без брони (временно для тестов примеры бронируются)
  const noBooking = showcase && !TEST_SHOWCASE_BOOKING;
  const own = isHost && mine;
  const views = useViews();
  // настоящие просмотры и запросы этого объявления
  const perf = { views: views[p.id]?.length ?? 0, requests: bookings.filter((b) => b.propertyId === p.id).length };
  // просмотр засчитываем только от гостей, не от хозяина и администратора
  useEffect(() => {
    if (!isHost && !isShowcase(p.id)) recordView(p.id);
  }, [p.id, isHost]);
  const status = getLocalListing(p.id)?.status;
  // Чат с хозяином именно этого объявления; ?from= возвращает назад к нему
  // чат с хозяином: свой диалог гостя по этому объявлению; без входа — сначала вход
  const chatHref = profile?.id ? routes.chat(chatId(p.id, profile.id), p.id) : `/login?next=${encodeURIComponent(routes.property(p.id))}`;
  const area = useMemo(() => {
    const c = approxLocation(p);
    return { ...c, polygon: circlePolygon(c, APPROX_RADIUS_M) };
  }, [p]);

  const q = useMemo(
    () => (range.checkIn && range.checkOut ? quote(p, range.checkIn, range.checkOut, { guests }) : null),
    [p, range, guests],
  );

  const minNights = p.minNights ?? 1;
  const tooShort = !!q && q.nights < minNights;
  const bookHref =
    range.checkIn && range.checkOut && !tooShort
      ? routes.booking(p.id, `checkIn=${range.checkIn}&checkOut=${range.checkOut}&adults=${guests.adults}&children=${guests.children}&pets=${guests.pets}`)
      : null;

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-32 md:px-8 md:pb-16">
      <div className="flex items-center justify-between py-4">
        <Link href={isHost ? '/host/objects' : '/'} className="flex h-11 items-center gap-1 rounded-full pr-3 text-sm font-semibold hover:bg-white">
          <Icon name="back" /> {isHost ? 'Мои объекты' : 'Назад к поиску'}
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Поделиться"
            onClick={() => navigator.share?.({ title: p.title, url: location.href }).catch(() => {})}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm"
          >
            <Icon name="share" size={20} />
          </button>
          {!isHost && <FavoriteButton id={p.id} />}
        </div>
      </div>

      {own && (
        <p className="mb-4 flex items-center gap-2 rounded-btn bg-teal-soft px-4 py-3 text-sm font-semibold text-teal-text">
          <Icon name="check" size={18} />
          <span className="flex-1">{status === 'draft' ? 'Черновик — гости его пока не видят' : status === 'hidden' ? 'Скрыто из поиска — гости его не видят' : 'Так гости видят ваше объявление'}</span>
          <Link href={routes.object(p.id)} className="rounded-full bg-white px-3 py-1.5 text-teal-text hover:bg-cream">
            Изменить
          </Link>
        </p>
      )}

      {/* Галерея */}
      <section aria-label="Фотографии" className="grid gap-2 md:grid-cols-[2fr_1fr] md:grid-rows-2">
        <div className="relative md:row-span-2">
          <PropertyPhoto src={p.images?.[photo]} tone={p.photos[photo]} variant={photo + p.title.length} label={`${p.title}, фото ${photo + 1}`} className="aspect-[4/3] rounded-card md:aspect-auto md:h-full md:min-h-[420px]" />
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="absolute bottom-4 left-4 flex h-11 items-center gap-2 rounded-full bg-white/95 px-4 text-sm font-semibold shadow-md"
          >
            <Icon name="play" size={16} filled /> 360° тур и видеообзор
          </button>
          <span className="absolute bottom-4 right-4 rounded-full bg-ink/75 px-3 py-1 text-xs font-semibold text-white">
            {photo + 1} / {p.photos.length}
          </span>
          <div className="absolute inset-y-0 left-0 right-0 flex items-center justify-between px-2 md:hidden">
            <button type="button" aria-label="Предыдущее фото" onClick={() => setPhoto((i) => (i - 1 + p.photos.length) % p.photos.length)} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/85">
              <Icon name="back" size={18} />
            </button>
            <button type="button" aria-label="Следующее фото" onClick={() => setPhoto((i) => (i + 1) % p.photos.length)} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/85">
              <Icon name="chevron" size={18} />
            </button>
          </div>
        </div>
        {p.photos.slice(1, 3).map((t, i) => (
          <button key={i} type="button" onClick={() => setPhoto(i + 1)} aria-label={`Фото ${i + 2}`} className="hidden overflow-hidden rounded-card md:block">
            <PropertyPhoto src={p.images?.[i + 1]} tone={t} variant={i + 1 + p.title.length} className="h-full min-h-[200px] w-full transition hover:scale-[1.02]" />
          </button>
        ))}
      </section>

      <OfferBanner property={p} offerId={offerId} />

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-10">
          <header>
            <h1 className="font-display text-3xl font-bold leading-tight md:text-4xl">
              {p.title} · {p.city}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <Rating value={p.rating} count={p.reviewsCount} />
              <span className="text-muted">·</span>
              <span className="flex items-center gap-1 text-muted">
                <Icon name="pin" size={16} />
                {p.country}, {formatDistance(p.beachDistanceM)}
              </span>
              {[p.resort?.trim(), p.area === 'private' ? 'Частный сектор' : p.area === 'resort' && !p.resort?.trim() ? 'Пансионат' : '']
                .filter(Boolean)
                .map((t) => (
                  <span key={t} className="flex items-center gap-2">
                    <span className="text-muted">·</span>
                    <span className="font-semibold">{t}</span>
                  </span>
                ))}
            </div>
          </header>

          <section aria-label="Характеристики" className="-mt-4">
            <ul className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
              {(
                [
                  { icon: 'users', value: p.guestsMax, label: plural(p.guestsMax, ['гость', 'гостя', 'гостей']) },
                  { icon: 'door', value: p.bedrooms, label: plural(p.bedrooms, ['спальня', 'спальни', 'спален']) },
                  { icon: 'bed', value: p.beds, label: plural(p.beds, ['кровать', 'кровати', 'кроватей']) },
                  { icon: 'bath', value: p.baths, label: plural(p.baths, ['ванная', 'ванные', 'ванных']) },
                  { icon: 'area', value: p.areaM2, label: 'м²' },
                ] as const
              ).map((f) => (
                <li key={f.icon} className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl bg-white px-1 py-3 text-center shadow-[0_4px_14px_rgba(10,47,53,0.06)] sm:gap-2 sm:rounded-[18px] sm:py-3.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-soft text-teal-text sm:h-11 sm:w-11">
                    <Icon name={f.icon} size={20} />
                  </span>
                  <span className="text-lg font-bold leading-none tabular-nums sm:text-xl">{f.value}</span>
                  <span className="max-w-full truncate text-[11px] leading-tight text-muted sm:text-xs">{f.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="flex items-center gap-4 rounded-card bg-white p-5 shadow-soft">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-sand font-display text-2xl font-bold">{host.initials}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                Хозяин — {host.name}
                {host.superhost && <span className="ml-2 rounded-full bg-coral-soft px-2 py-0.5 text-xs font-semibold text-coral-text">Суперхозяин</span>}
              </p>
              <p className="text-sm text-muted">
                {host.responseTime} · говорит: {host.languages.join(', ')}
              </p>
              {!!host.reviewsCount && !!host.rating && (
                <p className="mt-0.5 flex items-center gap-1.5 text-sm">
                  <Stars value={host.rating} size={13} />
                  <span className="font-semibold">{formatRating(host.rating, 1)}</span>
                  <span className="text-muted">
                    · {host.reviewsCount} {plural(host.reviewsCount, ['отзыв', 'отзыва', 'отзывов'])} о хозяине
                  </span>
                </p>
              )}
            </div>
            {!isHost && !showcase && (
              <Link href={chatHref} className="hidden h-11 items-center rounded-btn border border-ink px-4 text-sm font-semibold hover:bg-cream sm:flex">
                Написать
              </Link>
            )}
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold">Об этом месте</h2>
            <p className="mt-3 leading-relaxed text-ink/90">{p.description}</p>
          </section>

          {(p.amenities.length > 0 || (p.customAmenities?.length ?? 0) > 0) && (
            <section>
              <h2 className="font-display text-2xl font-bold">Удобства</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {p.amenities.map((a) => (
                  <li key={a} className="flex items-center gap-3 rounded-btn bg-white px-4 py-3">
                    <KitIcon name={AMENITY_ICON[a] ?? 'icon_villa'} size={26} />
                    {getAmenity(a)?.label}
                  </li>
                ))}
                {/* свои удобства хозяина — с выбранным Капи-значком */}
                {p.customAmenities?.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-btn bg-white px-3 py-1.5">
                    <Kapi pose={isKapiPose(c.icon) ? c.icon : 'happy'} height={40} className="h-10 w-auto" />
                    {c.label}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(houseRules.some((r) => p.rules?.includes(r.id)) || (p.customRules?.length ?? 0) > 0 || (p.minNights ?? 1) > 1) && (
            <section>
              <h2 className="font-display text-2xl font-bold">Правила дома</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {(p.minNights ?? 1) > 1 && (
                  <li className="flex items-center gap-3 rounded-btn bg-white px-4 py-3">
                    <Icon name="calendar" className="text-teal-text" /> Минимум {p.minNights} {plural(p.minNights ?? 1, ['ночь', 'ночи', 'ночей'])}
                  </li>
                )}
                {houseRules
                  .filter((r) => p.rules?.includes(r.id))
                  .map((r) => (
                    <li key={r.id} className="flex items-center gap-3 rounded-btn bg-white px-4 py-3">
                      <Icon name="check" className="text-teal-text" /> {r.label}
                    </li>
                  ))}
                {p.customRules?.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-btn bg-white px-3 py-1.5">
                    <Kapi pose={isKapiPose(c.icon) ? c.icon : 'happy'} height={40} className="h-10 w-auto" />
                    {c.label}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(p.customFees?.length ?? 0) > 0 && (
            <section>
              <h2 className="font-display text-2xl font-bold">Доплаты</h2>
              <p className="mt-1 text-sm text-muted">Оплачиваются отдельно, по договорённости с хозяином — в итог брони не входят.</p>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {p.customFees?.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-btn bg-white px-3 py-1.5">
                    <Kapi pose={isKapiPose(c.icon) ? c.icon : 'happy'} height={40} className="h-10 w-auto" />
                    <span className="flex-1">{c.label}</span>
                    <span className="pr-2 font-semibold">{formatPrice(c.price ?? 0)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {propertyExperiences(p).length > 0 && (
          <section>
            <h2 className="font-display text-2xl font-bold">Чем заняться рядом</h2>
            <p className="mt-1 text-sm text-muted">Платные занятия оплачиваются на месте, по факту — в стоимость проживания не входят.</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {propertyExperiences(p)
                .map((e) => {
                  return (
                    <li key={e.id} className="flex items-center justify-between gap-3 rounded-card border border-line bg-white p-3">
                      <span className="flex h-16 w-[72px] shrink-0 items-center justify-center">
                        <Kapi pose={isKapiPose(e.icon) ? e.icon : experiencePose(e.id)} height={64} className="h-16 w-auto" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{e.title}</span>
                        <span className="text-sm text-muted">
                          {e.price > 0 ? 'Платно' : 'Бесплатно для гостей'}
                        </span>
                      </span>
                    </li>
                  );
                })}
            </ul>
          </section>
          )}

          <section>
            <h2 className="font-display text-2xl font-bold">Район</h2>
            <p className="mt-1 text-sm text-muted">
              {p.city}, {p.country}. Объект находится внутри круга — точный адрес хозяин пришлёт после подтверждения брони.
            </p>
            <BrandMap area={area} interactive={false} className="mt-4 h-72" ariaLabel={`Карта района: ${p.city}`} />
          </section>

          <ReviewsSection p={p} mock={reviews} mine={mine} />

        </div>

        {/* Виджет бронирования (у хозяина — сводка по объекту) */}
        {noBooking && !isHost ? (
          <aside aria-label="Пример объявления" className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-card bg-sand-soft p-5 shadow-soft">
              <p className="font-display text-xl font-bold">Это пример объявления</p>
              <p className="mt-2 text-sm text-ink/80">Так выглядят объявления на «{BRAND.name}». Бронировать и писать хозяину можно в настоящих объявлениях — их размещают хозяева Иссык-Куля.</p>
              <Link href="/" className="btn-3d mt-4 flex h-12 items-center justify-center rounded-btn bg-coral font-semibold text-white">
                Смотреть жильё
              </Link>
            </div>
          </aside>
        ) : isHost ? (
          <aside aria-label="Для хозяина" className="lg:sticky lg:top-24 lg:self-start">
            <HostAside own={own} price={p.pricePerNight} views={perf?.views} requests={perf?.requests} />
          </aside>
        ) : (
        <aside aria-label="Бронирование" className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-card bg-white p-5 shadow-soft">
            <p className="text-2xl font-bold">
              {formatPrice(p.pricePerNight)} <span className="text-base font-normal text-muted">/ ночь</span>
            </p>
            <button
              type="button"
              onClick={() => setCalendarOpen((v) => !v)}
              aria-expanded={calendarOpen}
              className="mt-4 flex w-full items-center justify-between rounded-btn border border-line px-4 py-3 text-left hover:border-ink"
            >
              <span>
                <span className="block text-xs font-semibold uppercase tracking-wide text-muted">Даты</span>
                <span className="font-semibold">{range.checkIn && range.checkOut ? formatRange(range.checkIn, range.checkOut) : 'Выберите даты'}</span>
              </span>
              <Icon name="calendar" className="text-teal-text" />
            </button>
            {calendarOpen && (
              <div className="mt-3 rounded-btn border border-line p-3">
                <Calendar
                  property={p}
                  value={range}
                  months={1}
                  onChange={(r) => {
                    setRange(r);
                    if (r.checkOut) setCalendarOpen(false);
                  }}
                />
              </div>
            )}
            <div className="mt-3 rounded-btn border border-line px-4 py-1">
              <Stepper label="Взрослые" value={guests.adults} min={1} max={Math.max(1, p.guestsMax - guests.children)} onChange={(v) => setGuests((g) => ({ ...g, adults: v }))} />
              <Stepper label="Дети" hint="до 12 лет" value={guests.children} max={Math.max(0, p.guestsMax - guests.adults)} onChange={(v) => setGuests((g) => ({ ...g, children: v }))} />
            </div>

            {q && (
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">
                    Проживание, {q.nights} {plural(q.nights, ['ночь', 'ночи', 'ночей'])}
                  </dt>
                  <dd>{formatPrice(q.accommodation)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Уборка</dt>
                  <dd>{formatPrice(q.cleaning)}</dd>
                </div>
                <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
                  <dt>Итого</dt>
                  <dd>{formatPrice(q.total)}</dd>
                </div>
              </dl>
            )}

            {bookHref ? (
              <TactileButton href={bookHref} className="mt-5">
                Забронировать
              </TactileButton>
            ) : (
              <p className="mt-5 text-center text-sm text-muted">{tooShort ? `Минимум ${minNights} ${plural(minNights, ['ночь', 'ночи', 'ночей'])} — выберите даты подольше` : 'Выберите дату выезда'}</p>
            )}
            <p className="mt-3 text-center text-xs text-muted">
              Бронирование бесплатно · оплата напрямую хозяину
              <br />
              {p.freeCancellation ? 'Бесплатная отмена до заезда' : 'Условия отмены — у хозяина'} · {guestsLabel(guests.adults, guests.children)}
            </p>
            <Link href={chatHref} className="mt-3 flex h-11 items-center justify-center gap-2 rounded-btn text-sm font-semibold text-teal-text hover:bg-teal-soft">
              <Icon name="chat" size={18} /> Задать вопрос хозяину
            </Link>
          </div>
          {/* жалоба — под бронированием; только гостям (хозяин и администратор не жалуются) */}
          <div className="mt-4">
            <ReportListing propertyId={p.id} />
          </div>
        </aside>
        )}
      </div>

      {/* Липкий футер на телефоне (у хозяина — только для своего объекта) */}
      {own && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-line bg-white/95 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
          <p className="min-w-0 flex-1 text-sm">
            <b>{formatNumber(perf?.views ?? 0)}</b> просмотров · <b>{perf?.requests ?? 0}</b> {plural(perf?.requests ?? 0, ['запрос', 'запроса', 'запросов'])}
          </p>
          <Link href="/host#zaprosy" className="btn-3d flex h-12 shrink-0 items-center rounded-full bg-coral px-6 font-semibold text-white">
            Запросы
          </Link>
        </div>
      )}
      {!isHost && !noBooking && (
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-line bg-white/95 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="shrink-0">
          <p className="whitespace-nowrap font-bold">{formatPrice(q?.total ?? p.pricePerNight)}</p>
          <p className="text-xs text-muted">{q ? `за ${q.nights} ${plural(q.nights, ['ночь', 'ночи', 'ночей'])}` : 'за ночь'}</p>
        </div>
        <Link href={chatHref} aria-label="Вопрос хозяину" className="mb-1.5 flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-line bg-white text-teal-text shadow-[0_4px_10px_rgba(10,47,53,0.1)]">
          <Icon name="chat" />
        </Link>
        <div className="min-w-0 flex-1">
          <TactileButton href={bookHref ?? undefined} disabled={!bookHref}>
            Забронировать
          </TactileButton>
        </div>
      </div>
      )}

      {tourOpen && (
        <div role="dialog" aria-modal="true" aria-label="360° тур" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4" onClick={() => setTourOpen(false)}>
          <div className="w-full max-w-2xl overflow-hidden rounded-card bg-white" onClick={(e) => e.stopPropagation()}>
            <PropertyPhoto src={p.images?.[0]} tone={p.photos[0]} variant={9} className="aspect-video" />
            <div className="flex items-center justify-between gap-4 p-5">
              <p className="text-sm text-muted">Панорамный тур появится, когда хозяин загрузит 360°-снимки.</p>
              <button type="button" onClick={() => setTourOpen(false)} className="btn-3d-ink h-11 shrink-0 rounded-btn bg-ink px-5 text-sm font-semibold text-white">
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Правая колонка для хозяина: своё объявление — сводка и ссылки, чужое — пояснение */
function HostAside({ own, price, views, requests }: { own: boolean; price: number; views?: number; requests?: number }) {
  if (!own) {
    return (
      <div className="flex flex-col items-center rounded-card bg-white p-5 text-center shadow-soft">
        <Kapi pose="happy" height={110} />
        <p className="mt-3 font-semibold">Это объявление другого хозяина</p>
        <p className="mt-1 text-sm text-muted">Бронировать жильё могут только гости. Ваши объявления — в разделе «Объекты».</p>
        <Link href="/host/objects" className="btn-3d-light mt-4 flex h-11 w-full items-center justify-center rounded-btn border border-line text-sm font-semibold hover:border-ink">
          Мои объекты
        </Link>
      </div>
    );
  }
  return (
    <div className="rounded-card bg-white p-5 shadow-soft">
      <p className="text-2xl font-bold">
        {formatPrice(price)} <span className="text-base font-normal text-muted">/ ночь</span>
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-btn bg-cream p-3">
          <dt className="text-xs text-muted">Просмотры</dt>
          <dd className="text-xl font-bold tabular-nums">{formatNumber(views ?? 0)}</dd>
        </div>
        <div className="rounded-btn bg-cream p-3">
          <dt className="text-xs text-muted">Запросы</dt>
          <dd className="text-xl font-bold tabular-nums">{requests ?? 0}</dd>
        </div>
      </dl>
      <Link href="/host#zaprosy" className="btn-3d mt-4 flex h-12 items-center justify-center rounded-btn bg-coral font-semibold text-white">
        Запросы на бронь
      </Link>
      <Link href="/host/stats" className="btn-3d-light mt-2 flex h-11 items-center justify-center rounded-btn border border-line text-sm font-semibold hover:border-ink">
        Статистика
      </Link>
      <p className="mt-3 text-center text-xs text-muted">Изменение объявления появится вместе с добавлением объектов</p>
    </div>
  );
}

/** Число ночей между датами ГГГГ-ММ-ДД */
function diffNights(a: string, b: string): number {
  return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);
}

/** Отзывы гостей: настоящие из базы (и тестовые из браузера) + отзывы примеров витрины */
function ReviewsSection({ p, mock, mine }: { p: Property; mock: ReturnType<typeof getReviews>; mine: boolean }) {
  const { items, reply } = useListingReviews(p.id);
  const { user } = useAuth();
  const bars = useMemo(() => scoreAverages(items, 'guest'), [items]);
  const count = mock.length ? p.reviewsCount + items.length : Math.max(p.reviewsCount, items.length);
  const avg = mock.length || p.rating > 0 ? p.rating : items.length ? items.reduce((s, r) => s + r.rating, 0) / items.length : 0;
  if (!mock.length && !items.length) {
    return (
      <section>
        <h2 className="font-display text-2xl font-bold">Отзывы</h2>
        <p className="mt-2 text-sm text-muted">Отзывов пока нет — объявление новое. Отзыв могут оставить только гости, которые здесь жили.</p>
      </section>
    );
  }
  return (
    <section>
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
        <Icon name="star" filled className="text-[#E8A33D]" /> {formatRating(avg)} · {count} {plural(count, ['отзыв', 'отзыва', 'отзывов'])}
      </h2>
      {bars.length > 0 && (
        <div className="mt-4">
          <ScoreBars items={bars} />
        </div>
      )}
      <ul className="mt-5 grid gap-4 md:grid-cols-2">
        {items.map((r) => (
          <ReviewCard key={r.id} r={r} canReply={mine && !!user && r.target_id === user.id} onReply={(text) => reply(r.id, text)} />
        ))}
        {mock.map((r) => (
          <li key={r.id} className="rounded-card bg-white p-5 shadow-soft">
            <p className="font-semibold">{r.author}</p>
            <p className="text-xs text-muted">{r.date}</p>
            <p className="mt-2 text-sm leading-relaxed">{r.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
