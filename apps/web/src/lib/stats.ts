import type { Booking, HostStats, Period } from '@solnce/types';

/** Длина периода и шаг графика */
const SHAPE: Record<Period, { days: number; buckets: number }> = {
  '7d': { days: 7, buckets: 7 },
  '30d': { days: 30, buckets: 10 },
  season: { days: 91, buckets: 13 },
  year: { days: 364, buckets: 12 },
};

const DAY = 864e5;

export interface RealStats extends Omit<HostStats, 'viewsDelta' | 'requestsDelta' | 'responseRate' | 'guestRating'> {
  /** Рост просмотров к прошлому периоду, % (null — в прошлом периоде просмотров не было) */
  viewsDelta: number | null;
  requestsDelta: number;
  /** Доля запросов, на которые хозяин ответил (подтвердил или отменил), % (null — запросов нет) */
  responseRate: number | null;
  guestRating: number | null;
}

/**
 * Настоящая статистика хозяина за период: просмотры его объявлений и запросы к ним.
 * views — даты просмотров по объявлению, bookings — запросы гостей.
 */
export function computeStats(ids: string[], views: Record<string, string[]>, bookings: Booking[], period: Period, ratings: number[], now = Date.now()): RealStats {
  const { days, buckets } = SHAPE[period];
  const start = now - days * DAY;
  const prevStart = start - days * DAY;
  const own = new Set(ids);
  const viewTimes = ids.flatMap((id) => views[id] ?? []).map((t) => Date.parse(t));
  const reqs = bookings.filter((b) => own.has(b.propertyId) && b.createdAt);
  const reqTimes = reqs.map((b) => Date.parse(b.createdAt!));

  const inRange = (t: number, a: number, b: number) => t >= a && t < b;
  const v = viewTimes.filter((t) => inRange(t, start, now + 1)).length;
  const vPrev = viewTimes.filter((t) => inRange(t, prevStart, start)).length;
  const r = reqTimes.filter((t) => inRange(t, start, now + 1)).length;
  const rPrev = reqTimes.filter((t) => inRange(t, prevStart, start)).length;
  const periodReqs = reqs.filter((b) => inRange(Date.parse(b.createdAt!), start, now + 1));
  const answered = periodReqs.filter((b) => b.status !== 'pending').length;

  const step = (days * DAY) / buckets;
  const chart = Array.from({ length: buckets }, (_, i) => {
    const a = start + i * step;
    const b = a + step;
    const d = new Date(b - 1);
    const label =
      period === '7d'
        ? d.toLocaleDateString('ru-RU', { weekday: 'short' })
        : period === 'year'
          ? d.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '')
          : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'numeric' });
    return { label, views: viewTimes.filter((t) => inRange(t, a, b)).length, requests: reqTimes.filter((t) => inRange(t, a, b)).length };
  });

  const rated = ratings.filter((x) => x > 0);
  return {
    period,
    views: v,
    viewsDelta: vPrev > 0 ? Math.round(((v - vPrev) / vPrev) * 100) : null,
    requests: r,
    requestsDelta: r - rPrev,
    responseRate: periodReqs.length ? Math.round((answered / periodReqs.length) * 100) : null,
    guestRating: rated.length ? Math.round((rated.reduce((s, x) => s + x, 0) / rated.length) * 100) / 100 : null,
    chart,
  };
}

/** «▲ +12%» / «▼ −5%» / пусто */
export function deltaLabel(n: number | null, unit = '%'): string | undefined {
  if (n == null || n === 0) return undefined;
  return `${n > 0 ? '▲ +' : '▼ −'}${Math.abs(n)}${unit}`;
}
