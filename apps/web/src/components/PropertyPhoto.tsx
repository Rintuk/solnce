'use client';

import { useEffect, useState } from 'react';
import type { PhotoTone } from '@solnce/types';
import { IDB_PREFIX, photoUrl } from '@/lib/photos';

/**
 * Иллюстрация-заглушка вместо фото объекта в палитре бренда.
 * Будет заменена реальными фотографиями от хозяев (этап 3).
 */
const TONES: Record<PhotoTone, { sky: string; sky2: string; sun: string; sea: string; sea2: string; sand: string }> = {
  lagoon: { sky: '#D6F1EC', sky2: '#F4FBF9', sun: '#FFF4D6', sea: '#2EC4B6', sea2: '#00A896', sand: '#EFE2BC' },
  sunset: { sky: '#FFD8C4', sky2: '#FFF0E4', sun: '#FF6B4A', sea: '#00A896', sea2: '#0A6E68', sand: '#E9D8A6' },
  sand: { sky: '#F6EFD9', sky2: '#FFFBF1', sun: '#D97746', sea: '#2EC4B6', sea2: '#00A896', sand: '#E9D8A6' },
  tropic: { sky: '#DFF3EC', sky2: '#F7FCFA', sun: '#FFB59F', sea: '#00A896', sea2: '#0A5C59', sand: '#EADBB0' },
};

export function PropertyPhoto({
  tone,
  variant = 0,
  label,
  className = '',
  src,
}: {
  tone?: PhotoTone;
  variant?: number;
  label?: string;
  className?: string;
  /** Реальное фото; иллюстрация остаётся под ним, пока снимок грузится */
  src?: string;
}) {
  const t = TONES[tone ?? 'lagoon'] ?? TONES.lagoon;
  // Фото хозяина из браузера («idb:…») превращаем в адрес после загрузки страницы
  const [resolved, setResolved] = useState<string | null>(src && !src.startsWith(IDB_PREFIX) ? src : null);
  useEffect(() => {
    if (!src) return setResolved(null);
    if (!src.startsWith(IDB_PREFIX)) return setResolved(src);
    let alive = true;
    void photoUrl(src).then((u) => alive && setResolved(u));
    return () => {
      alive = false;
    };
  }, [src]);
  const sunX = 70 + ((variant * 37) % 160);
  const gid = `g-${tone}-${variant}`;
  const showPalm = tone === 'tropic' || variant % 2 === 1;
  const showHouse = tone === 'sand' || tone === 'sunset' || variant % 3 === 0;
  return (
    <div className={`${/\babsolute\b/.test(className) ? '' : 'relative'} overflow-hidden bg-sand-soft ${className}`}>
      <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" role="img" aria-label={label ?? 'Фото объекта'}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={t.sky} />
            <stop offset="1" stopColor={t.sky2} />
          </linearGradient>
        </defs>
        <rect width="320" height="200" fill={`url(#${gid})`} />
        <circle cx={sunX} cy="78" r="26" fill={t.sun} />
        <path d="M0 108 Q80 100 160 108 T320 106 V150 H0Z" fill={t.sea} />
        <path d="M0 122 Q60 116 120 122 T240 121 T320 120 V150 H0Z" fill={t.sea2} opacity=".55" />
        <path d="M0 140 Q90 128 180 138 T320 134 V200 H0Z" fill={t.sand} />
        {showHouse && (
          <g transform="translate(196 104)" stroke="#0A2F35" strokeWidth="1.6" strokeLinejoin="round">
            <path d="M-6 22 L40 -4 L86 22 Z" fill="#D9B77A" />
            <rect x="4" y="22" width="72" height="30" fill="#FFFFFF" />
            <rect x="14" y="30" width="16" height="14" fill="#BFE9E3" />
            <rect x="48" y="30" width="18" height="22" fill="#E6DFD3" />
          </g>
        )}
        {showPalm && (
          <g transform="translate(46 64)" stroke="#0A2F35" strokeWidth="1.6" strokeLinecap="round" fill="none">
            <path d="M14 90 C10 60 12 30 22 6" strokeWidth="3" />
            <path d="M22 6 C8 0 -6 6 -12 16 M22 6 C32 -6 50 -4 58 6 M22 6 C20 -8 30 -16 40 -16 M22 6 C10 10 2 22 0 32 M22 6 C36 8 46 18 48 30" stroke="#0A6E68" strokeWidth="3" />
          </g>
        )}
      </svg>
      {resolved && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={resolved} alt={label ?? 'Фото объекта'} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      )}
    </div>
  );
}
