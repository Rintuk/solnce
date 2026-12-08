'use client';

import { useEffect, useState } from 'react';

/** Время суток по Бишкеку — для фона входа. Проверить любое: ?t=dawn|day|sunset|night */
export type DayPhase = 'dawn' | 'day' | 'sunset' | 'night';

const PHASES: DayPhase[] = ['dawn', 'day', 'sunset', 'night'];

export function phaseNow(): DayPhase {
  const t = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('t') : null;
  if (t && (PHASES as string[]).includes(t)) return t as DayPhase;
  // Бишкек — UTC+6 круглый год
  const d = new Date();
  const h = (d.getUTCHours() + 6 + d.getUTCMinutes() / 60) % 24;
  if (h >= 5 && h < 8.5) return 'dawn';
  if (h >= 8.5 && h < 17.5) return 'day';
  if (h >= 17.5 && h < 20.5) return 'sunset';
  return 'night';
}

/** Узнаём уже в браузере (страница собрана заранее); до этого — null, чтобы не мигать не тем временем */
export function useDayPhase() {
  const [phase, setPhase] = useState<DayPhase | null>(null);
  useEffect(() => {
    setPhase(phaseNow());
    const id = setInterval(() => setPhase(phaseNow()), 5 * 60_000);
    return () => clearInterval(id);
  }, []);
  return phase;
}
