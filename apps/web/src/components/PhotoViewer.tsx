'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PhotoTone } from '@solnce/types';
import { IDB_PREFIX, photoUrl } from '@/lib/photos';
import { PropertyPhoto } from './PropertyPhoto';
import { Icon } from './Icon';

/**
 * Фото на весь экран: листание (свайп, стрелки, клавиши ← →), увеличение —
 * двумя пальцами, двойным касанием/щелчком, колёсиком и кнопками «+ / −»; увеличенное фото двигается пальцем или мышью.
 * Масштаб страницы в приложении выключен, поэтому увеличение — своё, только внутри просмотра.
 */
const MAX = 4;

export function PhotoViewer({
  images,
  tones,
  title,
  start,
  onClose,
}: {
  images: string[];
  tones: PhotoTone[];
  title: string;
  start: number;
  onClose: (last: number) => void;
}) {
  const count = Math.max(1, images.length || tones.length);
  const [i, setI] = useState(start);
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; s: number; x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const lastTap = useRef(0);

  const reset = () => setT({ s: 1, x: 0, y: 0 });
  const go = useCallback(
    (d: number) => {
      setI((v) => (v + d + count) % count);
      reset();
    },
    [count],
  );
  const close = useCallback(() => onClose(i), [onClose, i]);

  // не даём странице под просмотром прокручиваться; Esc и стрелки
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', key);
    };
  }, [close, go]);

  /**
   * Границы сдвига — по самому фото, а не по экрану: увеличенное фото можно довести до любого угла,
   * но не дальше его края (без чёрных полей). Если фото по стороне меньше экрана — по ней оно по центру.
   */
  const clamp = (s: number, x: number, y: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || s <= 1) return { s: Math.max(1, s), x: 0, y: 0 };
    const el = content.current?.firstElementChild as HTMLElement | null;
    // offsetWidth — размер без масштаба
    const w = el?.offsetWidth || r.width;
    const h = el?.offsetHeight || r.height;
    const mx = Math.max(0, (w * s - r.width) / 2);
    const my = Math.max(0, (h * s - r.height) / 2);
    return { s, x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
  };

  /** Увеличить к точке (cx, cy) — она остаётся под пальцем/курсором */
  const zoomAt = (ns: number, cx: number, cy: number, from = t) => {
    const r = box.current?.getBoundingClientRect();
    ns = Math.min(MAX, Math.max(1, ns));
    if (!r) return setT(clamp(ns, 0, 0));
    const ox = cx - (r.left + r.width / 2);
    const oy = cy - (r.top + r.height / 2);
    const k = ns / from.s;
    setT(clamp(ns, ox - (ox - from.x) * k, oy - (oy - from.y) * k));
  };

  const center = () => {
    const r = box.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: 0, y: 0 };
  };

  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...pts.current.values()];
    if (p.length === 2) {
      gesture.current = { dist: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), s: t.s, x: t.x, y: t.y, px: (p[0].x + p[1].x) / 2, py: (p[0].y + p[1].y) / 2, moved: true };
    } else if (p.length === 1) {
      gesture.current = { dist: 0, s: t.s, x: t.x, y: t.y, px: e.clientX, py: e.clientY, moved: false };
    }
  };

  const onMove = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId) || !gesture.current) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    const p = [...pts.current.values()];
    if (p.length >= 2 && g.dist) {
      // два пальца: точка фото под ними остаётся под пальцами — и растягивается, и двигается вслед
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      const ns = Math.min(MAX, Math.max(1, g.s * (d / g.dist)));
      const k = ns / g.s;
      const ox = g.px - (r.left + r.width / 2);
      const oy = g.py - (r.top + r.height / 2);
      const mx = (p[0].x + p[1].x) / 2 - g.px;
      const my = (p[0].y + p[1].y) / 2 - g.py;
      setT(clamp(ns, ox - (ox - g.x) * k + mx, oy - (oy - g.y) * k + my));
      return;
    }
    const dx = e.clientX - g.px;
    const dy = e.clientY - g.py;
    if (Math.abs(dx) + Math.abs(dy) > 6) g.moved = true;
    // увеличено — двигаем фото; нет — показываем, что фото «тянется» для листания
    setT(t.s > 1 ? clamp(g.s, g.x + dx, g.y + dy) : { s: 1, x: dx, y: 0 });
  };

  const onUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    const wasPinch = pts.current.size >= 2;
    pts.current.delete(e.pointerId);
    if (wasPinch) {
      // остался один палец — продолжаем двигать от текущего положения
      const rest = [...pts.current.values()][0];
      gesture.current = rest ? { dist: 0, s: t.s, x: t.x, y: t.y, px: rest.x, py: rest.y, moved: true } : null;
      if (t.s < 1.05) reset();
      return;
    }
    gesture.current = null;
    if (!g) return;
    if (t.s <= 1) {
      const dx = e.clientX - g.px;
      if (Math.abs(dx) > 60 && count > 1) return go(dx < 0 ? 1 : -1);
      setT({ s: 1, x: 0, y: 0 });
    }
    if (!g.moved) {
      // двойное касание / щелчок: увеличить к точке или вернуть
      const now = Date.now();
      if (now - lastTap.current < 300) {
        lastTap.current = 0;
        if (t.s > 1) reset();
        else zoomAt(2.5, e.clientX, e.clientY, { s: 1, x: 0, y: 0 });
      } else lastTap.current = now;
    }
  };

  const onWheel = (e: React.WheelEvent) => zoomAt(t.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY);

  const dragging = !!gesture.current;
  const src = images[i];

  return (
    <div role="dialog" aria-modal="true" aria-label={`${title}: фото ${i + 1} из ${count}`} className="fixed inset-0 z-[70] flex flex-col bg-[#05090A] text-[#fff]">
      <div className="flex items-center justify-between gap-3 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <span className="rounded-full bg-[#ffffff1f] px-3 py-1 text-sm font-semibold tabular-nums">
          {i + 1} / {count}
        </span>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Уменьшить" disabled={t.s <= 1} onClick={() => zoomAt(t.s / 1.5, center().x, center().y)} className="flex h-11 w-11 items-center justify-center rounded-full text-2xl leading-none hover:bg-[#ffffff1f] disabled:opacity-30">
            −
          </button>
          <button type="button" aria-label="Увеличить" disabled={t.s >= MAX} onClick={() => zoomAt(t.s * 1.5, center().x, center().y)} className="flex h-11 w-11 items-center justify-center rounded-full text-2xl leading-none hover:bg-[#ffffff1f] disabled:opacity-30">
            +
          </button>
          <button type="button" aria-label="Закрыть" onClick={close} className="ml-1 flex h-11 w-11 items-center justify-center rounded-full bg-[#ffffff1f] hover:bg-[#ffffff33]">
            <Icon name="close" size={20} />
          </button>
        </div>
      </div>

      <div
        ref={box}
        className="relative min-h-0 flex-1 touch-none select-none overflow-hidden"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={onWheel}
        style={{ cursor: t.s > 1 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in' }}
      >
        <div
          ref={content}
          className="absolute inset-0 flex items-center justify-center will-change-transform"
          style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})`, transition: dragging ? 'none' : 'transform 0.22s ease-out' }}
        >
          {src ? <ViewerImage key={src} src={src} alt={`${title}, фото ${i + 1}`} /> : <PropertyPhoto tone={tones[i]} variant={i + title.length} label={`${title}, фото ${i + 1}`} className="aspect-[4/3] w-full max-w-3xl" />}
        </div>

        {count > 1 && t.s <= 1 && (
          <>
            <button type="button" aria-label="Предыдущее фото" onPointerDown={(e) => e.stopPropagation()} onClick={() => go(-1)} className="absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-[#ffffff26] hover:bg-[#ffffff40] md:flex">
              <Icon name="back" size={22} />
            </button>
            <button type="button" aria-label="Следующее фото" onPointerDown={(e) => e.stopPropagation()} onClick={() => go(1)} className="absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-[#ffffff26] hover:bg-[#ffffff40] md:flex">
              <Icon name="chevron" size={22} />
            </button>
          </>
        )}
      </div>

      <p className="px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 text-center text-xs text-[#ffffffa6]">
        {t.s > 1 ? 'Двойное касание — вернуть' : count > 1 ? 'Листайте пальцем · два пальца или двойное касание — увеличить' : 'Два пальца или двойное касание — увеличить'}
      </p>
    </div>
  );
}

/** Фото целиком (без обрезки); фото из браузера хозяина («idb:…») сначала превращаем в адрес */
function ViewerImage({ src, alt }: { src: string; alt: string }) {
  const [url, setUrl] = useState<string | null>(src.startsWith(IDB_PREFIX) ? null : src);
  useEffect(() => {
    if (!src.startsWith(IDB_PREFIX)) return;
    let alive = true;
    void photoUrl(src).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [src]);
  if (!url) return <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#ffffff40] border-t-[#fff]" aria-label="Загружаем фото" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} draggable={false} className="pointer-events-none max-h-full max-w-full object-contain" />;
}
