/** Занятость объектов хозяина по ночам — для экрана «Занятость» (шахматка) */
import type { Booking, HostListing, RoomClosure, RoomType } from '@solnce/types';

/** Дата ГГГГ-ММ-ДД ± n дней (в UTC, чтобы не зависеть от часового пояса) */
export function shiftDate(date: string, n: number): string {
  const d = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + n));
  return d.toISOString().slice(0, 10);
}

/** Бронь занимает ночь date (выезд — не ночь) */
export const covers = (b: Pick<Booking, 'checkIn' | 'checkOut'>, date: string) => b.checkIn <= date && date < b.checkOut;
/** Подтверждённая или прошедшая бронь занимает жильё; запрос — ещё нет */
export const isBusy = (b: Pick<Booking, 'status'>) => b.status === 'confirmed' || b.status === 'completed';

/** Ночи подряд с from: ['2026-12-16', …] */
export function nightsFrom(from: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftDate(from, i));
}

export type WholeCell =
  | { kind: 'booked'; booking: Booking; first: boolean }
  | { kind: 'request'; bookings: Booking[] }
  | { kind: 'closed' }
  | { kind: 'free' };

/** Объект целиком (дом, квартира): ночь занята бронью, есть запрос, закрыта хозяином или свободна */
export function wholeCell(l: Pick<HostListing, 'id' | 'blockedDates'>, bookings: Booking[], date: string): WholeCell {
  const own = bookings.filter((b) => b.propertyId === l.id && covers(b, date));
  const busy = own.find(isBusy);
  if (busy) return { kind: 'booked', booking: busy, first: busy.checkIn === date };
  if (l.blockedDates?.includes(date)) return { kind: 'closed' };
  const req = own.filter((b) => b.status === 'pending');
  if (req.length) return { kind: 'request', bookings: req };
  return { kind: 'free' };
}

export interface RoomCell {
  count: number;
  booked: number;
  closed: number;
  free: number;
  /** Номеров в запросах, ещё не подтверждённых */
  requested: number;
}

/** Закрыто хозяином вручную в ночь date */
export const closedOn = (r: Pick<RoomType, 'closures'>, date: string) => (r.closures ?? []).reduce((s, c) => (c.from <= date && date <= c.to ? s + c.units : s), 0);

/** Категория номеров в ночь date: сколько занято бронями, закрыто, свободно */
export function roomCell(propertyId: string, r: RoomType, bookings: Booking[], date: string): RoomCell {
  let booked = 0;
  let requested = 0;
  for (const b of bookings) {
    if (b.propertyId !== propertyId || b.roomId !== r.id || !covers(b, date)) continue;
    const u = Math.max(1, b.units ?? 1);
    if (isBusy(b)) booked += u;
    else if (b.status === 'pending') requested += u;
  }
  const closed = closedOn(r, date);
  return { count: r.count, booked, closed, requested, free: Math.max(0, r.count - booked - closed) };
}

/**
 * Задать, сколько номеров закрыто вручную в одну ночь: закрытия, которые её покрывают, режем
 * вокруг этой ночи (остальные их ночи не меняются) и добавляем одно закрытие на эту ночь.
 */
export function setClosedOn(closures: RoomClosure[] | undefined, date: string, units: number): RoomClosure[] {
  const prev = shiftDate(date, -1);
  const next = shiftDate(date, 1);
  const out: RoomClosure[] = [];
  for (const c of closures ?? []) {
    if (!(c.from <= date && date <= c.to)) {
      out.push(c);
      continue;
    }
    if (c.from <= prev) out.push({ ...c, id: `${c.id}-a`, to: prev });
    if (next <= c.to) out.push({ ...c, id: `${c.id}-b`, from: next });
  }
  if (units > 0) out.push({ id: `cl-${date}-${Math.random().toString(36).slice(2, 7)}`, from: date, to: date, units });
  return out.sort((a, b) => a.from.localeCompare(b.from));
}

/** Сегодня у хозяина: заезды, выезды, живут сейчас, ждут ответа */
export function todaySummary(bookings: Booking[], ids: Set<string>, today: string) {
  const own = bookings.filter((b) => ids.has(b.propertyId));
  return {
    arrivals: own.filter((b) => isBusy(b) && b.checkIn === today),
    departures: own.filter((b) => isBusy(b) && b.checkOut === today),
    staying: own.filter((b) => isBusy(b) && covers(b, today)),
    pending: own.filter((b) => b.status === 'pending' && b.checkOut > today),
  };
}

/**
 * Короткое название для шахматки — без расположения:
 * «Пансионат «У Капи» на первой линии · Чолпон-Ата» → «Пансионат «У Капи»»; без кавычек — до « · » или запятой
 */
export function shortTitle(title: string): string {
  const t = title.trim();
  if (!t) return 'Без названия';
  const q = t.match(/^[^«]*«[^»]+»/);
  if (q) return q[0].trim();
  return t.split(/\s+·\s+|,\s*/)[0].trim() || t;
}
