'use client';

import { useState } from 'react';
import { initialsOf } from '@/lib/auth';

/**
 * Аватар: фото, а если его нет или оно не открылось (ссылка устарела, файл удалён, у Telegram пустая картинка) — первая буква имени.
 * Буква лежит под фото всегда: пока фото грузится (или «зависло»), кружок не пустой.
 * Размер, цвет фона и шрифт задаёт className.
 */
export function Avatar({ src, name, fallbackName, className = '' }: { src?: string | null; name?: string | null; fallbackName?: string | null; className?: string }) {
  // состояние привязано к ссылке: новая ссылка — снова «грузится», а фото из кэша не потеряется
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const broken = !!src && brokenSrc === src;
  const loaded = !!src && loadedSrc === src;
  const letter = initialsOf(name || fallbackName);
  return (
    <span className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`}>
      <span aria-hidden="true">{letter}</span>
      {src && !broken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover transition-opacity ${loaded ? 'opacity-100' : 'opacity-0'}`}
          referrerPolicy="no-referrer"
          onError={() => setBrokenSrc(src)}
          // Telegram без фото (или со скрытым) отдаёт прозрачную картинку 1×1 — это не фото
          onLoad={(e) => (e.currentTarget.naturalWidth < 3 ? setBrokenSrc(src) : setLoadedSrc(src))}
        />
      )}
    </span>
  );
}
