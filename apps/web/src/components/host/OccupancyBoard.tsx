'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Booking, HostListing, RoomType } from '@solnce/types';
import { bookingRoomLabel, formatRange, hasRooms, plural, roomsUnits, roomsUnitsWord, startOfToday, toISODate, unitsLabel } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { Stepper } from '@/components/Stepper';
import { routes } from '@/lib/routes';
import { covers, isBusy, nightsFrom, roomCell, setClosedOn, shiftDate, shortTitle, todaySummary, wholeCell, type RoomCell } from '@/lib/occupancy';

/** Сколько ночей в шахматке и на сколько листают стрелки */
const DAYS = 14;
const STEP = 7;
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MONTHS_FULL = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const weekday = (d: string) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))).getUTCDay();
const dayLong = (d: string) => `${+d.slice(8, 10)} ${MONTHS_FULL[+d.slice(5, 7) - 1]}, ${['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'][weekday(d)]}`;
const STATUS: Record<Booking['status'], string> = { pending: 'ждёт ответа', confirmed: 'подтверждена', completed: 'завершена', cancelled: 'отменена' };

type DayPick =
  | { kind: 'whole'; l: HostListing; date: string }
  | { kind: 'room'; l: HostListing; r: RoomType; date: string };

/** Шахматка занятости: сегодня и две недели по всем объектам. all — опубликованные и скрытые объекты хозяина */
export function OccupancyBoard({ all, bookings, ready, saveListing }: { all: HostListing[]; bookings: Booking[]; ready: boolean; saveListing: (l: HostListing) => void }) {
  // «сегодня» — уже в браузере, иначе при сборке другая дата (#418)
  const [today, setToday] = useState<string | null>(null);
  useLayoutEffect(() => setToday(toISODate(startOfToday())), []);
  const [from, setFrom] = useState<string | null>(null);
  const start = from ?? today;
  const [only, setOnly] = useState<string>('all');
  const [pick, setPick] = useState<DayPick | null>(null);

  const shown = only === 'all' ? all : all.filter((l) => l.id === only);
  const ids = useMemo(() => new Set(all.map((l) => l.id)), [all]);
  const days = start ? nightsFrom(start, DAYS) : [];
  const sum = today ? todaySummary(bookings, ids, today) : null;
  const stayingGuests = sum ? sum.staying.reduce((n, b) => n + b.guests.adults + b.guests.children, 0) : 0;
  const titleOf = (id: string) => shortTitle(all.find((l) => l.id === id)?.title ?? 'Объект');
  // открытое окно — по свежим данным объекта (после правки)
  const live = pick && { ...pick, l: all.find((l) => l.id === pick.l.id) ?? pick.l, ...(pick.kind === 'room' ? { r: all.find((l) => l.id === pick.l.id)?.rooms?.find((r) => r.id === pick.r.id) ?? pick.r } : {}) } as DayPick;

  return (
    <>
      {!ready || !today ? null : all.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-white p-6 text-center">
          <p className="text-muted">Здесь появится занятость, когда у вас будет опубликованный объект.</p>
          <Link href="/host/objects" className="mt-4 inline-flex h-11 items-center rounded-btn bg-ink px-5 font-semibold text-white">
            Мои объекты
          </Link>
        </div>
      ) : (
        <>
          {/* сегодня */}
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <TodayTile icon="door" value={sum!.arrivals.length} label={plural(sum!.arrivals.length, ['заезд сегодня', 'заезда сегодня', 'заездов сегодня'])} list={sum!.arrivals} titleOf={titleOf} />
            <TodayTile icon="back" value={sum!.departures.length} label={plural(sum!.departures.length, ['выезд сегодня', 'выезда сегодня', 'выездов сегодня'])} list={sum!.departures} titleOf={titleOf} />
            {/* считаем гостей, а не брони: «5 гостей проживают сейчас» */}
            <TodayTile
              icon="home"
              value={stayingGuests || null}
              label={stayingGuests ? plural(stayingGuests, ['гость проживает сейчас', 'гостя проживают сейчас', 'гостей проживают сейчас']) : 'Сейчас никто не проживает'}
              list={sum!.staying}
              titleOf={titleOf}
            />
            <Link href="/host" className="rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(10,47,53,0.06)] hover:ring-2 hover:ring-coral/40 sm:p-4">
              <span className="flex items-center gap-2">
                <span className={`font-display text-2xl font-bold ${sum!.pending.length ? 'text-coral-text' : ''}`}>{sum!.pending.length}</span>
                <span className="text-sm leading-tight text-muted">{plural(sum!.pending.length, ['запрос ждёт ответа', 'запроса ждут ответа', 'запросов ждут ответа'])}</span>
              </span>
              {sum!.pending.length > 0 && <span className="mt-1 block text-xs font-semibold text-coral-text">Ответить на панели →</span>}
            </Link>
          </div>

          {/* управление: даты и фильтр */}
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Неделя назад" onClick={() => setFrom(shiftDate(start!, -STEP))} className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-soft hover:bg-sand-soft">
                <Icon name="back" size={18} />
              </button>
              <span className="min-w-[9.5rem] text-center font-semibold">{formatRange(days[0], days[DAYS - 1])}</span>
              <button type="button" aria-label="Неделя вперёд" onClick={() => setFrom(shiftDate(start!, STEP))} className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-soft hover:bg-sand-soft">
                <Icon name="back" size={18} className="rotate-180" />
              </button>
            </div>
            {start !== today && (
              <button type="button" onClick={() => setFrom(null)} className="h-10 rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-ink">
                Сегодня
              </button>
            )}
            {all.length > 1 && (
              <select aria-label="Какие объекты показать" value={only} onChange={(e) => setOnly(e.target.value)} className="ml-auto h-10 max-w-[16rem] rounded-full border border-line bg-white px-4 text-sm font-semibold">
                <option value="all">Все объекты ({all.length})</option>
                {all.map((l) => (
                  <option key={l.id} value={l.id}>
                    {shortTitle(l.title)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* шахматка: левая колонка закреплена, даты листаются вбок */}
          <div className="mt-3 overflow-x-auto rounded-card border border-line bg-white">
            <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-20 w-36 min-w-36 border-b border-r border-line bg-white px-3 py-2 text-left text-xs font-semibold text-muted sm:w-56 sm:min-w-56">Объект</th>
                  {days.map((d) => {
                    const wd = weekday(d);
                    const isToday = d === today;
                    return (
                      <th key={d} className={`w-12 min-w-12 border-b border-line px-0.5 py-1.5 text-center font-normal ${wd === 0 || wd === 6 ? 'bg-sand-soft/60' : ''}`}>
                        <span className={`block text-[11px] ${isToday ? 'font-bold text-coral-text' : 'text-muted'}`}>{isToday ? 'сег.' : WD[wd]}</span>
                        <span className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${isToday ? 'bg-coral text-white' : ''}`}>{+d.slice(8, 10)}</span>
                        {(d.slice(8, 10) === '01' || d === days[0]) && <span className="block text-[10px] text-muted">{MONTHS[+d.slice(5, 7) - 1]}</span>}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {shown.map((l) =>
                  hasRooms(l) ? (
                    <RoomRows key={l.id} l={l} days={days} bookings={bookings} onPick={setPick} />
                  ) : (
                    <tr key={l.id}>
                      <NameCell l={l} sub="целиком" />
                      {days.map((d) => (
                        <WholeTd key={d} c={wholeCell(l, bookings, d)} weekend={[0, 6].includes(weekday(d))} first={d === days[0]} onClick={() => setPick({ kind: 'whole', l, date: d })} />
                      ))}
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>

          {/* обозначения */}
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
            <Legend cls="bg-teal" text="Занято бронью" />
            <Legend cls="bg-coral-soft ring-1 ring-coral/40" text="Есть запрос" />
            <Legend cls="stripes bg-line" text="Закрыто вами" />
            <Legend cls="bg-teal-soft" text="Свободно" />
            <Legend cls="bg-[#F4BE4B]/60" text="Мало свободных" />
            <Legend cls="bg-[#E5484D]" text="Мест нет" />
          </ul>
          <p className="mt-2 text-xs text-muted">Нажмите на день, чтобы увидеть брони, закрыть или открыть даты. В номерах число — сколько свободно.</p>
        </>
      )}
      {live && <DaySheet p={live} bookings={bookings} onSave={saveListing} onClose={() => setPick(null)} />}
    </>
  );
}

function Legend({ cls, text }: { cls: string; text: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={`inline-block h-3.5 w-5 rounded ${cls}`} />
      {text}
    </li>
  );
}

function TodayTile({ icon, value, label, list, titleOf }: { icon: 'door' | 'back' | 'home'; value: number | null; label: string; list: Booking[]; titleOf: (id: string) => string }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(10,47,53,0.06)] sm:p-4">
      <span className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal-text">
          <Icon name={icon} size={16} />
        </span>
        {value !== null && <span className="font-display text-2xl font-bold">{value}</span>}
        <span className="text-sm leading-tight text-muted">{label}</span>
      </span>
      {list.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 text-xs">
          {list.slice(0, 3).map((b) => (
            <li key={b.id} className="truncate">
              <b>{b.guestName ?? 'Гость'}</b> · {titleOf(b.propertyId)}
            </li>
          ))}
          {list.length > 3 && <li className="text-muted">и ещё {list.length - 3}</li>}
        </ul>
      )}
    </div>
  );
}

function NameCell({ l, sub, strong = true }: { l: HostListing; sub?: string; strong?: boolean }) {
  return (
    <th scope="row" className="sticky left-0 z-10 w-36 min-w-36 border-b border-r border-line bg-white px-3 py-2 text-left font-normal sm:w-56 sm:min-w-56">
      <Link href={routes.object(l.id)} title={l.title} className={`line-clamp-2 leading-tight hover:underline ${strong ? 'font-semibold' : ''}`}>
        {shortTitle(l.title)}
      </Link>
      {sub && <span className="block truncate text-xs text-muted">{sub}</span>}
    </th>
  );
}

const cellBase = 'h-12 w-12 min-w-12 border-b border-line p-0.5';

function WholeTd({ c, weekend, first, onClick }: { c: ReturnType<typeof wholeCell>; weekend: boolean; first: boolean; onClick: () => void }) {
  const inner =
    c.kind === 'booked' ? (
      <span className="flex h-full w-full items-center justify-start overflow-hidden rounded-md bg-teal px-1 text-xs font-semibold text-[#fff]">
        {(c.first || first) && (c.booking.guestName ?? 'Гость').split(' ')[0]}
      </span>
    ) : c.kind === 'request' ? (
      <span className="flex h-full w-full items-center justify-center rounded-md bg-coral-soft text-[11px] font-semibold text-coral-text ring-1 ring-inset ring-coral/40">запрос</span>
    ) : c.kind === 'closed' ? (
      <span className="stripes flex h-full w-full rounded-md bg-line" />
    ) : (
      <span className="flex h-full w-full rounded-md bg-teal-soft/60" />
    );
  const label = c.kind === 'booked' ? `Занято: ${c.booking.guestName ?? 'гость'}` : c.kind === 'request' ? 'Есть запрос' : c.kind === 'closed' ? 'Закрыто' : 'Свободно';
  return (
    <td className={`${cellBase} ${weekend ? 'bg-sand-soft/40' : ''}`}>
      <button type="button" onClick={onClick} aria-label={label} title={label} className="block h-full w-full">
        {inner}
      </button>
    </td>
  );
}

/** Цвет клетки номеров по тому, сколько свободно */
function roomTone(c: RoomCell) {
  if (c.free === 0) return 'bg-[#E5484D] text-[#fff] font-bold';
  if (c.free < c.count && c.free <= c.count / 3) return 'bg-[#F4BE4B]/35 text-ink font-bold';
  return 'bg-teal-soft text-teal-text';
}

function RoomRows({ l, days, bookings, onPick }: { l: HostListing; days: string[]; bookings: Booking[]; onPick: (p: DayPick) => void }) {
  const rooms = l.rooms ?? [];
  const [open, setOpen] = useState(true);
  return (
    <>
      <tr>
        <th scope="row" className="sticky left-0 z-10 w-36 min-w-36 border-b border-r border-line bg-white px-3 py-2 text-left font-normal sm:w-56 sm:min-w-56">
          <div className="flex items-start gap-1">
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Свернуть категории' : 'Показать категории'} className="-ml-1 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-sand-soft">
              <Icon name="down" size={14} className={open ? '' : '-rotate-90'} />
            </button>
            <span className="min-w-0">
              <Link href={routes.object(l.id)} title={l.title} className="line-clamp-2 font-semibold leading-tight hover:underline">
                {shortTitle(l.title)}
              </Link>
              <span className="block truncate text-xs text-muted">
                {roomsUnits(l)} {roomsUnitsWord(l)} · своб. по дням
              </span>
            </span>
          </div>
        </th>
        {days.map((d) => {
          const cells = rooms.map((r) => roomCell(l.id, r, bookings, d));
          const free = cells.reduce((s, c) => s + c.free, 0);
          const total = cells.reduce((s, c) => s + c.count, 0);
          const req = cells.some((c) => c.requested > 0);
          return (
            <td key={d} className={`${cellBase} text-center`}>
              {/* итог объекта — без заливки, чтобы не спорить с категориями; нет мест — красным */}
              <span className={`relative flex h-full w-full flex-col items-center justify-center rounded-md text-sm font-bold ${free === 0 ? 'bg-[#E5484D] text-[#fff]' : 'text-ink'}`} title={`Свободно ${free} из ${total}`}>
                {free}
                {req && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-coral ring-1 ring-[#fff]" aria-label="есть запрос" />}
              </span>
            </td>
          );
        })}
      </tr>
      {open &&
        rooms.map((r) => (
          <tr key={r.id}>
            <th scope="row" className="sticky left-0 z-10 w-36 min-w-36 border-b border-r border-line bg-white py-1.5 pl-8 pr-3 text-left font-normal sm:w-56 sm:min-w-56">
              <span className="line-clamp-1 text-[13px] leading-tight">{r.name || 'Категория'}</span>
              <span className="block text-[11px] text-muted">{unitsLabel(r, r.count)}</span>
            </th>
            {days.map((d) => {
              const c = roomCell(l.id, r, bookings, d);
              return (
                <td key={d} className={`${cellBase} text-center`}>
                  <button
                    type="button"
                    onClick={() => onPick({ kind: 'room', l, r, date: d })}
                    title={`Свободно ${c.free} из ${c.count}${c.closed ? `, закрыто ${c.closed}` : ''}${c.requested ? `, в запросах ${c.requested}` : ''}`}
                    className={`relative flex h-full w-full items-center justify-center rounded-md text-[13px] font-semibold hover:ring-2 hover:ring-ink/30 ${roomTone(c)} ${c.closed ? 'stripes' : ''}`}
                  >
                    {c.free}
                    {c.requested > 0 && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-coral ring-1 ring-[#fff]" />}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
    </>
  );
}

/** Окно дня: брони этой ночи и закрыть/открыть */
function DaySheet({ p, bookings, onSave, onClose }: { p: DayPick; bookings: Booking[]; onSave: (l: HostListing) => void; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const { l, date } = p;
  const night = bookings
    .filter((b) => b.propertyId === l.id && covers(b, date) && b.status !== 'cancelled' && (p.kind === 'whole' || b.roomId === p.r.id))
    .sort((a, b) => Number(isBusy(b)) - Number(isBusy(a)));

  let body: ReactNode;
  if (p.kind === 'whole') {
    const c = wholeCell(l, bookings, date);
    const closed = l.blockedDates.includes(date);
    body =
      c.kind === 'booked' ? (
        <p className="text-sm text-muted">Ночь занята бронью — закрывать не нужно.</p>
      ) : (
        <button
          type="button"
          onClick={() => onSave({ ...l, blockedDates: closed ? l.blockedDates.filter((d) => d !== date) : [...l.blockedDates, date].sort() })}
          className={`h-12 w-full rounded-btn font-semibold ${closed ? 'bg-teal text-[#fff]' : 'border-2 border-ink bg-white'}`}
        >
          {closed ? 'Открыть дату для гостей' : 'Закрыть дату'}
        </button>
      );
  } else {
    const c = roomCell(l.id, p.r, bookings, date);
    const max = Math.max(0, c.count - c.booked);
    body = (
      <>
        <p className="text-lg font-bold">
          Свободно {c.free} из {c.count}
        </p>
        <p className="text-sm text-muted">
          Занято бронями: {c.booked}
          {c.requested > 0 && ` · в запросах: ${c.requested}`}
        </p>
        <div className="mt-2 rounded-btn bg-white px-3">
          <Stepper
            label="Закрыто вами"
            hint="Например, гости пришли не через Uplace или номер на ремонте"
            value={Math.min(c.closed, max)}
            min={0}
            max={max}
            onChange={(v) => onSave({ ...l, rooms: (l.rooms ?? []).map((r) => (r.id === p.r.id ? { ...r, closures: setClosedOn(r.closures, date, v) } : r)) })}
          />
        </div>
      </>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-cream shadow-2xl outline-none sm:max-w-md sm:rounded-[28px]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id="day-title" className="font-display text-xl font-bold">
              {dayLong(date)}
            </h2>
            <p className="truncate text-sm text-muted">
              {shortTitle(l.title)}
              {p.kind === 'room' && ` · ${p.r.name}`}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-soft hover:bg-sand-soft">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
          {body}
          <section>
            <h3 className="text-sm font-semibold">{night.length ? 'Брони и запросы на эту ночь' : 'На эту ночь броней нет'}</h3>
            {night.length > 0 && (
              <ul className="mt-2 space-y-2">
                {night.map((b) => (
                  <li key={b.id} className="rounded-btn bg-white px-3 py-2 text-sm">
                    <span className="flex items-center justify-between gap-2">
                      <b className="truncate">{b.guestName ?? 'Гость'}</b>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${isBusy(b) ? 'bg-teal-soft text-teal-text' : 'bg-coral-soft text-coral-text'}`}>{STATUS[b.status]}</span>
                    </span>
                    <span className="block text-muted">
                      {formatRange(b.checkIn, b.checkOut)}
                      {b.roomId && ` · ${bookingRoomLabel(b)}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {night.some((b) => b.status === 'pending') && (
              <Link href="/host" className="mt-2 inline-block text-sm font-semibold text-teal-text hover:underline">
                Ответить на запрос на панели →
              </Link>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
