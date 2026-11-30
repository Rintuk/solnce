'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { PropertyView } from './PropertyView';
import { isRealDate } from '@/lib/routes';

/** Объявление: /property?id=… */
export default function PropertyPage() {
  return (
    <Suspense fallback={<p className="py-24 text-center text-muted">Загружаем…</p>}>
      <ById />
    </Suspense>
  );
}

function ById() {
  const sp = useSearchParams();
  const id = sp.get('id') ?? '';
  const date = (v: string | null) => (v && isRealDate(v) ? v : null);
  const g = Number(sp.get('guests'));
  // id — только безопасные символы; иначе PropertyView покажет «не найдено»
  return (
    <PropertyView
      key={id}
      id={/^[a-z0-9-]{2,64}$/.test(id) ? id : 'not-found'}
      search={{ checkIn: date(sp.get('checkIn')), checkOut: date(sp.get('checkOut')), guests: Number.isInteger(g) && g >= 1 && g <= 30 ? g : null }}
      offerId={/^[0-9a-f-]{36}$/i.test(sp.get('offer') ?? '') ? sp.get('offer') : null}
    />
  );
}
