'use client';

import { useSyncExternalStore } from 'react';
import { KGS_PER, rateOk, setRates, type RateCode } from '@solnce/api-client';

/**
 * Курсы — официальные, Нацбанка КР (функция Cloudflare /api/fx, раз в несколько часов).
 * Последние курсы храним в браузере: при открытии сайта цены сразу считаются по ним, без перерисовки.
 * Свежие курсы применяются тихо и сохраняются на следующий раз. Нет связи — остаются последние известные.
 * Курсы прошлого дня тоже храним — для стрелок «вырос / упал» в табличке.
 */
const KEY = 'solnce-fx';
const OLD_KEY = 'solnce-fx-usd';

type Rates = Partial<Record<RateCode, number>>;
export interface FxState {
  rates: Record<RateCode, number>;
  date: string | null;
  prev: Rates | null;
  prevDate: string | null;
}

function clean(r: unknown): Rates {
  const out: Rates = {};
  if (r && typeof r === 'object') for (const k of Object.keys(KGS_PER) as RateCode[]) if (rateOk(k, (r as Rates)[k])) out[k] = (r as Rates)[k];
  return out;
}

let state: FxState = { rates: { ...KGS_PER }, date: null, prev: null, prevDate: null };
const listeners = new Set<() => void>();
function emit(next: FxState) {
  state = next;
  listeners.forEach((l) => l());
}

let started = false;
export function initFx(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  let saved: { rates?: Rates; date?: string | null; prev?: Rates | null; prevDate?: string | null } | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!saved) {
      const old = JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null') as { usd?: number; date?: string } | null;
      if (old?.usd) saved = { rates: { USD: old.usd }, date: old.date ?? null };
    }
  } catch {
    /* хранилище недоступно */
  }
  if (saved?.rates) {
    setRates(clean(saved.rates));
    state = { rates: { ...KGS_PER }, date: saved.date ?? null, prev: saved.prev ? clean(saved.prev) : null, prevDate: saved.prevDate ?? null };
  }
  void fetch('/api/fx')
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { usd?: number; rates?: Rates; date?: string } | null) => {
      if (!d) return;
      const fresh = clean(d.rates ?? { USD: d.usd });
      if (!fresh.USD) return;
      setRates(fresh);
      // новый день — вчерашние курсы уходят в «прошлые»
      const newDay = !!d.date && d.date !== state.date && !!state.date;
      const next: FxState = {
        rates: { ...KGS_PER },
        date: d.date ?? state.date,
        prev: newDay ? { ...state.rates } : state.prev,
        prevDate: newDay ? state.date : state.prevDate,
      };
      emit(next);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* игнорируем */
      }
    })
    .catch(() => undefined);
}

/** Курсы для таблички: обновляется, когда пришли свежие */
export function useFx(): FxState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
