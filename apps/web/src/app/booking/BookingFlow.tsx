'use client';

import { useBusyDates } from '@/lib/busy';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { Guests } from '@solnce/types';
import {
  placeDistance,
  formatPrice,
  formatRange,
  getHost,
  getLocalListing,
  getProperty,
  guestsLabel,
  plural,
  quote,
  suggestDates,
  startOfToday,
  toISODate,
  rangeIsFree,
  roomFree,
  unitsLabel,
} from '@solnce/api-client';
import { roomGuestsMax } from '@/app/property/RoomsList';
import { DORM_LABEL, MEALS_LABEL } from '@/lib/listings';
import { Calendar, type Range } from '@/components/Calendar';
import { Icon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { Rating } from '@/components/PropertyCard';
import { TactileButton } from '@/components/TactileButton';
import { Stepper } from '@/components/Stepper';
import { useApp } from '@/lib/store';
import { useAuth, useRole } from '@/lib/auth';
import { Kapi } from '@/components/kapi/Kapi';
import { routes } from '@/lib/routes';
import { chatId } from '@/lib/chats';
import { TEST_SHOWCASE_BOOKING, isShowcase } from '@/lib/db';
import { useOfferFor } from '@/lib/offers';
import { AfterPause } from '@/components/AfterPause';
import { track } from '@/lib/track';
import { usePhoneGate } from '@/components/PhoneVerify';

const FLEX = [0, 1, 3, 7];

/**
 * Запрос на бронь (бесплатная версия): без онлайн-оплаты и сборов.
 * Хозяин подтверждает в чате, гость платит ему напрямую при заселении.
 */
type Initial = { checkIn: string | null; checkOut: string | null; guests: Guests; experiences: string[]; offerId?: string | null; roomId?: string | null; units?: number };

/** Обёртка: ждём объявления из браузера хозяина; черновики и скрытые не бронируются */
export function BookingFlow({ id, initial }: { id: string; initial: Initial }) {
  const { ready } = useApp();
  const p = getProperty(id);
  const local = getLocalListing(id);
  if (!p || (local && local.status !== 'published')) {
    if (!ready) return <p className="py-24 text-center text-muted">Загружаем…</p>;
    return (
      <AfterPause>
        <div className="mx-auto flex max-w-md flex-col items-center px-5 py-16 text-center">
          <Kapi pose="empty" height={140} />
          <h1 className="mt-4 font-display text-2xl font-bold">Объявление недоступно</h1>
          <p className="mt-2 text-muted">Хозяин удалил его или убрал из поиска.</p>
          <Link href="/" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
            К поиску жилья
          </Link>
        </div>
      </AfterPause>
    );
  }
  return <BookingForm id={id} initial={initial} />;
}

function BookingForm({
  id,
  initial,
}: {
  id: string;
  initial: Initial;
}) {
  const p = getProperty(id)!;
  const host = getHost(p.hostId)!;
  const { addBooking } = useApp();
  const { signedIn, profile } = useAuth();
  const phone = usePhoneGate('Чтобы отправить запрос хозяину, подтвердите номер телефона.');
  const isHost = useRole() !== 'guest'; // хозяин и администратор не бронируют
  useEffect(() => track('booking_open', { listingId: id }), [id]);
  const router = useRouter();
  const [range, setRange] = useState<Range>(() =>
    initial.checkIn && initial.checkOut ? { checkIn: initial.checkIn, checkOut: initial.checkOut } : suggestDates(p.id),
  );
  // гостей из адреса не больше, чем вмещает объект
  // Номера: категория и количество из ссылки со страницы объекта (или выбор здесь же)
  const rooms = p.rooms ?? [];
  const withRooms = rooms.length > 0;
  const [roomId, setRoomId] = useState<string | null>(() => (rooms.find((r) => r.id === initial.roomId) ?? (rooms.length === 1 ? rooms[0] : undefined))?.id ?? null);
  const [unitsRaw, setUnits] = useState(() => initial.units ?? 1);
  const room = withRooms ? rooms.find((r) => r.id === roomId) : undefined;
  const busyV = useBusyDates(p.id);
  const roomLeft = useMemo(
    () => (room && range.checkIn && range.checkOut ? roomFree(p.id, room, range.checkIn, range.checkOut) : room?.count ?? 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.id, room, range.checkIn, range.checkOut, busyV],
  );
  const units = room ? Math.max(1, Math.min(unitsRaw, room.count)) : 1;
  const guestsCap = room ? roomGuestsMax(room, units) : p.guestsMax;
  const [guests, setGuests] = useState<Guests>(() => {
    // гости одним числом: дети из старых ссылок — в общее число
    const r0 = rooms.find((r) => r.id === initial.roomId);
    const cap = r0 ? roomGuestsMax(r0, Math.max(1, Math.min(initial.units ?? 1, r0.count))) : p.guestsMax;
    const adults = Math.max(1, Math.min(initial.guests.adults + initial.guests.children, cap));
    return { adults, children: 0, pets: Math.max(0, Math.min(initial.guests.pets, 2)) };
  });
  const [flex, setFlex] = useState(0);
  const [message, setMessage] = useState('');
  const [agree, setAgree] = useState(true);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const chatHref = profile?.id ? routes.chat(chatId(p.id, profile.id), p.id) : `/login?why=chat&next=${encodeURIComponent(routes.property(p.id))}`;

  // персональное предложение хозяина: цена только для этого гостя (на даты предложения, если они указаны)
  const { offer } = useOfferFor(p.id, initial.offerId);
  const offerDatesOk = !!offer && (!offer.check_in || (offer.check_in === range.checkIn && offer.check_out === range.checkOut));
  const offerApplies = !!offer && offerDatesOk;
  const q = useMemo(
    () => (range.checkIn && range.checkOut && (!withRooms || room) ? quote(p, range.checkIn, range.checkOut, { guests, nightlyPrice: offerApplies ? offer!.price : undefined, room, units }) : null),
    [p, range, guests, offerApplies, offer, withRooms, room, units],
  );

  const minNights = p.minNights ?? 1;
  const tooShort = !!q && q.nights < minNights;
  // даты и гости могли прийти из адреса — перепроверяем перед отправкой
  const pastDates = !!range.checkIn && range.checkIn < toISODate(startOfToday());
  // занятые ночи из базы: пришли — проверка ниже пересчитается
  const busy = !!range.checkIn && !!range.checkOut && (room ? roomLeft < units : !rangeIsFree(p.id, range.checkIn, range.checkOut));
  const tooMany = guests.adults + guests.children > guestsCap;
  const invalid = tooShort || pastDates || busy || tooMany || (withRooms && !room);
  // меньше номеров — меньше гостей
  useEffect(() => {
    if (guests.adults > guestsCap) setGuests((g) => ({ ...g, adults: Math.max(1, guestsCap) }));
  }, [guestsCap, guests.adults]);

  const send = () => {
    if (!q || !range.checkIn || !range.checkOut || invalid) return;
    // Запрос хозяину — только после входа; выбранные даты и гости сохраняем в адресе возврата
    if (!signedIn) {
      const back = new URLSearchParams({
        checkIn: range.checkIn,
        checkOut: range.checkOut,
        adults: String(guests.adults),
        children: String(guests.children),
        pets: String(guests.pets),
        ...(room ? { room: room.id, units: String(units) } : {}),
      });
      return router.push(`/login?why=book&next=${encodeURIComponent(routes.booking(p.id, String(back)))}`);
    }
    phone.guard(request);
  };

  // сам запрос — после проверки номера (окно подтверждения вызывает его, когда номер подтверждён)
  const request = () => {
    if (!q || !range.checkIn || !range.checkOut) return;
    setSending(true);
    setSendError(null);
    void addBooking({
        id: `b-${Date.now()}`,
        propertyId: p.id,
        checkIn: range.checkIn!,
        checkOut: range.checkOut!,
        guests,
        total: q.total,
        status: 'pending',
        guestName: profile?.full_name || 'Гость',
        guestId: profile?.id,
        createdAt: new Date().toISOString(),
        message: message.trim() || undefined,
        flexDays: flex || undefined,
        offerId: offerApplies ? offer!.id : undefined,
        ...(room ? { roomId: room.id, units } : {}),
      }).then(({ error }) => {
        setSending(false);
        // база перепроверяет даты, гостей и занятость — её ответ показываем как есть
        if (error) return setSendError(error.includes('заняты') || error.includes('прошла') || error.includes('гостей') || error.includes('короткое') || error.includes('номер') || error.includes('мест') ? error : 'Не удалось отправить запрос. Попробуйте ещё раз');
        track('booking_sent', { listingId: p.id, props: { nights: q.nights, total: q.total } });
        setDone(true);
        window.scrollTo({ top: 0 });
      });
  };

  // Примеры из витрины не бронируются
  if (isShowcase(p.id) && !TEST_SHOWCASE_BOOKING) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
        <Kapi pose="happy" height={150} />
        <h1 className="mt-4 font-display text-3xl font-bold">Это пример объявления</h1>
        <p className="mt-2 text-muted">Бронировать можно настоящие объявления хозяев.</p>
        <Link href="/" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
          Смотреть жильё
        </Link>
      </div>
    );
  }

  // Хозяева не бронируют (роль выбирается при регистрации)
  if (isHost) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
        <Kapi pose="happy" height={150} />
        <h1 className="mt-4 font-display text-3xl font-bold">Бронируют только гости</h1>
        <p className="mt-2 text-muted">Вы вошли как хозяин. Запросы гостей на ваше жильё — в панели.</p>
        <Link href="/host" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
          В панель хозяина
        </Link>
      </div>
    );
  }

  if (done && range.checkIn && range.checkOut && q) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-teal-soft text-teal-text">
          <Icon name="check" size={40} />
        </span>
        <h1 className="mt-6 font-display text-3xl font-bold">Запрос отправлен!</h1>
        <p className="mt-3 text-muted">
          {p.title}
          {room ? ` — ${room.name}${units > 1 || room.kind === 'bed' ? ` × ${unitsLabel(room, units)}` : ''}` : ''}, {formatRange(range.checkIn, range.checkOut)}. {guestsLabel(guests.adults, guests.children, guests.pets)}.{' '}
          Хозяин — {host.name}. Договоритесь в чате о деталях — после этого хозяин подтвердит бронь. Статус запроса будет виден в «Поездках».
        </p>
        <p className="mt-4 rounded-btn bg-sand-soft px-4 py-3 text-sm">
          Ориентировочно <span className="font-bold">{formatPrice(q.total)}</span> — оплата напрямую хозяину при заселении.
        </p>
        <div className="mt-8 grid w-full gap-3">
          <Link href={chatHref} className="btn-3d flex h-12 items-center justify-center rounded-btn bg-coral font-semibold text-white">
            Открыть чат с хозяином
          </Link>
          <Link href="/trips" className="btn-3d-light flex h-12 items-center justify-center rounded-btn border border-line font-semibold">
            К поездкам
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-16 md:px-8">
      <div className="flex items-center gap-2 py-4">
        <Link href={routes.property(p.id)} aria-label="Назад к объекту" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white">
          <Icon name="back" />
        </Link>
        <h1 className="font-display text-2xl font-bold md:text-3xl">Запрос на бронь</h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-card bg-white p-5 shadow-soft">
            <h2 className="font-display text-xl font-bold">Даты поездки</h2>
            <p className="mt-1 text-sm text-muted">
              {range.checkIn && range.checkOut ? `${formatRange(range.checkIn, range.checkOut)} · ${q?.nights} ${plural(q?.nights ?? 0, ['сутки', 'суток', 'суток'])}` : 'Выберите дату выезда'}
            </p>
            <div className="mt-4">
              <Calendar property={p} value={range} onChange={setRange} />
            </div>
            <div className="mt-5">
              <p className="text-sm font-semibold">Гибкие даты</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {FLEX.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={flex === d}
                    onClick={() => setFlex(d)}
                    className={`h-10 rounded-full border px-4 text-sm font-medium ${flex === d ? 'border-teal bg-teal-soft text-teal-text' : 'border-line hover:border-muted'}`}
                  >
                    {d === 0 ? 'Точные даты' : `±${d} ${plural(d, ['день', 'дня', 'дней'])}`}
                  </button>
                ))}
              </div>
              {flex > 0 && <p className="mt-2 text-xs text-muted">Хозяин увидит, что вам подходят даты со сдвигом до {flex} {plural(flex, ['дня', 'дней', 'дней'])}.</p>}
            </div>
          </section>

          {withRooms && (
            <section className="rounded-card bg-white p-5 shadow-soft">
              <h2 className="font-display text-xl font-bold">{rooms.every((r) => r.kind === 'bed') ? 'Места' : 'Номер'}</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {rooms.map((r) => {
                  const on = r.id === roomId;
                  const left = range.checkIn && range.checkOut ? roomFree(p.id, r, range.checkIn, range.checkOut) : r.count;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={on}
                      disabled={left <= 0}
                      onClick={() => setRoomId(r.id)}
                      className={`rounded-btn border-2 px-3 py-2.5 text-left transition disabled:opacity-50 ${on ? 'border-teal bg-teal-soft' : 'border-line hover:border-muted'}`}
                    >
                      <span className="block font-semibold leading-tight">{r.name}</span>
                      <span className="block text-xs text-muted">
                        {formatPrice(r.price)} {r.kind === 'bed' ? 'за место' : 'за номер'} · {r.kind === 'bed' ? DORM_LABEL[r.dorm ?? 'mixed'] : `до ${r.guests} ${plural(r.guests, ['гостя', 'гостей', 'гостей'])}`} · {MEALS_LABEL[r.meals]}
                      </span>
                      <span className={`block text-xs font-semibold ${left <= 0 ? 'text-coral-text' : 'text-teal-text'}`}>{left <= 0 ? 'Нет мест на эти даты' : `Свободно ${unitsLabel(r, left)}`}</span>
                    </button>
                  );
                })}
              </div>
              {room && room.count > 1 && (
                <div className="mt-3 rounded-btn border border-line px-3">
                  <Stepper label={room.kind === 'bed' ? 'Сколько мест' : 'Сколько номеров'} value={units} min={1} max={Math.max(1, Math.min(room.count, roomLeft || 1))} onChange={setUnits} />
                </div>
              )}
              {!room && <p className="mt-3 text-sm font-semibold text-coral-text">Выберите, что бронируете</p>}
            </section>
          )}

          <section className="rounded-card bg-white p-5 shadow-soft">
            <h2 className="font-display text-xl font-bold">Гости</h2>
            <div className="mt-2 divide-y divide-line">
              <Stepper label="Гостей" value={guests.adults} min={1} max={Math.max(1, guestsCap)} onChange={(v) => setGuests((g) => ({ ...g, adults: v }))} />
              <Stepper label="Питомцы" hint="по согласованию с хозяином" value={guests.pets} max={2} onChange={(v) => setGuests((g) => ({ ...g, pets: v }))} />
            </div>
          </section>

          <section className="rounded-card bg-white p-5 shadow-soft">
            <label htmlFor="msg" className="font-display text-xl font-bold">
              Сообщение хозяину
            </label>
            <p className="mt-1 text-sm text-muted">Расскажите, кто едет и зачем — {host.name} быстрее подтвердит запрос.</p>
            <textarea
              id="msg"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Например: приедем вечером на машине"
              className="mt-3 w-full resize-none rounded-btn border border-line p-3 outline-none focus:border-teal"
            />
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-card bg-white p-5 shadow-soft">
            <div className="flex gap-3">
              <PropertyPhoto src={p.images?.[0]} tone={p.photos[0]} variant={p.title.length} className="h-20 w-24 shrink-0 rounded-xl" />
              <div className="min-w-0">
                <p className="font-display font-semibold leading-snug">{p.title}</p>
                {room && (
                  <p className="text-sm font-semibold text-teal-text">
                    {room.name}
                    {units > 1 || room.kind === 'bed' ? ` × ${unitsLabel(room, units)}` : ''}
                  </p>
                )}
                <p className="text-xs text-muted">
                  {p.city} · {placeDistance(p)}
                </p>
                <Rating value={p.rating} count={p.reviewsCount} />
              </div>
            </div>

            {q ? (
              <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Ориентировочная стоимость</p>
                {offer && (
                  <p className={`rounded-btn px-3 py-2 text-sm font-semibold ${offerApplies ? 'bg-coral-soft text-coral-text' : 'bg-sand-soft text-ink'}`}>
                    {offerApplies
                      ? `🎁 Цена хозяина только для тебя: ${formatPrice(offer.price)} в сутки`
                      : `🎁 Цена ${formatPrice(offer.price)} действует на ${formatRange(offer.check_in!, offer.check_out!)} — выбери эти даты`}
                  </p>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">
                    {formatPrice(Math.round(q.accommodation / Math.max(1, q.nights) / units))}
                    {units > 1 && room ? ` × ${unitsLabel(room, units)}` : ''} × {q.nights} {plural(q.nights, ['сутки', 'суток', 'суток'])}
                  </dt>
                  <dd>{formatPrice(q.accommodation)}</dd>
                </div>
                {q.cleaning > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted">Уборка</dt>
                    <dd>{formatPrice(q.cleaning)}</dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-line pt-3 text-lg font-bold">
                  <dt>Итого</dt>
                  <dd>{formatPrice(q.total)}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-5 text-sm text-muted">Выберите даты, чтобы увидеть стоимость.</p>
            )}

            <div className="mt-4 flex gap-3 rounded-btn bg-teal-soft px-4 py-3 text-sm">
              <Icon name="check" size={20} className="mt-0.5 shrink-0 text-teal-text" />
              <p>
                <span className="font-semibold">Бронирование бесплатно.</span> Оплата — напрямую хозяину при заселении или как договоритесь в чате.
              </p>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-muted">
              {p.freeCancellation ? 'Хозяин разрешает бесплатную отмену до дня заезда.' : 'Условия отмены уточните у хозяина в чате.'}
            </p>
            <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-teal" />
              Согласен с правилами дома и условиями сервиса
            </label>

            {sendError && (
              <p role="alert" className="mt-3 rounded-btn bg-coral-soft px-3 py-2 text-sm font-semibold text-coral-text">
                {sendError}
              </p>
            )}
            {(pastDates || busy || tooMany) && (
              <p className="mt-3 rounded-btn bg-coral-soft px-3 py-2 text-sm font-semibold text-coral-text">
                {pastDates ? 'Дата заезда уже прошла — выберите новые даты.' : busy ? (room ? `На эти даты свободно ${unitsLabel(room, roomLeft)} — выберите другие даты или меньше.` : 'На эти даты жильё занято — выберите другие.') : room ? `${unitsLabel(room, units)} — до ${guestsCap} ${plural(guestsCap, ['гостя', 'гостей', 'гостей'])}.` : `Объект вмещает до ${p.guestsMax} гостей.`}
              </p>
            )}
            {tooShort && (
              <p role="alert" className="mt-3 rounded-btn bg-coral-soft px-3 py-2 text-sm text-coral-text">
                Хозяин принимает от {minNights} {plural(minNights, ['суток', 'суток', 'суток'])}. Выберите даты подольше.
              </p>
            )}
            <TactileButton onClick={send} disabled={!q || !agree || sending || invalid} className="mt-4">
              {sending ? 'Отправляем…' : signedIn ? 'Отправить запрос' : 'Войти и отправить запрос'}
            </TactileButton>
            {!signedIn && <p className="mt-2 text-center text-xs text-muted">Вход через Google, Telegram или почту — без пароля</p>}
          </div>
        </aside>
      </div>
      {phone.dialog}
    </div>
  );
}
