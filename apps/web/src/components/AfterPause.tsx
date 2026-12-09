'use client';

import { useEffect, useState, type ReactNode } from 'react';

/**
 * Экраны «не найдено / пусто» показываем, только если пустота держится дольше паузы.
 * Пока данные догружаются (переход между страницами, вход, сохранение черновика), их нет
 * доли секунды — без паузы Капи «ничего не найдено» мелькал и тут же пропадал.
 * Компонент снимается, как только данные появились, — пауза начинается заново.
 */
export function AfterPause({ ms = 1200, children }: { ms?: number; children: ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return show ? <>{children}</> : <div className="min-h-[40vh]" aria-busy="true" />;
}
