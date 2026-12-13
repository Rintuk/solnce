'use client';

import { useRef, useState, type ReactNode } from 'react';
import type { PhotoTone } from '@solnce/types';
import { PropertyPhoto } from './PropertyPhoto';
import { Icon } from './Icon';
import { track } from '@/lib/track';

/** Сколько фото показываем в карточке поиска — остальные на странице объявления */
const MAX_IN_CARD = 6;

/**
 * Фото в карточке поиска: листаются пальцем (прокрутка с «защёлкой»), на компьютере — стрелками при наведении.
 * Нажатие на фото по-прежнему открывает объявление; горизонтальный свайп — не нажатие.
 */
export function CardPhotos({ images, tones, title, variant, listingId, children }: { images?: string[]; listingId?: string; tones: PhotoTone[]; title: string; variant: number; children?: ReactNode }) {
  const count = Math.min(MAX_IN_CARD, Math.max(1, images?.length || tones.length));
  const strip = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const swiped = useRef(false);

  if (count < 2)
    return (
      <>
        <PropertyPhoto src={images?.[0]} tone={tones[0]} variant={variant} label={title} className="absolute inset-0 transition duration-500 group-hover:scale-[1.03]" />
        <div className="absolute inset-x-3 bottom-3">{children}</div>
      </>
    );

  const go = (e: React.MouseEvent, d: number) => {
    // стрелки внутри ссылки на объявление — не переходим
    e.preventDefault();
    e.stopPropagation();
    const el = strip.current;
    if (!el) return;
    const next = Math.min(count - 1, Math.max(0, i + d));
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <>
      <div
        ref={strip}
        onScroll={(e) => {
          const el = e.currentTarget;
          const n = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
          if (n === i) return;
          // в статистику — один раз за карточку: смотрят ли больше одного фото
          if (!swiped.current) {
            swiped.current = true;
            track('photo_swipe', { listingId });
          }
          setI(n);
        }}
        className="no-scrollbar absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {Array.from({ length: count }, (_, k) => (
          <div key={k} className="relative h-full w-full shrink-0 snap-center snap-always">
            <PropertyPhoto
              src={images?.[k]}
              tone={tones[k] ?? tones[0]}
              variant={variant + k}
              label={`${title}, фото ${k + 1} из ${count}`}
              className="absolute inset-0 transition duration-500 group-hover:scale-[1.03]"
            />
          </div>
        ))}
      </div>

      {/* низ карточки: точки (сколько фото и какое сейчас) прямо над стеклянной плашкой */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center gap-2.5">
        <div aria-hidden="true" className="flex gap-1.5">
          {Array.from({ length: count }, (_, k) => (
            <span key={k} className={`h-1.5 rounded-full bg-[#fff] shadow-[0_0_3px_rgba(0,0,0,0.45)] transition-all ${k === i ? 'w-4 opacity-100' : 'w-1.5 opacity-60'}`} />
          ))}
        </div>
        <div className="pointer-events-auto w-full">{children}</div>
      </div>

      {/* компьютер: стрелки при наведении */}
      {i > 0 && (
        <button
          type="button"
          aria-label="Предыдущее фото"
          onClick={(e) => go(e, -1)}
          className="absolute left-2 top-[38%] hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#fff]/90 text-[#0A2F35] opacity-0 shadow-md transition group-hover:opacity-100 md:flex"
        >
          <Icon name="back" size={16} />
        </button>
      )}
      {i < count - 1 && (
        <button
          type="button"
          aria-label="Следующее фото"
          onClick={(e) => go(e, 1)}
          className="absolute right-2 top-[38%] hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#fff]/90 text-[#0A2F35] opacity-0 shadow-md transition group-hover:opacity-100 md:flex"
        >
          <Icon name="chevron" size={16} />
        </button>
      )}
    </>
  );
}
