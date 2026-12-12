'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const TRIGGER = 64; // насколько потянуть, чтобы обновить, px
const MAX = 96;

/**
 * «Потяни вниз — обновится»: работает, когда блок прокручен до самого верха.
 * atTop — проверка «мы в начале» (у переписки — свой scrollTop, у списка — прокрутка страницы).
 */
export function usePullRefresh(onRefresh: () => Promise<unknown>, atTop: () => boolean) {
  // элемент может появиться позже (после загрузки) — поэтому привязка через ref-функцию
  const [el, setEl] = useState<HTMLElement | null>(null);
  const ref = useCallback((node: HTMLElement | null) => setEl(node), []);
  const [pull, setPull] = useState(0);
  const [loading, setLoading] = useState(false);
  const start = useRef<number | null>(null);
  const pullRef = useRef(0);
  const busy = useRef(false);
  const cb = useRef({ onRefresh, atTop });
  cb.current = { onRefresh, atTop };

  useEffect(() => {
    if (!el) return;
    const set = (v: number) => {
      pullRef.current = v;
      setPull(v);
    };
    const down = (e: TouchEvent) => {
      start.current = !busy.current && e.touches.length === 1 && cb.current.atTop() ? e.touches[0].clientY : null;
    };
    const move = (e: TouchEvent) => {
      if (start.current == null) return;
      const dy = e.touches[0].clientY - start.current;
      if (dy <= 0) {
        if (pullRef.current) set(0);
        return;
      }
      if (!cb.current.atTop()) return;
      // тянем вниз в самом начале — не даём браузеру прокручивать/перезагружать страницу
      if (e.cancelable) e.preventDefault();
      set(Math.min(MAX, dy * 0.5));
    };
    const up = async () => {
      if (start.current == null) return;
      start.current = null;
      if (pullRef.current < TRIGGER) return set(0);
      busy.current = true;
      setLoading(true);
      set(48);
      const t = Date.now();
      try {
        await cb.current.onRefresh();
      } finally {
        // индикатор виден хотя бы полсекунды — понятно, что обновилось
        await new Promise((r) => setTimeout(r, Math.max(0, 500 - (Date.now() - t))));
        setLoading(false);
        set(0);
        busy.current = false;
      }
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
    return () => {
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', up);
    };
  }, [el]);

  return { ref, pull, loading, ready: pull >= TRIGGER };
}

/** Полоска сверху: стрелка поворачивается, когда можно отпускать; при обновлении — крутится */
export function PullIndicator({ pull, loading, ready }: { pull: number; loading: boolean; ready: boolean }) {
  if (!pull && !loading) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ height: pull }}
      className={`flex items-end justify-center overflow-hidden pb-2 text-xs font-semibold text-muted ${loading || !pull ? 'transition-[height] duration-200' : ''}`}
    >
      <span className="flex items-center gap-2">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`text-teal-text transition-transform ${loading ? 'animate-spin' : ready ? 'rotate-180' : ''}`}
        >
          {loading ? <path d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5" /> : <path d="M12 5v14M6 13l6 6 6-6" />}
        </svg>
        {loading ? 'Обновляем…' : ready ? 'Отпустите — обновим' : 'Потяните, чтобы обновить'}
      </span>
    </div>
  );
}
