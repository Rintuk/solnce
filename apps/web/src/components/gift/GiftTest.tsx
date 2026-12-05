'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { GiftBalloons } from './GiftBalloons';

/** Визуальная проверка подарка: добавь ?gift=test к адресу любой страницы. Ничего не начисляет. */
export function GiftTest() {
  const pathname = usePathname();
  const [show, setShow] = useState(0);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('gift') === 'test') setShow((n) => n || 1);
  }, [pathname]);
  if (!show) return null;
  return <GiftBalloons key={show} onClose={() => setShow(0)} />;
}
