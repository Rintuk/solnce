/**
 * Время года для фона входа (живое озеро): по календарю Бишкека.
 * Посмотреть любое: ?season=winter|spring|summer|autumn (вместе с ?t=dawn|day|sunset|night).
 *
 * ОТКАТ: SEASONAL_LOGIN = false — вход снова всегда летний (как до сезонов, метка git `pre-seasons`).
 */
export const SEASONAL_LOGIN = true;

export type Season = 'summer' | 'winter' | 'spring' | 'autumn';
const SEASONS: Season[] = ['summer', 'winter', 'spring', 'autumn'];

/** Номер сезона для шейдера: 0 лето, 1 зима, 2 весна, 3 осень */
export const SEASON_CODE: Record<Season, number> = { summer: 0, winter: 1, spring: 2, autumn: 3 };

/** Дата по Бишкеку (UTC+6 круглый год) */
function bishkekDate(d = new Date()) {
  return new Date(d.getTime() + 6 * 3600_000);
}

export function seasonNow(): Season {
  const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('season') : null;
  if (q && (SEASONS as string[]).includes(q)) return q as Season;
  if (!SEASONAL_LOGIN) return 'summer';
  const m = bishkekDate().getUTCMonth(); // 0 — январь
  if (m === 11 || m <= 1) return 'winter';
  if (m <= 4) return 'spring';
  if (m <= 7) return 'summer';
  return 'autumn';
}

/** Новогодняя ёлка на берегу: 25 декабря — 7 января (или ?tree=1) */
export function newYearNow(): boolean {
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tree') === '1') return true;
  const d = bishkekDate();
  const m = d.getUTCMonth();
  const day = d.getUTCDate();
  return (m === 11 && day >= 25) || (m === 0 && day <= 7);
}
