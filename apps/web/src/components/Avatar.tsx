'use client';

import { useEffect, useState } from 'react';
import { initialsOf } from '@/lib/auth';

/**
 * Аватар: фото, а если его нет или оно не открылось (ссылка устарела, файл удалён, у Telegram пустая картинка) — первая буква имени.
 * Размер, цвет фона и шрифт задаёт className.
 */
export function Avatar({ src, name, fallbackName, className = '' }: { src?: string | null; name?: string | null; fallbackName?: string | null; className?: string }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  const letter = initialsOf(name || fallbackName);
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" onError={() => setBroken(true)}
          // Telegram без фото (или со скрытым) отдаёт прозрачную картинку 1×1 — это не фото
          onLoad={(e) => e.currentTarget.naturalWidth < 3 && setBroken(true)}
        />
      ) : (
        <span aria-hidden="true">{letter}</span>
      )}
    </span>
  );
}
