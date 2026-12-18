'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { isShowcase } from '@/lib/db';

/**
 * Значок в левом верхнем углу фото карточки: у примера из витрины — «Пример объявления»,
 * у настоящего — то, что передали (например, «Суперхозяин»).
 * Пример определяем после загрузки страницы: в собранном HTML базы ещё нет, иначе была бы ошибка гидрации (#418).
 */
export function ShowcaseBadge({ id, glass, children }: { id: string; glass: string; children?: ReactNode }) {
  const [showcase, setShowcase] = useState(false);
  useEffect(() => setShowcase(isShowcase(id)), [id]);
  if (!showcase) return <>{children}</>;
  return (
    <span className={`absolute left-3 top-3 rounded-full px-3 py-1.5 text-[13px] font-semibold text-white ${glass}`}>
      Пример объявления
    </span>
  );
}
