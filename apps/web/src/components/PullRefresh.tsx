'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const TRIGGER = 64; // насколько потянуть, чтобы обновить, px
const MAX = 96;

export type PullSide = 'top' | 'bottom';

/**
 * «Потяни — обновится»: в самом начале блока тянем вниз, в самом конце (если передан atBottom) — вверх.
 * atTop / atBottom — проверки «мы у края» (у переписки — свой scrollTop, у списка — прокрутка страницы).
 */
export function usePullRefresh(onRefresh: () => Promise<unknown>, atTop: () => boolean, atBottom?: () => boolean) {
  // элемент может появиться позже (после загрузки) — поэтому привязка через ref-функцию
  const [el, setEl] = useState<HTMLElement | null>(null);
  const ref = useCallback((node: HTMLElement | null) => setEl(node), []);
  const [pull, setPull] = useState(0);
  const [loading, setLoading] = useState(false);
  const start = useRef<number | null>(null);
  const [side, setSide] = useState<PullSide>('top');
  const sideRef = useRef<PullSide | null>(null);
  const can = useRef({ top: false, bottom: false });
  const pullRef = useRef(0);
  const busy = useRef(false);
  const cb = useRef({ onRefresh, atTop, atBottom });
  cb.current = { onRefresh, atTop, atBottom };

  useEffect(() => {
    if (!el) return;
    const set = (v: number) => {
      pullRef.current = v;
      setPull(v);
    };
    const down = (e: TouchEvent) => {
      start.current = null;
      sideRef.current = null;
      if (busy.current || e.touches.length !== 1) return;
      can.current = { top: cb.current.atTop(), bottom: !!cb.current.atBottom?.() };
      if (can.current.top || can.current.bottom) start.current = e.touches[0].clientY;
    };
    const move = (e: TouchEvent) => {
      if (start.current == null) return;
      const dy = e.touches[0].clientY - start.current;
      // направление выбираем по первому движению: вниз у верхнего края, вверх — у нижнего
      const s: PullSide | null = dy > 0 && can.current.top ? 'top' : dy < 0 && can.current.bottom ? 'bottom' : null;
      if (!s || (sideRef.current && sideRef.current !== s)) {
        if (pullRef.current) set(0);
        return;
      }
      if (s === 'top' ? !cb.current.atTop() : !cb.current.atBottom?.()) return;
      if (sideRef.current !== s) {
        sideRef.current = s;
        setSide(s);
      }
      // тянем у края — не даём браузеру прокручивать/перезагружать страницу
      if (e.cancelable) e.preventDefault();
      set(Math.min(MAX, Math.abs(dy) * 0.5));
      // полоска снизу растёт внутри прокрутки — держим низ в поле зрения
      if (s === 'bottom') requestAnimationFrame(() => (el.scrollTop = el.scrollHeight));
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

  return { ref, pull, loading, side, ready: pull >= TRIGGER };
}

/** Полоска у края: стрелка поворачивается, когда можно отпускать; при обновлении — крутится. at — какой это край */
export function PullIndicator({ pull, loading, ready, side = 'top', at = 'top' }: { pull: number; loading: boolean; ready: boolean; side?: PullSide; at?: PullSide }) {
  if ((!pull && !loading) || side !== at) return null;
  const up = at === 'bottom';
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ height: pull }}
      className={`flex ${up ? 'items-start pt-2' : 'items-end pb-2'} justify-center overflow-hidden text-xs font-semibold text-muted ${loading || !pull ? 'transition-[height] duration-200' : ''}`}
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
          className={`text-teal-text transition-transform ${loading ? 'animate-spin' : ready !== up ? 'rotate-180' : ''}`}
        >
          {loading ? <path d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5" /> : <path d="M12 5v14M6 13l6 6 6-6" />}
        </svg>
        {loading ? 'Обновляем…' : ready ? 'Отпустите — обновим' : up ? 'Потяните вверх, чтобы обновить' : 'Потяните, чтобы обновить'}
      </span>
    </div>
  );
}
