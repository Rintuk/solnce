'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { GiftBalloons } from './GiftBalloons';

/** Визуальная проверка подарка: ?gift=test к адресу любой страницы или строка «Тест: подарок» в профиле. Ничего не начисляет. */
export function GiftTest() {
  const pathname = usePathname();
  const [show, setShow] = useState(0);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('gift') === 'test') setShow((n) => n || 1);
  }, [pathname]);
  // запуск кнопкой (временная строка в профиле) — для установленного приложения без адресной строки
  useEffect(() => {
    const go = () => setShow((n) => n + 1);
    window.addEventListener('gift-test', go);
    return () => window.removeEventListener('gift-test', go);
  }, []);
  if (!show) return null;
  // ?box=1…12 — показать конкретную коробку, иначе случайная
  const n = typeof window === 'undefined' ? NaN : Number(new URLSearchParams(window.location.search).get('box'));
  return <GiftBalloons key={show} box={Number.isInteger(n) && n >= 1 ? n - 1 : undefined} showBoxName onClose={() => setShow(0)} />;
}
