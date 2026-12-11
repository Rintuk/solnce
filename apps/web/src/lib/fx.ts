'use client';

import { setKgsPerUsd } from '@solnce/api-client';

/**
 * Курс доллара — официальный, Нацбанка КР (функция Cloudflare /api/fx, раз в несколько часов).
 * Последний курс храним в браузере: при открытии сайта цены сразу считаются по нему, без перерисовки.
 * Свежий курс применяется тихо и сохраняется на следующий раз. Нет связи — остаётся последний известный.
 */
const KEY = 'solnce-fx-usd';
const ok = (v: unknown): v is number => typeof v === 'number' && v > 20 && v < 500;

let started = false;
export function initFx(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { usd?: number } | null;
    if (ok(saved?.usd)) setKgsPerUsd(saved.usd);
  } catch {
    /* хранилище недоступно */
  }
  void fetch('/api/fx')
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { usd?: number; date?: string } | null) => {
      if (!d || !ok(d.usd)) return;
      setKgsPerUsd(d.usd);
      try {
        localStorage.setItem(KEY, JSON.stringify({ usd: d.usd, date: d.date, at: Date.now() }));
      } catch {
        /* игнорируем */
      }
    })
    .catch(() => undefined);
}
