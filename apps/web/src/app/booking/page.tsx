'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { BookingFlow } from './BookingFlow';
import { isRealDate } from '@/lib/routes';

const isDate = (v: string | null): v is string => !!v && isRealDate(v);

/** Запрос на бронь: /booking?id=…&checkIn=…&checkOut=…&adults=… */
export default function BookingPage() {
  return (
    <Suspense fallback={<p className="py-24 text-center text-muted">Загружаем…</p>}>
      <Booking />
    </Suspense>
  );
}

function Booking() {
  const sp = useSearchParams();
  const id = sp.get('id') ?? '';
  const num = (k: string, d: number) => {
    const n = Number(sp.get(k));
    return sp.get(k) !== null && Number.isFinite(n) && n >= 0 ? Math.floor(n) : d;
  };
  const checkIn = sp.get('checkIn');
  const checkOut = sp.get('checkOut');
  return (
    <BookingFlow
      key={id}
      id={/^[a-z0-9-]{2,64}$/.test(id) ? id : 'not-found'}
      initial={{
        checkIn: isDate(checkIn) ? checkIn : null,
        checkOut: isDate(checkOut) ? checkOut : null,
        guests: { adults: Math.max(1, num('adults', 2)), children: num('children', 0), pets: num('pets', 0) },
        experiences: [],
        offerId: /^[0-9a-f-]{36}$/i.test(sp.get('offer') ?? '') ? sp.get('offer') : null,
        roomId: /^[A-Za-z0-9_-]{1,64}$/.test(sp.get('room') ?? '') ? sp.get('room') : null,
        units: Math.max(1, Math.min(100, num('units', 1))),
      }}
    />
  );
}
