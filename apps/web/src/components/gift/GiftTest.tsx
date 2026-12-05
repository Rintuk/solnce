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
  return <GiftBalloons key={show} onClose={() => setShow(0)} />;
}
